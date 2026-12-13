const BUILD='1.7.5',CACHE_NAME='fallkartei-'+BUILD,DATA_CACHE='fallkartei-data-v1';
const HASHES={"./index.html":"35bf9d56519718856c53896ab8ba3a1b460e821e8f825f92cf51e06234f7bcc5","./build/1.7.5/style.css":"11697b6883f271e959eb50ff3153fbc2222cf23f90161370dae7bbc2baa205e3","./build/1.7.5/install-guide.css":"8ade67eb8bc6167246b3cbea4d3ef0809a1e3c1c208864951a7d6a73bb6d915e","./build/1.7.5/install-guide.js":"fe250ddc5371a698e700510a423cb7026741cc7e3d042d346dcf06ddbb315759","./build/1.7.5/app.js":"67dd68f26a2f15219f1a3f3304fbc9accc4a7bd57051fc838f8793bfe37d44cc","./build/1.7.5/episodes-seed.js":"c127df1cc6c876ed5fc543097a20c65ef4e67ac0c01970ccddf56b33067f6ad0","./build/1.7.5/core.js":"c5f4c996130f1202d9b7cdaa494a6d34ae5fabf5cc36c1afca74f22bbaf9d500","./build/1.7.5/catalog.js":"a346ea80f6c1d5d2e8a8a9a2a3f69d8fc2437226a4651d9bc5d70cc96fb246c4","./build/1.7.5/recommendations.js":"2ee2edcab3a6ff7e5d3094588017800132800356d51458f6e692995cf0da5637","./build/1.7.5/playlists.js":"89e9a9fd2db97868eb587a6cd8cc0c6e4703f3ec5053bf8448724ea7e50065c8","./build/1.7.5/backup.js":"01084091d723fb866e4330e5f44a033c61a13a443095e42b83c8fcbf5048aeaa","./build/1.7.5/app-controller.js":"a7f7413b30d66c85f61b7c7b573fd66faf4991ae8bc1efea8a7a3c05b49916cc"};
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
