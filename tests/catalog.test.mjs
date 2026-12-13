import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {appState,defaultUser,normalizeUser,setStoredFilters,episodeGroup,matchesArchiveGroup,matchesEpisodeCollection,matchesEpisodeTags,recommendableEpisode,completionEligibleEpisode,RATING_ORDER,DB_NAME,DB_VERSION} from '../core.js';
import {coverCandidates,normalizeEpisode,catalogValidation,timeMatches,moodMatches,searchScore} from '../catalog.js';
import {recommendationCandidates,buildTasteProfile,recommendationScore} from '../recommendations.js';
import {generateSmartPlaylist} from '../playlists.js';

const read = name=>readFile(new URL('../'+name,import.meta.url),'utf8');
const rows=JSON.parse(await read('episodes.json'));
const context={window:{}};
vm.runInNewContext(await read('episodes-seed.js'),context);
const episodes=rows.map(normalizeEpisode);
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
  const counts={main:0,specials:0,archive:0};
  for(const e of episodes){assert.ok(Object.hasOwn(counts,episodeGroup(e)));counts[episodeGroup(e)]++;}
  assert.equal(counts.main+counts.specials+counts.archive,episodes.length);
  assert.equal(episodes.filter(e=>matchesArchiveGroup(e,'central')).length,counts.main+counts.specials);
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
  const actual=new Function('appState','buildTasteProfile','searchScore','relationSearchScore','statusOf','recommendationScore','RATING_ORDER','matchesEpisodeCollection','matchesEpisodeTags',body+'\nreturn filteredEpisodes;')(appState,buildTasteProfile,searchScore,()=>0,()=>({}),recommendationScore,RATING_ORDER,matchesEpisodeCollection,matchesEpisodeTags);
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
