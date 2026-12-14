const BUILD='1.8.0',CACHE_NAME='fallkartei-'+BUILD,DATA_CACHE='fallkartei-data-v1';
const HASHES={"./index.html":"0b2bf19eae1675cd5d034a82a101ef3216fb99bdfbcd2b8623c44617f1e13889","./build/1.8.0/style.css":"d6b26f18ac7f5cf5150521307c33ea9bf45817eaaa1bd88de2dabec16ffe1b08","./build/1.8.0/install-guide.css":"52ce4ef2d52cf51a7537f5068d894a57674f6df7c23d0619355af433a82cf96a","./build/1.8.0/install-guide.js":"6cb20f3e71e7afcb74be4e425227fdfa9c365f1c9a52388b0ef448bc1c897541","./build/1.8.0/app.js":"f518f24711b120c3a627325c72c0c903388df62eeb13368ef2c368c899279db9","./build/1.8.0/episodes-seed.js":"8ec060a25fa07ff99e1cc4dd1baf7ac38ee37e58ac329d59a322e217386d1184","./build/1.8.0/core.js":"a278aa91595267d17adf03c747fe37f379d4a11bdc03ac1484a7872b821571cb","./build/1.8.0/catalog.js":"6c7a394014858f1b3657dab86a2781b22a93037b549223ed3be8e4a04ea42001","./build/1.8.0/recommendations.js":"9659c59b558e9c089a5bb3bc9610433ea231c8f45fe44a2241d7ee57c0428dc5","./build/1.8.0/playlists.js":"3f36803eb63a78828a728bde798bc74594e754cb29ea2768d082a7a272fc176a","./build/1.8.0/backup.js":"277daafba676f91c9ac68ef7a5ffbfe1562192fcd595a18f8c882572878825ac","./build/1.8.0/app-controller.js":"434e19236201d8960721391ca697b3c98785fe448c8db9476d606856a34c5796"};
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
