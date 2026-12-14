import test from 'node:test';
import assert from 'node:assert/strict';
import {berlinDay,projectCatalog,validatePublic,minimalPreview} from '../scripts/sync-catalog.mjs';
const main=(nr,date,cover=true)=>({nummer:nr,titel:'und Fall '+nr,'veröffentlichungsdatum':date,ids:{dreimetadaten:nr},autor:'Autor',gesamtbeschreibung:'Private Vorschau',gesamtdauer:3600000,kapitel:[{titel:'Kapitel'}],sprechrollen:[{rolle:'Rolle',sprecher:'Name'}],links:{...(cover?{cover_dreifragezeichen:'https://example.com/'+nr+'.jpg'}:{}),spotify:'https://example.com/spotify/'+nr,json:'https://dreimetadaten.de/data/Serie/'+nr+'/metadata.json'}});
const feeds=(main=[],spezial=[],kurzgeschichten=[])=>({main,spezial,kurzgeschichten});
const old={nr:1,titel:'Fall 1',collection:'main',releaseDate:'2020-01-01',availability:'streaming',metadataId:1};
const get=(rows,n)=>rows.find(e=>e.nr===n);
test('Berlin calendar date handles winter and summer midnight',()=>{
 assert.equal(berlinDay(new Date('2026-12-17T23:00:00Z')),'2026-12-18');
 assert.equal(berlinDay(new Date('2027-07-08T22:00:00Z')),'2027-07-09');
});
test('only next announced entry; no release data leaks into preview',async()=>{
 const rows=await projectCatalog([old],feeds([main(2,'2026-12-18'),main(3,'2027-01-01')]),{today:'2026-12-17'});
 assert.equal(rows.length,2);assert.equal(get(rows,3),undefined);
 const preview=get(rows,2);assert.equal(preview.releasePreview,true);assert.equal(preview.completionEligible,false);
 for(const key of ['author','beschreibung','durationMin','spotifyUrl','chapters','speakers','metadataSource'])assert.equal(preview[key],undefined);
 assert.throws(()=>validatePublic([{...preview,author:'leak'}]));
});
test('release day publishes current data, rotates preview, preserves identity and avoids copies of descriptions',async()=>{
 const source=feeds([main(2,'2026-12-18'),main(3,'2027-01-01')]);
 const before=await projectCatalog([old],source,{today:'2026-12-17'});
 const after=await projectCatalog(before,source,{today:'2026-12-18'});
 assert.equal(get(after,2).releasePreview,undefined);assert.equal(get(after,2).durationMin,60);assert.equal(get(after,2).author,'Autor');
 assert.equal(get(after,2).beschreibung,undefined);assert.equal(get(after,2).metadataId,2);
 assert.equal(get(after,3).releasePreview,true);assert.deepEqual(await projectCatalog(after,source,{today:'2026-12-18'}),after);
});
test('missing cover never skips the actual next entry, unknown dates never publish',async()=>{
 const rows=await projectCatalog([old],feeds([main(2,'2026-12-18',false),main(3,'2027-01-01'),main(4,'')]),{today:'2026-12-17'});
 assert.deepEqual(rows,[old]);
});
test('moved release stays locked and disappears if no longer announced; temporary source failure rejects',async()=>{
 const before=await projectCatalog([old],feeds([main(2,'2026-12-18')]),{today:'2026-12-17'});
 const later=await projectCatalog(before,feeds([main(2,'2027-01-01')]),{today:'2026-12-18'});
 assert.equal(get(later,2).releasePreview,true);assert.equal(get(later,2).releaseDate,'2027-01-01');
 assert.deepEqual(await projectCatalog(later,feeds([main(2,'')]),{today:'2026-12-18'}),[old]);
 await assert.rejects(projectCatalog(later,{main:[]},{today:'2026-12-18'}));
});
test('separate collections use stable source IDs; special and main have separate previews',async()=>{
 const special={...main(400,'2027-01-01'),titel:'Weihnachtsfall',metabeschreibung:'Ein weihnachtlicher Fall in 24 Kapiteln'};
 const src=feeds([main(2,'2026-12-18')],[special]);
 const before=await projectCatalog([old],src,{today:'2026-12-17'});
 assert.equal(get(before,20400).archiveCategory,'advent');
 assert.equal(get(before,20400).releasePreview,true);
 assert.equal(get(before,2).releasePreview,true);
 const after=await projectCatalog(before,src,{today:'2027-01-01'});
 assert.equal(get(after,20400).metadataId,400);assert.equal(get(after,20400).releasePreview,undefined);
});
test('partial metadata is refreshed without replacing existing nonempty fields',async()=>{
 const initial=await projectCatalog([old],feeds([main(2,'2026-12-18')]),{today:'2026-12-18'});
 const partial=main(2,'2026-12-18');delete partial.autor;delete partial.gesamtdauer;delete partial.sprechrollen;
 const next=await projectCatalog(initial,feeds([partial]),{today:'2026-12-19'});
 assert.equal(get(next,2).author,'Autor');assert.equal(get(next,2).durationMin,60);
 assert.deepEqual(get(next,2).speakers,get(initial,2).speakers);
});
test('manual block and invalid image prevent previews',async()=>{
 const src=feeds([main(2,'2026-12-18')]);
 assert.deepEqual(await projectCatalog([old],src,{today:'2026-12-17',verifyCover:async()=>false}),[old]);
 assert.deepEqual(await projectCatalog([old],src,{today:'2026-12-17',overrides:{blocked:['main:2']}}),[old]);
});

import {selectPublicRows,normalizeEpisode,mergeEpisode} from '../catalog.js';
import {availableEpisode,completionEligibleEpisode,episodeAvailability,recommendableEpisode} from '../core.js';
test('old cached previews are stripped, past preview stays locked until a published snapshot arrives',()=>{
 const old={nr:2,titel:'Fall 2',collection:'main',availability:'announced',releaseDate:'2020-01-01',coverUrl:'https://example.com/2.jpg',author:'secret',beschreibung:'secret',spotifyUrl:'https://example.com'};
 const later={...old,nr:3,releaseDate:'2099-01-01'};
 const rows=selectPublicRows([old,later]);
 assert.equal(rows.length,1);assert.equal(rows[0].author,undefined);
 const preview=normalizeEpisode(rows[0]);
 assert.equal(preview.beschreibung,'');assert.equal(preview.spotifyUrl,'');assert.equal(availableEpisode(preview),false);
 assert.equal(episodeAvailability(preview),'announced');assert.equal(completionEligibleEpisode(preview),false);assert.equal(recommendableEpisode(preview),false);
 assert.deepEqual(mergeEpisode(preview,normalizeEpisode({...old,releasePreview:false})),preview);
 assert.equal(availableEpisode(normalizeEpisode({nr:2,titel:'Fall 2',collection:'main',autoCatalog:true,releaseDate:'2099-01-01',availability:'streaming'})),true);
});
