import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

// Nested in the project suite to use the exact same versioned build and
// browser matrix. All actions being verified are dispatched by the UI.
export async function testViewedActions({browser,url,corePath,loaded,detail,state}){
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',acceptDownloads:true});
  await context.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
  const a=await context.newPage(),b=await context.newPage();
  const nav=(page,key)=>page.locator('.bottom-nav [data-go="'+key+'"]').click();
  const rate=(page,rating)=>page.locator('#episodeDialog [data-action=rate][data-rating="'+rating+'"]').click();
  const toast=(page,text)=>page.locator('#toast').filter({hasText:text}).waitFor({state:'visible'});
  async function seed(rating=null){
    await a.goto(url+'test-blank');
    await a.evaluate(async({path,rating})=>{
      const c=await import(path),u=c.defaultUser(),at='2026-10-12T10:00:00.000Z';
      u.settings.profileSetupSeen=true;
      u.settings.tutorialCompleted=true;
      u.settings.lastVersionSeen='1.8.0';
      u.episodes[1]={heard:true,listenCount:10,rating,heardAt:at,note:'Ursprüngliche Notiz',updatedAt:at};
      u.history=[{id:'old',at,nr:1}];
      u.settings.queue=[2,3];
      u.playlists=[{id:'qa-list',name:'Abend',description:'Original',episodeNrs:[1,2,3],createdAt:at,updatedAt:at,generated:false}];
      // Set up the isolated fixture without carrying state from earlier cases.
      const db=await c.openDB();
      await new Promise((ok,fail)=>{
        const tx=db.transaction(c.STORE_NAME,'readwrite');
        tx.oncomplete=ok;
        tx.onabort=()=>fail(tx.error);
        tx.objectStore(c.STORE_NAME).put(u,c.USER_KEY);
      });
    },{path:corePath,rating});
    await a.goto(url);
    await loaded(a);
    await b.goto(url+'test-blank');
    await detail(b,1);
  }
  async function waitModel(page,expected){
    await page.waitForFunction(async({path,expected})=>{
      const {appState}=await import(path),user=appState.user;
      return expected.rating===(user.episodes[1].rating??null)&&
        (!expected.total||user.episodes[1].listenCount===expected.total);
    },{path:corePath,expected});
  }
  async function readBackup(){
    await a.goto(url+'test-blank');
    await a.goto(url+'#settings');
    await loaded(a);
    const [download]=await Promise.all([a.waitForEvent('download'),a.locator('#exportBackup').click()]);
    return JSON.parse(await readFile(await download.path(),'utf8')).data;
  }
  function checkHearing(user,total,rating,dated){
    const s=user.episodes[1];
    const ids=user.history.filter(x=>x.nr===1).map(x=>x.id);
    assert.deepEqual([s.listenCount,s.rating,s.note,ids.length,new Set(ids).size],[total,rating,'Ursprüngliche Notiz',dated,dated]);
    if(dated)assert.ok(ids.includes('old'));
  }
  try{
    await seed();
    await a.locator('#quickRateHome').click();
    await a.locator('#quickRateDialog [data-open-episode="1"]').waitFor();
    await rate(b,'minus');
    await b.locator('#episodeDialog [data-action=add-listen]').click();
    await waitModel(a,{rating:'minus',total:11});
    await a.locator('[data-quick-action=unheard]').click();
    assert.match(await a.locator('#confirmText').innerText(),/10 Hörvorgänge.*1 datiert.*9 ohne Datum/);
    await a.locator('#confirmAccept').click();
    await toast(a,'Der Hörstand hat sich geändert');
    checkHearing(await state(a),11,'minus',2);
    checkHearing(await readBackup(),11,'minus',2);

    await seed();
    await a.locator('#quickRateHome').click();
    await a.locator('#quickRateDialog [data-open-episode="1"]').waitFor();
    await a.locator('[data-quick-action=unheard]').click();
    await a.locator('#confirmCancel').click();
    checkHearing(await state(a),10,null,1);
    await a.locator('[data-quick-action=unheard]').click();
    await a.locator('#confirmAccept').click();
    await a.locator('#quickRateDialog [data-open-episode="1"]').waitFor({state:'detached'});
    checkHearing(await state(a),0,null,0);
    await a.locator('[data-quick-action=back]').click();
    await a.locator('#quickRateDialog [data-open-episode="1"]').waitFor();
    checkHearing(await state(a),10,null,1);
    console.log('PASS FK-78 stale quick reset rejected after sync; cancel and confirmed reset/undo remain functional');

    await seed('super');
    await detail(a,1);
    const active=a.locator('#episodeDialog [data-action=rate][data-rating=super]');
    assert.equal(await active.getAttribute('aria-pressed'),'true');
    await rate(b,'minus');
    await waitModel(a,{rating:'minus',total:10});
    assert.equal(await active.getAttribute('aria-pressed'),'true');
    await active.click();
    await toast(a,'Die Bewertung wurde in einem anderen Tab geändert');
    assert.equal(await a.locator('#episodeDialog [data-action=rate][data-rating=minus]').getAttribute('aria-pressed'),'true');
    checkHearing(await readBackup(),10,'minus',1);

    await seed('super');
    await detail(a,1);
    await a.locator('[data-listen-row=old] .listen-history-content').click();
    await a.locator('[data-listen-id=old]').click();
    await rate(b,'minus');
    await waitModel(a,{rating:'minus',total:10});
    await a.locator('#confirmAccept').click();
    await toast(a,'Der Hörstand hat sich geändert');
    checkHearing(await state(a),10,'minus',1);
    console.log('PASS FK-79 old active rating cannot overwrite newer rating; stale listen deletion rejected');

    await seed();
    await detail(a,1);
    const details=(page,action)=>page.locator('#episodeDialog [data-action='+action+']').first();
    await details(b,'pin').click();
    await b.locator('#episodeDialog [data-action=pin][data-member=true]').waitFor();
    assert.equal(await details(a,'pin').getAttribute('data-member'),'false');
    await details(a,'pin').click();
    assert.deepEqual((await state(a)).pinned,[1]);
    await details(b,'queue').click();
    await b.locator('#episodeDialog [data-action=queue][data-member=true]').waitFor();
    assert.equal(await details(a,'queue').getAttribute('data-member'),'false');
    await details(a,'queue').click();
    assert.deepEqual((await state(a)).settings.queue,[2,3,1]);
    await details(a,'queue').click();
    const undo=a.locator('[data-toast-action]').filter({hasText:'Rückgängig'});
    await undo.click();
    await toast(a,'Rückgängig gemacht');
    assert.deepEqual((await state(a)).settings.queue,[2,3,1]);

    await a.locator('#episodeDialog header [data-close-dialog=episodeDialog]').click();
    await loaded(a);
    await nav(a,'playlists');
    await a.locator('#clearQueue').click();
    await details(b,'queue').click();
    await b.locator('#episodeDialog [data-action=queue][data-member=false]').waitFor();
    await a.locator('#confirmAccept').click();
    await toast(a,'Die Warteschlange wurde geändert');
    assert.deepEqual((await state(a)).settings.queue,[2,3]);
    console.log('PASS stale pin and queue intents are idempotent; stale clear declines; committed undo works');

    await seed();
    await nav(a,'playlists');
    await a.locator('[data-action=delete-playlist][data-playlist-id=qa-list]').click();
    await b.locator('[data-playlist-check=qa-list]').uncheck();
    await toast(b,'Aus Playlist entfernt');
    await a.locator('#confirmAccept').click();
    await toast(a,'Die Playlist wurde seit der Anzeige geändert');
    assert.deepEqual((await state(a)).playlists[0].episodeNrs,[2,3]);

    await a.locator('[data-open-playlist=qa-list]').click();
    await a.locator('[data-action=inline-playlist-edit][data-field=description]').click();
    await b.locator('#episodeDialog header [data-close-dialog=episodeDialog]').click();
    await nav(b,'playlists');
    await b.locator('[data-open-playlist=qa-list]').click();
    await b.locator('[data-action=inline-playlist-edit][data-field=description]').click();
    await b.locator('.fk-inline-form textarea').fill('Neuerer Text');
    await b.locator('.fk-inline-form button[type=submit]').click();
    await toast(b,'Beschreibung gespeichert');
    await a.locator('.fk-inline-form textarea').fill('Aus älterem Editor');
    await a.locator('.fk-inline-form button[type=submit]').click();
    await toast(a,'Die Playlist wurde in einem anderen Tab geändert');
    assert.equal((await state(a)).playlists[0].description,'Neuerer Text');

    await seed();
    await nav(a,'playlists');
    await a.locator('[data-open-playlist=qa-list]').click();
    await detail(b,2);
    await b.locator('[data-playlist-check=qa-list]').uncheck();
    await toast(b,'Aus Playlist entfernt');
    await a.locator('#playlistDialog [data-action=playlist-down][data-nr="1"]').click();
    await toast(a,'Die Reihenfolge wurde geändert');
    assert.deepEqual((await state(a)).playlists[0].episodeNrs,[1,3]);
    console.log('PASS stale playlist deletion, editor and reorder cannot erase newer changes');

    await seed('super');
    await nav(a,'settings');
    await a.locator('#resetPersonalData').click();
    await rate(b,'minus');
    await waitModel(a,{rating:'minus',total:10});
    await a.locator('#confirmAccept').click();
    await toast(a,'Deine Daten wurden inzwischen geändert');
    checkHearing(await state(a),10,'minus',1);

    const data=await state(a);
    const file={name:'test-backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({app:'die-fallkartei',version:'1.8.0',data}))};
    await a.locator('#backupFile').setInputFiles(file);
    await a.locator('#importDialog').waitFor();
    await b.locator('#episodeNote').fill('Nach Importvorschau gespeichert');
    await b.locator('#noteSaveState').filter({hasText:'Gespeichert'}).waitFor();
    await a.locator('[data-import-mode=replace]').click();
    await toast(a,'Deine Daten wurden seit der Importvorschau geändert');
    assert.equal((await state(a)).episodes[1].note,'Nach Importvorschau gespeichert');
    await a.locator('[data-import-mode=replace]').click();
    await toast(a,'Backup ersetzt aktuellen Stand');
    assert.equal((await state(a)).episodes[1].note,'Ursprüngliche Notiz');
    console.log('PASS stale profile reset and replacement preserve subsequent writes; reviewed replacement still works');
  }finally{await context.close();}
}
