// Real browser checks for the release's persistence and offline behavior.
// Run: npm install --no-save playwright && npx playwright install chromium
// node scripts/quality-browser.mjs
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const candidate=fileURLToPath(new URL('../',import.meta.url));
let root=candidate;
let blocked='';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.md':'text/plain; charset=utf-8'};
const server=createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(blocked&&pathname.endsWith(blocked)){res.writeHead(503);res.end('blocked');return;}
    const file=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
    if(!file.startsWith(resolve(root)+sep)){res.writeHead(403);res.end();return;}
    const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(data);
  }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/';
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'});
await context.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
const corePath='/build/1.7.0/core.js';
const state=page=>page.evaluate(async path=>{const c=await import(path);return await c.dbGet(c.USER_KEY);},corePath);
const loaded=page=>page.locator('#loadingScreen').waitFor({state:'hidden',timeout:20000});
const detail=async(page,nr)=>{await page.goto(url+'#episode-'+nr);await loaded(page);await page.locator('#episodeNote').waitFor({state:'visible',timeout:15000});};
try{
  const a=await context.newPage();await detail(a,2);
  await a.locator('#episodeNote').fill('original two');
  await a.locator('#noteSaveState').getByText('Gespeichert',{exact:true}).count().catch(()=>0);
  await a.waitForFunction(()=>document.querySelector('#noteSaveState')?.textContent==='Gespeichert');
  await detail(a,1);
  // Input and next navigation occur in the same JavaScript turn.
  await a.evaluate(()=>{const e=document.querySelector('#episodeNote');e.value='first note';e.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('[data-action="detail-next"]').click();});
  await a.waitForFunction(()=>document.querySelector('#episodeNote')?.value==='original two');
  await a.waitForTimeout(300);
  let u=await state(a);assert.equal(u.episodes[1].note,'first note');assert.equal(u.episodes[2].note,'original two');console.log('PASS note/navigation race');
  await detail(a,1);
  await a.evaluate(()=>{const e=document.querySelector('#episodeNote');e.value='last keystroke';e.dispatchEvent(new Event('input',{bubbles:true}));location.reload();});
  await loaded(a);await a.waitForFunction(()=>document.querySelector('#episodeNote')?.value==='last keystroke');
  console.log('PASS immediate reload note recovery');
  const b=await context.newPage();await detail(b,4);await detail(a,3);
  const rate=(p,n)=>p.evaluate(async({path,n})=>{const c=await import(path);c.setRating(n,'plus');await c.flushUser();},{path:corePath,n});
  await Promise.all([rate(a,3),rate(b,4)]);
  u=await state(a);assert.equal(u.episodes[3].rating,'plus');assert.equal(u.episodes[4].rating,'plus');assert.equal(u.history.filter(x=>x.nr===3||x.nr===4).length,2);
  await a.reload();await loaded(a);await b.reload();await loaded(b);
  assert.equal((await state(a)).episodes[4].rating,'plus');assert.equal((await state(b)).episodes[3].rating,'plus');console.log('PASS two-tab independent ratings');
  await b.close();
  const imported=await a.evaluate(async path=>{
    const c=await import(path),backup=await import('/build/1.7.0/backup.js');const u=c.defaultUser();
    u.episodes[1]={heard:true,rating:'plus',heardAt:'2026-01-01T00:00:00.000Z',listenCount:3005,note:''};
    u.history=Array.from({length:3005},(_,i)=>({id:'history-'+i,nr:1,at:new Date(1e12+i*86400000).toISOString()}));
    await backup.applyImport(backup.parseBackupText(JSON.stringify({app:'die-fallkartei',data:u})),'replace');
    const saved=await c.dbGet(c.USER_KEY);return saved.history.map(x=>x.id);
  },corePath);
  assert.equal(imported.length,3005);assert.equal(new Set(imported).size,3005);
  await a.reload();await loaded(a);assert.equal((await state(a)).history.length,3005);console.log('PASS 3005 history records persist');
  await context.close();

  const offline=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'allow'});
  await offline.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
  const p=await offline.newPage();await p.goto(url);await loaded(p);
  await p.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),{},{timeout:20000});
  const build=await p.evaluate(async()=>{const reg=navigator.serviceWorker.controller;return await new Promise(resolve=>{const channel=new MessageChannel();channel.port1.onmessage=e=>resolve(e.data.build);reg.postMessage({type:'GET_BUILD'},[channel.port2]);});});
  assert.equal(build,'1.7.0');
  await offline.setOffline(true);await p.reload();await loaded(p);
  assert.equal(await p.evaluate(async path=>(await import(path)).APP_VERSION,corePath),'1.7.0');console.log('PASS coherent offline build');
  await offline.close();
}finally{await browser.close();await new Promise(r=>server.close(r));}
