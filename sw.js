const BUILD='1.8.0',DATA_CACHE='fallkartei-data-v1';
const BUILD_REVISION='06afdfb07712588503f799d1881b7abc9e90d824e24ff9891030350f68ac3cce';
const CACHE_NAME='fallkartei-'+BUILD+'-'+BUILD_REVISION;
const HASHES={"./index.html":"ac4d4bc0e63cc712610486e7531b5a6c8a57077e91188abcc5f00925d82539f9","./build/1.8.0/style.css":"27f5f4962d5ac4448f5a8d482c50df50b6445637596dc2cb5921b039d89ed8cc","./build/1.8.0/install-guide.css":"52ce4ef2d52cf51a7537f5068d894a57674f6df7c23d0619355af433a82cf96a","./build/1.8.0/install-guide.js":"6cb20f3e71e7afcb74be4e425227fdfa9c365f1c9a52388b0ef448bc1c897541","./build/1.8.0/app.js":"f518f24711b120c3a627325c72c0c903388df62eeb13368ef2c368c899279db9","./build/1.8.0/episodes-seed.js":"8ec060a25fa07ff99e1cc4dd1baf7ac38ee37e58ac329d59a322e217386d1184","./build/1.8.0/core.js":"340fe703a587fc9cad14f6104ff481e8567719a636d9566657c08e2463e3bf59","./build/1.8.0/catalog.js":"4abd0d294e371330f965309398fd9f4388071699de231cf52c5897ded1d69b44","./build/1.8.0/recommendations.js":"55b5ada01df3d50438714faedaae14d70544d3ed564b0cb454c928ca76846535","./build/1.8.0/playlists.js":"9df1bbdcc5bd1ffcab98269a0f684a3aba192529c5abe48595e6aa5a5f2ab4a9","./build/1.8.0/backup.js":"bd7eadd58968b435241e86e8aa103e02edf7a076b8ca270054938750076ffb39","./build/1.8.0/app-controller.js":"a1adf2e5a7468d4471f0c195633024974d00363fa79d4d720c345d038a262387"};
const INDEX='./index.html';
const ASSETS=Object.keys(HASHES).filter(p=>p!==INDEX);
const ICONS=['./manifest.json','./favicon-32.png','./icon-192.png','./icon-512.png','./icon-maskable-192.png','./icon-maskable-512.png','./apple-touch-icon.png'];
const DATA=['./episodes.json','./rocky-rankings.json','./release-catalog.json'];
const abs=p=>new URL(p,self.registration.scope).href;
const required=new Map(Object.keys(HASHES).map(p=>[abs(p),p]));
async function verified(response,path){
  if(!response?.ok)return false;
  const bytes=await response.clone().arrayBuffer();
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  return hash===HASHES[path];
}
async function fetchVerified(path){
  const response=await fetch(abs(path),{cache:'reload'});
  if(!await verified(response,path))throw Error('Missing or damaged app resource: '+path);
  return response;
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE_NAME);
  try{
    const responses=await Promise.all([INDEX,...ASSETS].map(async p=>[abs(p),await fetchVerified(p)]));
    await Promise.all(responses.map(([p,r])=>cache.put(p,r)));
    await Promise.allSettled([...ICONS,...DATA].map(async p=>{const r=await fetch(p,{cache:'reload'});if(r.ok)await cache.put(abs(p),r);}));
  }catch(error){await caches.delete(CACHE_NAME);throw error;}
})()));
self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')event.waitUntil(self.skipWaiting());if(event.data?.type==='GET_BUILD')event.ports?.[0]?.postMessage({build:BUILD});});
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
async function networkData(request){
  const cache=await caches.open(DATA_CACHE),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),3500);
  try{const response=await fetch(request,{signal:controller.signal,cache:'no-store'});if(response.ok){await cache.put(request,response.clone());return response;}throw Error('HTTP '+response.status);}
  catch{return await cache.match(request)||await (await caches.open(CACHE_NAME)).match(request)||Response.error();}
  finally{clearTimeout(timer);}
}
async function shellResource(path){
  const cache=await caches.open(CACHE_NAME);
  const old=await cache.match(abs(path));
  if(await verified(old,path))return old;
  try{const fresh=await fetchVerified(path);await cache.put(abs(path),fresh.clone());return fresh;}catch{return Response.error();}
}
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);if(request.method!=='GET'||url.origin!==self.location.origin)return;
  if(request.mode==='navigate'){event.respondWith(shellResource(INDEX));return;}
  if(required.has(request.url)){event.respondWith(shellResource(required.get(request.url)));return;}
  if(DATA.some(p=>abs(p)===request.url)){event.respondWith(networkData(request));return;}
  if(url.pathname.includes('/build/')){event.respondWith((async()=>await caches.match(request)||await fetch(request))());return;}
  event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME);return await cache.match(request)||await fetch(request);})());
});
