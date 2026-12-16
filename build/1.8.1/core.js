/* fallkartei-build:1.8.1 */
export const APP_VERSION = '1.8.1';
// App release and portable profile schema evolve independently.
export const BACKUP_VERSION = '1.8.0';
// Der bisherige Datenbankname bleibt absichtlich erhalten, damit vorhandene lokale Daten übernommen werden.
export const DB_NAME = 'ddf-tracker';
export const DB_VERSION = 1;
export const STORE_NAME = 'kv';
export const USER_KEY = 'appStateV2';
export const LEGACY_USER_KEY='appState';
export const CATALOG_KEY = 'enrichedCatalogV1';
export const LEGACY_CATALOG_KEYS = ['enrichedCatalogV16_2','enrichedCatalogV16','enrichedCatalogV15','enrichedCatalogV14','enrichedCatalogV13','enrichedCatalogV10','enrichedCatalogV9','enrichedCatalogV8','enrichedCatalogV7','enrichedCatalogV6','enrichedCatalogV5','enrichedCatalogV4'];
export const LEGACY_USER_KEYS = ['user-state','userState','state'];
export const STREAMING_SERVICES = [
  { id:'spotify', label:'Spotify' },
  { id:'appleMusic', label:'Apple Music' },
  { id:'bookbeat', label:'BookBeat' },
  { id:'amazonMusic', label:'Amazon Music' },
  { id:'youtubeMusic', label:'YouTube Music' },
  { id:'deezer', label:'Deezer' },
  { id:'amazon', label:'Amazon' },
];
export const DEFAULT_STREAMING_SERVICE = 'spotify';
export const RATING_ORDER = ['super','plus','neutral','minus'];
export const RATING_LABELS = { minus: 'Minus', neutral: 'Neutral', plus: 'Plus', super: 'Super' };
export const RATING_VALUES = { minus: -1.7, neutral: 0, plus: 1, super: 2.15 };

export const appState = {
  catalog: [], upcoming: [], user: null, page: 'home', detailNr: null, recommendationNr: null,
  filter: 'all', groupFilter:'central', collectionFilter: 'all', availabilityFilter:'all', tagFilters:{episodes:{tags:[],mode:'and',includeSecondary:false},recommendation:{tags:[],mode:'and',includeSecondary:false},smart:{tags:[],mode:'and',includeSecondary:false}}, recommendationGroup:'central', authorFilter: 'all', eraFilter: 'all', yearFilter: 'all', sort: 'nr',
  search: '', time: 'any', mood: 'any', recommendationStatus: 'unheard', recommendationAuthor: 'all', recommendationEra: 'all', recommendationSessionHistory: [], ranking: 'rocky', playlistTab: 'essentials',
  episodeRenderLimit: 40, quickRateQueue: [], quickRateIndex: 0, quickRateHistory: [], importCandidate: null,
  metadataUpdatedAt: null, rockyUpdatedAt: null, currentPlaylistId: null, playlistSearch: '', smartPlaylistDraft: null, smartPlaylistOptions: null, smartPlaylistHistory: [], debugArchivePreview: false, scrollPositions: {},
};

export const nowIso = () => new Date().toISOString();
export const uid = (prefix = 'id') => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,9)}`;
export const asArray = (value) => Array.isArray(value) ? value : value == null ? [] : [value];
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const esc = (value) => String(value ?? '').replace(/[&<>'"]/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
export const normalizeText = (value) => String(value ?? '').toLocaleLowerCase('de-DE').replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
export const cleanProfileName = (value) => String(value ?? '').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,24);
export const profileInitials = (value) => { const name=cleanProfileName(value); if(!name)return''; const words=name.split(/\s+/).filter(Boolean).slice(0,2); return words.map((word)=>Array.from(word)[0]?.toLocaleUpperCase('de-DE')||'').join(''); };
export const unique = (values) => {
  const seen = new Set(); const out = [];
  for (const item of asArray(values).flat(Infinity)) {
    const clean = String(item ?? '').trim(); const key = normalizeText(clean);
    if (!clean || seen.has(key)) continue; seen.add(key); out.push(clean);
  }
  return out;
};
export const formatDuration = (minutes) => {
  const value = Number(minutes); if (!Number.isFinite(value) || value <= 0) return 'Dauer unbekannt';
  const h = Math.floor(value / 60); const m = Math.round(value % 60);
  return h ? `${h} Std.${m ? ` ${m} Min.` : ''}` : `${m} Min.`;
};
export const formatDate = (value, fallback = '—') => {
  if (!value) return fallback; const date = new Date(value); if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'}).format(date);
};
export const formatRelativeDate = (value) => {
  if (!value) return 'noch nie'; const date = new Date(value); if (Number.isNaN(date.getTime())) return 'unbekannt';
  const days = Math.floor((Date.now() - date.getTime()) / 86400000);
  if (days <= 0) return 'heute'; if (days === 1) return 'gestern'; if (days < 7) return `vor ${days} Tagen`; return formatDate(value);
};
export const downloadBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = filename;
  document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
};

let dbPromise;
export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve,reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME); };
    request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
  });
  return dbPromise;
}
export async function dbGet(key) {
  const db = await openDB(); return new Promise((resolve,reject) => {
    const request = db.transaction(STORE_NAME).objectStore(STORE_NAME).get(key);
    request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
  });
}
export async function dbSet(key,value) {
  const db = await openDB(); return new Promise((resolve,reject) => {
    const tx = db.transaction(STORE_NAME,'readwrite'); tx.objectStore(STORE_NAME).put(value,key);
    tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error);
  });
}
export async function dbDelete(key) {
  const db = await openDB(); return new Promise((resolve,reject) => {
    const tx = db.transaction(STORE_NAME,'readwrite'); tx.objectStore(STORE_NAME).delete(key);
    tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error);
  });
}

function normalizeRating(value) {
  if (['minus','neutral','plus','super'].includes(value)) return value;
  if (value === '-' || value === -1 || value === 'negative') return 'minus';
  if (value === '0' || value === 0 || value === 'okay') return 'neutral';
  if (value === '+' || value === 1 || value === 'positive') return 'plus';
  if (value === '++' || value === 2 || value === 'favorite' || value === 'favourite') return 'super';
  return null;
}
// Preserve portable extension data without retaining historical aliases as
// competing canonical fields. Import validates JSON keys and bounded depth.
const portableFields=(raw,excluded)=>Object.fromEntries(Object.entries(raw||{}).filter(([key])=>!excluded.includes(key)&&!['__proto__','constructor','prototype'].includes(key)));
function normalizeEpisodeState(raw = {}) {
  const rating = normalizeRating(raw.rating ?? raw.bewertung ?? raw.vote);
  const heardAt = raw.heardAt || raw.lastHeardAt || raw.gehoertAm || null;
  const count = Number(raw.listenCount ?? raw.heardCount ?? raw.count ?? 0) || 0;
  const heard = Boolean(raw.heard ?? raw.gehoert ?? raw.listened ?? (rating||heardAt||count>0));
  return {
    ...portableFields(raw,['nr','number','heard','gehoert','listened','rating','bewertung','vote','heardAt','lastHeardAt','gehoertAm','listenCount','heardCount','count','note','notes','notiz','updatedAt']),
    heard, rating: heard ? rating : null, heardAt: heard ? heardAt : null,
    listenCount: Math.max(heard ? 1 : 0,count),
    note: String(raw.note ?? raw.notes ?? raw.notiz ?? ''), updatedAt: raw.updatedAt || heardAt || null,
  };
}
function normalizePlaylist(raw = {}, index = 0) {
  const episodeNrs = asArray(raw.episodeNrs ?? raw.numbers ?? raw.episodes ?? raw.items)
    .map((item) => Number(typeof item === 'object' ? item.nr ?? item.number : item)).filter(Number.isFinite);
  return {
    ...portableFields(raw,['id','name','title','description','beschreibung','episodeNrs','numbers','episodes','items','createdAt','updatedAt','generated']),
    id: String(raw.id || uid(`playlist-${index}`)), name: String(raw.name || raw.title || `Playlist ${index + 1}`).trim().slice(0,60),
    description: String(raw.description || raw.beschreibung || '').trim().slice(0,240), episodeNrs: [...new Set(episodeNrs)],
    createdAt: raw.createdAt || nowIso(), updatedAt: raw.updatedAt || raw.createdAt || nowIso(), generated: Boolean(raw.generated),
  };
}
function normalizeHistory(rawHistory = [], episodes = {}) {
  const seen = new Set(); const result = [];
  for (const item of asArray(rawHistory)) {
    const nr = Number(typeof item === 'object' ? item.nr ?? item.number ?? item.episodeNr : item); if (!Number.isFinite(nr)) continue;
    const sourceAt = typeof item === 'object' ? item.at || item.heardAt || item.date || item.timestamp : episodes[nr]?.heardAt;
    if (!sourceAt || Number.isNaN(new Date(sourceAt).getTime())) continue;
    const at = new Date(sourceAt).toISOString();
    const id = typeof item === 'object' && item.id ? String(item.id) : `legacy-${nr}-${at}`; if(seen.has(id))continue;seen.add(id);result.push({...portableFields(typeof item==='object'?item:{},['id','nr','number','episodeNr','at','heardAt','date','timestamp']),id,nr,at});
  }
  return result.sort((a,b) => new Date(b.at) - new Date(a.at));
}
export function defaultUser() {
  return {
    version: BACKUP_VERSION, episodes: {}, playlists: [], pinned: [], history: [],
    settings: {
      preferredService: DEFAULT_STREAMING_SERVICE, preferredServiceOnly: false, reducedMotion: false, appearance: 'dark', tutorialCompleted: false, episodeView: 'compact', playlistTab: 'essentials',
      recommendationHistory: [], snoozedRecommendations: {}, hiddenRecommendations: [], featureFeedback: {}, queue: [],
      filters: { filter:'all', group:'central', collection:'all', availability:'all', tags:[], tagMode:'and', includeSecondary:false, author:'all', era:'all', year:'all', sort:'nr' },
      lastBackupAt: null, lastBackupActivityCount: 0, backupReminderDismissedAt: null, lastVersionSeen: APP_VERSION,
      profileName: '', profileFavoriteNrs: [], profileSetupSeen: false, noteConflicts:{},
      archiveUnlockedAt: null, archiveUnlockTotal: 0, archiveCelebrationSeen: false,
      archiveDossierFoundAt: null, archiveShareStyle: 'normal', archiveCodeValue: '',
      fourthQuestionMarkUnlockedAt: null,
    }, updatedAt: null,
  };
}
export function normalizeUser(raw = {}) {
  const base = defaultUser(); const source = raw?.data && typeof raw.data === 'object' ? raw.data : raw;
  const rawEpisodes = source.episodes || source.episodeStates || source.ratings || {};
  const episodes = {};
  if (Array.isArray(rawEpisodes)) {
    for (const item of rawEpisodes) { const nr = Number(item.nr ?? item.number); if (Number.isFinite(nr)) episodes[nr] = normalizeEpisodeState(item); }
  } else {
    for (const [key,value] of Object.entries(rawEpisodes || {})) { const nr = Number(key); if (Number.isFinite(nr)) episodes[nr] = normalizeEpisodeState(value); }
  }
  const rawSettings = source.settings || {};
  const noteConflicts={};
  for(const [nr,values] of Object.entries(rawSettings.noteConflicts||{})){
    if(!Number.isSafeInteger(Number(nr))||Number(nr)<=0||!Array.isArray(values))continue;
    const alternatives=new Set(values.filter(value=>typeof value==='string'));
    if(!alternatives.size)continue;
    const active=episodes[nr]||normalizeEpisodeState({});
    alternatives.add(active.note);
    if(alternatives.size>1){
      episodes[nr]=active;
      noteConflicts[nr]=[...alternatives];
    }
  }
  const hidden = asArray(rawSettings.hiddenRecommendations).map(Number).filter(Number.isFinite);
  const snoozed = {};
  for (const [key,value] of Object.entries(rawSettings.snoozedRecommendations || {})) {
    const nr = Number(key); if (Number.isFinite(nr) && value) snoozed[nr] = String(value);
  }
  const feedback = {};
  for (const [key,value] of Object.entries(rawSettings.featureFeedback || {})) {
    const number = Number(value); if (key && Number.isFinite(number) && number !== 0) feedback[key] = clamp(number,-5,5);
  }
  const queue = asArray(rawSettings.queue).map(Number).filter(Number.isFinite);
  const profileName=cleanProfileName(rawSettings.profileName);
  const favoriteSeen=new Set();const profileFavoriteNrs=asArray(rawSettings.profileFavoriteNrs).slice(0,3).map(v=>{const n=Number(v);if(!Number.isSafeInteger(n)||n<=0||favoriteSeen.has(n))return 0;favoriteSeen.add(n);return n;});
  const archiveDossierFoundAt=rawSettings.archiveDossierFoundAt&&!Number.isNaN(new Date(rawSettings.archiveDossierFoundAt).getTime())
    ?new Date(rawSettings.archiveDossierFoundAt).toISOString()
    :null;
  const archiveCodeValue=/^RB-\d{3,4}-[A-Z0-9]{7}$/.test(String(rawSettings.archiveCodeValue||'').toUpperCase())
    ?String(rawSettings.archiveCodeValue).toUpperCase()
    :'';
  const fourthQuestionMarkUnlockedAt=rawSettings.fourthQuestionMarkUnlockedAt&&!Number.isNaN(new Date(rawSettings.fourthQuestionMarkUnlockedAt).getTime())
    ?new Date(rawSettings.fourthQuestionMarkUnlockedAt).toISOString()
    :null;
  const playlists=asArray(source.playlists).map(normalizePlaylist),playlistIds=new Set();
  for(const p of playlists){const original=p.id;let suffix=1;while(playlistIds.has(p.id))p.id=original+'-recovered-'+suffix++;playlistIds.add(p.id);}
  const user = {
    ...portableFields(source,['app','data','recovery','exportedAt','createdAt','version','episodes','episodeStates','ratings','playlists','pinned','favorites','history','listenHistory','settings','updatedAt']),
    version: BACKUP_VERSION, episodes,
    playlists,
    pinned: [...new Set(asArray(source.pinned || source.favorites).map(Number).filter(Number.isFinite))],
    history: normalizeHistory(source.history || source.listenHistory, episodes),
    settings: {
      ...base.settings, ...rawSettings, noteConflicts,
      preferredService: STREAMING_SERVICES.some((service) => service.id === rawSettings.preferredService) ? rawSettings.preferredService : DEFAULT_STREAMING_SERVICE,
      preferredServiceOnly: rawSettings.preferredServiceOnly === true,
      reducedMotion: rawSettings.reducedMotion === true,
      appearance: ['system','light','dark'].includes(rawSettings.appearance)?rawSettings.appearance:'dark',
      episodeView: ['compact','detailed','cover'].includes(rawSettings.episodeView) ? rawSettings.episodeView : 'compact',
      recommendationHistory: asArray(rawSettings.recommendationHistory).map(Number).filter(Number.isFinite).slice(-30),
      snoozedRecommendations: snoozed, hiddenRecommendations: [...new Set(hidden)], featureFeedback: feedback,
      queue: [...new Set(queue)], filters: { ...base.settings.filters, ...(rawSettings.filters || {}) },
      profileName, profileFavoriteNrs, profileSetupSeen: Boolean(rawSettings.profileSetupSeen || profileName || profileFavoriteNrs.some(Boolean)),
      archiveUnlockedAt: rawSettings.archiveUnlockedAt && !Number.isNaN(new Date(rawSettings.archiveUnlockedAt).getTime())
        ? new Date(rawSettings.archiveUnlockedAt).toISOString() : null,
      archiveUnlockTotal: Math.max(0,Number(rawSettings.archiveUnlockTotal)||0),
      archiveCelebrationSeen: Boolean(rawSettings.archiveCelebrationSeen),
      archiveDossierFoundAt,
      archiveShareStyle: archiveDossierFoundAt&&rawSettings.archiveShareStyle==='gold'?'gold':'normal',
      archiveCodeValue: archiveDossierFoundAt?archiveCodeValue:'',
      fourthQuestionMarkUnlockedAt: archiveDossierFoundAt?fourthQuestionMarkUnlockedAt:null,
    }, updatedAt: source.updatedAt || null,
  };
  const datedEpisodes = new Set(user.history.map(item => item.nr));
  for (const [nr,status] of Object.entries(user.episodes)) {
    if (status.heard && status.heardAt && !Number.isNaN(Date.parse(status.heardAt))) {
      status.heardAt = new Date(status.heardAt).toISOString();
      if (!datedEpisodes.has(Number(nr))) {
        user.history.push({ id: `legacy-${nr}-${status.heardAt}`, nr: Number(nr), at: status.heardAt });
      }
    }
  }
  if(!rawSettings.filters?.group){const old=rawSettings.filters?.collection||'all';user.settings.filters.group=old==='main'?'main':old==='all'?'central':'all';if(old==='main')user.settings.filters.collection='all';}
  user.history.sort((a,b) => new Date(b.at) - new Date(a.at));
  // Migrate the verified old preview order; only versioned old local state or backups.
  if(['1.5.13','1.5.14'].includes(source.version)) {
    const move=nr=>({243:244,244:245,245:243}[Number(nr)]||Number(nr));
    const moveList=list=>list.map(move);
    user.episodes=Object.fromEntries(Object.entries(user.episodes).map(([nr,value])=>[move(nr),value]));
    user.playlists=user.playlists.map(p=>({...p,episodeNrs:moveList(p.episodeNrs)}));
    user.pinned=moveList(user.pinned);
    user.history=user.history.map(item=>({...item,nr:move(item.nr)}));
    for(const field of ['queue','profileFavoriteNrs','recommendationHistory','hiddenRecommendations'])user.settings[field]=moveList(user.settings[field]);
    user.settings.snoozedRecommendations=Object.fromEntries(Object.entries(user.settings.snoozedRecommendations).map(([nr,value])=>[move(nr),value]));
    user.settings.noteConflicts=Object.fromEntries(Object.entries(user.settings.noteConflicts).map(([nr,value])=>[move(nr),value]));
  }
  return user;
}
const sameData=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function rememberNoteConflict(user,nr,...values){
  if(!user?.settings)return;
  const conflicts=user.settings.noteConflicts||(user.settings.noteConflicts={});
  const alternatives=[...new Set([...(conflicts[nr]||[]),...values.filter(v=>typeof v==='string')])];
  if(alternatives.length>1)conflicts[nr]=alternatives;
}
export function conflictError(message){return Object.assign(new Error(message),{name:'ConflictError'});}
function preserveConcurrentNotes(base,local,latest,merged){
  for(const [nr,status] of Object.entries(local.episodes||{})){
    const before=base?.episodes?.[nr]?.note||'',a=status?.note||'',b=latest?.episodes?.[nr]?.note||'';
    if(a!==before&&b!==before&&a!==b)rememberNoteConflict(merged,nr,a,b,...(latest.settings?.noteConflicts?.[nr]||[]));
  }
  return merged;
}
export function mergeFavoriteSlots(base,local,latest){
  const slots=Array.from({length:3},(_,i)=>{
    const a=base[i]||0,b=local[i]||0,r=latest[i]||0;
    if(a!==b&&a!==r&&b!==r)throw conflictError('Dieser Favoritenplatz wurde in einem anderen Tab geändert. Öffne das Profil erneut und entscheide bewusst.');
    return a===b?r:b;
  });
  if(new Set(slots.filter(Boolean)).size!==slots.filter(Boolean).length)throw new Error('Zwei Favoritenänderungen widersprechen sich. Bitte wähle die Plätze erneut.');
  return slots;
}
export function mergeOrderedMembers(base,local,latest){
  const removed=new Set(base.filter(v=>!local.includes(v)));
  const added=local.filter(v=>!base.includes(v));
  const result=latest.filter(v=>!removed.has(v));
  for(const v of added)if(!result.includes(v))result.push(v);
  const localCommon=local.filter(v=>base.includes(v)&&result.includes(v));
  const baseCommon=base.filter(v=>local.includes(v)&&result.includes(v));
  if(!sameData(localCommon,baseCommon)){
    // Apply changed relative pairs to the latest list, without reordering unchanged pairs.
    for(let i=0;i<localCommon.length;i++)for(let j=i+1;j<localCommon.length;j++){
      const left=localCommon[i],right=localCommon[j];
      if(baseCommon.indexOf(left)<baseCommon.indexOf(right))continue;
      const x=result.indexOf(left),y=result.indexOf(right);
      if(x>y){result.splice(x,1);result.splice(y,0,left);}
    }
  }
  return result;
}
const objectData=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
export function mergeLocalChanges(base,local,latest,path='') {
  if(base===undefined&&/^episodes\.\d+$/.test(path)&&objectData(local)&&objectData(latest))base=normalizeEpisodeState({});
  if(sameData(base,local))return cloneUserData(latest);
  if(sameData(base,latest))return cloneUserData(local);
  if(Array.isArray(base)&&Array.isArray(local)&&Array.isArray(latest)){
    if(path==='settings.profileFavoriteNrs')return mergeFavoriteSlots(base,local,latest);
    if(/^settings\.noteConflicts\.\d+$/.test(path))return [...new Set([...latest,...local])];
    if(path==='playlists.item.episodeNrs')return mergeOrderedMembers(base,local,latest);
    if(path==='history'||path==='playlists'){
      const bm=new Map(base.map(v=>[v.id,v])),lm=new Map(local.map(v=>[v.id,v])),rm=new Map(latest.map(v=>[v.id,v]));
      for(const id of new Set([...bm.keys(),...lm.keys()])){
        if(sameData(bm.get(id),lm.get(id)))continue;
        if(!lm.has(id))rm.delete(id);
        else if(path==='playlists'&&bm.has(id)&&!rm.has(id))throw conflictError('Die Playlist wurde in einem anderen Tab gelöscht. Deine Änderung wurde nicht übernommen.');
        else if(path==='history'&&!bm.has(id)&&String(id).startsWith('initial-')&&latest.some(v=>v.nr===lm.get(id).nr&&!bm.has(v.id)&&String(v.id).startsWith('initial-')))continue;
        else rm.set(id,mergeLocalChanges(bm.get(id),lm.get(id),rm.get(id),path+'.item'));
      }
      return [...rm.values()];
    }
    if(['pinned','settings.queue','settings.hiddenRecommendations'].includes(path)){
      const removed=new Set(base.filter(v=>!local.includes(v)));
      const additions=latest.filter(v=>!base.includes(v)&&!local.includes(v));
      return [...new Set([...local.filter(v=>!base.includes(v)||latest.includes(v)),...additions])].filter(v=>!removed.has(v));
    }
  }
  if(objectData(local)&&objectData(latest)&&(objectData(base)||base===undefined)){
    const out=cloneUserData(latest),b=base||{};
    for(const k of new Set([...Object.keys(b),...Object.keys(local)])){
      if(['__proto__','constructor','prototype'].includes(k))continue;
      if(sameData(b[k],local[k]))continue;
      if(!Object.hasOwn(local,k))delete out[k];
      else out[k]=mergeLocalChanges(b[k],local[k],latest[k],path?path+'.'+k:k);
    }
    return path===''?preserveConcurrentNotes(base,local,latest,out):out;
  }
  return cloneUserData(local);
}
export function reconcileHistory(user){
  const counts=new Map();
  for(const item of user.history){const old=counts.get(item.nr);counts.set(item.nr,{count:(old?.count||0)+1,at:!old||item.at>old.at?item.at:old.at});}
  for(const [nr,entry] of counts){const status=user.episodes[nr]||(user.episodes[nr]=normalizeEpisodeState({}));status.heard=true;status.listenCount=Math.max(entry.count,Number(status.listenCount)||0);if(!status.heardAt||entry.at>status.heardAt)status.heardAt=entry.at;}
  user.history.sort((a,b)=>new Date(b.at)-new Date(a.at));return user;
}
export function completionPercent(heard,total){if(!total||!heard)return 0;if(heard>=total)return 100;return Math.min(99.9,Math.max(0.1,Math.round(heard/total*1000)/10));}
const EPOCH_KEY='userWriteEpochV2',RECOVERY_KEY='userRecoveryBeforeReplaceV2',NOTE_PREFIX='fallkartei-v2-note-draft:';
let localBaseline=null,localEpoch=0,writeQueue=Promise.resolve(),pendingWrites=0,writeChannel=null,lastWriteError=null;
const noteTabId=uid('tab');const recoveredDrafts=new Map();const FAILED_PREFIX='fallkartei-v2-unsaved:';const FAILED_KEY=FAILED_PREFIX+noteTabId;
let atomicPending=false,volatileRecovery=null;
function keepFailedWrite(base,local){
  const draft={epoch:localEpoch,base:cloneUserData(base),local:cloneUserData(local)};
  try{localStorage.setItem(FAILED_KEY+':'+uid('edit'),JSON.stringify(draft));}
  catch(error){volatileRecovery=draft;console.warn('Unsaved snapshot could not be cached',error);}
}
export function hasVolatileRecovery(){return Boolean(volatileRecovery);}
export function pendingRecovery(){const result=volatileRecovery&&volatileRecovery.epoch===localEpoch?[{...volatileRecovery,key:null,raw:null}]:[];try{for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(!key?.startsWith(FAILED_PREFIX))continue;const raw=localStorage.getItem(key),v=JSON.parse(raw);if(v.epoch===localEpoch&&v.base&&v.local)result.push({key,raw,...v});}}catch(error){console.warn(error);}return result;}
// Recovery is deliberately stricter than ordinary concurrent editing: never
// replay a stale draft over a field that has since been changed successfully.
export function recoveryConflicts(base,draft,current,path=''){
  if(sameData(base,draft)||sameData(base,current)||sameData(draft,current))return [];
  if(path==='updatedAt'||path==='version'||path.endsWith('.updatedAt'))return [];
  if(objectData(draft)&&objectData(current)&&(base===undefined||objectData(base))){
    const old=base||{};return [...new Set([...Object.keys(old),...Object.keys(draft)])].filter(k=>!['__proto__','constructor','prototype'].includes(k)).flatMap(k=>recoveryConflicts(old[k],draft[k],current[k],path?path+'.'+k:k));
  }
  return [{path,current:cloneUserData(current),draft:cloneUserData(draft)}];
}
export async function discardRecoveryDraft(d){
  if(d.epoch!==localEpoch)return false;
  if(d.key===null){if(!volatileRecovery||!sameData(d.local,volatileRecovery.local)||!sameData(d.base,volatileRecovery.base))return false;volatileRecovery=null;}
  else{try{
    const key='recoveryReceipt:'+d.key;
    await userTransaction((raw,epoch,store)=>{
      if(epoch!==d.epoch||localStorage.getItem(d.key)!==d.raw)throw conflictError('Der Entwurf wurde inzwischen geändert.');
      // Commit the discard before removing the LocalStorage copy. A racing tab
      // or interrupted deletion can no longer reapply a discarded draft.
      store.put({epoch,held:[]},key);return {write:false};
    },key);
    if(localStorage.getItem(d.key)!==d.raw)return false;localStorage.removeItem(d.key);
  }catch{return false;}}
  if(!pendingRecovery().length)lastWriteError=null;
  return true;
}
// Partition the draft against the latest committed profile. Arrays are treated
// as whole fields, and related hearing data is kept together if any part conflicts.
function recoveryChanges(base,draft,current,keys=[]){
  const path=keys.join('.');
  if(sameData(base,draft)||sameData(draft,current)||path==='version'||path==='updatedAt'||path.endsWith('.updatedAt'))return [];
  if(objectData(base)&&objectData(draft)&&objectData(current)){
    return [...new Set([...Object.keys(base),...Object.keys(draft)])].filter(k=>!['__proto__','constructor','prototype'].includes(k)).flatMap(k=>recoveryChanges(base[k],draft[k],current[k],[...keys,k]));
  }
  if(base===undefined&&objectData(draft)&&objectData(current)&&/^episodes\.\d+$/.test(path)){
    const empty=normalizeEpisodeState({});
    return recoveryChanges(empty,draft,current,keys);
  }
  return [{keys,path,base:cloneUserData(base),draft:cloneUserData(draft),current:cloneUserData(current),conflict:!sameData(base,current)}];
}
function setRecoveryValue(target,keys,value){
  let obj=target;
  for(const k of keys.slice(0,-1)){if(!objectData(obj[k]))obj[k]={};obj=obj[k];}
  const key=keys[keys.length-1];
  if(value===undefined)delete obj[key];else obj[key]=cloneUserData(value);
}
export function planRecovery(base,draft,current){
  const changes=recoveryChanges(base,draft,current);
  const related=x=>x.path==='history'||/^episodes\.\d+(?:\.(?:heard|rating|heardAt|listenCount))?$/.test(x.path);
  const hearingConflict=changes.some(x=>x.conflict&&related(x));
  const held=changes.filter(x=>x.conflict||(hearingConflict&&related(x))).map(x=>({...x,dependent:!x.conflict}));
  const safe=changes.filter(x=>!held.some(y=>y.path===x.path));
  const next=cloneUserData(current);
  for(const x of safe)setRecoveryValue(next,x.keys,x.draft);
  for(const [nr,status] of Object.entries(next.episodes||{}))if(!sameData(status,current.episodes?.[nr]))status.updatedAt=nowIso();
  return {next,safe,held};
}
export function residualRecovery(current,held){
  const base=cloneUserData(current),local=cloneUserData(current);
  for(const x of held){setRecoveryValue(base,x.keys,x.base);setRecoveryValue(local,x.keys,x.draft);}
  return {base,local};
}
// The durable receipt is authoritative for exports too. A failed narrowing
// must not resurrect fields already applied or explicitly discarded.
export function recoveryExportSnapshot(current,draft,receipt){
  if(receipt&&receipt.epoch===draft.epoch&&Array.isArray(receipt.held)){
    // A held field can converge through a later successful edit. Do not
    // advertise already fulfilled fields, or offer an identical residual.
    const held=receipt.held.filter(x=>!sameData(x.keys.reduce((value,key)=>value?.[key],current),x.draft));
    if(!held.length)return {kind:'saved',data:cloneUserData(current)};
    const residual=residualRecovery(current,held);
    return {kind:'residual',data:residual.local,fields:held.map(x=>x.path)};
  }
  if(receipt&&receipt.epoch===draft.epoch&&receipt.remaining){
    const plan=planRecovery(receipt.remaining.base,receipt.remaining.local,current);
    const held=[...plan.safe,...plan.held];
    if(!held.length)return {kind:'saved',data:cloneUserData(current)};
    return {kind:'residual',data:residualRecovery(current,held).local,fields:held.map(x=>x.path)};
  }
  return {kind:'raw',data:cloneUserData(draft.local)};
}
export async function emergencyExportSnapshots(){
  const requestedEpoch=localEpoch;
  const drafts=pendingRecovery(),out=[];
  if(!drafts.length){
    try{const result=await readBackupSnapshot(requestedEpoch,{allowFailedWrite:true});out.push({kind:'saved',data:result.data});}
    catch{out.push({kind:'memory',data:cloneUserData(appState.user)});}
    return out;
  }
  for(const draft of drafts){
    try{
      const result=await userTransaction((raw,epoch,store,legacy,receipt)=>{
        if(epoch!==draft.epoch||epoch!==requestedEpoch||epoch!==localEpoch)throw conflictError('Der Entwurf gehört zu einem älteren Profil.');
        if(receipt&&receipt.epoch!==epoch)throw conflictError('Die Wiederherstellungsquittung gehört zu einem älteren Profil.');
        const current=reconcileHistory(normalizeUser(raw||{}));
        return {write:false,saved:current,snapshot:recoveryExportSnapshot(current,draft,receipt)};
      },draft.key===null?null:'recoveryReceipt:'+draft.key);
      if(!out.some(x=>x.kind==='saved'))out.push({kind:'saved',data:result.saved});
      if(result.snapshot.kind!=='saved')out.push({...result.snapshot,sourceKey:draft.key});
    }catch{out.push({kind:'raw',sourceKey:draft.key,data:cloneUserData(draft.local)});}
  }
  return out;
}
function narrowRecoveryDraft(d,remaining){
  const replacement={epoch:d.epoch,...remaining};
  if(d.key===null){
    if(!volatileRecovery||!sameData(d.base,volatileRecovery.base)||!sameData(d.local,volatileRecovery.local))throw conflictError('Der Entwurf wurde inzwischen geändert. Bitte prüfe ihn erneut.');
    volatileRecovery=replacement;return {...replacement,key:null,raw:null};
  }
  try{
    if(localStorage.getItem(d.key)!==d.raw)throw conflictError('Der Entwurf wurde inzwischen geändert. Bitte prüfe ihn erneut.');
    const raw=JSON.stringify(replacement);localStorage.setItem(d.key,raw);return {...replacement,key:d.key,raw};
  }catch(error){throw new Error('Konfliktfreie Änderungen wurden gespeichert. Der ursprüngliche Entwurf konnte nicht verkleinert werden und bleibt zur Sicherheit erhalten. Bitte erneut prüfen oder als Notfall-Backup sichern.');}
}
export async function retryPendingRecovery(){
  const drafts=pendingRecovery(),blocked=[];let restored=0;
  for(const d of drafts){
    let plan,remaining;
    const recoveryKey=d.key===null?null:'recoveryReceipt:'+d.key;
    await commitUserChange((current,{store,receipt,epoch})=>{
      if(d.epoch!==epoch)throw conflictError('Der Entwurf gehört zu einem älteren Profil.');
      if(d.key!==null&&localStorage.getItem(d.key)!==d.raw)throw conflictError('Der Entwurf wurde inzwischen geändert. Bitte prüfe ihn erneut.');
      if(receipt&&receipt.epoch!==epoch)throw conflictError('Der Entwurf gehört zu einem älteren Profil.');
      // The key is unique to one failed write. A prior receipt is authoritative,
      // including after a crash or a failed LocalStorage update.
      const source=receipt?(Array.isArray(receipt.held)?(receipt.held.length?residualRecovery(current,receipt.held):null):receipt.remaining):d;
      plan=source?planRecovery(source.base,source.local,current):{next:current,safe:[],held:[]};
      remaining=plan.held.length?residualRecovery(plan.next,plan.held):null;
      if(recoveryKey)store.put({epoch,held:plan.held.map(({keys,path,base,draft})=>({keys,path,base,draft}))},recoveryKey);
      return plan.next;
    },{allowFailedWrite:true,recoveryKey});
    restored+=plan.safe.length;
    if(plan.held.length){
      const residual=narrowRecoveryDraft(d,remaining);
      blocked.push({draft:residual,conflicts:plan.held});
    }else if(!await discardRecoveryDraft(d))throw new Error('Änderungen wurden gespeichert. Der Entwurf konnte nicht entfernt werden und bleibt zur Sicherheit erhalten.');
  }
  if(blocked.length){const error=conflictError('Der gespeicherte Stand hat sich seit dem Entwurf geändert.');error.name='RecoveryConflictError';error.conflicts=blocked[0].conflicts;error.draft=blocked[0].draft;error.restored=restored;error.remainingDrafts=blocked.length;throw error;}
  return appState.user;
}
function storageFailure(error){console.error(error);if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent('fallkartei-storage-error',{detail:{name:error?.name||'Error',message:String(error?.message||error),atomic:Boolean(error?.atomic),volatile:hasVolatileRecovery()}}));}
function transactionError(error){return error instanceof Error||error instanceof DOMException?error:new Error(error?.message||'Speicherung abgebrochen.');}
async function userTransaction(transform,extraKey=null){
  const db=await openDB();return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE_NAME,'readwrite'),store=tx.objectStore(STORE_NAME);
    let result,failure;const current=store.get(USER_KEY),epoch=store.get(EPOCH_KEY),legacy=store.get(LEGACY_USER_KEY),extra=extraKey?store.get(extraKey):null;
    (extra||legacy).onsuccess=()=>{try{result=transform(current.result,Number(epoch.result)||0,store,legacy.result,extra?.result);if(result.write)store.put(result.user,USER_KEY);}catch(e){failure=transactionError(e);try{tx.abort();}catch{}}};
    tx.oncomplete=()=>resolve(result);tx.onerror=event=>{failure=failure||event.target?.error||tx.error;};tx.onabort=()=>reject(transactionError(failure||tx.error));
  });
}
function noteDrafts(user){
  try{
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);if(!key?.startsWith(NOTE_PREFIX))continue;
      const raw=localStorage.getItem(key),draft=JSON.parse(raw);
      if(draft.epoch!==localEpoch||!Number.isSafeInteger(draft.nr)||draft.nr<=0||typeof draft.note!=='string')continue;
      const st=user.episodes[draft.nr]||(user.episodes[draft.nr]=normalizeEpisodeState({}));
      if(typeof draft.baseNote==='string'&&st.note!==draft.baseNote&&st.note!==draft.note)rememberNoteConflict(user,draft.nr,st.note,draft.note);
      if(st.note===draft.baseNote||!st.updatedAt||draft.at>=st.updatedAt){st.note=draft.note;st.updatedAt=draft.at;}
      recoveredDrafts.set(key,raw);
    }
  }catch(error){storageFailure(error);}return user;
}
async function synchronizeUser(){
  if(pendingWrites||appState.debugArchivePreview||!localBaseline||!sameData(appState.user,localBaseline))return;
  const previous=appState.user;const result=await userTransaction((raw,epoch)=>({user:normalizeUser(raw||{}),epoch,write:false}));
  if(pendingWrites||appState.user!==previous||!sameData(appState.user,localBaseline))return;
  if(result.epoch!==localEpoch){storageFailure(new Error('Daten wurden in einem anderen Tab ersetzt. Bitte neu laden.'));return;}
  if(!sameData(result.user,appState.user)){appState.user=result.user;localBaseline=cloneUserData(result.user);if(typeof window!=='undefined')window.dispatchEvent(new Event('fallkartei-user-synced'));}
}
export async function loadUser() {
  let legacy=null;
  if(!await dbGet(USER_KEY)){for(const key of LEGACY_USER_KEYS){legacy=await dbGet(key);if(legacy)break;}}
  const result=await userTransaction((raw,epoch,store,legacyState)=>{localEpoch=epoch;const source=raw||legacyState||legacy;if(source&&source.version!==BACKUP_VERSION)store.put({at:nowIso(),data:source},'userRecoveryBeforeMigration');return {user:reconcileHistory(noteDrafts(normalizeUser(source||{}))),epoch,write:true};});
  appState.user=result.user;localBaseline=cloneUserData(result.user);localEpoch=result.epoch;
  try{for(const [key,value] of recoveredDrafts){if(localStorage.getItem(key)===value)localStorage.removeItem(key);}}catch(error){storageFailure(error);}recoveredDrafts.clear();
  if(typeof window!=='undefined'&&!writeChannel){if(typeof BroadcastChannel==='function'){writeChannel=new BroadcastChannel('fallkartei-user-v2');writeChannel.onmessage=()=>synchronizeUser().catch(storageFailure);}window.addEventListener('focus',()=>synchronizeUser().catch(storageFailure));}
  return appState.user;
}
let archiveDebugUserSnapshot=null;
function cloneUserData(value) {
  if(value===undefined)return undefined;
  if(typeof structuredClone==='function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}
export function beginArchiveDebugSession() {
  if(!appState.user) return false;
  if(!archiveDebugUserSnapshot) archiveDebugUserSnapshot=cloneUserData(appState.user);
  appState.debugArchivePreview=true;
  return true;
}
export function endArchiveDebugSession() {
  if(archiveDebugUserSnapshot) appState.user=cloneUserData(archiveDebugUserSnapshot);
  archiveDebugUserSnapshot=null;
  appState.debugArchivePreview=false;
  return appState.user;
}
// Staged mutations are built from the committed snapshot inside the write transaction.
// A failed destructive operation is never exposed to appState or queued for retry.
export function userWriteEpoch(){return localEpoch;}
export async function commitUserChange(transform,{replace=false,allowFailedWrite=false,recoveryKey=null,recoverFailed=false,expectedEpoch}={}){
  if(atomicPending)throw conflictError('Ein anderer Speichervorgang läuft bereits.');
  if(appState.debugArchivePreview)throw conflictError('Dieser Vorgang ist in der Vorschau nicht möglich.');
  atomicPending=true;
  let failedDraft=null;
  if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent('fallkartei-atomic-busy',{detail:true}));
  try{
    await writeQueue;
    if(lastWriteError&&!allowFailedWrite)throw lastWriteError;
    pendingWrites++;
    try{
      const result=await userTransaction((raw,epoch,store,legacy,receipt)=>{
        if(epoch!==localEpoch)throw conflictError('Daten wurden in einem anderen Tab ersetzt. Bitte neu laden.');
        if(expectedEpoch!==undefined&&epoch!==expectedEpoch)throw conflictError('Die Aktion gehört zu einem älteren Profil. Bitte prüfe den aktuellen Stand.');
        const current=reconcileHistory(normalizeUser(raw||{}));
        const user=reconcileHistory(normalizeUser(transform(cloneUserData(current),{store,receipt,epoch})));
        user.version=BACKUP_VERSION;user.updatedAt=nowIso();
        if(recoverFailed)failedDraft={base:current,local:user};
        if(replace){store.put({at:nowIso(),data:raw||defaultUser()},RECOVERY_KEY);store.put(epoch+1,EPOCH_KEY);}
        return {user,epoch:replace?epoch+1:epoch,write:true};
      },recoveryKey);
      localEpoch=result.epoch;localBaseline=cloneUserData(result.user);appState.user=result.user;
      lastWriteError=null;writeChannel?.postMessage({updated:true});
      if(typeof window!=='undefined')window.dispatchEvent(new Event('fallkartei-user-synced'));
      return result.user;
    }finally{pendingWrites--;}
  }catch(error){
    if(!['ConflictError','RecoveryConflictError'].includes(error?.name)){
      const normalized=transactionError(error);
      // Non-destructive input may be recovered explicitly, but never replay
      // destructive actions automatically. Drafts use the actual DB base.
      if(failedDraft&&!sameData(failedDraft.base,failedDraft.local)){
        keepFailedWrite(failedDraft.base,failedDraft.local);
        normalized.atomic=false;
      }else normalized.atomic=true;
      storageFailure(normalized);throw normalized;
    }
    throw error;
  }finally{atomicPending=false;if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent('fallkartei-atomic-busy',{detail:false}));}
}
export function saveUser(immediate=false,{replace=false}={}) {
  if(!appState.user||appState.debugArchivePreview)return Promise.resolve();
  if(replace){const candidate=cloneUserData(appState.user);appState.user=cloneUserData(localBaseline||defaultUser());return commitUserChange(()=>candidate,{replace:true});}
  if(atomicPending){const rejected=Promise.reject(conflictError('Ein Speichervorgang läuft bereits. Bitte versuche es erneut.'));rejected.catch(()=>{});return rejected;}
  appState.user.version=BACKUP_VERSION;appState.user.updatedAt=nowIso();
  const snapshot=cloneUserData(appState.user);pendingWrites++;
  const job=writeQueue.then(async()=>{
    const result=await userTransaction((raw,epoch,store)=>{
      if(epoch!==localEpoch)throw new Error('Daten wurden in einem anderen Tab ersetzt. Bitte neu laden.');
      let user;
      if(replace){store.put({at:nowIso(),data:raw||defaultUser()},RECOVERY_KEY);store.put(epoch+1,EPOCH_KEY);user=snapshot;}
      else user=mergeLocalChanges(localBaseline||defaultUser(),snapshot,raw?normalizeUser(raw):defaultUser());
      user=reconcileHistory(user);user.version=BACKUP_VERSION;
      return {user,epoch:replace?epoch+1:epoch,write:true};
    });
    localEpoch=result.epoch;lastWriteError=null;
    if(pendingWrites===1&&sameData(appState.user,snapshot)){appState.user=result.user;localBaseline=cloneUserData(result.user);}
    else localBaseline=snapshot;
    writeChannel?.postMessage({updated:true});if(typeof window!=='undefined'&&pendingWrites===1)window.dispatchEvent(new Event('fallkartei-user-synced'));return result.user;
  });
  const settled=job.finally(()=>{pendingWrites--;});
  writeQueue=settled.catch(error=>{lastWriteError=error?.name==='ConflictError'?null:error;if(error?.name!=='ConflictError')keepFailedWrite(localBaseline||defaultUser(),appState.user);if(!pendingWrites&&localBaseline)appState.user=cloneUserData(localBaseline);storageFailure(error);});return settled;
}
export async function syncUser(){await writeQueue;await synchronizeUser();}
export function noteConflictRevision(nr,user=appState.user){return JSON.stringify([user?.episodes?.[nr]?.note||'',user?.episodes?.[nr]?.updatedAt||null,user?.settings?.noteConflicts?.[nr]||[]]);}
export async function flushUser(){await writeQueue;if(lastWriteError)throw lastWriteError;await synchronizeUser();return appState.user;}
function requireBackupEpoch(epoch,requestedEpoch){
  if(epoch!==requestedEpoch||epoch!==localEpoch)
    throw conflictError('Dein Profil wurde in einem anderen Tab ersetzt. Lade neu, bevor du ein Backup exportierst.');
}
export async function readBackupSnapshot(requestedEpoch=localEpoch,{allowFailedWrite=false}={}){
  await writeQueue;
  return userTransaction((raw,epoch)=>{
    requireBackupEpoch(epoch,requestedEpoch);
    if(lastWriteError&&!allowFailedWrite)throw lastWriteError;
    if(!raw)throw new Error('Kein gespeicherter Profilstand verfügbar. Bitte lade die App neu.');
    return {write:false,epoch,data:raw,exportedAt:nowIso()};
  });
}
export async function recordBackupExport({epoch,data,exportedAt}){
  await writeQueue;
  const result=await userTransaction((raw,savedEpoch)=>{
    if(savedEpoch!==epoch||localEpoch!==epoch||!raw)return {write:false};
    if(raw.settings.lastBackupAt&&raw.settings.lastBackupAt>exportedAt)return {write:false};
    const settings={...raw.settings,lastBackupAt:exportedAt,lastBackupActivityCount:activityCount(data),backupReminderDismissedAt:null};
    return {write:true,user:{...raw,settings}};
  });
  if(result.write){
    writeChannel?.postMessage({updated:true});
    await synchronizeUser();
  }
}
export async function clearRecoveryData(expectedEpoch=localEpoch){
  await userTransaction((raw,epoch,store)=>{
    if(epoch!==expectedEpoch)throw conflictError('Das Profil wurde ersetzt. Bitte prüfe die neuen Sicherungen vor dem Löschen.');
    store.delete(RECOVERY_KEY);store.delete('userRecoveryBeforeMigration');
    return {write:false};
  });
}
export async function recoverLegacyData(){return await dbGet(LEGACY_USER_KEY)||null;}
export async function recoverPersonalData(){
  const requestedEpoch=localEpoch;
  const read=async key=>{
    const result=await userTransaction((raw,epoch,store,legacy,backup)=>{
      requireBackupEpoch(epoch,requestedEpoch);
      return {write:false,data:backup?.data||null};
    },key);
    return result.data;
  };
  return await read(RECOVERY_KEY)||await read('userRecoveryBeforeMigration');
}
function createArchiveCode(settings) {
  const total=Math.max(0,Number(settings.archiveUnlockTotal)||0);
  const source=`${settings.archiveUnlockedAt||''}|${total}|DIE-FALLKARTEI`;
  let hash=2166136261;
  for(const char of source) {
    hash^=char.charCodeAt(0);
    hash=Math.imul(hash,16777619);
  }
  const code=Math.abs(hash>>>0).toString(36).toUpperCase().padStart(7,'0').slice(-7);
  return `RB-${String(total).padStart(3,'0')}-${code}`;
}
export function getArchiveCode() {
  const settings=appState.user?.settings;
  if(!settings?.archiveDossierFoundAt) return '';
  if(!/^RB-\d{3,4}-[A-Z0-9]{7}$/.test(String(settings.archiveCodeValue||''))) {
    settings.archiveCodeValue=createArchiveCode(settings);
    saveUser(true);
  }
  return settings.archiveCodeValue;
}
export function unlockArchiveDossier() {
  if(!appState.user?.settings?.archiveUnlockedAt&&!appState.debugArchivePreview) {
    return {first:false,unlocked:false,foundAt:null,style:'normal',code:''};
  }
  const settings=appState.user.settings;
  const first=!settings.archiveDossierFoundAt;
  if(first) {
    settings.archiveDossierFoundAt=nowIso();
    settings.archiveShareStyle='gold';
  }
  const code=getArchiveCode();
  if(first) saveUser(true);
  return {
    first,
    unlocked:Boolean(settings.archiveDossierFoundAt),
    foundAt:settings.archiveDossierFoundAt,
    style:settings.archiveShareStyle==='gold'?'gold':'normal',
    code,
  };
}
export function setArchiveShareStyle(style) {
  const settings=appState.user?.settings;
  if(!settings?.archiveDossierFoundAt) {
    if(settings) settings.archiveShareStyle='normal';
    return 'normal';
  }
  settings.archiveShareStyle=style==='gold'?'gold':'normal';
  saveUser();
  return settings.archiveShareStyle;
}
export function unlockFourthQuestionMark() {
  const settings=appState.user?.settings;
  if(!settings?.archiveDossierFoundAt) {
    return {first:false,unlocked:false,unlockedAt:null};
  }
  const first=!settings.fourthQuestionMarkUnlockedAt;
  if(first) {
    settings.fourthQuestionMarkUnlockedAt=nowIso();
    saveUser(true);
  }
  return {
    first,
    unlocked:Boolean(settings.fourthQuestionMarkUnlockedAt),
    unlockedAt:settings.fourthQuestionMarkUnlockedAt,
  };
}
export function episodeState(nr) {
  const key = Number(nr); if (!appState.user.episodes[key]) appState.user.episodes[key] = normalizeEpisodeState({});
  return appState.user.episodes[key];
}
function hearingState(user,nr){
  const key=Number(nr);
  return user.episodes[key]||(user.episodes[key]=normalizeEpisodeState({}));
}
function removeCompletedFromQueue(nr,user){
  const number=Number(nr),queue=user.settings?.queue;
  if(!Array.isArray(queue)||!queue.includes(number))return false;
  user.settings.queue=queue.filter(item=>item!==number);return true;
}
// A destructive confirmation must refer to the hearing state the user saw,
// not to unrelated notes or settings. IDs and dates are included.
export function hearingRevision(nr,user=appState.user){
  const s=user.episodes[nr]||{};
  return JSON.stringify([listenTotals(user,nr).total,Boolean(s.heard),s.rating??null,s.heardAt??null,
    user.history.filter(x=>Number(x.nr)===Number(nr)).map(x=>[x.id,x.at]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))]);
}
export function setHeardInUser(user,nr,heard,{addHistory=true,expected}={}){
  if(!heard&&expected!==undefined&&hearingRevision(nr,user)!==expected)
    throw conflictError('Der Hörstand hat sich geändert. Bitte prüfe die Folge und bestätige erneut.');
  const status=hearingState(user,nr),counts=listenTotals(user,nr);
  if(heard){
    if(!counts.total){
      const at=nowIso();
      status.listenCount=1;
      status.heardAt=addHistory?at:null;
      if(addHistory)user.history.unshift({id:uid('initial'),nr:Number(nr),at});
    }else status.listenCount=counts.total;
    status.heard=true;removeCompletedFromQueue(nr,user);
  }else{
    status.heard=false;status.rating=null;status.heardAt=null;status.listenCount=0;
    user.history=user.history.filter(item=>Number(item.nr)!==Number(nr));
  }
  status.updatedAt=nowIso();return status;
}
export function addListenToUser(user,nr){
  const counts=listenTotals(user,nr),status=hearingState(user,nr),at=nowIso();
  user.history.unshift({id:uid('listen'),nr:Number(nr),at});
  status.heard=true;status.listenCount=counts.total+1;
  if(!status.heardAt||new Date(at)>new Date(status.heardAt))status.heardAt=at;
  status.updatedAt=at;removeCompletedFromQueue(nr,user);return status;
}
// All hearing mutations derive their status and counter inside the same
// persisted read/write transaction. UI receives only committed snapshots.
export async function commitPersonalAction(mutate,{recoverFailed=false,expectedEpoch,capture=true}={}){
  let before,after,result,epoch=localEpoch;
  if(appState.debugArchivePreview){
    if(capture)before=cloneUserData(appState.user);
    result=mutate(appState.user);
    after=cloneUserData(appState.user);
  }else{
    const committed=await commitUserChange((user,context)=>{
      epoch=context.epoch;
      if(capture)before=cloneUserData(user);
      result=mutate(user);
      return user;
    },{allowFailedWrite:recoverFailed,recoverFailed,expectedEpoch});
    after=cloneUserData(committed);
  }
  return {before,after,epoch,result};
}
async function commitHearingChange(nr,mutate,{recoverFailed=false,capture=false,expectedEpoch}={}){
  const {before,after,epoch}=await commitPersonalAction(mutate,{recoverFailed,capture,expectedEpoch});
  const status=cloneUserData(after.episodes[Number(nr)]);
  return capture?{status,before,after,epoch}:status;
}
export async function setHeard(nr,heard,{addHistory=true,expected=heard?undefined:hearingRevision(nr),capture=false,expectedEpoch}={}){
  return commitHearingChange(nr,user=>setHeardInUser(user,nr,heard,{addHistory,expected}),{recoverFailed:heard,capture,expectedEpoch});
}
export async function addListen(nr,{expectedEpoch}={}){
  return commitHearingChange(nr,user=>addListenToUser(user,nr),{recoverFailed:true,expectedEpoch});
}
// A total counter can include imported historical listens without dates.
// Removing one recorded event must never discard those undated listens.
export function listenTotals(user,nr){
  const dated=user.history.filter(item=>Number(item.nr)===Number(nr)).length;
  const status=user.episodes[nr];
  const total=Math.max(dated,status?.heard?1:0,Number(status?.listenCount)||0);
  return {total,dated,undated:total-dated};
}
export function removeListenFromUser(user,id,{expectedLast,expected}={}){
  const index=user.history.findIndex(item=>String(item.id)===String(id||''));
  if(index<0)return null;
  const removed=user.history[index],nr=Number(removed.nr),counts=listenTotals(user,nr);
  if((expected!==undefined&&hearingRevision(nr,user)!==expected)||
     (typeof expectedLast==='boolean'&&expectedLast!==(counts.total===1))){
    throw conflictError('Der Hörstand hat sich geändert. Bitte prüfe die Folge und bestätige erneut.');
  }
  user.history.splice(index,1);
  const status=user.episodes[nr]||(user.episodes[nr]=normalizeEpisodeState({}));
  const remaining=user.history.filter(item=>Number(item.nr)===nr);
  status.listenCount=Math.max(remaining.length,counts.total-1);
  status.heard=status.listenCount>0;
  // Do not invent dates for the undated remainder. A deleted last known
  // date must not survive in heardAt, which normalizeUser would recreate.
  status.heardAt=remaining.length?remaining.reduce((latest,item)=>new Date(item.at)>new Date(latest)?item.at:latest,remaining[0].at):null;
  if(!status.heard)status.rating=null;
  status.updatedAt=nowIso();
  return {removed,status,remaining:status.listenCount,dated:remaining.length,undated:status.listenCount-remaining.length};
}
export async function removeListen(id,options={}){
  let before,result,epoch=localEpoch;
  if(appState.debugArchivePreview){
    before=cloneUserData(appState.user);
    result=removeListenFromUser(appState.user,id,options);
    return result?{...result,before,epoch}:null;
  }
  // Serialize against the current persisted profile, not a stale tab snapshot.
  // This also prevents duplicate deletion from subtracting twice.
  await commitUserChange((user,context)=>{
    epoch=context.epoch;before=cloneUserData(user);
    result=removeListenFromUser(user,id,options);
    return user;
  },{expectedEpoch:options.expectedEpoch});
  return result?{...result,before,epoch}:null;
}
// Undo one removal against the current profile, not a stale absolute counter.
export function restoreRemovedListenToUser(user,{removed,before,status:after}){
  if(!removed?.id||!before||!after)throw new Error('Ungültiger Rückgängig-Vorgang.');
  const existing=user.history.find(item=>String(item.id)===String(removed.id));
  if(existing){
    if(!sameData(existing,removed))throw conflictError('Die Kennung des Hörtermins wird bereits verwendet.');
    return false;
  }
  const nr=Number(removed.nr),counts=listenTotals(user,nr);
  const status=user.episodes[nr]||(user.episodes[nr]=normalizeEpisodeState({}));
  // Restore a rating only if this deletion cleared it and the episode is
  // still exactly at the deletion revision. Later ratings (including null)
  // and explicit changes in another tab are authoritative.
  if(!after.heard&&!counts.total&&sameData(status,after))status.rating=before.episodes[nr]?.rating??null;
  user.history.push(cloneUserData(removed));
  status.listenCount=counts.total+1;
  status.heard=true;
  if(!status.heardAt||new Date(removed.at)>new Date(status.heardAt))status.heardAt=removed.at;
  status.updatedAt=nowIso();
  return true;
}
export async function restoreRemovedListen(removal){
  if(appState.debugArchivePreview)return restoreRemovedListenToUser(appState.user,removal);
  let restored=false;
  await commitUserChange((user,{epoch})=>{
    if(removal.epoch!==undefined&&removal.epoch!==epoch)throw conflictError('Der Hörtermin gehört zu einem älteren Profil.');
    restored=restoreRemovedListenToUser(user,removal);return user;
  });
  return restored;
}
// Other undo actions use a conservative inverse patch. If a changed field
// was edited again, abort the entire inverse instead of overwriting it.
export async function undoUserChange(after,before,{epoch:expectedEpoch}={}){
  if(appState.debugArchivePreview){appState.user=mergeLocalChanges(after,before,appState.user);return;}
  return commitUserChange((current,{epoch})=>{
    if(expectedEpoch!==undefined&&expectedEpoch!==epoch)throw conflictError('Die Aktion gehört zu einem älteren Profil.');
    const inverse=planRecovery(after,before,current);
    if(inverse.held.length)throw conflictError('Seit der Aktion wurden betroffene Daten geändert. Rückgängig wurde zur Sicherheit abgebrochen.');
    return inverse.next;
  });
}
export function setRatingInUser(user,nr,desired,{expectedRating}={}){
  const current=user.episodes[nr]?.rating??null;
  if(expectedRating!==undefined&&current!==expectedRating&&current!==desired)
    throw conflictError('Die Bewertung wurde in einem anderen Tab geändert. Bitte erneut prüfen.');
  const status=hearingState(user,nr);
  if(current===desired)return status;
  if(desired&&!status.heard)setHeardInUser(user,nr,true);
  status.rating=desired;
  if(status.heard)removeCompletedFromQueue(nr,user);
  status.updatedAt=nowIso();return status;
}
export async function setRating(nr,rating,{capture=false,visible=appState.user.episodes[nr]?.rating??null,expectedEpoch}={}){
  const normalized=normalizeRating(rating);
  // Capture the user's selection, not a toggle of a later unseen DB value.
  const desired=normalized===visible?null:normalized;
  return commitHearingChange(nr,user=>setRatingInUser(user,nr,desired,{expectedRating:visible}),{recoverFailed:true,capture,expectedEpoch});
}
export function setNote(nr,note,{baseNote,expectedEpoch}={}) {
  if(expectedEpoch!==undefined&&expectedEpoch!==localEpoch)return Promise.reject(conflictError('Die Notiz gehört zu einem älteren Profil.'));
  const status=episodeState(nr),previous=String(status.note||''),next=String(note??'').slice(0,10000);
  if((typeof baseNote==='string'&&baseNote!==previous&&next!==previous)||appState.user.settings.noteConflicts?.[nr]?.length)rememberNoteConflict(appState.user,nr,previous,next);
  status.note=next;status.updatedAt=nowIso();
  const key=NOTE_PREFIX+Number(nr)+':'+noteTabId,draft=JSON.stringify({nr:Number(nr),baseNote:baseNote??previous,note:status.note,at:status.updatedAt,epoch:localEpoch});
  if(!appState.debugArchivePreview){try{localStorage.setItem(key,draft);}catch(error){storageFailure(error);}}
  const saved=saveUser(true);saved.then(()=>{try{if(localStorage.getItem(key)===draft)localStorage.removeItem(key);}catch(error){storageFailure(error);}},()=>{});
  return saved;
}
export async function resolveNoteConflict(nr,note,expected=noteConflictRevision(nr),{expectedEpoch}={}){
  return commitUserChange(user=>{
    if(noteConflictRevision(nr,user)!==expected)throw conflictError('Die Notiz wurde erneut geändert. Bitte prüfe alle Fassungen und entscheide noch einmal.');
    const options=user.settings.noteConflicts?.[nr]||[];
    if(!options.includes(note))throw conflictError('Diese Notizfassung ist nicht mehr verfügbar.');
    const status=hearingState(user,nr);
    status.note=note;status.updatedAt=nowIso();
    delete user.settings.noteConflicts[nr];return user;
  },{expectedEpoch});
}
export function setListMembership(list,nr,include,{prepend=false}={}){
  const index=list.indexOf(nr);
  if((index>=0)===include)return false;
  if(!include)list.splice(index,1);
  else if(prepend)list.unshift(nr);
  else list.push(nr);
  return true;
}
export function moveListMember(list,nr,direction,displayed){
  const shown=displayed.indexOf(nr),neighbor=displayed[shown+direction];
  if(shown<0||neighbor===undefined)return false;
  const index=list.indexOf(nr);
  if(index>=0&&list[index-direction]===neighbor)return false;
  if(index<0||list[index+direction]!==neighbor)throw conflictError('Die Reihenfolge wurde geändert. Bitte prüfe die Liste und versuche es erneut.');
  list[index]=neighbor;
  list[index+direction]=nr;
  return true;
}
export function togglePinned(nr) {
  const number = Number(nr); const list = appState.user.pinned; const index = list.indexOf(number);
  if (index >= 0) list.splice(index,1); else list.unshift(number); saveUser(); return index < 0;
}
export function toggleQueue(nr) {
  const number = Number(nr); const list = appState.user.settings.queue; const index = list.indexOf(number);
  if (index >= 0) list.splice(index,1); else list.push(number); saveUser(); return index < 0;
}
export function removeFromQueue(nr) { appState.user.settings.queue = appState.user.settings.queue.filter((item) => item !== Number(nr)); saveUser(); }
export function addManyToQueue(nrs) { const queue = appState.user.settings.queue; for (const nr of nrs.map(Number)) if (Number.isFinite(nr) && !queue.includes(nr)) queue.push(nr); saveUser(); }
export function moveQueueItem(nr,direction) {
  const queue = appState.user.settings.queue; const index = queue.indexOf(Number(nr)); const next = clamp(index + direction,0,queue.length - 1);
  if (index < 0 || index === next) return; [queue[index],queue[next]] = [queue[next],queue[index]]; saveUser();
}
export const ARCHIVE_CATEGORIES = Object.freeze({"main":"Hauptreihe","advent":"Adventskalender","special":"Sonderhörspiele","topsecret":"Top Secret Edition","short":"Kurzgeschichten","planetarium":"Planetarium","live":"Live-Hörspiele","remake":"Neuvertonungen","dr3i":"DiE DR3i","film":"Kino-Hörspiele","reading":"Lesungen & Hörbücher","crimes":"Rocky Beach Crimes","foreign":"Internationale Hörspiele","other":"Weitere Audio-Specials"});
export function episodeCategory(episode) { return episode?.archiveCategory || (episode?.nr>=10007&&episode?.nr<=10013?'advent':episode?.collection||'main'); }
export function episodeCategoryLabel(episode) { return ARCHIVE_CATEGORIES[episodeCategory(episode)]||'Sonderhörspiel'; }
export const ARCHIVE_GROUPS=Object.freeze({central:'Sammlung',main:'Hauptreihe',specials:'Specials',remakes:'Neuvertonungen',archive:'Archiv',all:'Alles'});
export const AVAILABILITY_LABELS=Object.freeze({streaming:'Streaming',physical:'CD / Kassette / DVD',event:'Veranstaltung',historical:'Historische Ausgabe',announced:'Angekündigt',unknown:'Nicht bestätigt'});
export function episodeAvailability(episode){
  if(!availableEpisode(episode)&&(episodeCategory(episode)==='main'||episode.availability==='announced'||episode.releaseDate))return'announced';
  if(episode.availability==='announced'&&availableEpisode(episode))return [episode.spotifyUrl,episode.appleMusicUrl,episode.bookbeatUrl,episode.amazonMusicUrl,episode.youtubeMusicUrl,episode.deezerUrl].some(Boolean)?'streaming':'unknown';
  return Object.hasOwn(AVAILABILITY_LABELS,episode.availability)?episode.availability:(episode.spotifyUrl||episode.appleMusicUrl?'streaming':'unknown');
}
export function episodeGroup(episode){
  if(episodeCategory(episode)==='main')return'main';
  if(episode.archiveGroup==='archive')return'archive';
  if(episodeCategory(episode)==='remake'||(episode.relatedMainNr&&episode.archiveGroup==='specials'))return'remakes';
  if(episode.archiveGroup==='specials')return'specials';
  return ['advent','special','topsecret','short','planetarium','live','remake'].includes(episodeCategory(episode))&&['streaming','event'].includes(episodeAvailability(episode))?'specials':'archive';
}
export function matchesArchiveGroup(episode,group='central'){return group==='all'||(group==='central'?episodeGroup(episode)!=='archive':episodeGroup(episode)===group);}
// A shared story ID is distinct from an individual recording's ID.
export function storyKey(episode){
  if(!episode)return '';
  const category=episodeCategory(episode);
  const sameStory=episode.relatedMainNr&&['remake','planetarium','live','reading','foreign'].includes(category);
  return String(sameStory?episode.relatedMainNr:episode.nr);
}
export function knownStoryKeys(user=appState.user,catalog=appState.catalog){
  return new Set(catalog.filter(e=>user?.episodes?.[e.nr]?.heard||user?.episodes?.[e.nr]?.rating).map(storyKey));
}
export function isStoryKnown(episode,keys=knownStoryKeys()){return keys.has(storyKey(episode));}
export function matchesDiscovery(episode,collection='central',status='unheard',known=knownStoryKeys()){
  return status!=='unheard'||collection==='remakes'||!isStoryKnown(episode,known);
}
export function normalizeTagFilter(raw={}){return{tags:unique(asArray(raw.tags).filter(t=>typeof t==='string').map(t=>t.trim()).filter(Boolean)).slice(0,40),mode:raw.mode==='or'?'or':'and',includeSecondary:raw.includeSecondary===true};}
export function matchesEpisodeTags(episode,tags=[],mode='and',includeSecondary=false){
  if(!tags.length)return true;
  const actual=new Set([...(episode.themeTags??episode.tags??[]),...(includeSecondary?episode.secondaryTags??[]:[])].map(normalizeText));
  return mode==='or'?tags.some(t=>actual.has(normalizeText(t))):tags.every(t=>actual.has(normalizeText(t)));
}
export function matchesEpisodeCollection(episode,{group='central',collection='all',availability='all'}={}){return matchesArchiveGroup(episode,group)&&(collection==='all'||(collection==='extras'?episodeCategory(episode)!=='main':episodeCategory(episode)===collection))&&(availability==='all'||episodeAvailability(episode)===availability);}
export function recommendableEpisode(episode) { return availableEpisode(episode)&&!episode.catalogOnly&&matchesArchiveGroup(episode,'central')&&episodeAvailability(episode)==='streaming'&&Number(episode.durationMin)>0; }
export function getEpisode(nr) { return appState.catalog.find((episode) => episode.nr === Number(nr)) || null; }
const berlinCalendar=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'});
export function berlinDay(now=new Date()){
  const parts=Object.fromEntries(berlinCalendar.formatToParts(now).map(p=>[p.type,p.value]));
  return parts.year+'-'+parts.month+'-'+parts.day;
}
export function validReleaseDate(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const time=Date.parse(value);return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===value;
}
export function availableEpisode(episode,now=new Date()){
  // Array.filter(availableEpisode) passes an index as its second argument.
  if(!(now instanceof Date))now=new Date();
  if(!episode||episode.previewOnly)return false;
  if(validReleaseDate(episode.releaseDate))return episode.releaseDate<=berlinDay(now);
  if(episode.releaseDate){const time=Date.parse(episode.releaseDate);return Number.isFinite(time)&&!/^\d{4}-\d{2}-\d{2}$/.test(episode.releaseDate)&&time<=now.getTime();}
  if(episode.availability==='announced')return false;
  return episode.collection!=='main'||episode.completionEligible===true;
}
export function completionEligibleEpisode(episode) {
  if(!episode||episode.completionEligible===false) return false;
  if(episode.completionEligible===true) return availableEpisode(episode);
  // Unbestätigte Platzhalter zählen nicht zum Fortschritt.
  if(!episode.releaseDate) return false;
  return availableEpisode(episode);
}
export function activityCount(user = appState.user) { return Object.values(user?.episodes || {}).filter((status) => status.heard || status.rating || status.note).length + (user?.playlists?.length || 0) + (user?.history?.length || 0); }
export function profileRatingCount() { return Object.values(appState.user?.episodes || {}).filter((status) => status.rating).length; }
export function persistFilters() {
  appState.user.settings.filters = { filter: appState.filter, group:appState.groupFilter, collection:appState.collectionFilter, availability:appState.availabilityFilter, tags:appState.tagFilters.episodes.tags, tagMode:appState.tagFilters.episodes.mode, includeSecondary:appState.tagFilters.episodes.includeSecondary, author: appState.authorFilter, era: appState.eraFilter, year: appState.yearFilter, sort: appState.sort }; saveUser();
}
export function setStoredFilters() {
  const filters = appState.user?.settings?.filters || {}; appState.filter = filters.filter || 'all'; appState.groupFilter=Object.hasOwn(ARCHIVE_GROUPS,filters.group)?filters.group:'central'; appState.collectionFilter=filters.collection||'all'; appState.availabilityFilter=Object.hasOwn(AVAILABILITY_LABELS,filters.availability)?filters.availability:'all'; appState.tagFilters.episodes=normalizeTagFilter({tags:filters.tags,mode:filters.tagMode,includeSecondary:filters.includeSecondary}); appState.authorFilter = filters.author || 'all'; appState.eraFilter = filters.era || 'all'; appState.yearFilter = filters.year || 'all'; appState.sort = filters.sort || 'nr';
}
export function resetRuntimeState() {
  appState.detailNr = null; appState.recommendationNr = null; appState.search = '';
  appState.tagFilters.recommendation=normalizeTagFilter(); appState.tagFilters.smart=normalizeTagFilter(); appState.recommendationGroup='central'; appState.time='any'; appState.mood='any'; appState.recommendationStatus='unheard'; appState.recommendationAuthor='all'; appState.recommendationEra='all'; appState.recommendationSessionHistory=[];
  appState.quickRateQueue = []; appState.quickRateIndex = 0; appState.quickRateHistory = [];
  appState.currentPlaylistId = null; appState.playlistSearch = ''; appState.smartPlaylistDraft = null; appState.smartPlaylistOptions = null; appState.smartPlaylistHistory = [];
}

/* Annual statistics intentionally use recorded listening events, never
   lifetime rating snapshots or inferred/unrecorded historical timestamps. */
export function annualListeningStats(user,catalog,year){
  const y=Number(year);
  if(!Number.isInteger(y)||y<1900||y>9999)throw new RangeError('Ungültiges Kalenderjahr');
  const byNr=new Map((catalog||[]).map(e=>[Number(e.nr),e])),counts=new Map(),months=Array(12).fill(0),days=new Set(),ids=new Set();
  let listens=0,minutes=0,unknownDuration=0,unknownEpisode=0;
  for(const entry of user?.history||[]){
    if(!entry||typeof entry.at!=='string')continue;
    const d=new Date(entry.at),nr=Number(entry.nr);
    if(!Number.isFinite(d.getTime())||d.getFullYear()!==y||!Number.isSafeInteger(nr)||nr<=0)continue;
    if(entry.id){if(ids.has(entry.id))continue;ids.add(entry.id);}
    listens++;months[d.getMonth()]++;days.add(d.getMonth()+'-'+d.getDate());counts.set(nr,(counts.get(nr)||0)+1);
    const episode=byNr.get(nr),duration=Number(episode?.durationMin);
    if(!episode)unknownEpisode++;
    if(Number.isFinite(duration)&&duration>0)minutes+=duration;else unknownDuration++;
  }
  const top=[...counts].map(([nr,count])=>({nr,count,title:byNr.get(nr)?.titel||'Folge '+nr,known:byNr.has(nr)})).sort((a,b)=>b.count-a.count||a.nr-b.nr).slice(0,5);
  return {year:y,listens,distinct:counts.size,minutes:Math.round(minutes),unknownDuration,unknownEpisode,activeDays:days.size,months,top};
}

/** A missing description is not a description; retain all catalog records. */
// The catalogue separates multiple complete author credits with commas.
// Preserve a genuine joint credit such as "Megan & H. William Stine".
export function authorNames(episode){
  return [...new Set(String(episode?.author||'').split(',').map(s=>s.trim()).filter(Boolean))];
}
export function matchesAuthor(episode,author='all'){
  if(!author||author==='all')return true;
  if(episode?.author===author)return true;
  return authorNames(episode).includes(author);
}
export function displayEpisodeDescription(episode){
  const value=String(episode?.beschreibung||'').trim();
  if(!value||/^(?:Noch keine (?:abschließend bestätigte Hörspielbeschreibung|verifizierte Inhaltsangabe)|Stichwortsuche über den Titel|Metadaten werden beim ersten Online-Start|Keine Beschreibung verfügbar|Inhaltsangabe folgt)/i.test(value))return '';
  if(episode?.availability==='announced'&&!episode.descriptionSource)return '';
  return value;
}
export function releaseHighlights(catalog,hasCover,now=new Date()){
  const dated=(catalog||[]).filter(e=>e.collection==='main'&&!e.catalogOnly&&e.releaseDate&&Number.isFinite(Date.parse(e.releaseDate))).sort((a,b)=>Date.parse(a.releaseDate)-Date.parse(b.releaseDate)||a.nr-b.nr);
  const latest=dated.filter(e=>availableEpisode(e,now)).at(-1)||null;
  const next=dated.find(e=>!availableEpisode(e,now))||null;
  return {latest,upcoming:next&&hasCover(next)?next:null};
}
