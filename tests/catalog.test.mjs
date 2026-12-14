import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {appState,defaultUser,normalizeUser,normalizeText,setStoredFilters,episodeGroup,storyKey,knownStoryKeys,matchesDiscovery,matchesArchiveGroup,matchesEpisodeCollection,matchesEpisodeTags,authorNames,matchesAuthor,recommendableEpisode,completionEligibleEpisode,RATING_ORDER,DB_NAME,DB_VERSION} from '../core.js';
import {coverCandidates,normalizeEpisode,synchronizeStoryMetadata,mergeEpisode,sourceDescription,catalogValidation,timeMatches,moodMatches,searchScore,releaseProjection,mergeReleaseSource,makeReleaseFeed,mergeReleaseFeed} from '../catalog.js';
import {recommendationCandidates,buildTasteProfile,recommendationScore,matchPresentation,DEFAULT_WEIGHTS,recurringCharacterFeatures,topProfileInsights} from '../recommendations.js';
import {generateSmartPlaylist, getPlaylist} from '../playlists.js';

const read = name=>readFile(new URL('../'+name,import.meta.url),'utf8');
const rows=JSON.parse(await read('episodes.json'));
const context={window:{}};
vm.runInNewContext(await read('episodes-seed.js'),context);
const episodes=synchronizeStoryMetadata(rows.map(normalizeEpisode));
const byNr=new Map(episodes.map(e=>[e.nr,e]));
const reset=()=>{appState.catalog=episodes;appState.user=defaultUser();setStoredFilters();appState.search='';};
reset();

test('Katalog und Offline-Seed sind identisch; Hauptreihe und bekannte Archiv-IDs bleiben erhalten',()=>{
  assert.equal(JSON.stringify(context.window.DDF_EPISODES_SEED),JSON.stringify(rows));
  assert.equal(byNr.size,rows.length);
  for(let n=1;n<=248;n++)assert.ok(byNr.has(n),'Hauptfolge '+n);
  for(const n of [10007,10008,10009,10010,10011,10012,10013,10101,10102,10103,11401,11921,11922])assert.ok(byNr.has(n),'Bestands-ID '+n);
  assert.ok(catalogValidation().ok);
});
test('Sammlung, Hauptreihe, Specials und Archiv bilden eindeutige Gruppen',()=>{
  const counts={main:0,specials:0,remakes:0,archive:0};
  for(const e of episodes){assert.ok(Object.hasOwn(counts,episodeGroup(e)));counts[episodeGroup(e)]++;}
  assert.equal(counts.main+counts.specials+counts.remakes+counts.archive,episodes.length);
  assert.equal(episodes.filter(e=>matchesArchiveGroup(e,'central')).length,counts.main+counts.specials+counts.remakes);
  assert.equal(counts.remakes,3);assert.equal(counts.specials,26);
  assert.equal(episodes.filter(e=>matchesEpisodeCollection(e,{group:'all',collection:'dr3i'})).length,9);
  assert.ok(episodes.filter(e=>matchesEpisodeCollection(e,{group:'main'})).every(e=>e.collection==='main'));
  assert.ok(!matchesArchiveGroup(byNr.get(11921),'central'));
});
test('Hauptthemen, UND/ODER und Nebenmotive',()=>{
  assert.ok(matchesEpisodeTags(byNr.get(76),['Psycho-Thriller','Hypnose']));
  assert.ok(matchesEpisodeTags(byNr.get(163),['Psycho-Thriller','Verbrechen']));
  assert.ok(!matchesEpisodeTags(byNr.get(29),['Verbrechen']));
  assert.ok(!matchesEpisodeTags(byNr.get(76),['Psycho-Thriller','Musik']));
  assert.ok(matchesEpisodeTags(byNr.get(76),['Psycho-Thriller','Musik'],'or'));
  const e=episodes.find(e=>e.secondaryTags.includes('Verbrechen')&&!e.themeTags.includes('Verbrechen'));
  assert.ok(e);assert.ok(!matchesEpisodeTags(e,['Verbrechen']));assert.ok(matchesEpisodeTags(e,['Verbrechen'],'and',true));
  const editorial=normalizeEpisode({nr:99999,titel:'Musik',beschreibung:'Geister und Morde',themeTags:['Musik'],secondaryTags:[]});
  assert.deepEqual(editorial.tags,['Musik']);
});
test('Historische Produktionen und Veranstaltungen werden nicht automatisch vorgeschlagen',()=>{
  assert.ok(!recommendableEpisode(byNr.get(11921)));
  assert.ok(!recommendableEpisode(byNr.get(11310)));
  assert.ok(!completionEligibleEpisode(byNr.get(11921)));
  assert.ok(!timeMatches({durationMin:null},'short'));
  for(const e of episodes.filter(e=>e.relatedMainNr))assert.equal(byNr.get(e.relatedMainNr)?.collection,'main');
});
test('Empfehlungen und Smart Playlists beachten Themen und Sammlung',()=>{
  reset();
  const options={tags:['Psycho-Thriller','Verbrechen'],mode:'and',collection:'main',time:'any',mood:'any',status:'all',timeMatcher:timeMatches,moodMatcher:moodMatches};
  const candidates=recommendationCandidates(options);
  assert.ok(candidates.length);
  assert.ok(candidates.every(x=>matchesArchiveGroup(x.episode??x,'main')&&matchesEpisodeTags(x.episode??x,options.tags)));
  const playlist=generateSmartPlaylist({...options,name:'Test',targetMinutes:120,continuity:false,status:'mixed'});
  assert.ok(playlist?.episodes?.length);
  assert.ok(playlist.episodes.every(e=>matchesArchiveGroup(e,'main')&&matchesEpisodeTags(e,options.tags)));
});
test('Alte Kategorie, Hörstände und Datenbank bleiben erhalten',()=>{
  const old=defaultUser();old.version='1.6.0';old.settings.filters={collection:'dr3i',filter:'unheard',author:'all',era:'all',year:'all',sort:'nr'};
  const migrated=normalizeUser(old);assert.equal(migrated.settings.filters.group,'all');assert.equal(migrated.settings.filters.collection,'dr3i');
  assert.equal(DB_NAME,'ddf-tracker');assert.equal(DB_VERSION,1);
  assert.deepEqual(RATING_ORDER,['super','plus','neutral','minus']);
  appState.user=migrated;setStoredFilters();assert.equal(appState.groupFilter,'all');assert.equal(appState.collectionFilter,'dr3i');
});
test('Originaler Controllerfilter: DiE DR3i, Hauptreihe und UND-Themen',async()=>{
  reset();const src=await read('app-controller.js');
  const body=src.slice(src.indexOf('function filteredEpisodes()'),src.indexOf('function renderGroupFilters'));
  const actual=new Function('appState','buildTasteProfile','searchScore','relationSearchScore','statusOf','recommendationScore','RATING_ORDER','matchesEpisodeCollection','matchesEpisodeTags','normalizeText','matchesAuthor',body+'\nreturn filteredEpisodes;')(appState,buildTasteProfile,searchScore,()=>0,()=>({}),recommendationScore,RATING_ORDER,matchesEpisodeCollection,matchesEpisodeTags,normalizeText,matchesAuthor);
  appState.groupFilter='all';appState.collectionFilter='dr3i';assert.equal(actual().length,9);
  appState.groupFilter='main';appState.collectionFilter='all';assert.equal(actual().length,episodes.filter(e=>e.collection==='main').length);
  appState.tagFilters.episodes={tags:['Psycho-Thriller','Verbrechen'],mode:'and',includeSecondary:false};
  assert.ok(actual().length);assert.ok(actual().every(e=>matchesEpisodeTags(e,appState.tagFilters.episodes.tags)));
});

test('Cover-Alternativen behalten Original und moderne Apple-Thumbnail-URL',()=>{
  const e=normalizeEpisode({nr:10101,coverUrl:'https://a1.mzstatic.com/r40/Music69/v4/70/72/c3/7072c380-c667-6b96-e17f-28e20a71b5cd/886445749342.jpg',coverItunesUrl:'https://example.com/alt.jpg'});
  const urls=coverCandidates(e);
  assert.equal(urls[0],'https://is1-ssl.mzstatic.com/image/thumb/Music69/v4/70/72/c3/7072c380-c667-6b96-e17f-28e20a71b5cd/886445749342.jpg/600x600bb.jpg');
  assert.ok(urls.includes(e.coverUrl));assert.ok(urls.includes('https://example.com/alt.jpg'));
  assert.deepEqual(coverCandidates(normalizeEpisode({nr:99999})),[]);
});

test('Kompakte Filterleiste: eindeutige Controls und erweiterte Filter im Dialog',async()=>{
  const html=await read('index.html'),src=await read('app-controller.js');
  const dialog=html.match(/<dialog id="episodeFiltersDialog"[\s\S]*?<\/dialog>/)?.[0];
  assert.ok(dialog);
  for(const id of ['collectionFilter','availabilityFilter','authorFilter','eraFilter','yearFilter','episodeTagPicker','resetAdvancedFilters','showFilteredEpisodes']){
    assert.ok(dialog.includes('id="'+id+'"'),id);
    assert.equal(html.split('id="'+id+'"').length,2,id);
  }
  for(const id of ['archiveGroupSelect','episodeSort','openEpisodeFilters','statusFilters','episodeSearch']){
    assert.ok(html.includes('id="'+id+'"'));assert.ok(!dialog.includes('id="'+id+'"'),id);
  }
  assert.ok(src.includes("renderActiveFilters(episodes.length)"));
  assert.ok(src.includes("persistFilters();renderEpisodes();"));
});
test('Erweiterter Reset erhält Sammlung, Suche, Hörstatus und Sortierung',async()=>{
  reset();
  appState.groupFilter='specials';appState.search='Geist';appState.filter='heard';appState.sort='nr-desc';
  appState.collectionFilter='live';appState.availabilityFilter='event';appState.authorFilter='Test';appState.eraFilter='Test';appState.yearFilter='2026';appState.tagFilters.episodes={tags:['Grusel'],mode:'or',includeSecondary:true};
  const src=await read('app-controller.js'),body=src.slice(src.indexOf('function resetAdvancedEpisodeFilters()'),src.indexOf('function episodeCardMarkup'));
  const actual=new Function('appState','normalizeTagFilter','populateSelects','persistFilters','renderEpisodes',body+'\nreturn resetAdvancedEpisodeFilters;')(appState,()=>({tags:[],mode:'and',includeSecondary:false}),()=>{},()=>{},()=>{});
  actual();
  for(const key of ['collectionFilter','availabilityFilter','authorFilter','eraFilter','yearFilter'])assert.equal(appState[key],'all');
  assert.deepEqual(appState.tagFilters.episodes.tags,[]);
  assert.equal(appState.groupFilter,'specials');assert.equal(appState.search,'Geist');assert.equal(appState.filter,'heard');assert.equal(appState.sort,'nr-desc');
  reset();
});

test('Archivcover sind ausgabenspezifisch und mit Quellen hinterlegt',()=>{
  const ids=[11901,11902,11903,11904,11905,11906,11907,11908,11922,11602,11606,11608,11613,11614,11615,11616,11617,11618,11619,11620,11622,11623,11624,11627,11628,11621,11501,11502];
  for(const id of ids){const e=byNr.get(id);assert.ok(e?.coverUrl&&e.coverSource&&e.coverSourceUrl,'Cover '+id);assert.equal(e.archiveGroup,'archive');}
  assert.ok(byNr.get(11922).coverUrl.endsWith('02-gb-rc.jpg'));
  for(let id=11901;id<=11908;id++)assert.ok(byNr.get(id).coverUrl.endsWith('-ch-tu-ar.jpg'));
});

test('Archivcover-Markup gilt für sämtliche Archivkategorien, nicht für Hauptreihe oder Specials',async()=>{
  const src=await read('app-controller.js');
  const body=src.slice(src.indexOf('function coverImageMarkup('),src.indexOf('function markArchiveCoverLoaded('));
  const markup=new Function('coverCandidates','esc','episodeGroup',body+'\nreturn coverImageMarkup;')(coverCandidates,x=>String(x),episodeGroup);
  for(const e of episodes){
    const html=markup(e);
    if(!coverCandidates(e).length){assert.equal(html,'');continue;}
    assert.equal(html.includes('class="fk-archival-cover"'),episodeGroup(e)==='archive',e.titel);
    assert.ok(html.includes('data-cover-nr="'+e.nr+'"'));
  }
  for(const selector of ['cover-art','detail-cover-art','cover-preview-art'])assert.ok(src.includes('class="'+selector+"\${episodeGroup(episode)==='archive'?' fk-archival-frame':''}"));
});
test('Archivcover werden proportional und ohne Hochskalierung in der Übersicht dargestellt',async()=>{
  const css=await read('style.css');
  const rule=css.match(/\.cover-art img\.fk-archival-cover,\.detail-cover-art img\.fk-archival-cover,\.cover-preview-art img\.fk-archival-cover\s*\{([^}]+)\}/)?.[1];
  assert.ok(rule);
  for(const property of ['width:auto','height:auto','object-fit:contain','max-width:','max-height:'])assert.ok(rule.includes(property),property);
  const src=await read('app-controller.js');
  const body=src.slice(src.indexOf('function markArchiveCoverLoaded('),src.indexOf('async function recoverCover('));
  const mark=new Function(body+'\nreturn markArchiveCoverLoaded;')();
  const values={},classes=[];
  mark({matches:()=>true,naturalWidth:124,naturalHeight:200,classList:{add:x=>classes.push(x)},style:{setProperty:(k,v)=>values[k]=v}});
  assert.deepEqual(classes,['is-loaded']);
  assert.equal(values['--fk-cover-preview-width'],'248px');
  assert.equal(values['--fk-cover-preview-height'],'400px');
});

test('Historische Cover: belegte Zusammenstellung und gekennzeichnete Ersatzabbildung',()=>{
  const live=byNr.get(10104),studio=byNr.get(11001),stones=byNr.get(11805);
  assert.equal(live.coverUrl,studio.coverUrl);
  assert.match(live.coverSource,/Ersatzabbildung/);
  assert.match(live.formatNote,/Studio-Neuvertonung/);
  assert.match(stones.coverUrl,/Geheime_Steine_folgen-1-14-400x400\.jpg$/);
  assert.match(stones.formatNote,/Teile 1–14/);
  for(const id of [10105,11803,11804])assert.ok(!byNr.get(id).coverUrl);
});

test('Bekannte Geschichten nicht als neue Fälle vorschlagen, Neuvertonungen gezielt erreichbar',()=>{
  reset();appState.user.episodes[25]={heard:true,rating:'super'};
  assert.equal(storyKey(byNr.get(11309)),storyKey(byNr.get(25)));
  assert.equal(episodeGroup(byNr.get(11309)),'remakes');
  assert.ok(!matchesDiscovery(byNr.get(11309),'central','unheard',knownStoryKeys()));
  assert.ok(matchesDiscovery(byNr.get(11309),'remakes','unheard',knownStoryKeys()));
  assert.ok(!recommendationCandidates({status:'unheard'}).some(x=>x.episode.nr===11309));
  assert.ok(recommendationCandidates({collection:'remakes',status:'unheard'}).some(x=>x.episode.nr===11309));
  assert.equal(appState.user.episodes[11309],undefined);
  reset();appState.user.episodes[11309]={heard:true,rating:'plus'};
  assert.ok(!recommendationCandidates({status:'unheard'}).some(x=>x.episode.nr===25));
  reset();
});
test('Normalisierte Scores für 5 bis 200 Bewertungen ohne Höchstwert-Sättigung',()=>{
  for(const count of [5,20,50,100,200]){
    reset();const rated=episodes.filter(e=>e.collection==='main'&&recommendableEpisode(e)).slice(0,count);
    for(const e of rated)appState.user.episodes[e.nr]={heard:true,rating:e.themeTags.includes('Grusel')?'super':e.themeTags.includes('Sport')?'minus':'plus'};
    const p=buildTasteProfile(),values=recommendationCandidates({status:'unheard'}).map(x=>matchPresentation(x.episode,p,x.score).scoreValue);
    assert.ok(values.length>0);assert.ok(values.every(x=>Number.isFinite(x)&&x>=5&&x<=95));
    assert.ok(new Set(values).size>=3,'variation '+count);
    assert.ok(values.filter(x=>x===95).length===0,'saturation '+count);
    const sorted=values.slice().sort((a,b)=>a-b);
    console.log('SCORE DISTRIBUTION '+JSON.stringify({ratings:count,candidates:values.length,min:sorted[0],median:sorted[Math.floor(sorted.length/2)],max:sorted.at(-1),distinct:new Set(values).size,at95:values.filter(x=>x===95).length}));
    assert.ok(Math.abs(Object.values(p.weights).reduce((a,b)=>a+b,0)-100)<1e-8);
  }
  reset();
});
test('Hörspielart wird relativ zur Bewertung gelernt, nicht zur Zahl der Folgen',()=>{
  reset();
  for(const e of episodes.filter(e=>episodeGroup(e)==='main').slice(0,100))appState.user.episodes[e.nr]={heard:true,rating:'neutral'};
  for(const e of episodes.filter(e=>episodeGroup(e)==='specials').slice(0,12))appState.user.episodes[e.nr]={heard:true,rating:'super'};
  const p=buildTasteProfile();
  assert.ok(p.featureMap.get('group:specials').score>p.featureMap.get('group:hauptreihe').score);
  assert.equal(DEFAULT_WEIGHTS.tag+DEFAULT_WEIGHTS.secondary+DEFAULT_WEIGHTS.pair,50);
  reset();
});
test('Portable recommendation contract: heard without rating remains neutral',async()=>{
  const {readFile}=await import('node:fs/promises');
  const contract=JSON.parse(await readFile(new URL('./reference-contract-v1.json',import.meta.url),'utf8')).cases.find(x=>x.id==='recommendation-neutral');
  reset();
  const nr=contract.initial.heardWithoutRating[0];
  appState.user.episodes[nr]={heard:true,listenCount:1};
  const profile=buildTasteProfile();
  assert.equal(profile.ratingCount,contract.expected.ratingCount);
  assert.equal(recommendationScore(byNr.get(nr),profile).personal,contract.expected.personal);
  reset();
});
test('Mehr Tags allein erhöhen nicht die Passung; fehlende Bewertungen bleiben neutral',()=>{
  reset();const p=buildTasteProfile(),e=byNr.get(25);
  assert.equal(recommendationScore(e,p).personal,0);
  assert.equal(p.ratingCount,0);
  appState.user.episodes[e.nr]={heard:true,listenCount:1};
  assert.equal(buildTasteProfile().ratingCount,0);
  reset();
});
test('Alle Katalogeinträge: Tag-Eindeutigkeit und kein Haupt-/Neben-Duplikat',()=>{
  for(const e of rows){const a=e.themeTags.map(x=>x.toLowerCase()),b=e.secondaryTags.map(x=>x.toLowerCase());assert.equal(new Set(a).size,a.length);assert.equal(new Set(b).size,b.length);assert.ok(!a.some(x=>b.includes(x)));assert.deepEqual(e.tags,[...e.themeTags,...e.secondaryTags]);}
  assert.ok(byNr.get(11403).beschreibung.includes('Bermuda'));
  assert.ok(byNr.get(11305).beschreibung.includes('Goldschatz'));
  assert.ok(byNr.get(11101).secondaryTags.includes('Verschwinden'));
});

test('Überarbeitete Tags sind in Varianten konsistent; Filmfassungen bleiben unterschiedliche Geschichten',()=>{
  assert.ok(byNr.get(86).secondaryTags.includes('Diebstahl'));
  assert.ok(byNr.get(120).themeTags.includes('Sport'));
  assert.ok(byNr.get(129).secondaryTags.includes('Verschwinden'));
  for(const e of episodes.filter(e=>e.archiveGroup==='archive'&&e.relatedMainNr&&['reading','foreign','live'].includes(e.archiveCategory))){const main=byNr.get(e.relatedMainNr);assert.deepEqual(e.themeTags,main.themeTags);assert.deepEqual(e.secondaryTags,main.secondaryTags);}
  assert.notEqual(storyKey(byNr.get(11502)),storyKey(byNr.get(11)));
  assert.ok(byNr.get(11501).beschreibung.includes('Südafrika'));
  assert.ok(byNr.get(11628).beschreibung.includes('erwachsen'));
});
test('Auch bei ausschließlich positiven Bewertungen bleiben Scores endlich und differenziert',()=>{
  reset();for(const e of episodes.filter(e=>recommendableEpisode(e)).slice(0,200))appState.user.episodes[e.nr]={heard:true,rating:'super'};
  const p=buildTasteProfile(),scores=recommendationCandidates().map(x=>matchPresentation(x.episode,p,x.score).scoreValue);
  assert.ok(scores.length);assert.ok(scores.every(x=>Number.isFinite(x)&&x<95));assert.ok(new Set(scores).size>2);reset();
});


test('Story-Metadaten folgen der Originalfolge, Ausgabe und Filme bleiben eigenständig',()=>{
  const normalized=rows.map(normalizeEpisode),synced=synchronizeStoryMetadata(normalized);
  for(const e of synced.filter(e=>storyKey(e)!==String(e.nr))){const original=synced.find(x=>String(x.nr)===storyKey(e)),before=normalized.find(x=>x.nr===e.nr);assert.equal(e.beschreibung,original.beschreibung);assert.deepEqual(e.themeTags,original.themeTags);assert.deepEqual(e.secondaryTags,original.secondaryTags);for(const field of ['titel','releaseDate','durationMin','coverUrl','spotifyUrl'])assert.equal(e[field],before[field]);assert.deepEqual(e.chapters,before.chapters);}
  assert.equal(synced.find(e=>e.nr===11502).beschreibung,normalized.find(e=>e.nr===11502).beschreibung);
  assert.deepEqual(synchronizeStoryMetadata(synced),synced);
});
test('Mehrere Fassungen derselben Geschichte sind ein Story-Signal',()=>{
  reset();appState.user.episodes[25]={heard:true,rating:'super'};const a=buildTasteProfile();appState.user.episodes[11309]={heard:true,rating:'super'};const b=buildTasteProfile();assert.equal(a.ratingCount,b.ratingCount);assert.equal(b.exemplars.length,1);assert.equal(a.baseline,b.baseline);assert.equal(a.featureMap.get('tag:mystery').mass,b.featureMap.get('tag:mystery').mass);assert.ok(b.featureMap.get('group:neuvertonungen').mass>0);reset();
});
test('Detailansicht: Quellen eingeklappt, Titel neben Cover, Fassungsstatus separat',async()=>{
 const src=await read('app-controller.js');assert.ok(!src.includes('Inhaltsquelle ansehen'));assert.ok(src.includes("detailDisclosure('sources','Quellen & Inhaltsangabe'"));assert.ok(src.includes('otherStoryKnown(episode)'));const cover=src.slice(src.indexOf('function detailCoverMarkup('),src.indexOf('function ',src.indexOf('function detailCoverMarkup(')+10));assert.ok(cover.includes('<strong>\${esc(episode.titel)}</strong>'));assert.ok(cover.includes('episodeTypeLabel(episode)'));assert.ok(src.includes('fk-edition-row'));
});


test('Statische Kataloge enthalten keine abweichenden Story-Texte oder Themen',()=>{
  const rawByNr=new Map(rows.map(e=>[e.nr,e]));let count=0;
  for(const e of rows){if(storyKey(e)===String(e.nr))continue;const original=rawByNr.get(e.relatedMainNr);assert.ok(original);assert.equal(e.beschreibung,original.beschreibung);assert.deepEqual(e.themeTags,original.themeTags);assert.deepEqual(e.secondaryTags,original.secondaryTags);count++;}
  assert.equal(count,41);assert.ok(rows.every(e=>typeof e.beschreibung==='string'&&e.beschreibung.trim()));
});
test('Aktualisierte Originalbeschreibung wird bei der nächsten Synchronisation übernommen',()=>{
  const original=normalizeEpisode({nr:25,collection:'main',titel:'Test',beschreibung:'Neue Testangabe',themeTags:['Mystery'],secondaryTags:['Rätsel']});const variant=normalizeEpisode({nr:11309,collection:'special',archiveCategory:'planetarium',relatedMainNr:25,titel:'Testfassung',beschreibung:'Alter Text',durationMin:90,themeTags:['Grusel']});const result=synchronizeStoryMetadata([variant,original])[0];assert.equal(result.beschreibung,'Neue Testangabe');assert.deepEqual(result.themeTags,['Mystery']);assert.equal(result.durationMin,90);assert.equal(result.searchFields.description,'neue testangabe');
});


test('Das Dorf der Teufel verwendet die bereitgestellte Beschreibung',()=>{
 const e=byNr.get(11308);assert.ok(e.beschreibung.startsWith('Die drei ??? staunen nicht schlecht'));assert.ok(e.beschreibung.includes('Freund des Chauffeurs Morton'));assert.ok(e.beschreibung.includes('zeigt sein wahres Gesicht'));assert.match(e.descriptionBasis,/bereitgestellten Vorlage/);
});


test('Online-Beschreibungen werden für jede eigenständige Kategorie bevorzugt',()=>{
 for(const nr of [25,10010,11101,11201,11308,11403,11801]){
  const base=byNr.get(nr);const result=mergeEpisode(base,normalizeEpisode({nr,titel:base.titel,beschreibung:'Kurzfassung',gesamtbeschreibung:'Vollständiger Testtext'}),{sourceUrl:'https://dreimetadaten.de/data/test.json'});
  assert.equal(result.beschreibung,'Vollständiger Testtext');assert.equal(result.descriptionOrigin,'dreimetadaten');assert.equal(result.descriptionSource,'https://dreimetadaten.de/data/test.json');assert.deepEqual(result.themeTags,base.themeTags);
 }
 assert.equal(sourceDescription({gesamtbeschreibung:' ',beschreibung:'Testbeschreibung'}),'Testbeschreibung');assert.equal(sourceDescription({gesamtbeschreibung:[],beschreibung:null}),'');
});
test('Leere Online-Texte und alter Cache überschreiben keine gültige Beschreibung',()=>{
 const base=byNr.get(11308),extra=normalizeEpisode({nr:11308,titel:base.titel,beschreibung:'  '});assert.equal(mergeEpisode(base,extra).beschreibung,base.beschreibung);
 const old=normalizeEpisode({...base,beschreibung:'Alter redaktioneller Cache'});assert.equal(mergeEpisode(base,old,{fromCache:true}).beschreibung,base.beschreibung);
 const synced=mergeEpisode(base,normalizeEpisode({...base,beschreibung:'Online-Testtext',descriptionOrigin:'dreimetadaten'}),{fromCache:true});assert.equal(synced.beschreibung,'Online-Testtext');
});
test('Neuvertonung verwendet weiterhin die Beschreibung der Originalfolge',()=>{
 const base=byNr.get(11309),main=byNr.get(25);const remote=normalizeEpisode({nr:base.nr,titel:base.titel,beschreibung:'Ausgabespezifischer Text'});const merged=mergeEpisode(base,remote);assert.equal(merged.beschreibung,main.beschreibung);
});


test('Figuren aus dem Katalog normalisiert, keine generischen Rollen oder Hauptdetektive',()=>{
 const recognized=episodes.map(e=>recurringCharacterFeatures(e));assert.equal(recognized.length,339);assert.ok(recognized.filter(x=>x.length).length>30);assert.ok(recurringCharacterFeatures(byNr.get(125)).some(x=>x.label==='Victor Hugenay'));assert.ok(recurringCharacterFeatures(byNr.get(76)).some(x=>x.label==='Clarissa Franklin'));assert.deepEqual(recurringCharacterFeatures({characters:['Justus Jonas, Erster Detektiv','Erzähler','Polizist','Mann 1','Hugenay','Victor Hugenay'],speakers:[{role:'Hugenay'}]}),[{label:'Victor Hugenay',weight:.2}]);
});
test('Figurenpräferenz braucht mindestens drei unterschiedliche bewertete Geschichten',()=>{
 reset();appState.user.episodes[25]={heard:true,rating:'super'};appState.user.episodes[11309]={heard:true,rating:'super'};assert.ok(!topProfileInsights().characters.length);reset();for(const e of episodes.filter(e=>e.collection==='main'&&recurringCharacterFeatures(e).some(x=>x.label==='Victor Hugenay')))appState.user.episodes[e.nr]={heard:true,rating:'super'};for(const e of episodes.filter(e=>e.collection==='main'&&!recurringCharacterFeatures(e).some(x=>x.label==='Victor Hugenay')).slice(0,15))appState.user.episodes[e.nr]={heard:true,rating:'neutral'};assert.ok(topProfileInsights().characters.some(x=>x.label==='Victor Hugenay'));reset();
});


test('Exportlayout passt sich dem vorhandenen Profil an und bleibt konsistent',async()=>{
  const src=await read('app-controller.js'),part=src.slice(src.indexOf('function profileExportLayout(data)'),src.indexOf('async function profileImageBlob()'));
  const layout=new Function(part+';return profileExportLayout;')();
  const basic={insights:{tags:[],authors:[],characters:[]},collections:[],ratings:0,favorites:[],mostListened:null,archiveUnlocked:false};
  const empty=layout(basic);assert.deepEqual(empty.blocks,{});assert.equal(empty.height,615);
  const full={...basic,insights:{tags:[{label:'Mystery'}],authors:[{label:'Autor'}],characters:[]},collections:[{label:'Hauptreihe',total:248},{label:'Specials',total:26}],ratings:129,favorites:[1,2,3],mostListened:{count:2}};
  const regular=layout(full);assert.equal(regular.taste.length,2);assert.ok(regular.height>empty.height);assert.ok(regular.blocks.favorites>regular.blocks.taste);assert.ok(regular.blocks.most>regular.blocks.favorites);assert.ok(regular.height>regular.blocks.most+80);
  for(const flags of [{archiveUnlocked:true},{archiveUnlocked:true,archiveGoldBackgroundUnlocked:true,archiveShareStyle:'gold'},{archiveUnlocked:true,fourthQuestionMarkUnlocked:true}]){const extended=layout({...full,...flags});assert.ok(extended.height>regular.height);assert.ok(extended.blocks.badges>regular.blocks.most);}
  assert.ok(src.includes("img.crossOrigin='anonymous'"));assert.ok(src.includes('ctx.getImageData(0,0,1,1)'));assert.ok(src.includes('profileCoverUrls(episode)'));assert.ok(!part.includes('Noch offen'));
});


test('PNG-Erzeugung funktioniert bei kurzen und langen Profilen sowie allen vorhandenen Designzuständen',async()=>{
 const src=await read('app-controller.js');
 const code=src.slice(src.indexOf('function roundedRect('),src.indexOf('function dataNameForShare()'));
 const base={displayName:'Test',initials:'T',heard:127,total:248,percent:51,ratings:129,hours:168,reheard:1,ratingCounts:{minus:9,neutral:20,plus:50,super:50},insights:{tags:[{label:'Psycho-Thriller'},{label:'Mystery'},{label:'Grusel'}],authors:[{label:'André Marx'}],characters:[{label:'Victor Hugenay'}]},collections:[{label:'Hauptreihe',heard:127,total:248,percent:51},{label:'Specials',heard:3,total:26,percent:12},{label:'Neuvertonungen',heard:1,total:3,percent:33}],favorites:[byNr.get(175),byNr.get(125),byNr.get(237)],mostListened:{episode:byNr.get(125),count:2}};
 for(const state of [{},{archiveUnlocked:true},{archiveUnlocked:true,archiveGoldBackgroundUnlocked:true,archiveShareStyle:'gold'},{archiveUnlocked:true,fourthQuestionMarkUnlocked:true},{archiveUnlocked:true,debugArchive:true},{ratings:0,favorites:[],mostListened:null,collections:[],insights:{tags:[],authors:[],characters:[]}}]){
   const data={...base,...state},drawn=[],grad={addColorStop(){}};
   const ctx={measureText(v){return {width:String(v).length*12};},fillText(v,x,y){drawn.push({v,x,y});},createLinearGradient(){return grad;},createRadialGradient(){return grad;},beginPath(){},moveTo(){},arcTo(){},closePath(){},fill(){},stroke(){},fillRect(){},arc(){},save(){},restore(){},clip(){},translate(){},rotate(){},scale(){},drawImage(){},getImageData(){return {};}};
   const canvas={width:0,height:0,getContext:()=>ctx,toBlob(cb){cb({type:'image/png'});}};
   const document={createElement(){return canvas;}};
   const fn=new Function('profileSnapshot','document','coverCandidates','episodeTypeLabel','RATING_LABELS',code+';return profileImageBlob;')(()=>data,document,()=>[],e=>'Folge '+e.nr,{minus:'Minus',neutral:'Neutral',plus:'Plus',super:'Super'});
   assert.equal((await fn()).type,'image/png');assert.equal(canvas.width,2160);assert.ok(canvas.height>=1230);assert.ok(drawn.some(x=>x.v==='DIE FALLKARTEI'));assert.ok(!drawn.some(x=>x.v==='Noch offen'));assert.ok(drawn.some(x=>x.v==='letsmagic.github.io/fallkartei'));
   if(!data.archiveUnlocked)assert.ok(!drawn.some(x=>x.v==='ARCHIVGOLD'));
   if(data.favorites.length)assert.ok(drawn.some(x=>x.v==='AKTE 175'));
 }
});


test('Nebenauftritte und generische Themen werden nicht als persönliche Vorliebe ausgegeben',()=>{
 reset();for(const e of episodes.filter(e=>e.characters?.includes('Mrs. Andrews')||e.characters?.includes('Mrs. Shaw')))appState.user.episodes[e.nr]={heard:true,rating:'super'};assert.ok(!topProfileInsights().characters.some(x=>['Mrs. Andrews','Mrs. Shaw'].includes(x.label)));assert.ok(!topProfileInsights().tags.some(x=>['Ermittlungen','Rätsel'].includes(x.label)));assert.deepEqual(recurringCharacterFeatures({characters:['Mrs. Andrews','Mrs. Shaw','Polizist','Justus Jonas']}),[]);reset();
});
test('Favoriten verwenden eine passende Spalte und quadratische Exportbilder',async()=>{const css=await read('style.css'),src=await read('app-controller.js');assert.ok(css.includes('grid-template-columns:52px minmax(0,1fr) auto'));assert.ok(src.includes('const w=292,size=244'));assert.ok(src.includes('paintCover(covers[i],e,x+24,top,size)'));assert.ok(src.includes('Mehrfach gehörte Folgen'));assert.ok(src.includes('Hauptreihe + Adventskalender'));});


test('Mehrzeilige Exporttitel bleiben innerhalb ihrer Kartenbreite',async()=>{
 const src=await read('app-controller.js'),part=src.slice(src.indexOf('function drawWrappedText('),src.indexOf('async function profileExportCover('));const wrap=new Function(part+';return drawWrappedText;')();const drawn=[],ctx={measureText(v){return {width:String(v).length*12}},fillText(v,x,y){drawn.push({v,x,y});}};wrap(ctx,'Überdurchschnittlichlangeszusammengesetzteswort und mehr Text',0,0,180,25,2);assert.equal(drawn.length,2);assert.ok(drawn.every(x=>ctx.measureText(x.v).width<=180));assert.ok(drawn[1].v.endsWith('…'));assert.ok(src.includes('blocks.favorites=y;y+=382'));
});


test('Stammfiguren bleiben selbst bei hervorgehobener Besetzung und Feedback außerhalb der Figurenpräferenz',()=>{
 reset();const excluded=['Onkel Titus','Tante Mathilda','Morton','Inspektor Cotta','Kommissar Reynolds','Blacky','Mrs. Andrews','Mrs. Shaw'];const e={nr:999,characters:excluded,featuredCharacters:excluded,beschreibung:excluded.join(' ')};assert.deepEqual(recurringCharacterFeatures(e),[]);appState.user.settings.featureFeedback={'character:onkel titus':5};assert.ok(!buildTasteProfile().featureMap.has('character:onkel titus'));assert.ok(recurringCharacterFeatures({nr:125,characters:['Hugenay']}).some(x=>x.label==='Victor Hugenay'));reset();
});
test('HD-Coverauswahl vergleicht gemessene Bildgröße und bevorzugt geeignete quadratische Quellen',async()=>{
 const src=await read('app-controller.js'),part=src.slice(src.indexOf('function profileCoverUrls('),src.indexOf('async function profileExportCover('));const small={naturalWidth:200,naturalHeight:200},large={naturalWidth:600,naturalHeight:600},rect={naturalWidth:900,naturalHeight:600};const f=new Function('coverCandidates',part+';return {profileCoverUrls,bestProfileCover};')(()=>['https://is1-ssl.mzstatic.com/image/thumb/Music/test.jpg/100x100bb.jpg','https://example.com/image.jpg']);assert.equal(f.bestProfileCover([small,rect,large]),large);assert.equal(f.bestProfileCover([null,small]),small);assert.equal(f.bestProfileCover([null]),null);assert.ok(f.profileCoverUrls({}).includes('https://is1-ssl.mzstatic.com/image/thumb/Music/test.jpg/1200x1200bb.jpg'));assert.ok(f.profileCoverUrls({}).includes('https://example.com/image.jpg'));assert.ok(src.includes('ctx.scale(scale,scale)'));assert.ok(src.includes('imageSmoothingQuality=\'high\''));
});
test('Profil und Export zeigen dieselbe einzelne Figur und getrennte Adventssammlung',async()=>{const src=await read('app-controller.js');assert.ok(src.includes("['Bevorzugte Figur',ins.characters[0]?.label]"));assert.ok(src.includes("['BEVORZUGTE FIGUR',data.insights.characters[0]?.label]"));assert.ok(src.includes("['Adventskalender',e=>episodeCategory(e)==='advent'"));assert.ok(src.includes("episodeCategory(e)!=='advent'&&availableEpisode(e)"));});

// Include the release reliability suite in the existing CI entrypoint.
import './quality.test.mjs';

test('Dynamische Themensammlungen verwenden freigegebene Hauptthemen',()=>{
  reset();
  for(const [id,tag] of [['tag-psychothriller','Psycho-Thriller'],['tag-kunst','Kunst'],['tag-raetsel','Rätsel']]){
    const playlist=getPlaylist('curated:'+id);
    assert.ok(playlist.episodes.length>0,id);
    assert.ok(playlist.episodes.every(e=>recommendableEpisode(e)&&matchesEpisodeTags(e,[tag])),id);
    assert.equal(playlist.episodes.length,episodes.filter(e=>recommendableEpisode(e)&&matchesEpisodeTags(e,[tag])).length,id);
  }
  reset();
});
test('Wiederentdecken beachtet letzten Hörtermin, Hörstatus und Bewertung',()=>{
  reset();
  const [a,b,c,d,e]=episodes.filter(recommendableEpisode).slice(0,5),now=Date.now();
  const days=n=>new Date(now-n*86400000).toISOString();
  appState.user.episodes[a.nr]={heard:true,heardAt:days(170),rating:'plus'};
  appState.user.episodes[b.nr]={heard:true,heardAt:days(120),rating:'neutral'};
  appState.user.episodes[c.nr]={heard:true,heardAt:days(200),rating:'super'};
  appState.user.episodes[d.nr]={heard:true,heardAt:days(20),rating:'super'};
  appState.user.episodes[e.nr]={heard:false,heardAt:days(300)};
  appState.user.history=[{id:'recent',nr:c.nr,at:days(2)}];
  assert.deepEqual(getPlaylist('curated:personal-relisten').episodes.map(x=>x.nr),[a.nr,b.nr]);
  assert.deepEqual(getPlaylist('curated:personal-favorites').episodes.map(x=>x.nr),[a.nr]);
  reset();
});

test('Multi-author filters list individual complete credits without splitting a joint surname',()=>{
 const multi=byNr.get(175);
 assert.deepEqual(authorNames(multi),['Christoph Dittert','Kari Erlhoff','Hendrik Buchna']);
 assert.equal(matchesAuthor(multi,'Kari Erlhoff'),true);
 assert.equal(matchesAuthor(multi,'Hendrik Buchna'),true);
 assert.equal(matchesAuthor(multi,'Ben Nevis'),false);
 assert.equal(matchesAuthor(multi,multi.author),true);
 assert.deepEqual(authorNames(byNr.get(47)),['Megan & H. William Stine']);
 assert.deepEqual(authorNames({}),[]);
});

test('release visibility follows Berlin midnight and never exposes metadata or skips a coverless next episode',()=>{
 const before=new Date('2026-12-17T22:59:59Z'),after=new Date('2026-12-17T23:00:00Z');
 const pre=releaseProjection(episodes,before),post=releaseProjection(episodes,after);
 assert.deepEqual(pre.upcoming.map(e=>e.nr),[242]);
 assert.ok(pre.released.every(e=>e.nr<242||e.nr>=10000));
 assert.ok(!pre.upcoming[0].beschreibung&&!pre.upcoming[0].author&&!pre.upcoming[0].spotifyUrl&&!pre.upcoming[0].tags);
 assert.ok(post.released.some(e=>e.nr===242));assert.equal(post.upcoming.length,0);
 const synthetic=[...episodes,normalizeEpisode({nr:519999,titel:'Testspecial',collection:'special',archiveGroup:'specials',availability:'announced',releaseDate:'2027-01-03',coverUrl:'https://cdn-p.smehost.net/test.jpg'})];
 assert.deepEqual(releaseProjection(synthetic,before).upcoming.map(e=>e.nr),[242,519999]);
 assert.ok(releaseProjection(synthetic,new Date('2027-01-02T23:00:00Z')).released.some(e=>e.nr===519999));
});
test('automatic source discovery, identity, retry and no copied descriptions in the publication feed',()=>{
 const now=new Date('2026-12-14T12:00:00Z');
 const rows=episodes.filter(e=>e.collection==='main'&&e.nr<=241).map(e=>({nummer:e.nr,titel:e.titel,ids:{dreimetadaten:e.metadataId||e.nr},links:{json:'https://dreimetadaten.de/data/Serie/'+e.nr+'/metadata.json'}}));
 rows.push({nummer:242,titel:'und das weiße Auge',ids:{dreimetadaten:433},veröffentlichungsdatum:'2026-12-18',gesamtbeschreibung:'Synthetische Testbeschreibung mit Musik.',gesamtdauer:3600000,sprechrollen:[{rolle:'Testfigur',sprecher:'Testsprecher'}],links:{json:'http://dreimetadaten.de/data/Serie/242/metadata.json',appleMusic:'https://music.apple.com/de/album/123'}});
 rows.push({nummer:249,titel:'Testfall 249',ids:{dreimetadaten:9999},veröffentlichungsdatum:'2027-11-01',links:{json:'https://dreimetadaten.de/data/Serie/249/metadata.json',cover_dreifragezeichen:'https://cdn-p.smehost.net/test.jpg'}});
 const source={serie:rows};
 const direct=mergeReleaseSource(episodes,'main',source,{includeDescriptions:true,now});
 assert.equal(direct.length,episodes.length+1);assert.equal(direct.find(e=>e.nr===242).beschreibung,'Synthetische Testbeschreibung mit Musik.');
 assert.equal(direct.find(e=>e.nr===242).speakers[0].name,'Testsprecher');
 assert.equal(direct.find(e=>e.nr===1),episodes[0]);
 assert.deepEqual(makeReleaseFeed(mergeReleaseSource(direct,'main',source,{includeDescriptions:true,now})),makeReleaseFeed(direct));
 const feed=makeReleaseFeed(direct);assert.ok(!JSON.stringify(feed).includes('Synthetische Testbeschreibung'));
 assert.ok(mergeReleaseFeed(episodes,feed,{now}).some(e=>e.nr===249));
 assert.throws(()=>mergeReleaseSource(direct,'main',{serie:[]},{now}));
 assert.throws(()=>mergeReleaseSource(direct,'main',{serie:rows.slice(1)},{now}));
 const changed=structuredClone(feed);changed.episodes.find(e=>e.nr===242).titel='Andere Identität';
 assert.throws(()=>mergeReleaseFeed(direct,changed,{now}));
 const special={spezial:[{titel:'Synthetisches Sonderhörspiel',ids:{dreimetadaten:19999},veröffentlichungsdatum:'2027-01-03',links:{json:'https://dreimetadaten.de/data/Spezial/Test/metadata.json',cover_dreifragezeichen:'https://cdn-p.smehost.net/test.jpg'}}]};
 const all=mergeReleaseSource(direct,'spezial',special,{now});
 assert.ok(all.some(e=>e.nr===519999&&e.collection==='special'));
 assert.deepEqual(makeReleaseFeed(mergeReleaseSource(all,'spezial',special,{now})),makeReleaseFeed(all));
 const later=structuredClone(source);delete later.serie.at(-2).gesamtbeschreibung;later.serie.at(-2).links.spotify='https://open.spotify.com/album/abc';
 const enriched=mergeReleaseSource(direct,'main',later,{includeDescriptions:true,now:new Date('2026-12-18T00:00:00Z')});
 assert.equal(enriched.find(e=>e.nr===242).beschreibung,'Synthetische Testbeschreibung mit Musik.');
 assert.equal(enriched.find(e=>e.nr===242).availability,'streaming');
 assert.equal(enriched.find(e=>e.nr===242).spotifyUrl,'https://open.spotify.com/album/abc');
});
