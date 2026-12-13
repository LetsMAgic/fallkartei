const BUILD='1.7.2',CACHE_NAME='fallkartei-'+BUILD,DATA_CACHE='fallkartei-data-v1';
const HASHES={"./index.html":"7d94296fa74d51f7ba6d340baeaea8d91786c5951a8004881fae4c7316270587","./build/1.7.2/style.css":"d6ca3ad9c5176efa3d6efb143864c6b524902fbb565788bdb3dd8e4beee58b3b","./build/1.7.2/install-guide.css":"e919a571b3bbf789ea6999e9314cd3442903c3d42f35ddc27afaf39c914ddd5c","./build/1.7.2/install-guide.js":"1e4467d80377a60ea69e1a2f3b6289b5ea0844093c3dd124a7ba6dd325726f36","./build/1.7.2/app.js":"d04c2fb64977b00595abdad30b3923303872741f0d01249a66807f3ac88c67ba","./build/1.7.2/episodes-seed.js":"d211883822ac3c90eb76f47565e9b027dcf25910c6257d97d5bcca6786aeba21","./build/1.7.2/core.js":"3060cf7c784015674ca80448ccc0e312a6f99942e216cbfa7d4a8ed332a7184b","./build/1.7.2/catalog.js":"150b9c5f1fd001c8eb815ce5677c2c4e255c57c052d99e6e037697f491377cdc","./build/1.7.2/recommendations.js":"479f9001b5b968987c3f168ded4344ef66a3cd193ca48ad6e01c848e54a2a6b2","./build/1.7.2/playlists.js":"f7d18e992bb947bb9ad155b32976eeb337c898e5a46d5d72c255d53afd4033c3","./build/1.7.2/backup.js":"8aaa8926fcb885db4a3a92d842077cd190ce320189883f5fdf14ac716ba54cde","./build/1.7.2/app-controller.js":"8eb72e000bc6c95a98e785ea51fecea2353b1a24caef537d8925816796c1c02d"};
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
