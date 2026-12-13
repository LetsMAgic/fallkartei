const BUILD='1.7.0',CACHE_NAME='fallkartei-'+BUILD,DATA_CACHE='fallkartei-data-v1';
const MARKER='fallkartei-build:'+BUILD;
const INDEX='./index.html';
const ASSETS=["./build/1.7.0/style.css","./build/1.7.0/install-guide.css","./build/1.7.0/install-guide.js","./build/1.7.0/app.js","./build/1.7.0/episodes-seed.js","./build/1.7.0/core.js","./build/1.7.0/catalog.js","./build/1.7.0/recommendations.js","./build/1.7.0/playlists.js","./build/1.7.0/backup.js","./build/1.7.0/app-controller.js"];
const ICONS=['./manifest.json','./favicon-32.png','./icon-192.png','./icon-512.png','./icon-maskable-192.png','./icon-maskable-512.png','./apple-touch-icon.png'];
const DATA=['./episodes.json','./rocky-rankings.json'];
const abs=p=>new URL(p,self.registration.scope).href;
const required=new Set([INDEX,...ASSETS].map(abs));
async function fetchVerified(path){
  const response=await fetch(path,{cache:'reload'});
  if(!response.ok)throw Error('Missing required app resource: '+path);
  if(!(await response.clone().text()).includes(MARKER))throw Error('Mismatched build: '+path);
  return response;
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE_NAME);
  try{
    await Promise.all([INDEX,...ASSETS].map(async p=>cache.put(abs(p),await fetchVerified(p))));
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
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);if(request.method!=='GET'||url.origin!==self.location.origin)return;
  if(request.mode==='navigate'){event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME);return await cache.match(abs(INDEX))||Response.error();})());return;}
  if(required.has(request.url)){event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME);return await cache.match(request)||Response.error();})());return;}
  if(DATA.some(p=>abs(p)===request.url)){event.respondWith(networkData(request));return;}
  if(url.pathname.includes('/build/')){event.respondWith((async()=>await caches.match(request)||await fetch(request))());return;}
  event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME);return await cache.match(request)||await fetch(request);})());
});
