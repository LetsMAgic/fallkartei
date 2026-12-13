/* fallkartei-build:1.7.0 */
import { APP_VERSION, activityCount, appState, defaultUser, downloadBlob, normalizeUser, nowIso, saveUser, flushUser, reconcileHistory, uid } from './core.js';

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
  const episodeKey=['episodes','episodeStates','ratings'].find(k=>Object.hasOwn(candidate,k));
  if(!episodeKey)fail();
  const states=candidate[episodeKey],validNr=n=>Number.isSafeInteger(Number(n))&&Number(n)>0;
  if(!Array.isArray(states)&&!object(states))fail();
  const entries=Array.isArray(states)?states.map(v=>[v?.nr??v?.number,v]):Object.entries(states);
  const statusFields=['heard','gehoert','listened','rating','bewertung','vote','heardAt','lastHeardAt','gehoertAm','listenCount','heardCount','count','note','notes','notiz','updatedAt'];
  for(const [nr,value] of entries){if(!validNr(nr)||!object(value)||(!statusFields.some(k=>Object.hasOwn(value,k))&&Object.keys(value).length))fail();}
  if(Object.hasOwn(candidate,'settings')&&!object(candidate.settings))fail();
  for(const k of ['playlists','history','listenHistory','pinned','favorites'])if(Object.hasOwn(candidate,k)&&!Array.isArray(candidate[k]))fail();
  for(const p of candidate.playlists||[]){if(!object(p)||!['episodeNrs','numbers','episodes','items'].some(k=>Array.isArray(p[k])))fail();}
  for(const item of candidate.history||candidate.listenHistory||[]){if(!validNr(object(item)?item.nr??item.number??item.episodeNr:item))fail();}
  if(!raw.app&&!candidate.version&&!raw.version&&!entries.length&&!['settings','playlists','history','listenHistory','pinned','favorites'].some(k=>Object.hasOwn(candidate,k)))fail();
  const source={...candidate,version:candidate.version||raw.version};
  return {raw,user:normalizeUser(source),exportedAt:raw.exportedAt||raw.createdAt||null,version:raw.version||candidate.version||'unbekannt'};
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
  const profileName=incoming.settings.profileName||merged.settings.profileName||''; const profileFavoriteNrs=incoming.settings.profileFavoriteNrs?.length?incoming.settings.profileFavoriteNrs:merged.settings.profileFavoriteNrs; const profileSetupSeen=Boolean(merged.settings.profileSetupSeen||incoming.settings.profileSetupSeen||profileName||profileFavoriteNrs?.length);
  merged.settings = { ...merged.settings,...incoming.settings,queue,hiddenRecommendations,snoozedRecommendations,featureFeedback,filters:{...merged.settings.filters,...incoming.settings.filters},profileName,profileFavoriteNrs,profileSetupSeen }; merged.updatedAt = nowIso(); return reconcileHistory(normalizeUser(merged));
}
export async function applyImport(candidate,mode='merge') { await saveUser(true); appState.user = mode === 'replace' ? normalizeUser(candidate.user) : mergeUsers(appState.user,candidate.user); appState.user.settings.lastBackupAt = nowIso(); appState.user.settings.lastBackupActivityCount = activityCount(); await saveUser(true,{replace:mode==='replace'}); return appState.user; }
export function emptyPersonalData() { return defaultUser(); }
