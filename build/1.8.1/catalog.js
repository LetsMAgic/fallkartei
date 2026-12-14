/* fallkartei-build:1.8.1 */
import { appState, asArray, availableEpisode, CATALOG_KEY, dbDelete, dbGet, dbSet, LEGACY_CATALOG_KEYS, normalizeText, unique, matchesEpisodeTags, storyKey, episodeCategory } from './core.js';

const META_URL = 'https://dreimetadaten.de/data/Serie.json';
const EXTRA_META = { spezial:'https://dreimetadaten.de/data/Spezial.json', kurzgeschichten:'https://dreimetadaten.de/data/Kurzgeschichten.json', die_dr3i:'https://dreimetadaten.de/data/DiE_DR3i.json', sonstige:'https://dreimetadaten.de/data/Sonstige.json' };
const CATALOG_REVISION = 'release-publisher-v1';
const PUBLIC_CATALOG_KEY = 'publishedCatalogV1';
const META_MAX_AGE = 1000 * 60 * 60 * 24 * 30;
const SPECIAL_ARTWORK_KEY = 'fallkarteiSpecialArtworkV1';
const ROCKY_RANKINGS_URL = './rocky-rankings.json';
const TAG_RULES = [
  ['Grusel',['geist','gespenst','spuk','grusel','schreck','dämon','vampir','werwolf','fluch','toten','monster','moor','nebel']],
  ['Mystery',['rätsel','geheimnis','mysteri','phantom','unsichtbar','vision','botschaft','zeichen','legende']],
  ['Schatz',['schatz','erbe','gold','silber','rubin','diamant','perle','kelch','jade','kristall']],
  ['Kunst',['kunst','gemälde','bilder','maler','museum','skulptur','madonna','filmstar','comic']],
  ['Musik',['musik','song','melodie','sinfonie','lied','flöte','geige','sänger','band']],
  ['Technik',['computer','internet','email','gps','ufo','virus','handy','technik','roboter']],
  ['Sport',['fußball','spieler','doping','foul','skateboard','ritt','poker','sport']],
  ['Meer & Insel',['insel','meer','see','riff','hai','yacht','schiff','segler','tauchen','grotte','bucht','flut']],
  ['Ausland',['mexiko','afrika','asien','japan','indien','frankreich','london','ägypten','karpaten']],
  ['Natur',['wald','berg','canyon','schlucht','höhle','ranch','sturm','eis','feuer','tier','tiger','löwe','vogel','schlange']],
  ['Zirkus & Bühne',['zirkus','gaukler','zauberer','bauchredner','puppe','bühne','diva','schauspiel']],
  ['Verbrechen',['mord','entführung','schmuggel','mafia','gangster','diebstahl','räuber','erpress','betrug','verdacht']],
  ['Familie',['tante mathilda','onkel titus','ben peck','mr shaw','mr andrews','familie','opa','großvater']],
  ['Weihnachten',['weihnacht','advent','bescherung','glocken']], ['Humor',['humor','komisch','verrückt','schrullig']],
];
const ALIASES = new Map([
  ['peters opa','ben peck'],['opa von peter','ben peck'],['meisterdieb','victor hugenay'],['boeser franzose','victor hugenay'],
  ['skinny','skinny norris'],['erzfeind','skinny norris'],['kirschkuchen','tante mathilda'],['chauffeur','morton'],
  ['peters freundin','kelly madigan'],['bobs freundin','jelena charkova'],['weihnachtsfolge','weihnachten advent'],
  ['halloween','grusel spuk geist'],['fussballfolge','fussball sport'],['meerfolge','meer insel schiff'],['musikfolge','musik melodie lied'],
]);

const number = (value) => { if(value==null||value==='')return null; const n = Number(value); return Number.isFinite(n) ? n : null; };
const text = (value) => value == null ? '' : String(value).trim();
const link = (value) => {
  const url = text(value);
  return url ? url.replace(/^http:\/\//i,'https://') : '';
};
// Preserve the original artwork and other known URLs when metadata is refreshed.
export function coverCandidates(episode={}) {
  const values=unique([episode.coverUrl,...asArray(episode.coverAlternates),episode.coverDdfUrl,episode.coverItunesUrl,episode.cover_dreifragezeichen,episode.cover_itunes,episode.links?.cover_dreifragezeichen,episode.links?.cover_itunes].map(link).filter(Boolean));
  return unique(values.flatMap(url=>{
    const legacy=url.match(/^https:\/\/a\d+\.mzstatic\.com\/r\d+\/(Music[^?#]+\.(?:jpg|jpeg|png))(?:[?#].*)?$/i);
    return legacy?['https://is1-ssl.mzstatic.com/image/thumb/'+legacy[1]+'/600x600bb.jpg',url]:[url];
  }));
}
function deriveTags(raw) {
  // Neue, noch nicht redaktionell bearbeitete Ausgaben: konservativer Fallback.
  // Keine Figurenlisten, keine Tags als rekursive Belege und keine Teilworttreffer.
  const haystack=' '+normalizeText([raw.titel,raw.beschreibung].join(' '))+' ';
  const tags=unique(asArray(raw.tags).map(tag=>String(tag).replace(/(^|\s)\S/g,char=>char.toUpperCase())));
  for(const [label,keywords] of TAG_RULES)if(keywords.some(keyword=>haystack.includes(' '+normalizeText(keyword)+' ')))tags.push(label);
  return unique(tags);
}
export function normalizeEpisode(raw = {}) {
  if(raw.releasePreview===true)raw={...previewProjection(raw),themeTags:[],secondaryTags:[],tags:[]};
  const nr = number(raw.nr ?? raw.number ?? raw.nummer ?? raw.folge ?? raw.episode); if (!Number.isFinite(nr)) return null;
  const releaseDate = text(raw.releaseDate ?? raw.release_date ?? raw['veröffentlichungsdatum'] ?? raw.datum ?? raw.date) || null;
  const links = raw.links || {};
  const officialDdfCover = link(raw.coverDdfUrl ?? raw.cover_dreifragezeichen ?? links.cover_dreifragezeichen);
  const officialAppleCover = link(raw.coverItunesUrl ?? raw.cover_itunes ?? links.cover_itunes);
  const episode = {
    ...raw, nr, metadataId:raw.metadataId??raw.ids?.dreimetadaten, titel: text(raw.titel ?? raw.title ?? raw.name) || `Folge ${nr}`,
    beschreibung: text(raw.beschreibung) || text(raw.gesamtbeschreibung) || text(raw.description) || text(raw.summary),
    rockyRanking: number(raw.rockyRanking ?? raw.rockyBeach ?? raw.rating),
    rockyRank: raw.rockyRank == null ? null : number(raw.rockyRank), rockyVotes: raw.rockyVotes == null ? null : number(raw.rockyVotes),
    collection: text(raw.collection ?? raw.type) || (nr >= 10000 ? 'special' : 'main'),
    author: text(raw.author ?? raw.autor), scriptAuthor: text(raw.scriptAuthor ?? raw['hörspielskriptautor'] ?? raw.hoerspielskript ?? raw.script),
    era: text(raw.era ?? raw.aera), releaseDate, durationMin: raw.gesamtdauer ? Math.round(Number(raw.gesamtdauer) / 60000) : number(raw.durationMin ?? raw.duration ?? raw.laufzeit),
    spotifyUrl: link(raw.spotifyUrl ?? raw.spotify ?? links.spotify),
    appleMusicUrl: link(raw.appleMusicUrl ?? raw.appleMusic ?? raw.apple ?? links.appleMusic),
    bookbeatUrl: link(raw.bookbeatUrl ?? raw.bookbeat ?? links.bookbeat),
    amazonMusicUrl: link(raw.amazonMusicUrl ?? raw.amazonMusic ?? links.amazonMusic),
    youtubeMusicUrl: link(raw.youtubeMusicUrl ?? raw.youTubeMusic ?? raw.youtubeMusic ?? links.youTubeMusic ?? links.youtubeMusic),
    deezerUrl: link(raw.deezerUrl ?? raw.deezer ?? links.deezer),
    amazonUrl: link(raw.amazonUrl ?? raw.amazon ?? links.amazon),
    coverUrl: link(raw.coverUrl) || officialDdfCover || officialAppleCover,
    coverAlternates:unique([...(asArray(raw.coverAlternates)),officialDdfCover,officialAppleCover].map(link).filter(Boolean)),
    coverSource: text(raw.coverSource) || (officialDdfCover ? 'dreifragezeichen.de' : officialAppleCover ? 'Apple Music' : ''),
    coverSourceUrl: link(raw.coverSourceUrl) || (officialDdfCover ? link(links.dreifragezeichen) : officialAppleCover ? link(raw.appleMusicUrl ?? raw.appleMusic ?? raw.apple ?? links.appleMusic) : ''),
    characters: unique(asArray(raw.characters ?? raw.figuren ?? raw.roles ?? raw.sprechrollen).map((item) => typeof item === 'object' ? item.rolle || item.name || '' : item)), chapters: unique(asArray(raw.chapters ?? raw.kapitel).map((item) => typeof item === 'object' ? item.titel || item.title || '' : item)),
    featuredCharacters: unique(asArray(raw.featuredCharacters ?? raw.featured ?? raw.praegendeFiguren)),
    searchKeywords: unique(asArray(raw.searchKeywords ?? raw.keywords)),
  };
  episode.streamingLinks = {
    spotify: episode.spotifyUrl,
    appleMusic: episode.appleMusicUrl,
    bookbeat: episode.bookbeatUrl,
    amazonMusic: episode.amazonMusicUrl,
    youtubeMusic: episode.youtubeMusicUrl,
    deezer: episode.deezerUrl,
    amazon: episode.amazonUrl,
  };
  episode.themeTags=Array.isArray(raw.themeTags)?unique(raw.themeTags):deriveTags(episode);
  episode.secondaryTags=unique(asArray(raw.secondaryTags)).filter(t=>!episode.themeTags.some(x=>normalizeText(x)===normalizeText(t)));
  episode.tags=unique([...episode.themeTags,...episode.secondaryTags]);
  episode.year = releaseDate && !Number.isNaN(new Date(releaseDate).getTime()) ? new Date(releaseDate).getFullYear() : (Number.isInteger(raw.releaseYear)?raw.releaseYear:null);
  episode.searchFields = {
    title: normalizeText(`${episode.collection==='main'?episode.nr:episode.displayNumber||''} ${episode.titel}`), featured: normalizeText(episode.featuredCharacters.join(' ')),
    characters: normalizeText(episode.characters.join(' ')), chapters: normalizeText(episode.chapters.join(' ')), tags: normalizeText(episode.tags.join(' ')),
    description: normalizeText(episode.beschreibung), people: normalizeText(`${episode.author} ${episode.scriptAuthor} ${episode.era} ${episode.archiveCategory||''}`),
    keywords: normalizeText(episode.searchKeywords.join(' ')),
  };
  episode.searchText = normalizeText(Object.values(episode.searchFields).join(' '));
  return episode;
}
// The original catalog entry is the single source of story descriptions and themes.
export function synchronizeStoryMetadata(catalog) {
  const originals=new Map(catalog.filter(e=>episodeCategory(e)==='main').map(e=>[String(e.nr),e]));
  return catalog.map(e=>{
    if(e.releasePreview)return e;
    const original=originals.get(storyKey(e));
    if(!original||original.nr===e.nr)return e;
    return normalizeEpisode({...e,
      beschreibung:original.beschreibung||e.beschreibung,
      themeTags:[...original.themeTags],secondaryTags:[...original.secondaryTags],
      descriptionBasis:original.beschreibung?'Inhalt der Originalfolge '+original.nr+'; Ausgabedaten separat.':e.descriptionBasis,
      descriptionOrigin:original.descriptionOrigin||'originalfolge',
      descriptionSource:original.descriptionSource||original.metadataSource||e.descriptionSource
    });
  });
}
// The source supplies a full description when available. Never replace a
// usable local text with a missing, blank or non-string remote field.
export function sourceDescription(raw={}) {
  for(const field of ['gesamtbeschreibung','beschreibung','description','summary']){
    const value=raw[field];
    if(typeof value==='string'&&value.trim())return value.trim();
  }
  return '';
}
export function mergeEpisode(base,extra,{sourceUrl='',fromCache=false}={}) {
  if(base.releasePreview||extra.releasePreview)return base;
  const prefer=field=>fromCache&&base.autoCatalog?(base[field]||extra[field]):(extra[field]||base[field]);
  const incoming=fromCache?(extra.descriptionOrigin==='dreimetadaten'?sourceDescription(extra):''):sourceDescription(extra);
  const original=storyKey(base)===String(base.nr);
  const useIncoming=original&&Boolean(incoming);
  const actualSource=sourceUrl||extra.descriptionSource||base.metadataSource||base.descriptionSource;
  return normalizeEpisode({
    ...base,
    beschreibung: useIncoming?incoming:base.beschreibung||extra.beschreibung,
    descriptionOrigin:useIncoming?'dreimetadaten':base.descriptionOrigin,
    descriptionBasis:useIncoming?'Inhaltsangabe aus den Online-Metadaten von dreimetadaten.de.':base.descriptionBasis,
    descriptionSource:useIncoming?actualSource:base.descriptionSource,
    author: prefer('author'),
    scriptAuthor: prefer('scriptAuthor'),
    releaseDate: base.autoCatalog ? base.releaseDate : extra.releaseDate || base.releaseDate,
    themeTags:base.autoCatalog&&useIncoming?deriveTags({...base,beschreibung:incoming}):base.themeTags,
    durationMin: prefer('durationMin'),
    spotifyUrl: prefer('spotifyUrl'),
    appleMusicUrl: prefer('appleMusicUrl'),
    bookbeatUrl: prefer('bookbeatUrl'),
    amazonMusicUrl: prefer('amazonMusicUrl'),
    youtubeMusicUrl: prefer('youtubeMusicUrl'),
    deezerUrl: prefer('deezerUrl'),
    amazonUrl: prefer('amazonUrl'),
    coverUrl: base.coverUrl || extra.coverUrl,
    coverAlternates:unique([...coverCandidates(base),...coverCandidates(extra)]),
    coverSource: base.coverUrl ? base.coverSource : extra.coverSource,
    coverSourceUrl: base.coverUrl ? base.coverSourceUrl : extra.coverSourceUrl,
    characters: extra.characters?.length ? extra.characters : base.characters,
    chapters: extra.chapters?.length ? extra.chapters : base.chapters,
    featuredCharacters: base.featuredCharacters?.length ? base.featuredCharacters : extra.featuredCharacters,
    searchKeywords: unique([...(base.searchKeywords||[]),...(extra.searchKeywords||[])]),
    speakers:extra.speakers?.length?extra.speakers:base.speakers,
    parts:extra.parts?.length?extra.parts:base.parts,
    metadataId:base.metadataId??extra.metadataId,
    titel: base.titel,
    rockyRanking: base.rockyRanking, rockyRank: base.rockyRank, rockyVotes: base.rockyVotes,
    collection: base.collection,
    era: base.era || extra.era,
  });
}
function catalogTitleKey(title) { return normalizeText(title).replace(/^und\s+/,'').replace(/\s+/g,''); }
function sameCatalogIdentity(base,extra) {
  if(!base||!extra||base.nr!==extra.nr)return false;
  if(base.metadataId&&extra.metadataId)return base.metadataId===extra.metadataId;
  if(base.collection==='main'&&base.nr<242)return true;
  return catalogTitleKey(base.titel)===catalogTitleKey(extra.titel);
}
// Public preview data is deliberately allowlisted, including when restoring legacy caches.
function previewProjection(e){
  const out={};
  for(const key of ['nr','titel','collection','archiveCategory','archiveGroup','metadataCollection','metadataId','releaseDate','coverUrl','availability','releasePreview','autoCatalog','completionEligible'])if(e[key]!==undefined)out[key]=e[key];
  return {...out,archiveGroup:e.archiveGroup||(e.collection==='main'?'main':'specials'),availability:'announced',releasePreview:true,autoCatalog:true,completionEligible:false};
}
export function selectPublicRows(rows){
  const published=[],pending=new Map();
  for(const e of asArray(rows)){
    if(!e||!Number.isSafeInteger(e.nr)||!e.titel)continue;
    if(!e.releasePreview&&e.availability!=='announced'){published.push(e);continue;}
    if(!/^\d{4}-\d{2}-\d{2}$/.test(e.releaseDate||'')||!Number.isFinite(Date.parse(e.releaseDate)))continue;
    const candidate=previewProjection(e),group=candidate.archiveGroup,previous=pending.get(group);
    if(!previous||candidate.releaseDate<previous.releaseDate||(candidate.releaseDate===previous.releaseDate&&candidate.nr<previous.nr))pending.set(group,candidate);
  }
  return [...published,...[...pending.values()].filter(e=>/^https:\/\//i.test(e.coverUrl||''))].sort((a,b)=>a.nr-b.nr);
}
function validPublicSnapshot(raw,baseline){
  if(!Array.isArray(raw)||raw.some(e=>!e||!Number.isSafeInteger(e.nr)||!e.titel)||new Set(raw.map(e=>e.nr)).size!==raw.length)return null;
  const rows=selectPublicRows(raw),map=new Map(rows.filter(e=>!e.releasePreview).map(e=>[e.nr,e]));
  if([...map.values()].filter(e=>e.collection==='main').length<241)return null;
  if(selectPublicRows(baseline).some(e=>!e.releasePreview&&(!map.has(e.nr)||(e.metadataId!=null&&map.get(e.nr).metadataId!==e.metadataId))))return null;
  return rows;
}
async function publicSnapshot(seed){
  const saved=await dbGet(PUBLIC_CATALOG_KEY);
  const local=validPublicSnapshot(saved?.rows,seed)||selectPublicRows(seed);
  try{
    const incoming=validPublicSnapshot(await fetchWithTimeout('./episodes.json',4500),local);
    if(incoming){
      if(JSON.stringify(saved?.rows)!==JSON.stringify(incoming))await dbSet(PUBLIC_CATALOG_KEY,{rows:incoming});
      return incoming;
    }
  }catch{/* Offline or invalid responses must not replace the last known public catalogue. */}
  return local;
}

function catalogFrom(raw) {
  const map = new Map(); for (const item of asArray(raw)) { const episode = normalizeEpisode(item); if (episode) map.set(episode.nr,episode); }
  return [...map.values()].sort((a,b) => a.nr - b.nr);
}
function extractMetaArray(raw) {
  if (Array.isArray(raw)) return raw;
  for (const key of ['episodes','data','Serie','serie','items']) if (Array.isArray(raw?.[key])) return raw[key];
  if (raw && typeof raw === 'object') return Object.values(raw).filter((item) => item && typeof item === 'object');
  return [];
}
async function fetchWithTimeout(url,timeout = 5000) {
  const controller = new AbortController(); const timer = setTimeout(() => controller.abort(),timeout);
  try { const response = await fetch(url,{signal:controller.signal,cache:'no-store'}); if (!response.ok) throw new Error(`HTTP ${response.status}`); return await response.json(); }
  finally { clearTimeout(timer); }
}
function appleLookupId(url='') {
  const match=String(url||'').match(/\/(\d+)(?:\?.*)?$/);
  return match?Number(match[1]):null;
}
function largeAppleArtwork(url='') {
  const value=link(url);
  if(!value) return '';
  return value
    .replace(/\/\d+x\d+bb\.(jpg|jpeg|png)$/i,'/600x600bb.$1')
    .replace(/\/\d+x\d+(?:-\d+)?\.(jpg|jpeg|png)$/i,'/600x600bb.$1');
}
function applySpecialArtwork(catalog,covers={}) {
  return catalog.map((episode)=>{
    if(episode.releasePreview)return episode;
    const cover=link(covers?.[episode.nr]);
    if(!cover) return episode;
    if(episode.coverUrl) return normalizeEpisode({...episode,coverAlternates:unique([...coverCandidates(episode),cover])});
    return normalizeEpisode({
      ...episode,
      coverUrl:cover,
      coverSource:'Apple Music',
      coverSourceUrl:episode.appleMusicUrl,
    });
  });
}
const artworkRequests=new Map();
export async function lookupEpisodeArtwork(episode) {
  const id=appleLookupId(episode?.appleMusicUrl);
  if(!id)return '';
  if(!artworkRequests.has(id)){
    artworkRequests.set(id,(async()=>{
      try{
        const data=await fetchWithTimeout('https://itunes.apple.com/lookup?id='+id+'&country=DE',7000);
        const row=asArray(data?.results).find(r=>Number(r.collectionId)===id||Number(r.trackId)===id);
        return largeAppleArtwork(row?.artworkUrl600||row?.artworkUrl512||row?.artworkUrl100||row?.artworkUrl60);
      }catch{return '';}
    })());
  }
  return artworkRequests.get(id);
}
export async function refreshSpecialArtwork({force=false}={}) {
  const cached=await dbGet(SPECIAL_ARTWORK_KEY);
  const cachedCovers=cached?.covers&&typeof cached.covers==='object'?cached.covers:{};
  if(Object.keys(cachedCovers).length) {
    appState.catalog=applySpecialArtwork(appState.catalog,cachedCovers);
  }
  const candidates=appState.catalog.filter((episode)=>
    episode.collection!=='main'
    && episode.appleMusicUrl
    && (force||!episode.coverUrl)
  );
  if(!candidates.length) return {updated:false,count:0};

  const lookupEntries=candidates
    .map((episode)=>({episode,id:appleLookupId(episode.appleMusicUrl)}))
    .filter((entry)=>Number.isFinite(entry.id));
  if(!lookupEntries.length) return {updated:false,count:0};
  const ids=[...new Set(lookupEntries.map((entry)=>entry.id))];
  const raw=await fetchWithTimeout(
    `https://itunes.apple.com/lookup?id=${ids.join(',')}&country=DE`,
    7000
  );
  const results=Array.isArray(raw?.results)?raw.results:[];
  const byId=new Map();
  for(const result of results) {
    const artwork=largeAppleArtwork(
      result.artworkUrl600||result.artworkUrl512||result.artworkUrl100||result.artworkUrl60
    );
    if(!artwork) continue;
    for(const id of [Number(result.collectionId),Number(result.trackId)]) {
      if(Number.isFinite(id)&&!byId.has(id)) byId.set(id,artwork);
    }
  }
  const covers={...cachedCovers};
  let count=0;
  for(const {episode,id} of lookupEntries) {
    const artwork=byId.get(id);
    if(!artwork) continue;
    if(covers[episode.nr]!==artwork) count+=1;
    covers[episode.nr]=artwork;
  }
  if(!count&&!force) return {updated:false,count:0};
  appState.catalog=applySpecialArtwork(appState.catalog,covers);
  await dbSet(SPECIAL_ARTWORK_KEY,{updatedAt:new Date().toISOString(),covers});
  return {updated:count>0,count};
}
function rockyTitleKey(value) {
  return normalizeText(value).replace(/^die drei fragezeichen\s+/,'').replace(/^die drei\s+/,'').replace(/^und\s+/,'').replace(/\s+/g,'').trim();
}
function rockyEntries(raw) {
  if (!raw || raw.schemaVersion !== 1 || raw.source !== 'rocky-beach.com' || !raw.episodes || typeof raw.episodes !== 'object') return [];
  return Object.entries(raw.episodes).map(([nr,value]) => ({ nr:Number(nr), ...(value || {}) }));
}
export async function refreshRockyRankings() {
  const raw = await fetchWithTimeout(ROCKY_RANKINGS_URL,4500);
  const entries = rockyEntries(raw);
  if (!entries.length) { appState.rockyUpdatedAt = null; return { updated:false,count:0 }; }
  if (entries.length < 150) throw new Error(`Rocky-Beach-Datenstand unvollständig (${entries.length} Einträge).`);
  const map = new Map(entries.filter((entry)=>Number.isFinite(entry.nr)).map((entry)=>[entry.nr,entry]));
  const catalogByNumber = new Map(appState.catalog.filter((episode)=>episode.collection==='main').map((episode)=>[episode.nr,episode]));
  for (const live of entries) {
    const episode = catalogByNumber.get(live.nr);
    if (!episode||episode.releasePreview) continue;
    if (rockyTitleKey(live.title) !== rockyTitleKey(episode.titel)) throw new Error(`Rocky-Beach-Zuordnung für Folge ${live.nr} stimmt nicht mit dem lokalen Katalog überein.`);
    const rating = number(live.rating), rank = number(live.rank), votes = number(live.votes);
    if (!Number.isFinite(rating) || rating < 1 || rating > 6 || !Number.isFinite(rank) || rank < 1 || !Number.isFinite(votes) || votes < 0) throw new Error(`Rocky-Beach-Werte für Folge ${live.nr} sind ungültig.`);
  }
  let applied = 0;
  const candidate = appState.catalog.map((episode) => {
    const live = map.get(episode.nr);
    if (!live || episode.collection!=='main'||episode.releasePreview) return episode;
    applied += 1;
    return normalizeEpisode({ ...episode, rockyRanking:number(live.rating), rockyRank:number(live.rank), rockyVotes:number(live.votes) });
  });
  if (applied < 150) throw new Error(`Rocky-Beach-Daten konnten nur ${applied} Folgen sicher zugeordnet werden.`);
  appState.catalog = candidate;
  appState.rockyUpdatedAt = raw.updatedAt && !Number.isNaN(new Date(raw.updatedAt).getTime()) ? new Date(raw.updatedAt).toISOString() : null;
  return { updated:true,count:applied,updatedAt:appState.rockyUpdatedAt };
}
let lastPublicSignature='';
export async function loadCatalog({snapshot=null}={}) {
  const seed = asArray(window.DDF_EPISODES_SEED);
  const rows=snapshot||await publicSnapshot(seed);
  lastPublicSignature=JSON.stringify(rows);
  let catalog = catalogFrom(rows); let cached = await dbGet(CATALOG_KEY);
  if (!cached) { for (const key of LEGACY_CATALOG_KEYS) { cached = await dbGet(key); if (cached) break; } }
  if (cached?.catalogRevision===CATALOG_REVISION&&cached.episodes?.length) {
    const extras = new Map(catalogFrom(cached.episodes).map((episode) => [episode.nr,episode]));
    catalog = catalog.map((episode) => !episode.releasePreview&&sameCatalogIdentity(episode,extras.get(episode.nr)) ? mergeEpisode(episode,extras.get(episode.nr),{fromCache:true}) : episode);
    appState.metadataUpdatedAt = cached.updatedAt || null;
  }
  const artworkCache=await dbGet(SPECIAL_ARTWORK_KEY);
  if(artworkCache?.covers) catalog=applySpecialArtwork(catalog,artworkCache.covers);
  appState.catalog = synchronizeStoryMetadata(catalog); return appState.catalog;
}
export async function refreshPublishedCatalog(){
  const rows=await publicSnapshot(asArray(window.DDF_EPISODES_SEED));
  if(JSON.stringify(rows)===lastPublicSignature)return {updated:false};
  await loadCatalog({snapshot:rows});
  return {updated:true};
}
export async function refreshMetadata({ force = false } = {}) {
  const cached = await dbGet(CATALOG_KEY);
  const age = cached?.updatedAt ? Date.now() - new Date(cached.updatedAt).getTime() : Infinity;
  let metadataUpdated=false;
  let metadataError=null;
  if (force || cached?.catalogRevision!==CATALOG_REVISION || cached?.partial===true || age >= META_MAX_AGE) {
    try {
      const sources=await Promise.allSettled([['main',META_URL],...Object.entries(EXTRA_META)].map(async ([kind,url])=>[kind,await fetchWithTimeout(url,7000)]));
      let matched=0,partial=false;
      for(const result of sources) {
        if(result.status!=='fulfilled'){partial=true;continue;}
        const [kind,raw]=result.value;
        if(kind==='main'){
          const metadata=catalogFrom(extractMetaArray(raw).map(item=>({...item,beschreibung:sourceDescription(item)})));
          if(!metadata.length){partial=true;continue;}
          const map=new Map(metadata.map(episode=>[episode.nr,episode]));
          appState.catalog=appState.catalog.map(episode=>{
            const extra=map.get(episode.nr);
            if(episode.releasePreview||episode.collection!=='main'||!sameCatalogIdentity(episode,extra))return episode;
            matched++;return mergeEpisode(episode,extra,{sourceUrl:episode.metadataSource||META_URL});
          });
          continue;
        }
        const entries=raw?.[kind];
        if(!Array.isArray(entries)||!entries.length){partial=true;continue;}
        const map=new Map(entries.filter(item=>item.ids?.dreimetadaten!=null).map(item=>[String(item.ids.dreimetadaten),item]));
        appState.catalog=appState.catalog.map(episode=>{
          if(episode.releasePreview||episode.metadataCollection!==kind||!episode.metadataId)return episode;
          const item=map.get(String(episode.metadataId));if(!item)return episode;
          const chapters=item.teile?.length?item.teile.flatMap(part=>[part.titel,...(part.kapitel||[]).map(chapter=>part.titel+' – '+chapter.titel)]):item.kapitel;
          const extra=normalizeEpisode({...item,beschreibung:sourceDescription(item),nr:episode.nr,metadataId:episode.metadataId,collection:episode.collection,chapters,speakers:(item.sprechrollen||[]).filter(role=>role.rolle&&role.sprecher).map(role=>({role:role.rolle,name:role.sprecher}))});
          matched++;return mergeEpisode(episode,extra,{sourceUrl:episode.metadataSource||EXTRA_META[kind]});
        });
      }
      if(!matched)throw new Error('Keine zuordenbaren Metadaten empfangen.');
      appState.catalog = synchronizeStoryMetadata(appState.catalog);
      const updatedAt = new Date().toISOString();
      await dbSet(CATALOG_KEY,{updatedAt,episodes:appState.catalog,catalogRevision:CATALOG_REVISION,partial});
      appState.metadataUpdatedAt = updatedAt;
      metadataUpdated=true;
    } catch(error) {
      metadataError=error;
    }
  }
  let artwork={updated:false,count:0};
  try {
    artwork=await refreshSpecialArtwork({force});
  } catch(error) {
    console.warn('Cover von Specials konnten nicht aktualisiert werden.',error);
  }
  appState.catalog = synchronizeStoryMetadata(appState.catalog);
  if(metadataError&&!metadataUpdated&&!artwork.updated) throw metadataError;
  return {
    updated:metadataUpdated||artwork.updated,
    metadataUpdated,
    artworkUpdated:artwork.updated,
    artworkCount:artwork.count,
    count:appState.catalog.length,
  };
}
export async function clearCatalogCache() {
  await dbDelete(CATALOG_KEY);
  await dbDelete(SPECIAL_ARTWORK_KEY);
  for (const key of LEGACY_CATALOG_KEYS) await dbDelete(key);
  await loadCatalog();
}

function levenshtein(a,b) {
  if (!a) return b.length; if (!b) return a.length; const row = Array.from({length:b.length + 1},(_,i) => i);
  for (let i=1;i<=a.length;i++) { let prev = row[0]; row[0] = i; for (let j=1;j<=b.length;j++) { const temp = row[j]; row[j] = Math.min(row[j]+1,row[j-1]+1,prev+(a[i-1]===b[j-1]?0:1)); prev = temp; } }
  return row[b.length];
}
export function searchScore(episode,query) {
  let q=normalizeText(query); if(!q) return String(query??'').trim()?0:1; const number=q.match(/^(?:folge\s+)?0*(\d+)$/); if(number)return Number(number[1])===Number(episode.nr)?1000:0; q=ALIASES.get(q)||q; const fields=episode.searchFields;
  const weights=[['title',150],['featured',130],['keywords',122],['characters',108],['chapters',92],['tags',78],['description',72],['people',60]];
  let score=0;
  const title=normalizeText(episode.titel||'');if(q.length>=5&&Math.abs(q.length-title.length)<=2){const distance=levenshtein(q,title);if(distance<=Math.min(2,Math.max(1,Math.floor(q.length*.15))))score=200-distance*8;}
  for(const [key,weight] of weights) if(fields[key].includes(q)) score=Math.max(score,weight);
  // Zusammengeschriebene Titel bleiben auch bei eingegebenen Leerzeichen auffindbar:
  // „Feuer mond“ -> „Feuermond“.
  const compact=q.replace(/\s+/g,'');
  if(compact.length>=4) {
    for(const [key,weight] of weights.slice(0,4)) {
      const compactField=fields[key].replace(/\s+/g,'');
      if(compactField.includes(compact)) score=Math.max(score,weight-4);
    }
  }
  const tokens=q.split(' ').filter(Boolean);
  let matched=0,fuzzyMatched=0;
  const words=episode.searchText.split(' ').filter(Boolean);
  for(const token of tokens) {
    if(token.length<3?words.includes(token):episode.searchText.includes(token)){matched+=1;continue;}
    if(token.length>=3&&words.some((word)=>word.startsWith(token)||(word.length>=4&&token.startsWith(word)))){matched+=1;continue;}
    if(token.length>=4) {
      const limit=Math.max(1,Math.floor(token.length*.24));
      if(words.some((word)=>Math.abs(word.length-token.length)<=limit&&levenshtein(token,word)<=limit)) fuzzyMatched+=1;
    }
  }
  if(tokens.length&&matched+fuzzyMatched===tokens.length&&(matched||fuzzyMatched)) {
    const ratio=(matched+fuzzyMatched*.72)/tokens.length;
    score=Math.max(score,35+ratio*55);
  }
  if(q.length>=4&&tokens.length===1){const important=fields.title.split(' ').filter(word=>word.length>=4);const distance=Math.min(...important.map(word=>levenshtein(q,word)),99);if(distance<=Math.max(1,Math.floor(q.length*.2)))score=Math.max(score,115-distance*5);}
  if(!score&&q.length>=4&&tokens.length===1) {
    const important=fields.title.split(' ').concat(fields.featured.split(' ')).filter((word)=>word.length>=4);
    const distance=Math.min(...important.map((word)=>levenshtein(q,word)),99);
    if(distance<=Math.max(1,Math.floor(q.length*.25))) score=28-distance;
  }
  return score;
}

export function timeMatches(episode,time) {
  if (time === 'any') return true; const d = Number(episode.durationMin); if (!Number.isFinite(d)||d<=0) return false;
  if (time === 'short') return d <= 50; if (time === 'medium') return d > 50 && d <= 75; if (time === 'long') return d > 75; return true;
}
export function moodMatches(episode,mood) {
  if(mood==='any')return true;
  const tags={grusel:'Grusel',familie:'Familie',meer:'Meer & Insel',kunst:'Kunst',psycho:'Psycho-Thriller',verbrechen:'Verbrechen',mystery:'Mystery'};
  if(tags[mood])return matchesEpisodeTags(episode,[tags[mood]]);
  if(mood==='klassiker')return episode.collection==='main'&&episode.nr<=39;
  const people=normalizeText([...(episode.featuredCharacters||[]),...(episode.characters||[]),episode.beschreibung].join(' '));
  if(mood==='hugenay'||mood==='skinny')return people.split(' ').includes(mood);
  return matchesEpisodeTags(episode,[mood]);
}
export function catalogValidation() {
  const issues = []; const seen = new Set();
  for (const episode of appState.catalog) {
    if (seen.has(episode.nr)) issues.push(`Doppelte Nummer ${episode.nr}`); seen.add(episode.nr);
    if (!episode.titel) issues.push(`Folge ${episode.nr}: Titel fehlt`);
    if(episode.relatedMainNr && !appState.catalog.some(e=>e.nr===episode.relatedMainNr&&episodeCategory(e)==='main'))issues.push(`Folge ${episode.nr}: Originalverknüpfung fehlt`);
    const mainTags=(episode.themeTags||[]).map(normalizeText),secondaryTags=(episode.secondaryTags||[]).map(normalizeText);
    if(new Set(mainTags).size!==mainTags.length||new Set(secondaryTags).size!==secondaryTags.length||secondaryTags.some(t=>mainTags.includes(t)))issues.push(`Folge ${episode.nr}: widersprüchliche Tags`);
    if(storyKey(episode)!==String(episode.nr)){
      const original=appState.catalog.find(e=>String(e.nr)===storyKey(episode));
      if(original && ((original.beschreibung&&episode.beschreibung!==original.beschreibung)||JSON.stringify(episode.themeTags)!==JSON.stringify(original.themeTags)||JSON.stringify(episode.secondaryTags)!==JSON.stringify(original.secondaryTags)))issues.push(`Folge ${episode.nr}: abweichende Story-Metadaten`);
    }
    if (episode.durationMin != null && (!Number.isFinite(episode.durationMin) || episode.durationMin <= 0)) issues.push(`Folge ${episode.nr}: ungültige Laufzeit`);
    if (episode.releaseDate && Number.isNaN(new Date(episode.releaseDate).getTime())) issues.push(`Folge ${episode.nr}: ungültiges Datum`);
  }
  return { ok:issues.length===0,count:appState.catalog.length,issues };
}
export function availableCatalog() { return appState.catalog.filter(availableEpisode); }
