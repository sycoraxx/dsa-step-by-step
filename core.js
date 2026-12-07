/* DSA Step by Step: pure logic (no DOM). Shared by app.js and the node unit tests. */
'use strict';
const SLUG=/^[a-z0-9-]+$/,DATE=/^\d{4}-\d{2}-\d{2}$/,GID=/^[a-f0-9]{8,64}$/i,TID=/^[A-Za-z0-9_.-]{1,80}$/,WK=/^\d{4}-W\d{2}$/;
const BADKEY=new Set(['__proto__','constructor','prototype']);
const NOTE_LOCK_OPTS=[5,7,10],IV=[1,3,7,21],FEELS=['easy','effort','help'],FOCUS_OPTS=[15,20,25,30,45];
const DEF={floor:1,goal:2,bonus:3,focusMins:25,plan:'',remind:'',notify:false,theme:'sunset',fx:true,wear:null,reviewCap:4,targets:[],interviewDate:'',battery:true,noteLock:7};
const THEMES=['sunset','midnight','focus','light'];
const GRADE_IDS=['again','good','easy'];
const TAG_IDS=['pattern','edge','tle','bug'];
const TAG_NAMES={pattern:'Missed the pattern',edge:'Edge case',tle:'Too slow / TLE',bug:'Bug in my code'};
const TAG_TIPS={pattern:'Before you code, spend two minutes naming the pattern: read the constraints and the topic’s “Spot it when” clues, then pick one out loud.',
  edge:'Before you submit, test empty input, one element, all duplicates and the max size.',
  tle:'Read the constraints first: n up to 10^5 needs O(n log n) or better. Write the complexity down before you code.',
  bug:'Dry-run your code by hand on a tiny example, and watch off-by-ones in loop bounds and indices.'};
/* per-entry stamps for merge-safe sync: s.mod['<map>/<key>'] = epoch ms (a stamp without a value = tombstone) */
const NOTE_MAX=20000; /* per-note cap (v4 notes: up to ~20k characters) */
const MAPS=['done','feel','tags','early','reviews','notes','conf','unlocked','ach'];
const MODKEY=/^(done|feel|tags|early|reviews|notes|conf|unlocked|ach|settings|introOf)\/[A-Za-z0-9_.-]{1,80}$/;
const DEVK=/^[A-Za-z0-9_-]{1,40}$/;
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
const round2=x=>Math.round(x*100)/100;
const dlist=(a,n)=>Array.isArray(a)?a.filter(d=>typeof d==='string'&&DATE.test(d)).slice(-(n||30)):[];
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
/* every company present in the data, MAJORS first then by problem count (for the targets picker) */
function companyList(topics){const c={};for(const t of topics)for(const p of t.problems)for(const x of p.companies)c[x.name]=(c[x.name]||0)+1;
  const maj=MAJORS.filter(m=>c[m]);return maj.concat(Object.keys(c).filter(k=>!MAJORS.includes(k)).sort((a,b)=>c[b]-c[a]||(a<b?-1:1)));}
function groupsOf(list){const out=[];for(const p of list){const g=p.group||'';const last=out[out.length-1];if(last&&last.name===g)last.items.push(p);else out.push({name:g,items:[p]});}return out;}
function empty(){return {v:3,done:{},feel:{},tags:{},early:{},reviews:{},sessions:{},notes:{},conf:{},unlocked:{},ach:{},settings:Object.assign({},DEF,{targets:[]}),seen:{introOf:{},recapWeek:'',onboarded:false,rest:''},mod:{},resetAt:0,updated:''};}
function cleanSettings(o){
  const s=Object.assign({},DEF,{targets:[]});if(!isObj(o))return s;
  s.floor=clampN(o.floor,1,10,1);s.goal=clampN(o.goal,s.floor,15,Math.max(DEF.goal,s.floor));s.bonus=clampN(o.bonus,s.goal,20,Math.max(DEF.bonus,s.goal));
  s.focusMins=FOCUS_OPTS.includes(+o.focusMins)?+o.focusMins:DEF.focusMins;s.plan=typeof o.plan==='string'?o.plan.slice(0,80):'';
  s.remind=typeof o.remind==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(o.remind)?o.remind:'';
  s.notify=o.notify===true;s.theme=THEMES.includes(o.theme)?o.theme:'sunset';s.fx=o.fx!==false;
  s.wear=Array.isArray(o.wear)?[...new Set(o.wear.filter(x=>typeof x==='string'&&COSMETIC_IDS.includes(x)))].slice(0,6):null;
  s.reviewCap=clampN(o.reviewCap,1,15,DEF.reviewCap);
  s.noteLock=NOTE_LOCK_OPTS.includes(+o.noteLock)?+o.noteLock:DEF.noteLock;
  const seenT=new Set();s.targets=(Array.isArray(o.targets)?o.targets:[]).filter(x=>typeof x==='string').map(x=>x.trim().slice(0,40)).filter(x=>x&&!seenT.has(x.toLowerCase())&&seenT.add(x.toLowerCase())).slice(0,3);
  s.interviewDate=typeof o.interviewDate==='string'&&DATE.test(o.interviewDate)?o.interviewDate:'';
  s.battery=o.battery!==false;
  return s;
}
/* ---- reviews: v3 record {due, ivl, ease, reps, lapses, mastered, log, fail, sched:[[eventDay, dueDay|null]]} ---- */
function cleanReview(r){
  if(!isObj(r))return null;
  const log=dlist(r.log,30),mastered=r.mastered===true,due=typeof r.due==='string'&&DATE.test(r.due)?r.due:null;
  if(!mastered&&!due)return null;
  const fail=dlist(r.fail,30).filter(d=>log.includes(d));
  const sched=(Array.isArray(r.sched)?r.sched:[]).filter(e=>Array.isArray(e)&&e.length===2&&typeof e[0]==='string'&&DATE.test(e[0])&&(e[1]===null||(typeof e[1]==='string'&&DATE.test(e[1])))).map(e=>[e[0],e[1]]).slice(-40);
  const ease=Number.isFinite(+r.ease)&&r.ease!==null&&r.ease!==''?Math.min(3,Math.max(1.3,round2(+r.ease))):2.3;
  return {due:mastered?null:due,ivl:clampN(r.ivl,1,3650,1),ease,reps:clampN(r.reps,0,9999,0),lapses:clampN(r.lapses,0,9999,0),mastered,log,fail,sched};
}
/* the v2 schedule (1→3→7→21 stages), replayed so history-derived stats stay identical after migration */
function oldSched(feel,d0,log,fail){
  let stage,due;if(feel==='help'){stage=0;due=addDays(d0,1);}else{stage=2;due=addDays(d0,7);}
  const out=[[d0,due]],fails=fail.slice();
  for(const e of log.slice().sort()){const fi=fails.indexOf(e);
    if(fi>=0){fails.splice(fi,1);stage=0;due=addDays(e,1);}
    else if(stage>=3){out.push([e,null]);break;}
    else{stage++;due=addDays(e,IV[stage]);}
    out.push([e,due]);}
  return out.slice(-40);
}
function fromV2Review(r,feel,d0){
  if(!isObj(r))return null;
  const log=dlist(r.log,30),mastered=r.mastered===true,due=typeof r.due==='string'&&DATE.test(r.due)?r.due:null;
  if(!mastered&&!due)return null;
  const fail=dlist(r.fail,30).filter(d=>log.includes(d)),stage=clampN(r.stage,0,3,0);
  return {due:mastered?null:due,ivl:IV[stage],ease:2.3,reps:Math.max(0,log.length-fail.length),lapses:fail.length,mastered,log,fail,
    sched:typeof d0==='string'&&DATE.test(d0)?oldSched(feel,d0,log,fail):[]};
}
/* stage 0..3 for progress pips (derived from the interval) */
const stageOf=r=>!r?0:r.mastered?3:r.ivl>=14?3:r.ivl>=7?2:r.ivl>=3?1:0;
/* v1 (done/revisit/redone) → a v2-shaped object; clean() then lifts it to v3 */
function migrate(o){
  const s={v:2,done:{},feel:{},reviews:{},seen:{onboarded:false},updated:''},ok=(k,v)=>SLUG.test(k)&&typeof v==='string'&&DATE.test(v),m=k=>isObj(o[k])?o[k]:{};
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
  if(o.v!==2&&o.v!==3&&(isObj(o.done)||isObj(o.revisit)||isObj(o.redone)))o=migrate(o);
  const v3=o.v===3,s=empty(),dmap=(src,dst,test)=>{if(isObj(src))for(const k of Object.keys(src))if(SLUG.test(k)&&test(src[k]))dst[k]=src[k];};
  dmap(o.done,s.done,v=>typeof v==='string'&&DATE.test(v));
  dmap(o.feel,s.feel,v=>FEELS.includes(v));
  if(isObj(o.reviews))for(const k of Object.keys(o.reviews)){if(!SLUG.test(k))continue;const r=v3?cleanReview(o.reviews[k]):fromV2Review(o.reviews[k],s.feel[k],s.done[k]);if(r)s.reviews[k]=r;}
  dmap(o.notes,s.notes,v=>typeof v==='string'&&v.length>0);for(const k of Object.keys(s.notes))s.notes[k]=s.notes[k].slice(0,NOTE_MAX);
  if(isObj(o.sessions))for(const k of Object.keys(o.sessions)){const x=o.sessions[k];if(!DATE.test(k)||!isObj(x))continue;
    if(v3){const day={};for(const dv of Object.keys(x)){const e=x[dv];if(!DEVK.test(dv)||BADKEY.has(dv)||!isObj(e))continue;const m=clampN(e.mins,0,1440,0);if(m)day[dv]={mins:m,ts:Math.max(0,Math.floor(+e.ts)||0)};}if(Object.keys(day).length)s.sessions[k]=day;}
    else{const n=clampN(x.mins,0,1440,0);if(n)s.sessions[k]={legacy:{mins:n,ts:0}};}}
  if(isObj(o.conf))for(const k of Object.keys(o.conf)){const x=o.conf[k];if(!okId(k)||!isObj(x))continue;const c={};for(const f of ['before','after']){const n=+x[f];if(Number.isInteger(n)&&n>=1&&n<=5)c[f]=n;}if(c.before||c.after)s.conf[k]=c;}
  if(isObj(o.unlocked))for(const k of Object.keys(o.unlocked)){const v=o.unlocked[k];if(okId(k)&&typeof v==='string'&&DATE.test(v))s.unlocked[k]=v;}
  if(isObj(o.ach))for(const k of Object.keys(o.ach)){const v=o.ach[k];if(/^[a-z0-9-]{1,40}$/.test(k)&&typeof v==='string'&&DATE.test(v))s.ach[k]=v;}
  if(v3){
    if(isObj(o.tags))for(const k of Object.keys(o.tags)){const x=o.tags[k];if(!SLUG.test(k)||!isObj(x))continue;const m={};for(const g of TAG_IDS){const l=dlist(x[g],30);if(l.length)m[g]=l;}if(Object.keys(m).length)s.tags[k]=m;}
    dmap(o.early,s.early,v=>typeof v==='string'&&DATE.test(v));
    if(isObj(o.mod))for(const k of Object.keys(o.mod)){const v=+o.mod[k];if(MODKEY.test(k)&&Number.isFinite(v)&&v>0)s.mod[k]=Math.floor(v);}
    const ra=+o.resetAt;s.resetAt=Number.isFinite(ra)&&ra>0?Math.floor(ra):0;
  }
  s.settings=cleanSettings(o.settings);
  if(isObj(o.seen)){const x=o.seen;if(isObj(x.introOf))for(const k of Object.keys(x.introOf))if(okId(k)&&x.introOf[k]===true)s.seen.introOf[k]=true;
    if(typeof x.recapWeek==='string'&&WK.test(x.recapWeek))s.seen.recapWeek=x.recapWeek;s.seen.onboarded=x.onboarded===true;if(typeof x.rest==='string'&&DATE.test(x.rest))s.seen.rest=x.rest;}
  if(typeof o.updated==='string'&&tms(o.updated))s.updated=new Date(tms(o.updated)).toISOString();
  return s;
}
function canon(v){if(Array.isArray(v))return '['+v.map(canon).join(',')+']';if(isObj(v))return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}';return JSON.stringify(v===undefined?null:v);}
const sameProgress=(a,b)=>canon(Object.assign({},a,{updated:''}))===canon(Object.assign({},b,{updated:''}));

/* ---- stamps ---- */
/* stamp(s, map, key[, ms]): record that s[map][key] (or settings[key] for map 'settings', seen.introOf[key] for
   'introOf') changed now. Always strictly newer than the entry's previous stamp, so a device never loses to itself. */
function stamp(s,map,key,ms){if(!s.mod)s.mod={};const k=map+'/'+key;if(!MODKEY.test(k))return 0;const t=Math.max(Math.floor(+ms||Date.now()),(s.mod[k]||0)+1);s.mod[k]=t;return t;}
const modOf=(s,map,key)=>(s.mod&&s.mod[map+'/'+key])||0;
/* restamp(before, after[, ms]): stamp every entry that differs between two snapshots (safety net for direct writes) */
function restamp(before,after,ms){
  ms=Math.floor(+ms||Date.now());if(!isObj(before)||!isObj(after))return after;
  for(const m of MAPS){const a=isObj(before[m])?before[m]:{},b=isObj(after[m])?after[m]:{};
    for(const k of new Set(Object.keys(a).concat(Object.keys(b))))if(canon(a[k])!==canon(b[k]))stamp(after,m,k,ms);}
  const sa=isObj(before.settings)?before.settings:{},sb=isObj(after.settings)?after.settings:{};
  for(const k of new Set(Object.keys(sa).concat(Object.keys(sb))))if(canon(sa[k])!==canon(sb[k]))stamp(after,'settings',k,ms);
  const ia=(before.seen&&before.seen.introOf)||{},ib=(after.seen&&after.seen.introOf)||{};
  for(const k of new Set(Object.keys(ia).concat(Object.keys(ib))))if(!!ia[k]!==!!ib[k])stamp(after,'introOf',k,ms);
  return after;
}

/* ---- focus minutes: one sub-entry per device per day, so two devices never overwrite each other ---- */
function sessionMins(s,d){const x=s.sessions[d];let mins=0;if(x)for(const k of Object.keys(x))mins+=x[k].mins||0;return Math.min(1440,mins);}
/* {mins: focus minutes across devices, devices: how many devices focused that day, count: problems solved + reviews done that day} */
function sessionTotals(s,d){const x=s.sessions[d];return {mins:sessionMins(s,d),devices:x?Object.keys(x).length:0,count:dayCounts(s)[d]||0};}
function addFocus(s,day,mins,dev,ms){
  if(!DATE.test(day))return 0;dev=DEVK.test(dev||'')&&!BADKEY.has(dev)?dev:'local';
  const x=s.sessions[day]=s.sessions[day]||{},cur=x[dev]?x[dev].mins:0,m=Math.max(0,Math.round(+mins)||0);
  x[dev]={mins:Math.min(1440,cur+m),ts:Math.floor(+ms||Date.now())};return x[dev].mins;
}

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

/* ---- SM-2-lite scheduling ---- */
/* first review after a solve: help → 1 d; effort → 3 d; easy → none unless a gate (checkpoint) problem (7 d);
   an early unlock ("What did you try?") always means ivl 1 and ease − 0.2 */
function firstReview(feel,early,gate,today){
  let ivl,ease;
  if(feel==='help'){ivl=1;ease=2.1;}else if(feel==='effort'){ivl=3;ease=2.4;}else if(gate){ivl=7;ease=2.6;}else if(early){ivl=1;ease=2.3;}else return null;
  if(early){ivl=1;ease=Math.max(1.3,round2(ease-0.2));}
  const due=addDays(today,ivl);
  return {due,ivl,ease,reps:0,lapses:0,mastered:false,log:[],fail:[],sched:[[today,due]]};
}
function afterSolve(s,slug,feel,today,isCheckpoint,ms){
  if(!s.done[slug]){s.done[slug]=today;stamp(s,'done',slug,ms);}
  s.feel[slug]=feel;stamp(s,'feel',slug,ms);
  const r=firstReview(feel,!!s.early[slug],!!isCheckpoint,today);
  if(r)s.reviews[slug]=r;else delete s.reviews[slug];
  stamp(s,'reviews',slug,ms);
}
/* grade: 'again' | 'good' | 'easy' (true → 'good', false → 'again' for older callers). A pass when the previous
   interval was ≥ 14 days masters the problem (it leaves the rotation). */
function afterReview(s,slug,grade,today,ms){
  const r=s.reviews[slug];if(!r)return null;
  const g=grade===true?'good':grade===false?'again':GRADE_IDS.includes(grade)?grade:'good',prev=r.ivl||1;
  r.log=r.log.concat(today).slice(-30);if(!r.fail)r.fail=[];
  if(g==='again'){r.fail=r.fail.concat(today).slice(-30);r.lapses=(r.lapses||0)+1;r.ivl=1;r.ease=Math.max(1.3,round2((r.ease||2.3)-0.2));r.mastered=false;r.due=addDays(today,1);}
  else{
    if(g==='good')r.ivl=Math.min(3650,Math.max(prev+1,Math.round(prev*(r.ease||2.3))));
    else{r.ivl=Math.min(3650,Math.max(prev+2,Math.round(prev*(r.ease||2.3)*1.3)));r.ease=Math.min(3,round2((r.ease||2.3)+0.15));}
    r.reps=(r.reps||0)+1;
    if(prev>=14){r.mastered=true;r.due=null;}else{r.mastered=false;r.due=addDays(today,r.ivl);}
  }
  r.sched=(r.sched||[]).concat([[today,r.due]]).slice(-40);
  stamp(s,'reviews',slug,ms);
  return r;
}
/* preview of where each grade would send a review (for button labels: "Got it · 8 days") */
function gradePreview(r){if(!r)return null;const out={};for(const g of GRADE_IDS){const c=JSON.parse(JSON.stringify(r)),t={reviews:{x:c},mod:{}};const n=afterReview(t,'x',g,'2000-01-01',1);out[g]=n.mastered?'mastered':n.ivl;}return out;}
function unsolve(s,slug,ms){
  for(const m of ['done','feel','reviews'])if(slug in s[m]||modOf(s,m,slug)){delete s[m][slug];stamp(s,m,slug,ms);}
}
/* "Unlock early": a one-line note (≥ 8 chars) saved to the notes as "Tried: …", and an earlier first review */
function unlockEarly(s,slug,note,today,ms){
  const text=String(note==null?'':note).replace(/\s+/g,' ').trim().slice(0,300);if(text.length<8||!SLUG.test(slug))return false;
  const prev=s.notes[slug];s.notes[slug]=((prev?prev+'\n':'')+'Tried: '+text).slice(-NOTE_MAX);stamp(s,'notes',slug,ms);
  if(!s.early[slug]){s.early[slug]=today;stamp(s,'early',slug,ms);}
  return true;
}
function addTag(s,slug,tag,today,ms){
  if(!TAG_IDS.includes(tag)||!SLUG.test(slug)||!DATE.test(today))return false;
  const m=Object.assign({},s.tags[slug]);m[tag]=(m[tag]||[]).concat(today).slice(-30);s.tags[slug]=m;stamp(s,'tags',slug,ms);return true;
}
function setNote(s,slug,text,ms){if(!SLUG.test(slug))return;const v=String(text==null?'':text).slice(0,NOTE_MAX);if(v)s.notes[slug]=v;else delete s.notes[slug];stamp(s,'notes',slug,ms);}
function setConf(s,id,which,n,ms){if(!okId(id)||!['before','after'].includes(which))return false;n=+n;if(!Number.isInteger(n)||n<1||n>5)return false;s.conf[id]=Object.assign({},s.conf[id],{[which]:n});stamp(s,'conf',id,ms);return true;}
/* setSetting: validated through cleanSettings (rhythm keeps floor ≤ goal ≤ bonus); stamps every key that changed */
function setSetting(s,key,value,ms){
  const old=s.settings,nw=['floor','goal','bonus'].includes(key)?setRhythm(old,key,value):cleanSettings(Object.assign({},old,{[key]:value}));
  for(const k of Object.keys(nw))if(canon(old[k])!==canon(nw[k]))stamp(s,'settings',k,ms);
  s.settings=nw;return nw;
}
function markIntro(s,id,ms){if(!okId(id)||s.seen.introOf[id])return;s.seen.introOf[id]=true;stamp(s,'introOf',id,ms);}
function unlockTopic(s,id,day,ms){if(!okId(id)||s.unlocked[id])return false;s.unlocked[id]=day;stamp(s,'unlocked',id,ms);return true;}
function grantAch(s,ids,day,ms){const got=[];for(const id of ids||[])if(/^[a-z0-9-]{1,40}$/.test(id)&&!s.ach[id]){s.ach[id]=day;stamp(s,'ach',id,ms);got.push(id);}return got;}
/* Start over: a fresh state that remembers when it was reset, so merging with another device's older data can't
   bring the old progress back. Settings are kept (re-stamped). */
function resetState(prev,ms){
  ms=Math.floor(+ms||Date.now());const s=empty();s.resetAt=ms;
  if(prev&&isObj(prev.settings))s.settings=cleanSettings(prev.settings);
  for(const k of Object.keys(s.settings))s.mod['settings/'+k]=ms;
  s.seen.onboarded=true;s.updated=new Date(ms).toISOString();return s;
}

const dueReviews=(s,today)=>Object.keys(s.reviews).filter(k=>{const r=s.reviews[k];return !r.mastered&&r.due&&r.due<=today;}).sort((a,b)=>{const x=s.reviews[a].due,y=s.reviews[b].due;return x<y?-1:x>y?1:a<b?-1:a>b?1:0;});
function reviewsDoneOn(s,day){let n=0;for(const k of Object.keys(s.reviews))for(const d of s.reviews[k].log)if(d===day)n++;return n;}
/* daily cap: { today: due slugs for today (oldest first, cap minus reviews already done today), overdue: how many more
   are waiting beyond the cap, upcoming: [{slug,due}] in the next 7 days, all: every due slug } */

/* Review note lock: while a review is due (and not yet redone today), the saved note stays hidden;
   inside a review session it unlocks after settings.noteLock minutes. */
function noteDueLocked(s,slug,today){const r=s.reviews[slug];if(!r||r.mastered||!DATE.test(r.due||'')||r.due>today)return false;if((r.log||[]).includes(today))return false;return !!(s.notes[slug]&&String(s.notes[slug]).trim());}
function reviewsDue(s,today,cap){
  cap=clampN(cap==null?s.settings.reviewCap:cap,1,15,DEF.reviewCap);
  const all=dueReviews(s,today),slots=Math.max(0,cap-reviewsDoneOn(s,today)),end=addDays(today,7),up=[];
  for(const k of Object.keys(s.reviews)){const r=s.reviews[k];if(!r.mastered&&r.due&&r.due>today&&r.due<=end)up.push({slug:k,due:r.due});}
  up.sort((a,b)=>a.due<b.due?-1:a.due>b.due?1:a.slug<b.slug?-1:1);
  return {today:all.slice(0,slots),overdue:Math.max(0,all.length-slots),upcoming:up,all,cap};
}
/* spreadOverdue: everything due beyond today's cap is re-dated, oldest first, to at most perDay per day from
   tomorrow (days that already hold reviews count toward their limit). Returns {moved, until, changes:[{slug,from,to}]}. */
function spreadOverdue(s,today,perDay,ms){
  const R=reviewsDue(s,today),per=clampN(perDay==null?R.cap:perDay,1,15,R.cap),rest=R.all.slice(R.today.length),load={},changes=[];
  for(const k of Object.keys(s.reviews)){const r=s.reviews[k];if(!r.mastered&&r.due&&r.due>today)load[r.due]=(load[r.due]||0)+1;}
  let day=addDays(today,1),guard=0;
  for(const k of rest){while((load[day]||0)>=per&&guard++<5000)day=addDays(day,1);const r=s.reviews[k],from=r.due;r.due=day;r.sched=(r.sched||[]).concat([[today,day]]).slice(-40);load[day]=(load[day]||0)+1;stamp(s,'reviews',k,ms);changes.push({slug:k,from,to:day});}
  return {moved:changes.length,until:changes.length?changes[changes.length-1].to:null,changes};
}
function indexOf(topics){const ix={};for(const t of topics)for(const p of t.problems)ix[p.slug]={t,p};return ix;}
/* ---- side tracks (e.g. AtCoder's Educational DP Contest): first-class problems for state, XP, streaks, quests, notes
   and reviews, but never part of the main path (queue, gates, zones, totals, pace, interview plan, topic unlocks). ---- */
const SIDE_URL=/^https:\/\/atcoder\.jp\/[A-Za-z0-9_\-\/.]*$/;
function normSide(d,main){
  const mainSlugs=new Set(),ids=new Set(),seen=new Set();for(const t of main||[]){ids.add(t.id);for(const p of t.problems)mainSlugs.add(p.slug);}
  const dp1=(main||[]).find(t=>t.id==='dp-1d');
  return (Array.isArray(d&&d.sidetracks)?d.sidetracks:[]).filter(isObj).map((t,i)=>{
    let id=String(t.id||'').replace(/[^A-Za-z0-9_.-]/g,'-').slice(0,70);if(!id||BADKEY.has(id))id='side'+i;if(ids.has(id))id='side-'+i+'-'+id;ids.add(id);
    const url=typeof t.url==='string'&&SIDE_URL.test(t.url)?t.url:'',m=/^https:\/\/atcoder\.jp\/contests\/([a-z0-9_-]+)\/?$/.exec(url);
    const problems=(Array.isArray(t.problems)?t.problems:[]).filter(p=>isObj(p)&&typeof p.id==='string'&&SLUG.test(p.id)&&!BADKEY.has(p.id)&&!mainSlugs.has(p.id)&&!seen.has(p.id)&&typeof p.url==='string'&&SIDE_URL.test(p.url)&&seen.add(p.id)).map(p=>({
      slug:p.id,letter:String(p.letter||'').replace(/[^A-Za-z0-9]/g,'').slice(0,3),title:String(p.title||p.id),url:p.url,
      diff:['Easy','Medium','Hard'].includes(p.diff)?p.diff:'',level:['core','extra','stretch'].includes(p.level)?p.level:'extra',
      hint:String(p.hint||''),approach:String(p.approach||''),group:String(p.group||'').trim().slice(0,60),
      related:(Array.isArray(p.related)?p.related:[]).filter(x=>typeof x==='string'&&mainSlugs.has(x)).slice(0,3),companies:[],hot:false,side:true,track:id}));
    const own=typeof t.template==='string'&&t.template.trim()?t.template:'';
    return {id,side:true,title:String(t.title||'Side track'),platform:String(t.platform||'').slice(0,30),url,editorial:m?'https://atcoder.jp/contests/'+m[1]+'/editorial':'',
      intro:String(t.intro||''),when:String(t.when||''),afterStep:Number.isFinite(+t.afterStep)?+t.afterStep:Infinity,
      template:own||(dp1?dp1.template:''),templateNote:own?'':(dp1&&dp1.template?'From DP 1 on the main path: the same recursion → memo → table idea.':''),
      step:null,phase:'',tier:0,weeks:'',why:'',mindset:'',learn:[],spot:'',walkthrough:null,checkpoint:'',checkpoint2:'',twistNote:'',problems};
  }).filter(t=>t.problems.length);
}
const sideOf=topics=>topics&&Array.isArray(topics.side)?topics.side:[];
/* main index plus side-track problems ({t: the track, p}) — for lookups, XP and state; main-path maths keep indexOf() */
function fullIndex(topics){const ix=indexOf(topics);for(const t of sideOf(topics))for(const p of t.problems)if(!ix[p.slug])ix[p.slug]={t,p};return ix;}
function sideProgress(t,s){let done=0,core=0,coreDone=0;for(const p of t.problems){const d=!!s.done[p.slug];if(d)done++;if(p.level==='core'){core++;if(d)coreDone++;}}return {done,total:t.problems.length,core,coreDone};}
function sideReached(topics,s,t){if(s.unlocked['dp-1d'])return true;const cur=currentTopic(topics,s);return !cur||cur.step>=t.afterStep;}
/* Today's optional side-track drill: the next unsolved recommended (core) problem of a reached track; one per day */
function sidePick(topics,s,now){
  const today=ymd(now);
  for(const t of sideOf(topics)){if(!sideReached(topics,s,t)||t.problems.some(p=>s.done[p.slug]===today))continue;const p=t.problems.find(x=>x.level==='core'&&!s.done[x.slug]);if(p)return p.slug;}
  return null;
}
function checkpointOf(t){
  if(t.side)return null;
  if(t.checkpoint){const p=t.problems.find(x=>x.slug===t.checkpoint);if(p&&p.level==='core')return p.slug;}
  const core=t.problems.filter(p=>p.level==='core'&&!p.later),c=core.length?core:t.problems;
  return c.length?c[c.length-1].slug:null;
}
/* ---- two-problem gate: the canonical checkpoint, then a "twist" (checkpoint2) when the data has one ---- */
function gateOf(t){
  if(t.side)return [];
  const cp=checkpointOf(t),out=cp?[cp]:[],c2=t.checkpoint2;
  if(c2&&c2!==cp&&t.problems.some(p=>p.slug===c2)&&!(t.walkthrough&&t.walkthrough.slug===c2))out.push(c2);
  return out;
}
const gatePassed=(t,s)=>{const g=gateOf(t);return g.length>0&&g.every(k=>!!s.done[k]);};
function gateReady(t,s){const g=gateOf(t);if(!g.length||gatePassed(t,s))return false;const gs=new Set(g);return t.problems.every(p=>p.level!=='core'||p.later||gs.has(p.slug)||!!s.done[p.slug]);}
function gateStatus(t,s){const g=gateOf(t);return {ready:gateReady(t,s),passed:gatePassed(t,s),items:g.map((k,i)=>({slug:k,done:!!s.done[k],twist:i===1})),twistNote:g.length>1?String(t.twistNote||''):''};}
/* unlock once every gate problem is done; returns true when this call unlocked it */
function gateUnlock(t,s,day,ms){return gatePassed(t,s)?unlockTopic(s,t.id,day,ms):false;}
const isGate=(t,slug)=>gateOf(t).includes(slug);
function checkpointReady(t,s){return gateReady(t,s);}
function currentTopic(topics,s){return topics.find(t=>t.problems.some(p=>p.level==='core'&&!p.later&&!s.done[p.slug])||gateOf(t).some(k=>!s.done[k]))||topics.find(t=>t.problems.some(p=>!s.done[p.slug]))||null;}
/* next problems on the path; gate problems are withheld and come last in their topic, canonical then twist
   (each {slug, cp:true, gate:i, of:n}). The gate belongs to the main (core) path whatever its level, and is never
   offered from an extras-only lookup.
   Essential Hards (core + later) are core, but never stand between you and a checkpoint: right after a new idea a
   Hard is a cliff. They wait until their topic is behind you and come back spaced out, one after every 2nd core
   problem of the topics that follow ({slug, later:true}). Positions count done problems too, so the plan is stable. */
const isLater=p=>!!p&&p.level==='core'&&p.later===true;
function nextNew(topics,s,n,levels){
  const out=[];levels=levels||['core'];if(n<=0)return out;const main=levels.includes('core'),pend=[];
  const add=(slug,o)=>{out.push(Object.assign({slug},o));return out.length>=n;};
  for(const t of topics){
    const g=gateOf(t),gs=new Set(g);let pos=0;
    for(const p of t.problems){
      if(gs.has(p.slug)||!levels.includes(p.level)||isLater(p))continue;
      if(!s.done[p.slug]&&add(p.slug,{cp:false}))return out;
      if(main&&++pos%2===0&&pend.length&&add(pend.shift(),{cp:false,later:true}))return out;
    }
    if(main)for(let i=0;i<g.length;i++){const k=g[i];if(s.done[k]||!t.problems.some(x=>x.slug===k))continue;if(add(k,{cp:true,gate:i,of:g.length}))return out;}
    if(main)for(const p of t.problems)if(isLater(p)&&!gs.has(p.slug)&&!s.done[p.slug])pend.push(p.slug);
  }
  while(pend.length)if(add(pend.shift(),{cp:false,later:true}))return out;
  return out;
}
function buildQueue(topics,s,now){
  const today=ymd(now),st=s.settings,c=dayCounts(s),doneToday=c[today]||0,ix=indexOf(topics),q=[];
  const due=dueReviews(s,today).filter(k=>ix[k]).slice(0,Math.max(0,Math.min(2,st.reviewCap)-reviewsDoneOn(s,today)));
  for(const k of due)q.push({kind:'review',slug:k});
  const cur=currentTopic(topics,s);
  if(cur&&!s.seen.introOf[cur.id]&&!cur.problems.some(p=>s.done[p.slug])&&(cur.intro||cur.walkthrough||cur.why||(cur.learn&&cur.learn.length)))q.push({kind:'intro',id:cur.id});
  const want=Math.max(st.goal-doneToday-due.length,doneToday<st.goal?1:0);
  const nx=nextNew(topics,s,want+1);
  for(const n of nx.slice(0,want))q.push(n.cp?{kind:'checkpoint',slug:n.slug,gate:n.gate,of:n.of}:n.later?{kind:'new',slug:n.slug,later:true}:{kind:'new',slug:n.slug});
  if(doneToday>=st.goal){
    let m=nx[0];
    if(!m){const ex=nextNew(topics,s,40,['extra','stretch']),tg=st.targets;m=(tg.length&&ex.find(x=>ix[x.slug]&&targetHit(ix[x.slug].p,tg)))||ex[0];}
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
  if(mast)out.push({d:mast,text:'First problem mastered (it left the review rotation)'});
  return out.sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:0);
}
function weekStats(s,start){
  const days=[];for(let i=0;i<7;i++)days.push(ymd(shift(start,i)));
  const set=new Set(days),c=dayCounts(s);let solved=0,reviews=0,mins=0;const unlocked=[];
  for(const k of Object.keys(s.done))if(set.has(s.done[k]))solved++;
  for(const k of Object.keys(s.reviews))for(const d of s.reviews[k].log)if(set.has(d))reviews++;
  for(const d of days)mins+=sessionMins(s,d);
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
/* Main-path problems live on LeetCode. A few essentials with no free LeetCode version come from GeeksforGeeks:
   they carry platform 'GfG' and an allowlisted problem URL (anything else is dropped, never sent to a wrong link). */
const EXT_URL={GfG:/^https:\/\/www\.geeksforgeeks\.org\/problems\/[a-z0-9-]+\/\d+\/?$/};
const extOk=p=>typeof p.platform==='string'&&Object.prototype.hasOwnProperty.call(EXT_URL,p.platform)&&typeof p.url==='string'&&EXT_URL[p.platform].test(p.url);
function normTopics(d){
  const seen=new Set(),ids=new Set();
  const uid=(v,i)=>{let id=String(v||'').replace(/[^A-Za-z0-9_.-]/g,'-').slice(0,70);if(!id||BADKEY.has(id))id='t'+i;if(ids.has(id))id+='-'+i;ids.add(id);return id;};
  const out=(Array.isArray(d&&d.topics)?d.topics:[]).filter(isObj).map((t,i)=>{
    const problems=(Array.isArray(t.problems)?t.problems:[]).filter(p=>isObj(p)&&typeof p.slug==='string'&&SLUG.test(p.slug)&&!seen.has(p.slug)&&(p.platform==null||extOk(p))&&seen.add(p.slug)).map(p=>Object.assign({
      slug:p.slug,title:String(p.title||p.slug),diff:['Easy','Medium','Hard'].includes(p.diff)?p.diff:'',level:['core','extra','stretch'].includes(p.level)?p.level:'extra',hint:String(p.hint||''),approach:String(p.approach||''),group:String(p.group||'').trim().slice(0,60),companies:normCo(p.companies),hot:p.hot===true,later:p.later===true&&p.level==='core'},
      p.platform==null?{}:{platform:p.platform,url:p.url,twin:typeof p.lcTwin==='string'&&SLUG.test(p.lcTwin)?p.lcTwin:'',twinId:Number.isInteger(p.twinId)&&p.twinId>0?p.twinId:0}));
    const w=t.walkthrough,wOk=isObj(w)&&typeof w.slug==='string'&&problems.some(p=>p.slug===w.slug)&&Array.isArray(w.steps)&&w.steps.length>0;
    return {id:uid(t.id,i),step:Number.isFinite(+t.step)?+t.step:i,title:String(t.title||'Topic'),tier:[1,2,3].includes(+t.tier)?+t.tier:1,phase:String(t.phase||'').trim(),weeks:String(t.weeks||''),
      why:String(t.why||''),intro:String(t.intro||''),mindset:String(t.mindset||''),learn:Array.isArray(t.learn)?t.learn.map(String):[],spot:String(t.spot||''),template:String(t.template||''),
      walkthrough:wOk?{slug:w.slug,steps:w.steps.slice(0,6).map(String)}:null,checkpoint:typeof t.checkpoint==='string'?t.checkpoint:'',
      checkpoint2:typeof t.checkpoint2==='string'&&SLUG.test(t.checkpoint2)?t.checkpoint2:'',twistNote:String(t.twistNote||'').slice(0,200),problems};
  }).sort((a,b)=>a.step-b.step);
  out.side=normSide(d,out);
  return out;
}
function groupPhases(topics){const m=new Map();for(const t of topics){if(!m.has(t.phase))m.set(t.phase,{name:t.phase,topics:[],min:t.step});const g=m.get(t.phase);g.topics.push(t);g.min=Math.min(g.min,t.step);}return [...m.values()].sort((a,b)=>a.min-b.min);}

/* ---- failure tags → weak spots ---- */
function weakSpots(topics,s){
  const byTag={pattern:0,edge:0,tle:0,bug:0},ix=indexOf(topics),per={};
  for(const k of Object.keys(s.tags)){const m=s.tags[k],e=ix[k];for(const g of TAG_IDS){const n=(m[g]||[]).length;if(!n)continue;byTag[g]+=n;if(e){const x=per[e.t.id]=per[e.t.id]||{id:e.t.id,title:e.t.title,n:0,tags:{}};x.n+=n;x.tags[g]=(x.tags[g]||0)+n;}}}
  const top=m=>{let b=null;for(const g of TAG_IDS)if((m[g]||0)>0&&(!b||m[g]>m[b]))b=g;return b;};
  const topTag=top(byTag),byTopic=Object.values(per).sort((a,b)=>b.n-a.n||(a.id<b.id?-1:1)).slice(0,3).map(x=>({id:x.id,title:x.title,n:x.n,topTag:top(x.tags)}));
  return {byTag,total:byTag.pattern+byTag.edge+byTag.tle+byTag.bug,topTag,byTopic,tip:topTag?TAG_TIPS[topTag]:''};
}

/* ---- target companies + interview date ---- */
function targetHit(p,targets){
  if(!p||!Array.isArray(targets)||!targets.length)return null;const lt=targets.map(x=>String(x).toLowerCase());
  const m=p.companies.filter(c=>lt.includes(c.name.toLowerCase()));if(!m.length)return null;
  let recent=null;for(const r of RECENT)if(m.some(c=>c.recent===r)){recent=r;break;}
  return {names:m.map(c=>c.name),recent};
}
/* one "target practice" suggestion per day: unsolved, tagged by a target company, never ahead of the path (topics
   up to the current one; in the current topic only non-core problems, so the core order stays intact), not a gate
   problem. Best first: most recent ask, then extra-level Medium, then other non-Hard, then Hard. */
function targetPick(topics,s,today){
  const tg=s.settings.targets;if(!tg||!tg.length)return null;
  const cur=currentTopic(topics,s),lim=cur?cur.step:Infinity,c=[];
  for(const t of topics){if(t.step>lim)continue;const gs=new Set(gateOf(t));
    for(const p of t.problems){if(s.done[p.slug]||gs.has(p.slug))continue;if(t===cur&&p.level==='core')continue;const h=targetHit(p,tg);if(!h)continue;
      const rr=h.recent?RECENT.indexOf(h.recent):3,lv=p.level==='extra'&&p.diff==='Medium'?0:p.diff==='Hard'?2:1;c.push({p,t,h,score:rr*3+lv});}}
  if(!c.length)return null;
  const best=Math.min(...c.map(x=>x.score)),pool=c.filter(x=>x.score===best).sort((a,b)=>hash01('target|'+today+'|'+a.p.slug)-hash01('target|'+today+'|'+b.p.slug));
  const x=pool[0];return {slug:x.p.slug,topic:x.t.id,names:x.h.names,recent:x.h.recent};
}
function interviewPlan(topics,s,now){
  const date=s.settings.interviewDate;if(!date)return null;
  const today=ymd(now),daysLeft=gap(today,date);let coreLeft=0,recent=0;
  for(const t of topics)for(const p of t.problems)if(p.level==='core'){const d=s.done[p.slug];if(!d)coreLeft++;else{const g=gap(d,today);if(g>=0&&g<14)recent++;}}
  const pace=round2(recent/14),perDay=daysLeft>0?round2(coreLeft/daysLeft):coreLeft,onTrack=coreLeft===0||(daysLeft>0&&pace>=perDay);
  const fmt=x=>x>=10?String(Math.round(x)):String(Math.round(x*10)/10);
  let message;
  if(daysLeft<0)message='Your interview date has passed. Set a new one in Settings if there’s another coming.';
  else if(daysLeft===0)message='Interview day. You’ve done the work: warm up with one easy problem, then go.';
  else if(coreLeft===0)message=daysLeft+(daysLeft===1?' day':' days')+' to your interview · core path done. Run mock OA rounds and clear your reviews.';
  else message=daysLeft+(daysLeft===1?' day':' days')+' to your interview · ~'+fmt(perDay)+' core/day keeps you on track'+(onTrack?'.':(pace>0?' (lately ~'+fmt(pace)+'/day).':'.'));
  return {date,daysLeft,coreLeft,perDay,pace,onTrack,message};
}

/* ---- merge-safe sync ---- */
/* mergeStates(a, b): per entry, the newer stamp wins (an unstamped entry counts as 0; a stamp without a value is a
   deletion). Exact ties are broken by content so the result doesn't depend on argument order. Entries older than
   the newest resetAt are dropped. Sessions merge per device (max), achievements keep the earliest date, tags merge
   as multisets of dates, settings merge per key (ties keep a's value). */
function mergeStates(a,b){
  a=clean(a);b=clean(b);
  const R=Math.max(a.resetAt||0,b.resetAt||0),out=empty();out.resetAt=R;
  const st=(s,m,k)=>(s.mod[m+'/'+k])||0,has=(s,m,k)=>Object.prototype.hasOwnProperty.call(s[m],k);
  for(const m of MAPS){
    const keys=new Set(Object.keys(a[m]).concat(Object.keys(b[m])));
    for(const k of Object.keys(a.mod))if(k.startsWith(m+'/'))keys.add(k.slice(m.length+1));
    for(const k of Object.keys(b.mod))if(k.startsWith(m+'/'))keys.add(k.slice(m.length+1));
    for(const k of keys){
      const ta=st(a,m,k),tb=st(b,m,k),ha=has(a,m,k)&&ta>=R,hb=has(b,m,k)&&tb>=R;
      const sa=ta>=R?ta:-1,sb=tb>=R?tb:-1;let val,ok=false,t=Math.max(sa,sb);
      if(m==='ach'&&(ha||hb)){val=ha&&hb?(a[m][k]<b[m][k]?a[m][k]:b[m][k]):ha?a[m][k]:b[m][k];ok=true;}
      else if(m==='tags'&&ha&&hb){const x={};for(const g of TAG_IDS){const ca={},cb={};for(const d of a[m][k][g]||[])ca[d]=(ca[d]||0)+1;for(const d of b[m][k][g]||[])cb[d]=(cb[d]||0)+1;const l=[];for(const d of new Set(Object.keys(ca).concat(Object.keys(cb))))for(let i=0;i<Math.max(ca[d]||0,cb[d]||0);i++)l.push(d);if(l.length)x[g]=l.sort().slice(-30);}val=x;ok=true;}
      else if(sa>sb){ok=ha;val=a[m][k];}
      else if(sb>sa){ok=hb;val=b[m][k];}
      else if(ha&&hb){const ca=canon(a[m][k]),cb=canon(b[m][k]);val=ca<=cb?a[m][k]:b[m][k];ok=true;}
      else if(ha||hb){val=ha?a[m][k]:b[m][k];ok=true;}
      if(ok)out[m][k]=JSON.parse(JSON.stringify(val));
      if(t>0)out.mod[m+'/'+k]=t;
    }
  }
  /* settings per key; ties keep a */
  for(const k of Object.keys(DEF)){
    const ta=st(a,'settings',k),tb=st(b,'settings',k),sa=ta>=R?ta:0,sb=tb>=R?tb:0;
    out.settings[k]=JSON.parse(JSON.stringify(sb>sa?b.settings[k]:a.settings[k]));const t=Math.max(sa,sb);if(t>0)out.mod['settings/'+k]=t;
  }
  out.settings=cleanSettings(out.settings);
  /* seen: intros union (unless stamped before a reset), newest recap week and rest day, onboarded if either */
  for(const s of [a,b])for(const k of Object.keys(s.seen.introOf)){const t=st(s,'introOf',k);if(R&&t<R)continue;out.seen.introOf[k]=true;if(t)out.mod['introOf/'+k]=Math.max(out.mod['introOf/'+k]||0,t);}
  out.seen.recapWeek=a.seen.recapWeek>b.seen.recapWeek?a.seen.recapWeek:b.seen.recapWeek;
  out.seen.rest=a.seen.rest>b.seen.rest?a.seen.rest:b.seen.rest;
  out.seen.onboarded=a.seen.onboarded||b.seen.onboarded;
  /* sessions: union by day and device, max minutes; drop entries from before a reset */
  for(const s of [a,b])for(const d of Object.keys(s.sessions))for(const dv of Object.keys(s.sessions[d])){
    const e=s.sessions[d][dv];if(R&&e.ts<R)continue;const o=out.sessions[d]=out.sessions[d]||{},x=o[dv];
    if(!x||e.mins>x.mins||(e.mins===x.mins&&e.ts>x.ts))o[dv]={mins:e.mins,ts:e.ts};}
  out.updated=a.updated>b.updated?a.updated:b.updated;
  return out;
}

/* ---- gamification (all derived from state; deterministic across devices) ---- */
const BASE={Easy:10,Medium:25,Hard:50};
const TITLES=['Script Kiddie','Packet Sniffer','Loop Runner','Stack Smasher','Pointer Wrangler','Tree Climber','Graph Runner','Memo Mage','DP Tamer','Neon Architect','Grandmaster'];
function hash01(str){let h=0x811c9dc5;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0;}return h/4294967296;}
const isCrit=(slug,d)=>hash01(slug+'|'+d)<0.1;
const comboMul=k=>k<=1?1:k===2?1.1:k===3?1.25:1.4;
const lvlNeed=n=>Math.round(60*Math.pow(n,1.45));
function levelOf(xp){let lv=1,acc=0;while(lv<99&&xp>=acc+lvlNeed(lv)){acc+=lvlNeed(lv);lv++;}return {level:lv,into:xp-acc,need:lvlNeed(lv),title:TITLES[Math.min(TITLES.length-1,Math.floor((lv-1)/2))]};}
const passesOf=r=>Math.max(0,r.log.length-(r.fail?r.fail.length:0));
function currentTopicAt(topics,s,d){const open=k=>!(s.done[k]&&s.done[k]<d);return topics.find(t=>t.problems.some(p=>p.level==='core'&&!p.later&&open(p.slug))||gateOf(t).some(open))||null;}
/* was this review due at the start of day d? Read from the schedule history (sched), so it's exact for both the
   old 1-3-7-21 history (rebuilt at migration) and SM-2-lite. isCp is kept for older callers and ignored. */
function reviewDueAt(s,slug,d,isCp){
  const r=s.reviews[slug];if(!r||!r.sched||!r.sched.length||r.sched[0][0]>=d)return false;
  let due=null;for(const e of r.sched)if(e[0]<d)due=e[1];
  return due!==null&&due<=d;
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
  const ix=fullIndex(topics),solved=Object.keys(s.done).filter(k=>s.done[k]===d&&ix[k]),c=dayCounts(s)[d]||0;
  switch(id){
    case 'solve1':return solved.length>=1;
    case 'two':return c>=2;
    case 'focus20':return sessionMins(s,d)>=20;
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
  const fin=topics.filter(t=>{const c=t.problems.filter(p=>p.level==='core'&&!p.later);return c.length&&c.every(p=>before(p.slug));});
  let cand=[];for(const t of fin)for(const p of t.problems)if((p.level==='core'||p.level==='extra')&&!before(p.slug))cand.push(p.slug);
  /* no boss until a topic is finished: an OA-mode problem on day one would be a cliff, not a quest */
  if(!cand.length&&fin.length){const mt=topics.find(t=>t.id==='mixed-practice')||topics.filter(t=>t.phase==='Interview mode').pop();if(mt)cand=mt.problems.filter(p=>!before(p.slug)).map(p=>p.slug);}
  if(!cand.length)return null;
  cand.sort();return cand[Math.floor(hash01('boss|'+key)*cand.length)];
}
const chestXP=(c,d)=>(c[addDays(d,-1)]||0)>0?56:40;
function ledger(topics,s,now){
  const ix=fullIndex(topics),order={};let i=0;for(const t of topics)for(const p of t.problems)order[p.slug]=i++;for(const t of sideOf(topics))for(const p of t.problems)order[p.slug]=i++;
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
  /* checkpoint bonus: +100 for a one-problem gate; a two-problem gate pays +60 per gate problem (on its solve day) */
  for(const id of Object.keys(s.unlocked)){const t=byId[id];if(!t)continue;const g=gateOf(t);if(g.length>1){for(const k of g)if(s.done[k])add(s.done[k],60,'checkpoint',{id,slug:k});}else add(s.unlocked[id],100,'checkpoint',{id});}
  for(const d of Object.keys(s.sessions))add(d,Math.min(60,sessionMins(s,d)),'focus');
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
 ['master','Mastered','Master a problem (it leaves the review rotation)','star',x=>x.mastered>=1],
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
  const ix=fullIndex(topics),mix=indexOf(topics),solved=Object.keys(s.done).filter(k=>ix[k]),c=dayCounts(s),W=weekly(s,now),si=streakInfo(s,now);
  const unlIds=Object.keys(s.unlocked).filter(id=>topics.some(t=>t.id===id)),u=new Set(unlIds);
  const phaseAll=name=>{const ts=topics.filter(t=>t.phase===name);return ts.length>0&&ts.every(t=>u.has(t.id));};
  const st0=topics.find(t=>t.step===0);let passes=0,mastered=0;for(const k of Object.keys(s.reviews)){passes+=passesOf(s.reviews[k]);if(s.reviews[k].mastered)mastered++;}
  const tagged=n=>solved.some(k=>hasCo(ix[k].p,n));
  const total=topics.reduce((n,t)=>n+t.problems.length,0);
  return {solves:solved.length,unl:unlIds.length,step0:!!st0&&st0.problems.filter(p=>p.level==='core').every(p=>s.done[p.slug]),
    medNoHelp:solved.some(k=>ix[k].p.diff==='Medium'&&(s.feel[k]==='easy'||s.feel[k]==='effort')),hard:solved.filter(k=>ix[k].p.diff==='Hard').length,
    passes,mastered,weekHit:Object.keys(W.counts).some(k=>W.counts[k]>=W.targets[k]),bonusDays:Object.keys(c).filter(d=>c[d]>=s.settings.bonus).length,
    owl:!!s.ach.owl,bird:!!s.ach.bird,deep:Object.keys(s.sessions).some(d=>sessionMins(s,d)>=60),combo4:Object.keys(c).some(d=>c[d]>=4),
    crit:led.events.some(e=>e.crit),hot:solved.filter(k=>ix[k].p.hot).length,amazon:solved.filter(k=>hasCo(ix[k].p,'Amazon')).length,
    faang:['Amazon','Google','Microsoft','Meta','Apple'].every(tagged),graphAll:phaseAll('Graphs'),dpAll:phaseAll('Dynamic programming'),
    confUp:Object.keys(s.conf).some(k=>s.conf[k].before&&s.conf[k].after&&s.conf[k].after-s.conf[k].before>=3),comeback:led.events.some(e=>e.kind==='comeback'),
    best:si.best,all:total>0&&solved.filter(k=>mix[k]).length>=Math.min(430,total),konami:!!s.ach.cheat};
}
function newAchievements(topics,s,now,led){const x=achStats(topics,s,now,led);return ACH.filter(a=>!s.ach[a.id]&&a.test(x)).map(a=>a.id);}
function vsLastWeek(s,led,now){
  const mon=monday(now),dow=(now.getDay()+6)%7,span=(start,n)=>{let xp=0,probs=0,mins=0;const c=dayCounts(s);for(let i=0;i<=n;i++){const d=ymd(shift(start,i));xp+=led.byDay[d]||0;probs+=c[d]||0;mins+=sessionMins(s,d);}return {xp,probs,mins};};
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
 tip:['Tip: press / for the terminal.','Tip: “Needed help” is not a failure. It schedules a review.','Tip: the checkpoint at the end of a topic unlocks a crystal.','Tip: one problem keeps your streak. Two is the goal.','Tip: if you’re stuck, the ladder unlocks hints as the timer runs.','Tip: say the problem out loud. It works, I promise.','Tip: brute force first, then optimise.','Tip: try the Konami code. Just saying.','Tip: “Took effort” brings a problem back in 3 days.','Tip: hot 2026 problems were asked by 5+ big companies recently.']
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
 ['side','open the side tracks'],['theme','theme sunset|midnight|focus|light'],['sound','sound on|off'],['clear','clear the screen'],['exit','close the terminal']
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
