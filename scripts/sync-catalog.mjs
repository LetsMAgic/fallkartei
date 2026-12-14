// Scheduled catalogue publisher. Unreleased source data is never written to disk.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { normalizeEpisode } from '../catalog.js';

export const CUTOVER = '2026-12-14';
const SOURCE = 'https://dreimetadaten.de/data/';
const FEEDS = { main:['Serie.json','serie'], spezial:['Spezial.json','spezial'], kurzgeschichten:['Kurzgeschichten.json','kurzgeschichten'] };
const PREVIEW_FIELDS = new Set(['nr','titel','collection','archiveCategory','archiveGroup','metadataCollection','metadataId','releaseDate','coverUrl','availability','releasePreview','autoCatalog','completionEligible']);
const SERVICES=['spotify','appleMusic','bookbeat','amazonMusic','youtubeMusic','deezer','amazon'];
const str=v=>typeof v==='string'?v.trim():'';
const titleKey=v=>str(v).toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').replace(/^die drei \?\?\?\s*[-: ]*/,'').replace(/^und\s+/,'').replace(/[^\p{L}\p{N}]/gu,'');
const https=v=>{try{const u=new URL(str(v).replace(/^http:\/\//i,'https://'));return u.protocol==='https:'?u.href:'';}catch{return '';}};
const idOf=x=>Number(x?.ids?.dreimetadaten);
const dateOf=x=>str(x?.['veröffentlichungsdatum']);
const titleOf=x=>str(x?.titel).replace(/^und\s+/i,'').replace(/^./u,c=>c.toUpperCase());
const order=(a,b)=>a.releaseDate.localeCompare(b.releaseDate)||a.nr-b.nr;
export function berlinDay(now=new Date()){
  const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  return ['year','month','day'].map(k=>p.find(x=>x.type===k).value).join('-');
}
export function validDay(v){return /^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;}
export function isPreview(e){return e.releasePreview===true||e.availability==='announced';}
export function coverOptions(raw){return [...new Set([raw.links?.cover_dreifragezeichen,raw.links?.cover_itunes,raw.links?.artwork,raw.links?.cover].map(https).filter(Boolean))];}
function categoryOf(raw,kind){
  if(kind==='main')return 'main';
  if(kind==='kurzgeschichten')return 'short';
  const hints=[raw.titel,raw.metabeschreibung,raw.links?.dreifragezeichen,raw.links?.cover_dreifragezeichen].filter(Boolean).join(' ');
  if(/adventskalender|weihnachtlicher fall in 24|weihnacht.*24 kapiteln/i.test(hints)||raw.kapitel?.filter(k=>/^(?:tag\s+\d+|\d+\.\s*dezember)/i.test(k.titel)).length>=24)return 'advent';
  if(/planetarium|3d.hörspiel/i.test(hints))return 'planetarium';
  if(/live.mitschnitt|live.hörspiel|live\s*&\s*unplugged/i.test(hints))return 'live';
  if(/top secret/i.test(hints))return 'topsecret';
  return 'special';
}
function groupOf(category){return category==='main'?'main':category==='remake'?'remakes':'specials';}
function stableIdentity(e,raw,kind){
  if(!e)return true;
  if(e.metadataId!=null&&Number(e.metadataId)!==idOf(raw))return false;
  return titleKey(e.titel)===titleKey(titleOf(raw));
}
export function minimalPreview(e){
  const out={};
  for(const key of PREVIEW_FIELDS)if(e[key]!==undefined)out[key]=e[key];
  return {...out,availability:'announced',releasePreview:true,autoCatalog:true,completionEligible:false};
}
function fromSource(raw,kind,old,override={}){
  const metadataId=idOf(raw),nr=kind==='main'?Number(raw.nummer):old?.nr??20000+metadataId;
  const category=override.category||old?.archiveCategory||categoryOf(raw,kind),archiveGroup=groupOf(category);
  const links=raw.links||{},releaseDate=override.date||dateOf(raw);
  const meta=normalizeEpisode({...raw,nr,collection:kind==='main'?'main':'special',titel:titleOf(raw)});
  const out={...(old&&!isPreview(old)?old:{}),nr,titel:old?.titel||titleOf(raw),collection:kind==='main'?'main':'special',archiveCategory:category,archiveGroup,metadataId,releaseDate,autoCatalog:true};
  if(kind!=='main')out.metadataCollection=kind;
  if(override.relatedMainNr)out.relatedMainNr=override.relatedMainNr;
  const candidates=coverOptions(raw);
  if(https(override.coverUrl)||candidates[0]||old?.coverUrl)out.coverUrl=https(override.coverUrl)||candidates[0]||old.coverUrl;
  for(const [key,value] of Object.entries({author:meta.author,scriptAuthor:meta.scriptAuthor,durationMin:meta.durationMin,metadataSource:https(links.json),coverSourceUrl:https(links.dreifragezeichen),coverSource:links.cover_dreifragezeichen?'EUROPA':links.cover_itunes?'Apple Music':'Dreimetadaten',characters:meta.characters,chapters:meta.chapters,speakers:(raw.sprechrollen||[]).filter(r=>r.rolle&&r.sprecher).map(r=>({role:r.rolle,name:r.sprecher}))})){
    if(Array.isArray(value)?value.length:typeof value==='number'?value>0:Boolean(value))out[key]=value;
  }
  for(const service of SERVICES){const url=meta[service+'Url'];if(https(url))out[service+'Url']=https(url);}
  if(out.coverUrl)out.coverAlternates=[...new Set([out.coverUrl,...candidates,...(old?.coverAlternates||[])].filter(Boolean))];
  out.availability=SERVICES.filter(s=>s!=='amazon').some(s=>out[s+'Url'])?'streaming':'unknown';
  out.completionEligible=category==='main'||category==='advent'||category==='special'||category==='short'||category==='topsecret';
  out.metadataReview=raw['unvollständig']?'source-partial':'source-synced';
  // Descriptions and cover image bytes are excluded from the upstream CC licence.
  // Existing local descriptions stay intact; new ones are retrieved in the app only after release.
  delete out.releasePreview;
  return out;
}
export function validatePublic(rows){
  const ids=new Set(),groups=new Set();
  for(const e of rows){
    if(!Number.isSafeInteger(e.nr)||e.nr<1||ids.has(e.nr)||!str(e.titel))throw Error('Invalid or duplicate catalogue ID');
    ids.add(e.nr);
    if(!isPreview(e))continue;
    if(!e.releasePreview||!validDay(e.releaseDate)||!https(e.coverUrl)||e.completionEligible!==false||Object.keys(e).some(k=>!PREVIEW_FIELDS.has(k)))throw Error('Unsafe announcement projection');
    if(groups.has(e.archiveGroup))throw Error('Multiple previews in one collection group');
    groups.add(e.archiveGroup);
  }
  return rows;
}
export async function projectCatalog(existing,feeds,{today=berlinDay(),overrides={},verifyCover=async()=>true,cutover=CUTOVER}={}){
  if(!validDay(today))throw Error('Invalid Berlin date');
  const originals=new Map(existing.map(e=>[e.nr,e]));
  if(originals.size!==existing.length)throw Error('Duplicate existing catalogue ID');
  const historical=existing.filter(e=>!isPreview(e)&&!e.autoCatalog);
  const lastHistoricalMain=Math.max(0,...historical.filter(e=>e.collection==='main').map(e=>e.nr));
  const result=new Map(existing.filter(e=>!isPreview(e)).map(e=>[e.nr,e]));
  const pending=new Map(),seen=new Set();
  for(const kind of Object.keys(FEEDS)){
    if(!Array.isArray(feeds[kind]))throw Error('Missing source: '+kind);
    for(const raw of feeds[kind]){
      const sourceId=idOf(raw),key=kind+':'+(kind==='main'?Number(raw.nummer):sourceId);
      if(!Number.isSafeInteger(sourceId)||sourceId<=0||!titleOf(raw))continue;
      if(seen.has(key))throw Error('Duplicate source identity: '+kind);
      seen.add(key);
      const old=kind==='main'?originals.get(Number(raw.nummer)):existing.find(e=>e.collection!=='main'&&Number(e.metadataId)===sourceId);
      if(kind==='main'&&(!Number.isSafeInteger(Number(raw.nummer))||Number(raw.nummer)<=0))continue;
      if(old&&!isPreview(old)&&!old.autoCatalog)continue;
      if(kind==='main'&&Number(raw.nummer)<=lastHistoricalMain&&!old)continue;
      const override=overrides.entries?.[key]||{};
      if((overrides.blocked||[]).includes(key))continue;
      const releaseDate=override.date||dateOf(raw);
      if(!validDay(releaseDate))continue;
      if(kind!=='main'&&!old&&(releaseDate<cutover||historical.some(e=>e.collection!=='main'&&titleKey(e.titel)===titleKey(titleOf(raw)))))continue;
      if(old&&!stableIdentity(old,raw,kind))throw Error('Source identity changed for catalogue ID '+old.nr);
      const e=fromSource(raw,kind,old,override);
      if(!['main','advent','special','topsecret','short','planetarium','live','remake'].includes(e.archiveCategory)||!['main','specials','remakes'].includes(e.archiveGroup))throw Error('Unsupported automatic category');
      if(!old&&originals.has(e.nr))throw Error('New catalogue ID collision');
      if(releaseDate<=today){
        result.set(e.nr,e);
      }else if(!old||isPreview(old)){
        const list=pending.get(e.archiveGroup)||[];list.push({e,raw,override});pending.set(e.archiveGroup,list);
      }
      // A previously published release is never retracted automatically.
      // An upstream date correction for such a release is retained for manual review.
    }
  }
  for(const list of pending.values()){
    list.sort((a,b)=>order(a.e,b.e));
    const {e,raw,override}=list[0];
    const urls=[...new Set([https(override.coverUrl),...coverOptions(raw),e.coverUrl].filter(Boolean))];
    for(const url of urls){
      if(await verifyCover(url)){result.set(e.nr,minimalPreview({...e,coverUrl:url}));break;}
    }
    // Never skip the actual next release merely because it has no verified cover.
  }
  return validatePublic([...result.values()].sort((a,b)=>a.nr-b.nr));
}
async function request(url,options={}){
  const response=await fetch(url,{...options,signal:AbortSignal.timeout(20000),headers:{'User-Agent':'Fallkartei catalogue sync (public metadata; fallkartei@gmail.com)',...options.headers}});
  if(!response.ok)throw Error('HTTP '+response.status);
  return response;
}
async function verifiedImage(url){
  try{
    const response=await request(url,{headers:{Range:'bytes=0-63'}});
    const type=response.headers.get('content-type')||'';
    await response.body?.cancel();
    return /^image\/(?:jpeg|png|webp|gif|avif)(?:;|$)/i.test(type);
  }catch{return false;}
}
export async function sync({dryRun=false}={}){
  const file=new URL('../episodes.json',import.meta.url),current=JSON.parse(await readFile(file,'utf8'));
  const overrides=JSON.parse(await readFile(new URL('../release-overrides.json',import.meta.url),'utf8'));
  const feeds=Object.fromEntries(await Promise.all(Object.entries(FEEDS).map(async([kind,[name,key]])=>{
    const raw=await (await request(SOURCE+name)).json();
    const rows=raw[key];
    const minimum=kind==='main'?241:kind==='spezial'?20:3;
    if(!Array.isArray(rows)||rows.length<minimum)throw Error('Incomplete source: '+kind);
    return [kind,rows];
  })));
  const next=await projectCatalog(current,feeds,{overrides,verifyCover:verifiedImage});
  if(next.filter(e=>e.collection==='main'&&!isPreview(e)).length<241)throw Error('Historic catalogue guard failed');
  const data=JSON.stringify(next,null,2)+'\n';
  if(!dryRun&&JSON.stringify(current)!==JSON.stringify(next))await writeFile(file,data,'utf8');
  console.log('Catalogue validated: '+next.filter(e=>!isPreview(e)).length+' published, '+next.filter(isPreview).length+' previews; '+(dryRun?'dry run':JSON.stringify(current)===JSON.stringify(next)?'unchanged':'updated'));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await sync({dryRun:process.argv.includes('--dry-run')});
