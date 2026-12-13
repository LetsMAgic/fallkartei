const BUILD='1.7.3',CACHE_NAME='fallkartei-'+BUILD,DATA_CACHE='fallkartei-data-v1';
const HASHES={"./index.html":"99082429413c1623554697d22d5b5f7593fcf72dee88b3a6cf5ebed7082b4e2a","./build/1.7.3/style.css":"ff7c3d430f175b8671428b36c47b05122e799c210705a054377efef809a6124f","./build/1.7.3/install-guide.css":"e64a3e3d6e6a4f0d2c3d40984569a09a94bdbbdb8ea29483536bc8313cc8a34e","./build/1.7.3/install-guide.js":"634be6bc067e31a7eb65ac67ba97e996906575c5fedd14e5d29b44b62764d6a0","./build/1.7.3/app.js":"b03d8efda2c0e2bc7b9b48725f3c717d3291a7c6e12e5925f9f8b5f374a27134","./build/1.7.3/episodes-seed.js":"563d17d170f35783a4e35ede794d3cb84eb0761641d8a38dc695e24130a3afd6","./build/1.7.3/core.js":"04450bea5b8d40df40304cfa3a9122969aa776d86fff684b1a24692bce00fe35","./build/1.7.3/catalog.js":"e568505dd6499dc0d035321a0655f6e6e916629da98599987fa934441d6225cc","./build/1.7.3/recommendations.js":"fd3739af62fa0ec056a09e612261a3cf0e92c91a723517aa929c7cae7fe9b57b","./build/1.7.3/playlists.js":"b8fab38d50435037f25192b790f6a00406a1da2a2206d817fe8fdf96a259db9c","./build/1.7.3/backup.js":"548a6df86e05920291bff36e2e15d36b50d878c8d9d3ae8fcbbb1ffe8e68b571","./build/1.7.3/app-controller.js":"c630c3ef6f47d8f5763efdeef13faab9b26c2f4385d8d502ec6b0591bd031255"};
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
