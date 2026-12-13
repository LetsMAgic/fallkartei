import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultUser, normalizeUser, mergeLocalChanges, completionPercent } from '../core.js';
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
test('current immutable build equals root source',async()=>{const paths=["style.css","install-guide.css","install-guide.js","app.js","episodes-seed.js","core.js","catalog.js","recommendations.js","playlists.js","backup.js","app-controller.js"];for(const p of paths){const root=await readFile(new URL('../'+p,import.meta.url),'utf8'),built=await readFile(new URL('../build/1.7.0/'+p,import.meta.url),'utf8');assert.equal(built,'/* fallkartei-build:1.7.0 */\n'+root,p);}});

test('malformed episode payload cannot replace personal data',()=>{for(const text of ['{"app":"die-fallkartei","data":{"episodes":{"nope":{"heard":true}}}}','{"app":"die-fallkartei","data":{"episodes":{"1":null}}}','{"app":"other","data":{"episodes":{}}}'])assert.throws(()=>parseBackupText(text));});
