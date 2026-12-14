import {readFile,writeFile,rename} from 'node:fs/promises';
import {normalizeEpisode,mergeReleaseFeed,mergeReleaseSource,makeReleaseFeed,RELEASE_SOURCES} from '../catalog.js';
const seedURL=new URL('../episodes.json',import.meta.url),feedURL=new URL('../release-catalog.json',import.meta.url);
const seed=JSON.parse(await readFile(seedURL,'utf8')).map(normalizeEpisode);
if(seed.length<300||new Set(seed.map(e=>e.nr)).size!==seed.length)throw Error('Ungültiger Basiskatalog');
const prior=JSON.parse(await readFile(feedURL,'utf8'));
let catalog=mergeReleaseFeed(seed,prior);
for(const [kind,url] of Object.entries(RELEASE_SOURCES)){
  const response=await fetch(url,{signal:AbortSignal.timeout(30000),redirect:'error',headers:{Accept:'application/json','User-Agent':'Fallkartei catalog synchronization'}});
  if(!response.ok)throw Error('Quelle '+kind+': HTTP '+response.status);
  const body=await response.text();if(body.length>12*1024*1024)throw Error('Quelle zu groß');
  catalog=mergeReleaseSource(catalog,kind,JSON.parse(body),{includeDescriptions:false});
}
const feed=makeReleaseFeed(catalog);
const previousIDs=new Set(prior.episodes.map(e=>e.nr)),newIDs=new Set(feed.episodes.map(e=>e.nr));
if([...previousIDs].some(n=>!newIDs.has(n)))throw Error('Datenverlust im Release-Feed');
mergeReleaseFeed(seed,feed);
const output=JSON.stringify(feed,null,2)+'\n';
console.log('Validierte Release-Datensätze:',feed.episodes.length,'davon neu:',[...newIDs].filter(n=>!previousIDs.has(n)).length);
if(process.argv.includes('--check'))console.log('Nur Prüfung, keine Veröffentlichung.');
else if(output!==await readFile(feedURL,'utf8')){const temp=new URL('../release-catalog.json.tmp',import.meta.url);await writeFile(temp,output);await rename(temp,feedURL);}
