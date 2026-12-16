/* fallkartei-build:1.8.1 */
import { BACKUP_VERSION, activityCount, appState, defaultUser, downloadBlob, normalizeUser, nowIso, readBackupSnapshot, recordBackupExport, userWriteEpoch, reconcileHistory, commitUserChange, conflictError } from './core.js';

function validBackupDate(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value)||!Number.isFinite(Date.parse(value)))return false;
  const day=value.slice(0,10);
  return new Date(day).toISOString().slice(0,10)===day;
}

export async function exportBackup({forceDownload=false} = {}) {
  const epoch=userWriteEpoch();
  let snapshot=await readBackupSnapshot(epoch);
  const filename=`fallkartei-backup-${snapshot.exportedAt.slice(0,10)}.json`;
  const backupBlob=({exportedAt,data})=>new Blob([JSON.stringify({app:'die-fallkartei',version:BACKUP_VERSION,exportedAt,data},null,2)],{type:'application/json'});
  const blob=backupBlob(snapshot);
  const file=typeof File==='function'?new File([blob],filename,{type:'application/json'}):blob;
  let shared=false;
  if (!forceDownload && navigator.share && navigator.canShare?.({files:[file]})) {
    try { await navigator.share({title:'Die Fallkartei – Backup',files:[file]}); shared=true; }
    catch(error) {
      if(error?.name==='AbortError')return null;
      // The share sheet may have stayed open while the profile was replaced.
      snapshot=await readBackupSnapshot(epoch);
    }
  }
  if(!shared)downloadBlob(backupBlob(snapshot),`fallkartei-backup-${snapshot.exportedAt.slice(0,10)}.json`);
  try { await recordBackupExport(snapshot); }
  catch(error) { console.warn('Backup wurde ausgegeben. Die Sicherungserinnerung konnte nicht aktualisiert werden.',error); }
  return filename;
}
// Reject malformed or unrelated payloads before any destructive operation.
export function parseBackupText(text) {
  let raw;try{raw=JSON.parse(text);}catch{throw new Error('Die Datei enthält kein gültiges JSON.');}
  const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const fail=()=>{throw new Error('Diese Datei ist kein unterstütztes Fallkartei-Backup. Deine Daten bleiben unverändert.');};
  if(!object(raw))fail();
  // Reject unsafe keys and excessively nested/large structures before the
  // new extension fields can enter storage. Never silently discard them.
  let nodes=0;
  function validatePortable(value,depth=0){
    if(++nodes>1000000||depth>48)fail();
    if(value&&typeof value==='object'){
      for(const [key,child] of Object.entries(value)){
        if(['__proto__','constructor','prototype'].includes(key))fail();
        validatePortable(child,depth+1);
      }
    } else if(typeof value==='number'&&!Number.isFinite(value))fail();
  }
  validatePortable(raw);
  if(raw.app&&!['die-fallkartei','ddf-tracker','spurzeichen'].includes(raw.app))fail();
  if(Object.hasOwn(raw,'data')&&!object(raw.data))fail();
  const candidate=raw.data||raw;
  const newerVersion=v=>{const a=String(v).split('.').map(Number),z=BACKUP_VERSION.split('.').map(Number);for(let i=0;i<3;i++){if((a[i]||0)!==z[i])return (a[i]||0)>z[i];}return false;};
  for(const v of [raw.version,candidate.version])if(v!=null&&(!/^\d+\.\d+(?:\.\d+)?$/.test(String(v))||newerVersion(v)))fail();
  const episodeKey=['episodes','episodeStates','ratings'].find(k=>Object.hasOwn(candidate,k));
  if(!episodeKey)fail();
  const states=candidate[episodeKey],validNr=n=>Number.isSafeInteger(Number(n))&&Number(n)>0;
  if(!Array.isArray(states)&&!object(states))fail();
  const entries=Array.isArray(states)?states.map(v=>[v?.nr??v?.number,v]):Object.entries(states);
  const statusFields=['heard','gehoert','listened','rating','bewertung','vote','heardAt','lastHeardAt','gehoertAm','listenCount','heardCount','count','note','notes','notiz','updatedAt'];
  const heardFlags=['heard','gehoert','listened'],ratingFields=['rating','bewertung','vote'],noteFields=['note','notes','notiz'],countFields=['listenCount','heardCount','count'];
  const heardByNr=new Map(),countByNr=new Map(),dateByNr=new Map(),seenNr=new Set(),explicitNotes=[],explicitRatings=[];
  for(const [nr,value] of entries){
    if(!validNr(nr)||!object(value)||seenNr.has(Number(nr))||!statusFields.some(k=>Object.hasOwn(value,k)))fail();seenNr.add(Number(nr));
    for(const k of heardFlags)if(Object.hasOwn(value,k)&&typeof value[k]!=='boolean')fail();
    for(const k of ratingFields)if(Object.hasOwn(value,k)&&value[k]!==null&&!['minus','neutral','plus','super','-','0','+','++',-1,0,1,2,'negative','okay','positive','favorite','favourite'].includes(value[k]))fail();
    if(ratingFields.some(k=>Object.hasOwn(value,k)))explicitRatings.push(Number(nr));
    for(const k of noteFields)if(Object.hasOwn(value,k)&&typeof value[k]!=='string')fail();
    if(noteFields.some(k=>Object.hasOwn(value,k)))explicitNotes.push(Number(nr));
    for(const k of countFields)if(Object.hasOwn(value,k)&&(!Number.isSafeInteger(value[k])||value[k]<0))fail();
    for(const k of ['heardAt','lastHeardAt','gehoertAm','updatedAt'])if(value[k]!=null&&!validBackupDate(value[k]))fail();
    const heard=value.heard??value.gehoert??value.listened,count=value.listenCount??value.heardCount??value.count;
    if(heard===false&&(Number(count)>0||ratingFields.some(k=>Object.hasOwn(value,k)&&value[k]!==null)||['heardAt','lastHeardAt','gehoertAm'].some(k=>value[k])))fail();
    if(heard===true&&count===0)fail();
    heardByNr.set(Number(nr),heard);countByNr.set(Number(nr),count);dateByNr.set(Number(nr),value.heardAt||value.lastHeardAt||value.gehoertAm||null);
  }
  if(Object.hasOwn(candidate,'settings')&&!object(candidate.settings))fail();
  if(Object.hasOwn(candidate.settings||{},'noteConflicts')){
    if(!object(candidate.settings.noteConflicts))fail();
    for(const [nr,notes] of Object.entries(candidate.settings.noteConflicts)){
      if(!validNr(nr)||!Array.isArray(notes)||notes.some(note=>typeof note!=='string'))fail();
    }
  }
  for(const k of ['playlists','history','listenHistory','pinned','favorites'])if(Object.hasOwn(candidate,k)&&!Array.isArray(candidate[k]))fail();
  const listIds=new Set();for(const p of candidate.playlists||[]){if(!object(p)||!['episodeNrs','numbers','episodes','items'].some(k=>Array.isArray(p[k])))fail();if(p.id!=null){if(typeof p.id!=='string'||!p.id.trim()||listIds.has(p.id))throw new Error('Das Backup enthält ungültige oder doppelte Playlist-IDs. Keine Daten wurden übernommen.');listIds.add(p.id);}}
  const eventCounts=new Map(),eventIds=new Map();
  for(const item of candidate.history||candidate.listenHistory||[]){
    const nr=Number(object(item)?item.nr??item.number??item.episodeNr:item);
    if(!validNr(nr)||heardByNr.get(nr)===false)fail();
    const at=object(item)?(item.at??item.heardAt??item.date??item.timestamp):dateByNr.get(nr);
    if(!validBackupDate(at))throw new Error('Das Backup enthält einen Hörtermin ohne gültigen Zeitpunkt. Keine Daten wurden übernommen.');
    const iso=new Date(at).toISOString();
    if(object(item)&&item.id!=null&&(typeof item.id!=='string'||!item.id.trim()))fail();
    const id=(object(item)&&item.id)||`legacy-${nr}-${iso}`;
    const event=eventIds.get(id);
    if(event){
      if(event.nr!==nr||event.at!==iso)throw historyIdConflict();
      continue;
    }
    eventIds.set(id,{nr,at:iso});
    eventCounts.set(nr,(eventCounts.get(nr)||0)+1);
  }
  for(const [nr,count] of eventCounts)if(countByNr.get(nr)!=null&&countByNr.get(nr)<count)fail();
  for(const [nr,date] of dateByNr){
    if(!date||eventCounts.has(nr)||heardByNr.get(nr)===false)continue;
    if(eventIds.has(`legacy-${nr}-${new Date(date).toISOString()}`))throw historyIdConflict();
  }
  if(!raw.app&&!candidate.version&&!raw.version&&!entries.length&&!['settings','playlists','history','listenHistory','pinned','favorites'].some(k=>Object.hasOwn(candidate,k)))fail();
  const source={...candidate,version:candidate.version||raw.version};
  if(source.playlists?.some(list=>!list.id)){
    // Older files have no list identity. The same list in the same position
    // must keep its identity on re-import.
    source.playlists=source.playlists.map((list,index)=>{
      if(list.id)return list;
      const signature=JSON.stringify([list.name||list.title,list.description||list.beschreibung,list.episodeNrs??list.numbers??list.episodes??list.items]);
      let hash=0xcbf29ce484222325n;
      for(const char of signature)hash=BigInt.asUintN(64,(hash^BigInt(char.codePointAt(0)))*0x100000001b3n);
      const base=`legacy-playlist-${index}-${hash.toString(16)}`;
      let id=base,suffix=1;
      while(listIds.has(id))id=base+'-'+suffix++;
      listIds.add(id);
      return {...list,id};
    });
  }
  const user=reconcileHistory(normalizeUser(source));
  const warnings=[];
  const recoveryWarnings={residual:'Diese Datei ist ein Restentwurf mit möglicherweise konfliktbehafteten Werten, kein reguläres Backup des gespeicherten Stands. Vor dem Import prüfen.',raw:'ACHTUNG: Ältere Notfall-Rohkopie. Bereits wiederhergestellte oder später geänderte Werte können veraltet sein. Bevorzugt die separat exportierte Datei des gespeicherten Stands verwenden.',memory:'Diese Arbeitsspeicher-Kopie ist nicht als gespeicherter Stand verifiziert.',previous:'Diese Wiederherstellungskopie enthält einen früheren Profilstand. Prüfe sie vor dem Import.',legacy:'Diese Datei enthält den separat gespeicherten Stand einer älteren App-Version. Prüfe sie vor dem Import.'};
  if(raw.recovery&&Object.hasOwn(recoveryWarnings,raw.recovery.kind))warnings.push(recoveryWarnings[raw.recovery.kind]);
  const dated=datedCounts(user.history);
  let undatedSingles=0;
  for(const [nr,status] of Object.entries(user.episodes)){
    const count=status.listenCount,known=dated.get(Number(nr))||0,missing=count-known;
    if(count===1&&missing===1)undatedSingles++;
    else if(missing>0)warnings.push(`Folge ${nr}: ${count} Hörvorgänge, davon ${known} mit Termin und ${missing} ohne Zeitpunkt. Der Gesamtzähler bleibt erhalten.`);
  }
  if(undatedSingles)warnings.push(`Je ein Hörvorgang ohne Zeitpunkt bei ${undatedSingles===1?'einer Folge':undatedSingles+' Folgen'}. Die Hörzähler bleiben erhalten.`);
  const moveNr=nr=>['1.5.13','1.5.14'].includes(source.version)?({243:244,244:245,245:243}[nr]||nr):nr;
  return {raw,user,warnings,explicitNotes:new Set(explicitNotes.map(moveNr)),explicitRatings:new Set(explicitRatings.map(moveNr)),settingsFields:Object.keys(candidate.settings||{}),filterFields:Object.keys(candidate.settings?.filters||{}),exportedAt:raw.exportedAt||raw.createdAt||null,version:raw.version||candidate.version||'unbekannt'};
}
function episodeConflict(a,b) { return Boolean(a && b && JSON.stringify(a) !== JSON.stringify(b)); }
export function backupPreview(candidate) {
  const incoming = candidate.user; const current = appState.user; let conflicts = 0;
  for (const [nr,status] of Object.entries(incoming.episodes)) if (episodeConflict(current.episodes[nr],status)) conflicts += 1;
  const meaningful = Object.values(incoming.episodes).filter((status) => status.heard || status.rating || status.note).length;
  return { exportedAt:candidate.exportedAt,version:candidate.version,episodeStates:meaningful,playlists:incoming.playlists.length,pinned:incoming.pinned.length,history:incoming.history.length,conflicts };
}
function historyIdConflict(){
  return new Error('Dieselbe Hörtermin-ID enthält unterschiedliche Daten. Zusammenführen abgebrochen. Dein gespeicherter Stand bleibt erhalten.');
}
function datedCounts(history){
  const counts=new Map();
  for(const {nr} of history)counts.set(nr,(counts.get(nr)||0)+1);
  return counts;
}
const changeTime=status=>{
  const time=Date.parse(status?.updatedAt||status?.heardAt);
  return Number.isNaN(time)?-Infinity:time;
};
const newer=(a,b)=>changeTime(b)>=changeTime(a)?b:a;
function preferredStatus(a,b){
  if(changeTime(a)!==changeTime(b))return newer(a,b);
  // Equal or unavailable times have no chronological winner.
  return (b.rating||'')>(a.rating||'')?b:a;
}
function pickFields(source,fields){
  return Object.fromEntries(fields.filter(key=>Object.hasOwn(source,key)&&!['__proto__','constructor','prototype'].includes(key)).map(key=>[key,source[key]]));
}
export function mergeBackupData(current,{user:incoming,explicitNotes,explicitRatings,settingsFields,filterFields}) {
  const merged=normalizeUser(current);
  const knownRoot=new Set(['version','episodes','history','playlists','pinned','settings','updatedAt']);
  for(const [key,value] of Object.entries(incoming)){
    if(!knownRoot.has(key)&&!['__proto__','constructor','prototype'].includes(key))merged[key]=value;
  }
  const localDates=datedCounts(merged.history),incomingDates=datedCounts(incoming.history);
  const history=new Map();
  for(const item of [...merged.history,...incoming.history]){
    const previous=history.get(item.id);
    if(previous&&(previous.nr!==item.nr||new Date(previous.at).getTime()!==new Date(item.at).getTime()))throw historyIdConflict();
    history.set(item.id,{...previous,...item});
  }
  merged.history=[...history.values()].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)||(a.id<b.id?-1:Number(a.id>b.id)));
  const mergedDates=datedCounts(merged.history);
  const noteConflicts={...merged.settings.noteConflicts};
  const episodeKeys=new Set([...Object.keys(merged.episodes),...Object.keys(incoming.episodes),...Object.keys(incoming.settings.noteConflicts)]);
  for(const nr of episodeKeys){
    const a=merged.episodes[nr],b=incoming.episodes[nr];
    const winner=a&&b&&explicitRatings.has(Number(nr))?preferredStatus(a,b):a||b;
    if(winner){
      const dated=mergedDates.get(Number(nr))||0;
      const undated=Math.max(0,(a?.listenCount||0)-(localDates.get(Number(nr))||0),(b?.listenCount||0)-(incomingDates.get(Number(nr))||0));
      const listenCount=dated+undated;
      if(!Number.isSafeInteger(listenCount))throw new Error('Der zusammengeführte Hörzähler ist zu groß. Dein gespeicherter Stand bleibt erhalten.');
      let note=a?.note??b.note;
      if(a&&b&&explicitNotes.has(Number(nr))){
        note=changeTime(a)===changeTime(b)?(a.note>b.note?a.note:b.note):newer(a,b).note;
      }
      merged.episodes[nr]={...a,...b,...winner,note,listenCount,heard:listenCount>0,heardAt:null};
    }
    const alternatives=new Set([...(noteConflicts[nr]||[]),...(incoming.settings.noteConflicts[nr]||[])]);
    if(alternatives.size||a&&b&&explicitNotes.has(Number(nr))&&a.note!==b.note){
      if(a)alternatives.add(a.note);
      if(b&&explicitNotes.has(Number(nr)))alternatives.add(b.note);
      if(alternatives.size>1)noteConflicts[nr]=[...alternatives].sort();
    }
  }
  const playlists = new Map(merged.playlists.map((item) => [item.id,item])); for (const item of incoming.playlists) { const existing = playlists.get(item.id); playlists.set(item.id,existing ? {...existing,...item,...newer(existing,item)} : item); } merged.playlists = [...playlists.values()];
  merged.pinned = [...new Set([...merged.pinned,...incoming.pinned])];
  const queue = [...new Set([...merged.settings.queue,...incoming.settings.queue])];
  const hiddenRecommendations = [...new Set([...merged.settings.hiddenRecommendations,...incoming.settings.hiddenRecommendations])];
  const snoozedRecommendations = { ...merged.settings.snoozedRecommendations,...incoming.settings.snoozedRecommendations };
  const featureFeedback = { ...merged.settings.featureFeedback };
  for (const [key,value] of Object.entries(incoming.settings.featureFeedback || {})) featureFeedback[key] = Number(value) || featureFeedback[key] || 0;
  const profileName=incoming.settings.profileName||merged.settings.profileName||''; const profileFavoriteNrs=incoming.settings.profileFavoriteNrs?.some(Boolean)?incoming.settings.profileFavoriteNrs:merged.settings.profileFavoriteNrs; const profileSetupSeen=Boolean(merged.settings.profileSetupSeen||incoming.settings.profileSetupSeen||profileName||profileFavoriteNrs?.some(Boolean));
  const filters=filterFields.includes('collection')&&!filterFields.includes('group')?[...filterFields,'group']:filterFields;
  merged.settings = { ...merged.settings,...pickFields(incoming.settings,settingsFields),queue,hiddenRecommendations,snoozedRecommendations,featureFeedback,filters:{...merged.settings.filters,...pickFields(incoming.settings.filters,filters)},profileName,profileFavoriteNrs,profileSetupSeen,noteConflicts };
  return reconcileHistory(merged);
}
export function personalDataRevision(user=appState.user){
  const {lastBackupAt,lastBackupActivityCount,backupReminderDismissedAt,...settings}=user.settings;
  const {version,updatedAt,episodes,history,pinned,playlists,settings:ignored,...extensions}=user;
  return JSON.stringify([episodes,history,pinned,playlists,settings,extensions]);
}
export async function applyImport(candidate,mode='merge',{expectedEpoch,expected}={}){
  if(!['merge','replace'].includes(mode))throw new Error('Unbekannter Importmodus.');
  return commitUserChange(current=>{
    if(expected!==undefined&&personalDataRevision(current)!==expected)
      throw conflictError('Deine Daten wurden seit der Importvorschau geändert. Bitte öffne die Vorschau erneut.');
    const next=mode==='replace'?normalizeUser(candidate.user):mergeBackupData(current,candidate);
    next.settings.lastBackupAt=nowIso();next.settings.lastBackupActivityCount=activityCount(next);
    return next;
  },{replace:mode==='replace',expectedEpoch});
}
export function emptyPersonalData() { return defaultUser(); }
