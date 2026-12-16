/* fallkartei-build:1.8.1 */
import { appState, asArray, availableEpisode, CATALOG_KEY, dbDelete, dbGet, dbSet, LEGACY_CATALOG_KEYS, normalizeText, unique, matchesEpisodeTags, storyKey, episodeCategory, episodeGroup, berlinDay, validReleaseDate } from './core.js';

const META_URL = 'https://dreimetadaten.de/data/Serie.json';
const EXTRA_META = { spezial:'https://dreimetadaten.de/data/Spezial.json', kurzgeschichten:'https://dreimetadaten.de/data/Kurzgeschichten.json', die_dr3i:'https://dreimetadaten.de/data/DiE_DR3i.json', sonstige:'https://dreimetadaten.de/data/Sonstige.json' };
const CATALOG_REVISION='1.8.0-release-v1';
const META_MAX_AGE=6*3600000, RETRY_AGE=15*60000;
let fullCatalog=[],metadataRequest=null,lastAttempt=0;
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
    author: extra.author || base.author,
    scriptAuthor: extra.scriptAuthor || base.scriptAuthor,
    releaseDate: extra.releaseDate || base.releaseDate,
    durationMin: extra.durationMin || base.durationMin,
    spotifyUrl: extra.spotifyUrl || base.spotifyUrl,
    appleMusicUrl: extra.appleMusicUrl || base.appleMusicUrl,
    bookbeatUrl: extra.bookbeatUrl || base.bookbeatUrl,
    amazonMusicUrl: extra.amazonMusicUrl || base.amazonMusicUrl,
    youtubeMusicUrl: extra.youtubeMusicUrl || base.youtubeMusicUrl,
    deezerUrl: extra.deezerUrl || base.deezerUrl,
    amazonUrl: extra.amazonUrl || base.amazonUrl,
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
// Keep full data separate from the published catalog. Future data must not
// enter search, recommendations, progress, detail pages or personal actions.
export function releaseProjection(catalog,now=new Date()){
  const day=berlinDay(now),released=[],next=new Map();
  for(const e of catalog){
    if(availableEpisode(e,now)){released.push(e);continue;}
    const group=episodeGroup(e);
    if(group==='archive'||!validReleaseDate(e.releaseDate)||e.releaseDate<=day)continue;
    const prev=next.get(group);
    if(!prev||e.releaseDate<prev.releaseDate||(e.releaseDate===prev.releaseDate&&e.nr<prev.nr))next.set(group,e);
  }
  const upcoming=[...next.values()].filter(e=>coverCandidates(e).length).map(e=>({
    nr:e.nr,titel:'Angekündigtes Hörspiel',collection:e.collection,archiveCategory:e.archiveCategory,
    archiveGroup:e.archiveGroup||episodeGroup(e),releaseDate:e.releaseDate,availability:'announced',
    catalogOnly:true,completionEligible:false,previewOnly:true,coverUrl:e.coverUrl,coverAlternates:coverCandidates(e)
  })).sort((a,b)=>a.releaseDate.localeCompare(b.releaseDate)||a.nr-b.nr);
  return {released,upcoming};
}
export function refreshReleaseVisibility({force=false,now=new Date()}={}){
  if(!fullCatalog.length)return false;
  const next=releaseProjection(fullCatalog,now);
  const changed=force||next.released.length!==appState.catalog.length||next.released.some((e,i)=>e.nr!==appState.catalog[i]?.nr)||JSON.stringify(next.upcoming)!==JSON.stringify(appState.upcoming);
  if(changed){appState.catalog=next.released;appState.upcoming=next.upcoming;}
  return changed;
}
export const RELEASE_SOURCES=Object.freeze({main:META_URL,spezial:EXTRA_META.spezial,kurzgeschichten:EXTRA_META.kurzgeschichten});
const SOURCE_START='2026-12-14';
const PROVIDERS=[
  ['appleMusic','appleMusicUrl',['music.apple.com']],['spotify','spotifyUrl',['open.spotify.com']],
  ['bookbeat','bookbeatUrl',['bookbeat.com','bookbeat.de']],['amazonMusic','amazonMusicUrl',['music.amazon.de','music.amazon.com']],
  ['youTubeMusic','youtubeMusicUrl',['music.youtube.com']],['deezer','deezerUrl',['deezer.com']],
  ['amazon','amazonUrl',['amazon.de','amazon.com']]
];
const ART_HOSTS=['smehost.net','dreifragezeichen.de','mzstatic.com','dreimetadaten.de','kosmos.de','images-na.ssl-images-amazon.com','media-amazon.com'];
function safeLink(value,hosts,cover=false){
  if(typeof value!=='string'||value.length>2048)return '';
  try{const u=new URL(value.replace(/^http:\/\//i,'https://'));
    if(u.protocol!=='https:'||u.username||u.password||u.port)return '';
    if(cover&&u.hostname==='cdn.prod.website-files.com'&&u.pathname.startsWith('/67a0fbbab6c2dd9f092cc10c/'))return u.href;
    return hosts.some(h=>u.hostname===h||u.hostname.endsWith('.'+h))?u.href:'';
  }catch{return '';}
}
function metaURL(value){
  const u=safeLink(value,['dreimetadaten.de']);if(!u)return '';
  const p=new URL(u);return p.hostname==='dreimetadaten.de'&&p.pathname.startsWith('/data/')&&p.pathname.endsWith('/metadata.json')?p.href:'';
}
function clean(value,max=12000){return typeof value==='string'&&value.trim()&&value.length<=max?value.trim():'';}
function stamp(value){return typeof value==='string'&&/^\d{4}-\d\d-\d\dT/.test(value)&&Number.isFinite(Date.parse(value))?new Date(value).toISOString():'';}
function combined(a,b){return unique([...asArray(a),...asArray(b)]);}
function combineSpeakers(a,b){
  const seen=new Set(),out=[];
  for(const s of [...asArray(a),...asArray(b)]){
    if(!clean(s?.role,500)||!clean(s?.name,200))continue;
    const k=JSON.stringify([s.role,s.name]);if(seen.has(k))continue;seen.add(k);out.push({role:s.role,name:s.name});
  }return out.slice(0,300);
}
function streamingKnown(e){return PROVIDERS.some(([,key])=>key!=='amazonUrl'&&Boolean(e[key]));}
function managedMerge(base,raw,now=new Date()){
  const extra=normalizeEpisode(raw);if(!extra)throw Error('Ungültiger Metadatensatz');
  if(base?.sourceRevision&&extra.sourceRevision&&base.sourceRevision>extra.sourceRevision)return base;
  if(!base)base=normalizeEpisode({nr:extra.nr,titel:extra.titel,collection:extra.collection,archiveCategory:extra.archiveCategory,archiveGroup:extra.archiveGroup,themeTags:[],secondaryTags:[],availability:'announced'});
  const incoming=sourceDescription(raw);
  const description=/^(?:Metadaten werden|Noch keine |Inhaltsangabe folgt|Keine Beschreibung verfügbar)/i.test(incoming)?'':incoming;
  const merged=mergeEpisode(base,extra,{sourceUrl:extra.metadataSource});
  const alreadyReleased=base.availability!=='announced'&&availableEpisode(base,now);
  const date=alreadyReleased&&base.releaseDate?base.releaseDate:extra.releaseDate||base.releaseDate;
  let availability=alreadyReleased?base.availability:'announced';
  if(validReleaseDate(date)&&date<=berlinDay(now))availability=streamingKnown(merged)?'streaming':alreadyReleased?availability:'unknown';
  return normalizeEpisode({...merged,metadataId:base.metadataId??extra.metadataId,
    metadataCollection:base.metadataCollection||extra.metadataCollection,metadataSource:extra.metadataSource||base.metadataSource,
    sourceRevision:extra.sourceRevision||base.sourceRevision,onlineManaged:true,availability,releaseDate:date,
    archiveGroup:base.archiveGroup||extra.archiveGroup,archiveCategory:base.archiveCategory||extra.archiveCategory,
    completionEligible:base.completionEligible??extra.completionEligible,
    coverUrl:extra.coverUrl||base.coverUrl,coverSource:extra.coverUrl?extra.coverSource:base.coverSource,
    coverSourceUrl:extra.coverSourceUrl||base.coverSourceUrl,coverAlternates:combined(coverCandidates(extra),coverCandidates(base)),
    beschreibung:description||base.beschreibung,descriptionOrigin:description?'dreimetadaten':base.descriptionOrigin,
    descriptionSource:description?extra.metadataSource:base.descriptionSource,
    themeTags:combined(base.themeTags,extra.themeTags),secondaryTags:combined(base.secondaryTags,extra.secondaryTags),
    characters:combined(base.characters,extra.characters),chapters:combined(base.chapters,extra.chapters),
    speakers:combineSpeakers(base.speakers,extra.speakers)});
}
function sourceRow(item,{nr,base,kind,revision,includeDescriptions}){
  const links=item.links||{},date=item['veröffentlichungsdatum'];
  if(date!=null&&date!==''&&!validReleaseDate(date))throw Error('Ungültiges Veröffentlichungsdatum '+nr);
  const collection=base?.collection||(kind==='main'?'main':kind==='kurzgeschichten'?'short':'special');
  const description=sourceDescription(item),metadataSource=metaURL(links.json)||base?.metadataSource;
  const row={nr,titel:base?.titel||item.titel.replace(/^und\s+/i,'').replace(/^./u,c=>c.toLocaleUpperCase('de-DE')),collection,
    archiveCategory:base?.archiveCategory,archiveGroup:base?.archiveGroup||(kind==='main'?'main':'specials'),
    metadataId:item.ids.dreimetadaten,metadataCollection:kind==='main'?undefined:kind,
    metadataSource,sourceRevision:revision,releaseDate:date||undefined,
    author:clean(item.autor,500),scriptAuthor:clean(item['hörspielskriptautor'],500),
    completionEligible:base?.completionEligible??(kind==='main'?undefined:false)};
  if(Number.isFinite(item.gesamtdauer)&&item.gesamtdauer>=60000&&item.gesamtdauer<=300000000)row.durationMin=Math.round(item.gesamtdauer/60000);
  for(const [from,to,hosts] of PROVIDERS)row[to]=safeLink(links[from],hosts);
  row.coverDdfUrl=safeLink(links.cover_dreifragezeichen,ART_HOSTS,true);
  row.coverItunesUrl=safeLink(links.cover_itunes,ART_HOSTS,true);
  row.coverUrl=row.coverDdfUrl||row.coverItunesUrl;row.coverAlternates=[row.coverDdfUrl,row.coverItunesUrl].filter(Boolean);
  if(row.coverUrl){row.coverSource=row.coverDdfUrl?'EUROPA':'Apple Music';row.coverSourceUrl=safeLink(links.dreifragezeichen,['dreifragezeichen.de'])||row.appleMusicUrl||metadataSource;}
  const parts=Array.isArray(item.teile)?item.teile:[];
  row.chapters=unique([...asArray(item.kapitel),...parts.flatMap(p=>asArray(p.kapitel))].map(c=>clean(c?.titel,500)));
  const cast=[...asArray(item.sprechrollen),...parts.flatMap(p=>asArray(p.sprechrollen))];
  row.characters=unique(cast.map(c=>clean(c?.rolle,500)));
  row.speakers=combineSpeakers([],cast.map(c=>({role:c?.rolle,name:c?.sprecher})));
  if(includeDescriptions&&description)row.beschreibung=description;
  row.themeTags=deriveTags({titel:row.titel,beschreibung:description,tags:[]});
  return row;
}
// Main IDs stay the episode number; new specials share the native app's
// disjoint source-ID namespace. Never reassign existing/ambiguous editions.
export function mergeReleaseSource(current,kind,raw,{includeDescriptions=false,includeEditorial=false,now=new Date()}={}){
  const list=raw?.[kind==='main'?'serie':kind];
  if(!Array.isArray(list)||!list.length||list.length>2000)throw Error('Unvollständige Quelle '+kind);
  if(kind!=='main'&&!Object.hasOwn(EXTRA_META,kind))throw Error('Unbekannte Quelle');
  const entries=new Map(current.map(e=>[e.nr,e]));
  if(entries.size!==current.length)throw Error('Doppelte Bestands-ID');
  const mainNumbers=new Set(),seen=new Set(),revision=stamp(raw?.dbInfo?.lastModified);
  for(const item of list){
    if(!item||typeof item!=='object')throw Error('Ungültiger Quelleneintrag');
    let nr,base;
    if(kind==='main'){
      nr=item.nummer;
      if(!Number.isSafeInteger(nr)||nr<1||nr>9999||mainNumbers.has(nr))throw Error('Ungültige reguläre Folgen-ID');
      mainNumbers.add(nr);base=entries.get(nr);
      if(base&&base.availability!=='announced'&&!base.onlineManaged&&!includeEditorial)continue;
    }
    const id=item.ids?.dreimetadaten,meta=metaURL(item.links?.json);
    if(!Number.isSafeInteger(id)||id<1||id>=500000||!meta||!clean(item.titel,500)){
      if(kind==='main'&&(!base||base.availability==='announced'||base.onlineManaged))throw Error('Fehlende Quellenidentität '+nr);
      continue;
    }
    if(kind==='main'){
      if(base&&(base.collection!=='main'||(base.metadataId!=null&&Number(base.metadataId)!==id)))continue;
      if(base&&catalogTitleKey(base.titel)!==catalogTitleKey(item.titel)&&!(nr<=241&&Number(base.metadataId)===id))continue;
      if(!base&&!validReleaseDate(item['veröffentlichungsdatum']))continue;
    }else{
      const matches=[...entries.values()].filter(e=>e.collection!=='main'&&((e.metadataCollection===kind&&Number(e.metadataId)===id)||metaURL(e.metadataSource)===meta));
      if(matches.length>1)continue;
      base=matches[0];
      if(base)nr=base.nr;
      else{
        if(!Object.hasOwn(RELEASE_SOURCES,kind))continue;
        if([...entries.values()].some(e=>e.collection!=='main'&&catalogTitleKey(e.titel)===catalogTitleKey(item.titel)))continue;
        const date=item['veröffentlichungsdatum'];
        if(!validReleaseDate(date)||date<SOURCE_START||!(item.links?.appleMusic||item.links?.spotify||item.links?.dreifragezeichen||item.links?.cover_dreifragezeichen))continue;
        nr=500000+id;if(entries.has(nr))throw Error('Kollision einer Spezial-ID '+nr);
      }
    }
    if(seen.has(nr))throw Error('Doppelte Folgenzuordnung '+nr);seen.add(nr);
    const managed=!base||base.availability==='announced'||base.onlineManaged===true;
    if(!managed&&!includeEditorial)continue;
    const row=sourceRow(item,{nr,base,kind,revision,includeDescriptions});
    if(managed)entries.set(nr,managedMerge(base,row,now));
    else{
      const extra=normalizeEpisode(row);
      entries.set(nr,normalizeEpisode({...mergeEpisode(base,extra,{sourceUrl:row.metadataSource}),
        releaseDate:base.releaseDate||extra.releaseDate,speakers:combineSpeakers(base.speakers,extra.speakers),chapters:combined(base.chapters,extra.chapters)}));
    }
  }
  if(kind==='main'&&Array.from({length:241},(_,i)=>i+1).some(n=>!mainNumbers.has(n)))throw Error('Reguläre Quelle unvollständig');
  return [...entries.values()].sort((a,b)=>a.nr-b.nr);
}
const FEED_FIELDS=['nr','titel','collection','archiveCategory','archiveGroup','metadataId','metadataCollection','metadataSource','sourceRevision','releaseDate','availability','author','scriptAuthor','durationMin','completionEligible','coverUrl','coverAlternates','coverSource','coverSourceUrl','spotifyUrl','appleMusicUrl','bookbeatUrl','amazonMusicUrl','youtubeMusicUrl','deezerUrl','amazonUrl','themeTags','secondaryTags','characters','chapters','speakers','onlineManaged'];
export function makeReleaseFeed(catalog){
  // No newly copied third-party descriptions or image files in the public repo.
  return {schemaVersion:1,episodes:catalog.filter(e=>e.onlineManaged===true).sort((a,b)=>a.nr-b.nr).map(e=>Object.fromEntries(FEED_FIELDS.filter(key=>e[key]!=null&&e[key]!=='').map(key=>[key,e[key]])))};
}
export function mergeReleaseFeed(current,feed,{now=new Date()}={}){
  if(feed?.schemaVersion!==1||!Array.isArray(feed.episodes)||feed.episodes.length>2000)throw Error('Ungültiger Release-Datenstand');
  const map=new Map(current.map(e=>[e.nr,e])),seen=new Set();
  for(const raw of feed.episodes){
    if(!raw||!Number.isSafeInteger(raw.nr)||!Number.isSafeInteger(raw.metadataId)||raw.metadataId<1||raw.metadataId>=500000||
       !clean(raw.titel,500)||!metaURL(raw.metadataSource)||raw.onlineManaged!==true||
       (raw.releaseDate!=null&&!validReleaseDate(raw.releaseDate))||seen.has(raw.nr))throw Error('Ungültige Release-Identität');
    seen.add(raw.nr);const base=map.get(raw.nr);
    if(base){
      if(base.collection!==raw.collection||(base.metadataId!=null&&Number(base.metadataId)!==raw.metadataId)||catalogTitleKey(base.titel)!==catalogTitleKey(raw.titel))throw Error('Release-ID-Konflikt '+raw.nr);
      if(base.availability!=='announced'&&!base.onlineManaged)continue;
    }else if(!validReleaseDate(raw.releaseDate)||(raw.collection==='main'?(raw.nr<1||raw.nr>9999):raw.nr!==500000+raw.metadataId||!['special','short'].includes(raw.collection)))throw Error('Ungültige neue Folgen-ID');
    const row=Object.fromEntries(FEED_FIELDS.filter(key=>Object.hasOwn(raw,key)).map(key=>[key,raw[key]]));
    row.metadataSource=metaURL(row.metadataSource);
    for(const [,key,hosts] of PROVIDERS)row[key]=safeLink(row[key],hosts);
    row.coverUrl=safeLink(row.coverUrl,ART_HOSTS,true);
    row.coverAlternates=asArray(row.coverAlternates).map(url=>safeLink(url,ART_HOSTS,true)).filter(Boolean);
    row.coverSourceUrl=safeLink(row.coverSourceUrl,['dreifragezeichen.de','dreimetadaten.de','music.apple.com']);
    row.sourceRevision=stamp(row.sourceRevision);
    map.set(raw.nr,managedMerge(base,row,now));
  }
  return [...map.values()].sort((a,b)=>a.nr-b.nr);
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
    fullCatalog=applySpecialArtwork(fullCatalog,cachedCovers);
  }
  const candidates=fullCatalog.filter((episode)=>
    (episode.collection!=='main'||!availableEpisode(episode))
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
  fullCatalog=applySpecialArtwork(fullCatalog,covers);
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
  if(metadataRequest)await metadataRequest.catch(()=>{});
  const map = new Map(entries.filter((entry)=>Number.isFinite(entry.nr)).map((entry)=>[entry.nr,entry]));
  const catalogByNumber = new Map(fullCatalog.filter((episode)=>episode.collection==='main').map((episode)=>[episode.nr,episode]));
  for (const live of entries) {
    const episode = catalogByNumber.get(live.nr);
    if (!episode) continue;
    if (rockyTitleKey(live.title) !== rockyTitleKey(episode.titel)) throw new Error(`Rocky-Beach-Zuordnung für Folge ${live.nr} stimmt nicht mit dem lokalen Katalog überein.`);
    const rating = number(live.rating), rank = number(live.rank), votes = number(live.votes);
    if (!Number.isFinite(rating) || rating < 1 || rating > 6 || !Number.isFinite(rank) || rank < 1 || !Number.isFinite(votes) || votes < 0) throw new Error(`Rocky-Beach-Werte für Folge ${live.nr} sind ungültig.`);
  }
  let applied = 0;
  const candidate = fullCatalog.map((episode) => {
    const live = map.get(episode.nr);
    if (!live || episode.collection!=='main') return episode;
    applied += 1;
    return normalizeEpisode({ ...episode, rockyRanking:number(live.rating), rockyRank:number(live.rank), rockyVotes:number(live.votes) });
  });
  if (applied < 150) throw new Error(`Rocky-Beach-Daten konnten nur ${applied} Folgen sicher zugeordnet werden.`);
  fullCatalog = candidate;refreshReleaseVisibility({force:true});
  appState.rockyUpdatedAt = raw.updatedAt && !Number.isNaN(new Date(raw.updatedAt).getTime()) ? new Date(raw.updatedAt).toISOString() : null;
  return { updated:true,count:applied,updatedAt:appState.rockyUpdatedAt };
}
export async function loadCatalog(){
  let seed=asArray(window.DDF_EPISODES_SEED);
  if(!seed.length){try{seed=await fetchWithTimeout('./episodes.json');}catch{seed=[];}}
  let catalog=catalogFrom(seed),cached=await dbGet(CATALOG_KEY);
  if(!cached){for(const key of LEGACY_CATALOG_KEYS){cached=await dbGet(key);if(cached)break;}}
  if([CATALOG_REVISION,'1.6.10','1.6.1'].includes(cached?.catalogRevision)&&cached.episodes?.length){
    const extras=new Map(catalogFrom(cached.episodes).map(e=>[e.nr,e]));
    catalog=catalog.map(e=>{
      const extra=extras.get(e.nr);if(!sameCatalogIdentity(e,extra))return e;
      return extra.onlineManaged===true&&(e.availability==='announced'||e.onlineManaged)?managedMerge(e,extra):mergeEpisode(e,extra,{fromCache:true});
    });
    if(cached.catalogRevision===CATALOG_REVISION){
      const ids=new Set(catalog.map(e=>e.nr));
      for(const extra of extras.values()){
        if(ids.has(extra.nr)||extra.onlineManaged!==true)continue;
        try{
          const checked=mergeReleaseFeed(catalog,makeReleaseFeed([extra]));
          if(checked.some(e=>e.nr===extra.nr)){catalog=checked.map(e=>e.nr===extra.nr?managedMerge(e,extra):e);ids.add(extra.nr);}
        }catch{}
      }
    }
    appState.metadataUpdatedAt=cached.updatedAt||null;
  }
  const artworkCache=await dbGet(SPECIAL_ARTWORK_KEY);
  if(artworkCache?.covers)catalog=applySpecialArtwork(catalog,artworkCache.covers);
  fullCatalog=synchronizeStoryMetadata(catalog);refreshReleaseVisibility({force:true});
  return appState.catalog;
}
function releaseRefreshAge(now=new Date()){
  const date=Date.parse(berlinDay(now));
  return fullCatalog.some(e=>(e.availability==='announced'||e.onlineManaged)&&validReleaseDate(e.releaseDate)&&date-Date.parse(e.releaseDate)>=-86400000&&date-Date.parse(e.releaseDate)<=7*86400000)?RETRY_AGE:META_MAX_AGE;
}
export function refreshMetadata({force=false}={}){
  if(metadataRequest)return metadataRequest;
  metadataRequest=refreshMetadataOnce({force}).finally(()=>{metadataRequest=null;});
  return metadataRequest;
}
async function refreshMetadataOnce({force=false}){
  const visibilityChanged=refreshReleaseVisibility();
  const cached=await dbGet(CATALOG_KEY),age=cached?.updatedAt?Date.now()-Date.parse(cached.updatedAt):Infinity;
  if(!force&&(Date.now()-lastAttempt<RETRY_AGE||(cached?.catalogRevision===CATALOG_REVISION&&!cached.partial&&age<releaseRefreshAge())))
    return {updated:visibilityChanged,metadataUpdated:false,artworkUpdated:false,count:appState.catalog.length};
  lastAttempt=Date.now();
  let staged=fullCatalog,success=0,partial=false;
  const sources=[['feed','./release-catalog.json'],['main',META_URL],...Object.entries(EXTRA_META)];
  const results=await Promise.allSettled(sources.map(async([kind,url])=>[kind,await fetchWithTimeout(url,12000)]));
  for(const result of results){
    if(result.status!=='fulfilled'){partial=true;continue;}
    const [kind,raw]=result.value;
    try{
      staged=kind==='feed'?mergeReleaseFeed(staged,raw):mergeReleaseSource(staged,kind,raw,{includeDescriptions:true,includeEditorial:true});
      success++;
    }catch(error){partial=true;console.warn('Katalogquelle abgelehnt: '+kind,error);}
  }
  let metadataUpdated=false;
  if(success){
    const updatedAt=new Date().toISOString(),next=synchronizeStoryMetadata(staged);
    await dbSet(CATALOG_KEY,{updatedAt,episodes:next,catalogRevision:CATALOG_REVISION,partial});
    metadataUpdated=JSON.stringify(next)!==JSON.stringify(fullCatalog);
    fullCatalog=next;appState.metadataUpdatedAt=updatedAt;
  }
  let artwork={updated:false,count:0};
  try{artwork=await refreshSpecialArtwork({force});}catch(error){console.warn('Cover konnten nicht aktualisiert werden.',error);}
  const updated=refreshReleaseVisibility({force:metadataUpdated||artwork.updated})||visibilityChanged;
  if(!success&&!artwork.updated&&!updated)throw Error('Keine gültige Katalogquelle erreichbar. Der letzte gültige Stand bleibt erhalten.');
  return {updated,metadataUpdated,artworkUpdated:artwork.updated,artworkCount:artwork.count,count:appState.catalog.length};
}
export async function clearCatalogCache() {
  if(metadataRequest)await metadataRequest.catch(()=>{});
  lastAttempt=0;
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
