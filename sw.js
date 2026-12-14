const BUILD='1.8.0',CACHE_NAME='fallkartei-'+BUILD,DATA_CACHE='fallkartei-data-v1';
const HASHES={"./index.html":"7b1a8e11686d5ef0e232627b790ff961baf50bf90495bd43a0338aa2c45022d1","./build/1.8.0/style.css":"63395c4bebe48d586a510032ded8f5f2486dcdc1f81f0afcaa5753435f52bfa5","./build/1.8.0/install-guide.css":"52ce4ef2d52cf51a7537f5068d894a57674f6df7c23d0619355af433a82cf96a","./build/1.8.0/install-guide.js":"6cb20f3e71e7afcb74be4e425227fdfa9c365f1c9a52388b0ef448bc1c897541","./build/1.8.0/app.js":"f518f24711b120c3a627325c72c0c903388df62eeb13368ef2c368c899279db9","./build/1.8.0/episodes-seed.js":"8ec060a25fa07ff99e1cc4dd1baf7ac38ee37e58ac329d59a322e217386d1184","./build/1.8.0/core.js":"def01666682cbf4923cd45074f601b6d0563e40ac41b2e87de7c3ca303bbcfdb","./build/1.8.0/catalog.js":"6c7a394014858f1b3657dab86a2781b22a93037b549223ed3be8e4a04ea42001","./build/1.8.0/recommendations.js":"d852328ce7d7505b1d046e695a0454aa4873c6ccfc98cdc5a783d666453e05ca","./build/1.8.0/playlists.js":"136cc8aa76d9dbb7ce1aea454234b128b4365843e0023ec1a0537333ece9c41a","./build/1.8.0/backup.js":"d80ee8dacd04fbd3106b7f82ba97a26b643a6ada87d2cbeb8952ac68fc8594b8","./build/1.8.0/app-controller.js":"5d45343090140fcc4753e9eda8b0db12491f84b33df34727674b7b77fe32a2ab"};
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
