import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';

const contract=JSON.parse(await readFile(new URL('../tests/reference-contract-v1.json',import.meta.url)));
const scenario=id=>contract.cases.find(item=>item.id===id);
const backupPath='/build/1.8.1/backup.js';
const at='2026-10-12T10:00:00.000Z';
const asBackup=data=>({app:'die-fallkartei',version:data.version||'1.8.0',data});
const hearing=user=>[user.episodes[1].listenCount,user.history.filter(e=>e.nr===1).length,user.episodes[1].rating];
const personal=user=>{
  const {lastBackupAt,lastBackupActivityCount,backupReminderDismissedAt,...settings}=user.settings;
  return {episodes:user.episodes,history:user.history,playlists:user.playlists,pinned:user.pinned,settings};
};

export async function testBackupIntegrity({browser,url,corePath,loaded,detail,state,engine}){
  const output='qa-screenshots/'+engine+'-backup';
  await mkdir(output,{recursive:true});
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',acceptDownloads:true});
  // This suite tests persistence, not third-party availability. Respond
  // deterministically to catalog/artwork requests with normal CORS HTTP
  // responses, rather than WebKit's synthetic access-control page errors.
  await context.route('**/*',route=>{
    const address=route.request().url();
    if(address.startsWith(url))return route.continue();
    if(address.startsWith('https://itunes.apple.com/lookup?'))
      return route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{"results":[]}'});
    if(address.startsWith('https://dreimetadaten.de/data/'))
      return route.fulfill({status:503,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{}'});
    return route.abort();
  });
  // WebKit can report a pageerror for a cross-origin intercepted fetch
  // before the route's CORS response is delivered. Keep this persistence
  // suite independent of external APIs at the fetch boundary, including
  // reloads and fresh documents. All same-origin requests remain real.
  await context.addInitScript(()=>{
    const actualFetch=window.fetch.bind(window);
    window.qaExternalMetadataCalls=0;
    window.fetch=function(input,init){
      const address=new URL(typeof input==='string'||input instanceof URL?String(input):input.url,location.href);
      const artwork=address.origin==='https://itunes.apple.com'&&address.pathname==='/lookup';
      const metadata=address.origin==='https://dreimetadaten.de'&&address.pathname.startsWith('/data/');
      if(!artwork&&!metadata)return actualFetch(input,init);
      window.qaExternalMetadataCalls++;
      const signal=init?.signal||(input instanceof Request?input.signal:null);
      if(signal?.aborted)return Promise.reject(signal.reason||new DOMException('Aborted','AbortError'));
      return Promise.resolve(new Response(artwork?'{"results":[]}':'{}',{
        status:artwork?200:503,headers:{'content-type':'application/json'}
      }));
    };
  });
  const a=await context.newPage(),b=await context.newPage(),lockTab=await context.newPage();
  const pageErrors=[];
  for(const page of [a,b])page.on('pageerror',error=>pageErrors.push(error.message));
  const open=async(page,hash='settings')=>{
    await page.goto(url+'test-blank');
    await page.goto(url+'#'+hash);
    await loaded(page);
  };
  const navSettings=page=>page.locator('.bottom-nav [data-go=settings]').click();
  const message=async(page,text)=>{
    try{await page.locator('#toast').filter({hasText:text}).waitFor({state:'visible',timeout:10000});}
    catch(error){throw new Error('Expected '+text+', saw '+await page.locator('#toast').textContent(),{cause:error});}
  };
  const readDownload=async(page,button,label)=>{
    const [download]=await Promise.all([page.waitForEvent('download'),button.click()]);
    const path=output+'/'+label+'.json';
    await download.saveAs(path);
    return {file:JSON.parse(await readFile(path,'utf8')),name:download.suggestedFilename()};
  };
  const download=async(page,label)=>(await readDownload(page,page.locator('#exportBackup'),label)).file;
  const preview=async(page,file)=>{
    await page.locator('#backupFile').setInputFiles({name:'qa-backup.json',mimeType:'application/json',buffer:Buffer.from(typeof file==='string'?file:JSON.stringify(file))});
  };
  const merge=async(page,data)=>{
    await preview(page,asBackup(data));
    await page.locator('[data-import-mode=merge]').click();
    await message(page,'Backup wurde zusammengeführt.');
  };
  const seed=async(data)=>{
    await open(a);
    await a.evaluate(async({corePath,backupPath,data})=>{
      const c=await import(corePath),backup=await import(backupPath);
      const candidate=backup.parseBackupText(JSON.stringify({app:'die-fallkartei',data}));
      Object.assign(candidate.user.settings,{profileSetupSeen:true,tutorialCompleted:true,lastVersionSeen:'1.8.1'});
      await backup.applyImport(candidate,'replace');
    },{corePath,backupPath,data});
    await open(a);
  };
  const epoch=page=>page.evaluate(async path=>(await import(path)).dbGet('userWriteEpochV2'),corePath);
  const beginLock=async()=>{
    await lockTab.goto(url+'test-blank');
    await lockTab.evaluate(async path=>{
      const c=await import(path),db=await c.openDB();
      const tx=db.transaction(c.STORE_NAME,'readwrite'),store=tx.objectStore(c.STORE_NAME);
      window.holdBackupLock=true;
      window.backupLockDone=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});
      await new Promise((resolve,reject)=>{
        function pump(){
          const request=store.get(c.USER_KEY);
          request.onerror=()=>reject(request.error);
          request.onsuccess=()=>{resolve();if(window.holdBackupLock)pump();};
        }
        pump();
      });
    },corePath);
  };
  const releaseLock=()=>lockTab.evaluate(async()=>{window.holdBackupLock=false;await window.backupLockDone;});
  // Catalog refreshes use the same object store, but must never satisfy
  // a barrier intended for a personal-data transaction.
  const arm=page=>page.evaluate(async path=>{
    const {USER_KEY}=await import(path);
    const original=IDBObjectStore.prototype.get;
    window.backupOriginalGet=original;
    window.backupWrites=0;
    const observed=new WeakSet();
    IDBObjectStore.prototype.get=function(key){
      const request=original.call(this,key);
      const tx=this.transaction;
      if(key===USER_KEY&&tx.mode==='readwrite'&&!observed.has(tx)){
        observed.add(tx);window.backupWrites++;
      }
      return request;
    };
  },corePath);
  const queued=(page,n=1)=>page.waitForFunction(count=>window.backupWrites>=count,n);
  const disarm=page=>page.evaluate(()=>{IDBObjectStore.prototype.get=window.backupOriginalGet;});
  // Only abort a real readwrite transaction accessing the saved user.
  // A concurrent catalog-cache write is allowed to finish normally.
  const abortNext=async(page,selector)=>{
    await page.evaluate(async({corePath,selector})=>{
      const c=await import(corePath),original=IDBObjectStore.prototype.get;
      window.backupAbortCount=0;
      IDBObjectStore.prototype.get=function(key){
        const request=original.call(this,key);
        const tx=this.transaction;
        if(key===c.USER_KEY&&tx.mode==='readwrite'){
          IDBObjectStore.prototype.get=original;
          tx.addEventListener('abort',()=>{window.backupAbortCount++;},{once:true});
          queueMicrotask(()=>tx.abort());
        }
        return request;
      };
      // Prove unrelated cache writes do not consume the fault injection.
      await c.dbSet('qa-catalog-write-probe',{ok:true});
      await c.dbDelete('qa-catalog-write-probe');
      // Dispatch in the same page, without switching focus and queuing an
      // unrelated profile synchronization just before the tested operation.
      document.querySelector(selector).click();
    },{corePath,selector});
    await page.waitForFunction(()=>window.backupAbortCount===1);
  };
  try{
    const historical=scenario('FK-13-backup-merge-historical');
    const {left,right}=historical.initial;
    await seed({...left,
      playlists:[{id:'full',name:'QA-Liste',description:'Reihenfolge',episodeNrs:[3,1,2],createdAt:at,updatedAt:at}],
      pinned:[2,1],settings:{preferredService:'deezer',preferredServiceOnly:true,appearance:'light',reducedMotion:true,
        episodeView:'detailed',profileName:'QA-Testprofil',profileFavoriteNrs:[2,0,1],queue:[3,2],
        hiddenRecommendations:[4],snoozedRecommendations:{5:'2099-01-01'},featureFeedback:{archive:2},filters:{author:'André Marx'}},
    });
    await merge(a,right);
    await open(a);
    const merged=await download(a,'FK13-merged-after-reload');
    assert.deepEqual(hearing(merged.data),[12,3,'super']);
    assert.deepEqual(merged.data.history.map(item=>item.id).sort(),historical.expected.ids);
    await merge(a,right);
    assert.deepEqual(hearing(await state(a)),[12,3,'super']);
    const preReplace=await state(a);
    await preview(a,merged);
    const automatic=await readDownload(a,a.locator('[data-import-mode=replace]'),'automatic-before-replacement');
    assert.deepEqual(personal(automatic.file.data),personal(preReplace));
    await message(a,'Backup ersetzt aktuellen Stand.');
    await open(a);
    assert.deepEqual(personal((await download(a,'roundtrip-replacement')).data),personal(merged.data));
    const previous=await readDownload(a,a.locator('#exportRecoveryData'),'recovery-before-replacement');
    assert.equal(previous.file.recovery.kind,'previous');
    assert.deepEqual(personal(previous.file.data),personal(preReplace));
    const beforeCollision=await state(a);
    const collision={episodes:{},history:[{...left.history[0],at:'2026-10-14T12:00:00.000Z'}]};
    await preview(a,asBackup(collision));
    await a.locator('[data-import-mode=merge]').click();
    await message(a,'Dieselbe Hörtermin-ID enthält unterschiedliche Daten');
    assert.deepEqual(await state(a),beforeCollision);
    await a.locator('#importDialog [data-close-dialog=importDialog]').first().click();
    for(const invalid of ['{"app":','{"app":"unrelated","data":{"episodes":{}}}']){
      await preview(a,invalid);
      await a.locator('#toast[data-type=error]').waitFor();
      assert.equal(await a.locator('#importDialog').isVisible(),false);
      assert.deepEqual(await state(a),beforeCollision);
    }
    await seed(right);
    await merge(a,left);
    assert.deepEqual(hearing((await download(a,'FK13-reverse')).data),[12,3,'super']);
    console.log('PASS FK-13 audit backups, both orders, repeat, malformed/colliding input, automatic snapshot and personal-data round trip');

    const notes=scenario('FK-81-backup-merge-unresolved-notes');
    await seed(notes.initial.left);
    await merge(a,notes.initial.empty);
    assert.deepEqual((await download(a,'FK81-after-empty-175')).data.settings.noteConflicts[1],notes.expected.afterEmpty);
    await merge(a,notes.initial.right);
    await merge(a,notes.initial.right);
    await open(a);
    const allNotes=await download(a,'FK81-all-unresolved');
    assert.deepEqual(allNotes.data.settings.noteConflicts[1],notes.expected.afterMerge);
    assert.equal(allNotes.data.episodes[1].note,notes.expected.active);
    await detail(a,1);
    await a.locator('.note-conflict > div').filter({hasText:'Fassung A'}).getByRole('button').click();
    await a.locator('#confirmAccept').click();
    await a.locator('.note-conflict').waitFor({state:'detached'});
    await open(a);
    const resolved=await download(a,'FK81-resolved');
    assert.equal(resolved.data.episodes[1].note,notes.expected.afterResolution);
    assert.deepEqual(resolved.data.settings.noteConflicts,{});
    await preview(a,asBackup(notes.initial.right));
    const beforeNotesReplace=await readDownload(a,a.locator('[data-import-mode=replace]'),'FK81-before-replacement');
    assert.equal(beforeNotesReplace.file.data.episodes[1].note,notes.expected.afterResolution);
    await message(a,'Backup ersetzt aktuellen Stand.');
    assert.deepEqual((await download(a,'FK81-intentional-replacement')).data.settings.noteConflicts[1],notes.expected.afterReplace);
    console.log('PASS FK-81 legacy empty merge, distinct alternatives, repeat, explicit resolution and intentional replacement');

    await seed(left);
    await open(b);
    await a.evaluate(()=>{
      Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});
      Object.defineProperty(navigator,'share',{configurable:true,value:async({files})=>{
        window.backupShared=JSON.parse(await files[0].text());
        return new Promise((resolve,reject)=>{window.failBackupShare=reject;});
      }});
    });
    let staleDownloads=0;
    a.on('download',()=>staleDownloads++);
    await a.locator('#exportBackup').click();
    await a.waitForFunction(()=>Boolean(window.failBackupShare));
    assert.deepEqual(hearing((await a.evaluate(()=>window.backupShared)).data),[11,2,'super']);
    await preview(b,asBackup({episodes:{3:{note:'Neues Profil'}}}));
    await readDownload(b,b.locator('[data-import-mode=replace]'),'FK82-before-replacing-old-profile');
    await message(b,'Backup ersetzt aktuellen Stand.');
    const current=await state(b);
    await a.evaluate(()=>window.failBackupShare(new DOMException('Native handoff failed','NotAllowedError')));
    await message(a,'Lade neu, bevor du ein Backup exportierst.');
    await a.locator('#exportBackup').click();
    await message(a,'Lade neu, bevor du ein Backup exportierst.');
    await preview(a,asBackup(right));
    await a.locator('[data-import-mode=replace]').click();
    await message(a,'Lade neu, bevor du ein Backup exportierst.');
    assert.equal(staleDownloads,0);
    assert.deepEqual(await state(b),current);
    await open(a);
    const fresh=await download(a,'FK82-current-only');
    assert.deepEqual(Object.keys(fresh.data.episodes),['3']);
    const recovery=await readDownload(a,a.locator('#exportRecoveryData'),'FK82-labelled-previous');
    assert.equal(recovery.file.recovery.kind,'previous');
    assert.deepEqual(Object.keys(recovery.file.data.episodes),['1']);

    // The export starts while a different tab's reset is already queued.
    // Neither transaction can run until the real IndexedDB lock is released.
    const oldEpoch=await epoch(a);
    await beginLock();
    await arm(a);await arm(b);
    const beforeQueuedDownload=staleDownloads;
    try{
      await b.evaluate(async path=>{
        const c=await import(path);
        window.queuedReset=c.commitUserChange(()=>c.defaultUser(),{replace:true});
      },corePath);
      await queued(b);
      await a.locator('#exportBackup').dispatchEvent('click');
      await queued(a);
    }finally{await releaseLock();}
    await b.evaluate(()=>window.queuedReset);
    await message(a,/Lade neu, bevor du (ein Backup exportierst|weiterarbeitest)/);
    assert.equal(staleDownloads,beforeQueuedDownload);
    assert.equal(await epoch(b),oldEpoch+1);
    await disarm(a);await disarm(b);
    await navSettings(b);
    const resetCopy=await readDownload(b,b.locator('#exportRecoveryData'),'FK82-labelled-reset-copy');
    assert.equal(resetCopy.file.recovery.kind,'previous');
    assert.deepEqual(Object.keys(resetCopy.file.data.episodes),['3']);

    // Aborting a consistent read must never trigger the normal JSON download.
    await open(a);
    await abortNext(a,'#exportBackup');
    await message(a,'Backup konnte nicht erstellt werden.');
    assert.equal(await a.evaluate(()=>window.backupAbortCount),1);
    assert.equal(staleDownloads,beforeQueuedDownload);
    assert.deepEqual((await state(a)).episodes,{});
    assert.equal((await state(a)).settings.lastBackupAt,null);
    await a.evaluate(()=>{
      Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});
      Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{window.backupCanceled=true;throw new DOMException('User canceled','AbortError');}});
    });
    await a.locator('#exportBackup').click();
    await a.waitForFunction(()=>window.backupCanceled);
    assert.equal(staleDownloads,beforeQueuedDownload);
    assert.equal((await state(a)).settings.lastBackupAt,null);

    // A successful share should count the contents of that exact snapshot.
    await open(a);
    await open(b);
    await a.evaluate(()=>{
      Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});
      Object.defineProperty(navigator,'share',{configurable:true,value:async({files})=>{
        window.backupShared=JSON.parse(await files[0].text());
        return new Promise(resolve=>{window.finishBackupShare=resolve;});
      }});
    });
    await a.locator('#exportBackup').click();
    await a.waitForFunction(()=>Boolean(window.finishBackupShare));
    assert.deepEqual((await a.evaluate(()=>window.backupShared)).data.episodes,{});
    await detail(b,1);
    await b.locator('#episodeNote').fill('Nach Übergabe an Teilen');
    await b.waitForFunction(()=>document.querySelector('#noteSaveState')?.textContent==='Gespeichert');
    await a.evaluate(()=>window.finishBackupShare());
    await message(a,'Backup wurde bereitgestellt.');
    const savedAfterShare=await state(a);
    assert.ok(savedAfterShare.settings.lastBackupAt);
    assert.equal(savedAfterShare.settings.lastBackupActivityCount,0);
    assert.equal(savedAfterShare.episodes[1].note,'Nach Übergabe an Teilen');
    console.log('PASS FK-82 stale download/share fallback/pre-import, queued reset race, labelled recovery, aborted read and canceled share');

    const feedback=scenario('FK-80-blocked-write-feedback');
    const firstEvent=left.history.find(item=>item.id==='alt');
    await seed({...left,episodes:{1:{...left.episodes[1],listenCount:feedback.initial.total,heardAt:firstEvent.at}},history:[firstEvent]});
    await detail(a,1);
    const add=a.locator('#episodeDialog [data-action=add-listen]');
    await beginLock();
    try{
      await add.click();
      await a.getByRole('status').filter({hasText:'Wird gespeichert'}).waitFor({state:'visible'});
      assert.equal(await a.locator('#app').getAttribute('aria-busy'),'true');
      const area=await add.boundingBox();
      await a.mouse.click(area.x+area.width/2,area.y+area.height/2);
      assert.equal(await a.locator('#savingStatus').isVisible(),true);
      await a.screenshot({path:output+'/FK80-waiting.png',animations:'disabled'});
    }finally{await releaseLock();}
    await message(a,'Weiterer Hörvorgang hinzugefügt');
    assert.equal(await a.locator('#app').getAttribute('aria-busy'),null);
    assert.equal(await a.locator('#savingStatus').textContent(),'');
    assert.deepEqual(hearing(await state(a)),[feedback.expected.afterFirstCommit,2,'super']);
    await abortNext(a,'#episodeDialog [data-action=add-listen]');
    await a.locator('#episodeDialog [data-action=add-listen]').waitFor({state:'visible'});
    await a.waitForFunction(()=>!document.getElementById('app').hasAttribute('aria-busy'));
    assert.equal(await a.locator('#savingStatus').textContent(),'');
    assert.deepEqual(hearing(await state(a)),[feedback.expected.afterAbortedCommit,2,'super']);
    await add.click();
    await message(a,'Weiterer Hörvorgang hinzugefügt');
    assert.deepEqual(hearing(await state(a)),[feedback.expected.afterRetry,3,'super']);
    await open(a);
    assert.deepEqual(hearing((await download(a,'FK80-after-abort-and-retry')).data),[feedback.expected.afterRetry,3,'super']);
    assert.deepEqual(pageErrors,[]);
    console.log('PASS FK-80 delayed accessible write status, blocked extra click, abort unlock and retry');
  }finally{await context.close();}
}
