const BUILD='1.8.1',DATA_CACHE='fallkartei-data-v2';
const BUILD_REVISION='bc45773c5acd5962e99971ae2df65f090217ce099a4634f41c8506faf98438f0';
const CACHE_NAME='fallkartei-'+BUILD+'-'+BUILD_REVISION;
const HASHES={"./index.html":"865d4463cca832c61a0e34931d5388c131cbd21a4741d041c28dec4cc01739f3","./build/1.8.1/style.css":"9ece06f3bd181858f25a40f6bd92f3a1214201647fe250b8928d264675268809","./build/1.8.1/install-guide.css":"4bf25171bddcfe0f3ac8eb799ef3ce9ad04a52f1d0d2dd5d6eb7d186de599b92","./build/1.8.1/install-guide.js":"770f560bccd32052361e19d5f87b4ca06daae6c6ff4773c41f03d49d2024f9dd","./build/1.8.1/app.js":"f68c6c29bf6180ed6b4845c89a27d694ab169be312b9939c61dd37a086087328","./build/1.8.1/episodes-seed.js":"239a87d79a433df1b2a1c54c973ddc36d625d17829d525e9240b5fb83a6c9855","./build/1.8.1/core.js":"d6edbb827d40a7509778da1b53af54846a6a122cc2e626365e325597c7f0b282","./build/1.8.1/catalog.js":"8c4266f0663491b5d40581e79aefacec5d6ee78c01d5dea7c25343b0fdfcebc6","./build/1.8.1/recommendations.js":"df32b287afe5b76b1066b41fb4422ceb76473c04ce4c5c0ba6450d537020c736","./build/1.8.1/playlists.js":"61c25abdd9f5ad24904f8d8193c7bd610dcc298f86458dab38d6c218bc347eeb","./build/1.8.1/backup.js":"0115af88bb89425ba66eeae753807837de2ced34aeac8d87874df2b22d985be1","./build/1.8.1/app-controller.js":"0304f89878bb9eb3ea7f0dfefdbba99ee7e87097bc03b922be9f6014f20c5fcb"};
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
