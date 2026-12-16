import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultUser, normalizeUser, mergeLocalChanges, completionPercent, annualListeningStats, displayEpisodeDescription, releaseHighlights, recoveryExportSnapshot, removeListenFromUser, listenTotals, restoreRemovedListenToUser } from '../core.js';
import {parseBackupText} from '../backup.js';
import {normalizeEpisode,searchScore} from '../catalog.js';
test('no history truncation',()=>{const history=Array.from({length:3005},(_,i)=>({id:'i'+i,nr:1,at:new Date(1e12+i*86400000).toISOString()}));const u=normalizeUser({history});assert.equal(u.history.length,3005);assert.deepEqual(normalizeUser(u).history,u.history);});
test('independent edits survive concurrent snapshots',()=>{const base=defaultUser(),a=structuredClone(base),b=structuredClone(base);a.episodes[1]={heard:true,rating:'plus'};b.episodes[2]={heard:true,rating:'super'};const r=mergeLocalChanges(base,a,b);assert.equal(r.episodes[1].rating,'plus');assert.equal(r.episodes[2].rating,'super');});
test('explicit deletion and independent change',()=>{const base=defaultUser();base.episodes[1]={heard:true};const a=structuredClone(base),b=structuredClone(base);delete a.episodes[1];b.episodes[2]={heard:true};const r=mergeLocalChanges(base,a,b);assert.equal(r.episodes[1],undefined);assert.equal(r.episodes[2].heard,true);});
test('progress never completes before the final item',()=>{assert.equal(completionPercent(0,248),0);assert.ok(completionPercent(1,248)>0);assert.ok(completionPercent(247,248)<100);assert.equal(completionPercent(248,248),100);});
test('reject unrelated JSON',()=>{assert.throws(()=>parseBackupText('{}'));assert.throws(()=>parseBackupText('{"name":"test"}'));assert.ok(parseBackupText(JSON.stringify({app:'die-fallkartei',data:defaultUser()})).user);});
test('exact episode numbers and non-text queries',()=>{const e=normalizeEpisode({nr:1,titel:'Super-Papagei'});assert.equal(searchScore(e,'001'),1000);assert.equal(searchScore(e,'002'),0);assert.equal(searchScore(e,'😀'),0);});

test('concurrent note and rating on a new episode preserve both',()=>{const base=defaultUser(),a=structuredClone(base),b=structuredClone(base);a.episodes[1]={heard:false,rating:null,heardAt:null,listenCount:0,note:'Notiz',updatedAt:'2026-01-01'};b.episodes[1]={heard:true,rating:'plus',heardAt:'2026-01-01',listenCount:1,note:'',updatedAt:'2026-01-01'};const r=mergeLocalChanges(base,a,b);assert.equal(r.episodes[1].rating,'plus');assert.equal(r.episodes[1].note,'Notiz');});

import {readFile} from 'node:fs/promises';
test('current immutable build equals root source',async()=>{const paths=["style.css","install-guide.css","install-guide.js","app.js","episodes-seed.js","core.js","catalog.js","recommendations.js","playlists.js","backup.js","app-controller.js"];for(const p of paths){const root=await readFile(new URL('../'+p,import.meta.url),'utf8'),built=await readFile(new URL('../build/1.8.1/'+p,import.meta.url),'utf8');assert.equal(built,'/* fallkartei-build:1.8.1 */\n'+root,p);}});

test('malformed episode payload cannot replace personal data',()=>{for(const text of ['{"app":"die-fallkartei","data":{"episodes":{"nope":{"heard":true}}}}','{"app":"die-fallkartei","data":{"episodes":{"1":null}}}','{"app":"other","data":{"episodes":{}}}'])assert.throws(()=>parseBackupText(text));});

test('five independent playlist additions survive',()=>{const base=defaultUser();base.playlists=[{id:'p',episodeNrs:[1,4,50]}];let latest=structuredClone(base);for(const n of [2,3,6,7,8]){const local=structuredClone(base);local.playlists[0].episodeNrs.push(n);latest=mergeLocalChanges(base,local,latest);}assert.deepEqual(latest.playlists[0].episodeNrs,[1,4,50,2,3,6,7,8]);});
test('two favorite slots merge independently',()=>{const base=defaultUser();base.settings.profileFavoriteNrs=[1,5,9];const a=structuredClone(base),b=structuredClone(base);a.settings.profileFavoriteNrs[0]=2;b.settings.profileFavoriteNrs[1]=3;assert.deepEqual(mergeLocalChanges(base,a,b).settings.profileFavoriteNrs,[2,3,9]);});
test('concurrent initial listening events coalesce, deliberate repeats do not',()=>{const base=defaultUser(),a=structuredClone(base),b=structuredClone(base);a.history=[{id:'initial-a',nr:2,at:'2026-01-01'}];b.history=[{id:'initial-b',nr:2,at:'2026-01-02'},{id:'listen-explicit',nr:2,at:'2026-01-02'}];assert.equal(mergeLocalChanges(base,a,b).history.length,2);});
test('reject contradictory or mistyped backup data',()=>{for(const data of [{episodes:{1:{heard:'false'}}},{episodes:{1:{heard:false,listenCount:10}},history:[{nr:1,at:'2026-01-01'}]},{episodes:{1:{heard:true,note:42}}},{episodes:{1:{heard:true,rating:'ABC'}}},{version:'9.0.0',episodes:{}}])assert.throws(()=>parseBackupText(JSON.stringify({app:'die-fallkartei',data})));});

import {createHash} from 'node:crypto';
test('all required files exactly match the service worker SHA-256 manifest',async()=>{const sw=await readFile(new URL('../sw.js',import.meta.url),'utf8');const hashes=JSON.parse(sw.match(/^const HASHES=(.*);$/m)[1]);assert.equal(Object.keys(hashes).length,12);for(const [p,hash] of Object.entries(hashes)){const bytes=await readFile(new URL('../'+p.slice(2),import.meta.url));assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,p);}});

test('concurrent different note texts both remain accessible',()=>{const base=defaultUser();base.episodes[1]={note:'old'};const a=structuredClone(base),b=structuredClone(base);a.episodes[1].note='first';b.episodes[1].note='second';const result=mergeLocalChanges(base,a,b);assert.deepEqual(new Set(result.settings.noteConflicts[1]),new Set(['first','second']));assert.deepEqual(new Set(normalizeUser(result).settings.noteConflicts[1]),new Set(['first','second']));});

test('reject duplicate playlist ids, invalid status dates and future minor versions',()=>{for(const data of [{episodes:{},playlists:[{id:'x',episodeNrs:[1]},{id:'x',episodeNrs:[2]}]},{episodes:{1:{heard:true,heardAt:'gestern'}}},{version:'1.99.0',episodes:{}},{episodes:{1:{}}}])assert.throws(()=>parseBackupText(JSON.stringify({app:'die-fallkartei',data})));});
test('previous duplicate playlist ids are repaired without deleting either list',()=>{const u=normalizeUser({playlists:[{id:'x',episodeNrs:[1]},{id:'x',episodeNrs:[2]}]});assert.equal(new Set(u.playlists.map(p=>p.id)).size,2);assert.deepEqual(u.playlists.map(p=>p.episodeNrs),[[1],[2]]);});
test('independent adjacent swaps survive',()=>{const base=defaultUser();base.playlists=[{id:'p',episodeNrs:[1,4,50,6]}];const a=structuredClone(base),b=structuredClone(base);a.playlists[0].episodeNrs=[4,1,50,6];b.playlists[0].episodeNrs=[1,4,6,50];assert.deepEqual(mergeLocalChanges(base,a,b).playlists[0].episodeNrs,[4,1,6,50]);assert.deepEqual(mergeLocalChanges(base,b,a).playlists[0].episodeNrs,[4,1,6,50]);});
test('stale playlist edit cannot resurrect a deleted list',()=>{const base=defaultUser();base.playlists=[{id:'p',episodeNrs:[1]}];const a=structuredClone(base),b=structuredClone(base);a.playlists[0].episodeNrs.push(2);b.playlists=[];assert.throws(()=>mergeLocalChanges(base,a,b));assert.deepEqual(mergeLocalChanges(base,b,a).playlists,[]);});
test('concurrent edits of same favorite slot are not silently accepted',()=>{const base=defaultUser();base.settings.profileFavoriteNrs=[1,5,9];const a=structuredClone(base),b=structuredClone(base);a.settings.profileFavoriteNrs[1]=3;b.settings.profileFavoriteNrs[1]=4;assert.throws(()=>mergeLocalChanges(base,a,b));});

test('near full-title typo ranks before broad fuzzy matches',()=>{const title=normalizeEpisode({nr:10013,titel:'O Geisterbaum'}),other=normalizeEpisode({nr:1,titel:'Ein anderer Fall',beschreibung:'O Geisterbaun'});assert.ok(searchScore(title,'O Geisterbaun')>searchScore(other,'O Geisterbaun'));});

import {recoveryConflicts} from '../core.js';
test('stale failed rating conflicts with newer committed rating',()=>{const base=defaultUser();base.episodes[77]={rating:'plus',heard:true};const draft=structuredClone(base),current=structuredClone(base);draft.episodes[77].rating='super';current.episodes[77].rating='minus';assert.deepEqual(recoveryConflicts(base,draft,current),[{path:'episodes.77.rating',current:'minus',draft:'super'}]);});
test('recovery allows independent changes, blocks deletion against changed object',()=>{const base=defaultUser();base.episodes[77]={rating:'plus',note:'A'};const draft=structuredClone(base),current=structuredClone(base);draft.episodes[77].rating='super';current.episodes[77].note='B';assert.deepEqual(recoveryConflicts(base,draft,current),[]);delete draft.episodes[77];assert.equal(recoveryConflicts(base,draft,current)[0].path,'episodes.77');});
test('undated imported hearing is rejected rather than fabricated',()=>{assert.throws(()=>parseBackupText(JSON.stringify({app:'die-fallkartei',data:{episodes:{},history:[{nr:1}]}})),/Zeitpunkt/);});

import {planRecovery,residualRecovery} from '../core.js';
test('mixed recovery applies independent notes and retains only conflicts',()=>{const base=defaultUser();base.episodes[1]={note:'old'};base.episodes[2]={note:'old two'};const draft=structuredClone(base),current=structuredClone(base);draft.episodes[1].note='draft one';draft.episodes[2].note='draft two';current.episodes[1].note='newer';const p=planRecovery(base,draft,current);assert.equal(p.next.episodes[1].note,'newer');assert.equal(p.next.episodes[2].note,'draft two');assert.deepEqual(p.held.map(x=>x.path),['episodes.1.note']);const rest=residualRecovery(p.next,p.held);assert.equal(rest.base.episodes[2].note,'draft two');assert.equal(rest.local.episodes[2].note,'draft two');const later=structuredClone(p.next);later.episodes[2].note='later';const again=planRecovery(rest.base,rest.local,later);assert.equal(again.next.episodes[2].note,'later');assert.deepEqual(again.held.map(x=>x.path),['episodes.1.note']);});
test('hearing and history remain grouped when a related field conflicts',()=>{const base=defaultUser();base.episodes[1]={heard:true,rating:'plus',listenCount:1,note:'old'};const draft=structuredClone(base),current=structuredClone(base);draft.episodes[1].rating='super';draft.episodes[1].listenCount=2;draft.episodes[1].note='independent';current.episodes[1].rating='minus';const p=planRecovery(base,draft,current);assert.equal(p.next.episodes[1].rating,'minus');assert.equal(p.next.episodes[1].listenCount,1);assert.equal(p.next.episodes[1].note,'independent');assert.deepEqual(p.held.map(x=>x.path),['episodes.1.rating','episodes.1.listenCount']);});
test('independent later draft remains distinct from already applied fields',()=>{const base=defaultUser(),draft=structuredClone(base),current=structuredClone(base);draft.settings.profileName='draft';current.settings.profileName='newer';draft.settings.preferredService='spotify';const p=planRecovery(base,draft,current);assert.equal(p.next.settings.preferredService,'spotify');assert.equal(p.next.settings.profileName,'newer');assert.equal(p.held.length,1);});

test('personalized ranking has no permanent methodology paragraph',async()=>{const source=await readFile(new URL('../app-controller.js',import.meta.url),'utf8');const ranking=source.slice(source.indexOf('function renderRanking()'),source.indexOf('function playlistCard('));assert.ok(ranking.includes("appState.ranking==='match'&&profile.ratingCount<5"));assert.ok(!ranking.includes('Der Passungsindex ist eine Schätzung'));});

test('preferred streaming visibility is opt-in and normalized',()=>{assert.equal(defaultUser().settings.preferredServiceOnly,false);assert.equal(normalizeUser({settings:{preferredServiceOnly:true}}).settings.preferredServiceOnly,true);assert.equal(normalizeUser({settings:{preferredServiceOnly:'false'}}).settings.preferredServiceOnly,false);});

test('motion preference is opt-in and normalized',()=>{assert.equal(defaultUser().settings.reducedMotion,false);assert.equal(normalizeUser({settings:{reducedMotion:true}}).settings.reducedMotion,true);assert.equal(normalizeUser({settings:{reducedMotion:'true'}}).settings.reducedMotion,false);});

test('appearance preferences preserve existing dark mode and validate choices',()=>{assert.equal(defaultUser().settings.appearance,'dark');for(const mode of ['light','dark','system'])assert.equal(normalizeUser({settings:{appearance:mode}}).settings.appearance,mode);assert.equal(normalizeUser({settings:{appearance:'invalid'}}).settings.appearance,'dark');});

test('annual statistics use only recorded dates and known catalog durations',()=>{
  const date=(year,month,day)=>new Date(year,month,day,12).toISOString();
  const user=defaultUser();
  user.episodes[1]={heard:true,listenCount:100,rating:'super'};
  user.history=[{id:'a',nr:1,at:date(2026,0,2)},{id:'a',nr:1,at:date(2026,0,2)},{id:'b',nr:1,at:date(2026,2,1)},{id:'c',nr:2,at:date(2026,2,1)},{id:'d',nr:3,at:date(2026,2,2)},{id:'old',nr:1,at:date(2025,11,31)},{id:'invalid',nr:1,at:'unknown'}];
  const stats=annualListeningStats(user,[{nr:1,titel:'A',durationMin:60},{nr:2,titel:'B',durationMin:null}],2026);
  assert.equal(stats.listens,4);assert.equal(stats.distinct,3);assert.equal(stats.activeDays,3);assert.equal(stats.minutes,120);assert.equal(stats.unknownDuration,2);assert.equal(stats.unknownEpisode,1);assert.equal(stats.months[0],1);assert.equal(stats.months[2],3);assert.equal(stats.top[0].count,2);assert.equal(annualListeningStats(user,[],2024).listens,0);
});

test('release highlights never skip the next coverless announcement',()=>{
 const catalog=[{nr:1,collection:'main',releaseDate:'2026-01-01',cover:true},{nr:2,collection:'main',releaseDate:'2027-01-01',cover:false},{nr:3,collection:'main',releaseDate:'2027-02-01',cover:true},{nr:4,collection:'main',releaseDate:null,cover:true}];
 const date=new Date('2026-12-01T12:00:00Z');
 assert.equal(releaseHighlights(catalog,e=>e.cover,date).latest.nr,1);
 assert.equal(releaseHighlights(catalog,e=>e.cover,date).upcoming,null);
 catalog[1].cover=true;assert.equal(releaseHighlights(catalog,e=>e.cover,date).upcoming.nr,2);
});
test('description placeholders and unverified announcements are hidden',()=>{
 for(const value of ['Noch keine abschließend bestätigte Hörspielbeschreibung verfügbar.','Stichwortsuche über den Titel möglich.','Metadaten werden beim ersten Online-Start ergänzt.'])assert.equal(displayEpisodeDescription({beschreibung:value}),'');
 assert.equal(displayEpisodeDescription({availability:'announced',beschreibung:'Nicht belegte Vorschau'}),'');
 assert.equal(displayEpisodeDescription({availability:'announced',beschreibung:'Belegter Text',descriptionSource:'https://example.com/'}),'Belegter Text');
 assert.equal(displayEpisodeDescription({beschreibung:'Vorhandener Alttext'}),'Vorhandener Alttext');
});

test('1.7.5 local profile retains notes, ratings, repeats, playlists and preferences in 1.8.0',()=>{
 const old=defaultUser(),at='2026-10-12T10:00:00.000Z',at2='2026-11-12T10:00:00.000Z';
 old.version='1.7.5';old.episodes[1]={heard:true,rating:'super',heardAt:at2,listenCount:2,note:'Meine Notiz',updatedAt:at2};
 old.history=[{id:'one',nr:1,at},{id:'two',nr:1,at:at2}];old.pinned=[1];old.playlists=[{id:'p',name:'Abend',description:'Ruhige Fälle',episodeNrs:[1,2],createdAt:at,updatedAt:at,generated:false}];
 old.settings.profileName='Testprofil';old.settings.profileFavoriteNrs=[1,0,0];old.settings.queue=[2];old.settings.preferredService='deezer';
 delete old.settings.appearance;delete old.settings.preferredServiceOnly;delete old.settings.reducedMotion;
 const migrated=normalizeUser(old);
 assert.equal(migrated.version,'1.8.0');assert.deepEqual(migrated.episodes[1],old.episodes[1]);assert.deepEqual(migrated.history.map(x=>x.id),['two','one']);assert.deepEqual(migrated.pinned,[1]);assert.deepEqual(migrated.playlists[0],old.playlists[0]);assert.deepEqual(migrated.settings.queue,[2]);assert.equal(migrated.settings.profileName,'Testprofil');assert.equal(migrated.settings.preferredService,'deezer');assert.equal(migrated.settings.appearance,'dark');assert.equal(migrated.settings.reducedMotion,false);
});

const fk68Date='2026-10-12T10:00:00.000Z',fk68Date2='2026-11-12T10:00:00.000Z';
function fk68Fixture(total=10,dates=[fk68Date]){
  const user=defaultUser();
  user.episodes[1]={heard:true,rating:'super',heardAt:dates.at(-1)||null,listenCount:total,note:'Behalten',updatedAt:fk68Date};
  user.history=dates.map((at,i)=>({id:'fk68-'+i,nr:1,at}));
  user.pinned=[1];user.playlists=[{id:'p',name:'Abend',description:'',episodeNrs:[1],createdAt:fk68Date,updatedAt:fk68Date,generated:false}];
  return normalizeUser(user);
}
test('FK-68 deletes one dated event while retaining nine undated listens, rating, note and backup',()=>{
  let user=fk68Fixture();
  assert.deepEqual(listenTotals(user,1),{total:10,dated:1,undated:9});
  assert.equal(removeListenFromUser(user,'fk68-0',{expectedLast:false}).remaining,9);
  user=normalizeUser(user);
  assert.deepEqual(listenTotals(user,1),{total:9,dated:0,undated:9});
  assert.equal(user.episodes[1].heard,true);assert.equal(user.episodes[1].rating,'super');assert.equal(user.episodes[1].heardAt,null);assert.equal(user.episodes[1].note,'Behalten');
  assert.deepEqual(user.pinned,[1]);assert.deepEqual(user.playlists[0].episodeNrs,[1]);assert.equal(user.history.length,0);
  const imported=parseBackupText(JSON.stringify({app:'die-fallkartei',version:'1.8.0',data:user}));
  assert.deepEqual(imported.user.episodes[1],user.episodes[1]);assert.equal(imported.user.history.length,0);
  assert.equal(removeListenFromUser(user,'fk68-0'),null);assert.equal(user.episodes[1].listenCount,9);
});
test('FK-68 removes newest date without losing undated listens or other dates',()=>{
  const user=fk68Fixture(10,[fk68Date,fk68Date2]);removeListenFromUser(user,'fk68-1');
  assert.deepEqual(listenTotals(user,1),{total:9,dated:1,undated:8});assert.equal(user.episodes[1].heardAt,fk68Date);assert.equal(user.episodes[1].rating,'super');
  removeListenFromUser(user,'fk68-0');assert.deepEqual(listenTotals(user,1),{total:8,dated:0,undated:8});
});
test('FK-68 actual last listen clears status and rating only, stale confirmation cannot do so',()=>{
  const user=fk68Fixture(1);
  assert.throws(()=>removeListenFromUser(user,'fk68-0',{expectedLast:false}),/Hörstand hat sich geändert/);
  assert.equal(user.history.length,1);assert.equal(user.episodes[1].rating,'super');
  removeListenFromUser(user,'fk68-0',{expectedLast:true});
  assert.equal(user.episodes[1].listenCount,0);assert.equal(user.episodes[1].heard,false);assert.equal(user.episodes[1].rating,null);assert.equal(user.episodes[1].heardAt,null);assert.equal(user.episodes[1].note,'Behalten');assert.deepEqual(user.pinned,[1]);assert.deepEqual(user.playlists[0].episodeNrs,[1]);
});

test('FK-70 emergency export uses receipt and does not replay already applied fields',()=>{
 const current=defaultUser(),base=defaultUser(),local=defaultUser();
 current.episodes[1]={note:'new 1'};current.episodes[2]={note:''};
 base.episodes[1]={note:'old 1'};base.episodes[2]={note:'old 2'};
 local.episodes[1]={note:'draft 1'};local.episodes[2]={note:'draft 2'};
 const draft={epoch:1,base,local},receipt={epoch:1,held:[{keys:['episodes','1','note'],path:'episodes.1.note',base:'old 1',draft:'draft 1'}]};
 const result=recoveryExportSnapshot(current,draft,receipt);
 assert.equal(result.kind,'residual');assert.equal(result.data.episodes[1].note,'draft 1');assert.equal(result.data.episodes[2].note,'');assert.equal(current.episodes[1].note,'new 1');
 assert.equal(recoveryExportSnapshot(current,draft,{epoch:1,held:[]}).kind,'saved');
 assert.equal(recoveryExportSnapshot(current,draft,null).kind,'raw');
});

test('FK-70 import preview warns about raw and residual recovery files',()=>{
 const data=defaultUser();
 for(const kind of ['raw','residual','memory']){
   const parsed=parseBackupText(JSON.stringify({app:'die-fallkartei',version:'1.8.0',recovery:{kind},data}));
   assert.ok(parsed.warnings.length>0,kind);
 }
 assert.equal(parseBackupText(JSON.stringify({app:'die-fallkartei',version:'1.8.0',recovery:{kind:'saved'},data})).warnings.length,0);
});

const portableContract=JSON.parse(await readFile(new URL('./reference-contract-v1.json',import.meta.url),'utf8'));
for(const scenario of portableContract.cases.filter(x=>x.id.startsWith('FK-71'))){
 test(scenario.id+' portable undo and backup contract',()=>{
  const at='2026-10-12T10:00:00.000Z',later='2026-10-13T10:00:00.000Z';
  let user=normalizeUser({episodes:{1:{heard:true,heardAt:at,rating:scenario.initial.rating,listenCount:scenario.initial.total,note:'Behalten',updatedAt:at}},history:[{id:'old',nr:1,at}]});
  const before=structuredClone(user),result=removeListenFromUser(user,'old');
  const removal={...structuredClone(result),before};
  if(scenario.operations.includes('add new')){
   user.history.push({id:'new',nr:1,at:later});
   user.episodes[1].listenCount++;
   Object.assign(user.episodes[1],{heard:true,heardAt:later,updatedAt:later});
   if(scenario.operations.includes('set rating minus'))user.episodes[1].rating='minus';
   user.episodes[1].note='Neuer Tab';
  }
  assert.equal(restoreRemovedListenToUser(user,removal),true);
  assert.equal(restoreRemovedListenToUser(user,removal),false);
  user=parseBackupText(JSON.stringify({app:'die-fallkartei',version:'1.8.0',data:user})).user;
  const {total,dated,undated,rating,ids}=scenario.expected;
  assert.deepEqual(listenTotals(user,1),{total,dated,undated});
  assert.equal(user.episodes[1].rating,rating);
  assert.deepEqual(user.history.map(x=>x.id).sort(),ids.slice().sort());
  assert.equal(user.episodes[1].note,scenario.operations.includes('add new')?'Neuer Tab':'Behalten');
 });
}
test('FK-71 later explicit rating clear is not undone',()=>{
 const user=fk68Fixture(1),before=structuredClone(user),result=removeListenFromUser(user,'fk68-0'),removal={...structuredClone(result),before};
 user.episodes[1].updatedAt='2099-01-01T00:00:00.000Z';
 restoreRemovedListenToUser(user,removal);
 assert.equal(user.episodes[1].rating,null);
 assert.equal(user.episodes[1].listenCount,1);
});

import {addListenToUser,setHeardInUser,setRatingInUser,hearingRevision} from '../core.js';
for(const order of ['restore-first','add-first'])test('FK-76 '+order+' preserves historical undated count',()=>{
  const user=fk68Fixture(),before=structuredClone(user),removal={...structuredClone(removeListenFromUser(user,'fk68-0')),before};
  if(order==='restore-first'){restoreRemovedListenToUser(user,removal);addListenToUser(user,1);}
  else{addListenToUser(user,1);restoreRemovedListenToUser(user,removal);}
  assert.deepEqual(listenTotals(user,1),{total:11,dated:2,undated:9});
  assert.equal(user.episodes[1].rating,'super');
  assert.equal(restoreRemovedListenToUser(user,removal),false);
  assert.deepEqual(listenTotals(parseBackupText(JSON.stringify({app:'die-fallkartei',version:'1.8.0',data:user})).user,1),{total:11,dated:2,undated:9});
});
test('hearing mutations keep undated count and reject stale destructive confirmation',()=>{
 const user=fk68Fixture(),revision=hearingRevision(1,user);
 addListenToUser(user,1);addListenToUser(user,1);
 assert.deepEqual(listenTotals(user,1),{total:12,dated:3,undated:9});
 assert.throws(()=>setHeardInUser(user,1,false,{expected:revision}),/Hörstand hat sich geändert/);
 setRatingInUser(user,1,'minus');assert.equal(user.episodes[1].rating,'minus');
 assert.throws(()=>setRatingInUser(user,1,null,{expectedRating:'super'}),/Bewertung wurde/);
 assert.equal(user.episodes[1].rating,'minus');assert.equal(user.episodes[1].listenCount,12);
});
test('FK-77 receipt export omits converged fields without changing receipt',()=>{
 const current=normalizeUser({episodes:{1:{note:'draft 1'},2:{note:'new 2'}}});
 const draft={epoch:1,base:structuredClone(current),local:structuredClone(current)};
 const receipt={epoch:1,held:[{keys:['episodes','1','note'],path:'episodes.1.note',base:'base 1',draft:'draft 1'},{keys:['episodes','2','note'],path:'episodes.2.note',base:'base 2',draft:'draft 2'}]};
 let out=recoveryExportSnapshot(current,draft,receipt);
 assert.equal(out.kind,'residual');assert.deepEqual(out.fields,['episodes.2.note']);assert.equal(out.data.episodes[1].note,'draft 1');
 current.episodes[2].note='draft 2';out=recoveryExportSnapshot(current,draft,receipt);
 assert.equal(out.kind,'saved');assert.deepEqual(out.data,current);assert.equal(receipt.held.length,2);
});

import {moveListMember,setListMembership} from '../core.js';
import {editPlaylistInUser,requirePlaylist} from '../playlists.js';

test('FK-79 interprets the rendered rating and preserves a concurrent committed rating',()=>{
  const {initial,expected}=portableContract.cases.find(x=>x.id==='FK-79-visible-active-rating');
  const user=fk68Fixture(initial.total);
  user.episodes[1].rating=expected.rating;
  assert.throws(()=>setRatingInUser(user,1,null,{expectedRating:initial.rating}),/Bewertung wurde/);
  assert.throws(()=>setRatingInUser(user,1,'plus',{expectedRating:initial.rating}),/Bewertung wurde/);
  assert.equal(setRatingInUser(user,1,'minus',{expectedRating:initial.rating}).rating,expected.rating);
  assert.equal(user.episodes[1].listenCount,expected.total);
});

test('FK-78 stale quick reset preserves both dated IDs, undated count, rating and note',()=>{
  const {initial,expected}=portableContract.cases.find(x=>x.id==='FK-78-quick-reset-stale');
  const user=fk68Fixture(initial.total);
  user.episodes[1].rating=initial.rating;
  user.episodes[1].note=initial.note;
  user.history[0].id='old';
  const shown=hearingRevision(1,user);
  addListenToUser(user,1);
  user.history[0].id='new';
  setRatingInUser(user,1,expected.rating);
  const before=structuredClone(user);
  assert.throws(()=>setHeardInUser(user,1,false,{expected:shown}),/Hörstand hat sich geändert/);
  assert.deepEqual(user,before);
  assert.deepEqual(listenTotals(user,1),{total:expected.total,dated:expected.dated,undated:expected.undated});
  assert.deepEqual(user.history.map(x=>x.id).sort(),expected.ids.slice().sort());
});

test('a later rating invalidates even a non-final listen deletion confirmation',()=>{
  const user=fk68Fixture(10);
  const expected=hearingRevision(1,user);
  setRatingInUser(user,1,'minus');
  assert.throws(()=>removeListenFromUser(user,'fk68-0',{expected}),/Hörstand hat sich geändert/);
  assert.deepEqual(listenTotals(user,1),{total:10,dated:1,undated:9});
});

test('displayed list membership and neighbor swaps preserve independent changes',()=>{
  const items=[1,2,3,4],displayed=items.slice();
  assert.equal(moveListMember(items,2,-1,displayed),true);
  assert.equal(moveListMember(items,2,-1,displayed),false);
  assert.equal(moveListMember(items,4,-1,displayed),true);
  assert.deepEqual(items,[2,1,4,3]);
  assert.throws(()=>moveListMember(items,3,-1,displayed),/Reihenfolge wurde geändert/);
  assert.equal(setListMembership(items,2,true),false);
  assert.equal(setListMembership(items,2,false),true);
  assert.deepEqual(items,[1,4,3]);
});

test('playlist fields reject conflicting edits without dropping independent changes',()=>{
  const user=fk68Fixture(10),playlist=requirePlaylist(user,'p'),shown={name:playlist.name,description:playlist.description};
  playlist.description='Neu';
  playlist.episodeNrs.push(2);
  assert.throws(()=>editPlaylistInUser(user,'p',{description:'Alt'},shown),/Playlist wurde/);
  editPlaylistInUser(user,'p',{name:'Anderer Name'},shown);
  assert.deepEqual([playlist.name,playlist.description,playlist.episodeNrs],['Anderer Name','Neu',[1,2]]);
});

import {mergeBackupData} from '../backup.js';
const parseTestBackup=data=>parseBackupText(JSON.stringify({app:'die-fallkartei',data}));
const backupCase=id=>portableContract.cases.find(item=>item.id===id);
const mergeTestBackups=(left,right)=>mergeBackupData(parseTestBackup(left).user,parseTestBackup(right));

test('FK-13 original audit exports preserve all dates and the shared undated remainder',()=>{
  const {initial:{left,right},expected}=backupCase('FK-13-backup-merge-historical');
  for(const [a,b] of [[left,right],[right,left]]){
    const merged=mergeTestBackups(a,b);
    const repeated=mergeTestBackups(merged,b);
    const reopened=parseTestBackup(repeated).user;
    for(const user of [merged,repeated,reopened]){
      assert.deepEqual(listenTotals(user,1),{total:expected.total,dated:expected.dated,undated:expected.undated});
      assert.equal(user.episodes[1].rating,expected.rating);
      assert.deepEqual(user.history.map(x=>x.id).sort(),expected.ids);
    }
    assert.deepEqual(mergeTestBackups(a,a).history,parseTestBackup(a).user.history);
    assert.deepEqual(listenTotals(mergeTestBackups(a,a),1),{total:11,dated:2,undated:9});
  }
});

test('FK-13 historical maxima, real dates, and newest explicit ratings survive every order',()=>{
  const listen=(id,date)=>({id,nr:1,at:date+'T12:00:00.000Z'});
  const historical={version:'1.7.5',episodeStates:{1:{gehoert:true,heardCount:9,bewertung:'++',updatedAt:'2026-10-01'}}};
  assert.deepEqual(listenTotals(mergeTestBackups(historical,historical),1),{total:9,dated:0,undated:9});
  const branchA={episodes:{1:{heard:true,listenCount:4,rating:'plus',updatedAt:'2026-10-02'}},history:[listen('a','2026-10-02'),listen('shared','2026-10-01')]};
  const branchB={episodes:{1:{heard:true,listenCount:6,rating:null,updatedAt:'2026-10-03'}},history:[listen('b','2026-10-03'),listen('shared','2026-10-01')]};
  for(const order of [[historical,branchA,branchB],[branchA,branchB,historical],[branchB,historical,branchA]]){
    const user=mergeTestBackups(mergeTestBackups(order[0],order[1]),order[2]);
    assert.deepEqual(listenTotals(user,1),{total:12,dated:3,undated:9});
    assert.equal(user.episodes[1].rating,null);
    assert.equal(user.episodes[1].heardAt,'2026-10-03T12:00:00.000Z');
  }
  const datedFromLegacy={episodes:{1:{heard:true,listenCount:10,heardAt:'2026-10-01'}}};
  assert.match(parseTestBackup(datedFromLegacy).warnings[0],/1 mit Termin und 9 ohne Zeitpunkt/);
  assert.deepEqual(listenTotals(mergeTestBackups(datedFromLegacy,datedFromLegacy),1),{total:10,dated:1,undated:9});
});

test('FK-13 contradictory hearing IDs abort and equivalent duplicate dates are idempotent',()=>{
  const item={id:'same',nr:1,at:'2026-10-12T10:00:00.000Z'};
  const data={episodes:{},history:[item]};
  const same={...data,history:[{nr:1,at:'2026-10-12T12:00:00+02:00',id:'same'}]};
  assert.equal(mergeTestBackups(data,same).history.length,1);
  assert.equal(parseTestBackup({...data,history:[...data.history,...same.history]}).user.history.length,1);
  for(const changed of [{...item,nr:2},{...item,at:'2026-10-13'}]){
    assert.throws(()=>mergeTestBackups(data,{...data,history:[changed]}),/Hörtermin-ID/);
    assert.throws(()=>parseTestBackup({...data,history:[item,changed]}),/Hörtermin-ID/);
  }
  assert.throws(()=>parseTestBackup({...data,history:[{...item,at:42}]}),/Zeitpunkt/);
  assert.throws(()=>parseTestBackup({...data,history:[{...item,at:'2026-02-31'}]}),/Zeitpunkt/);
});

test('FK-81 keep note conflicts through empty backup, new versions and repetition',()=>{
  const {initial:{left,empty,right},expected}=backupCase('FK-81-backup-merge-unresolved-notes');
  const untouched=mergeTestBackups(left,empty);
  assert.deepEqual(untouched.settings.noteConflicts[1],expected.afterEmpty);
  const merged=mergeTestBackups(untouched,right);
  assert.equal(merged.episodes[1].note,expected.active);
  assert.deepEqual(merged.settings.noteConflicts[1],expected.afterMerge);
  assert.deepEqual(parseTestBackup(mergeTestBackups(merged,right)).user.settings.noteConflicts[1],expected.afterMerge);
  const noConflictFields=mergeTestBackups(merged,{version:'1.7.5',episodes:{1:{note:'Historische Fassung'}}});
  assert.deepEqual(noConflictFields.settings.noteConflicts[1], [...expected.afterMerge,'Historische Fassung']);
  const withoutNote=mergeTestBackups(merged,{episodes:{1:{heard:true,updatedAt:'2026-10-15'}}});
  assert.equal(withoutNote.episodes[1].note,expected.active);
  assert.deepEqual(withoutNote.settings.noteConflicts[1],expected.afterMerge);
  const cleared=mergeTestBackups(merged,{episodes:{1:{note:'',updatedAt:'2026-10-15'}}});
  assert.equal(cleared.episodes[1].note,'');
  assert.deepEqual(cleared.settings.noteConflicts[1],['',...expected.afterMerge]);
  assert.throws(()=>parseTestBackup({episodes:{},settings:{noteConflicts:{1:['text',17]}}}),/kein unterstütztes/);
});

test('backup merge preserves missing old settings and assigns stable IDs to unlabelled legacy lists',()=>{
  const current={episodes:{},settings:{profileName:'Archivprofil',profileFavoriteNrs:[1,3],preferredService:'deezer',appearance:'light',reducedMotion:true,queue:[3],filters:{author:'André Marx'}},pinned:[3]};
  const old={version:'1.5.12',ratings:{},playlists:[{title:'Alte Liste',items:[2,1]}],favorites:[1]};
  const merged=mergeTestBackups(current,old),repeated=mergeTestBackups(merged,old);
  assert.equal(merged.settings.preferredService,'deezer');
  assert.equal(merged.settings.appearance,'light');
  assert.equal(merged.settings.reducedMotion,true);
  assert.equal(merged.settings.filters.author,'André Marx');
  assert.equal(merged.settings.profileName,'Archivprofil');
  assert.deepEqual(merged.settings.profileFavoriteNrs,[1,3]);
  assert.deepEqual(merged.settings.queue,[3]);
  assert.deepEqual(merged.pinned,[3,1]);
  assert.deepEqual(repeated.playlists.map(x=>[x.id,x.episodeNrs]),[[merged.playlists[0].id,[2,1]]]);
});

test('legacy counter without a heard flag survives import, normalization, export and reimport',()=>{
  const legacy={version:'1.5.13',ratings:{243:{count:9,note:'historisch'}},settings:{noteConflicts:{243:['historisch','Alternative']}}};
  const imported=parseTestBackup(legacy).user;
  assert.equal(imported.episodes[244].heard,true);
  assert.deepEqual(listenTotals(imported,244),{total:9,dated:0,undated:9});
  assert.deepEqual(imported.settings.noteConflicts[244],['historisch','Alternative']);
  assert.deepEqual(parseTestBackup(imported).user,imported);
});

test('native portable fields survive replacement, merge, repeat and local edits',()=>{
  const data=defaultUser();
  data.extraRoot={value:'keep'};
  data.episodes[1]={heard:true,listenCount:2,rating:'plus',heardAt:null,note:'Test',updatedAt:null,extraState:'keep'};
  data.playlists=[{id:'p',name:'Native',description:'',episodeNrs:[3,1,2],createdAt:'2026-01-01T00:00:00Z',updatedAt:'2026-01-01T00:00:00Z',nativeCoverV1:{kind:'design',palette:'ocean',symbol:'star'},extraList:{value:'keep'}}];
  data.settings.nativeAvatarV1={kind:'automatic'};
  const parse=x=>parseBackupText(JSON.stringify({app:'die-fallkartei',version:'1.8.0',data:x}));
  for(const candidate of [normalizeUser(parse(data).user),mergeBackupData(defaultUser(),parse(data))]){
    candidate.playlists[0].name='PWA edited';candidate.episodes[1].note='PWA edited';
    const result=parse(normalizeUser(candidate)).user;
    assert.deepEqual(result.extraRoot,data.extraRoot);assert.equal(result.episodes[1].extraState,'keep');
    assert.deepEqual(result.playlists[0].extraList,data.playlists[0].extraList);
    assert.deepEqual(result.playlists[0].nativeCoverV1,data.playlists[0].nativeCoverV1);
    assert.deepEqual(result.settings.nativeAvatarV1,data.settings.nativeAvatarV1);
    assert.equal(result.episodes[1].listenCount,2);assert.equal(result.history.length,0);
    assert.deepEqual(result.playlists[0].episodeNrs,[3,1,2]);assert.equal(result.version,'1.8.0');
    assert.equal(result.playlists[0].name,'PWA edited');assert.equal(result.episodes[1].note,'PWA edited');
  }
  const reset=structuredClone(data);reset.playlists[0].nativeCoverV1={kind:'automatic'};reset.playlists[0].updatedAt='2026-02-01T00:00:00Z';
  assert.deepEqual(mergeBackupData(parse(data).user,parse(reset)).playlists[0].nativeCoverV1,{kind:'automatic'});
  delete reset.playlists[0].nativeCoverV1;
  assert.deepEqual(mergeBackupData(parse(data).user,parse(reset)).playlists[0].nativeCoverV1,data.playlists[0].nativeCoverV1);
});
test('portable extension import rejects unsafe nested keys and excessive depth',()=>{
  assert.throws(()=>parseBackupText('{"version":"1.8.0","episodes":{},"extra":{"__proto__":{"bad":true}}}'));
  assert.throws(()=>parseBackupText('{"version":"1.8.0","episodes":{},"extra":{"constructor":{"prototype":{"bad":true}}}}'));
  let extra={};for(let i=0;i<60;i++)extra={child:extra};
  assert.throws(()=>parseBackupText(JSON.stringify({version:'1.8.0',episodes:{},extra})));
  assert.equal({}.bad,undefined);
});
