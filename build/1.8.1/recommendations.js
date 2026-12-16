/* fallkartei-build:1.8.1 */
import { appState, matchesAuthor, availableEpisode, recommendableEpisode, matchesArchiveGroup, matchesEpisodeTags, clamp, normalizeText, RATING_VALUES, saveUser, unique, episodeGroup, episodeCategory, ARCHIVE_CATEGORIES, ARCHIVE_GROUPS, storyKey, knownStoryKeys, matchesDiscovery } from './core.js';

// Version 2: bounded, regularized content preferences; all processing is local.
export const DEFAULT_WEIGHTS=Object.freeze({tag:25,secondary:15,pair:10,similarity:10,category:10,character:8,author:7,behavior:6,quality:5,context:2,diversity:2});
const signed=n=>clamp(Number(n)||0,-1,1);
const ratingValue=r=>({super:1,plus:.55,neutral:0,minus:-1})[r]??0;
const list=x=>Array.isArray(x)?x:[];
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:0;
const keyOf=(type,label)=>type+':'+normalizeText(label);
const feature=(type,label,channel=type,weight=1)=>({key:keyOf(type,label),label,type,channel,weight});
const uniqueFeatures=xs=>[...new Map(xs.filter(x=>normalizeText(x.label)).map(x=>[x.key,x])).values()];
// Exact role-name aliases for recurring, identifiable characters; no generic
// occupations, unnamed speakers, or the three protagonists. Cast evidence is
// weighted less than an explicitly curated featured character.
const RECURRING_CHARACTERS=[
  ['Victor Hugenay','Hugenay'],['Skinny Norris'],['Clarissa Franklin','Clarissa'],
  ['Jelena Charkova'],['Morton'],['Inspektor Cotta'],['Kommissar Reynolds'],
  ['Tante Mathilda','Tante Mathilda Jones'],['Onkel Titus','Onkel Titus Jones'],
  ['Goodween'],['Kelly Madigan','Kelly'],['Lys'],['Jeffrey Seaman','Jeffrey'],
  ['Allie Jamison'],['Dr. Shaitan'],['Rubbish George'],['Patrick Kenneth','Patrick'],
  ['Sax Sandler'],['Blacky'],['Ben Peck'],['Mr. Andrews'],['Mrs. Andrews'],
  ['Mr. Shaw'],['Mrs. Shaw'],['Mr. Charkov'],['Prof. Barrister','Barrister/Bentley']
];
const recurringAliases=new Map(RECURRING_CHARACTERS.flatMap(([label,...aliases])=>[label,...aliases].map(name=>[normalizeText(name),label])));
// Cast listings prove presence, not importance. Only explicit plot evidence or
// curated major recurring roles qualify as strong evidence for the profile.
const PLOT_ROLES=new Map(Object.entries({
  1:{'Victor Hugenay':1},9:{'Skinny Norris':.6},25:{'Allie Jamison':1},26:{'Allie Jamison':1},
  73:{'Victor Hugenay':.6},76:{'Clarissa Franklin':1},99:{'Clarissa Franklin':1},
  103:{'Victor Hugenay':1},117:{'Skinny Norris':1},125:{'Victor Hugenay':1},
  148:{'Allie Jamison':1},188:{'Clarissa Franklin':1},226:{'Clarissa Franklin':1},237:{'Victor Hugenay':1}
}).map(([nr,value])=>[Number(nr),value]));
const KEY_RECURRING=new Set(['Victor Hugenay','Skinny Norris','Clarissa Franklin','Jelena Charkova','Allie Jamison','Dr. Shaitan','Rubbish George','Sax Sandler','Kelly Madigan','Lys','Jeffrey Seaman','Prof. Barrister']);
// Recurring series fixtures are cast information, not discriminative taste signals.
const PROFILE_CHARACTER_KEYS=new Set([...KEY_RECURRING].map(label=>keyOf('character',label)));
const GENERIC_THEME_KEYS=new Set(['tag:ermittlungen','tag:ratsel']);
function genericThemeFactor(f){
  if(GENERIC_THEME_KEYS.has(f.key))return .22;
  if(f.type==='pair'&&/(^| )(ermittlungen|ratsel)( |$)/.test(normalizeText(f.label)))return .55;
  return 1;
}
function characterRoleKey(raw){
  return normalizeText(String(raw??'').split(',')[0].replace(/\s*\([^)]*\)\s*$/,''));
}
export function recurringCharacterFeatures(e){
  const found=new Map(),plot=' '+normalizeText(e.beschreibung)+' ';
  const curated=PLOT_ROLES.get(Number(storyKey(e)))||{};
  const add=(raw,explicit=false)=>{
    const label=recurringAliases.get(characterRoleKey(raw));
    if(!label||!KEY_RECURRING.has(label))return;
    const names=RECURRING_CHARACTERS.find(a=>a[0]===label)||[label];
    // Single common first names are not enough to identify a character in prose.
    const mentioned=names.filter(n=>normalizeText(n).includes(' ')||['Hugenay','Morton','Clarissa','Goodween','Blacky'].includes(n)).some(n=>plot.includes(' '+normalizeText(n)+' '));
    const weight=Math.max(curated[label]||0,explicit?1:0,mentioned?.6:0,KEY_RECURRING.has(label)?.2:0);
    if(weight)found.set(label,Math.max(found.get(label)||0,weight));
  };
  for(const name of list(e.characters))add(name);
  for(const role of list(e.speakers))add(role?.role);
  for(const name of list(e.featuredCharacters))add(name,true);
  return [...found].map(([label,weight])=>({label,weight}));
}
function episodeFeatures(e){
  const main=unique(list(e.themeTags??e.tags)),secondary=unique(list(e.secondaryTags)).filter(t=>!main.some(x=>normalizeText(x)===normalizeText(t)));
  const tags=[...main,...secondary].sort((a,b)=>normalizeText(a).localeCompare(normalizeText(b),'de'));
  const out=[...main.map(t=>feature('tag',t,'tag')), ...secondary.map(t=>feature('tag',t,'secondary',.65))];
  for(let i=0;i<tags.length;i++)for(let j=i+1;j<tags.length;j++)out.push(feature('pair',tags[i]+' + '+tags[j],'pair'));
  for(const t of recurringCharacterFeatures(e))out.push(feature('character',t.label,'character',t.weight));
  if(e.author)out.push(feature('author',e.author,'author'));
  if(e.scriptAuthor)out.push(feature('script',e.scriptAuthor,'author',.5));
  const group=episodeGroup(e),category=episodeCategory(e);
  out.push(feature('group',ARCHIVE_GROUPS[group]||group,'category'));
  if(category!==group&&category!=='main'&&category!=='remake')out.push(feature('category',ARCHIVE_CATEGORIES[category]||category,'category',.65));
  if(e.era)out.push(feature('era',e.era,'context'));
  if(e.durationMin>0)out.push(feature('duration',e.durationMin<45?'Unter 45 Min.':e.durationMin<75?'45–74 Min.':e.durationMin<105?'75–104 Min.':'Ab 105 Min.','context',.6));
  return uniqueFeatures(out);
}
const STOP=new Set('aber alle als also am an auch auf aus bei bis da dabei das dass dem den der des die dies doch dort durch ein eine einem einen einer eines er es etwas fur gegen hat hatte haben hier hinter ihnen ihr im in ist ja kann kein keine mit nach nicht noch nun nur ob oder ohne sein seine sich sie sind so uber um und uns unter vom von vor war was weil wenn wer wie wieder wird wo zu zum zur drei detektive justus peter bob rocky beach fall folge fragezeichen jupiter'.split(' '));
function tokens(e){return new Set(normalizeText(e.beschreibung).split(' ').filter(w=>w.length>=4&&!STOP.has(w)));}
function weightedJaccard(a,b,idf){
  if(!a.size||!b.size)return 0;
  let common=0,total=0;
  for(const k of a){const w=idf.get(k)||1;total+=w;if(b.has(k))common+=w;}
  for(const k of b)if(!a.has(k))total+=idf.get(k)||1;
  return total?common/total:0;
}
function similarity(a,b,profile){
  const x=profile.documents.get(a.nr),y=profile.documents.get(b.nr);
  if(!x||!y)return 0;
  return .72*weightedJaccard(x.tags,y.tags,profile.tagIdf)+.28*weightedJaccard(x.words,y.words,profile.wordIdf);
}
function rockyQuality(e){
  if(e.rockyRanking==null||!Number.isFinite(Number(e.rockyRanking)))return 0;
  return signed((3.1-Number(e.rockyRanking))/1.5)*Math.sqrt((Number(e.rockyVotes)||30)/((Number(e.rockyVotes)||30)+25));
}
function observation(e,user,now){
  const st=user.episodes?.[e.nr]||{},rated=Object.hasOwn(RATING_VALUES,st.rating);
  const pinned=user.pinned?.includes(e.nr),favorite=user.settings?.profileFavoriteNrs?.includes(e.nr);
  const repeats=Math.max(0,(Number(st.listenCount)||0)-1);
  if(!rated&&!pinned&&!favorite&&!repeats)return null;
  const age=Math.max(0,(now-Date.parse(st.updatedAt||st.heardAt||''))/86400000);
  const freshness=Number.isFinite(age)? .8+.2*Math.pow(.5,age/730):1;
  const behavior=signed((pinned ? .35 : 0)+(favorite ? .5 : 0)+Math.min(.5,Math.log2(1+repeats)*.16));
  return {e,rated,value:rated?ratingValue(st.rating):0,weight:freshness,behavior:st.rating==='minus'?0:behavior};
}
function estimate(entry,baseline=0,subtract=null){
  if(!entry)return 0;
  const sum=entry.total-(subtract?.value||0),n=Math.max(0,entry.mass-(subtract?.mass||0));
  if(!n)return 0;
  // Shrink scarce observations toward a neutral personalized prior.
  // A positive rating on almost everything is not evidence that every tag is special.
  return signed((.65*sum+.35*(sum-baseline*n))/(n+2.5));
}
function channelValues(features,map,baseline,subtractRow=null,rarity=new Map()){
  const groups={};
  for(const f of features){
    const sub=subtractRow?.contributions.get(f.key);
    const val=estimate(map.get(f.key),baseline,sub);
    const w=f.weight*genericThemeFactor(f)*(f.channel==='tag'||f.channel==='secondary'?rarity.get(f.key)||1:1);
    const g=groups[f.channel]||{sum:0,mass:0};g.sum+=val*w;g.mass+=w;groups[f.channel]=g;
  }
  return Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v.mass?v.sum/v.mass:0]));
}
export function buildTasteProfile(){
  const user=appState.user||{episodes:{},settings:{}},catalog=appState.catalog,now=Date.now();
  const observations=catalog.map(e=>observation(e,user,now)).filter(Boolean);
  const rated=observations.filter(o=>o.rated);
  const stories=new Map(),behaviorCounts=new Map();
  for(const o of rated){const k=storyKey(o.e);if(!stories.has(k))stories.set(k,[]);stories.get(k).push(o);}
  for(const o of observations.filter(o=>o.behavior>0)){const k=storyKey(o.e);behaviorCounts.set(k,(behaviorCounts.get(k)||0)+1);}
  const storyRatings=[...stories.values()].map(group=>({...group[0],value:mean(group.map(o=>o.value)),weight:mean(group.map(o=>o.weight))}));
  const ratingCount=storyRatings.length;
  const baseline=mean(storyRatings.map(o=>o.value));
  const aggregate=new Map(),behaviorMap=new Map(),documents=new Map(),freq=new Map(),wf=new Map(),featureCache=new Map(),characterStories=new Map(),characterPlotStories=new Map(),characterFavorites=new Map();
  const countedStories=new Set();
  for(const e of catalog){
    const fs=episodeFeatures(e);featureCache.set(e.nr,fs);
    const tags=new Set(fs.filter(f=>f.type==='tag').map(f=>f.key)),words=tokens(e);
    documents.set(e.nr,{tags,words});
    const id=storyKey(e);
    if(!countedStories.has(id)){
      countedStories.add(id);
      for(const k of tags)freq.set(k,(freq.get(k)||0)+1);
      for(const k of words)wf.set(k,(wf.get(k)||0)+1);
    }
  }
  const rarity=new Map([...freq].map(([k,n])=>[k,clamp(Math.log((countedStories.size+3)/(n+3))/2,.65,1.5)]));
  const tagIdf=new Map([...freq].map(([k,n])=>[k,Math.log(1+countedStories.size/(n+1))]));
  const wordIdf=new Map([...wf].map(([k,n])=>[k,Math.log(1+countedStories.size/(n+1))]));
  function add(map,f,value,mass){
    const x=map.get(f.key)||{...f,total:0,mass:0,count:0};
    x.total+=value;x.mass+=mass;x.count++;map.set(f.key,x);
  }
  for(const o of observations){
    o.contributions=new Map();
    for(const f of featureCache.get(o.e.nr)||[]){
      const format=f.channel==='category'||f.channel==='context';
      const mass=o.weight*f.weight/(format?1:stories.get(storyKey(o.e))?.length||1);
      if(o.rated){const c={value:o.value*mass,mass};add(aggregate,f,c.value,c.mass);o.contributions.set(f.key,c);if(f.type==='character'){if(!characterStories.has(f.key))characterStories.set(f.key,new Set());characterStories.get(f.key).add(storyKey(o.e));if(f.weight>=.6){if(!characterPlotStories.has(f.key))characterPlotStories.set(f.key,new Set());characterPlotStories.get(f.key).add(storyKey(o.e));}}}
      if(f.type==='character'&&f.weight>=.6&&user.settings?.profileFavoriteNrs?.includes(o.e.nr)){if(!characterFavorites.has(f.key))characterFavorites.set(f.key,new Set());characterFavorites.get(f.key).add(storyKey(o.e));}
      if(o.behavior>0){const behaviorMass=o.weight*f.weight/(format?1:behaviorCounts.get(storyKey(o.e))||1);add(behaviorMap,f,o.behavior*behaviorMass,behaviorMass);}
    }
  }
  for(const [key,val] of Object.entries(user.settings?.featureFeedback||{})){
    if(key.startsWith('character:')&&!PROFILE_CHARACTER_KEYS.has(key))continue;
    const value=clamp(Number(val)||0,-5,5);if(!value)continue;
    const existing=aggregate.get(key),type=key.split(':')[0];
    add(aggregate,existing||{key,label:key.split(':').slice(1).join(':'),type,channel:type,weight:1},value*.45,Math.abs(value)*.55);
  }
  const weights={...DEFAULT_WEIGHTS};
  // Leave-one-rating-out reliability adjusts bounded feature channels, not raw counts.
  if(ratingCount>=12){
    const errors={},counts={};
    for(const o of rated){
      if(stories.get(storyKey(o.e)).length>1)continue; // do not validate against a different recording of the same story
      const values=channelValues(featureCache.get(o.e.nr)||[],aggregate,baseline,o,rarity);
      for(const [k,pred] of Object.entries(values)){
        errors[k]=(errors[k]||0)+(o.value-pred)**2;
        counts[k]=(counts[k]||0)+1;
      }
    }
    const baseError=mean(storyRatings.map(o=>o.value**2));
    for(const k of Object.keys(errors))if(weights[k]&&counts[k]>=6){
      const improvement=(baseError-errors[k]/counts[k])/(baseError+.25);
      weights[k]*=clamp(1+improvement*.5,.8,1.2);
    }
  }
  const totalWeight=Object.values(weights).reduce((a,b)=>a+b,0);
  for(const k of Object.keys(weights))weights[k]=weights[k]*100/totalWeight;
  const features=[...aggregate.values()].map(x=>({...x,storyCount:characterStories.get(x.key)?.size??0,plotStoryCount:characterPlotStories.get(x.key)?.size??0,favoriteStoryCount:characterFavorites.get(x.key)?.size??0,score:estimate(x,baseline)})).sort((a,b)=>Math.abs(b.score)-Math.abs(a.score));
  const exemplars=storyRatings.filter(o=>o.value!==0).sort((a,b)=>Math.abs(b.value)-Math.abs(a.value));
  return {ratingCount,confidence:ratingCount/(ratingCount+12),features,featureMap:new Map(features.map(x=>[x.key,x])),aggregate,behaviorMap,baseline,weights,documents,tagIdf,wordIdf,rarity,featureCache,exemplars,cache:new Map(),known:knownStoryKeys(user,catalog)};
}
function recencyDiversityPenalty(e){
  const recent=list(appState.user?.settings?.recommendationHistory).slice(-6).reverse();
  if(!recent.length)return 0;
  let sum=0;
  for(const [i,nr] of recent.entries()){
    const item=appState.catalog.find(x=>x.nr===nr);if(!item)continue;
    const decay=(6-i)/6;
    sum+=decay*((item.author&&item.author===e.author? .25:0)+(episodeCategory(item)===episodeCategory(e) ? .12 : 0)+(list(item.themeTags).some(t=>list(e.themeTags).includes(t)) ? .13 : 0)+(item.nr===e.nr ? .5 : 0));
  }
  return clamp(sum/2,0,1);
}
function baseScore(e,p){
  if(p.cache.has(e.nr))return p.cache.get(e.nr);
  const fs=p.featureCache.get(e.nr)||episodeFeatures(e),channels=channelValues(fs,p.aggregate,p.baseline,null,p.rarity);
  const behavior=channelValues(fs,p.behaviorMap,0,null,p.rarity);
  channels.behavior=mean(Object.values(behavior));
  const nearby=p.exemplars.filter(o=>storyKey(o.e)!==storyKey(e)).map(o=>({value:o.value,sim:similarity(e,o.e,p),weight:o.weight})).filter(x=>x.sim>.06).sort((a,b)=>b.sim-a.sim).slice(0,8);
  const mass=nearby.reduce((sum,x)=>sum+x.sim*x.weight,0);
  channels.similarity=mass? signed(nearby.reduce((sum,x)=>sum+x.value*x.sim*x.weight,0)/(mass+.65)):0;
  channels.quality=rockyQuality(e);channels.diversity=0;
  const personal=Object.entries(channels).filter(([k])=>k!=='quality').reduce((sum,[k,v])=>sum+(p.weights[k]||0)*v/100,0);
  const total=personal+channels.quality*p.weights.quality/100;
  const matches=fs.map(f=>({...f,value:estimate(p.aggregate.get(f.key),p.baseline)*f.weight*(p.weights[f.channel]||0)/100})).sort((a,b)=>b.value-a.value);
  const result={personal,quality:channels.quality,metadata:0,channels,matches,matchIndex:signed(total)};
  p.cache.set(e.nr,result);return result;
}
export function recommendationScore(e,p=buildTasteProfile(),{useDiversity=true}={}){
  const base=baseScore(e,p),diversity=useDiversity?recencyDiversityPenalty(e)*p.weights.diversity/100:0;
  return {...base,diversity,total:4*(base.matchIndex-diversity)};
}
function isSuppressed(nr) {
  if (appState.user.settings.hiddenRecommendations.includes(Number(nr))) return true;
  const until = appState.user.settings.snoozedRecommendations?.[nr]; return Boolean(until && new Date(until) > new Date());
}
function lastListenAt(nr) {
  const status=appState.user.episodes?.[nr];
  const history=appState.user.history.filter((item)=>item.nr===Number(nr));
  const dates=[status?.heardAt,...history.map((item)=>item.at)]
    .filter(Boolean)
    .map((value)=>new Date(value))
    .filter((date)=>!Number.isNaN(date.getTime()));
  if(!dates.length) return null;
  return new Date(Math.max(...dates.map((date)=>date.getTime()))).toISOString();
}
function relistenBoost(episode) {
  const at=lastListenAt(episode.nr);
  if(!at) return .45;
  const days=Math.max(0,(Date.now()-new Date(at).getTime())/86400000);
  return clamp(Math.log2(days+2)/5.5,0,.95);
}
export function recommendationCandidates({
  time='any',mood='any',author='all',era='all',status='unheard',timeMatcher,moodMatcher,collection='central',tags=[],mode='and',includeSecondary=false
} = {}) {
  const profile = buildTasteProfile();
  return appState.catalog.filter((episode) => recommendableEpisode(episode) && !isSuppressed(episode.nr))
    .filter(episode=>matchesArchiveGroup(episode,collection)&&matchesEpisodeTags(episode,tags,mode,includeSecondary)&&matchesDiscovery(episode,collection,status,profile.known))
    .filter((episode) => {
      const heard=Boolean(appState.user.episodes?.[episode.nr]?.heard);
      if(status==='heard') return heard;
      if(status==='all') return true;
      return !heard;
    })
    .filter((episode) => matchesAuthor(episode,author))
    .filter((episode) => era==='all' || episode.era===era)
    .filter((episode) => !timeMatcher || timeMatcher(episode,time))
    .filter((episode) => !moodMatcher || moodMatcher(episode,mood))
    .map((episode) => {
      const score=recommendationScore(episode,profile);
      const heard=Boolean(appState.user.episodes?.[episode.nr]?.heard);
      const modeBoost=status==='heard'
        ? relistenBoost(episode)
        : status==='all'
          ? heard?relistenBoost(episode)*.58:.32
          : 0;
      return {
        episode,
        score:{...score,total:score.total+modeBoost},
        lastHeardAt:lastListenAt(episode.nr),
        modeBoost,
      };
    })
    .sort((a,b) => b.score.total-a.score.total);
}
export function chooseRecommendation(options = {}) {
  const allCandidates=recommendationCandidates(options);
  if(!allCandidates.length) return {state:'empty',candidateCount:0};

  const currentNr=Number(options.currentNr);
  let candidates=allCandidates;
  if(Number.isFinite(currentNr)) {
    const alternatives=allCandidates.filter((entry)=>entry.episode.nr!==currentNr);
    if(!alternatives.length) {
      return {state:'no-alternative',candidateCount:allCandidates.length,only:allCandidates[0]};
    }
    candidates=alternatives;
  }

  const recent=new Set((Array.isArray(options.recentNrs)?options.recentNrs:[])
    .map(Number).filter(Number.isFinite).slice(-2));
  const fresh=candidates.filter((entry)=>!recent.has(entry.episode.nr));
  if(fresh.length) candidates=fresh;

  const pool=candidates.slice(0,Math.min(12,candidates.length));
  const min=Math.min(...pool.map((entry)=>entry.score.total));
  const weights=pool.map((entry)=>Math.max(.12,entry.score.total-min+.45));
  let roll=Math.random()*weights.reduce((sum,value)=>sum+value,0);
  let selected=pool[0];
  for(let index=0;index<pool.length;index++) {
    roll-=weights[index];
    if(roll<=0) {selected=pool[index];break;}
  }

  const history=appState.user.settings.recommendationHistory.filter((nr)=>nr!==selected.episode.nr);
  history.push(selected.episode.nr);
  appState.user.settings.recommendationHistory=history.slice(-30);
  saveUser();
  return {
    state:'ok',
    ...selected,
    candidateCount:allCandidates.length,
    profile:buildTasteProfile(),
  };
}
export function matchPresentation(episode,profile=buildTasteProfile(),score=recommendationScore(episode,profile)){
  // Match measures preference, not the temporary re-listen or variety boost.
  const scoreValue=Math.round(clamp(50+45*score.matchIndex,5,95));
  const count=profile.ratingCount;
  const level=count<5?'Allgemeiner Tipp':scoreValue>=82?'Sehr hohe Passung':scoreValue>=70?'Hohe Passung':scoreValue>=58?'Gute Passung':scoreValue>=45?'Offene Passung':'Eher geringe Passung';
  const strength=count>=40?'Hoch':count>=15?'Mittel':count>=2?'Im Aufbau':'Noch allgemein';
  const reasons=unique(score.matches.filter(f=>f.value>.004&&f.type!=='duration').map(f=>f.label)).slice(0,4);
  if(!reasons.length&&score.quality>.3)reasons.push('Gute Community-Wertung');
  if(!reasons.length)reasons.push('Noch wenig persönliche Hinweise');
  return {level,scoreValue,strength,reasons,ratingCount:count};
}
export function snoozeRecommendation(nr,days=7) { const until = new Date(Date.now()+days*86400000).toISOString(); appState.user.settings.snoozedRecommendations[nr] = until; saveUser(); return until; }
export function hideRecommendation(nr) { const list = appState.user.settings.hiddenRecommendations; if (!list.includes(Number(nr))) list.push(Number(nr)); saveUser(); }
export function restoreHiddenRecommendations() { appState.user.settings.hiddenRecommendations = []; appState.user.settings.snoozedRecommendations = {}; saveUser(); }
export function adjustFeatureFeedbackInUser(user,featureKey,direction) {
  const feedback=user.settings.featureFeedback;
  const next=clamp((Number(feedback[featureKey])||0)+Math.sign(direction),-5,5);
  if(next)feedback[featureKey]=next;
  else delete feedback[featureKey];
}
export function adjustFeatureFeedback(featureKey,direction){adjustFeatureFeedbackInUser(appState.user,featureKey,direction);saveUser();}
export function feedbackOptions(episode) { const features=episodeFeatures(episode);return [...features.filter(f=>f.type!=='pair'),...features.filter(f=>f.type==='pair')].slice(0,8); }
export function similarEpisodes(episode,limit=6){
  const profile=buildTasteProfile();
  const base=profile.featureCache.get(episode.nr)||episodeFeatures(episode);
  const keys=new Set(base.filter(f=>['tag','character','pair'].includes(f.type)).map(f=>f.key));
  return appState.catalog.filter(e=>e.nr!==episode.nr&&recommendableEpisode(e)&&storyKey(e)!==storyKey(episode)).map(e=>{
    const fs=profile.featureCache.get(e.nr)||episodeFeatures(e),overlap=fs.filter(f=>keys.has(f.key)&&f.type!=='pair');
    const score=similarity(episode,e,profile)+.06*mean(overlap.map(f=>f.type==='character'?1:.5))+.03*(e.author&&e.author===episode.author?1:0);
    return {episode:e,score,reasons:unique(overlap.map(f=>f.label)).slice(0,3)};
  }).filter(x=>x.score>.04).sort((a,b)=>b.score-a.score).slice(0,limit);
}
export function topProfileInsights(profile=buildTasteProfile()){
  const positive=profile.features.filter(x=>x.score>.09&&x.count>=2),negative=profile.features.filter(x=>x.score<-.09&&x.count>=2);
  const characterScore=x=>(x.total/x.mass-profile.baseline)*x.plotStoryCount/(x.plotStoryCount+3)+Math.min(.20,.08*x.favoriteStoryCount);
  const characterPreferences=profile.features.filter(x=>x.type==='character'&&PROFILE_CHARACTER_KEYS.has(x.key)&&x.storyCount>=3&&x.plotStoryCount>=2&&x.mass>=1.2&&x.score>.09&&x.total/x.mass>profile.baseline+.04).sort((a,b)=>characterScore(b)-characterScore(a)||b.plotStoryCount-a.plotStoryCount);
  const byType=(items,type,limit=4)=>items.filter(x=>x.type===type).slice(0,limit);
  const categories=profile.features.filter(x=>['group','category'].includes(x.type)&&x.count>=2).sort((a,b)=>b.score-a.score);
  return {positive,negative,characters:characterPreferences.slice(0,4),tags:positive.filter(x=>x.type==='tag'&&!GENERIC_THEME_KEYS.has(x.key)).sort((a,b)=>b.score-a.score).slice(0,4),authors:byType(positive,'author'),eras:byType(positive,'era',2),negativeTags:byType(negative,'tag'),negativeAuthors:byType(negative,'author'),categories,pairs:byType(positive,'pair',4)};
}
