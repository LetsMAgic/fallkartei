/* fallkartei-build:1.8.0 */
import { APP_VERSION, activityCount, appState, defaultUser, downloadBlob, normalizeUser, nowIso, saveUser, flushUser, reconcileHistory, commitUserChange, conflictError, uid } from './core.js';

function payload() { return { app:'die-fallkartei',version:APP_VERSION,exportedAt:nowIso(),data:appState.user }; }
export async function exportBackup({forceDownload=false} = {}) {
  await flushUser();
  const body = JSON.stringify(payload(),null,2); const filename = `fallkartei-backup-${new Date().toISOString().slice(0,10)}.json`; const blob = new Blob([body],{type:'application/json'}); const file = typeof File === 'function' ? new File([blob],filename,{type:'application/json'}) : blob; let shared = false;
  if (!forceDownload && navigator.share && navigator.canShare?.({files:[file]})) {
    try { await navigator.share({title:'Die Fallkartei – Backup',files:[file]}); shared = true; } catch (error) { if (error?.name !== 'AbortError') console.warn(error); }
  }
  if (!shared) downloadBlob(blob,filename);
  appState.user.settings.lastBackupAt = nowIso(); appState.user.settings.lastBackupActivityCount = activityCount(); appState.user.settings.backupReminderDismissedAt = null; await saveUser(true); return filename;
}
// Reject malformed or unrelated payloads before any destructive operation.
export function parseBackupText(text) {
  let raw;try{raw=JSON.parse(text);}catch{throw new Error('Die Datei enthält kein gültiges JSON.');}
  const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const fail=()=>{throw new Error('Diese Datei ist kein unterstütztes Fallkartei-Backup. Deine Daten bleiben unverändert.');};
  if(!object(raw))fail();
  if(raw.app&&!['die-fallkartei','ddf-tracker','spurzeichen'].includes(raw.app))fail();
  if(Object.hasOwn(raw,'data')&&!object(raw.data))fail();
  const candidate=raw.data||raw;
  const newerVersion=v=>{const a=String(v).split('.').map(Number),z=APP_VERSION.split('.').map(Number);for(let i=0;i<3;i++){if((a[i]||0)!==z[i])return (a[i]||0)>z[i];}return false;};
  for(const v of [raw.version,candidate.version])if(v!=null&&(!/^\d+\.\d+(?:\.\d+)?$/.test(String(v))||newerVersion(v)))fail();
  const episodeKey=['episodes','episodeStates','ratings'].find(k=>Object.hasOwn(candidate,k));
  if(!episodeKey)fail();
  const states=candidate[episodeKey],validNr=n=>Number.isSafeInteger(Number(n))&&Number(n)>0;
  if(!Array.isArray(states)&&!object(states))fail();
  const entries=Array.isArray(states)?states.map(v=>[v?.nr??v?.number,v]):Object.entries(states);
  const statusFields=['heard','gehoert','listened','rating','bewertung','vote','heardAt','lastHeardAt','gehoertAm','listenCount','heardCount','count','note','notes','notiz','updatedAt'];
  const heardFlags=['heard','gehoert','listened'],ratingFields=['rating','bewertung','vote'],noteFields=['note','notes','notiz'],countFields=['listenCount','heardCount','count'];
  const heardByNr=new Map(),countByNr=new Map(),dateByNr=new Map(),seenNr=new Set();
  for(const [nr,value] of entries){
    if(!validNr(nr)||!object(value)||seenNr.has(Number(nr))||!statusFields.some(k=>Object.hasOwn(value,k)))fail();seenNr.add(Number(nr));
    for(const k of heardFlags)if(Object.hasOwn(value,k)&&typeof value[k]!=='boolean')fail();
    for(const k of ratingFields)if(Object.hasOwn(value,k)&&value[k]!==null&&!['minus','neutral','plus','super','-','0','+','++',-1,0,1,2,'negative','okay','positive','favorite','favourite'].includes(value[k]))fail();
    for(const k of noteFields)if(Object.hasOwn(value,k)&&typeof value[k]!=='string')fail();
    for(const k of countFields)if(Object.hasOwn(value,k)&&(!Number.isSafeInteger(value[k])||value[k]<0))fail();
    for(const k of ['heardAt','lastHeardAt','gehoertAm','updatedAt'])if(value[k]!=null&&(typeof value[k]!=='string'||!/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value[k])||Number.isNaN(Date.parse(value[k]))))fail();
    const heard=value.heard??value.gehoert??value.listened,count=value.listenCount??value.heardCount??value.count;
    if(heard===false&&(Number(count)>0||ratingFields.some(k=>Object.hasOwn(value,k)&&value[k]!==null)||['heardAt','lastHeardAt','gehoertAm'].some(k=>value[k])))fail();
    if(heard===true&&count===0)fail();
    heardByNr.set(Number(nr),heard);countByNr.set(Number(nr),count);dateByNr.set(Number(nr),value.heardAt||value.lastHeardAt||value.gehoertAm||null);
  }
  if(Object.hasOwn(candidate,'settings')&&!object(candidate.settings))fail();
  for(const k of ['playlists','history','listenHistory','pinned','favorites'])if(Object.hasOwn(candidate,k)&&!Array.isArray(candidate[k]))fail();
  const listIds=new Set();for(const p of candidate.playlists||[]){if(!object(p)||!['episodeNrs','numbers','episodes','items'].some(k=>Array.isArray(p[k])))fail();if(p.id!=null){if(typeof p.id!=='string'||!p.id.trim()||listIds.has(p.id))throw new Error('Das Backup enthält ungültige oder doppelte Playlist-IDs. Keine Daten wurden übernommen.');listIds.add(p.id);}}
  const eventCounts=new Map(),eventIds=new Map();
  for(const item of candidate.history||candidate.listenHistory||[]){
    const nr=Number(object(item)?item.nr??item.number??item.episodeNr:item);
    if(!validNr(nr)||heardByNr.get(nr)===false)fail();
    const at=object(item)?(item.at??item.heardAt??item.date??item.timestamp):dateByNr.get(nr);
    if(at==null||Number.isNaN(new Date(at).getTime()))throw new Error('Das Backup enthält einen Hörtermin ohne gültigen Zeitpunkt. Keine Daten wurden übernommen.');
    if(object(item)){
      if(item.id!=null){if(typeof item.id!=='string'||!item.id)fail();if(eventIds.has(item.id)&&eventIds.get(item.id)!==JSON.stringify(item))fail();if(eventIds.has(item.id))continue;eventIds.set(item.id,JSON.stringify(item));}}
    eventCounts.set(nr,(eventCounts.get(nr)||0)+1);
  }
  for(const [nr,count] of eventCounts)if(countByNr.get(nr)!=null&&countByNr.get(nr)<count)fail();
  if(!raw.app&&!candidate.version&&!raw.version&&!entries.length&&!['settings','playlists','history','listenHistory','pinned','favorites'].some(k=>Object.hasOwn(candidate,k)))fail();
  const source={...candidate,version:candidate.version||raw.version};
  const warnings=[];
  const recoveryWarnings={residual:'Diese Datei ist ein Restentwurf mit möglicherweise konfliktbehafteten Werten, kein reguläres Backup des gespeicherten Stands. Vor dem Import prüfen.',raw:'ACHTUNG: Ältere Notfall-Rohkopie. Bereits wiederhergestellte oder später geänderte Werte können veraltet sein. Bevorzugt die separat exportierte Datei des gespeicherten Stands verwenden.',memory:'Diese Arbeitsspeicher-Kopie ist nicht als gespeicherter Stand verifiziert.'};
  if(raw.recovery&&Object.hasOwn(recoveryWarnings,raw.recovery.kind))warnings.push(recoveryWarnings[raw.recovery.kind]);
  for(const [nr,count] of countByNr)if(count!=null&&count>(eventCounts.get(nr)||0)&&count>1)warnings.push('Folge '+nr+': '+count+' Hörvorgänge, aber nur '+(eventCounts.get(nr)||0)+' datierte Termine. Für '+(count-(eventCounts.get(nr)||0))+' Hörvorgänge fehlt der Zeitpunkt. Der bekannte Gesamtzähler bleibt erhalten; fehlende Zeiten werden nicht erfunden.');
  return {raw,user:reconcileHistory(normalizeUser(source)),warnings,exportedAt:raw.exportedAt||raw.createdAt||null,version:raw.version||candidate.version||'unbekannt'};
}
function episodeConflict(a,b) { return Boolean(a && b && JSON.stringify(a) !== JSON.stringify(b)); }
export function backupPreview(candidate) {
  const incoming = candidate.user; const current = appState.user; let conflicts = 0;
  for (const [nr,status] of Object.entries(incoming.episodes)) if (episodeConflict(current.episodes[nr],status)) conflicts += 1;
  const meaningful = Object.values(incoming.episodes).filter((status) => status.heard || status.rating || status.note).length;
  return { exportedAt:candidate.exportedAt,version:candidate.version,episodeStates:meaningful,playlists:incoming.playlists.length,pinned:incoming.pinned.length,history:incoming.history.length,conflicts };
}
function newer(a,b) { const ta = new Date(a?.updatedAt || a?.heardAt || 0).getTime(); const tb = new Date(b?.updatedAt || b?.heardAt || 0).getTime(); return tb >= ta ? b : a; }
function mergeUsers(current,incoming) {
  const merged = normalizeUser(current); for (const [nr,status] of Object.entries(incoming.episodes)) merged.episodes[nr] = merged.episodes[nr] ? newer(merged.episodes[nr],status) : status;
  const playlists = new Map(merged.playlists.map((item) => [item.id,item])); for (const item of incoming.playlists) { const existing = playlists.get(item.id); playlists.set(item.id,existing ? newer(existing,item) : item); } merged.playlists = [...playlists.values()];
  merged.pinned = [...new Set([...merged.pinned,...incoming.pinned])];
  const queue = [...new Set([...merged.settings.queue,...incoming.settings.queue])];
  const hiddenRecommendations = [...new Set([...merged.settings.hiddenRecommendations,...incoming.settings.hiddenRecommendations])];
  const snoozedRecommendations = { ...merged.settings.snoozedRecommendations,...incoming.settings.snoozedRecommendations };
  const featureFeedback = { ...merged.settings.featureFeedback };
  for (const [key,value] of Object.entries(incoming.settings.featureFeedback || {})) featureFeedback[key] = Number(value) || featureFeedback[key] || 0;
  const history = new Map(); for (const item of [...merged.history,...incoming.history]) history.set(item.id||`${item.nr}|${item.at}`,{...item,id:item.id || uid('listen')}); merged.history = [...history.values()].sort((a,b) => new Date(b.at)-new Date(a.at));
  const profileName=incoming.settings.profileName||merged.settings.profileName||''; const profileFavoriteNrs=incoming.settings.profileFavoriteNrs?.some(Boolean)?incoming.settings.profileFavoriteNrs:merged.settings.profileFavoriteNrs; const profileSetupSeen=Boolean(merged.settings.profileSetupSeen||incoming.settings.profileSetupSeen||profileName||profileFavoriteNrs?.length);
  merged.settings = { ...merged.settings,...incoming.settings,queue,hiddenRecommendations,snoozedRecommendations,featureFeedback,filters:{...merged.settings.filters,...incoming.settings.filters},profileName,profileFavoriteNrs,profileSetupSeen }; merged.updatedAt = nowIso(); return reconcileHistory(normalizeUser(merged));
}
export function personalDataRevision(user=appState.user){
  const {lastBackupAt,lastBackupActivityCount,backupReminderDismissedAt,...settings}=user.settings;
  return JSON.stringify([user.episodes,user.history,user.pinned,user.playlists,settings]);
}
export async function applyImport(candidate,mode='merge',{expectedEpoch,expected}={}){
  if(!['merge','replace'].includes(mode))throw new Error('Unbekannter Importmodus.');
  return commitUserChange(current=>{
    if(expected!==undefined&&personalDataRevision(current)!==expected)
      throw conflictError('Deine Daten wurden seit der Importvorschau geändert. Bitte öffne die Vorschau erneut.');
    const next=mode==='replace'?normalizeUser(candidate.user):mergeUsers(current,candidate.user);
    next.settings.lastBackupAt=nowIso();next.settings.lastBackupActivityCount=activityCount(next);
    return next;
  },{replace:mode==='replace',expectedEpoch});
}
export function emptyPersonalData() { return defaultUser(); }
