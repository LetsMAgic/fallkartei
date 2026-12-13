const BUILD='1.7.1',CACHE_NAME='fallkartei-'+BUILD,DATA_CACHE='fallkartei-data-v1';
const HASHES={"./index.html":"c731ad8bee9eb852e52b5530489d9cc4f7a0c0d21df58869daf97d3db4a1a4c6","./build/1.7.1/style.css":"b18f1c6b02b5a649fd6fc59cacad11ef30d2c022872ddb84f0d301dc2a73251b","./build/1.7.1/install-guide.css":"2f0dfb7e37d3fed76075bf93842d8d977c91544d8578d943295e761f005c229b","./build/1.7.1/install-guide.js":"795dad1669b984eea7d60be08fcddf4f9374ea63e84259b8b2af5f5a8fdd1148","./build/1.7.1/app.js":"d2ff280790f9ba49e29dd8b95359c31c42f5439ef36cd5e49953e103189b646a","./build/1.7.1/episodes-seed.js":"c7dd67d318b22e13b7950103b50e30a96d9d4aec49b4f879397fcd73a8e91499","./build/1.7.1/core.js":"e5dfad1c55a24635ccf8a6dd1b754fdd74e49c8c501bceb901c1d82b368c0149","./build/1.7.1/catalog.js":"8b3011d5693ee59adbd11c6342dbc7385f25d2a7e5dd50bff547c95eb15b8866","./build/1.7.1/recommendations.js":"a56d9594c6e0014ce9c4d0426c69de17dad0ed1fc919c94da0b024f94e30fb29","./build/1.7.1/playlists.js":"a86ddea1a6173cca62d597440c4d5477b0cc6d310914d671cad7b89451647953","./build/1.7.1/backup.js":"0e44f24012fb72836c372c3c3ab10f6107e72357e7c72694c55fb6e47c7ed57b","./build/1.7.1/app-controller.js":"85529080a0640c55cc38f0c3169a3b5558a734055190a997160db726c694af46"};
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
