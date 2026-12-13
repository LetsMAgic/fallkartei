const BUILD='1.7.4',CACHE_NAME='fallkartei-'+BUILD,DATA_CACHE='fallkartei-data-v1';
const HASHES={"./index.html":"938697cc9ad825376fa0e532fc1076e455ad3afcf61d9f602588a145b058a4e3","./build/1.7.4/style.css":"325b4714204480e2ba882c0241524379f0a2d36bec9f5eec14a827f931e6a453","./build/1.7.4/install-guide.css":"25fefeb79257aeba6161993b2967eef033ec9d87e8d425e63401c68171f32144","./build/1.7.4/install-guide.js":"1ba6991bcd1dd8104bd4c28d54da85a62283df894416e74e28ca98b825487067","./build/1.7.4/app.js":"14d0c8f90398760640af723423be2bb7e1cf5040b7c1f490c67ec583f6cd8dd5","./build/1.7.4/episodes-seed.js":"8e64ffcba8ebb816696b33ecfd9868c0be5afdb639370e903bf57f90c6356f24","./build/1.7.4/core.js":"dd442f4a2ec44c93e70160b1b01cd679ed992e7006282ffe53816a5e2895969a","./build/1.7.4/catalog.js":"520f0f1418fe80474ba45f4e60e93b02c4065b026f8f55181798cd82f16f8f13","./build/1.7.4/recommendations.js":"286334fc037416073ce7393577228d56730b043e9f4158d0bce0205ee65f1fac","./build/1.7.4/playlists.js":"cfd101264147d715a110df4a3b3d5bf983b59f04ad9a45ca94d5dcc7e935affb","./build/1.7.4/backup.js":"4457a470c75ac67fc31f1e0e5fc9892fc6ffc0ba49259f0451f94ea2bec1a630","./build/1.7.4/app-controller.js":"a31e06282da2aa2c9765881998418c5b6aa664a985b619c49489600b75bb785d"};
const INDEX='./index.html';
const ASSETS=Object.keys(HASHES).filter(p=>p!==INDEX);
const ICONS=['./manifest.json','./favicon-32.png','./icon-192.png','./icon-512.png','./icon-maskable-192.png','./icon-maskable-512.png','./apple-touch-icon.png'];
const DATA=['./episodes.json','./rocky-rankings.json'];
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
  try{const response=await fetch(request,{signal:controller.signal});if(response.ok){await cache.put(request,response.clone());return response;}throw Error('HTTP '+response.status);}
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
