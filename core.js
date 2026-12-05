/* DSA Step by Step: pure logic (no DOM). Shared by app.js and the node unit tests. */
'use strict';
const SLUG=/^[a-z0-9-]+$/,DATE=/^\d{4}-\d{2}-\d{2}$/,GID=/^[a-f0-9]{8,64}$/i,TID=/^[A-Za-z0-9_.-]{1,80}$/,WK=/^\d{4}-W\d{2}$/;
const BADKEY=new Set(['__proto__','constructor','prototype']);
const IV=[1,3,7,21],FEELS=['easy','effort','help'],FOCUS_OPTS=[15,20,25,30,45];
const DEF={floor:1,goal:2,bonus:3,focusMins:25,plan:'',remind:'',notify:false,theme:'sunset',fx:true,wear:null};
const THEMES=['sunset','midnight'];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parseDay=s=>{const p=s.split('-').map(Number);return new Date(p[0],p[1]-1,p[2]);};
const shift=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);
const gap=(a,b)=>Math.round((parseDay(b)-parseDay(a))/864e5);
const tms=s=>{const t=Date.parse(s);return isNaN(t)?0:t;};
const addDays=(s,n)=>ymd(shift(parseDay(s),n));
const monday=d=>shift(d,-((d.getDay()+6)%7));
function weekKey(d){const th=shift(d,3-((d.getDay()+6)%7)),y=th.getFullYear(),j4=new Date(y,0,4);return y+'-W'+pad(1+Math.round((gap(ymd(j4),ymd(th))-3+((j4.getDay()+6)%7))/7));}
const isObj=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const okId=k=>TID.test(k)&&!BADKEY.has(k);
const clampN=(v,a,b,d)=>{v=Math.round(+v);return Number.isFinite(v)?Math.min(b,Math.max(a,v)):d;};
const EST={Easy:15,Medium:30,Hard:45};
const RECENT=['30d','3m','6m'],REC_TXT={'30d':'30 days','3m':'3 months','6m':'6 months'};
const MAJORS=['Amazon','Google','Microsoft','Meta','Apple','Uber','Adobe','Salesforce','Atlassian','Walmart Labs','Goldman Sachs','Flipkart','PhonePe','Swiggy','Zomato','Razorpay','Media.net'];
function normCo(a){return (Array.isArray(a)?a:[]).filter(c=>isObj(c)&&typeof c.name==='string'&&c.name.trim()).slice(0,12).map(c=>({name:c.name.trim().slice(0,40),freq:Number.isFinite(+c.freq)?Math.max(0,Math.min(100,+c.freq)):0,recent:RECENT.includes(c.recent)?c.recent:null}));}
const listAnd=a=>a.length<=1?(a[0]||''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
function askedLine(cos){
  if(!cos||!cos.length)return '';
  for(const r of RECENT){const n=cos.filter(c=>c.recent===r).map(c=>c.name);if(n.length)return 'Asked at '+listAnd(n.slice(0,3))+' in the last '+REC_TXT[r]+'.';}
  return 'Asked at '+listAnd(cos.slice(0,3).map(c=>c.name))+'.';
}
const hasCo=(p,name)=>!!name&&p.companies.some(c=>c.name.toLowerCase()===name.toLowerCase());
function companyCounts(topics){const out=[];for(const m of MAJORS){let n=0;for(const t of topics)for(const p of t.problems)if(hasCo(p,m))n++;if(n)out.push({name:m,n});}return out;}
function groupsOf(list){const out=[];for(const p of list){const g=p.group||'';const last=out[out.length-1];if(last&&last.name===g)last.items.push(p);else out.push({name:g,items:[p]});}return out;}
function empty(){return {v:2,done:{},feel:{},reviews:{},sessions:{},notes:{},conf:{},unlocked:{},ach:{},settings:Object.assign({},DEF),seen:{introOf:{},recapWeek:'',onboarded:false,rest:''},updated:''};}
function cleanSettings(o){
  const s=Object.assign({},DEF);if(!isObj(o))return s;
  s.floor=clampN(o.floor,1,10,1);s.goal=clampN(o.goal,s.floor,15,Math.max(DEF.goal,s.floor));s.bonus=clampN(o.bonus,s.goal,20,Math.max(DEF.bonus,s.goal));
  s.focusMins=FOCUS_OPTS.includes(+o.focusMins)?+o.focusMins:DEF.focusMins;s.plan=typeof o.plan==='string'?o.plan.slice(0,80):'';
  s.remind=typeof o.remind==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(o.remind)?o.remind:'';
  s.notify=o.notify===true;s.theme=THEMES.includes(o.theme)?o.theme:'sunset';s.fx=o.fx!==false;
  s.wear=Array.isArray(o.wear)?[...new Set(o.wear.filter(x=>typeof x==='string'&&COSMETIC_IDS.includes(x)))].slice(0,6):null;
  return s;
}
function cleanReview(r){
  if(!isObj(r))return null;
  const log=Array.isArray(r.log)?r.log.filter(d=>typeof d==='string'&&DATE.test(d)).slice(-30):[];
  const mastered=r.mastered===true,due=typeof r.due==='string'&&DATE.test(r.due)?r.due:null;
  if(!mastered&&!due)return null;
  const fail=Array.isArray(r.fail)?r.fail.filter(d=>typeof d==='string'&&DATE.test(d)&&log.includes(d)).slice(-30):[];
  return {due:mastered?null:due,stage:clampN(r.stage,0,3,0),mastered,log,fail};
}
function migrate(o){
  const s=empty(),ok=(k,v)=>SLUG.test(k)&&typeof v==='string'&&DATE.test(v),m=k=>isObj(o[k])?o[k]:{};
  const D=m('done'),R=m('revisit'),X=m('redone');
  for(const k of Object.keys(D))if(ok(k,D[k]))s.done[k]=D[k];
  for(const k of Object.keys(X))if(ok(k,X[k])){s.feel[k]='help';s.reviews[k]={due:addDays(X[k],3),stage:1,mastered:false,log:[X[k]],fail:[]};if(!s.done[k])s.done[k]=X[k];}
  for(const k of Object.keys(R))if(ok(k,R[k])){s.feel[k]='help';const p=s.reviews[k];s.reviews[k]={due:addDays(R[k],1),stage:0,mastered:false,log:p?p.log:[],fail:[]};if(!s.done[k])s.done[k]=R[k];}
  if(typeof o.updated==='string'&&tms(o.updated))s.updated=new Date(tms(o.updated)).toISOString();
  s.seen.onboarded=Object.keys(s.done).length>0;
  return s;
}
function clean(o){
  if(!isObj(o))return empty();
  if(o.v!==2&&(isObj(o.done)||isObj(o.revisit)||isObj(o.redone)))return migrate(o);
  const s=empty(),dmap=(src,dst,test)=>{if(isObj(src))for(const k of Object.keys(src))if(SLUG.test(k)&&test(src[k]))dst[k]=src[k];};
  dmap(o.done,s.done,v=>typeof v==='string'&&DATE.test(v));
  dmap(o.feel,s.feel,v=>FEELS.includes(v));
  if(isObj(o.reviews))for(const k of Object.keys(o.reviews)){if(!SLUG.test(k))continue;const r=cleanReview(o.reviews[k]);if(r)s.reviews[k]=r;}
  dmap(o.notes,s.notes,v=>typeof v==='string'&&v.length>0);for(const k of Object.keys(s.notes))s.notes[k]=s.notes[k].slice(0,4000);
  if(isObj(o.sessions))for(const k of Object.keys(o.sessions)){const x=o.sessions[k];if(DATE.test(k)&&isObj(x)){const n=clampN(x.mins,0,1440,0);if(n)s.sessions[k]={mins:n};}}
  if(isObj(o.conf))for(const k of Object.keys(o.conf)){const x=o.conf[k];if(!okId(k)||!isObj(x))continue;const c={};for(const f of ['before','after']){const n=+x[f];if(Number.isInteger(n)&&n>=1&&n<=5)c[f]=n;}if(c.before||c.after)s.conf[k]=c;}
  if(isObj(o.unlocked))for(const k of Object.keys(o.unlocked)){const v=o.unlocked[k];if(okId(k)&&typeof v==='string'&&DATE.test(v))s.unlocked[k]=v;}
  if(isObj(o.ach))for(const k of Object.keys(o.ach)){const v=o.ach[k];if(/^[a-z0-9-]{1,40}$/.test(k)&&typeof v==='string'&&DATE.test(v))s.ach[k]=v;}
  s.settings=cleanSettings(o.settings);
  if(isObj(o.seen)){const x=o.seen;if(isObj(x.introOf))for(const k of Object.keys(x.introOf))if(okId(k)&&x.introOf[k]===true)s.seen.introOf[k]=true;
    if(typeof x.recapWeek==='string'&&WK.test(x.recapWeek))s.seen.recapWeek=x.recapWeek;s.seen.onboarded=x.onboarded===true;if(typeof x.rest==='string'&&DATE.test(x.rest))s.seen.rest=x.rest;}
  if(typeof o.updated==='string'&&tms(o.updated))s.updated=new Date(tms(o.updated)).toISOString();
  return s;
}
function canon(v){if(Array.isArray(v))return '['+v.map(canon).join(',')+']';if(isObj(v))return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}';return JSON.stringify(v===undefined?null:v);}
const sameProgress=(a,b)=>canon(Object.assign({},a,{updated:''}))===canon(Object.assign({},b,{updated:''}));
function dayCounts(s){const c={};for(const k of Object.keys(s.done)){const d=s.done[k];c[d]=(c[d]||0)+1;}for(const k of Object.keys(s.reviews))for(const d of s.reviews[k].log)c[d]=(c[d]||0)+1;return c;}
function firstDay(c){let f='';for(const d of Object.keys(c))if(c[d]>0&&(!f||d<f))f=d;return f;}
const clampT=n=>Math.max(5,Math.min(21,Math.round(n)));
function nextTarget(count,target){return count<target*0.6?clampT(count+1):clampT(Math.max(count*1.15,count+1));}
function weekly(s,now){
  const c=dayCounts(s),today=ymd(now),f=firstDay(c),start=f&&f<today?f:today,targets={},counts={};
  let w=monday(parseDay(start)),t=clampT(s.settings.goal*3+1),guard=0;const end=monday(now);
  while(w<=end&&guard++<800){const k=weekKey(w);let n=0;for(let i=0;i<7;i++)n+=c[ymd(shift(w,i))]||0;targets[k]=t;counts[k]=n;t=nextTarget(n,t);w=shift(w,7);}
  return {targets,counts,cur:weekKey(now)};
}
function streakInfo(s,now){
  const c=dayCounts(s),today=ymd(now),f=firstDay(c),out={streak:0,best:0,freezes:0,miss:0,used:[],marks:{},today:!!c[today]};
  if(!f||f>today)return out;
  const W=weekly(s,now);let d=parseDay(f),streak=0,best=0,bank=0,miss=0,guard=0;
  const mark=n=>{if([7,14,30,60,100].includes(n)&&!out.marks[n])out.marks[n]=ymd(d);};
  while(ymd(d)<today&&guard++<6000){
    const k=ymd(d);
    if(c[k]){streak++;miss=0;mark(streak);}
    else{miss++;if(miss>=2){if(bank>0){bank--;out.used.push(k);miss=1;}else streak=0;}}
    if(streak>best)best=streak;
    if(d.getDay()===0){const wk=weekKey(d);if((W.counts[wk]||0)>=(W.targets[wk]||Infinity))bank=Math.min(2,bank+1);}
    d=shift(d,1);
  }
  if(c[today]){streak++;mark(streak);}
  out.streak=streak;out.best=Math.max(best,streak);out.freezes=bank;out.miss=miss;
  return out;
}
function afterSolve(s,slug,feel,today,isCheckpoint){
  if(!s.done[slug])s.done[slug]=today;
  s.feel[slug]=feel;
  if(feel==='help')s.reviews[slug]={due:addDays(today,1),stage:0,mastered:false,log:[],fail:[]};
  else if(feel==='effort'||isCheckpoint)s.reviews[slug]={due:addDays(today,7),stage:2,mastered:false,log:[],fail:[]};
  else delete s.reviews[slug];
}
function afterReview(s,slug,ok,today){
  const r=s.reviews[slug];if(!r)return null;
  r.log=r.log.concat(today).slice(-30);if(!r.fail)r.fail=[];if(!ok)r.fail=r.fail.concat(today).slice(-30);
  if(ok){if(r.stage>=3){r.mastered=true;r.due=null;}else{r.stage++;r.due=addDays(today,IV[r.stage]);}}
  else{r.stage=0;r.due=addDays(today,1);r.mastered=false;}
  return r;
}
function unsolve(s,slug){delete s.done[slug];delete s.feel[slug];delete s.reviews[slug];}
const dueReviews=(s,today)=>Object.keys(s.reviews).filter(k=>{const r=s.reviews[k];return !r.mastered&&r.due&&r.due<=today;}).sort((a,b)=>{const x=s.reviews[a].due,y=s.reviews[b].due;return x<y?-1:x>y?1:a<b?-1:a>b?1:0;});
function reviewsDoneOn(s,day){let n=0;for(const k of Object.keys(s.reviews))for(const d of s.reviews[k].log)if(d===day)n++;return n;}
function indexOf(topics){const ix={};for(const t of topics)for(const p of t.problems)ix[p.slug]={t,p};return ix;}
function checkpointOf(t){
  if(t.checkpoint){const p=t.problems.find(x=>x.slug===t.checkpoint);if(p&&p.level==='core')return p.slug;}
  const core=t.problems.filter(p=>p.level==='core'),c=core.length?core:t.problems;
  return c.length?c[c.length-1].slug:null;
}
function checkpointReady(t,s){const cp=checkpointOf(t);return !!cp&&!s.done[cp]&&t.problems.every(p=>p.level!=='core'||p.slug===cp||!!s.done[p.slug]);}
function currentTopic(topics,s){return topics.find(t=>t.problems.some(p=>p.level==='core'&&!s.done[p.slug]))||topics.find(t=>t.problems.some(p=>!s.done[p.slug]))||null;}
function nextNew(topics,s,n,levels){
  const out=[];levels=levels||['core'];if(n<=0)return out;
  for(const t of topics){
    const cp=checkpointOf(t),cpP=t.problems.find(p=>p.slug===cp);
    for(const p of t.problems){if(p.slug===cp||!levels.includes(p.level)||s.done[p.slug])continue;out.push({slug:p.slug,cp:false});if(out.length>=n)return out;}
    if(cpP&&!s.done[cp]&&levels.includes(cpP.level)){out.push({slug:cp,cp:true});if(out.length>=n)return out;}
  }
  return out;
}
function buildQueue(topics,s,now){
  const today=ymd(now),st=s.settings,c=dayCounts(s),doneToday=c[today]||0,ix=indexOf(topics),q=[];
  const due=dueReviews(s,today).filter(k=>ix[k]).slice(0,Math.max(0,2-reviewsDoneOn(s,today)));
  for(const k of due)q.push({kind:'review',slug:k});
  const cur=currentTopic(topics,s);
  if(cur&&!s.seen.introOf[cur.id]&&!cur.problems.some(p=>s.done[p.slug])&&(cur.intro||cur.walkthrough||cur.why||(cur.learn&&cur.learn.length)))q.push({kind:'intro',id:cur.id});
  const want=Math.max(st.goal-doneToday-due.length,doneToday<st.goal?1:0);
  const nx=nextNew(topics,s,want+1);
  for(const n of nx.slice(0,want))q.push({kind:n.cp?'checkpoint':'new',slug:n.slug});
  if(doneToday>=st.goal){
    const m=nx[0]||nextNew(topics,s,1,['extra','stretch'])[0];
    if(doneToday>=st.bonus||s.seen.rest===today)q.push({kind:'rest',slug:m?m.slug:null,cp:!!(m&&m.cp)});
    else if(m)q.push({kind:'more',slug:m.slug,cp:m.cp});
  }
  return q;
}
function ladderAt(mode,F){return (mode==='checkpoint'?[.6,.8,1,1.2]:[0,.4,.8,1]).map(x=>Math.round(x*F*60));}
function paceOf(topics,s,now){
  const today=ymd(now),c=dayCounts(s);let total=0,done=0,recent=0;
  for(const t of topics)for(const p of t.problems)if(p.level==='core'){total++;const d=s.done[p.slug];if(d){done++;const g=gap(d,today);if(g>=0&&g<14)recent++;}}
  const days=Object.keys(c).filter(d=>{const g=gap(d,today);return g>=0&&g<14&&c[d]>0;}).length;
  if(days<3||!recent||done>=total)return null;
  return {date:shift(now,Math.ceil((total-done)/(recent/14))),perDay:recent/14,left:total-done};
}
function winsOf(topics,s,now){
  const ix=indexOf(topics),byId={},out=[];for(const t of topics)byId[t.id]=t;
  for(const id of Object.keys(s.unlocked))if(byId[id])out.push({d:s.unlocked[id],text:'Unlocked '+byId[id].title});
  const dates=Object.keys(s.done).map(k=>s.done[k]).sort();
  for(const m of [1,10,25,50,100,150,200,300,400])if(dates.length>=m)out.push({d:dates[m-1],text:m===1?'First problem solved':m+' problems solved'});
  for(const df of ['Medium','Hard']){let b=null;for(const k of Object.keys(s.done)){const e=ix[k];if(e&&e.p.diff===df&&s.feel[k]!=='help'&&(!b||s.done[k]<b))b=s.done[k];}if(b)out.push({d:b,text:'First '+df+' solved without help'});}
  const st=streakInfo(s,now);for(const m of Object.keys(st.marks))out.push({d:st.marks[m],text:m+'-day streak'});
  let mast=null;for(const k of Object.keys(s.reviews)){const r=s.reviews[k];if(r.mastered){const d=r.log[r.log.length-1];if(d&&(!mast||d<mast))mast=d;}}
  if(mast)out.push({d:mast,text:'First problem mastered (passed its 21-day review)'});
  return out.sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:0);
}
function weekStats(s,start){
  const days=[];for(let i=0;i<7;i++)days.push(ymd(shift(start,i)));
  const set=new Set(days),c=dayCounts(s);let solved=0,reviews=0,mins=0;const unlocked=[];
  for(const k of Object.keys(s.done))if(set.has(s.done[k]))solved++;
  for(const k of Object.keys(s.reviews))for(const d of s.reviews[k].log)if(set.has(d))reviews++;
  for(const d of days)mins+=(s.sessions[d]&&s.sessions[d].mins)||0;
  for(const id of Object.keys(s.unlocked))if(set.has(s.unlocked[id]))unlocked.push(id);
  return {solved,reviews,mins,unlocked,total:solved+reviews,days:days.filter(d=>c[d]).length};
}
function recapOf(s,now){
  const mon=monday(now),lm=shift(mon,-7),key=weekKey(lm),f=firstDay(dayCounts(s));
  if(!f||f>=ymd(mon)||s.seen.recapWeek===key)return null;
  const W=weekly(s,now);
  return {key,start:lm,last:weekStats(s,lm),prev:weekStats(s,shift(lm,-7)),target:W.targets[key]||0,next:W.targets[W.cur]||0};
}
function setRhythm(st,k,v){
  const o=Object.assign({},st);
  if(k==='floor'){o.floor=clampN(v,1,10,o.floor);o.goal=Math.max(o.goal,o.floor);o.bonus=Math.max(o.bonus,o.goal);}
  if(k==='goal'){o.goal=clampN(v,1,15,o.goal);o.floor=Math.min(o.floor,o.goal);o.bonus=Math.max(o.bonus,o.goal);}
  if(k==='bonus'){o.bonus=clampN(v,1,20,o.bonus);o.goal=Math.min(o.goal,o.bonus);o.floor=Math.min(o.floor,o.goal);}
  return cleanSettings(o);
}
function normTopics(d){
  const seen=new Set(),ids=new Set();
  const uid=(v,i)=>{let id=String(v||'').replace(/[^A-Za-z0-9_.-]/g,'-').slice(0,70);if(!id||BADKEY.has(id))id='t'+i;if(ids.has(id))id+='-'+i;ids.add(id);return id;};
  return (Array.isArray(d&&d.topics)?d.topics:[]).filter(isObj).map((t,i)=>{
    const problems=(Array.isArray(t.problems)?t.problems:[]).filter(p=>isObj(p)&&typeof p.slug==='string'&&SLUG.test(p.slug)&&!seen.has(p.slug)&&seen.add(p.slug)).map(p=>({
      slug:p.slug,title:String(p.title||p.slug),diff:['Easy','Medium','Hard'].includes(p.diff)?p.diff:'',level:['core','extra','stretch'].includes(p.level)?p.level:'extra',hint:String(p.hint||''),approach:String(p.approach||''),group:String(p.group||'').trim().slice(0,60),companies:normCo(p.companies),hot:p.hot===true}));
    const w=t.walkthrough,wOk=isObj(w)&&typeof w.slug==='string'&&problems.some(p=>p.slug===w.slug)&&Array.isArray(w.steps)&&w.steps.length>0;
    return {id:uid(t.id,i),step:Number.isFinite(+t.step)?+t.step:i,title:String(t.title||'Topic'),tier:[1,2,3].includes(+t.tier)?+t.tier:1,phase:String(t.phase||'').trim(),weeks:String(t.weeks||''),
      why:String(t.why||''),intro:String(t.intro||''),mindset:String(t.mindset||''),learn:Array.isArray(t.learn)?t.learn.map(String):[],spot:String(t.spot||''),template:String(t.template||''),
      walkthrough:wOk?{slug:w.slug,steps:w.steps.slice(0,6).map(String)}:null,checkpoint:typeof t.checkpoint==='string'?t.checkpoint:'',problems};
  }).sort((a,b)=>a.step-b.step);
}
function groupPhases(topics){const m=new Map();for(const t of topics){if(!m.has(t.phase))m.set(t.phase,{name:t.phase,topics:[],min:t.step});const g=m.get(t.phase);g.topics.push(t);g.min=Math.min(g.min,t.step);}return [...m.values()].sort((a,b)=>a.min-b.min);}
/* ---- gamification (all derived from state; deterministic across devices) ---- */
const BASE={Easy:10,Medium:25,Hard:50};
const TITLES=['Script Kiddie','Packet Sniffer','Loop Runner','Stack Smasher','Pointer Wrangler','Tree Climber','Graph Runner','Memo Mage','DP Tamer','Neon Architect','Grandmaster'];
function hash01(str){let h=0x811c9dc5;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0;}return h/4294967296;}
const isCrit=(slug,d)=>hash01(slug+'|'+d)<0.1;
const comboMul=k=>k<=1?1:k===2?1.1:k===3?1.25:1.4;
const lvlNeed=n=>Math.round(60*Math.pow(n,1.45));
function levelOf(xp){let lv=1,acc=0;while(lv<99&&xp>=acc+lvlNeed(lv)){acc+=lvlNeed(lv);lv++;}return {level:lv,into:xp-acc,need:lvlNeed(lv),title:TITLES[Math.min(TITLES.length-1,Math.floor((lv-1)/2))]};}
const passesOf=r=>Math.max(0,r.log.length-(r.fail?r.fail.length:0));
function currentTopicAt(topics,s,d){return topics.find(t=>t.problems.some(p=>p.level==='core'&&!(s.done[p.slug]&&s.done[p.slug]<d)))||null;}
function reviewDueAt(s,slug,d,isCp){
  const r=s.reviews[slug],d0=s.done[slug];if(!r||!d0||d0>=d)return false;
  const f=s.feel[slug];let stage,due;if(f==='help'){stage=0;due=addDays(d0,1);}else if(f==='effort'||isCp){stage=2;due=addDays(d0,7);}else return false;
  const fails=(r.fail||[]).slice();let mastered=false;
  for(const e of r.log.slice().sort()){if(e>=d)break;const fi=fails.indexOf(e);if(fi>=0){fails.splice(fi,1);stage=0;due=addDays(e,1);}else if(stage>=3){mastered=true;break;}else{stage++;due=addDays(e,IV[stage]);}}
  return !mastered&&due<=d;
}
const QUESTS=[{id:'solve1',name:'Solve 1 problem'},{id:'cur',name:'Solve 1 in your current topic'},{id:'review1',name:'Clear 1 review'},{id:'focus20',name:'Focus for 20 minutes'},{id:'two',name:'Do 2 problems (reviews count)'},{id:'nohelp',name:'Solve 1 without needing help'},{id:'medium',name:'Solve a Medium'},{id:'hot',name:'Try a hot-2026 problem'},{id:'amazon',name:'Solve an Amazon-tagged problem'}];
function questsFor(topics,s,d){
  const ix=indexOf(topics),open=p=>!(s.done[p.slug]&&s.done[p.slug]<d),all=[],cur=currentTopicAt(topics,s,d),lim=cur?cur.step:Infinity;
  for(const t of topics)if(t.step<=lim)for(const p of t.problems)all.push(p); /* quests stay on the path: nothing from topics you haven't reached */
  const anyOpen=all.some(open),cps=new Set(topics.map(checkpointOf).filter(Boolean));
  const ok={solve1:anyOpen,two:anyOpen,focus20:true,nohelp:anyOpen,cur:!!currentTopicAt(topics,s,d),
    review1:Object.keys(s.reviews).some(k=>ix[k]&&reviewDueAt(s,k,d,cps.has(k))),
    medium:all.some(p=>p.diff==='Medium'&&open(p)),hot:all.some(p=>p.hot&&open(p)),amazon:all.some(p=>hasCo(p,'Amazon')&&open(p))};
  let pick=QUESTS.filter(q=>ok[q.id]).sort((a,b)=>hash01(a.id+'|'+d)-hash01(b.id+'|'+d)).slice(0,3);
  if(pick.length===3&&!pick.some(q=>['solve1','two','focus20','cur'].includes(q.id)))pick[2]=QUESTS[0];
  return pick.map(q=>q.id);
}
function questDone(topics,s,d,id){
  const ix=indexOf(topics),solved=Object.keys(s.done).filter(k=>s.done[k]===d&&ix[k]),c=dayCounts(s)[d]||0;
  switch(id){
    case 'solve1':return solved.length>=1;
    case 'two':return c>=2;
    case 'focus20':return ((s.sessions[d]&&s.sessions[d].mins)||0)>=20;
    case 'nohelp':return solved.some(k=>s.feel[k]==='easy'||s.feel[k]==='effort');
    case 'cur':{const t=currentTopicAt(topics,s,d);return !!t&&solved.some(k=>ix[k].t===t);}
    case 'review1':return Object.keys(s.reviews).some(k=>s.reviews[k].log.includes(d));
    case 'medium':return solved.some(k=>ix[k].p.diff==='Medium');
    case 'hot':return solved.some(k=>ix[k].p.hot);
    case 'amazon':return solved.some(k=>hasCo(ix[k].p,'Amazon'));
  }
  return false;
}
function bossOf(topics,s,mon){
  const ms=ymd(mon),key=weekKey(mon),before=k=>s.done[k]&&s.done[k]<ms;
  const fin=topics.filter(t=>{const c=t.problems.filter(p=>p.level==='core');return c.length&&c.every(p=>before(p.slug));});
  let cand=[];for(const t of fin)for(const p of t.problems)if((p.level==='core'||p.level==='extra')&&!before(p.slug))cand.push(p.slug);
  /* no boss until a topic is finished: an OA-mode problem on day one would be a cliff, not a quest */
  if(!cand.length&&fin.length){const mt=topics.find(t=>t.id==='mixed-practice')||topics.filter(t=>t.phase==='Interview mode').pop();if(mt)cand=mt.problems.filter(p=>!before(p.slug)).map(p=>p.slug);}
  if(!cand.length)return null;
  cand.sort();return cand[Math.floor(hash01('boss|'+key)*cand.length)];
}
const chestXP=(c,d)=>(c[addDays(d,-1)]||0)>0?56:40;
function ledger(topics,s,now){
  const ix=indexOf(topics),order={};let i=0;for(const t of topics)for(const p of t.problems)order[p.slug]=i++;
  const ev=[],byDay={},add=(d,xp,kind,extra)=>{xp=Math.round(xp);if(xp<=0)return;ev.push(Object.assign({d,xp,kind},extra||{}));byDay[d]=(byDay[d]||0)+xp;};
  const days={};
  for(const k of Object.keys(s.done)){if(!ix[k])continue;const d=s.done[k];(days[d]=days[d]||{solves:[],revs:[]}).solves.push(k);}
  for(const k of Object.keys(s.reviews)){if(!ix[k])continue;const r=s.reviews[k],fails=(r.fail||[]).slice();for(const d of r.log){const fi=fails.indexOf(d),ok=fi<0;if(!ok)fails.splice(fi,1);(days[d]=days[d]||{solves:[],revs:[]}).revs.push({k,ok});}}
  const bosses={};
  for(const d of Object.keys(days).sort()){
    const D=days[d];D.solves.sort((a,b)=>order[a]-order[b]);D.revs.sort((a,b)=>order[a.k]-order[b.k]||(a.ok===b.ok?0:a.ok?-1:1));
    const mon=monday(parseDay(d)),wk=weekKey(mon);if(!(wk in bosses))bosses[wk]=bossOf(topics,s,mon);
    let pos=0;
    for(const k of D.solves){pos++;const p=ix[k].p,b=BASE[p.diff]||15,fm=(s.feel[k]==='easy'||s.feel[k]==='effort')?1.5:1,cr=isCrit(k,d),bo=bosses[wk]===k;
      add(d,b*fm*(cr?2:1)*(bo?3:1)*comboMul(pos),'solve',{slug:k,crit:cr,boss:bo,combo:pos});}
    for(const r of D.revs){pos++;const b=BASE[ix[r.k].p.diff]||15;add(d,b*(r.ok?.4:.2)*comboMul(pos),r.ok?'review':'retry',{slug:r.k,combo:pos});}
  }
  const byId={};for(const t of topics)byId[t.id]=t;
  for(const id of Object.keys(s.unlocked))if(byId[id])add(s.unlocked[id],100,'checkpoint',{id});
  for(const d of Object.keys(s.sessions))add(d,Math.min(60,s.sessions[d].mins),'focus');
  const c=dayCounts(s),pd=Object.keys(c).filter(d=>c[d]>0).sort();
  for(let j=1;j<pd.length;j++)if(gap(pd[j-1],pd[j])>=4)add(pd[j],25,'comeback');
  const qdays=new Set(pd.concat(Object.keys(s.sessions)));qdays.add(ymd(now));
  const quests={};
  for(const d of qdays){const q=questsFor(topics,s,d),done=q.filter(id=>questDone(topics,s,d,id));quests[d]={ids:q,done};for(const id of done)add(d,15,'quest',{id});if(q.length===3&&done.length===3)add(d,chestXP(c,d),'chest');}
  let total=0;for(const e of ev)total+=e.xp;
  return {events:ev,total,byDay,quests,bosses};
}
const ACH=[
 ['first','First Blood','Solve your first problem','bolt',x=>x.solves>=1],
 ['warmup','Warm-up Done','Finish step 0’s core problems','sun',x=>x.step0],
 ['boss','Boss Slayer','Pass your first checkpoint','shield',x=>x.unl>=1],
 ['pc1','Pattern Collector I','Unlock 3 patterns','gem',x=>x.unl>=3],
 ['pc2','Pattern Collector II','Unlock 10 patterns','gem',x=>x.unl>=10],
 ['pc3','Pattern Collector III','Unlock 20 patterns','crown',x=>x.unl>=20],
 ['notw','No Training Wheels','Solve a Medium without needing help','rocket',x=>x.medNoHelp],
 ['hard','Hard Mode','Solve your first Hard','flame',x=>x.hard>=1],
 ['rr1','Review Ritual I','Pass 10 reviews','loop',x=>x.passes>=10],
 ['rr2','Review Ritual II','Pass 50 reviews','loop',x=>x.passes>=50],
 ['master','Mastered','Carry a problem through its 21-day review','star',x=>x.mastered>=1],
 ['week','Week Warrior','Hit a weekly target','target',x=>x.weekHit],
 ['over','Overachiever','Hit your bonus goal on 5 days','star',x=>x.bonusDays>=5],
 ['owl','Night Owl','Solve between 23:00 and 04:00','moon',x=>x.owl],
 ['bird','Early Bird','Solve between 05:00 and 08:00','sun',x=>x.bird],
 ['deep','Deep Focus','Focus 60 minutes in one day','eye',x=>x.deep],
 ['combo4','Combo ×4','Do 4 problems in one day','bolt',x=>x.combo4],
 ['crit','Crit Happens','Land a critical hit','bolt',x=>x.crit],
 ['hot5','Hot Hand','Solve 5 hot-2026 problems','flame',x=>x.hot>=5],
 ['amazon','Amazon Ready','Solve 25 Amazon-tagged problems','target',x=>x.amazon>=25],
 ['faang','FAANG Sampler','Solve one tagged by Amazon, Google, Microsoft, Meta and Apple','gem',x=>x.faang],
 ['graph','Graph Whisperer','Unlock every graph topic','graph',x=>x.graphAll],
 ['dp','DP Tamer','Unlock every DP topic','brain',x=>x.dpAll],
 ['conf','Confidence Boost','Gain +3 confidence on a topic','rocket',x=>x.confUp],
 ['back','Comeback Kid','Come back after 3+ days off','loop',x=>x.comeback],
 ['s7','7-Day Streak','Practise 7 days in a row','flame',x=>x.best>=7],
 ['s30','30-Day Streak','Practise 30 days in a row','flame',x=>x.best>=30],
 ['s100','100-Day Streak','Practise 100 days in a row','crown',x=>x.best>=100],
 ['n50','50 Problems','Solve 50 problems','star',x=>x.solves>=50],
 ['n100','100 Problems','Solve 100 problems','star',x=>x.solves>=100],
 ['n200','200 Problems','Solve 200 problems','star',x=>x.solves>=200],
 ['n300','300 Problems','Solve 300 problems','star',x=>x.solves>=300],
 ['n430','The Whole Sheet','Solve every problem on the sheet','crown',x=>x.all],
 ['cheat','Cheat Code','A secret. Old-school gamers know it.','bolt',x=>x.konami,true]
].map(a=>({id:a[0],name:a[1],desc:a[2],icon:a[3],test:a[4],secret:!!a[5]}));
function achStats(topics,s,now,led){
  const ix=indexOf(topics),solved=Object.keys(s.done).filter(k=>ix[k]),c=dayCounts(s),W=weekly(s,now),si=streakInfo(s,now);
  const unlIds=Object.keys(s.unlocked).filter(id=>topics.some(t=>t.id===id)),u=new Set(unlIds);
  const phaseAll=name=>{const ts=topics.filter(t=>t.phase===name);return ts.length>0&&ts.every(t=>u.has(t.id));};
  const st0=topics.find(t=>t.step===0);let passes=0,mastered=0;for(const k of Object.keys(s.reviews)){passes+=passesOf(s.reviews[k]);if(s.reviews[k].mastered)mastered++;}
  const tagged=n=>solved.some(k=>hasCo(ix[k].p,n));
  const total=topics.reduce((n,t)=>n+t.problems.length,0);
  return {solves:solved.length,unl:unlIds.length,step0:!!st0&&st0.problems.filter(p=>p.level==='core').every(p=>s.done[p.slug]),
    medNoHelp:solved.some(k=>ix[k].p.diff==='Medium'&&(s.feel[k]==='easy'||s.feel[k]==='effort')),hard:solved.filter(k=>ix[k].p.diff==='Hard').length,
    passes,mastered,weekHit:Object.keys(W.counts).some(k=>W.counts[k]>=W.targets[k]),bonusDays:Object.keys(c).filter(d=>c[d]>=s.settings.bonus).length,
    owl:!!s.ach.owl,bird:!!s.ach.bird,deep:Object.keys(s.sessions).some(d=>s.sessions[d].mins>=60),combo4:Object.keys(c).some(d=>c[d]>=4),
    crit:led.events.some(e=>e.crit),hot:solved.filter(k=>ix[k].p.hot).length,amazon:solved.filter(k=>hasCo(ix[k].p,'Amazon')).length,
    faang:['Amazon','Google','Microsoft','Meta','Apple'].every(tagged),graphAll:phaseAll('Graphs'),dpAll:phaseAll('Dynamic programming'),
    confUp:Object.keys(s.conf).some(k=>s.conf[k].before&&s.conf[k].after&&s.conf[k].after-s.conf[k].before>=3),comeback:led.events.some(e=>e.kind==='comeback'),
    best:si.best,all:total>0&&solved.length>=Math.min(430,total),konami:!!s.ach.cheat};
}
function newAchievements(topics,s,now,led){const x=achStats(topics,s,now,led);return ACH.filter(a=>!s.ach[a.id]&&a.test(x)).map(a=>a.id);}
function vsLastWeek(s,led,now){
  const mon=monday(now),dow=(now.getDay()+6)%7,span=(start,n)=>{let xp=0,probs=0,mins=0;const c=dayCounts(s);for(let i=0;i<=n;i++){const d=ymd(shift(start,i));xp+=led.byDay[d]||0;probs+=c[d]||0;mins+=(s.sessions[d]&&s.sessions[d].mins)||0;}return {xp,probs,mins};};
  return {cur:span(mon,dow),prev:span(shift(mon,-7),dow)};
}


/* ---- Quack's wardrobe (derived; the app only stores what to wear) ---- */
const COSMETICS=[
 {id:'sunglasses',slot:'eyes',name:'Sunglasses',req:'Reach level 3',test:x=>x.level>=3},
 {id:'headphones',slot:'head',name:'Headphones',req:'Reach level 6',test:x=>x.level>=6},
 {id:'scarf',slot:'neck',name:'Neon scarf',req:'Hit a 7-day streak',test:x=>x.best>=7},
 {id:'party-hat',slot:'head',name:'Party hat',req:'Unlock 5 patterns',test:x=>x.unl>=5},
 {id:'hoodie',slot:'body',name:'Hoodie',req:'Reach level 10',test:x=>x.level>=10},
 {id:'visor',slot:'eyes',name:'Neon visor',req:'Reach level 15',test:x=>x.level>=15},
 {id:'cape',slot:'body',name:'Cape',req:'Unlock every DP topic',test:x=>x.dpAll},
 {id:'crown',slot:'head',name:'Crown',req:'Reach Grandmaster (level 21)',test:x=>x.level>=21},
 {id:'pixel-shades',slot:'eyes',name:'Pixel shades',req:'Secret: an old cheat code',test:x=>x.konami,secret:true}
];
const COSMETIC_IDS=COSMETICS.map(c=>c.id);
function unlockedCosmetics(x){return COSMETICS.filter(c=>c.test(x)).map(c=>c.id);}
/* what Quack wears: explicit choice if set (only unlocked items), else the newest unlocked per slot */
function outfit(wear,unlocked){
  const u=new Set(unlocked);
  if(Array.isArray(wear)){const out=[],slots=new Set();for(const id of wear){const c=COSMETICS.find(k=>k.id===id);if(c&&u.has(id)&&!slots.has(c.slot)){slots.add(c.slot);out.push(id);}}return out;}
  const by={};for(const c of COSMETICS)if(u.has(c.id))by[c.slot]=c.id;return Object.values(by);
}
function toggleWear(wear,unlocked,id){
  const cur=outfit(wear,unlocked),c=COSMETICS.find(k=>k.id===id);if(!c||!unlocked.includes(id))return cur;
  if(cur.includes(id))return cur.filter(x=>x!==id);
  return cur.filter(x=>COSMETICS.find(k=>k.id===x).slot!==c.slot).concat(id);
}

/* ---- Quack's lines: short, kind, useful; never the same line twice in a row ---- */
const QUACK={
 hello:['Hey. One problem today and we call it a win.','Back again. That’s the whole trick, honestly.','I saved you a seat. Want to start with the first card?','Small steps. I’ll be right here.'],
 morning:['Morning. A fresh brain is great for a new pattern.','Coffee optional, first problem recommended.'],
 night:['Late session? Keep it short and sweet: one problem.','Night owl mode. One problem, then sleep. Sleep is where it sticks.'],
 streak:['{n} days in a row. Look at you.','Streak at {n}. Let’s not break the chain today.','{n}-day streak. Future you says thanks.'],
 comeback:['You came back. That’s the hardest part.','No guilt, no catching up. Just today.','Welcome back. We start where you are.'],
 focus:['Explain the problem to me out loud first. Ducks are great listeners.','Read it twice. Then try a tiny example by hand.','Brute force first. Fast comes later.','What are the inputs and outputs? Say them to me.'],
 checkpoint:['Checkpoint. You practised this. Trust it.','No hints for a bit. You know more than you think.'],
 review:['From scratch, no peeking. Remembering is the workout.','You’ve seen this one before. Let’s see what stuck.'],
 rung:['Stuck is normal. Want the approach?','The next hint is unlocked. Peeking still counts as learning.','Ten minutes of struggle is where the learning happens. Hint’s ready if you want it.'],
 stuck:['Three more minutes. Try writing the slowest correct answer.','Draw it. Boxes and arrows beat staring.'],
 solutions:['Read one solution, close it, write it from memory. That’s legit.','Time box is up. Learning from a solution is the smart move now.'],
 easy:['Too easy? Good. Patterns are becoming yours.','Smooth. On to the next.'],
 effort:['That took effort, and effort is the point.','Hard and done beats easy and skipped.'],
 help:['That still counts. We’ll see it again in a day.','Needed help? Great, now it’s on the review list. That’s the system working.'],
 crit:['CRIT! Double XP. The duck gods smile.','Critical hit. I didn’t even know ducks could do that.'],
 combo:['Combo! You’re on a roll.','Three in a day. Who even are you?'],
 goal:['Goal hit. Anything more is a bonus.','That’s today done. Proud of you.'],
 level:['Level up! I’m putting on my fancy feathers.','New level. New title. Same great duck.'],
 unlock:['Pattern unlocked. That one’s yours now.','You beat the checkpoint. Crystal collected.'],
 sleepy:['Zzz… (tap me when you’re back)','I’ll just rest my eyes. Wake me for the next problem.'],
 rest:['Rest is training too. See you tomorrow.','Good work. Your brain keeps practising while you sleep.'],
 tip:['Tip: press / for the terminal.','Tip: “Needed help” is not a failure. It schedules a review.','Tip: the checkpoint at the end of a topic unlocks a crystal.','Tip: one problem keeps your streak. Two is the goal.','Tip: if you’re stuck, the ladder unlocks hints as the timer runs.','Tip: say the problem out loud. It works, I promise.','Tip: brute force first, then optimise.','Tip: try the Konami code. Just saying.','Tip: “Took effort” brings a problem back in 7 days.','Tip: hot 2026 problems were asked by 3+ big companies recently.']
};
function quackLine(kind,rnd,last,vars){
  const list=QUACK[kind]||QUACK.tip;if(!list.length)return '';
  let i=Math.floor((Number.isFinite(rnd)?rnd:0)*list.length)%list.length;
  if(list.length>1&&list[i]===last)i=(i+1)%list.length;
  return list[i].replace(/\{(\w+)\}/g,(m,k)=>vars&&vars[k]!=null?String(vars[k]):m);
}
function greetKind(s,now){
  const si=streakInfo(s,now),c=dayCounts(s),t=ymd(now),past=Object.keys(c).filter(d=>c[d]>0&&d<t).sort(),last=past[past.length-1],h=now.getHours();
  if(!c[t]&&last&&gap(last,t)>=4)return {kind:'comeback'};
  if(si.streak>=3)return {kind:'streak',vars:{n:si.streak}};
  if(h>=22||h<5)return {kind:'night'};
  if(h>=5&&h<11)return {kind:'morning'};
  return {kind:'hello'};
}

/* ---- Zeigarnik nudge: the unfinished cluster closest to done in the current topic ---- */
function openCluster(topics,s){
  const t=currentTopic(topics,s);if(!t)return null;
  const gs=groupsOf(t.problems);let best=null;
  for(const g of gs){if(!g.name)continue;const core=g.items.filter(p=>p.level==='core'),list=core.length?core:g.items,d=list.filter(p=>s.done[p.slug]).length;
    if(d>0&&d<list.length){const left=list.length-d;if(!best||left<best.left)best={t,name:g.name,done:d,total:list.length,left,next:list.find(p=>!s.done[p.slug]).slug};}}
  return best;
}
/* ---- tomorrow's teaser ---- */
function teaser(topics,s,now){
  const nx=nextNew(topics,s,1)[0],e=nx&&indexOf(topics)[nx.slug];
  const c=dayCounts(s),t=ymd(now);
  return {next:e?{slug:nx.slug,title:e.p.title,topic:e.t.title,group:e.p.group,cp:nx.cp}:null,bigChest:(c[t]||0)>0};
}
const goldSun=(si)=>!!si.today&&si.streak>=7&&si.streak%7===0;

/* ---- reminders: a daily calendar event (floating local time) ---- */
function parsePlanTime(plan){
  const m=/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?/i.exec(String(plan||''));if(!m)return '';
  let h=+m[1];const mi=m[2]?+m[2]:0,ap=(m[3]||'').toLowerCase().replace(/\./g,'');
  if(!m[2]&&!ap)return '';if(mi>59||h>23||(ap&&(h<1||h>12)))return '';
  if(ap==='pm'&&h<12)h+=12;if(ap==='am'&&h===12)h=0;
  return pad(h)+':'+pad(mi);
}
function icsFor(hhmm,startDay,url,plan){
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(hhmm))return '';
  const d=startDay.replace(/-/g,''),t=hhmm.replace(':','')+'00',[h,m]=hhmm.split(':').map(Number),e=new Date(2000,0,1,h,m+30),et=pad(e.getHours())+pad(e.getMinutes())+'00';
  const endDay=e.getDate()!==1?ymd(shift(parseDay(startDay),1)).replace(/-/g,''):d;
  const escI=x=>String(x).replace(/\\/g,'\\\\').replace(/;/g,'\;').replace(/,/g,'\\,').replace(/\n/g,'\\n');
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//DSA Step by Step//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT',
    'UID:dsa-step-daily-'+d+t+'@dsa-step-by-step','DTSTAMP:'+d+'T000000Z','DTSTART:'+d+'T'+t,'DTEND:'+endDay+'T'+et,'RRULE:FREQ=DAILY',
    'SUMMARY:'+escI('DSA: one problem (Quack is waiting)'),'DESCRIPTION:'+escI((plan?'Your plan: '+plan+'\n':'')+'One problem keeps the streak. Two is the goal.\n'+url),'URL:'+url,
    'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+escI('Time for DSA'),'TRIGGER:-PT5M','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n')+'\r\n';
}

/* ---- Konami + terminal commands ---- */
const KONAMI=['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
function konamiStep(pos,key){
  const k=key.length===1?key.toLowerCase():key,seq=KONAMI.slice(0,pos).concat(k);
  for(let L=Math.min(seq.length,KONAMI.length);L>0;L--){let ok=true;for(let i=0;i<L;i++)if(seq[seq.length-L+i]!==KONAMI[i]){ok=false;break;}if(ok)return L;}
  return 0;
}
const COMMANDS=[
 ['help','list commands'],['today','go to Today'],['next','start the next problem'],['review','go to reviews'],['path','open the path'],['progress','open progress'],
 ['streak','show your streak'],['xp','show XP and level'],['quests','show today’s quests'],['goto','goto <topic>: open a topic'],['motivate','a kind line'],
 ['fortune','a dev fortune cookie'],['duck','Quack does a trick'],['turbo','hyperspeed for 10 s'],['matrix','falling glyphs for 5 s'],
 ['theme','theme sunset|midnight'],['sound','sound on|off'],['clear','clear the screen'],['exit','close the terminal']
];
const FORTUNES=['There are two hard things in CS: cache invalidation, naming things, and off-by-one errors.','It works on my machine. Ship the machine.','A hash map a day keeps the O(n²) away.','Today’s bug is tomorrow’s interview story.','99 little bugs in the code. Take one down, patch it around. 127 little bugs in the code.','Recursion: see “recursion”.','The best time to start was yesterday. The second best is this problem.','// TODO: be kind to yourself','Premature optimisation is the root of all evil. Brute force first.','You miss 100% of the problems you don’t open.','Your future self is a senior engineer. Be nice to them.','Talk to the duck. The duck knows.'];
function parseCommand(line){
  const parts=String(line||'').trim().replace(/^\/+/, '').split(/\s+/).filter(Boolean),cmd=(parts[0]||'').toLowerCase();
  return {cmd,args:parts.slice(1),known:COMMANDS.some(c=>c[0]===cmd)};
}
function completeCommand(line,topics){
  const raw=String(line||''),lead=raw.match(/^\s*/)[0],t=raw.slice(lead.length),sp=t.indexOf(' ');
  if(sp<0){const m=COMMANDS.map(c=>c[0]).filter(c=>c.startsWith(t.toLowerCase()));if(m.length===1)return {line:m[0]+' ',options:m};return {line:raw,options:m,common:commonPrefix(m)};}
  const cmd=t.slice(0,sp).toLowerCase(),arg=t.slice(sp+1).toLowerCase();let opts=[];
  if(cmd==='goto')opts=(topics||[]).map(x=>x.id).filter(id=>id.startsWith(arg));
  else if(cmd==='theme')opts=THEMES.filter(x=>x.startsWith(arg));
  else if(cmd==='sound')opts=['on','off'].filter(x=>x.startsWith(arg));
  if(opts.length===1)return {line:cmd+' '+opts[0],options:opts};
  const cp=commonPrefix(opts);return {line:cp&&cp.length>arg.length?cmd+' '+cp:raw,options:opts,common:cp};
}
function commonPrefix(a){if(!a.length)return '';let p=a[0];for(const x of a)while(!x.startsWith(p))p=p.slice(0,-1);return p;}
function findTopic(topics,q){q=String(q||'').toLowerCase().trim();if(!q)return null;
  if(/^\d+$/.test(q)){const n=+q;return topics.find(t=>t.step===n)||null;}
  return topics.find(t=>t.id===q)||topics.find(t=>t.id.startsWith(q))||topics.find(t=>t.title.toLowerCase().includes(q))||null;}
/* phase skill bars for the character sheet */
function phaseSkills(topics,s){return groupPhases(topics).map(g=>{let n=0,d=0;for(const t of g.topics)for(const p of t.problems)if(p.level==='core'){n++;if(s.done[p.slug])d++;}return {name:g.name,done:d,total:n,unl:g.topics.filter(t=>s.unlocked[t.id]).length,topics:g.topics.length};});}
const PHASE_COLORS=['#5fe3ff','#ff5fc8','#ffa45c','#8f7cff','#ffd86b','#5ef2c2','#ff5c8a'];
const PHASE_NAMES=['Foundations','Core patterns','Trees, heaps & greedy','Graphs','Dynamic programming','Extra toolkit','Interview mode'];
const phaseIndex=name=>{const i=PHASE_NAMES.indexOf(name);return i<0?0:i;};
