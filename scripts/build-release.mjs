import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url),core=await readFile(new URL('core.js',root),'utf8');
const version=core.match(/APP_VERSION = '([^']+)'/)?.[1];if(!version)throw Error('APP_VERSION fehlt');
const assets=["style.css","install-guide.css","install-guide.js","app.js","episodes-seed.js","core.js","catalog.js","recommendations.js","playlists.js","backup.js","app-controller.js"];
const dir=new URL('build/'+version+'/',root);await mkdir(dir,{recursive:true});
for(const p of assets){const data=await readFile(new URL(p,root),'utf8');await writeFile(new URL(p,dir),'/* fallkartei-build:'+version+' */\n'+data);}
const index=await readFile(new URL('index.html',root),'utf8');
if(!index.includes('fallkartei-build:'+version)||!index.includes('build/'+version+'/app.js'))throw Error('index.html muss dieselbe Version verwenden');
const paths=['index.html',...assets.map(p=>'build/'+version+'/'+p)],hashes={};
for(const p of paths)hashes['./'+p]=createHash('sha256').update(await readFile(new URL(p,root))).digest('hex');
const swUrl=new URL('sw.js',root),sw=await readFile(swUrl,'utf8');
if(!sw.includes("const BUILD='"+version+"'")||!/^const HASHES=.*;$/m.test(sw)||!/^const BUILD_REVISION='[a-f0-9]*';$/m.test(sw))
  throw Error('sw.js muss dieselbe Version, HASHES und BUILD_REVISION verwenden');
const manifest=JSON.stringify(hashes),revision=createHash('sha256').update(manifest).digest('hex');
await writeFile(swUrl,sw.replace(/^const HASHES=.*;$/m,'const HASHES='+manifest+';')
  .replace(/^const BUILD_REVISION=.*;$/m,"const BUILD_REVISION='"+revision+"';"));
