const BUILD='1.8.1',DATA_CACHE='fallkartei-data-v1';
const BUILD_REVISION='4aeaa6824d4017dcebba5631d196e1a76e6f9653158616671f2295a7b882f9d1';
const CACHE_NAME='fallkartei-'+BUILD+'-'+BUILD_REVISION;
const HASHES={"./index.html":"865d4463cca832c61a0e34931d5388c131cbd21a4741d041c28dec4cc01739f3","./build/1.8.1/style.css":"9e2fe3238dbb36e55b4592ce8b08174bfd60566439a3fb2a4ea18576657bf9e0","./build/1.8.1/install-guide.css":"4bf25171bddcfe0f3ac8eb799ef3ce9ad04a52f1d0d2dd5d6eb7d186de599b92","./build/1.8.1/install-guide.js":"770f560bccd32052361e19d5f87b4ca06daae6c6ff4773c41f03d49d2024f9dd","./build/1.8.1/app.js":"f68c6c29bf6180ed6b4845c89a27d694ab169be312b9939c61dd37a086087328","./build/1.8.1/episodes-seed.js":"31963104dba3390b7803e23dca1128b6f0f62850cf02a2cfa99cdefa89a69abd","./build/1.8.1/core.js":"d4e1c3376784f4b244e8dc256406ee395eed942d52ee20cb679a413ea004b728","./build/1.8.1/catalog.js":"7e2a7fffc6578779c53c5024cb7ea0afb21978a22f5e6c1ffcbf72ea8c4c1686","./build/1.8.1/recommendations.js":"df32b287afe5b76b1066b41fb4422ceb76473c04ce4c5c0ba6450d537020c736","./build/1.8.1/playlists.js":"61c25abdd9f5ad24904f8d8193c7bd610dcc298f86458dab38d6c218bc347eeb","./build/1.8.1/backup.js":"49be88623245f8282fadea92b3cb5ec854d414f440d975b422e665b87b59e9af","./build/1.8.1/app-controller.js":"63e495a6320731bbd1a6e15a95c2764fef0a0a9d8326aa48475008eef8a3f2f8"};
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
