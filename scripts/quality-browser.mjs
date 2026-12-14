// Real browser checks for the release's persistence and offline behavior.
// Run: npm install --no-save playwright && npx playwright install chromium
// node scripts/quality-browser.mjs
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium,firefox,webkit} from 'playwright';
import {execFileSync} from 'node:child_process';
import {testViewedActions} from './view-state-browser.mjs';
import {testBackupIntegrity} from './backup-integrity-browser.mjs';

const candidate=fileURLToPath(new URL('../',import.meta.url));
let root=candidate,servePreviousRelease=false;
const previousRelease='27f22d885904b58a006a1335679d4418258cbd2a';
const previousFiles=new Map(['index.html','sw.js'].map(name=>[name,execFileSync('git',['show',previousRelease+':'+name],{cwd:candidate})]));
const audit74='021b70dd116f5059f31850ae551fc0d974b0213f';
const auditFiles=new Map(['index.html','sw.js',...execFileSync('git',['ls-tree','-r','--name-only',audit74,'build/1.8.0'],{cwd:candidate,encoding:'utf8'}).trim().split('\n')]
  .map(name=>[name,execFileSync('git',['show',audit74+':'+name],{cwd:candidate})]));
let serveAudit74=false;
let blocked='',corrupt='',networkUnavailable=false;const offlineIssues=[];
const legacyCore=execFileSync('git',['show','a229c130bfafa0a69f418d107cc70a17cd688281:core.js'],{cwd:candidate,encoding:'utf8'});
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.md':'text/plain; charset=utf-8'};
const server=createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(networkUnavailable){res.writeHead(503,{'Cache-Control':'no-store'});res.end('Network unavailable');return;}
    if(pathname==='/offline-fixture/index.html'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end('<!doctype html><title>Offline control</title><p id="offlineControl">Network</p>');return;}
    if(pathname==='/offline-fixture/sw.js'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-store'});res.end("self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',e=>{if(e.request.mode==='navigate')e.respondWith(new Response('<!doctype html><title>Offline control</title><p id=offlineControl>Worker</p>',{headers:{'Content-Type':'text/html'}}));});");return;}
    if(pathname==='/legacy-core.js'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'});res.end(legacyCore);return;}
    if(pathname==='/test-blank'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end('<!doctype html><title>Regression fixture</title>');return;}
    if(corrupt&&pathname.endsWith(corrupt)){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'});res.end('/* fallkartei-build:1.8.0 */');return;}
    if(blocked&&pathname.endsWith(blocked)){res.writeHead(503);res.end('blocked');return;}
    const requested=pathname==='/'?'index.html':pathname.slice(1);
    if(serveAudit74&&auditFiles.has(requested)){res.writeHead(200,{'Content-Type':mime[extname(requested)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(auditFiles.get(requested));return;}
    if(servePreviousRelease&&previousFiles.has(requested)){res.writeHead(200,{'Content-Type':mime[extname(requested)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(previousFiles.get(requested));return;}
    const file=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
    if(!file.startsWith(resolve(root)+sep)){res.writeHead(403);res.end();return;}
    const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(data);
  }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/';
const engine=process.env.QA_BROWSER||'chromium';
const browserType={chromium,firefox,webkit}[engine];if(!browserType)throw Error('Unknown browser '+engine);
const browser=await browserType.launch({headless:true});console.log('Browser:',engine,browser.version());
const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'});
await context.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
const corePath='/build/1.8.0/core.js';
const state=page=>page.evaluate(async path=>{const c=await import(path);return await c.dbGet(c.USER_KEY);},corePath);
const loaded=async page=>{try{await page.locator('#loadingScreen').waitFor({state:'hidden',timeout:20000});}catch(error){console.error('Startup screen:',await page.locator('#loadingScreen').textContent().catch(()=>''));throw error;}};
const detail=async(page,nr)=>{await page.goto(url+'#episode-'+nr);await loaded(page);await page.locator('#episodeNote').waitFor({state:'visible',timeout:15000});};
try{
  const polish=await context.newPage();polish.on('pageerror',error=>console.error('Page error:',error.message));polish.on('console',message=>{if(message.type()==='error'&&!message.text().includes('Failed to load resource'))console.log('Page console:',message.text().slice(0,350));});
  await polish.setViewportSize({width:320,height:740});await polish.goto(url);await loaded(polish);
  await polish.locator('.bottom-nav [data-go="episodes"]').click();
  assert.ok(await polish.locator('#statusFilters').evaluate(e=>e.scrollWidth>e.clientWidth&&getComputedStyle(e).flexWrap==='nowrap'));
  assert.ok(await polish.locator('#statusFilters [data-filter="minus"]').isVisible());
  await polish.locator('#statusFilters [data-filter="minus"]').click();
  assert.equal(await polish.locator('#statusFilters [data-filter="minus"]').getAttribute('aria-pressed'),'true');
  await polish.locator('.bottom-nav [data-go="settings"]').click();
  await polish.locator('#preferredServiceOnly').check();await polish.waitForFunction(async path=>(await (await import(path)).dbGet((await import(path)).USER_KEY)).settings.preferredServiceOnly===true,corePath);
  await polish.locator('#reducedMotion').check();await polish.waitForFunction(()=>document.documentElement.classList.contains('fk-motion-reduced'));await polish.locator('#reducedMotion').uncheck();await polish.waitForFunction(()=>!document.documentElement.classList.contains('fk-motion-reduced'));
  await polish.locator('#preferredServiceOnly').uncheck();await polish.waitForFunction(async path=>(await (await import(path)).dbGet((await import(path)).USER_KEY)).settings.preferredServiceOnly===false,corePath);
  await polish.locator('[data-appearance="light"]').click();
  await polish.waitForFunction(()=>document.documentElement.dataset.theme==='light');
  assert.equal(await polish.locator('html').evaluate(e=>getComputedStyle(e).colorScheme),'light');
  assert.equal(await polish.locator('meta[name="theme-color"]').getAttribute('content'),'#f4f5f8');
  await polish.waitForFunction(async path=>(await (await import(path)).dbGet((await import(path)).USER_KEY)).settings.appearance==='light',corePath);
  await polish.reload();await loaded(polish);assert.equal(await polish.locator('html').getAttribute('data-theme'),'light');
  await polish.locator('.bottom-nav [data-go="settings"]').click();await polish.locator('[data-appearance="system"]').click();
  await polish.emulateMedia({colorScheme:'dark'});await polish.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
  await polish.emulateMedia({colorScheme:'light'});await polish.waitForFunction(()=>document.documentElement.dataset.theme==='light');
  await mkdir('qa-screenshots',{recursive:true});
  // FK-69: real queue with long titles at 320 CSS pixels.
  await polish.evaluate(async path=>{const c=await import(path);await c.commitUserChange(u=>{u.settings.queue=[3,4];return u;});},corePath);
  await polish.reload();await loaded(polish);
  await polish.locator('.bottom-nav [data-go="playlists"]').click();
  const queueRows=polish.locator('#queueList .fk-queue-row');
  assert.equal(await queueRows.count(),2);
  for(const row of await queueRows.all()){
    const layout=await row.evaluate(el=>{const text=el.querySelector('.mini-main strong'),actions=el.querySelector('.row-actions'),main=el.querySelector('.mini-main');return {width:text.getBoundingClientRect().width,actionsBelow:actions.getBoundingClientRect().top>=main.getBoundingClientRect().bottom-1,buttonWidths:[...actions.querySelectorAll('button')].map(b=>b.getBoundingClientRect().width)};});
    assert.ok(layout.width>=120&&layout.actionsBelow&&layout.buttonWidths.every(w=>w>=44),JSON.stringify(layout));
  }
  await polish.screenshot({path:'qa-screenshots/'+engine+'-queue-320.png',animations:'disabled'});
  console.log('PASS FK-69 readable queue at 320 CSS pixels');
  await polish.setViewportSize({width:414,height:844});
  for(const row of await queueRows.all()){
    const layout=await row.evaluate(el=>{const main=el.querySelector('.mini-main'),actions=el.querySelector('.row-actions'),text=main.querySelector('strong'),m=main.getBoundingClientRect(),a=actions.getBoundingClientRect();return {inline:a.left>=m.right-1&&a.top<m.bottom&&a.bottom>m.top,titleWidth:text.getBoundingClientRect().width,targets:[...actions.querySelectorAll('button')].map(b=>{const r=b.getBoundingClientRect();return Math.min(r.width,r.height);})};});
    assert.ok(layout.inline&&layout.titleWidth>=90&&layout.targets.every(n=>n>=44),JSON.stringify(layout));
  }
  await polish.screenshot({path:'qa-screenshots/'+engine+'-queue-414.png',animations:'disabled'});
  await polish.locator('.bottom-nav [data-go="episodes"]').click();
  for(const width of [414,320]){
    await polish.setViewportSize({width,height:844});
    const layout=await polish.locator('.catalog-toolbar').evaluate(e=>{const count=e.querySelector('#episodeCount'),toggle=e.querySelector('#episodeViewToggle');return {count:getComputedStyle(count).whiteSpace,scroll:toggle.scrollWidth,client:toggle.clientWidth,targets:[...toggle.querySelectorAll('button')].map(b=>b.getBoundingClientRect().height),pressed:toggle.querySelectorAll('[aria-pressed="true"]').length};});
    assert.ok(layout.count==='nowrap'&&layout.scroll<=layout.client+2&&layout.targets.every(n=>n>=44)&&layout.pressed===1,JSON.stringify(layout));
  }
  console.log('PASS compact catalog switch and inline queue at 414 with narrow fallback');
  // Capture synthetic-profile evidence for both palettes and check scrollports.
  for(const mode of ['light','dark']){
    await polish.locator('.bottom-nav [data-go="settings"]').click();await polish.locator('[data-appearance="'+mode+'"]').click();
    for(const tab of ['home','episodes','ranking','playlists','settings']){
      await polish.locator('.bottom-nav [data-go="'+tab+'"]').click();
      const page=polish.locator('.page[data-page="'+tab+'"]');
      await polish.screenshot({path:'qa-screenshots/'+engine+'-'+mode+'-'+tab+'.png',animations:'disabled'});
      const widthInfo=await page.evaluate(e=>({scroll:e.scrollWidth,client:e.clientWidth,left:e.scrollLeft,children:[...e.children].filter(n=>n.getClientRects().length).map(n=>({id:n.id||String(n.className),w:n.clientWidth,sw:n.scrollWidth,left:n.scrollLeft,right:Math.round(n.getBoundingClientRect().right),overflow:getComputedStyle(n).overflowX})),overflow:[...e.querySelectorAll('*')].filter(n=>n.getClientRects().length&&n.getBoundingClientRect().right>e.getBoundingClientRect().right+2).slice(0,12).map(n=>n.id||String(n.className))}));
      assert.ok(widthInfo.scroll<=widthInfo.client+2,mode+' '+tab+' horizontal overflow '+JSON.stringify(widthInfo));
    }
  }
  await polish.locator('[data-appearance="dark"]').click();await polish.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
  await polish.waitForFunction(async path=>(await (await import(path)).dbGet((await import(path)).USER_KEY)).settings.appearance==='dark',corePath);
  await polish.locator('.bottom-nav [data-go="home"]').click();
  await polish.locator('#drawRandomCase').click();
  await polish.locator('#episodeDialog').waitFor({state:'visible'});
  await polish.locator('#episodeDialog [data-close-dialog="episodeDialog"]').click();
  // Cancel within the 520 ms reveal window, independent of engine scheduling.
  await polish.evaluate(()=>{
    document.getElementById('drawRandomCase').click();
    const dialog=document.getElementById('randomCaseDialog');
    if(!dialog.open)throw Error('Random dialog failed to open');
    dialog.querySelector('[data-close-dialog="randomCaseDialog"]').click();
  });
  await polish.waitForTimeout(600);
  assert.equal(await polish.locator('#episodeDialog').evaluate(e=>e.open),false);
  assert.equal(await polish.locator('#drawRandomCase').isEnabled(),true);
  await polish.locator('.bottom-nav [data-go="settings"]').click();await polish.locator('#reducedMotion').check();
  await polish.locator('.bottom-nav [data-go="home"]').click();await polish.locator('#drawRandomCase').click();
  assert.equal(await polish.locator('#randomCaseDialog').evaluate(e=>e.open),false);
  assert.equal(await polish.locator('#episodeDialog').evaluate(e=>e.open),true);
  await polish.screenshot({path:'qa-screenshots/'+engine+'-random-detail.png',animations:'disabled'});
  await polish.close();console.log('PASS compact filters, streaming visibility, appearance and random draw');
  // A separate browser context is essential: the preceding regression test
  // intentionally persisted the Minus rating filter, which hides announcements.
  const previewContext=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'});
  const coverURL='https://cdn.prod.website-files.com/67a0fbbab6c2dd9f092cc10c/69cd2fd03584e296ee4d348d_DDF_CD_242.jpg';
  let coverAllowed=true;
  await previewContext.route('**/*',route=>{
    const address=route.request().url();
    if(address===coverURL&&coverAllowed)return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="navy"/></svg>'});
    return address.startsWith(url)?route.continue():route.abort();
  });
  const preview=await previewContext.newPage();
  await preview.clock.setFixedTime(new Date('2026-12-17T22:59:59Z'));
  await preview.goto(url);await loaded(preview);
  await preview.locator('.bottom-nav [data-go="episodes"]').click();
  assert.equal(await preview.locator('#statusFilters [data-filter="all"]').getAttribute('aria-pressed'),'true');
  const announcement=preview.locator('#episodeList [data-upcoming-release]');
  await announcement.waitFor({state:'visible'});
  assert.equal(await announcement.count(),1);
  assert.match(await announcement.innerText(),/Erscheint am 18\.12\.2026/);
  assert.equal(await announcement.locator('button,a,[data-open-episode]').count(),0);
  assert.ok(await announcement.locator('img').evaluate(i=>i.complete&&i.naturalWidth>0));
  assert.equal(await preview.evaluate(async path=>Boolean((await import(path)).getEpisode(242)),corePath),false);
  assert.equal(await preview.evaluate(async path=>Boolean((await import(path)).getEpisode(243)),corePath),false);
  await preview.locator('#statusFilters [data-filter="minus"]').click();
  assert.equal(await announcement.count(),0);
  await preview.locator('#statusFilters [data-filter="all"]').click();
  await announcement.waitFor({state:'visible'});
  for(const view of ['detailed','cover','compact']){
    await preview.locator('#episodeViewToggle [data-episode-view="'+view+'"]').click();
    await announcement.waitFor({state:'visible'});
    assert.equal(await announcement.locator('button,a,[data-open-episode]').count(),0);
  }
  await preview.screenshot({path:'qa-screenshots/'+engine+'-announced-preview.png',animations:'disabled'});
  // Broken artwork must not leave a placeholder or promote a later episode.
  coverAllowed=false;
  await preview.reload();await loaded(preview);
  await preview.locator('.bottom-nav [data-go="episodes"]').click();
  await announcement.waitFor({state:'hidden'});
  await preview.goto(url+'#episode-243');await loaded(preview);
  assert.equal(await preview.locator('#episodeDialog').evaluate(e=>e.open),false);
  await preview.clock.setFixedTime(new Date('2026-12-17T23:00:00Z'));
  await preview.evaluate(()=>window.dispatchEvent(new Event('online')));
  await preview.waitForFunction(async path=>Boolean((await import(path)).getEpisode(242)),corePath);
  await detail(preview,242);
  assert.equal(await preview.locator('#episodeDialogBody [data-action="heard"]').isEnabled(),true);
  assert.equal(await preview.evaluate(async path=>Boolean((await import(path)).getEpisode(243)),corePath),false);
  await previewContext.close();console.log('PASS isolated cover-only announcement, filter isolation, failed artwork and Berlin release boundary');
  // Real-device report IMG_0706: title switches when the body scrolls.
  // Inspect the entire grid column, controls and close button, not only scrollWidth.
  const iosDetail=await context.newPage();
  // Exercise the iOS-specific rendering path in all engines. This is a
  // simulated UA, not a substitute for installed iPhone/WebKit QA.
  await iosDetail.addInitScript(()=>Object.defineProperty(navigator,'userAgent',{configurable:true,get:()=> 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'}));
  await iosDetail.setViewportSize({width:320,height:740});
  await detail(iosDetail,11501);
  assert.ok(await iosDetail.locator('html').evaluate(e=>e.classList.contains('fk-ios')));
  assert.equal(await iosDetail.locator('#episodeDialog header').evaluate(e=>getComputedStyle(e).backdropFilter||getComputedStyle(e).webkitBackdropFilter||'none'),'none');
  await iosDetail.locator('#episodeDialogBody').evaluate(e=>e.scrollTop=180);
  await iosDetail.waitForFunction(()=>document.getElementById('episodeHeading').textContent.includes('Geisterinsel'));
  const detailBounds=await iosDetail.locator('#episodeDialog').evaluate(d=>{
    const rect=d.getBoundingClientRect(),body=d.querySelector('.dialog-body'),close=d.querySelector('header .icon-button');
    const outside=[...d.querySelectorAll('header,.dialog-body,.rating-buttons button,.sticky-dialog-actions,.sticky-dialog-actions button,.detail-action-grid button')].filter(e=>e.getClientRects().length).filter(e=>{const r=e.getBoundingClientRect();return r.left<rect.left-1||r.right>rect.right+1;}).map(e=>e.className||e.textContent);
    return {dialog:rect.width,viewport:innerWidth,body:body.clientWidth,scroll:body.scrollWidth,closeRight:close.getBoundingClientRect().right,right:rect.right,outside};
  });
  assert.ok(detailBounds.dialog<=detailBounds.viewport+1&&detailBounds.scroll<=detailBounds.body+1&&detailBounds.closeRight<=detailBounds.right+1&&!detailBounds.outside.length,JSON.stringify(detailBounds));
  await iosDetail.screenshot({path:'qa-screenshots/'+engine+'-long-detail-scrolled.png',animations:'disabled'});
  await iosDetail.locator('#episodeDialog header [data-close-dialog="episodeDialog"]').click();
  await iosDetail.locator('.bottom-nav [data-go="episodes"]').click();
  const authorOptions=await iosDetail.locator('#authorFilter option').allTextContents();
  assert.ok(authorOptions.includes('Kari Erlhoff')&&authorOptions.includes('Hendrik Buchna')&&!authorOptions.some(a=>a.includes(',')));
  // Future entries have no detail screen; release projection is tested above.
  await iosDetail.goto(url);await loaded(iosDetail);
  await iosDetail.locator('#findRecommendation').click();
  await iosDetail.locator('#recommendationCard .recommendation-title').waitFor({state:'visible'});
  assert.equal(await iosDetail.locator('#recommendationCard').evaluate(e=>getComputedStyle(e).animationName),'none');
  await iosDetail.locator('#recommendationCard .recommendation-title').click();
  await iosDetail.locator('#episodeDialog').waitFor({state:'visible'});
  assert.equal(await iosDetail.locator('[data-page="home"]').evaluate(e=>getComputedStyle(e).overflowY),'auto');
  await iosDetail.locator('#episodeDialog header [data-close-dialog="episodeDialog"]').click();
  await iosDetail.locator('#recommendationCard .recommendation-title').waitFor({state:'visible'});
  assert.equal(await iosDetail.locator('.topbar').evaluate(e=>getComputedStyle(e).filter),'none');
  await iosDetail.screenshot({path:'qa-screenshots/'+engine+'-ios-recommendation-after-dialog.png',animations:'disabled'});
  await iosDetail.close();
  console.log('PASS narrow long-title detail after scrolling, author options, announcement note and simulated iOS scroll layers');
  const annualContext=await browser.newContext({viewport:{width:320,height:740},serviceWorkers:'block',acceptDownloads:true});
  // A deterministic, rights-free 600x600 test artwork verifies real PNG rendering
  // without any dependency on the external artwork provider or its CORS settings.
  await annualContext.route('**/*',route=>{
    if(route.request().url().startsWith(url))return route.continue();
    if(route.request().resourceType()==='image')return route.fulfill({status:200,contentType:'image/svg+xml',headers:{'Access-Control-Allow-Origin':'*'},body:'<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600"><rect width="600" height="600" fill="#263951"/><circle cx="300" cy="275" r="155" fill="#91b9d5"/><path d="M75 515L300 265 525 515Z" fill="#426886"/><text x="300" y="560" text-anchor="middle" fill="#fff" font-size="32">TEST COVER</text></svg>'});
    return route.abort();
  });
  const annualPage=await annualContext.newPage();await annualPage.addInitScript(()=>{Object.defineProperty(navigator,'share',{value:undefined,configurable:true});});await annualPage.goto(url);await loaded(annualPage);
  await annualPage.evaluate(async path=>{const c=await import(path),now=new Date(),date=new Date(now.getFullYear(),0,1,12).toISOString();await c.commitUserChange(u=>{u.settings.profileSetupSeen=true;u.episodes[1]={heard:true,listenCount:2,heardAt:date,rating:'plus',note:''};u.history=[{id:'annual-1',nr:1,at:date},{id:'annual-2',nr:1,at:date}];return u;});},corePath);
  await annualPage.reload();await loaded(annualPage);await annualPage.locator('#profileButton').click();
  await annualPage.locator('[data-action="open-annual"]').click();
  await annualPage.locator('#annualContent').getByText('2 erfasste Hörvorgänge',{exact:true}).waitFor();
  assert.ok(await annualPage.locator('.fk-month-chart').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  const [annualDownload]=await Promise.all([annualPage.waitForEvent('download'),annualPage.locator('[data-action="share-annual"]').click()]);
  assert.match(annualDownload.suggestedFilename(),/^fallkartei-hoerjahr-\d{4}\.png$/);
  const annualFile=await readFile(await annualDownload.path());assert.equal(annualFile.readUInt32BE(16),2160);assert.equal(annualFile.readUInt32BE(20),2740);
  await annualPage.screenshot({path:'qa-screenshots/'+engine+'-annual-detail.png',animations:'disabled'});
  await annualDownload.saveAs('qa-screenshots/'+engine+'-annual-export.png');
  await annualPage.locator('#annualDialog [data-close-dialog="annualDialog"]').click();
  await annualPage.locator('#profileDialog').waitFor({state:'visible'});
  await annualPage.screenshot({path:'qa-screenshots/'+engine+'-profile-detail.png',animations:'disabled'});
  const [profileDownload]=await Promise.all([annualPage.waitForEvent('download'),annualPage.locator('#profileDialog [data-action="share-profile"]').click()]);
  const profileFile=await readFile(await profileDownload.path());
  assert.equal(profileFile.readUInt32BE(16),2160);assert.ok(profileFile.readUInt32BE(20)>1230);
  await profileDownload.saveAs('qa-screenshots/'+engine+'-profile-export.png');
  console.log('PASS real profile PNG export with controlled artwork');
  await annualContext.close();console.log('PASS annual statistics and PNG export');
  // FK-71: use the actual UI Undo, with a second live tab writing in between.
  const undoContext=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'});
  await undoContext.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
  try{
    const undoA=await undoContext.newPage(),undoB=await undoContext.newPage();
    await detail(undoA,1);await detail(undoB,1);
    for(const [nr,total,expected,rating] of [[1,10,11,'super'],[2,1,2,'minus']]){
      await undoA.evaluate(async({path,nr,total})=>{const c=await import(path),at='2026-10-12T10:00:00.000Z';await c.commitUserChange(u=>{u.episodes[nr]={heard:true,listenCount:total,rating:'super',heardAt:at,note:'keep',updatedAt:at};u.history.push({id:'undo-'+nr,nr,at});u.settings.profileSetupSeen=true;return u;});},{path:corePath,nr,total});
      await detail(undoA,nr);await undoA.reload();await loaded(undoA);await undoA.locator('#episodeNote').waitFor({state:'visible'});await detail(undoB,nr);
      await undoA.locator('[data-action="delete-listen"][data-listen-id="undo-'+nr+'"]').evaluate(e=>e.click());
      await undoA.locator('#confirmDialog').waitFor({state:'visible'});
      await undoA.locator('#confirmAccept').click();
      await undoA.locator('[data-toast-action]').waitFor({state:'visible'});
      await undoB.evaluate(async({path,nr,total})=>{const c=await import(path);await c.syncUser();if(total===1)await c.setRating(nr,'minus');else await c.addListen(nr);await c.flushUser();},{path:corePath,nr,total});
      await undoA.locator('[data-toast-action]').evaluate(e=>e.click());
      await undoA.waitForFunction(async({path,nr,expected})=>{const c=await import(path);return (await c.dbGet(c.USER_KEY)).episodes[nr]?.listenCount===expected;},{path:corePath,nr,expected});
      await undoA.reload();await loaded(undoA);
      const data=await state(undoA);assert.equal(data.episodes[nr].listenCount,expected);assert.equal(data.episodes[nr].rating,rating);assert.equal(data.history.filter(x=>x.nr===nr).length,2);
      const pendingDownload=undoA.waitForEvent('download');
      await undoA.evaluate(async()=>{await (await import('/build/1.8.0/backup.js')).exportBackup({forceDownload:true});});
      const exported=JSON.parse(await readFile(await (await pendingDownload).path(),'utf8'));
      assert.equal(exported.data.episodes[nr].listenCount,expected);assert.equal(exported.data.episodes[nr].rating,rating);assert.equal(exported.data.history.filter(x=>x.nr===nr).length,2);
    }
    console.log('PASS FK-71 UI undo preserves concurrent count and rating after reload and export');
    const lockTab=await undoContext.newPage();await lockTab.goto(url+'test-blank');
    const beginLock=async()=>{
      await lockTab.evaluate(async path=>{
        const c=await import(path),db=await c.openDB();
        await new Promise((resolve,reject)=>{
          const tx=db.transaction(c.STORE_NAME,'readwrite'),store=tx.objectStore(c.STORE_NAME);
          window.qaHold=true;window.qaLockDone=new Promise((done,fail)=>{tx.oncomplete=done;tx.onabort=()=>fail(tx.error);});
          function pump(){const request=store.get(c.USER_KEY);request.onerror=()=>reject(request.error);request.onsuccess=()=>{resolve();if(window.qaHold)pump();};}pump();
        });
      },corePath);
    };
    const releaseLock=()=>lockTab.evaluate(async()=>{window.qaHold=false;await window.qaLockDone;});
    const arm=page=>page.evaluate(()=>{
      window.qaQueued=0;const original=IDBDatabase.prototype.transaction;
      window.qaOriginalTx=original;
      IDBDatabase.prototype.transaction=function(stores,mode,...rest){const tx=original.call(this,stores,mode,...rest);if(mode==='readwrite')window.qaQueued++;return tx;};
    });
    const disarm=page=>page.evaluate(()=>{if(window.qaOriginalTx)IDBDatabase.prototype.transaction=window.qaOriginalTx;});
    const queued=page=>page.waitForFunction(()=>window.qaQueued>0,{},{timeout:10000});
    const perform=async(page,operation,nr)=>page.evaluate(async({path,operation,nr})=>{
      const c=await import(path);
      if(operation==='restore')return c.restoreRemovedListen(window.qaRemoval);
      if(operation==='add')return c.addListen(nr);
      if(operation==='remove')return c.removeListen('race-'+nr);
      if(operation==='rate')return c.setRating(nr,'minus');
      if(operation==='note')return c.setNote(nr,'parallel note');
      throw Error('unknown action '+operation);
    },{path:corePath,operation,nr});
    const runOverlap=async(first,second,nr)=>{
      await arm(undoA);await arm(undoB);await beginLock();
      let one,two;
      try{
        one=perform(undoA,first,nr);one.catch(()=>{});await queued(undoA);
        two=perform(undoB,second,nr);two.catch(()=>{});await queued(undoB);
      }finally{await releaseLock();}
      try{await Promise.all([one,two]);}finally{await disarm(undoA);await disarm(undoB);}
    };
    for(const [nr,first,second,expected,dated] of [[5,'restore','add',11,2],[6,'add','restore',11,2],[7,'add','add',12,3],[8,'add','remove',10,1],[9,'remove','add',10,1],[10,'rate','restore',10,1],[11,'restore','rate',10,1],[12,'restore','restore',10,1],[13,'note','add',11,2]]){
      await undoA.evaluate(async({path,nr})=>{const c=await import(path),at='2026-10-12T10:00:00.000Z';await c.commitUserChange(u=>{u.episodes[nr]={heard:true,listenCount:10,rating:'super',heardAt:at,note:'keep',updatedAt:at};u.history.push({id:'race-'+nr,nr,at});return u;});},{path:corePath,nr});
      if(first==='restore'||second==='restore'){
        const removal=await undoA.evaluate(async({path,nr})=>(await import(path)).removeListen('race-'+nr),{path:corePath,nr});
        for(const page of [undoA,undoB])await page.evaluate(removal=>{window.qaRemoval=removal;},removal);
      }
      for(const page of [undoA,undoB])await page.evaluate(async path=>{await (await import(path)).syncUser();},corePath);
      await runOverlap(first,second,nr);
      await undoA.reload();await loaded(undoA);
      const data=await state(undoA),count=data.history.filter(x=>x.nr===nr).length;
      assert.deepEqual([data.episodes[nr].listenCount,count,data.episodes[nr].listenCount-count],[expected,dated,9]);
      if(first==='rate'||second==='rate')assert.equal(data.episodes[nr].rating,'minus');
      if(first==='note')assert.equal(data.episodes[nr].note,'parallel note');
      const download=undoA.waitForEvent('download');
      await undoA.evaluate(async()=>{await (await import('/build/1.8.0/backup.js')).exportBackup({forceDownload:true});});
      const exported=JSON.parse(await readFile(await (await download).path(),'utf8')),n=exported.data.history.filter(x=>x.nr===nr).length;
      assert.deepEqual([exported.data.episodes[nr].listenCount,n,exported.data.episodes[nr].listenCount-n],[expected,dated,9]);
      assert.equal(exported.data.episodes[nr].rating,data.episodes[nr].rating);
      assert.equal(exported.data.episodes[nr].note,data.episodes[nr].note);
    }
    await lockTab.close();
    console.log('PASS FK-76 forced IndexedDB overlap, both orders, add/add, add/delete, rating/undo, duplicate undo, note/add and real backups');
  }finally{await undoContext.close();}
  await testViewedActions({browser,url,corePath,loaded,detail,state});
  await testBackupIntegrity({browser,url,corePath,loaded,detail,state,engine});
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
  const rate=(p,n)=>p.evaluate(async({path,n})=>{const c=await import(path);await c.setRating(n,'plus');await c.flushUser();},{path:corePath,n});
  await Promise.all([rate(a,3),rate(b,4)]);
  u=await state(a);assert.equal(u.episodes[3].rating,'plus');assert.equal(u.episodes[4].rating,'plus');assert.equal(u.history.filter(x=>x.nr===3||x.nr===4).length,2);
  await a.reload();await loaded(a);await b.reload();await loaded(b);
  assert.equal((await state(a)).episodes[4].rating,'plus');assert.equal((await state(b)).episodes[3].rating,'plus');console.log('PASS two-tab independent ratings');
  await b.close();
  const imported=await a.evaluate(async path=>{
    const c=await import(path),backup=await import('/build/1.8.0/backup.js');const u=c.defaultUser();
    u.episodes[1]={heard:true,rating:'plus',heardAt:'2026-01-01T00:00:00.000Z',listenCount:15000,note:''};
    u.history=Array.from({length:15000},(_,i)=>({id:'history-'+i,nr:1,at:new Date(1e12+i*86400000).toISOString()}));
    await backup.applyImport(backup.parseBackupText(JSON.stringify({app:'die-fallkartei',data:u})),'replace');
    const saved=await c.dbGet(c.USER_KEY);return saved.history.map(x=>x.id);
  },corePath);
  assert.equal(imported.length,15000);assert.equal(new Set(imported).size,15000);
  await a.reload();await loaded(a);assert.equal((await state(a)).history.length,15000);
  await detail(a,1);
  assert.equal(await a.locator('#episodeDialog [data-action=delete-listen]').count(),20);
  assert.equal(await a.locator('#episodeDialog [data-hearing-view]').count(),0);
  console.log('PASS 15000 history records persist and the detail keeps one shared hearing snapshot');
  await context.close();

  const offline=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'allow'});
  // Keep the service-worker test free of Playwright request interception;
  // the independent offline control uses the same un-routed context.
  const p=await offline.newPage();await p.goto(url);await loaded(p);
  await p.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),{},{timeout:20000});
  const build=await p.evaluate(async()=>{const reg=navigator.serviceWorker.controller;return await new Promise(resolve=>{const channel=new MessageChannel();channel.port1.onmessage=e=>resolve(e.data.build);reg.postMessage({type:'GET_BUILD'},[channel.port2]);});});
  assert.equal(build,'1.8.0');
  // Separate actual cached navigation during server outage from the browser
  // automation's network emulation, which can fail before service worker dispatch.
  networkUnavailable=true;
  try{
    await p.goto(url+'?outage=1');await loaded(p);
    assert.equal(await p.evaluate(async path=>(await import(path)).APP_VERSION,corePath),'1.8.0');
    assert.ok(await p.evaluate(()=>Boolean(navigator.serviceWorker.controller)));
    console.log('PASS cached build during complete origin outage');
  }finally{networkUnavailable=false;}
  try{
    await offline.setOffline(true);await p.reload({timeout:15000});await loaded(p);
    assert.equal(await p.evaluate(async path=>(await import(path)).APP_VERSION,corePath),'1.8.0');
    console.log('PASS browser-emulated offline reload');
  }catch(error){offlineIssues.push(String(error));console.log('OFFLINE EMULATION FAILED:',String(error));}
  finally{await offline.setOffline(false);await offline.close();}
  if(offlineIssues.length){
    const fixture=await browser.newContext({serviceWorkers:'allow'}),control=await fixture.newPage();
    try{
      await control.goto(url+'offline-fixture/index.html');
      await control.evaluate(()=>navigator.serviceWorker.register('./sw.js'));
      await control.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),{},{timeout:20000});
      await control.reload();assert.equal(await control.locator('#offlineControl').textContent(),'Worker');
      try{await fixture.setOffline(true);await control.reload({timeout:15000});assert.equal(await control.locator('#offlineControl').textContent(),'Worker');}
      catch(error){console.log('OFFLINE CONTROL ALSO FAILED:',String(error));offlineIssues.push('CONTROL_FAILURE');}
    }finally{await fixture.setOffline(false);await fixture.close();}
  }

  // Serve the previous shipped shell, then switch the origin to the candidate.
  // This is a real Service Worker install -> waiting -> activation -> reload,
  // not merely a normalizeUser fixture.
  const upgrade=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'allow',acceptDownloads:true});
  const upgraded=await upgrade.newPage();
  const oldPath='/build/1.7.5/core.js';
  const workerBuild=page=>page.evaluate(async()=>{const worker=navigator.serviceWorker.controller;if(!worker)return null;return await new Promise(resolve=>{const channel=new MessageChannel(),timer=setTimeout(()=>resolve(null),3000);channel.port1.onmessage=e=>{clearTimeout(timer);resolve(e.data.build);};worker.postMessage({type:'GET_BUILD'},[channel.port2]);});});
  try{
    servePreviousRelease=true;await upgraded.goto(url);await loaded(upgraded);
    await upgraded.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),{},{timeout:20000});
    assert.equal(await workerBuild(upgraded),'1.7.5');
    await upgraded.evaluate(async path=>{const c=await import(path),u=c.defaultUser(),at='2026-10-12T10:00:00.000Z';u.episodes[1]={heard:true,rating:'plus',heardAt:at,listenCount:1,note:'Update-Prüfung',updatedAt:at};u.episodes[3]={heard:true,rating:'super',heardAt:at,listenCount:10,note:'FK-68 Notiz',updatedAt:at};u.history=[{id:'upgrade-event',nr:1,at},{id:'fk68-upgrade',nr:3,at}];u.playlists=[{id:'upgrade-list',name:'Update-Liste',description:'',episodeNrs:[1,2],createdAt:at,updatedAt:at,generated:false}];u.pinned=[1];u.settings.queue=[2];u.settings.preferredService='deezer';u.settings.profileSetupSeen=true;u.settings.tutorialCompleted=true;const backup=await import('/build/1.7.5/backup.js');await backup.applyImport(backup.parseBackupText(JSON.stringify({app:'die-fallkartei',version:'1.7.5',data:u})),'replace');},oldPath);
    servePreviousRelease=false;
    await upgraded.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update();});
    await upgraded.waitForFunction(async()=>Boolean((await navigator.serviceWorker.getRegistration())?.waiting),{},{timeout:25000});
    await upgraded.locator('#updateBanner').waitFor({state:'visible',timeout:25000});
    const navigation=upgraded.waitForNavigation({waitUntil:'domcontentloaded',timeout:25000});
    await upgraded.locator('#applyUpdate').click();await navigation;await loaded(upgraded);
    await upgraded.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),{},{timeout:20000});
    assert.equal(await workerBuild(upgraded),'1.8.0');
    assert.equal(await upgraded.evaluate(async path=>(await import(path)).APP_VERSION,corePath),'1.8.0');
    const migrated=await state(upgraded);
    assert.equal(migrated.episodes[1].note,'Update-Prüfung');assert.equal(migrated.episodes[1].rating,'plus');assert.deepEqual(migrated.history.map(x=>x.id).sort(),['fk68-upgrade','upgrade-event']);assert.equal(migrated.episodes[3].listenCount,10);
    assert.deepEqual(migrated.playlists[0].episodeNrs,[1,2]);assert.deepEqual(migrated.pinned,[1]);assert.deepEqual(migrated.settings.queue,[2]);assert.equal(migrated.settings.preferredService,'deezer');assert.equal(migrated.settings.appearance,'dark');
    console.log('PASS installed 1.7.5 to 1.8.0 update preserves local profile');
    // The upgrade schedules its release notes after startup. Wait explicitly,
    // acknowledge them in the real UI, and wait for the persisted seen marker.
    const releaseNotes=upgraded.locator('#whatsNewDialog');
    await releaseNotes.waitFor({state:'visible',timeout:15000});
    await releaseNotes.locator('header [data-close-dialog="whatsNewDialog"]').click();
    await releaseNotes.waitFor({state:'hidden'});
    await upgraded.waitForFunction(async path=>(await (await import(path)).dbGet((await import(path)).USER_KEY)).settings.lastVersionSeen==='1.8.0',corePath);
    await detail(upgraded,3);
    await upgraded.locator('[data-listen-row="fk68-upgrade"] .listen-history-content').click();
    await upgraded.locator('[data-listen-id="fk68-upgrade"]').click();
    await upgraded.locator('#confirmDialog').waitFor({state:'visible'});
    const warning=await upgraded.locator('#confirmText').textContent();
    assert.match(warning,/10 Hörvorgängen/);assert.match(warning,/1 datiert/);assert.match(warning,/9 ohne Datum/);
    await upgraded.locator('#confirmAccept').click();
    await upgraded.waitForFunction(async path=>(await (await import(path)).dbGet((await import(path)).USER_KEY)).episodes[3].listenCount===9,corePath);
    await upgraded.reload();await loaded(upgraded);
    const after=await state(upgraded);
    assert.equal(after.episodes[3].listenCount,9);assert.equal(after.episodes[3].heard,true);assert.equal(after.episodes[3].rating,'super');assert.equal(after.episodes[3].heardAt,null);assert.equal(after.episodes[3].note,'FK-68 Notiz');
    assert.deepEqual(after.history.map(x=>x.id),['upgrade-event']);
    const backupDownload=upgraded.waitForEvent('download');
    await upgraded.evaluate(async()=>{await (await import('/build/1.8.0/backup.js')).exportBackup({forceDownload:true});});
    const exported=JSON.parse(await readFile(await (await backupDownload).path(),'utf8'));
    assert.equal(exported.data.episodes[3].listenCount,9);assert.equal(exported.data.episodes[3].rating,'super');assert.equal(exported.data.episodes[3].heard,true);assert.equal(exported.data.episodes[3].heardAt,null);assert.deepEqual(exported.data.history.map(x=>x.id),['upgrade-event']);
    console.log('PASS FK-68 actual old-backup import, PWA upgrade, single dated deletion, reload and exported backup');
  }finally{servePreviousRelease=false;await upgrade.close();}

  // An actual legacy core module remains open while the new app migrates the same database.
  const migration=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  await migration.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
  const old=await migration.newPage();await old.goto(url+'test-blank');
  await old.evaluate(async()=>{const c=await import('/legacy-core.js');await c.loadUser();c.setRating(1,'plus');await c.saveUser(true);});
  const modern=await migration.newPage();await detail(modern,87);
  assert.equal((await state(modern)).episodes[1].rating,'plus');
  await rate(modern,87);
  await old.evaluate(async()=>{const c=await import('/legacy-core.js');c.setRating(88,'plus');await c.saveUser(true);});
  await modern.reload();await loaded(modern);
  assert.equal((await state(modern)).episodes[87].rating,'plus');
  await modern.evaluate(async path=>{const c=await import(path);await c.commitUserChange(()=>c.defaultUser(),{replace:true});},corePath);
  await old.evaluate(async()=>{const c=await import('/legacy-core.js');c.setRating(89,'plus');await c.saveUser(true);});
  await modern.reload();await loaded(modern);
  assert.equal(Object.keys((await state(modern)).episodes).length,0);
  console.log('PASS legacy writes cannot overwrite migration or resurrect reset data');
  await old.close();
  await modern.evaluate(async path=>{const c=await import(path);c.appState.user.playlists=[{id:'p',name:'Abend',description:'',episodeNrs:[1,4,50],createdAt:c.nowIso(),updatedAt:c.nowIso(),generated:false}];c.appState.user.settings.profileFavoriteNrs=[1,5,9];await c.saveUser(true);},corePath);
  const tabs=await Promise.all(Array.from({length:5},async()=>{const p=await migration.newPage();await p.goto(url);await loaded(p);return p;}));
  await Promise.all(tabs.map((p,i)=>p.evaluate(async({path,n})=>{const c=await import(path),lists=await import('/build/1.8.0/playlists.js');lists.addEpisodeToPlaylist('p',n);await c.flushUser();},{path:corePath,n:[2,3,6,7,8][i]})));
  assert.deepEqual((await state(modern)).playlists[0].episodeNrs.slice().sort((a,b)=>a-b),[1,2,3,4,6,7,8,50]);
  console.log('PASS five simultaneous playlist additions');
  await Promise.all(tabs.slice(0,2).map((p,i)=>p.evaluate(async({path,i})=>{const c=await import(path);c.appState.user.settings.profileFavoriteNrs[i]=[2,3][i];await c.saveUser(true);},{path:corePath,i})));
  assert.deepEqual((await state(modern)).settings.profileFavoriteNrs,[2,3,9]);
  console.log('PASS independent favorite slots');
  await Promise.all(tabs.slice(0,2).map(p=>rate(p,21)));
  assert.equal((await state(modern)).history.filter(x=>x.nr===21).length,1);
  await Promise.all(tabs.slice(0,2).map(p=>p.evaluate(async path=>{const c=await import(path);await c.addListen(21);await c.flushUser();},corePath)));
  assert.equal((await state(modern)).history.filter(x=>x.nr===21).length,3);
  console.log('PASS one initial hearing, two explicit repeats');
  await Promise.all(tabs.slice(0,2).map((p,i)=>p.evaluate(async({path,i})=>{const c=await import(path);await c.setNote(45,['Version A','Version B'][i],{baseNote:''});},{path:corePath,i})));
  assert.deepEqual(new Set((await state(modern)).settings.noteConflicts[45]),new Set(['Version A','Version B']));
  await detail(modern,45);
  await modern.locator('#noteConflictArea').getByText('Mehrere Notizfassungen vorhanden').waitFor();
  await modern.evaluate(async path=>{const c=await import(path);await c.resolveNoteConflict(45,'Version B');},corePath);
  const resolved=await state(modern);assert.equal(resolved.episodes[45].note,'Version B');assert.equal(resolved.settings.noteConflicts[45],undefined);
  console.log('PASS conflicting notes preserved and explicitly resolved');
  const failure=await migration.newPage();await detail(failure,46);
  const failed=await failure.evaluate(async path=>{
    const c=await import(path),original=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(value,key){if(key===c.USER_KEY)throw new DOMException('Test quota','QuotaExceededError');return original.apply(this,arguments);};
    try{await c.setRating(46,'plus');await c.flushUser();return false;}catch{return true;}finally{IDBObjectStore.prototype.put=original;}
  },corePath);
  assert.equal(failed,true);await failure.locator('#storageWarning').waitFor({state:'visible'});
  assert.equal((await state(failure)).episodes[46],undefined);
  await failure.evaluate(async path=>{const c=await import(path);c.appState.user.settings.preferredService='deezer';await c.saveUser(true);},corePath);
  await failure.reload();await loaded(failure);
  await failure.locator('#storageWarning').waitFor({state:'visible'});
  await failure.locator('#retryStorage').evaluate(e=>e.click());
  await failure.waitForFunction(async path=>{const c=await import(path);return (await c.dbGet(c.USER_KEY)).episodes[46]?.rating==='plus';},corePath);
  assert.equal((await state(failure)).episodes[46].rating,'plus');
  // Database commit precedes local cleanup. Wait for the user-visible operation
  // to finish before starting a separate test, not just for its first write.
  await failure.waitForFunction(async path=>(await import(path)).pendingRecovery().length===0,corePath);
  await failure.locator('#storageWarning').waitFor({state:'hidden'});
  console.log('PASS quota failure recovery after reload');
  await failure.evaluate(async path=>{const c=await import(path);await c.setRating(77,'plus');await c.flushUser();const original=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(value,key){if(key===c.USER_KEY)throw new DOMException('Test quota','QuotaExceededError');return original.apply(this,arguments);};try{await c.setRating(77,'super');await c.flushUser();}catch{}finally{IDBObjectStore.prototype.put=original;}await c.setRating(77,'minus');await c.flushUser();},corePath);
  assert.equal((await state(failure)).episodes[77].rating,'minus');
  assert.ok(await failure.evaluate(async path=>(await import(path)).pendingRecovery().some(d=>d.local.episodes[77]?.rating==='super'),corePath),'failed super draft exists before reload');
  await failure.reload();await loaded(failure);
  if(await failure.locator('#episodeDialog').isVisible()){await failure.locator('[data-close-dialog="episodeDialog"]').click();await failure.locator('#episodeDialog').waitFor({state:'hidden'});}
  assert.ok(await failure.evaluate(async path=>(await import(path)).pendingRecovery().some(d=>d.local.episodes[77]?.rating==='super'),corePath),'failed super draft exists after reload');
  await failure.locator('#retryStorage').click();
  try{await failure.locator('#confirmDialog').waitFor({state:'visible'});}catch(e){console.error('Recovery diagnostic',await failure.locator('#storageWarningMessage').textContent(),await failure.locator('#toast').textContent(),await failure.evaluate(async path=>({drafts:(await import(path)).pendingRecovery().length,rating:(await (await import(path)).dbGet((await import(path)).USER_KEY)).episodes[77]?.rating}),corePath));throw e;}assert.equal(await failure.locator('#confirmTitle').textContent(),'Neuere Änderungen vorhanden');
  assert.match(await failure.locator('#confirmText').textContent(),/Minus.*Super/s);
  await failure.locator('#confirmCancel').click();await failure.locator('#confirmDialog').waitFor({state:'hidden'});
  assert.equal((await state(failure)).episodes[77].rating,'minus');
  assert.ok(await failure.evaluate(async path=>(await import(path)).pendingRecovery().length,corePath));
  await failure.locator('#retryStorage').click();
  await failure.locator('#confirmDialog').waitFor({state:'visible'});await failure.locator('#confirmAccept').click();
  await failure.waitForFunction(async path=>(await import(path)).pendingRecovery().length===0,corePath);
  assert.equal((await state(failure)).episodes[77].rating,'minus');
  console.log('PASS stale recovery displays both ratings, preserves newer rating and draft until explicit discard');
  await failure.evaluate(async path=>{const c=await import(path);await c.setNote(1,'old one');await c.setNote(2,'old two');const base=structuredClone(c.appState.user),local=structuredClone(base);local.episodes[1].note='draft one';local.episodes[2].note='independent two';const key='fallkartei-v2-unsaved:mixed-fixture';const epoch=await c.dbGet('userWriteEpochV2')||0;localStorage.setItem(key,JSON.stringify({epoch,base,local}));await c.setNote(1,'newer one');},corePath);
  await failure.reload();await loaded(failure);
  if(await failure.locator('#episodeDialog').isVisible()){await failure.locator('[data-close-dialog="episodeDialog"]').click();await failure.locator('#episodeDialog').waitFor({state:'hidden'});}
  await failure.locator('#retryStorage').click();await failure.locator('#confirmDialog').waitFor({state:'visible'});
  assert.match(await failure.locator('#confirmText').textContent(),/konfliktfreie Änderungsfelder wurden bereits gespeichert/);
  assert.match(await failure.locator('#confirmText').textContent(),/newer one.*draft one/s);
  let mixed=await state(failure);assert.equal(mixed.episodes[1].note,'newer one');assert.equal(mixed.episodes[2].note,'independent two');
  const residual=await failure.evaluate(async path=>(await import(path)).pendingRecovery(),corePath);
  assert.equal(residual.length,1);assert.equal(residual[0].base.episodes[2].note,residual[0].local.episodes[2].note);
  await failure.locator('#confirmCancel').click();await failure.locator('#confirmDialog').waitFor({state:'hidden'});
  const later=await migration.newPage();await detail(later,2);await later.evaluate(async path=>{await (await import(path)).setNote(2,'newer two');},corePath);
  await failure.locator('#retryStorage').click();await failure.locator('#confirmDialog').waitFor({state:'visible'});await failure.locator('#confirmAccept').click();
  await failure.waitForFunction(async path=>(await import(path)).pendingRecovery().length===0,corePath);
  mixed=await state(failure);assert.equal(mixed.episodes[1].note,'newer one');assert.equal(mixed.episodes[2].note,'newer two');await later.close();
  console.log('PASS mixed recovery retains safe fields and discards only the remaining conflict');
  // Fail the write of the active profile during recovery. The complete draft must remain.
  await failure.evaluate(async path=>{const c=await import(path);await c.setNote(10,'base 10');await c.setNote(11,'base 11');const base=structuredClone(c.appState.user),local=structuredClone(base);local.episodes[10].note='draft 10';local.episodes[11].note='draft 11';localStorage.setItem('fallkartei-v2-unsaved:abort-mixed',JSON.stringify({epoch:await c.dbGet('userWriteEpochV2')||0,base,local}));await c.setNote(10,'new 10');},corePath);
  const failedRecovery=await failure.evaluate(async path=>{const c=await import(path),original=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(value,key){if(key===c.USER_KEY)throw new DOMException('Recovery interrupted','QuotaExceededError');return original.apply(this,arguments);};try{await c.retryPendingRecovery();return false;}catch{return true;}finally{IDBObjectStore.prototype.put=original;}},corePath);
  assert.equal(failedRecovery,true);
  let interrupted=await state(failure);assert.equal(interrupted.episodes[10].note,'new 10');assert.equal(interrupted.episodes[11].note,'base 11');
  assert.equal(await failure.evaluate(async path=>(await import(path)).pendingRecovery().length,corePath),1);
  await failure.reload();await loaded(failure);
  await failure.locator('#retryStorage').click();await failure.locator('#confirmDialog').waitFor({state:'visible'});await failure.locator('#confirmCancel').click();await failure.locator('#confirmDialog').waitFor({state:'hidden'});
  interrupted=await state(failure);assert.equal(interrupted.episodes[10].note,'new 10');assert.equal(interrupted.episodes[11].note,'draft 11');
  await failure.reload();await loaded(failure);
  await failure.locator('#retryStorage').click();await failure.locator('#confirmDialog').waitFor({state:'visible'});await failure.locator('#confirmAccept').click();
  await failure.waitForFunction(async path=>(await import(path)).pendingRecovery().length===0,corePath);
  assert.equal((await state(failure)).episodes[11].note,'draft 11');
  console.log('PASS failed partial recovery retains complete draft and survives reload');
  // Simultaneous recovery of one draft from independent tabs must never erase the
  // conflict or lose the committed independent edit.
  await failure.evaluate(async path=>{const c=await import(path);await c.setNote(12,'base 12');await c.setNote(13,'base 13');const base=structuredClone(c.appState.user),local=structuredClone(base);local.episodes[12].note='draft 12';local.episodes[13].note='draft 13';localStorage.setItem('fallkartei-v2-unsaved:parallel-mixed',JSON.stringify({epoch:await c.dbGet('userWriteEpochV2')||0,base,local}));await c.setNote(12,'new 12');},corePath);
  const parallel=await migration.newPage();await parallel.goto(url);await loaded(parallel);
  await Promise.all([failure,parallel].map(p=>p.evaluate(async path=>{try{await (await import(path)).retryPendingRecovery();}catch{}},corePath)));
  let both=await state(failure);assert.equal(both.episodes[12].note,'new 12');assert.equal(both.episodes[13].note,'draft 13');
  const pending=await failure.evaluate(async path=>(await import(path)).pendingRecovery(),corePath);assert.equal(pending.length,1);assert.equal(pending[0].local.episodes[12].note,'draft 12');
  await failure.evaluate(async path=>{const c=await import(path);for(const d of c.pendingRecovery())await c.discardRecoveryDraft(d);},corePath);
  await parallel.close();
  console.log('PASS two tabs recovering the same mixed draft preserve both outcomes');
  // LocalStorage can fail after IndexedDB already committed safe fields. A
  // persisted receipt must prevent replay even if a newer value equals the old base.
  await failure.evaluate(async path=>{const c=await import(path);await c.setNote(14,'base 14');await c.setNote(15,'base 15');const base=structuredClone(c.appState.user),local=structuredClone(base);local.episodes[14].note='draft 14';local.episodes[15].note='draft 15';localStorage.setItem('fallkartei-v2-unsaved:receipt-test',JSON.stringify({epoch:await c.dbGet('userWriteEpochV2')||0,base,local}));await c.setNote(14,'new 14');},corePath);
  const localFailure=await failure.evaluate(async path=>{const c=await import(path),original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='fallkartei-v2-unsaved:receipt-test')throw new DOMException('Draft narrowing failed','QuotaExceededError');return original.apply(this,arguments);};try{await c.retryPendingRecovery();return false;}catch{return true;}finally{Storage.prototype.setItem=original;}},corePath);
  assert.equal(localFailure,true);assert.equal((await state(failure)).episodes[15].note,'draft 15');
  await failure.evaluate(async path=>{await (await import(path)).setNote(15,'base 15');},corePath);
  await failure.reload();await loaded(failure);
  // FK-70: export after durable partial recovery and subsequent edit, before retry.
  await failure.locator('#emergencyBackup').click();
  await failure.locator('#emergencyExportDialog').waitFor({state:'visible'});
  assert.equal(await failure.locator('[data-recovery-download]').count(),2);
  const freshExportTab=await migration.newPage();await detail(freshExportTab,15);
  await freshExportTab.evaluate(async path=>{await (await import(path)).setNote(15,'new after dialog');},corePath);
  await freshExportTab.close();
  const recoveryData=[];
  for(const kind of ['saved','residual']){
    const [download]=await Promise.all([failure.waitForEvent('download'),failure.locator('[data-recovery-download="'+kind+'"]').click()]);
    recoveryData.push(JSON.parse(await readFile(await download.path(),'utf8')));
  }
  await failure.locator('#emergencyExportDialog header [data-close-dialog="emergencyExportDialog"]').click();
  assert.equal(recoveryData.find(x=>x.recovery.kind==='saved').data.episodes[15].note,'new after dialog');
  const residualExport=recoveryData.find(x=>x.recovery.kind==='residual');
  assert.equal(residualExport.data.episodes[15].note,'new after dialog');
  assert.equal(residualExport.data.episodes[14].note,'draft 14');
  assert.ok(!residualExport.recovery.fields.includes('episodes.15.note'));
  assert.equal((await state(failure)).episodes[15].note,'new after dialog');
  console.log('PASS FK-70 receipt-aware emergency export preserves newer edit');
  // Restore the original ABA fixture: a later legitimate value equals the
  // old draft base. The durable receipt must still prevent replay.
  await failure.evaluate(async path=>{const c=await import(path);await c.syncUser();await c.setNote(15,'base 15');},corePath);
  assert.equal((await state(failure)).episodes[15].note,'base 15');
  await failure.locator('#retryStorage').click();await failure.locator('#confirmDialog').waitFor({state:'visible'});
  assert.match(await failure.locator('#confirmText').textContent(),/new 14.*draft 14/s);
  assert.equal((await state(failure)).episodes[15].note,'base 15');
  await failure.locator('#confirmAccept').click();await failure.waitForFunction(async path=>(await import(path)).pendingRecovery().length===0,corePath);
  assert.equal((await state(failure)).episodes[15].note,'base 15');
  console.log('PASS durable recovery receipt prevents replay after failed draft narrowing');
  // FK-77: an open residual choice must disappear when a later commit
  // fulfills the last held field; clicking the old button must not download.
  await failure.evaluate(async path=>{const c=await import(path);await c.setNote(14,'base 77');const base=structuredClone(c.appState.user),local=structuredClone(base);local.episodes[14].note='draft 77';localStorage.setItem('fallkartei-v2-unsaved:converged77',JSON.stringify({epoch:await c.dbGet('userWriteEpochV2')||0,base,local}));await c.setNote(14,'new 77');try{await c.retryPendingRecovery();}catch(e){if(e.name!=='RecoveryConflictError')throw e;}},corePath);
  await failure.reload();await loaded(failure);await failure.locator('#emergencyBackup').click();
  await failure.locator('[data-recovery-download="residual"]').waitFor({state:'visible'});
  const converged=await migration.newPage();await detail(converged,14);
  await converged.evaluate(async path=>{await (await import(path)).setNote(14,'draft 77');},corePath);await converged.close();
  let residualDownloads=0;const countDownload=()=>residualDownloads++;failure.on('download',countDownload);
  await failure.locator('[data-recovery-download="residual"]').click();
  await failure.locator('[data-recovery-download="residual"]').waitFor({state:'detached'});
  assert.equal(residualDownloads,0);failure.off('download',countDownload);
  assert.equal(await failure.locator('[data-recovery-download="saved"]').count(),1);
  await failure.locator('#emergencyExportDialog header [data-close-dialog="emergencyExportDialog"]').click();
  await failure.evaluate(async path=>{await (await import(path)).retryPendingRecovery();},corePath);
  assert.equal((await state(failure)).episodes[14].note,'draft 77');
  console.log('PASS FK-77 converged residual omitted at download');
  // FK-65/FK-67: conflicting descriptions must both be fully visible.
  await failure.evaluate(async path=>{const c=await import(path),at=new Date().toISOString();
    await c.commitUserChange(u=>{u.playlists=[{id:'fk67',name:'Abend',description:'Original',episodeNrs:[1,2],createdAt:at,updatedAt:at,generated:false}];return u;});
    const base=structuredClone(c.appState.user),local=structuredClone(base);
    local.playlists[0].description='Entwurf FK-67 vollständig';
    localStorage.setItem('fallkartei-v2-unsaved:fk67-test',JSON.stringify({epoch:await c.dbGet('userWriteEpochV2')||0,base,local}));
    await c.commitUserChange(u=>{u.playlists[0].description='Gespeichert FK-67 vollständig';return u;});
  },corePath);
  await failure.reload();await loaded(failure);await failure.locator('#retryStorage').click();
  await failure.locator('#confirmDialog').waitFor({state:'visible'});
  const conflictDescription=await failure.locator('#confirmText').textContent();
  assert.match(conflictDescription,/Gespeichert FK-67 vollständig/);assert.match(conflictDescription,/Entwurf FK-67 vollständig/);
  await failure.locator('#confirmAccept').click();
  await failure.waitForFunction(async path=>(await import(path)).pendingRecovery().length===0,corePath);
  assert.equal((await state(failure)).playlists[0].description,'Gespeichert FK-67 vollständig');
  console.log('PASS FK-65/FK-67 full playlist descriptions and safe discard');
  // Simulate interrupted removal after explicit discard and verify that the
  // leftover LocalStorage entry can never apply an already discarded change.
  await failure.evaluate(async path=>{const c=await import(path);await c.setNote(16,'base 16');const base=structuredClone(c.appState.user),local=structuredClone(base);local.episodes[16].note='draft 16';localStorage.setItem('fallkartei-v2-unsaved:discard-receipt',JSON.stringify({epoch:await c.dbGet('userWriteEpochV2')||0,base,local}));await c.setNote(16,'new 16');try{await c.retryPendingRecovery();}catch{}const d=c.pendingRecovery()[0],original=Storage.prototype.removeItem;Storage.prototype.removeItem=function(key){if(key===d.key)throw new DOMException('Removal interrupted','QuotaExceededError');return original.apply(this,arguments);};try{await c.discardRecoveryDraft(d);}finally{Storage.prototype.removeItem=original;}await c.setNote(16,'base 16');},corePath);
  await failure.reload();await loaded(failure);await failure.locator('#retryStorage').click();
  await failure.waitForFunction(async path=>(await import(path)).pendingRecovery().length===0,corePath);
  assert.equal((await state(failure)).episodes[16].note,'base 16');
  console.log('PASS interrupted explicit discard cannot resurrect discarded draft');



  const atomic=await migration.newPage();await atomic.goto(url);await loaded(atomic);
  for(const mode of ['reset','replace','merge']){
    const outcome=await atomic.evaluate(async({path,mode})=>{
      const c=await import(path),backup=await import('/build/1.8.0/backup.js');
      await c.commitUserChange(()=>{const u=c.defaultUser();for(let n=1;n<=65;n++)u.episodes[n]={heard:true,rating:'plus',heardAt:'2026-01-01T00:00:00.000Z',listenCount:1,note:''};u.settings.preferredService='deezer';u.playlists=[{id:'atomic-list',name:'Abend',episodeNrs:[1,2],createdAt:c.nowIso(),updatedAt:c.nowIso()}];return u;},{replace:true});
      const original=IDBObjectStore.prototype.put;let rejected=false;
      IDBObjectStore.prototype.put=function(value,key){if(key===c.USER_KEY)throw new DOMException('Test atomic failure','UnknownError');return original.apply(this,arguments);};
      try{if(mode==='reset')await c.commitUserChange(()=>c.defaultUser(),{replace:true});else{const u=c.defaultUser();u.episodes[80]={heard:true,rating:'plus',heardAt:'2026-01-01T00:00:00.000Z',listenCount:1,note:''};await backup.applyImport(backup.parseBackupText(JSON.stringify({app:'die-fallkartei',data:u})),mode);}}catch{rejected=true;}finally{IDBObjectStore.prototype.put=original;}
      const active=Object.keys(c.appState.user.episodes).length;c.appState.user.settings.preferredService='spotify';await c.saveUser(true);
      const stored=await c.dbGet(c.USER_KEY);return {rejected,active,count:Object.keys(stored.episodes).length,history:stored.history.length,list:stored.playlists[0]?.id};
    },{path:corePath,mode});
    assert.deepEqual(outcome,{rejected:true,active:65,count:65,history:65,list:'atomic-list'},mode);
    await atomic.reload();await loaded(atomic);assert.equal(Object.keys((await state(atomic)).episodes).length,65);
  }
  console.log('PASS failed reset and imports cannot leak into subsequent saves');
  const aborted=await atomic.evaluate(async path=>{const c=await import(path),backup=await import('/build/1.8.0/backup.js'),original=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(value,key){if(key===c.USER_KEY){const request=original.apply(this,arguments);this.transaction.abort();return request;}return original.apply(this,arguments);};try{await backup.applyImport(backup.parseBackupText(JSON.stringify({app:'die-fallkartei',data:c.defaultUser()})),'replace');return false;}catch(e){return Boolean(e?.message);}finally{IDBObjectStore.prototype.put=original;}},corePath);
  assert.equal(aborted,true);assert.equal(Object.keys((await state(atomic)).episodes).length,65);console.log('PASS explicit abort rejects with a readable error and retains data');
  await atomic.evaluate(async path=>{const c=await import(path);await c.commitUserChange(u=>{u.episodes[23]={heard:false,rating:null,heardAt:null,listenCount:0,note:'A',updatedAt:c.nowIso()};u.settings.noteConflicts[23]=['A','B'];return u;});},corePath);
  const stale=await atomic.evaluate(async path=>(await import(path)).noteConflictRevision(23),corePath);
  const other=await migration.newPage();await detail(other,23);await other.evaluate(async path=>{const c=await import(path);await c.setNote(23,'Newer',{baseNote:'A'});},corePath);
  const rejectedChoice=await atomic.evaluate(async({path,stale})=>{try{await (await import(path)).resolveNoteConflict(23,'A',stale);return false;}catch{return true;}},{path:corePath,stale});
  assert.equal(rejectedChoice,true);const notes=await state(atomic);assert.equal(notes.episodes[23].note,'Newer');assert.ok(notes.settings.noteConflicts[23].includes('Newer'));
  console.log('PASS stale note resolution preserves newer text');
  await migration.close();

  // A correct version comment with truncated bytes must not install a worker.
  const damaged=await browser.newContext({serviceWorkers:'allow'});
  const q=await damaged.newPage();await q.goto(url+'test-blank');
  corrupt='/build/1.8.0/app-controller.js';
  const rejected=await q.evaluate(async()=>{
    const r=await navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}),w=r.installing;
    if(!w)return !r.active&&!r.waiting;
    return new Promise(resolve=>{const check=()=>{if(w.state==='redundant')resolve(true);else if(['installed','activated'].includes(w.state))resolve(false);};w.addEventListener('statechange',check);check();setTimeout(()=>resolve(false),15000);});
  });
  assert.equal(rejected,true);corrupt='';
  console.log('PASS truncated JavaScript rejected before activation');
  await damaged.close();
  const sameVersion=await browser.newContext({serviceWorkers:'allow'}),same=await sameVersion.newPage();
  try{
    serveAudit74=true;
    await same.goto(url);await loaded(same);
    await same.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
    assert.equal(await same.locator('#savingStatus').count(),0);
    serveAudit74=false;corrupt='/build/1.8.0/backup.js';
    const failed=await same.evaluate(async()=>{
      const registration=await navigator.serviceWorker.getRegistration();
      const check=new Promise(resolve=>{
        registration.addEventListener('updatefound',()=>{
          const worker=registration.installing;
          const state=()=>{if(['redundant','installed'].includes(worker.state))resolve(worker.state);};
          worker.addEventListener('statechange',state);
          state();
        },{once:true});
        setTimeout(()=>resolve('timeout'),12000);
      });
      await registration.update();
      return check;
    });
    assert.equal(failed,'redundant');
    networkUnavailable=true;
    await same.reload();await loaded(same);
    assert.equal(await same.locator('#savingStatus').count(),0);
    assert.equal(await workerBuild(same),'1.8.0');
    networkUnavailable=false;corrupt='';
    await same.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update();});
    await same.locator('#updateBanner').waitFor({state:'visible',timeout:25000});
    await same.locator('#applyUpdate').click();
    await same.locator('#savingStatus').waitFor({state:'attached',timeout:25000});
    await loaded(same);
    assert.equal(await workerBuild(same),'1.8.0');
    console.log('PASS failed same-version update preserves installed 1.8.0 cache and corrected retry activates');
  }finally{serveAudit74=false;corrupt='';networkUnavailable=false;await sameVersion.close();}
  if(offlineIssues.length&&!offlineIssues.includes('CONTROL_FAILURE'))throw Error('App offline reload failed but independent control worked: '+offlineIssues.join(' '));
  if(offlineIssues.includes('CONTROL_FAILURE'))console.log('LIMITATION: browser-level offline reload fails for both app and independent minimal service-worker fixture; origin outage test passed.');
}finally{await browser.close();await new Promise(r=>server.close(r));}
