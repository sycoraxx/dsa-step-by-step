/* DSA Step by Step: UI. Depends on core.js (globals). */
'use strict';
{

const KEY='dsa-step-v2',OLD='dsa-step-v1',SESS='dsa-step-session',TOKEN='dsa-step-token',GIST='dsa-step-gist',FILE='dsa-progress.json',API='https://api.github.com';
const VIEWS=['today','path','review','progress','settings','notes'],ALIAS={roadmap:'path',revisit:'review',sync:'settings',mynotes:'notes',side:'path',sidetracks:'path'};
const TIER={1:'core',2:'important',3:'optional'},FEEL_TXT={easy:'felt easy',effort:'took effort',help:'needed help'};
const RUNGS=[{k:'hint',n:'Clue and hint',d:'What to look for'},{k:'approach',n:'Approach',d:'The plan, no code'},{k:'template',n:'Template',d:'The C++ pattern'},{k:'solutions',n:'Solutions',d:'Learn from one, then write it yourself'}];
const $=id=>document.getElementById(id);
let signingOut=false;
const ls={get:k=>{try{return localStorage.getItem(k);}catch(e){return null;}},set:(k,v)=>{if(signingOut)return;try{if(v)localStorage.setItem(k,v);else localStorage.removeItem(k);}catch(e){}}};
const lc=s=>{const e=ix[s];return e&&e.p.url?e.p.url:'https://leetcode.com/problems/'+s+'/';};
/* off-LeetCode links (side tracks, GfG essentials) never send a referrer */
const relOf=p=>p&&(p.side||p.url)?'noopener noreferrer':'noopener';
/* side tracks: platform name, badge and level wording (recommended / advanced) */
const platOf=p=>p&&p.side?((ix[p.slug]&&ix[p.slug].t.platform)||'AtCoder'):p&&p.platform?p.platform:'LeetCode';
const platB=p=>p&&(p.side||p.platform)?`<span class="plat">${esc(platOf(p))}</span>`:'';
/* GfG essentials: the same problem is LeetCode Premium (company tags come from that twin) */
const twinTxt=p=>p&&p.twin?` Have LeetCode Premium? It’s <a href="https://leetcode.com/problems/${esc(p.twin)}/" target="_blank" rel="noopener">${p.twinId?'LeetCode #'+p.twinId:'on LeetCode'}</a> there too.`:'';
const lvTxt=p=>p.side?(p.level==='core'?'recommended':'advanced'):p.level;
const lvCls=p=>p.side?(p.level==='core'?'core':'stretch'):p.level;
let pathTrack=(()=>{try{return localStorage.getItem('dsa-step-ptrack')==='side'?'side':'main';}catch(e){return 'main';}})();
const trackShort=t=>String(t.title||'').replace(/^AtCoder\s+/,'');
const EXT='<svg class="ext" viewBox="0 0 12 12" aria-hidden="true"><path d="M4.5 2.5h5v5M9.5 2.5l-7 7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
const mmss=sec=>{sec=Math.max(0,Math.floor(sec));return Math.floor(sec/60)+':'+pad(sec%60);};
const now=()=>new Date();
const today=()=>ymd(new Date());
let pendingSnap=null,pathMode=ls.get('dsa-step-pathmode')==='list'?'list':'map',coF='',hotF=false,topics=[],ix={},byId={},groups=[],loaded=false,view='today',filter='all',openId=null,undoSnap=null,toastT=null,pendingImport=null,session=null,tickT=null,lastFocusEl=null,sheetKind='',renderDay='',onbStep=0,scrollTarget=null;
const learnOpen=new Set(),tg=new Set();
let state=empty(),fromOld=false;
(function(){let raw=null;try{raw=JSON.parse(ls.get(KEY)||'null');}catch(e){}if(!raw){try{raw=JSON.parse(ls.get(OLD)||'null');fromOld=!!raw;}catch(e){}}state=clean(raw);})();
const saveLocal=()=>ls.set(KEY,JSON.stringify(state));
if(fromOld)saveLocal();
(function(){try{const o=JSON.parse(ls.get(SESS)||'null');if(isObj(o)&&SLUG.test(o.slug)&&['new','review','checkpoint'].includes(o.mode)&&Number.isFinite(o.start)&&o.start<=Date.now()&&Date.now()-o.start<864e5)session={slug:o.slug,mode:o.mode,start:o.start,short:o.short===true,un:isObj(o.un)?o.un:{},shown:isObj(o.shown)?o.shown:{},stuck:isObj(o.stuck)&&RUNGS.some(r=>r.k===o.stuck.k)&&Number.isFinite(o.stuck.at)?o.stuck:null,noteShown:o.noteShown===true,said:{}};}catch(e){}})();
const saveSession=()=>ls.set(SESS,session?JSON.stringify(session):'');
const hhmm=()=>{const d=new Date();return pad(d.getHours())+':'+pad(d.getMinutes());};
/* v4: this device's id (not synced) — each device writes only its own focus-session sub-key */
const DEVICE=(function(){let d=ls.get('dsa-step-device');if(!/^[a-f0-9]{8,32}$/.test(d||'')){try{d=Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,'0')).join('');}catch(e){d=(Math.random().toString(16).slice(2)+Date.now().toString(16)).slice(0,16).replace(/[^a-f0-9]/g,'0');}ls.set('dsa-step-device',d);}return d;})();
const TAGS=[{k:'pattern',n:'Missed the pattern'},{k:'edge',n:'Edge case'},{k:'tle',n:'Too slow / TLE'},{k:'bug',n:'Bug in my code'}];
const TAG_TXT={pattern:'missing the pattern',edge:'edge cases',tle:'speed (TLE)',bug:'bugs in your code'};
const THEME_UI=[{k:'sunset',n:'Sunset'},{k:'midnight',n:'Midnight'},{k:'focus',n:'Focus · low glare'},{k:'light',n:'Light'}];
const GRADES=[{v:'good',n:'Got it',d:'I rebuilt it mostly on my own'},{v:'easy',n:'Easy now',d:'Came straight back to me'},{v:'again',n:'Still shaky',d:'Back tomorrow. Totally normal'}];
/* every change goes through core mutators or stamp() so sync can merge per entry */
const mark=(map,key)=>stamp(state,map,key);
/* notes (Markdown, per problem) */
const NOTE_CAP=20000;
const NOTE_TPL='**Pattern:** \n**Key idea:** \n**Edge cases:** \n**Complexity:** \n**Mistakes I made:** ';
const NOTE_ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h7M9 7h3"/></svg>';
const nedMode=new Map(),noteTimers=new Map();
let nQuery='',nFilter='',nSort='recent';const nEditing=new Set(),nExpanded=new Set();

/* ---------- gamification glue ---------- */
let ledK='',ledV=null;
function L(){const k=state.updated+'|'+today()+'|'+topics.length+'|'+Object.keys(state.done).length+'|'+Object.keys(state.unlocked).length;if(k!==ledK||!ledV){ledV=loaded?ledger(topics,state,now()):{events:[],total:0,byDay:{},quests:{},bosses:{}};ledK=k;}return ledV;}
const ICONS={bolt:'M13 2 4 14h7l-1 8 9-12h-7l1-8z',flame:'M12 2c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 2 1.5 3 2.5 3 0-3-1-5 0-8z',crown:'M3 8l4 4 5-7 5 7 4-4-2 11H5L3 8z',shield:'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5l8-3z',star:'M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z',moon:'M20 14.5A8 8 0 1 1 9.5 4 6.5 6.5 0 0 0 20 14.5z',sun:'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 1v3M12 20v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M1 12h3M20 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',target:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 11.2a.8.8 0 1 0 0 1.6.8.8 0 0 0 0-1.6z',loop:'M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4',gem:'M6 3h12l4 6-10 12L2 9l4-6zM2 9h20M12 21 8 9l4-6 4 6-4 12',rocket:'M5 15c-1.5 1.5-2 5-2 5s3.5-.5 5-2M9 11l4 4M14.5 3.5C18 3 21 6 20.5 9.5L13 17l-6-6 7.5-7.5z',eye:'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',graph:'M5 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM19 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM7 6h10M6 8l5 9M18 8l-5 9',brain:'M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5a3 3 0 0 0-3-1zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1'};
const icon=(k,off)=>`<span class="badge${off?' off':''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[k]||ICONS.star}"/></svg></span>`;
const FLAME='<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="fl0" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff5fc8"/><stop offset="1" stop-color="#ffd86b"/></linearGradient></defs><path d="'+ICONS.flame+'" fill="url(#fl0)"/></svg>';
let actx=null;
const soundOn=()=>ls.get('dsa-step-sound')==='1';
function blip(kind){
  if(!soundOn())return;
  try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();const t0=actx.currentTime,notes=kind==='crit'?[660,880,1320]:kind==='level'?[392,523,659,784,1046]:kind==='ach'?[784,1046]:kind==='squeak'?[1200,1500]:[523,784];
    notes.forEach((f,i)=>{const o=actx.createOscillator(),g=actx.createGain();o.type=i%2?'triangle':'square';o.frequency.value=f;g.gain.setValueAtTime(0.0001,t0+i*.07);g.gain.exponentialRampToValueAtTime(.06,t0+i*.07+.01);g.gain.exponentialRampToValueAtTime(.0001,t0+i*.07+.16);o.connect(g).connect(actx.destination);o.start(t0+i*.07);o.stop(t0+i*.07+.18);});}catch(e){}
}
function xpPop(n,extra){const el=$('xpop');el.innerHTML=`+${n} XP${extra?` <b>${esc(extra)}</b>`:''}`;el.classList.remove('go');void el.offsetWidth;el.classList.add('go');}
let achQueue=[],achT=null;
function showAch(){if(achT||!achQueue.length)return;const a=achQueue.shift(),el=$('achq');el.innerHTML=`${icon(a.icon)}<div><small>Achievement unlocked</small><strong>${esc(a.name)}</strong></div>`;el.classList.add('show');blip('ach');confetti(24);achT=setTimeout(()=>{el.classList.remove('show');achT=null;setTimeout(showAch,350);},3200);}
let lvT=null;
/* never stack a level-up on top of an open sheet (e.g. the unlock card): wait until it's closed */
let celebrating=false;
const sheetFree=()=>new Promise(r=>{const t0=Date.now();(function w(){if((($('sheet').hidden||$('sheet').classList.contains('closing'))&&!celebrating)||Date.now()-t0>120000)r();else setTimeout(w,250);})();});
async function levelUp(lv){await sheetFree();if(fx)await fxCelebrate('levelup');const el=$('lvup');el.innerHTML=horizon('lv')+`<div><small>LEVEL UP</small><b>${lv.level}</b><p>${esc(lv.title)}</p><em>Tap to continue</em></div>`;el.hidden=false;blip('level');confetti(40);mood('dance',2600);setTimeout(()=>sayQ('level'),600);renderDuck();clearTimeout(lvT);lvT=setTimeout(()=>{el.hidden=true;},2600);}
function recordAch(silent){
  if(!loaded)return;const ids=newAchievements(topics,state,now(),L());if(!ids.length)return;
  const td=today();grantAch(state,ids,td);state.updated=new Date().toISOString();saveLocal();schedulePush();
  if(!silent)for(const id of ids){const a=ACH.find(x=>x.id===id);if(a)achQueue.push(a);}showAch();
}
/* XP feedback after a change; call with the total from before the change */
function rewards(before,slug){
  const led=L(),gain=led.total-before.total,td=today();
  const e=slug&&led.events.find(x=>x.slug===slug&&x.d===td&&(x.kind==='solve'||x.kind==='review'||x.kind==='retry'));
  if(gain>0){xpPop(gain,e&&e.crit?'CRIT ×2':e&&e.boss?'BOSS ×3':e&&e.combo>=2?'COMBO ×'+comboMul(e.combo):'');blip(e&&e.crit?'crit':'solve');}
  if(e){if(fx)try{fx.world.pulse(e.crit?'crit':'solve');}catch(er){}if(e.crit)setTimeout(()=>sayQ('crit'),1400);else if(e.combo>=3)setTimeout(()=>sayQ('combo'),1400);if(e.combo>=3)setTimeout(()=>comboBanner(Math.min(4,e.combo)),250);}
  const q=led.quests[td];if(q&&q.ids.length===3&&q.done.length===3&&before.quests<3){setTimeout(async()=>{await sheetFree();toast(`Daily chest opened: +${led.events.find(x=>x.kind==='chest'&&x.d===td)?.xp||40} XP. Same time tomorrow?`);confetti(30);fxCelebrate('chest');},1700);}
  const lv=levelOf(led.total);if(lv.level>before.level)setTimeout(()=>levelUp(lv),gain>0?900:0);
  fxWorld();
  recordAch(false);
}
const snapXP=()=>{const led=L(),t=led.total,q=led.quests[today()];return {total:t,level:levelOf(t).level,quests:q?q.done.length:0};};

/* ---------- small helpers ---------- */
function coreStats(list){let total=0,done=0;for(const t of list||topics)for(const p of t.problems)if(p.level==='core'){total++;if(state.done[p.slug])done++;}return {total,done};}
function topicCore(t){let total=0,done=0;for(const p of t.problems)if(p.level==='core'){total++;if(state.done[p.slug])done++;}return {total,done};}
const pct=(a,b)=>b?Math.round(a/b*100):0;
const fmtDay=(s,opt)=>{try{return parseDay(s).toLocaleDateString(undefined,opt||{day:'numeric',month:'short'});}catch(e){return s;}};
const lcA=p=>`<a href="${esc(lc(p.slug))}" target="_blank" rel="${relOf(p)}">${esc(p.title)}${EXT}</a>`;
const pill=p=>p.diff?`<span class="pill d-${p.diff}">${p.diff}</span>`:'';
const estOf=p=>EST[p.diff]||20;
function coChips(p,ctx,label){
  const cs=p.companies;if(!cs.length&&!p.hot)return '';
  const key='c:'+ctx+':'+p.slug,open=tg.has(key)||ctx==='f',show=open?cs:cs.slice(0,3);
  return `<span class="cos">${label&&cs.length?'<span class="al">asked at</span>':''}${p.hot?'<span class="hot" title="Asked by 3+ big product companies in the last 3 months">hot 2026</span>':''}${show.map(c=>`<span class="co${c.recent==='30d'||c.recent==='3m'?' new':''}" title="${esc(c.name)}${c.recent?' · asked in the last '+REC_TXT[c.recent]:''}">${esc(c.name)}</span>`).join('')}${cs.length>3&&ctx!=='f'?`<button class="co" data-act="cos" data-k="${esc(key)}" data-slug="${p.slug}" aria-expanded="${open}">${open?'less':'+'+(cs.length-3)}</button>`:''}</span>`;
}
function hzColors(gold){
  const mid=state.settings.theme==='midnight';
  return gold?{s0:'#fff6c2',s1:'#ffd86b',s2:'#ffa45c',g:'#ffd86b'}:mid?{s0:'#d7f8ff',s1:'#6fa8ff',s2:'#8f7cff',g:'#8f7cff'}:{s0:'#ffd86b',s1:'#ffa45c',s2:'#ff5fc8',g:'#ff5fc8'};
}
function horizon(id,cls,gold){
  const C=hzColors(gold);
  if(cls==='wide'){
    let v='',h='';for(let i=-22;i<=22;i++)v+=`<line x1="${600+i*9}" y1="120" x2="${600+i*80}" y2="220"/>`;
    for(const y of [123,127,133,141,152,167,186,210])h+=`<line x1="0" y1="${y}" x2="1200" y2="${y}"/>`;
    let stars='';for(let i=0;i<34;i++){const x=(hash01('sx'+i)*1200).toFixed(0),y=(hash01('sy'+i)*96).toFixed(0),r=(0.5+hash01('sr'+i)*1.1).toFixed(1);stars+=`<circle cx="${x}" cy="${y}" r="${r}"/>`;}
    return `<svg class="hz" viewBox="0 0 1200 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="sg${id}" x1="0" y1="42" x2="0" y2="120" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.s0}"/><stop offset=".55" stop-color="${C.s1}"/><stop offset="1" stop-color="${C.s2}"/></linearGradient><linearGradient id="gf${id}" x1="0" y1="120" x2="0" y2="220" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.g}" stop-opacity=".8"/><stop offset="1" stop-color="${C.g}" stop-opacity=".12"/></linearGradient><clipPath id="sc${id}"><rect width="1200" height="120"/></clipPath><mask id="sm${id}"><rect width="1200" height="220" fill="#fff"/>${[84,94,102,109,114,118].map((y,i)=>`<rect y="${y}" width="1200" height="${(1.6+i*.8).toFixed(1)}" fill="#000"/>`).join('')}</mask><radialGradient id="gl${id}" cx="600" cy="120" r="260" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.g}" stop-opacity=".35"/><stop offset="1" stop-color="${C.g}" stop-opacity="0"/></radialGradient></defs><g fill="#fff" opacity=".5">${stars}</g><rect width="1200" height="220" fill="url(#gl${id})"/><path d="M0 120 L90 96 L170 108 L250 84 L330 104 L420 92 L470 120Z M730 120 L800 94 L880 106 L960 80 L1040 100 L1120 90 L1200 104 L1200 120Z" fill="#1a1028" stroke="${C.g}" stroke-opacity=".5" stroke-width="1"/><g clip-path="url(#sc${id})" data-sun><circle cx="600" cy="120" r="78" fill="url(#sg${id})" mask="url(#sm${id})"/></g><g stroke="url(#gf${id})" stroke-width="1">${v}${h}</g><line x1="0" y1="120" x2="1200" y2="120" stroke="${C.g}" stroke-width="1.6" opacity=".9"/></svg>`;
  }
  let v='',h='';
  for(let i=-13;i<=13;i++)v+=`<line x1="${300+i*7}" y1="132" x2="${300+i*76}" y2="240"/>`;
  for(const y of [135,139,145,153,164,179,199,225])h+=`<line x1="0" y1="${y}" x2="600" y2="${y}"/>`;
  return `<svg class="hz${cls?' '+cls:''}" viewBox="0 0 600 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="sg${id}" x1="0" y1="54" x2="0" y2="132" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.s0}"/><stop offset=".55" stop-color="${C.s1}"/><stop offset="1" stop-color="${C.s2}"/></linearGradient><linearGradient id="gf${id}" x1="0" y1="132" x2="0" y2="240" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.g}" stop-opacity=".75"/><stop offset="1" stop-color="${C.g}" stop-opacity=".1"/></linearGradient><clipPath id="sc${id}"><rect x="0" y="0" width="600" height="132"/></clipPath><mask id="sm${id}"><rect width="600" height="240" fill="#fff"/>${[94,104,112,119,125,129].map((y,i)=>`<rect x="0" y="${y}" width="600" height="${(1.6+i*.9).toFixed(1)}" fill="#000"/>`).join('')}</mask></defs><g clip-path="url(#sc${id})" data-sun><circle cx="300" cy="132" r="80" fill="url(#sg${id})" mask="url(#sm${id})"/></g><g stroke="url(#gf${id})" stroke-width="1">${v}${h}</g><line x1="0" y1="132" x2="600" y2="132" stroke="${C.g}" stroke-width="1.6" opacity=".85"/></svg>`;
}
function sunMini(id,cls){return `<svg class="${cls||''}" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="su${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd86b"/><stop offset=".55" stop-color="#ffa45c"/><stop offset="1" stop-color="#ff5fc8"/></linearGradient><mask id="sum${id}"><rect width="120" height="120" fill="#fff"/><rect y="70" width="120" height="3" fill="#000"/><rect y="80" width="120" height="4" fill="#000"/><rect y="91" width="120" height="5" fill="#000"/></mask></defs><circle cx="60" cy="60" r="46" fill="url(#su${id})" mask="url(#sum${id})"/></svg>`;}

/* ---------- motion: one calm system (mirrors the CSS tokens --e-* / --d*) ---------- */
const EASE={out:'cubic-bezier(.22,1,.36,1)',emph:'cubic-bezier(.2,0,0,1)',spring:'cubic-bezier(.34,1.56,.64,1)',in:'cubic-bezier(.4,0,1,1)'},DUR={s:120,m:200,l:320};
const motion=()=>!reduced()&&!qs.has('nomotion');
function anim(el,kf,opt){if(!el||!el.animate||!motion())return null;try{return el.animate(kf,opt);}catch(e){return null;}}
const appear=(el,dy,dur)=>anim(el,[{opacity:0,transform:`translateY(${dy==null?6:dy}px)`},{opacity:1,transform:'none'}],{duration:dur||DUR.m,easing:EASE.out});
function stagger(els,base){els.slice(0,6).forEach((el,i)=>anim(el,[{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:DUR.l,delay:(base||0)+i*40,easing:EASE.out,fill:'backwards'}));}
const popEl=el=>anim(el,[{transform:'scale(1)'},{transform:'scale(1.22)',offset:.35},{transform:'scale(1)'}],{duration:DUR.l,easing:EASE.out});
const inView=el=>{const r=el.getBoundingClientRect();return r.width>0&&r.bottom>0&&r.top<innerHeight;};
/* numbers: a change of 1–3 pops, bigger changes tick up (≤600 ms); data-cu1 also counts up the first time it's seen */
const NUMS=new Map();
function countUp(el,from,to,final){
  const comma=/,/.test(final),fmt=n=>comma?n.toLocaleString():String(n),t0=performance.now(),dur=Math.min(600,260+Math.abs(to-from)*4);
  el.textContent=fmt(from);
  (function f(t){if(!el.isConnected)return;const k=Math.min(1,Math.max(0,(t-t0)/dur)),e=1-Math.pow(1-k,3);el.textContent=k>=1?final:fmt(Math.round(from+(to-from)*e));if(k<1)requestAnimationFrame(f);})(t0);
}
function numFx(root){
  if(!root)return;
  root.querySelectorAll('[data-cu]').forEach(el=>{
    const key=el.dataset.cu,txt=el.textContent.trim(),v=parseInt(txt.replace(/[^\d-]/g,''),10);if(!Number.isFinite(v))return;
    const prev=NUMS.get(key);NUMS.set(key,v);
    if(!motion()||!inView(el))return;
    if(prev===undefined){if(el.hasAttribute('data-cu1')&&v>3&&v<1e6)countUp(el,0,v,txt);return;}
    if(prev===v)return;
    if(Math.abs(v-prev)<=3)popEl(el);else countUp(el,prev,v,txt);
  });
}
/* bars fill with a transform (no layout); keyed so only real changes animate */
const BARS=new Map();
function barFx(root,first){
  if(!root)return;let i=0;
  root.querySelectorAll('.bar>i,.lvbar>i').forEach(el=>{
    const key=el.parentElement.dataset.bk||(root.id||'r')+':'+(i++),w=parseFloat(el.style.width);if(!Number.isFinite(w))return;
    const prev=BARS.get(key);BARS.set(key,w);
    if(!motion()||w<=0||!inView(el))return;
    const from=prev===undefined?(first?0:null):(Math.abs(prev-w)>.5?prev:null);
    if(from===null||(key==='lv'&&from>w))return;
    anim(el,[{transform:`scaleX(${Math.max(0,from/w).toFixed(4)})`},{transform:'none'}],{duration:Math.min(600,DUR.l+Math.abs(w-from)*3),easing:EASE.out});
    if(key==='lv'&&prev!==undefined&&w>prev){const b=el.parentElement;b.classList.remove('sweep');void b.offsetWidth;b.classList.add('sweep');setTimeout(()=>b.classList.remove('sweep'),1000);}
  });
}
let ringPrev;
function ringFx(){
  const el=document.querySelector('#heroRing .rv'),C=2*Math.PI*52,f=el?(parseFloat(el.getAttribute('stroke-dasharray'))||0)/C:0,prev=ringPrev;ringPrev=f;
  if(!el||!motion()||!inView(el))return;
  const from=prev===undefined?0:Math.abs(prev-f)>.001?prev:null;if(from==null)return;
  anim(el,[{strokeDasharray:`${(from*C).toFixed(1)} ${C.toFixed(1)}`},{strokeDasharray:`${(f*C).toFixed(1)} ${C.toFixed(1)}`}],{duration:Math.min(600,DUR.l+Math.abs(f-from)*300),easing:EASE.out});
}
/* quests that just got done: strike through + a small "+15 XP" float */
let qPrev=null,qDay='';
function questFx(){
  const td=today(),lis=[...document.querySelectorAll('#v-today .ql li[data-q]')];if(!lis.length)return;
  const done=new Set(lis.filter(l=>l.classList.contains('ok')).map(l=>l.dataset.q));
  if(qPrev&&qDay===td&&motion())for(const id of done)if(!qPrev.has(id))lis.filter(l=>l.dataset.q===id).forEach(l=>{l.classList.add('just');if(l.offsetParent!==null){const f=document.createElement('i');f.className='qfloat';f.textContent='+15 XP';f.setAttribute('aria-hidden','true');l.appendChild(f);setTimeout(()=>f.remove(),1200);}});
  qPrev=done;qDay=td;
}
/* each view's cards stagger in the first time it's shown, never again */
const seenViews=new Set();let queueIn=false,justTick=null,firstChrome=true;
function firstStagger(v){
  if(v==='today'){stagger([...$('queue').children]);stagger([...$('rail').children],120);}
  else if(v==='path'){const m=$('map');stagger(m?[...m.querySelectorAll('.zone,.nwrap')]:[...$('plist').children]);}
  else if(v==='review')stagger([...$('rvbody').children]);
  else if(v==='progress')stagger([...$('pgbody').children]);
  else stagger([...document.querySelectorAll('#v-settings .sgrid>.card')]);
}
function afterRender(){
  const root=$('v-'+view),first=loaded&&!seenViews.has(view);
  if(first){seenViews.add(view);firstStagger(view);}
  const top=document.querySelector('.top');numFx(top);barFx(top,loaded&&firstChrome);if(loaded)firstChrome=false;
  numFx(root);barFx(root,first);
  if(view==='today'){ringFx();questFx();if(queueIn){const f=$('queue').querySelector('.qc.first')||$('queue').firstElementChild;anim(f,[{opacity:0,transform:'translateY(14px) scale(.985)'},{opacity:1,transform:'none'}],{duration:DUR.l,easing:EASE.spring});}}
  if(view==='path'&&justTick){const r=document.querySelector('[data-row="'+CSS.escape(justTick)+'"]');if(r&&motion()){r.classList.add('tick');setTimeout(()=>r.classList.remove('tick'),700);}}
  queueIn=false;justTick=null;
}
function navBounce(){document.querySelectorAll('.bnav a[aria-current] svg').forEach(s=>anim(s,[{transform:'none'},{transform:'translateY(-4px) scale(1.16)',offset:.4},{transform:'none'}],{duration:360,easing:EASE.out}));}
/* a stuck-ladder rung body opens with height + fade */
function reveal(el){
  if(!motion()||!el)return;const h=el.getBoundingClientRect().height;if(!h)return;el.style.overflow='hidden';
  const a=anim(el,[{height:'0px',opacity:0,paddingTop:'0px',marginTop:'0px'},{height:h+'px',opacity:1}],{duration:DUR.m,easing:EASE.out});
  if(a)a.onfinish=a.oncancel=()=>{el.style.overflow='';};else el.style.overflow='';
}
/* Quack types his lines; the full line is reserved underneath so the bubble never jumps. Tap to skip. */
let typeT=null,typeEl=null,typeDone=null;
function stopType(){if(typeT){clearInterval(typeT);typeT=null;}if(typeEl)typeEl.classList.remove('typing');typeEl=null;typeDone=null;}
function typeLine(el,line){
  stopType();
  if(!motion()||line.length>240){el.textContent=line;return;}
  el.innerHTML=`<span class="sr">${esc(line)}</span><span class="tyw" aria-hidden="true"><span class="tyg">${esc(line)}</span><span class="ty"></span></span>`;
  const ty=el.querySelector('.ty');let i=0;typeEl=el;el.classList.add('typing');
  typeDone=()=>{ty.textContent=line;stopType();};
  typeT=setInterval(()=>{if(!el.isConnected){stopType();return;}i++;ty.textContent=line.slice(0,i);if(i>=line.length)stopType();},25);
}
function plainSay(el,text){if(typeEl===el||(typeEl&&!typeEl.isConnected))stopType();el.textContent=text;}
document.addEventListener('click',e=>{if(typeDone&&e.target.closest&&e.target.closest('.typing'))typeDone();});

/* ---------- Quack (SVG fallback duck; 3D duck via fx3d.js when available) ---------- */
const WEAR_ART={
  /* 3/4 view facing left, like the 3D Quack. Head centre (44,38) r19; eyes: far (31,33), near (47,31); bill points left from (34,42). */
  hoodie:{back:'<path d="M20 44c-3-17 7-31 24-31s27 14 24 31c-1 7-5 12-10 15l-4-6c4-3 6-7 6-11 0-11-7-19-16-19s-17 8-17 19c0 4 2 8 5 11l-5 6c-4-3-6-9-7-15z" fill="#4b3780" stroke="#8f7cff" stroke-width="1.2"/><path d="M26 41c0-13 8-21 18-21s18 8 18 21" fill="none" stroke="#b9a8ff" stroke-width="2" stroke-linecap="round"/>',
          front:'<path d="M39 56l-2 13M50 56l1 13" stroke="#e9e2f5" stroke-width="1.6" stroke-linecap="round"/><circle cx="37" cy="70" r="1.6" fill="#e9e2f5"/><circle cx="51" cy="70" r="1.6" fill="#e9e2f5"/>'},
  cape:{back:'<path d="M50 50c16-2 32 6 42 22 4 7 6 15 5 23-12-3-26-3-40 1z" fill="url(#qcape)"/><path d="M57 54c10 4 19 13 24 26" fill="none" stroke="#ffb3e6" stroke-width="1.2" opacity=".6" stroke-linecap="round"/>',
        front:'<circle cx="52" cy="55" r="2.4" fill="#ffd86b" stroke="#ffa45c" stroke-width=".8"/>'},
  scarf:{front:'<path d="M28 51c10 6 24 6 33 0l2 6c-11 7-26 7-37 0z" fill="#ff5fc8"/><path d="M33 55l-5 15 6 2 4-14z" fill="#e94bb5"/><path d="M30 54c9 4 21 4 31 0" fill="none" stroke="#ffd86b" stroke-width="1.3" stroke-dasharray="2.5 2.5"/>'},
  sunglasses:{front:'<rect x="25" y="28.5" width="10" height="8" rx="3.5" fill="#120a1a"/><rect x="39.5" y="26.5" width="15" height="10" rx="4.5" fill="#120a1a"/><path d="M35 31.5q2.2-1.6 4.5-.8M54.5 30l7.5-2.5" stroke="#120a1a" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M42.5 29l5-.6" stroke="#ff8ad8" stroke-width="1.4" stroke-linecap="round"/>'},
  visor:{front:'<path d="M23 28.5q21-6 41 0v8.5q-20-5-41 0z" fill="rgba(95,227,255,.32)" stroke="#5fe3ff" stroke-width="1.5" stroke-linejoin="round"/><path d="M27 31q16-3.5 33 0" stroke="#d7f8ff" stroke-width="1.1" fill="none" stroke-linecap="round"/>'},
  'pixel-shades':{front:'<path d="M23 28h38v3h-2v3h-2v3h-8v-3h-2v-3h-5v3h-2v3h-7v-3h-2v-3h-8z" fill="#0b0710"/><path d="M27.5 30.5h3M44.5 30.5h3" stroke="#fff" stroke-width="1.6"/>'},
  headphones:{back:'<rect x="21" y="33" width="7" height="12" rx="3.5" fill="#c4479b"/>',
              front:'<path d="M25 37c0-14 8-21 19-21s19 7 19 21" fill="none" stroke="#2c2140" stroke-width="4.5" stroke-linecap="round"/><path d="M25 37c0-14 8-21 19-21s19 7 19 21" fill="none" stroke="#5fe3ff" stroke-width="1.4" stroke-linecap="round"/><rect x="57" y="31" width="10" height="15" rx="5" fill="#ff5fc8"/><rect x="59.5" y="34" width="5" height="9" rx="2.5" fill="#ffb3e6" opacity=".55"/>'},
  'party-hat':{front:'<path d="M34 21l11-20 11 19z" fill="#5fe3ff"/><path d="M38.5 13l12 1M41.5 7.5l7 .6" stroke="#ff5fc8" stroke-width="2.2" stroke-linecap="round"/><path d="M33 21q11 3 24-1" stroke="#ffd86b" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="45" cy="1.5" r="2.8" fill="#ffd86b"/>'},
  crown:{front:'<path d="M31 21l3-12 6 6 4-10 4 10 6-6 3 12q-13 3-26 0z" fill="#ffd86b" stroke="#ffa45c" stroke-width="1" stroke-linejoin="round"/><circle cx="44" cy="15.5" r="1.9" fill="#ff5fc8"/><circle cx="36" cy="17" r="1.3" fill="#5fe3ff"/><circle cx="52" cy="17" r="1.3" fill="#5fe3ff"/>'}
};
function duckSVG(wear,id){
  const w=wear||[],back=w.map(k=>WEAR_ART[k]&&WEAR_ART[k].back||'').join(''),front=w.map(k=>WEAR_ART[k]&&WEAR_ART[k].front||'').join(''),u=id||'q';
  const lid='style="transform-box:fill-box;transform-origin:center"';
  return `<svg viewBox="-4 -4 108 108" aria-hidden="true"><defs>`+
    `<radialGradient id="${u}b" cx="38%" cy="30%" r="78%"><stop offset="0" stop-color="#fff4b8"/><stop offset=".5" stop-color="#ffd86b"/><stop offset="1" stop-color="#f7a24f"/></radialGradient>`+
    `<radialGradient id="${u}h" cx="40%" cy="32%" r="72%"><stop offset="0" stop-color="#fff6c4"/><stop offset=".55" stop-color="#ffd86b"/><stop offset="1" stop-color="#f4a752"/></radialGradient>`+
    `<linearGradient id="${u}k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb072"/><stop offset="1" stop-color="#ff7f45"/></linearGradient>`+
    `<linearGradient id="qcape" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5fc8"/><stop offset="1" stop-color="#8f7cff"/></linearGradient>`+
    `<filter id="${u}g" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="0" stdDeviation="2" flood-color="#ff5fc8" flood-opacity=".45"/></filter></defs>`+
    `<ellipse cx="55" cy="95" rx="31" ry="4" fill="#ff5fc8" opacity=".22"/><g class="body" filter="url(#${u}g)">${back}`+
    /* tail, body, belly sheen, wing */
    `<path d="M80 62c4-9 10-15 15-15 2 6 0 15-6 21z" fill="url(#${u}b)"/>`+
    `<path d="M22 72c0-14 14-23 33-23 20 0 34 9 34 22 0 13-14 21-34 21S22 86 22 72z" fill="url(#${u}b)"/>`+
    `<path d="M30 80c8 6 22 8 36 6" fill="none" stroke="#fff4b8" stroke-width="2" opacity=".55" stroke-linecap="round"/>`+
    `<path class="wing" d="M53 67c7-9 23-10 30-1-4 9-20 12-30 1z" fill="#ffc45e" stroke="#f39a43" stroke-width="1" style="transform-box:fill-box;transform-origin:20% 50%"/>`+
    /* head */
    `<circle cx="44" cy="38" r="19" fill="url(#${u}h)"/><ellipse cx="37" cy="27" rx="6" ry="3.6" fill="#fffbe0" opacity=".55" transform="rotate(-18 37 27)"/>`+
    /* eyes: far eye a little smaller (3/4 view) */
    `<ellipse cx="31" cy="33" rx="2.6" ry="3.4" fill="#1b0a1f"/><circle cx="31.9" cy="31.8" r=".9" fill="#fff"/>`+
    `<ellipse cx="47" cy="31" rx="3.6" ry="4.2" fill="#1b0a1f"/><circle cx="48.3" cy="29.5" r="1.3" fill="#fff"/><circle cx="46" cy="33" r=".6" fill="#fff" opacity=".7"/>`+
    `<ellipse class="lid" cx="31" cy="33" rx="3.2" ry="3.9" fill="#ffd86b" ${lid}/><ellipse class="lid" cx="47" cy="31" rx="4.2" ry="4.8" fill="#ffd86b" ${lid}/>`+
    /* cheek + bill */
    `<ellipse cx="53" cy="41" rx="3.4" ry="2.1" fill="#ff8ad8" opacity=".45"/>`+
    `<path d="M37 40c-6-3-15-3-21 0-2 1.5-1 3.5 1 4.2 6 2 14 2 20-.8z" fill="url(#${u}k)"/>`+
    `<path d="M36 44c-5 3-12 3.6-17 1.6 1.6 3 6 4.6 11 4.2 3-.3 5-1.6 6-3z" fill="#e8693a"/>`+
    `<path d="M22 41.2q1.4-.6 2.6 0" stroke="#c9562c" stroke-width="1" fill="none" stroke-linecap="round"/>`+
    `${front}</g></svg>`;
}
let sayLock=false,sayT=null,lastLine='',moodT=null,idleT=null,duckWear='';
function myCosmetics(){const lv=levelOf(L().total).level,x=loaded?achStats(topics,state,now(),L()):{best:0,unl:0,dpAll:false,konami:!!state.ach.cheat};x.level=lv;return unlockedCosmetics(x);}
/* map labels drop the parenthetical detail: "Recursion (the foundation…)" → "Recursion" */
const shortTitle=x=>String(x).replace(/\s*\([^)]*\)\s*$/,'')||String(x);
function wearNow(){return outfit(state.settings.wear,myCosmetics());}
function renderDuck(){const w=wearNow(),k=w.join(',');if(k!==duckWear||!$('quackArt').firstChild){duckWear=k;$('quackArt').innerHTML=duckSVG(w,'q');if(fx)try{fx.duck.wear(w);}catch(e){}}}
function mood(m,ms){
  const q=$('quack');q.classList.remove('m-happy','m-dance','m-sleepy','m-think','m-wave');void q.offsetWidth;if(m&&m!=='idle')q.classList.add('m-'+m);
  if(fx)try{fx.duck.mood(m||'idle');}catch(e){}
  clearTimeout(moodT);if(ms)moodT=setTimeout(()=>mood('idle'),ms);poke();
}
function poke(){clearTimeout(idleT);idleT=setTimeout(()=>{mood('sleepy');sayQ('sleepy');},600000);}
/* Quack speaks: in focus it takes over the coach line, otherwise the hero bubble */
function sayQ(kind,vars,ms){
  const line=quackLine(kind,Math.random(),lastLine,vars);if(!line)return;lastLine=line;
  const inFocus=!$('focus').hidden&&$('fMsg');
  const el=inFocus?$('fMsg'):$('heroSay');if(!el)return;
  sayLock=true;el.classList.add('q');typeLine(el,line);
  clearTimeout(sayT);sayT=setTimeout(()=>{sayLock=false;if(!$('focus').hidden&&$('fMsg')){$('fMsg').classList.remove('q');tickFocus();}else if(view==='today')renderHero();},ms||8000);
}
function homeDuck(){const q=$('quack'),slot=$('duckSlot');if(q.parentElement!==slot)slot.appendChild(q);}

/* ---------- Today ---------- */
function greet(d){const h=d.getHours();return h<5?'Late-night session':h<12?'Good morning':h<17?'Good afternoon':h<22?'Good evening':'Late-night session';}
function ringSVG(done,st){
  const R=52,C=2*Math.PI*R,max=Math.max(st.bonus,1),f=Math.min(done,max)/max;
  const tick=n=>{const a=(n/max)*2*Math.PI-Math.PI/2,c=Math.cos(a),s=Math.sin(a);return `<line class="tk" x1="${(60+(R-7)*c).toFixed(1)}" y1="${(60+(R-7)*s).toFixed(1)}" x2="${(60+(R+7)*c).toFixed(1)}" y2="${(60+(R+7)*s).toFixed(1)}"/>`;};
  return `<svg class="ring" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="rg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd86b"/><stop offset=".5" stop-color="#ffa45c"/><stop offset="1" stop-color="#ff5fc8"/></linearGradient></defs><circle cx="60" cy="60" r="${R}" class="rt"/>${f>0?`<circle cx="60" cy="60" r="${R}" class="rv" stroke="url(#rg1)" stroke-dasharray="${(f*C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 60 60)"/>`:''}${st.floor<max?tick(st.floor):''}${st.goal<max&&st.goal!==st.floor?tick(st.goal):''}</svg>`;
}
let heroBandKey='';
function heroNudge(){
  const d=now(),t=ymd(d),st=state.settings,c=dayCounts(state),done=c[t]||0,si=streakInfo(state,d);
  const past=Object.keys(c).filter(x=>c[x]>0&&x<t).sort(),last=past[past.length-1];let nudge='',risk=false;
  if(!done&&last&&gap(last,t)>=4)nudge='Welcome back. No catching up needed: today is a fresh start, and your first problem earns +25 XP.';
  else if(!done&&last&&!si.streak)nudge='Streak reset. Day 1 again, which is still a day.';
  else if(!done){
    if(si.streak&&si.miss>=1&&!si.freezes){nudge=`You missed yesterday. Never miss twice: one problem today keeps your ${si.streak}-day streak.`;risk=true;}
    else if(si.streak&&si.miss>=1)nudge='You missed yesterday. A freeze has you covered, but one problem today is better.';
    else if(si.streak)nudge=`${si.streak}-day streak. One problem today keeps it going.`;
    else nudge='One problem starts a streak. Even 10 minutes counts as starting.';
  }else{
    const oc=loaded?openCluster(topics,state):null;
    if(done<st.goal)nudge=`Nice, that counts. ${st.goal-done} more hits today’s goal.`+(oc?` “${oc.name}” is ${oc.done}/${oc.total}: ${oc.left===1?'one left to close it':oc.left+' left to close it'}.`:'');
    else if(done<st.bonus)nudge='Goal hit. One more makes it a bonus day'+(oc&&oc.left===1?`, and closes “${oc.name}”.`:'.');
    else nudge='Bonus day. This is how habits get built.';
  }
  return {nudge,risk};
}
/* interview countdown (v4) */
function ivPlan(){if(!loaded||!state.settings.interviewDate)return null;try{return interviewPlan(topics,state,now());}catch(e){return null;}}
function ivLine(){
  const p=ivPlan();if(!p)return '';
  const dl=p.daysLeft,msg=p.message||(dl>0?`${dl} day${dl===1?'':'s'} to your interview · ~${Math.max(1,Math.ceil(p.perDay||0))} core/day keeps you on track`:dl===0?'Interview day. You’ve put the work in.':'Your interview date has passed. Set a new one in Settings.');
  return `<p class="ivl${p.onTrack===false?' behind':''}"><b>${dl>0?esc(String(dl))+'d':'◎'}</b> ${esc(msg)}</p>`;
}
const TGT_ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/></svg>';
function tgtHit(p){const t=state.settings.targets;if(!t||!t.length||!p.companies||!p.companies.length)return null;return targetHit(p,t);}
function tgtMark(p){const h=tgtHit(p);if(!h||!h.names||!h.names.length)return '';return `<span class="tgt" title="${esc('Asked at '+h.names.join(', ')+(h.recent?' (recently)':''))}">${TGT_ICON}${esc(h.names[0])}${h.names.length>1?' +'+(h.names.length-1):''}<span class="sr"> is one of your targets</span></span>`;}
function renderHero(){
  const d=now(),t=ymd(d),st=state.settings,c=dayCounts(state),done=c[t]||0,si=streakInfo(state,d),W=weekly(state,d),wk=W.counts[W.cur]||0,wt=W.targets[W.cur]||7;
  const xpToday=L().byDay[t]||0,{nudge,risk}=heroNudge();
  $('heroHg').innerHTML=`<b>${greet(d)}.</b> ${done>=st.goal?'Today’s goal is done.':`Let’s do ${st.goal} today.`}`;
  $('heroRing').setAttribute('role','img');$('heroRing').setAttribute('aria-label',`${done} of ${st.goal} problems today. Floor ${st.floor}, goal ${st.goal}, bonus ${st.bonus}.`);
  $('heroRing').innerHTML=`${ringSVG(done,st)}<div class="ringtxt" aria-hidden="true"><b data-cu="ring">${done}</b><span>of ${st.goal} today</span>${xpToday?`<span class="xpt">+<span data-cu="xpt">${xpToday}</span> XP</span>`:''}</div>`;
  const wkMsg=wk>=wt?'Target hit: that earns a streak freeze.':`${wt-wk} to go this week`;
  $('heroStats').innerHTML=`<div class="sk"><b class="big" data-cu="streak" data-cu1>${si.streak}</b><span>day streak${si.freezes?` · ${si.freezes} freeze${si.freezes>1?'s':''} banked`:''}</span></div>`+
    `<div class="wk"><div class="wkl"><span>This week</span><b><span data-cu="wk">${wk}</span> / ${wt}</b></div><div class="bar" data-bk="wk"><i style="width:${Math.min(100,pct(wk,wt))}%"></i></div><div class="wkl"><span>${esc(wkMsg)}</span></div></div>`;
  $('heroPanel').classList.toggle('risk',risk);
  if(!sayLock){const el=$('heroSay');el.classList.remove('q');plainSay(el,nudge);}
  const canTen=!done&&!session;
  $('heroActs').innerHTML=`${canTen?'<button class="btn cy sm" data-act="ten">Just 10 minutes</button>':''}<p class="plan">${st.plan?`Your plan: <b>${esc(st.plan)}</b> <button data-act="planedit">edit</button>`:'<button data-act="planedit">Set a time and place to practise</button>'}</p>${ivLine()}`;
  const gold=goldSun(si),key=(gold?'g':'n')+state.settings.theme;
  if(key!==heroBandKey){heroBandKey=key;$('hzWrap').innerHTML=horizon('h','wide',gold);$('worldAnchor').classList.toggle('gold',gold);}
  fxWorld();
}
function topicLink(t,p){if(t.side)return `<a class="tl" href="#path" data-act="sidego">${esc(trackShort(t))}${p&&p.letter?' · '+esc(p.letter):''}</a>`;return `<a class="tl" href="#path" data-act="goto" data-id="${esc(t.id)}">Step ${t.step} · ${esc(shortTitle(t.title))}${p&&p.group?' › '+esc(p.group):''}</a>`;}
function probMeta(p,extra,ctx){return `<div class="qm">${platB(p)}${pill(p)}<span class="est">~${estOf(p)} min</span><span class="lv ${lvCls(p)}">${lvTxt(p)}</span>${tgtMark(p)}${noteMark(p.slug)}${extra||''}${ctx?coChips(p,ctx,true):''}</div>`;}
/* review rounds (SM-2-lite): pips for reps, then the current gap */
const roundOf=r=>(r&&r.reps|0)+1;
function rvBadge(r){const n=Math.min(4,r.reps|0);return `<span class="rvb2" aria-label="Round ${roundOf(r)}, gap ${r.ivl||1} day${(r.ivl||1)===1?'':'s'}">${[0,1,2,3].map(i=>`<i class="${i<n||r.mastered?'on':''}"></i>`).join('')}<span aria-hidden="true">~${r.ivl||1}d</span></span>`;}
/* two-problem checkpoint gate */
function gateInfo(t){const g=gateStatus(t,state),items=g.items||[];return {g,items,n:items.length,slugs:items.map(x=>x.slug)};}
function gatePos(t,slug){const gi=gateInfo(t),i=gi.slugs.indexOf(slug);return {i,n:gi.n,gi};}
const pipsHTML=items=>`<span class="gpips" aria-hidden="true">${items.map(x=>`<i class="${x.done?'on':''}"></i>`).join('')}</span>`;
function stepLi(s){const m=/^([A-Za-z ]{3,12}):\s*(.*)$/.exec(s);return m?`<li><b>${esc(m[1])}</b><span>${esc(m[2])}</span></li>`:`<li><b>·</b><span>${esc(s)}</span></li>`;}
function confRow(t,which){
  const cf=state.conf[t.id]||{},q=which==='before'?`How confident are you with ${esc(shortTitle(t.title))} right now?`:'How confident do you feel now?';
  return `<div class="conf"><p>${q}</p><div class="chips" role="group" aria-label="Confidence from 1 to 5">${[1,2,3,4,5].map(n=>`<button class="chip" data-act="conf" data-id="${esc(t.id)}" data-w="${which}" data-n="${n}" aria-pressed="${cf[which]===n}">${n}</button>`).join('')}</div><small>1 = no idea yet · 5 = I could teach it</small></div>`;
}
function tplBlock(t,open){return t.template?`<details class="tpl"${open?' open':''}><summary>C++ template</summary><div class="codehd"><span>// ${esc(t.title)}</span><button class="btn sm" data-act="copy" data-id="${esc(t.id)}">Copy</button></div><pre><code>${esc(t.template)}</code></pre></details>`:'';}
function cardHTML(item,i){
  const first=i===0?' first':'',td=today();
  if(item.kind==='intro'){
    const t=byId[item.id],w=t.walkthrough,wp=w&&ix[w.slug]?ix[w.slug].p:null;
    return `<article class="qc k-intro${first}"><div class="qk"><span class="kl">New topic · read first, 3 min</span><span class="tl">Step ${t.step} · ${esc(t.weeks)}</span></div><h3 class="qt">${esc(t.title)}</h3>`+
      ((t.intro||t.why)?`<p class="lead">${esc(t.intro||t.why)}</p>`:'')+(t.mindset?`<p class="mind">${esc(t.mindset)}</p>`:'')+
      (w&&wp?`<div class="wt"><p class="wth">Worked example · ${esc(wp.title)}</p><ol>${w.steps.map(stepLi).join('')}</ol></div>`:(t.learn.length?`<div class="wt"><p class="wth">The idea</p><ol>${t.learn.slice(0,4).map(x=>`<li><b>›</b><span>${esc(x)}</span></li>`).join('')}</ol></div>`:''))+
      (t.spot?`<p class="spot"><b>Spot it when</b>${esc(t.spot)}</p>`:'')+tplBlock(t)+confRow(t,'before')+
      `<div class="acts">${wp&&!state.done[wp.slug]?`<button class="btn pri" data-act="introgo" data-id="${esc(t.id)}" data-slug="${wp.slug}">Now solve ${esc(wp.title)} yourself</button>`:`<button class="btn pri" data-act="introdone" data-id="${esc(t.id)}">Got it, let’s start</button>`}<button class="btn ghost" data-act="introdone" data-id="${esc(t.id)}">Skip for now</button></div></article>`;
  }
  if(item.kind==='rest'){
    const c=dayCounts(state)[td]||0,m=item.slug&&ix[item.slug];
    return `<article class="qc k-rest${first}"><div class="qk"><span class="kl">${c>=state.settings.bonus?'Bonus day':'Done for today'}</span></div><p class="qd"><b>${c} done today.</b> Rest is part of training: your brain keeps working on these patterns while you sleep.</p>${teaserHTML()}${m?`<div class="acts"><button class="btn ghost" data-act="focus" data-slug="${m.p.slug}" data-mode="${item.cp?'checkpoint':'new'}">Actually, one more: ${esc(m.p.title)}</button></div>`:''}</article>`;
  }
  const e=ix[item.slug];if(!e)return '';
  const {t,p}=e,s=p.slug,F=state.settings.focusMins;
  if(item.kind==='review'){
    const r=state.reviews[s],ago=state.done[s]?gap(state.done[s],td):0;
    return `<article class="qc k-review${first}"><div class="qk"><span class="kl">Review · round ${roundOf(r)}</span>${topicLink(t,p)}</div><h3 class="qt">${lcA(p)}</h3>${probMeta(p,`<span>first solved ${ago<=0?'today':ago===1?'yesterday':ago+' days ago'}</span>`,'q')}<p class="qd">Solve it again from scratch, without looking at your old code. Remembering it is the workout.</p><div class="acts"><button class="btn pri" data-act="focus" data-slug="${s}" data-mode="review">Start review</button><button class="btn" data-act="reviewed" data-slug="${s}">I’ve redone it</button></div></article>`;
  }
  if(item.kind==='checkpoint'){
    const {i,n,gi}=gatePos(t,s),ready=!!gi.g.ready,two=n>1,twist=two&&i===1;
    const lab=two?`Checkpoint ${i+1}/${n} · ${twist?'the twist':'prove it'}`:'Checkpoint · prove it';
    const other=two?gi.items.find(x=>x.slug!==s):null,otherDone=other&&other.done;
    const why=state.unlocked[t.id]?`<b>${esc(shortTitle(t.title))}</b> is already unlocked. This ${twist?'twist':'one'} completes its checkpoint.`:!two?`Pass this to unlock <b>${esc(shortTitle(t.title))}</b>.`:otherDone?`One left. Pass this and <b>${esc(shortTitle(t.title))}</b> is unlocked.`:`Two problems prove the pattern: a clean one and a twist. Pass both to unlock <b>${esc(shortTitle(t.title))}</b>.`;
    return `<article class="qc k-checkpoint${first}"><div class="qk"><span class="kl">${esc(lab)}${two?pipsHTML(gi.items):''}</span>${topicLink(t,p)}</div><h3 class="qt">${lcA(p)}</h3>${probMeta(p,'','q')}${twist&&t.twistNote?`<p class="twist"><b>Twist</b>${esc(t.twistNote)}</p>`:''}<p class="qd">${ready?`${why} No hints for the first ${Math.round(.6*F)} minutes. You’ve done the work for this.`:`Comes after the ones above. ${why}`}</p><div class="acts"><button class="btn pri" data-act="focus" data-slug="${s}" data-mode="checkpoint">Start checkpoint${two?' '+(i+1)+'/'+n:''}</button><button class="btn" data-act="mark" data-slug="${s}">Mark done</button></div></article>`;
  }
  if(item.kind==='side'){
    return `<article class="qc k-side${first}"><div class="qk"><span class="kl">Side track · optional</span>${topicLink(t,p)}</div><h3 class="qt">${lcA(p)}</h3>${probMeta(p,'','q')}<p class="qd">Pure DP drill: ${esc(platOf(p))} ${esc(p.letter)} · ${esc(p.title)}. No story, one idea. It stays off your main path, but it earns XP.</p><div class="acts"><button class="btn pri" data-act="focus" data-slug="${s}" data-mode="new">Start focus</button><button class="btn" data-act="mark" data-slug="${s}">Mark done</button></div></article>`;
  }
  if(item.kind==='target'){
    const h=tgtHit(p),who=h&&h.names&&h.names.length?listAnd(h.names.slice(0,2)):'one of your targets';
    return `<article class="qc k-target${first}"><div class="qk"><span class="kl">Target practice · ${esc(who)}</span>${topicLink(t,p)}</div><h3 class="qt">${lcA(p)}</h3>${probMeta(p,'','q')}<p class="qd">${p.companies&&p.companies.length?esc(askedLine(p.companies))+' ':''}It uses a pattern you’ve already reached, so it’s fair game.</p><div class="acts"><button class="btn pri" data-act="focus" data-slug="${s}" data-mode="new">Start focus</button><button class="btn" data-act="mark" data-slug="${s}">Mark done</button></div></article>`;
  }
  if(item.kind==='more'){
    const gp=item.cp&&isGate(t,s)?gatePos(t,s):null,two=gp&&gp.n>1,tw=two&&gp.i===1;
    return `<article class="qc k-more${first}"><div class="qk"><span class="kl">One more?${gp?` · Checkpoint${two?' '+(gp.i+1)+'/'+gp.n:''}`:''}</span>${topicLink(t,p)}</div><p class="qd">You’re warmed up, which is the best time to do one more. ${gp?(two?`It’s checkpoint ${gp.i+1} of ${gp.n}${tw?', the twist,':','} about`:'It’s the checkpoint, about'):'This one is about'} ${estOf(p)} minutes:</p><h3 class="qt">${lcA(p)}</h3>${probMeta(p,'','q')}${tw&&t.twistNote?`<p class="twist"><b>Twist</b>${esc(t.twistNote)}</p>`:''}<div class="acts"><button class="btn pri" data-act="focus" data-slug="${s}" data-mode="${item.cp?'checkpoint':'new'}">Go</button><button class="btn ghost" data-act="rest">Done for today</button></div>${teaserHTML(s)}</article>`;
  }
  const lab=item.label||'Up next',isWalk=t.walkthrough&&t.walkthrough.slug===s;
  return `<article class="qc k-new${first}"><div class="qk"><span class="kl">${esc(lab)}</span>${topicLink(t,p)}</div><h3 class="qt">${lcA(p)}</h3>${probMeta(p,'','q')}${item.later?`<p class="qd">This idea is from Step ${t.step}, and you’ve moved on since. That small gap is what makes now a good time for the Hard version. Take the full time box; the hints are there if you need them.</p>`:''}${isWalk&&state.seen.introOf[t.id]?'<p class="qd">You read the worked example for this one. Now write it yourself.</p>':''}<div class="acts"><button class="btn pri" data-act="focus" data-slug="${s}" data-mode="new">Start focus</button><button class="btn" data-act="mark" data-slug="${s}">Mark done</button></div></article>`;
}
function teaserHTML(skip){
  if(!loaded)return '';const tz=teaser(topics,state,now());let nx=tz.next;
  if(nx&&nx.slug===skip){const n2=nextNew(topics,Object.assign({},state,{done:Object.assign({},state.done,{[skip]:today()})}),1)[0];nx=n2&&ix[n2.slug]?{slug:n2.slug,title:ix[n2.slug].p.title,topic:ix[n2.slug].t.title,group:ix[n2.slug].p.group}:null;}
  return `<p class="teaser"><b>Tomorrow:</b> ${nx?`${esc(nx.title)} <span>(${esc(shortTitle(nx.topic))}${nx.group?' › '+esc(nx.group):''})</span>`:'reviews and mixed practice'}.${tz.bigChest?' Keep the streak and tomorrow’s quest chest is 40% bigger.':''}</p>`;
}
const CHEST='<svg class="chest" viewBox="0 0 40 36" aria-hidden="true"><path class="cb" d="M5 16h30v16H5z"/><path class="lid" d="M5 16l3-8h24l3 8z"/><path class="cb" d="M18 18h4v6h-4z"/></svg>';
function questsHTML(cls){
  const td=today(),q=L().quests[td]||{ids:questsFor(topics,state,td),done:[]},n=q.done.length,all=q.ids.length===3&&n===3;
  return `<div class="card rcard qcard${all?' won':''} ${cls}"><div class="qh"><div><p class="lbl">Daily quests · ${n}/${q.ids.length}</p><h3>${all?'Chest opened':'Today’s quests'}</h3></div>${CHEST}</div><ul class="ql">${q.ids.map(id=>{const Q=QUESTS.find(x=>x.id===id),ok=q.done.includes(id);return `<li class="${ok?'ok':''}" data-q="${esc(id)}"><span class="qdot" aria-hidden="true"></span><span><span class="qn">${esc(Q.name)}</span><span class="sr">${ok?' (done)':''}</span></span><b>+15</b></li>`;}).join('')}</ul><p class="cd">${all?'+40 XP from today’s chest. Same time tomorrow?':'Finish all 3 to open today’s chest: +40 XP.'}</p></div>`;
}
function bossCard(slug,i){
  const e=ix[slug];if(!e)return '';const {t,p}=e;
  return `<article class="qc k-boss${i===0?' first':''}"><div class="qk"><span class="kl">Weekly boss · ×3 XP</span>${topicLink(t,p)}</div><h3 class="qt">${lcA(p)}</h3>${probMeta(p,'','q')}<p class="qd">From a topic you’ve already finished. Mixing old patterns back in is how they stay sharp. Beat it any day this week.</p><div class="acts"><button class="btn pri" data-act="focus" data-slug="${p.slug}" data-mode="new">Fight the boss</button><button class="btn" data-act="mark" data-slug="${p.slug}">Mark done</button></div></article>`;
}
function recapHTML(r){
  const L=r.last,P=r.prev,dl=L.total-P.total,hit=L.total>=r.target;
  const range=fmtDay(ymd(r.start))+' – '+fmtDay(ymd(shift(r.start,6)));
  return `<article class="qc k-recap first"><div class="qk"><span class="kl">Your week</span><span class="tl">${esc(range)}</span></div>`+
    `<div class="rgrid"><div><b data-cu="rc1" data-cu1>${L.total}</b><span>solved + reviewed</span><em class="${dl>=0?'':'dn'}">${dl>=0?'+':''}${dl} vs week before</em></div><div><b data-cu="rc2" data-cu1>${L.days}</b><span>days practised</span></div><div><b data-cu="rc3" data-cu1>${L.mins}</b><span>focus minutes</span></div><div><b>${L.unlocked.length}</b><span>${L.unlocked.length===1?"pattern":"patterns"} unlocked</span></div></div>`+
    `<p class="qd">${hit?`You hit your target of ${r.target}. That earned a streak freeze.`:`The target was ${r.target}. Some weeks are like that.`} This week’s target: <b>${r.next}</b>${r.next>L.total?', a step up from last week. You can do this.':', set to stay reachable.'}</p><div class="acts"><button class="btn" data-act="recapok" data-k="${r.key}">Let’s go</button></div></article>`;
}
function bannerHTML(){
  if(!session||!ix[session.slug])return '';
  return `<article class="qc k-banner first"><div class="banner"><div><span class="kl">Focus running</span><p class="qd" style="margin-top:6px"><b>${esc(ix[session.slug].p.title)}</b></p></div><div style="display:flex;align-items:center;gap:12px"><b data-clock>${mmss((Date.now()-session.start)/1000)}</b><button class="btn pri sm" data-act="fopen">Resume</button></div></div></article>`;
}
function heatHTML(weeks){
  const d=now(),t=ymd(d),c=dayCounts(state),start=shift(monday(d),-(weeks-1)*7);let cells='',days=0;
  for(let i=0;i<weeks*7;i++){const k=ymd(shift(start,i)),n=c[k]||0;if(n&&k<=t)days++;cells+=`<i class="hc ${k>t?'fut':n?'l'+Math.min(n,3):''}${k===t?' now':''}" title="${k}: ${n}"></i>`;}
  return {html:`<div class="heat" role="img" aria-label="${days} practice days in the last ${weeks} weeks">${cells}</div><div class="legend">less <i class="hc"></i><i class="hc l1"></i><i class="hc l2"></i><i class="hc l3"></i> more</div>`,days};
}
function renderRail(){
  const cur=currentTopic(topics,state),d=now();let h='';
  if(cur){const tc=topicCore(cur),gi=gateInfo(cur),gp=gi.slugs.map(x=>ix[x]&&ix[x].p).filter(Boolean);
    const gtxt=!gp.length?'':gp.length===1?` · then the checkpoint, <b>${esc(gp[0].title)}</b>`:` · then a 2-problem checkpoint: <b>${esc(gp[0].title)}</b> and the twist, <b>${esc(gp[1].title)}</b>`;
    h+=`<div class="card rcard"><p class="lbl">Current topic · step ${cur.step}</p><h3>${esc(shortTitle(cur.title))}</h3><div class="bar" data-bk="cur"><i style="width:${pct(tc.done,tc.total)}%"></i></div><p><b>${tc.done} of ${tc.total}</b> core done${gtxt}.</p><div class="acts" style="margin-top:12px"><a class="btn sm" href="#path" data-act="goto" data-id="${esc(cur.id)}">Open in path</a></div></div>`;}
  h=questsHTML('only-d')+h;
  const hm=heatHTML(12);
  h+=`<div class="card rcard"><p class="lbl">Last 12 weeks · ${hm.days} practice day${hm.days===1?'':'s'}</p>${hm.html}</div>`;
  const cs=coreStats(),pc=paceOf(topics,state,d),un=Object.keys(state.unlocked).filter(k=>byId[k]).length;
  h+=`<div class="card rcard"><p class="lbl">Overall</p><div class="bar" data-bk="all"><i style="width:${pct(cs.done,cs.total)}%"></i></div><p><b>${cs.done} of ${cs.total}</b> core problems · <b>${un}</b> of ${topics.length} patterns unlocked.</p>${pc?`<p style="margin-top:6px">At your current pace, core is done by <b>${esc(pc.date.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}))}</b>.</p>`:''}</div>`;
  $('rail').innerHTML=h;
}
function pickTarget(){if(!loaded||!(state.settings.targets||[]).length)return null;const r=targetPick(topics,state,today()),sl=typeof r==='string'?r:r&&r.slug;return sl&&ix[sl]&&!state.done[sl]?sl:null;}
function renderToday(){
  renderHero();
  if(!loaded)return;
  const d=now();
  if(!topics.length){$('queue').innerHTML='<div class="card"><p>The problem list is empty.</p></div>';$('rail').innerHTML='';return;}
  const q=buildQueue(topics,state,d),rc=recapOf(state,d);let n=0,h='';
  if(rc)h+=recapHTML(rc);
  const bn=bannerHTML();if(bn)h+=bn;
  let newCount=0;
  q.forEach(it=>{if(it.kind==='new'){it.label=it.later?'Essential Hard':newCount?'Then':'Up next';newCount++;}});
  const off=h?1:0,boss=bossOf(topics,state,monday(d));
  if(boss&&!state.done[boss]&&!q.some(x=>x.slug===boss)){let at=q.findIndex(x=>x.kind==='more'||x.kind==='rest');if(at<0)at=q.length;q.splice(at,0,{kind:'boss',slug:boss});}
  const tp=pickTarget();if(tp&&!q.some(x=>x.slug===tp)&&(dayCounts(state)[ymd(d)]||0)>=state.settings.goal){let at=q.findIndex(x=>x.kind==='more'||x.kind==='rest');if(at<0)at=q.length;q.splice(at,0,{kind:'target',slug:tp});}
  const sp=sidePick(topics,state,d);if(sp&&ix[sp]&&!state.done[sp]&&(dayCounts(state)[ymd(d)]||0)>=state.settings.goal){let at=q.findIndex(x=>x.kind==='more'||x.kind==='rest');if(at<0)at=q.length;q.splice(at,0,{kind:'side',slug:sp});}
  h+=q.map((it,i)=>(it.kind==='boss'?bossCard(it.slug,i+off):cardHTML(it,i+off))+(i===0?questsHTML('only-m'):'')).join('');
  if(!q.length)h+=`<div class="qc first"><p class="qd"><b>Every problem on the sheet is done.</b> Keep the habit alive with one mixed problem a day and your reviews.</p></div>`;
  $('queue').innerHTML=h;
  renderRail();
}

/* ---------- Path ---------- */
function phaseCounts(g){let d=0,n=0;for(const t of g.topics)for(const p of t.problems){n++;if(state.done[p.slug])d++;}return {d,n};}
function learnBody(t){
  const w=t.walkthrough,wp=w&&ix[w.slug]?ix[w.slug].p:null;
  return `<div class="lb">${t.intro?`<p class="lead">${esc(t.intro)}</p>`:''}${t.why?`<p>${esc(t.why)}</p>`:''}${t.mindset?`<p class="mind">${esc(t.mindset)}</p>`:''}${t.learn.length?'<ul>'+t.learn.map(x=>`<li><span>${esc(x)}</span></li>`).join('')+'</ul>':''}`+
    (w&&wp?`<div class="wt"><p class="wth">Worked example · ${esc(wp.title)}</p><ol>${w.steps.map(stepLi).join('')}</ol></div>`:'')+(t.spot?`<p class="spot"><b>Spot it when</b>${esc(t.spot)}</p>`:'')+tplBlock(t,true)+'</div>';
}
function baseMatch(p,td){const r=state.reviews[p.slug];return filter==='core'?p.level==='core':filter==='left'?!state.done[p.slug]:filter==='due'?!!(r&&!r.mastered&&r.due<=td):true;}
const browsing=()=>!!(coF||hotF);
const extraMatch=p=>(!coF||hasCo(p,coF))&&(!hotF||p.hot);
function rowHTML(t,p){
  if(t.side)return sideRowHTML(t,p);
  const s=p.slug,td=today(),d=!!state.done[s],r=state.reviews[s],gs=gateOf(t),gi=gs.indexOf(s),cp=gi>=0,hs=tg.has('h:'+s),as=tg.has('a:'+s),ns=tg.has('n:'+s);
  let rv='';if(r)rv=r.mastered?'<span class="rvb m">mastered</span>':r.due<=td?'<span class="rvb due">review due</span>':`<span class="rvb">review in ${gap(td,r.due)}d</span>`;
  return `<li class="row${d?' done':''}${p.level==='stretch'?' str':''}" data-row="${s}"><label class="chk"><input type="checkbox" data-act="check" data-slug="${s}"${d?' checked':''} aria-label="Done: ${esc(p.title)}"><span class="box" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span></label>`+
    `<div class="rb"><a class="rt" href="${esc(lc(s))}" target="_blank" rel="${relOf(p)}">${esc(p.title)}</a><div class="rm">${platB(p)}${pill(p)}<span class="est">~${estOf(p)} min</span><span class="lv ${p.level}">${p.level}</span>${p.later?'<span class="lat" title="An essential Hard. It comes back in your queue after this topic’s checkpoint, so it never blocks your progress.">comes back after the checkpoint</span>':''}${cp?`<span class="cpb">${gs.length>1?(gi===0?'checkpoint 1/2':'checkpoint 2/2 · twist'):'checkpoint'}</span>`:''}${tgtMark(p)}${noteMark(s)}${rv}${state.feel[s]?`<span class="fl">${FEEL_TXT[state.feel[s]]}</span>`:''}${coChips(p,'r',false)}</div>`+
    `<div class="rtg">${p.hint?`<button class="tg" data-act="tg" data-k="h" data-slug="${s}" aria-pressed="${hs}">hint</button>`:''}${p.approach?`<button class="tg" data-act="tg" data-k="a" data-slug="${s}" aria-pressed="${as}">approach</button>`:''}<button class="tg" data-act="tg" data-k="n" data-slug="${s}" aria-pressed="${ns}" aria-expanded="${ns}">notes</button>${d?'':`<button class="tg" data-act="focus" data-slug="${s}" data-mode="${cp?'checkpoint':'new'}">focus</button>`}</div>`+
    (hs?`<p class="hint">${esc(p.hint)}</p>`:'')+(as?`<p class="appr">${esc(p.approach)}</p>`:'')+(ns?(noteHidden(s)?nlockRowHTML(s):nedHTML(s,'p')):'')+'</div></li>';
}
/* ---------- side tracks (Path › Side tracks) ---------- */
function sideRowHTML(t,p){
  const s=p.slug,td=today(),d=!!state.done[s],r=state.reviews[s],hs=tg.has('h:'+s),as=tg.has('a:'+s),ns=tg.has('n:'+s);
  let rv='';if(r)rv=r.mastered?'<span class="rvb m">mastered</span>':r.due<=td?'<span class="rvb due">review due</span>':`<span class="rvb">review in ${gap(td,r.due)}d</span>`;
  const rel=(p.related||[]).filter(x=>ix[x]&&!ix[x].p.side);
  return `<li class="row srow${d?' done':''}${p.level==='stretch'?' str':''}" data-row="${s}"><label class="chk"><input type="checkbox" data-act="check" data-slug="${s}"${d?' checked':''} aria-label="Done: ${esc((p.letter?p.letter+' · ':'')+p.title)}"><span class="box" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span></label>`+
    `<div class="rb"><a class="rt" href="${esc(lc(s))}" target="_blank" rel="noopener noreferrer">${p.letter?`<span class="ltr" aria-hidden="true">${esc(p.letter)}</span>`:''}${esc(p.title)}</a><div class="rm">${pill(p)}<span class="est">~${estOf(p)} min</span><span class="lv ${lvCls(p)}">${lvTxt(p)}</span>${noteMark(s)}${rv}${state.feel[s]?`<span class="fl">${FEEL_TXT[state.feel[s]]}</span>`:''}</div>`+
    (rel.length?`<div class="rel"><span class="al">Related in your sheet:</span>${rel.map(x=>`<button class="relc" data-act="relgo" data-slug="${x}" title="Open it on the main path">${esc(ix[x].p.title)}</button>`).join('')}</div>`:'')+
    `<div class="rtg">${p.hint?`<button class="tg" data-act="tg" data-k="h" data-slug="${s}" aria-pressed="${hs}">hint</button>`:''}${p.approach?`<button class="tg" data-act="tg" data-k="a" data-slug="${s}" aria-pressed="${as}">approach</button>`:''}<button class="tg" data-act="tg" data-k="n" data-slug="${s}" aria-pressed="${ns}" aria-expanded="${ns}">notes</button>${d?'':`<button class="tg" data-act="focus" data-slug="${s}" data-mode="new">focus</button>`}</div>`+
    (hs?`<p class="hint">${esc(p.hint)}</p>`:'')+(as?`<p class="appr">${esc(p.approach)}</p>`:'')+(ns?(noteHidden(s)?nlockRowHTML(s):nedHTML(s,'p')):'')+'</div></li>';
}
function sideHTML(){
  const ts=sideOf(topics);if(!ts.length)return '<div class="card"><p class="empty">No side tracks yet.</p></div>';
  return ts.map(t=>{const pr=sideProgress(t,state),reached=sideReached(topics,state,t),gs=groupsOf(t.problems);
    return `<article class="card strack" data-track="${esc(t.id)}"><div class="sth"><div><span class="plat">${esc(t.platform||'Side track')}</span><h3 class="ch">${esc(t.title)}</h3></div>${t.url?`<a class="btn sm ghost" href="${esc(t.url)}" target="_blank" rel="noopener noreferrer">Contest page${EXT}</a>`:''}</div>`+
      (t.intro?`<p class="lead">${esc(t.intro)}</p>`:'')+(t.when?`<p class="when"><b>When</b>${esc(t.when)}</p>`:'')+
      `<div class="stp"><div><b data-cu="side:${esc(t.id)}" data-cu1>${pr.done}</b><span>of ${pr.total} solved</span></div><div><b>${pr.coreDone}/${pr.core}</b><span>recommended</span></div><div class="bar" data-bk="side:${esc(t.id)}"><i style="width:${pct(pr.done,pr.total)}%"></i></div></div>`+
      (reached?'':`<p class="cd sopt">You haven’t reached the DP steps yet. Starting early is fine, it just may feel steep.</p>`)+
      `<ul class="probs">${gs.map(g=>{const dn=g.items.filter(p=>state.done[p.slug]).length;return (g.name?`<li class="grp"><span>${esc(g.name)}</span><span>${dn}/${g.items.length}</span></li>`:'')+g.items.map(p=>sideRowHTML(t,p)).join('');}).join('')}</ul></article>`;}).join('')+
    `<p class="credit">Side-track problems come from AtCoder’s <a href="https://atcoder.jp/contests/dp" target="_blank" rel="noopener noreferrer">Educational DP Contest</a>. Statements and editorials live on atcoder.jp. Side tracks never change your main path, but they earn XP and count for streaks and quests.</p>`;
}
function sideCardHTML(){
  const ts=sideOf(topics);if(!ts.length)return '';
  return `<div class="card"><h3 class="ch">Side tracks</h3><p class="cd">Optional drills outside the main path. They earn XP and count for your streak.</p><ul class="cl">${ts.map(t=>{const pr=sideProgress(t,state);return `<li><span><span class="plat">${esc(t.platform||'Side')}</span> ${esc(trackShort(t))}</span><span class="arrow"><b>${pr.done}</b> / ${pr.total}</span></li>`;}).join('')}</ul><div class="acts"><button class="btn sm" data-act="sidego">Open side tracks</button></div></div>`;
}
function openSide(){pathTrack='side';try{localStorage.setItem('dsa-step-ptrack','side');}catch(e){}if(location.hash==='#path')renderPath();else location.hash='path';}
/* related chip: jump to that LeetCode problem on the main path and flash its row */
function jumpToProblem(slug){
  const e=ix[slug];if(!e||e.p.side)return;
  pathTrack='main';try{localStorage.setItem('dsa-step-ptrack','main');}catch(x){}
  filter='all';coF='';hotF=false;openId=e.t.id;scrollTarget=null;
  const go=()=>{const row=document.querySelector('[data-row="'+CSS.escape(slug)+'"]');if(!row)return;row.scrollIntoView({block:'center'});row.classList.add('flash');setTimeout(()=>row.classList.remove('flash'),1600);const a=row.querySelector('.rt');if(a)a.focus({preventScroll:true});};
  if(location.hash==='#path'){renderPath();requestAnimationFrame(go);}else{location.hash='path';setTimeout(go,60);}
}
function listHTML(t,list){
  const gs=groupsOf(list);
  if(!gs.some(g=>g.name))return list.map(p=>rowHTML(t,p)).join('');
  return gs.map(g=>{const all=t.problems.filter(p=>p.group===g.name),d=all.filter(p=>state.done[p.slug]).length;return (g.name?`<li class="grp"><span>${esc(g.name)}</span><span>${d}/${all.length}</span></li>`:'')+g.items.map(p=>rowHTML(t,p)).join('');}).join('');
}
function headHTML(t,matches){
  const tc=topicCore(t),unl=state.unlocked[t.id],meta=[t.weeks,TIER[t.tier]].filter(Boolean).map(esc).join(' · ');
  return `<button class="th" data-act="topic" data-id="${esc(t.id)}" aria-expanded="${matches!=null||openId===t.id}"><span class="num" aria-hidden="true">${pad(t.step)}</span><span><span class="tt">${esc(shortTitle(t.title))}</span><span class="tm">${meta}${unl?' · <em>unlocked</em>':''}</span></span><span class="tpr">${matches!=null?`<span class="mt">${matches} match${matches===1?'':'es'}</span>`:''}<span>${tc.done}/${tc.total} core</span><span class="bar" data-bk="t:${esc(t.id)}"><i style="width:${pct(tc.done,tc.total)}%"></i></span></span></button>`;
}
function bodyHTML(t){
  const td=today(),list=t.problems.filter(p=>baseMatch(p,td)&&extraMatch(p)),cf=state.conf[t.id]||{},open=learnOpen.has(t.id);
  return `<div class="tb">`+(browsing()?'':`<div class="learn"><button class="lh" data-act="learn" data-id="${esc(t.id)}" aria-expanded="${open}">Learn this pattern</button>${open?learnBody(t):''}</div>`)+
    (!browsing()&&(cf.before||cf.after)?`<p class="lbl">Confidence: ${cf.before||'?'} → ${cf.after||'…'}</p>`:'')+
    (list.length?`<ul class="probs">${listHTML(t,list)}</ul>`:`<p class="empty">${filter==='left'?'All done here. Nice work.':filter==='due'?'No reviews due in this topic.':'Nothing matches this filter.'}</p>`)+'</div>';
}
function topicHTML(t,curId){
  const cls=`topic${t.id===curId?' cur':''}${state.unlocked[t.id]?' unl':''}`;
  if(browsing()){const td=today(),n=t.problems.filter(p=>baseMatch(p,td)&&extraMatch(p)).length;return n?`<article class="${cls}" data-topic="${esc(t.id)}">${headHTML(t,n)}${bodyHTML(t)}</article>`:'';}
  return `<article class="${cls}" data-topic="${esc(t.id)}">${headHTML(t)}${openId===t.id?bodyHTML(t):''}</article>`;
}
let coFilled=false;
function fillCompanies(){
  if(coFilled||!loaded)return;coFilled=true;
  const cc=companyCounts(topics),sel=$('cof');
  sel.innerHTML='<option value="">Any company</option>'+cc.map(c=>`<option value="${esc(c.name)}">${esc(c.name)} (${c.n})</option>`).join('');
  sel.parentElement.hidden=!cc.length&&!topics.some(t=>t.problems.some(p=>p.hot));
  if(!topics.some(t=>t.problems.some(p=>p.hot)))document.querySelector('[data-act="hotf"]').hidden=true;
  if(!cc.length)sel.hidden=true;
}
const CHECK='<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function mapHTML(cid){
  let i=0,h='';
  groups.forEach((g,gi)=>{
    const zc=PHASE_COLORS[phaseIndex(g.name)]||'#ff5fc8',pc=phaseCounts(g);
    h+=`<div class="zone" style="--zc:${zc}"><h3>Zone ${gi+1} · ${esc(g.name||'More topics')} <small>${pc.d}/${pc.n}</small></h3></div>`;
    for(const t of g.topics){
      const tc=topicCore(t),unl=!!state.unlocked[t.id],cur=t.id===cid,started=t.problems.some(p=>state.done[p.slug]);
      const status=unl?'unlocked':cur?'you are here':started?`${tc.done} of ${tc.total} core done`:'not started';
      h+=`<div class="nwrap" style="--zc:${zc}"><button class="node${unl?' unl':''}${cur?' cur':''}${!unl&&!cur&&!started?' dim':''}" data-act="node" data-id="${esc(t.id)}" data-i="${i}" style="--p:${pct(tc.done,tc.total)}" aria-expanded="${openId===t.id}" aria-controls="panel-${esc(t.id)}" aria-label="Step ${t.step}: ${esc(t.title)}, ${status}">${cur?'<span class="here" aria-hidden="true">YOU ARE HERE</span>':''}<span class="orb"><span>${unl?CHECK:pad(t.step)}</span></span><span class="nl">${esc(shortTitle(t.title))}</span><span class="nm">${tc.done}/${tc.total} core${t.tier===3?' · optional':''}</span></button></div>`;
      if(openId===t.id)h+=`<section class="mpanel" id="panel-${esc(t.id)}" style="--zc:${zc}" aria-label="${esc(t.title)}"><div class="mh"><div><h4>Step ${t.step} · ${esc(t.title)}</h4><p>${[t.weeks,TIER[t.tier]].filter(Boolean).map(esc).join(' · ')}${unl?' · unlocked':''}</p></div><button class="btn sm ghost" data-act="node" data-id="${esc(t.id)}">Close</button></div>${bodyHTML(t)}</section>`;
      i++;
    }
  });
  return `<div class="map" id="map"><svg class="road" id="road" aria-hidden="true"></svg>${h}</div>`;
}
function layoutMap(){
  const m=$('map');if(!m)return;
  const W=m.clientWidth,amp=Math.max(0,Math.min(W>900?280:150,(W-176)/2));
  const nodes=[...m.querySelectorAll('.node')];
  nodes.forEach(n=>n.style.setProperty('--x',(Math.sin(+n.dataset.i*0.95)*amp).toFixed(0)+'px'));
  const r0=m.getBoundingClientRect(),svg=$('road');
  const pts=nodes.map(n=>{const o=n.querySelector('.orb').getBoundingClientRect();return [W/2+Math.sin(+n.dataset.i*0.95)*amp,o.top-r0.top+o.height/2];});
  const H=m.scrollHeight;svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.setAttribute('width',W);svg.setAttribute('height',H);
  if(pts.length<2){svg.innerHTML='';return;}
  const cur=nodes.findIndex(n=>n.classList.contains('cur')),reached=cur<0?(nodes.every(n=>n.classList.contains('unl'))?pts.length-1:0):cur;
  const seg=(a,b)=>{let d=`M${pts[a][0].toFixed(1)} ${pts[a][1].toFixed(1)}`;for(let k=a+1;k<=b;k++){const p=pts[k-1],q=pts[k],dy=(q[1]-p[1])/2;d+=` C${p[0].toFixed(1)} ${(p[1]+dy).toFixed(1)} ${q[0].toFixed(1)} ${(q[1]-dy).toFixed(1)} ${q[0].toFixed(1)} ${q[1].toFixed(1)}`;}return d;};
  svg.innerHTML=`<path class="rbg" d="${seg(0,pts.length-1)}"/>${reached>0?`<path class="rdone" d="${seg(0,reached)}"/>`:''}${reached<pts.length-1?`<path class="rtodo" d="${seg(reached,pts.length-1)}"/>`:''}`;
  if(!roadDrawn&&motion()&&view==='path'){roadDrawn=true;const rd=svg.querySelector('.rdone');if(rd){const L=rd.getTotalLength();anim(rd,[{strokeDasharray:`${L} ${L}`,strokeDashoffset:L},{strokeDasharray:`${L} ${L}`,strokeDashoffset:0}],{duration:520,easing:EASE.emph});}anim(svg.querySelector('.rtodo'),[{opacity:0},{opacity:1}],{duration:DUR.l,delay:240,fill:'backwards'});}
}
let mapRO=null,mapW=0,roadDrawn=false;
function renderPath(){
  document.querySelectorAll('#v-path [data-act="ptrack"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.m===pathTrack)));
  const sw=$('ptrackw');if(sw)sw.hidden=!sideOf(topics).length;
  document.querySelectorAll('#v-path .seg button[data-act="filter"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.f===filter)));
  document.querySelectorAll('#v-path [data-act="pmode"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.m===pathMode)));
  if(!loaded)return;
  const sideMode=pathTrack==='side'&&sideOf(topics).length>0;$('v-path').classList.toggle('sidemode',sideMode);
  if(sideMode){$('v-path').classList.remove('mapmode');const ts=sideOf(topics);let dn=0,n=0;for(const t of ts){const pr=sideProgress(t,state);dn+=pr.done;n+=pr.total;}
    $('pathsum').textContent=`${dn} of ${n} side-track problems · optional, separate from your path.`;$('pathbar').innerHTML=`<i style="width:${pct(dn,n)}%"></i>`;$('fsum').textContent='';$('plist').innerHTML=sideHTML();return;}
  fillCompanies();$('cof').value=coF;document.querySelector('[data-act="hotf"]').setAttribute('aria-pressed',String(hotF));
  const cs=coreStats(),un=Object.keys(state.unlocked).filter(k=>byId[k]).length,cur=currentTopic(topics,state),cid=cur?cur.id:null,td=today();
  $('pathsum').textContent=`${cs.done} of ${cs.total} core problems · ${un} of ${topics.length} patterns unlocked.`;
  $('pathbar').innerHTML=`<i style="width:${pct(cs.done,cs.total)}%"></i>`;
  if(browsing()){let n=0;for(const t of topics)for(const p of t.problems)if(baseMatch(p,td)&&extraMatch(p))n++;$('fsum').textContent=`${n} problem${n===1?'':'s'}${hotF?' hot in 2026':''}${coF?' asked at '+coF:''}`;}else $('fsum').textContent='';
  if(!topics.length){$('plist').innerHTML='<p class="empty">No topics yet.</p>';return;}
  $('v-path').classList.toggle('mapmode',pathMode==='map'&&!browsing());
  if(pathMode==='map'&&!browsing()){
    $('plist').innerHTML=mapHTML(cid);layoutMap();
    if(!mapRO&&window.ResizeObserver){mapRO=new ResizeObserver(()=>{const w=$('plist').clientWidth;if(Math.abs(w-mapW)>4&&$('map')){mapW=w;requestAnimationFrame(layoutMap);}});mapRO.observe($('plist'));}
    mapW=$('plist').clientWidth;return;
  }
  const html=groups.map((g,i)=>{const inner=g.topics.map(t=>topicHTML(t,cid)).join('');if(!inner)return '';const pc=phaseCounts(g);return `<section class="phase" data-ph="${i}"><div class="phh"><h3>${esc(g.name||'More topics')}</h3><span class="phc">${pc.d} / ${pc.n}</span></div><div class="bar thin" data-bk="ph:${i}"><i style="width:${pct(pc.d,pc.n)}%"></i></div>${inner}</section>`;}).join('');
  $('plist').innerHTML=html||'<p class="empty">No problems match these filters.</p>';
}
const cardEl=id=>document.querySelector('[data-topic="'+CSS.escape(id)+'"]');
function replaceTopic(id){if(pathMode==='map'&&!browsing()&&$('map')){const sy=scrollY;renderPath();scrollTo(0,sy);return;}const el=cardEl(id),t=byId[id];if(el&&t){const cur=currentTopic(topics,state);el.outerHTML=topicHTML(t,cur?cur.id:null);}}
function setOpen(id){const prev=openId;openId=prev===id?null:id;if(prev)replaceTopic(prev);if(openId&&openId!==prev){replaceTopic(openId);const c=cardEl(openId);if(c)appear(c.querySelector('.tb'),-4);}}

/* ---------- Review ---------- */
function dueNow(td){const r=reviewsDue(state,td||today(),state.settings.reviewCap);return {today:(r.today||[]).filter(k=>ix[k]),overdue:r.overdue||0,upcoming:(r.upcoming||[]).filter(x=>x&&ix[x.slug])};}
function renderReview(){
  if(!loaded)return;
  const td=today(),D=dueNow(td),due=D.today,keys=Object.keys(state.reviews).filter(k=>ix[k]),cap=state.settings.reviewCap;
  const up=D.upcoming.slice().sort((a,b)=>a.due<b.due?-1:a.due>b.due?1:0);
  const later=keys.filter(k=>{const r=state.reviews[k];return !r.mastered&&r.due&&r.due>td&&gap(td,r.due)>7;}).length;
  const mastered=keys.filter(k=>state.reviews[k].mastered).length,rot=keys.length-mastered,doneToday=reviewsDoneOn(state,td);
  let h=`<div class="card"><h3 class="ch">Due today</h3><p class="cd">${due.length?`Your cap is ${cap} a day${doneToday?` (${doneToday} done today)`:''}. Up to 2 show on Today, oldest first.`:doneToday?`That’s today’s reviews done (${doneToday}). Nice.`:'Nothing due. New problems get the stage today.'}</p>`;
  const ntg=k=>`<button class="tg" data-act="tg" data-k="n" data-slug="${k}" aria-pressed="${tg.has('n:'+k)}" aria-expanded="${tg.has('n:'+k)}">notes</button>`,ned=k=>tg.has('n:'+k)?`<div class="rnotes">${noteHidden(k)?nlockRowHTML(k):nedHTML(k,'r')}</div>`:'';
  if(due.length)h+=`<ul class="rlist">${due.map(k=>{const {t,p}=ix[k],r=state.reviews[k];return `<li class="ri" data-ri="${k}"><div><a href="${esc(lc(k))}" target="_blank" rel="${relOf(p)}">${esc(p.title)}</a><small>${rvBadge(r)}${p.side?platB(p)+esc(trackShort(t))+(p.letter?' · '+esc(p.letter):''):platB(p)+esc(shortTitle(t.title))} · due ${r.due===td?'today':fmtDay(r.due)} ${noteMark(k)}</small></div><div class="riacts">${ntg(k)}<button class="btn sm" data-act="focus" data-slug="${k}" data-mode="review">Review</button></div>${ned(k)}</li>`;}).join('')}</ul>`;
  if(D.overdue>0)h+=`<div class="rvmore"><span><b>${D.overdue} more waiting</b> beyond today’s cap. No pile-up needed.</span><button class="btn sm cy" data-act="spread">Spread them out</button></div>`;
  h+='</div><div class="card"><h3 class="ch">Coming up</h3><p class="cd">The next 7 days.</p>';
  if(up.length){let last='';h+='<div>';for(const x of up){const k=x.slug,r=state.reviews[k];if(!r)continue;if(x.due!==last){last=x.due;const g=gap(td,x.due);h+=`<p class="daygrp">${g===1?'Tomorrow':fmtDay(x.due,{weekday:'long',day:'numeric',month:'short'})}</p>`;}h+=`<div class="ri" data-ri="${k}"><div><a href="${esc(lc(k))}" target="_blank" rel="${relOf(ix[k].p)}">${esc(ix[k].p.title)}</a><small>${rvBadge(r)}${ix[k].p.side?platB(ix[k].p)+esc(trackShort(ix[k].t))+(ix[k].p.letter?' · '+esc(ix[k].p.letter):''):platB(ix[k].p)+esc(shortTitle(ix[k].t.title))} ${noteMark(k)}</small></div><div class="riacts">${ntg(k)}</div>${ned(k)}</div>`;}h+='</div>';}
  else h+='<p class="empty">Nothing in the next week.</p>';
  h+=`<div class="statrow"><div><b data-cu="rvrot" data-cu1>${rot}</b><span>in rotation${later?` (${later} later)`:''}</span></div><div><b data-cu="rvm" data-cu1>${mastered}</b><span>mastered</span></div></div></div>`;
  $('rvbody').innerHTML=h;
}


/* ---------- notes: editor, autosave, Markdown preview ---------- */
const noteOf=sl=>state.notes[sl]||'';
const hasNote=sl=>!!state.notes[sl];
const noteMarkIn=sl=>hasNote(sl)?`<span class="nmk" title="You have notes on this problem">${NOTE_ICON}notes</span>`:'';
const noteMark=sl=>`<span data-nmk="${sl}">${noteMarkIn(sl)}</span>`;
function noteStatus(sl){if(!sync.token)return 'Saved on this device';if(sync.nstate==='locked'||sync.nstate==='wrong')return 'Saved on this device · notes sync locked';return modOf(state,'notes',sl)<=(sync.notesAt||0)?'Synced':'Saved locally';}
function relTime(ms){if(!ms)return 'earlier';const d=Date.now()-ms;if(d<60e3)return 'just now';if(d<3600e3)return Math.round(d/60e3)+' min ago';if(d<864e5)return Math.round(d/3600e3)+' h ago';const days=Math.round(d/864e5);return days===1?'yesterday':days<30?days+' days ago':fmtDay(ymd(new Date(ms)),{day:'numeric',month:'short',year:'numeric'});}
function nedHTML(sl,ctx){
  const k=ctx+':'+sl,txt=noteOf(sl),mode=nedMode.get(k)||(ctx!=='f'&&ctx!=='n'&&txt?'preview':'write'),id='nta-'+ctx+'-'+sl,title=ix[sl]?ix[sl].p.title:sl;
  return `<div class="ned" data-ned="${sl}" data-ctx="${ctx}" data-mode="${mode}"><div class="nedbar"><div class="ntabs" role="tablist" aria-label="Note view"><button class="ntab" role="tab" data-act="ntab" data-k="write" data-slug="${sl}" data-ctx="${ctx}" aria-selected="${mode==='write'}">Write</button><button class="ntab" role="tab" data-act="ntab" data-k="preview" data-slug="${sl}" data-ctx="${ctx}" aria-selected="${mode==='preview'}">Preview</button></div>`+
    `<div class="ntools" role="group" aria-label="Formatting">${[['b','B','Bold'],['i','I','Italic'],['c','&lt;/&gt;','Code'],['l','• list','Bulleted list'],['a','link','Link']].map(x=>`<button class="ntb" data-act="nfmt" data-k="${x[0]}" data-slug="${sl}" data-ctx="${ctx}" aria-label="${x[2]}" title="${x[2]}">${x[1]}</button>`).join('')}</div></div>`+
    `<textarea id="${id}" class="nta field" data-note="${sl}" data-ctx="${ctx}" maxlength="${NOTE_CAP}" rows="5" spellcheck="true" aria-label="Notes for ${esc(title)} (Markdown)" placeholder="Key idea, edge cases, what tripped you up… Markdown works: **bold**, \`code\`, - lists, \`\`\`cpp blocks"${mode==='preview'?' hidden':''}>${esc(txt)}</textarea>`+
    `<div class="md npv"${mode==='write'?' hidden':''}>${txt?mdRender(txt):'<p class="nhint">Nothing here yet. Switch to Write, or add the starter template.</p>'}</div>`+
    `<div class="nedfoot"><button class="btn sm ghost" data-act="ntpl" data-slug="${sl}" data-ctx="${ctx}">Starter template</button><span class="nhint">Markdown · Tab indents · Ctrl+Enter previews</span><span class="ncount${txt.length>NOTE_CAP*.9?' hi':''}">${txt.length.toLocaleString()} / ${NOTE_CAP.toLocaleString()}</span><span class="nsaved" data-nsaved="${sl}" aria-live="polite">${esc(noteStatus(sl))}</span></div></div>`;
}
const nedEl=(sl,ctx)=>document.querySelector('.ned[data-ned="'+CSS.escape(sl)+'"][data-ctx="'+ctx+'"]');
function grow(ta){if(!ta||ta.hidden)return;ta.style.height='auto';ta.style.height=Math.min(Math.max(132,ta.scrollHeight+2),Math.round(innerHeight*.62))+'px';}
function growAll(root){(root||document).querySelectorAll('textarea.nta').forEach(grow);}
function saveNote(sl,text){
  noteTimers.delete(sl);const had=hasNote(sl),v=String(text).slice(0,NOTE_CAP);if(v===noteOf(sl))return;
  setNote(state,sl,v);state.updated=new Date().toISOString();saveLocal();schedulePush();
  document.querySelectorAll('[data-nsaved="'+CSS.escape(sl)+'"]').forEach(x=>{x.textContent='✓ '+noteStatus(sl);x.classList.remove('on');void x.offsetWidth;x.classList.add('on');});
  if(had!==hasNote(sl))document.querySelectorAll('[data-nmk="'+CSS.escape(sl)+'"]').forEach(x=>{x.innerHTML=noteMarkIn(sl);});
}
function queueNote(sl,text){clearTimeout((noteTimers.get(sl)||{}).t);const fn=()=>saveNote(sl,text);noteTimers.set(sl,{t:setTimeout(fn,600),fn});}
function flushNotes(){for(const [sl,o] of [...noteTimers]){clearTimeout(o.t);o.fn();}}
function refreshNedStatus(){document.querySelectorAll('[data-nsaved]').forEach(x=>{x.textContent=noteStatus(x.dataset.nsaved);});}
function setNedMode(sl,ctx,mode){
  const el=nedEl(sl,ctx);if(!el)return;nedMode.set(ctx+':'+sl,mode);el.dataset.mode=mode;
  const ta=el.querySelector('textarea'),pv=el.querySelector('.npv');
  el.querySelectorAll('.ntab').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.k===mode)));
  if(mode==='preview'){const v=ta.value;pv.innerHTML=v.trim()?mdRender(v):'<p class="nhint">Nothing here yet. Switch to Write, or add the starter template.</p>';ta.hidden=true;pv.hidden=false;appear(pv,-3,DUR.s);}
  else{ta.hidden=false;pv.hidden=true;grow(ta);ta.focus({preventScroll:true});}
}
function fmtNote(sl,ctx,k){
  const el=nedEl(sl,ctx);if(!el)return;if(el.dataset.mode!=='write')setNedMode(sl,ctx,'write');
  const ta=el.querySelector('textarea'),a=ta.selectionStart,b=ta.selectionEnd,v=ta.value,sel=v.slice(a,b);let ins,c0,c1;
  if(k==='b'||k==='i'){const m=k==='b'?'**':'*',t=sel||'text';ins=m+t+m;c0=a+m.length;c1=c0+t.length;}
  else if(k==='c'){if(sel.includes('\n')||!sel){const t=sel||'// code';ins='\n```cpp\n'+t+'\n```\n';c0=a+8;c1=c0+t.length;}else{ins='`'+sel+'`';c0=a+1;c1=c0+sel.length;}}
  else if(k==='l'){const ls=(sel||'item').split('\n').map(x=>'- '+x.replace(/^\s*[-*+]\s+/,'')).join('\n'),pre=a>0&&v[a-1]!=='\n'?'\n':'';ins=pre+ls;c0=a+ins.length;c1=c0;}
  else{const t=sel||'link text';ins='['+t+'](https://)';c0=a+t.length+3;c1=c0+8;}
  ta.focus({preventScroll:true});ta.setRangeText(ins,a,b,'end');ta.setSelectionRange(c0,c1);ta.dispatchEvent(new Event('input',{bubbles:true}));
}
function tplNote(sl,ctx){
  const el=nedEl(sl,ctx);if(!el)return;if(el.dataset.mode!=='write')setNedMode(sl,ctx,'write');
  const ta=el.querySelector('textarea'),v=ta.value.replace(/\s+$/,''),nv=(v?v+'\n\n':'')+NOTE_TPL;ta.value=nv.slice(0,NOTE_CAP);ta.focus({preventScroll:true});const at=(v?v.length+2:0)+'**Pattern:** '.length;ta.setSelectionRange(at,at);ta.dispatchEvent(new Event('input',{bubbles:true}));
}
/* ---------- My notes (#notes) ---------- */
function noteEntries(){return Object.keys(state.notes).filter(sl=>ix[sl]&&state.notes[sl]).map(sl=>({s:sl,t:ix[sl].t,p:ix[sl].p,text:state.notes[sl],mod:modOf(state,'notes',sl)}));}
const pathRank=e=>(e.t.side?1e6+sideOf(topics).indexOf(e.t)*1000:e.t.step*1000)+e.t.problems.indexOf(e.p);
const topicHead=t=>t.side?'Side track · '+t.title:'Step '+t.step+' · '+t.title;
function notesMarkdown(list){
  const by=new Map();for(const e of list.slice().sort((x,y)=>pathRank(x)-pathRank(y))){if(!by.has(e.t))by.set(e.t,[]);by.get(e.t).push(e);}
  let out=`# My DSA notes\n\n_${list.length} note${list.length===1?'':'s'} · exported ${today()} from DSA Step by Step_\n`;
  for(const [t,es] of by){out+=`\n## ${topicHead(t)}\n`;for(const e of es)out+='\n'+noteMd(e);}
  return out;
}
function noteMd(e,withTopic){return `### [${e.p.title}](${lc(e.s)})\n\n_${withTopic?topicHead(e.t)+' · ':''}${e.p.diff}${e.p.group?' · '+e.p.group:''}${e.mod?' · edited '+ymd(new Date(e.mod)):''}_\n\n${e.text.trim()}\n`;}
let nfKey='';
function fillNoteFilter(all){
  const key=all.map(e=>e.t.id).sort().join(',');if(key===nfKey)return;nfKey=key;
  const used=new Set(all.map(e=>e.t.id)),sel=$('nf'),cur=nFilter;
  sel.innerHTML='<option value="">All topics</option>'+groups.map(g=>{const ts=g.topics.filter(t=>used.has(t.id));if(!ts.length)return '';return `<optgroup label="${esc(g.name||'More')}"><option value="p:${esc(g.name)}">All of ${esc(g.name||'More')}</option>${ts.map(t=>`<option value="t:${esc(t.id)}">Step ${t.step} · ${esc(shortTitle(t.title))}</option>`).join('')}</optgroup>`;}).join('')+(()=>{const ss=sideOf(topics).filter(t=>used.has(t.id));return ss.length?`<optgroup label="Side tracks">${ss.map(t=>`<option value="t:${esc(t.id)}">${esc(trackShort(t))}</option>`).join('')}</optgroup>`:'';})();
  sel.value=cur;if(sel.value!==cur){nFilter='';sel.value='';}
}
function noteCardHTML(e){
  const {s:sl,t,p,text,mod}=e,ed=nEditing.has(sl),ex=nExpanded.has(sl);
  return `<article class="ncard" data-nslug="${sl}"><div class="nch"><button class="ntitle" data-act="nopen" data-slug="${sl}" title="Open in focus mode">${esc(p.title)}</button>${pill(p)}</div>`+
    `<p class="nmeta">${t.side?platB(p)+esc(trackShort(t))+(p.letter?' · '+esc(p.letter):''):platB(p)+'Step '+t.step+' · '+esc(shortTitle(t.title))}${p.group?' › '+esc(p.group):''} · <time${mod?` datetime="${new Date(mod).toISOString()}"`:''}>edited ${esc(relTime(mod))}</time></p>`+
    (noteHidden(sl)?nlockRowHTML(sl):ed?nedHTML(sl,'n'):`<div class="md nbody${ex?'':' clip'}">${mdRender(text)}</div><button class="nmore" data-act="nmore" data-slug="${sl}" hidden>${ex?'Show less':'Show more'}</button>`)+
    `<div class="nacts">${noteHidden(sl)?'':`<button class="btn sm" data-act="nedit" data-slug="${sl}">${ed?'Done':'Edit'}</button><button class="btn sm ghost" data-act="ncopy" data-slug="${sl}">Copy as Markdown</button>`}<a class="btn sm ghost" href="${esc(lc(sl))}" target="_blank" rel="noopener noreferrer">${esc(platOf(p))}${EXT}</a></div></article>`;
}
function renderNotes(){
  if(!loaded)return;
  const all=noteEntries();fillNoteFilter(all);
  const qi=$('nq');if(document.activeElement!==qi&&qi.value!==nQuery)qi.value=nQuery;
  document.querySelectorAll('[data-act="nsort"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.k===nSort)));
  const q=nQuery.trim().toLowerCase();
  let list=all.filter(e=>(!nFilter||(nFilter.startsWith('t:')?e.t.id===nFilter.slice(2):e.t.phase===nFilter.slice(2)))&&(!q||(e.p.title+' '+e.t.title+' '+(e.p.group||'')+' '+e.text).toLowerCase().includes(q)));
  list.sort(nSort==='path'?(x,y)=>pathRank(x)-pathRank(y):(x,y)=>(y.mod-x.mod)||(pathRank(x)-pathRank(y)));
  $('notesub').textContent=all.length?`${all.length} note${all.length===1?'':'s'} across ${new Set(all.map(e=>e.t.id)).size} topic${new Set(all.map(e=>e.t.id)).size===1?'':'s'}. Notes are what make a review fast: future you reads the key idea, not the whole solution.`:'Everything you write down, in one place.';
  $('nsum').textContent=all.length?(list.length===all.length?`${all.length} notes`:`${list.length} of ${all.length} notes`):'';
  document.querySelectorAll('[data-act="nexport"],[data-act="ncopyall"]').forEach(b=>b.disabled=!all.length);
  if(!all.length){$('nlist').innerHTML=`<div class="card nempty"><h3 class="ch">No notes yet</h3><p class="cd">A two-line note after each problem turns a review from “solve it again from zero” into “oh right, the trick was…”. Write the key idea and what tripped you up, not the whole solution. Open any problem in focus mode and use the notes box, or the <b>notes</b> toggle on the Path and Review tabs.</p><p class="cd" style="margin-top:10px">A starter template you can use:</p><pre>${esc(NOTE_TPL.replace(/\*\*/g,''))}</pre><div class="acts"><a class="btn" href="#path">Open the path</a></div></div>`;return;}
  $('nlist').innerHTML=list.length?list.map(noteCardHTML).join(''):`<div class="card"><p class="empty">No notes match “${esc(nQuery)}”.</p></div>`;
  clipCheck();growAll($('nlist'));
}
function clipCheck(){document.querySelectorAll('#nlist .ncard').forEach(c=>{const bd=c.querySelector('.nbody'),b=c.querySelector('.nmore');if(!bd||!b)return;const ex=nExpanded.has(c.dataset.nslug),over=bd.scrollHeight>bd.clientHeight+4;bd.classList.toggle('over',over&&!ex);b.hidden=!(ex||over);});}
function notesCardHTML(){
  const all=noteEntries().sort((x,y)=>y.mod-x.mod);
  return `<div class="card"><h3 class="ch">My notes · ${all.length}</h3>${all.length?`<p class="cd">Your most recent notes. Search them all, or export them as one Markdown file.</p><div class="ncardp">${all.slice(0,3).map(e=>`<a class="npre" href="#notes" data-act="nfocus" data-slug="${e.s}"><b>${esc(e.p.title)}</b>${esc(mdPlain(e.text,110))||'…'}</a>`).join('')}</div>`:'<p class="cd">Write a two-line note after a problem: the key idea and what tripped you up. They all collect here.</p>'}<div class="acts"><a class="btn sm" href="#notes">Open my notes</a></div></div>`;
}

/* ---------- Progress ---------- */
const GEM='M13 1 25 9 21 28H5L1 9z';
function crystalsHTML(){
  const un=Object.keys(state.unlocked).filter(k=>byId[k]).length;
  const rows=groups.map(g=>{const c=PHASE_COLORS[phaseIndex(g.name)];return `<div class="cph"><p>${esc(g.name||'More')}</p><div>${g.topics.map(t=>{const tc=topicCore(t),on=!!state.unlocked[t.id],half=!on&&tc.done>0;return `<svg class="gem${on?' on':half?' half':''}" style="--c:${c}" viewBox="0 0 26 30" role="img" aria-label="${esc(t.title)}: ${on?'unlocked':tc.done+' of '+tc.total+' core'}"><path d="${GEM}"/></svg>`;}).join('')}</div></div>`;}).join('');
  return `<div class="card wide"><h3 class="ch">Crystal collection</h3><p class="cd">Every checkpoint you pass turns a topic into a crystal. Finish a zone and its crystals link up.${fx?' Drag to spin.':''}</p><div class="crys${fx?' live':''}" id="crys"><div class="anchor" id="crysAnchor" aria-hidden="true"></div><div class="cgrid">${rows}</div><span class="cnt">${un} / ${topics.length} crystals</span></div></div>`;
}
function weakHTML(){
  const w=weakSpots(topics,state),bt=w&&w.byTag||{},tot=TAGS.reduce((a,x)=>a+(bt[x.k]||0),0);
  if(!tot)return `<div class="card"><h3 class="ch">Weak spots</h3><p class="cd">After a tough problem, tap what tripped you up: the pattern, an edge case, speed or a bug. Your weak spots and a concrete tip show up here.</p></div>`;
  const mx=Math.max(1,...TAGS.map(x=>bt[x.k]||0)),top=w.topTag;
  return `<div class="card"><h3 class="ch">Weak spots</h3><p class="cd">From the ${tot} time${tot===1?'':'s'} you tagged what tripped you up.</p><div class="ws">${TAGS.map((x,i)=>`<div class="wsr${x.k===top?' top':''}"><span>${esc(x.n)}</span><div class="bar" data-bk="ws:${i}"><i style="width:${pct(bt[x.k]||0,mx)}%"></i></div><em>${bt[x.k]||0}</em></div>`).join('')}</div>`+
    (w.tip?`<p class="wstip"><b>Try this:</b> ${esc(w.tip)}</p>`:'')+
    ((w.byTopic||[]).length?`<p class="cd" style="margin-top:12px">Where it happens most:</p><ul class="wst">${w.byTopic.slice(0,3).map(x=>`<li><a href="#path" data-act="goto" data-id="${esc(x.id)}">${esc(shortTitle(x.title||(byId[x.id]&&byId[x.id].title)||x.id))}</a><small>${x.n} · mostly ${esc(TAG_TXT[x.topTag]||x.topTag||'mixed')}</small></li>`).join('')}</ul>`:'')+`</div>`;
}
function achHTML(){
  const got=ACH.filter(a=>state.ach[a.id]).length;
  return `<div class="card wide"><h3 class="ch">Achievements · ${got} / ${ACH.length}</h3><p class="cd">Locked ones show what it takes. Pick one and go get it.</p><div class="achs">${ACH.map(a=>{const d=state.ach[a.id],hide=a.secret&&!d;return `<div class="ac${d?' on':''}">${icon(hide?'star':a.icon,!d)}<div><b>${hide?'???':esc(a.name)}</b><small>${d?'Unlocked '+esc(fmtDay(d)):hide?'A secret.':esc(a.desc)}</small></div></div>`;}).join('')}</div></div>`;
}
/* wardrobe: live 3D Quack (fx 'wardrobe' view) + 3D-rendered thumbnails when fx3d supports them; SVG otherwise */
let thumbs=null;
const fxW=()=>!!(fx&&fx.wardrobe&&typeof fx.wardrobe.preview==='function'&&typeof fx.attach==='function');
const thumbOK=u=>typeof u==='string'&&/^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(u);
function wardArt(c,hide){
  const u=fx&&thumbs&&!hide?thumbs[c.id]:null;
  return u?`<img class="wimg" src="${u}" alt="" width="56" height="56" decoding="async">`:duckSVG(hide?[]:[c.id],'c'+c.id.replace(/-/g,''));
}
function wardrobeHTML(){
  const mine=myCosmetics(),w=wearNow(),live=fxW();
  return `<div class="card"><h3 class="ch">Quack’s wardrobe</h3><p class="cd">Level up and earn achievements to dress up your duck. Tap to wear.</p><div class="wprev"><div class="wstage${live?' live':''}" id="wardAnchor"${live?' title="Drag to spin Quack"':''}><span class="qart">${duckSVG(w,'w')}</span></div><p class="cd">${w.length?'Wearing: '+w.map(id=>esc(COSMETICS.find(c=>c.id===id).name)).join(', ')+'.':'Nothing yet. Your first item unlocks at level 3.'}${live?'<span class="wdrag">Drag Quack to spin him around.</span>':''}</p></div><div class="ward">${COSMETICS.map(c=>{const has=mine.includes(c.id),hide=c.secret&&!has;return `<button class="wi" data-act="wear" data-k="${c.id}" aria-pressed="${w.includes(c.id)}"${has?'':' disabled'}>${wardArt(c,hide)}<b>${hide?'???':esc(c.name)}</b><span>${has?(w.includes(c.id)?'wearing':'tap to wear'):esc(hide?'A secret.':c.req)}</span></button>`;}).join('')}</div></div>`;
}
function renderProgress(){
  if(!loaded)return;
  const d=now(),td=ymd(d),si=streakInfo(state,d),W=weekly(state,d),cs=coreStats(),led=L(),lv=levelOf(led.total);
  const vs=vsLastWeek(state,led,d),arrow=(a,b)=>{const x=a-b;return `<em class="${x>=0?'':'dn'}" title="vs the same point last week">${x>0?'▲ +'+x:x<0?'▼ '+x:'= same'}</em>`;};
  const sk=phaseSkills(topics,state);
  let h=`<div class="card wide"><div class="csheet"><div class="cid"><div class="lvb" aria-hidden="true">${lv.level}</div><div><h4>${esc(lv.title)}</h4><p>Level ${lv.level} · <span data-cu="pxp" data-cu1>${led.total.toLocaleString()}</span> XP total</p><div class="bar" data-bk="clv"><i style="width:${pct(lv.into,lv.need)}%"></i></div><p>${lv.need-lv.into} XP to level ${lv.level+1}</p></div></div>`+
    `<div class="skills" aria-label="Skill by zone">${sk.map((x,i)=>`<div class="sk2" style="--c:${PHASE_COLORS[phaseIndex(x.name)]}"><span>${esc(x.name||'More')}</span><div class="bar" data-bk="sk:${i}"><i style="width:${pct(x.done,x.total)}%"></i></div><em>${pct(x.done,x.total)}%</em></div>`).join('')}</div></div>`+
    `<div class="cstats" style="margin-top:14px"><div><b data-cu="pach" data-cu1>${ACH.filter(a=>state.ach[a.id]).length}</b><span>achievements</span></div><div><b data-cu="pbest" data-cu1>${si.best}</b><span>best streak</span></div><div><b data-cu="pcrys" data-cu1>${Object.keys(state.unlocked).filter(k=>byId[k]).length}</b><span>crystals</span></div></div></div>`;
  h+=`<div class="card wide"><h3 class="ch">You vs last week</h3><p class="cd">The only competition here is past you, at the same point in the week.</p><div class="vs"><div><b data-cu="vsxp" data-cu1>${vs.cur.xp}</b><span>XP</span>${arrow(vs.cur.xp,vs.prev.xp)}</div><div><b data-cu="vsp" data-cu1>${vs.cur.probs}</b><span>problems + reviews</span>${arrow(vs.cur.probs,vs.prev.probs)}</div><div><b data-cu="vsm" data-cu1>${vs.cur.mins}</b><span>focus minutes</span>${arrow(vs.cur.mins,vs.prev.mins)}</div></div></div>`;
  h+=crystalsHTML();
  const cl=topics.filter(t=>state.conf[t.id]);
  h+=`<div class="card"><h3 class="ch">Confidence, before → after</h3><p class="cd">How sure you felt starting a topic, and after its checkpoint.</p>${cl.length?`<ul class="cl">${cl.map(t=>{const c=state.conf[t.id];return `<li><span>${esc(shortTitle(t.title))}</span><span class="arrow">${c.before||'?'} → ${c.after?`<b>${c.after}</b>`:'…'}</span></li>`;}).join('')}</ul>`:'<p class="empty">You’ll rate your confidence when you start each topic. Watch these numbers climb.</p>'}</div>`;
  h+=weakHTML();
  h+=notesCardHTML();
  h+=sideCardHTML();
  h+=wardrobeHTML();
  h+=achHTML();
  const weeks=Object.keys(W.counts).sort().slice(-8),mx=Math.max(1,...weeks.map(k=>Math.max(W.counts[k],W.targets[k])));
  h+=`<div class="card"><h3 class="ch">Weeks vs targets</h3><p class="cd">Bars are what you did; the cyan line is the target. Targets grow 15% when you hit them.</p><div class="wbars">${weeks.map(k=>`<div class="wb"><span>${k===W.cur?'this week':esc(fmtDay(weekMonday(k)))}</span><div class="wbt"><i style="width:${pct(W.counts[k],mx)}%"></i><u style="left:calc(${pct(W.targets[k],mx)}% - 1px)"></u></div><em>${W.counts[k]} / ${W.targets[k]}</em></div>`).join('')}</div></div>`;
  const hm=heatHTML(12);
  h+=`<div class="card"><h3 class="ch">Practice calendar</h3><p class="cd">${hm.days} practice days in 12 weeks. Best streak: ${si.best} day${si.best===1?'':'s'}.</p>${hm.html}</div>`;
  const wins=winsOf(topics,state,d).slice(0,12);
  h+=`<div class="card"><h3 class="ch">Wins</h3><p class="cd">Proof you’re getting better.</p>${wins.length?`<ul class="wins">${wins.map(w=>`<li><span>${esc(w.text)}</span><time datetime="${w.d}">${esc(fmtDay(w.d))}</time></li>`).join('')}</ul>`:'<p class="empty">Your first win is one problem away.</p>'}</div>`;
  let mins=0;for(const k of Object.keys(state.sessions))mins+=(sessionTotals(state,k).mins||0);
  let passes=0;for(const k of Object.keys(state.reviews))passes+=state.reviews[k].log.length;
  const pc=paceOf(topics,state,d);
  h+=`<div class="card wide"><h3 class="ch">Totals</h3><div class="tot"><div><b data-cu="tsolved" data-cu1>${Object.keys(state.done).filter(k=>ix[k]).length}</b><span>problems solved</span></div><div><b>${cs.done}/${cs.total}</b><span>core done</span></div><div><b data-cu="tpass" data-cu1>${passes}</b><span>reviews done</span></div><div><b>${mins>=120?Math.round(mins/60)+'h':mins+'m'}</b><span>focused</span></div><div><b>${si.best}</b><span>best streak</span></div><div><b>${pc?esc(pc.date.toLocaleDateString(undefined,{month:'short',year:'numeric'})):'—'}</b><span>core done by, at this pace</span></div></div></div>`;
  $('pgbody').innerHTML=h;
  fxCrystals();
}
function weekMonday(key){const m=/^(\d{4})-W(\d{2})$/.exec(key);if(!m)return today();const y=+m[1],w=+m[2],j4=new Date(y,0,4),mon=shift(j4,-((j4.getDay()+6)%7)+(w-1)*7);return ymd(mon);}

/* ---------- Settings ---------- */
function renderSettings(){
  const st=state.settings;
  for(const k of ['floor','goal','bonus'])$('o-'+k).textContent=String(st[k]);
  $('fseg').innerHTML=FOCUS_OPTS.map(m=>`<button data-act="fmins" data-m="${m}" aria-pressed="${st.focusMins===m}">${m} min</button>`).join('');
  {const nl=$('nlseg');if(nl)nl.innerHTML=[5,7,10].map(m=>`<button data-act="nlock" data-m="${m}" aria-pressed="${(st.noteLock||7)===m}">${m} min</button>`).join('');}
  if(document.activeElement!==$('planin'))$('planin').value=st.plan;
  $('o-rcap').textContent=String(st.reviewCap);
  $('themeseg').innerHTML=THEME_UI.filter(t=>THEMES.includes(t.k)).map(t=>`<button data-act="theme" data-k="${t.k}" aria-pressed="${st.theme===t.k}">${esc(t.n)}</button>`).join('');
  const bb=$('batbtn');bb.setAttribute('aria-pressed',String(!!st.battery));bb.textContent=st.battery?'On':'Off';
  const tg0=st.targets||[],cos=loaded?companyCounts(topics):MAJORS.map(n=>({name:n,n:0}));
  $('tgtchips').innerHTML=cos.map(c=>`<button class="chip" data-act="target" data-k="${esc(c.name)}" aria-pressed="${tg0.includes(c.name)}">${esc(c.name)}${c.n?`<small>${c.n}</small>`:''}</button>`).join('');
  const ivi=$('ivin');if(document.activeElement!==ivi)ivi.value=st.interviewDate||'';
  const ip=ivPlan();$('ivinfo').textContent=ip?(ip.message||`${ip.daysLeft} days left · about ${Math.max(1,Math.ceil(ip.perDay||0))} core problems a day finishes the core path in time.`):st.interviewDate?'':'No date set.';
  const ri0=$('resetin');if(document.activeElement!==ri0&&ri0.value&&ri0.value.trim().toLowerCase()!=='start over')ri0.value='';$('resetbtn').disabled=ri0.value.trim().toLowerCase()!=='start over';
  const fb=$('fxbtn');fb.setAttribute('aria-pressed',String(st.fx));fb.textContent=st.fx?(fx?'On':noWebGL?'On (not supported here)':reduced()?'On (reduced motion)':'On'):'Off';
  const sb=$('sndbtn');sb.setAttribute('aria-pressed',String(soundOn()));sb.textContent=soundOn()?'On':'Off';
  const ri=$('remin');if(document.activeElement!==ri)ri.value=st.remind||parsePlanTime(st.plan)||'';
  const nb=$('notebtn'),perm=('Notification' in window)?Notification.permission:'unsupported';
  nb.setAttribute('aria-pressed',String(st.notify&&perm==='granted'));nb.textContent=st.notify&&perm==='granted'?'On':'Off';nb.disabled=perm==='unsupported'||perm==='denied';
  $('notehelp').textContent=perm==='unsupported'?'This browser doesn’t support notifications. Use the calendar file instead.':perm==='denied'?'Notifications are blocked for this site in your browser settings.':'Only works while a tab with this site is open (there’s no server). The calendar file works even when it’s closed.';
}
/* ---------- chrome + routing ---------- */
function renderChrome(){
  const d=now(),si=streakInfo(state,d),due=loaded?dueNow(ymd(d)).today.length:0;
  $('chipStreak').innerHTML=`${FLAME}<b data-cu="chip">${si.streak}</b><span>day streak</span>`;$('chipStreak').title=si.streak+' day streak';
  const lv=levelOf(L().total);$('lvChip').innerHTML=`<span class="sr">Level </span><span class="lvn" data-cu="lv">${lv.level}</span><span class="sr"> · </span><span class="lvt">${esc(lv.title)}</span><span class="lvbar" data-bk="lv" aria-hidden="true"><i style="width:${pct(lv.into,lv.need)}%"></i></span>`;$('lvChip').setAttribute('aria-label',`Level ${lv.level}, ${lv.title}. ${lv.need-lv.into} XP to the next level.`);$('lvChip').style.setProperty('--xp',pct(lv.into,lv.need)+'%');
  document.querySelectorAll('[data-badge]').forEach(b=>{b.hidden=!due;b.textContent=due?String(due):'';});
  document.querySelectorAll('[data-v]').forEach(a=>{if(a.dataset.v===view)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  if(document.documentElement.dataset.theme!==state.settings.theme){document.documentElement.dataset.theme=state.settings.theme;heroBandKey='';const tc=document.querySelector('meta[name=theme-color]');if(tc)tc.content=state.settings.theme==='light'?'#f6f4fa':state.settings.theme==='focus'?'#111114':'#0e0a14';fxAttach();}
  renderBanner();
  renderDuck();
}
function renderView(){
  renderDay=today();
  if(view==='today')renderToday();else if(view==='path')renderPath();else if(view==='review')renderReview();else if(view==='progress')renderProgress();else if(view==='notes')renderNotes();else renderSettings();
}
function focusKey(){const a=document.activeElement;if(!a||!a.dataset||!a.dataset.act)return null;const k=a.dataset.slug!=null?'slug':a.dataset.id!=null?'id':a.dataset.f!=null?'f':a.dataset.k!=null?'k':'';return {act:a.dataset.act,k,v:k?a.dataset[k]:''};}
function refocus(f){if(!f)return;try{const els=document.querySelectorAll('[data-act="'+f.act+'"]'+(f.k?'[data-'+f.k+'="'+CSS.escape(f.v)+'"]':''));for(const el of els)if(el.offsetParent!==null){if(el!==document.activeElement)el.focus({preventScroll:true});break;}}catch(e){}}
function renderAll(){const f=focusKey(),ae=document.activeElement,keepNote=ae&&ae.matches&&ae.matches('textarea[data-note]')&&!ae.closest('#focus')?{sl:ae.dataset.note,ctx:ae.dataset.ctx,a:ae.selectionStart,b:ae.selectionEnd}:null;flushNotes();renderChrome();renderView();afterRender();refocus(f);
  if(keepNote){const el=nedEl(keepNote.sl,keepNote.ctx),ta=el&&el.querySelector('textarea');if(ta&&!ta.hidden){ta.focus({preventScroll:true});try{ta.setSelectionRange(keepNote.a,keepNote.b);}catch(e){}}}growAll(document.querySelector('main'));}
const viewOf=()=>{let h=location.hash.slice(1);if(ALIAS[h])h=ALIAS[h];return VIEWS.includes(h)?h:'today';};
function route(){
  const prev=view;
  {const h=location.hash.slice(1);if(h==='side'||h==='sidetracks'){pathTrack='side';try{localStorage.setItem('dsa-step-ptrack','side');}catch(x){}}}
  view=viewOf();
  for(const x of VIEWS)$('v-'+x).hidden=x!==view;
  document.title=(view==='today'?'':view[0].toUpperCase()+view.slice(1)+' · ')+'DSA Step by Step';
  renderChrome();renderView();afterRender();fxAttach();
  if(prev!==view)navBounce();
}

/* ---------- changes ---------- */
function toast(msg,undo){$('tmsg').textContent=msg;$('tundo').hidden=!undo;undoSnap=undo||null;const el=$('toast');el.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('show'),6000);}
function commit(fn,msg,canUndo){
  const snap=JSON.stringify(state);
  fn();state.updated=new Date().toISOString();saveLocal();renderAll();schedulePush();
  if(msg)toast(msg,canUndo?snap:null);
}
function winMsg(){const c=dayCounts(state)[today()]||0,st=state.settings;return c===1?'Done. That’s a win day.':c===st.goal?'That’s today’s goal. Nice work.':c===st.bonus?'Bonus day unlocked.':'Done. Every rep counts.';}
function addMins(m){if(m>0)addFocus(state,today(),m,DEVICE);}
const seeIntro=id=>markIntro(state,id);
/* undo = go back to the snapshot, then re-stamp every entry that differs so the undo wins the next merge */
function undoTo(snap){
  const prev=clean(JSON.parse(snap)),cur=state;
  prev.sessions=cur.sessions;prev.resetAt=Math.max(prev.resetAt||0,cur.resetAt||0);
  restamp(cur,prev,Date.now());state=prev;
}
/* an import replaces progress everywhere: every entry gets a fresh stamp (and resetAt drops older remote entries) */
function restampAll(){restamp(empty(),state,Date.now());}
function earlyGo(k){
  if(!session||!RUNGS.some(R=>R.k===k))return;
  const ti=$('triedin'),note=ti?ti.value.trim().replace(/\s+/g,' '):'',er=$('triederr');
  if(note.length<8){if(er)er.textContent='Write a few words about what you tried (8+ characters).';if(ti)ti.focus({preventScroll:true});return;}
  const sl=session.slug;flushNotes();
  commit(()=>{unlockEarly(state,sl,note.slice(0,200),today());},null);
  revealK=k;session.un[k]=true;session.shown[k]=true;session.ask=null;session.stuck=null;session.early=true;saveSession();
  const fe=nedEl(sl,'f');if(fe){const ta=fe.querySelector('textarea');ta.value=noteOf(sl);grow(ta);const c=fe.querySelector('.ncount');if(c)c.textContent=noteOf(sl).length.toLocaleString()+' / '+NOTE_CAP.toLocaleString();if(fe.dataset.mode==='preview')setNedMode(sl,'f','preview');}
  tickFocus();toast('Unlocked. It comes back for review tomorrow, so it still sticks.');
}
/* ---------- help ---------- */
let helpLast=null;
function openHelp(){
  if(!$('help').hidden)return;helpLast=document.activeElement;
  $('helpcmds').innerHTML=COMMANDS.concat([['notes','search your notes: notes <query>']]).map(c=>`<li><kbd>${esc(c[0])}</kbd><span>${esc(c[1])}</span></li>`).join('');
  $('help').hidden=false;setInert(true);const h=$('helpT');if(h)h.focus({preventScroll:true});
}
function closeHelp(){$('help').hidden=true;if($('focus').hidden&&$('sheet').hidden&&$('onb').hidden)setInert(false);if(helpLast&&document.contains(helpLast))try{helpLast.focus({preventScroll:true});}catch(e){}}
/* ---------- start over (typed confirm, backup first, reset wins the next merge) ---------- */
function startOver(){
  const ri=$('resetin'),er=$('reseterr');
  if(!ri||ri.value.trim().toLowerCase()!=='start over'){if(er)er.textContent='Type “start over” to confirm.';return;}
  if(!downloadText('dsa-progress-backup-'+today()+'.json','application/json',exportJSON())){if(er)er.textContent='Couldn’t download a backup in this browser. Use Copy JSON above first, then try again.';return;}
  state=resetState(state,Date.now());
  state.updated=new Date().toISOString();saveLocal();undoSnap=null;
  ri.value='';$('resetbtn').disabled=true;if(er)er.textContent='';
  renderAll();if(sync.token&&!sync.paused)fullSync();
  toast('Fresh start. A backup downloaded first, so you can import it any time.');
}

/* ---------- focus session ---------- */
function startFocus(slug,mode,short){
  if(!ix[slug])return;
  if(session&&session.slug===slug){openFocus();return;}
  if(session)endSession();
  session={slug,mode:mode||'new',start:Date.now(),short:!!short,un:{},shown:{},stuck:null,said:{}};
  saveSession();openFocus();
}
function endSession(){
  if(!session)return 0;
  const m=Math.min(180,Math.round((Date.now()-session.start)/60000));
  session=null;saveSession();
  if(m>0){addMins(m);state.updated=new Date().toISOString();saveLocal();schedulePush();}
  return m;
}
const elapsed=()=>session?Math.max(0,(Date.now()-session.start)/1000):0;
function rungOpen(i){if(!session)return false;const R=RUNGS[i];if(session.un[R.k])return true;return elapsed()>=ladderAt(session.mode,state.settings.focusMins)[i];}
function rungBody(k,t,p){
  if(k==='hint')return (t.spot?`<p><b style="color:var(--orange);font-weight:500">Spot it when</b> ${esc(t.spot)}</p>`:'')+(p.hint?`<p>${esc(p.hint)}</p>`:'<p>No hint written for this one. Re-read the clue, then try a tiny example by hand.</p>');
  if(k==='approach')return p.approach?`<p>${esc(p.approach)}</p>`:`<p>No approach written for this one yet.${p.hint?' The hint above is the key idea.':''} Try the template next.</p>`;
  if(k==='template')return t.template?(t.side&&t.templateNote?`<p class="cd">${esc(t.templateNote)}</p>`:'')+`<div class="codehd"><span>// ${esc(t.title)}</span><button class="btn sm" data-act="copy" data-id="${esc(t.id)}">Copy</button></div><pre><code>${esc(t.template)}</code></pre>`:'<p>No template for this topic.</p>';
  if(p.side)return `<p>Read the editorial, close it, then write it yourself from memory. That still counts as learning, and it comes back for review so it sticks.</p><p class="cd">AtCoder’s official editorial is in Japanese/English, and community write-ups are linked from that page.</p><a class="btn" href="${esc(t.editorial||t.url||lc(p.slug))}" target="_blank" rel="noopener noreferrer">Open the AtCoder editorial${EXT}</a>`;
  if(p.url)return `<p>Read one solution, close it, then write it yourself from memory. That still counts as learning, and it comes back for review so it sticks.</p><p class="cd">On GeeksforGeeks, open the problem and switch to its <b>Editorial</b> tab.${twinTxt(p)}</p><a class="btn" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">Open it on ${esc(platOf(p))}${EXT}</a>`;
  return `<p>Read one solution, close it, then write it yourself from memory. That still counts as learning, and it comes back for review so it sticks.</p><a class="btn" href="${lc(p.slug)}solutions/" target="_blank" rel="noopener">See solutions on LeetCode${EXT}</a>`;
}
function ladderHTML(){
  const {t,p}=ix[session.slug],at=ladderAt(session.mode,state.settings.focusMins);
  let firstLocked=-1;for(let i=0;i<RUNGS.length;i++)if(!rungOpen(i)){firstLocked=i;break;}
  return RUNGS.map((R,i)=>{
    const open=rungOpen(i),shown=open&&session.shown[R.k],stuck=!open&&session.stuck&&session.stuck.k===R.k,ask=!open&&i===firstLocked&&(stuck||session.ask===R.k);
    const status=open?(shown?'':'ready'):'unlocks at '+mmss(at[i]);
    return `<li class="rung ${open?'open':'locked'}" data-rung="${R.k}"><div class="rh"><span class="rn">${i+1}</span><span class="rl">${R.n}<small>${open?R.d:status}</small></span>`+
      (open&&!shown?`<button class="btn sm" data-act="rshow" data-k="${R.k}">Show</button>`:'')+(open&&shown?`<button class="btn sm ghost" data-act="rhide" data-k="${R.k}">Hide</button>`:'')+
      (!open&&i===firstLocked&&!ask?`<button class="btn sm ghost" data-act="early" data-k="${R.k}">Unlock early</button>`:'')+'</div>'+
      (ask?earlyBox(R.k,stuck):'')+
      (shown?`<div class="rbd">${rungBody(R.k,t,p)}</div>`:'')+'</li>';
  }).join('');
}
function earlyBox(k,stuck){
  return `<div class="early"><label for="triedin">What did you try?</label><small>${stuck?`Unlocks by itself in <b data-stk>${mmss((session.stuck.at-Date.now())/1000)}</b>, or note what you tried and unlock it now.`:'One line is enough. Unlocking early brings this problem back for review tomorrow, so it still sticks.'}</small><div class="row2"><input id="triedin" class="field" maxlength="200" autocomplete="off" spellcheck="true" placeholder="e.g. two nested loops, too slow on big inputs"><button class="btn sm" data-act="earlygo" data-k="${k}">Unlock</button></div>${stuck?'':`<div class="acts"><button class="btn sm ghost" data-act="stuck" data-k="${k}">Or give it 3 more minutes</button></div>`}<p class="err" id="triederr" aria-live="polite"></p></div>`;
}
function focusMsg(){
  const e=elapsed(),F=state.settings.focusMins*60,cp=session.mode==='checkpoint',rv=session.mode==='review';
  if(session.short&&e>=600&&e<660+F)return 'That’s your 10 minutes. Stop here guilt-free, or keep going while you’re warm.';
  if(e>=ladderAt(session.mode,state.settings.focusMins)[3])return 'Past the time box. Reading a solution now is the smart move, not a failure.';
  if(cp&&e<.6*F)return 'Checkpoint: you’re on your own for now. Trust what you practised.';
  if(rv&&e<300)return 'From scratch, no peeking at old code. Rebuilding it is what makes it stick.';
  if(e<300)return 'Read it twice. Work one tiny example by hand before writing code.';
  if(e<.4*F)return 'Stuck is normal. Write the brute force first, then make it faster.';
  return 'The approach is unlocked if you want it. Peeking at a hint is still learning.';
}
function timerSVG(){
  const R=86,C=2*Math.PI*R,F=state.settings.focusMins*60,at=ladderAt(session.mode,state.settings.focusMins),max=Math.max(F,at[3]);
  const marks=at.map(a=>{const an=(a/max)*2*Math.PI-Math.PI/2;return `<circle class="mk" cx="${(100+R*Math.cos(an)).toFixed(1)}" cy="${(100+R*Math.sin(an)).toFixed(1)}" r="3.2"/>`;}).join('');
  return `<svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="rg2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd86b"/><stop offset=".5" stop-color="#ffa45c"/><stop offset="1" stop-color="#ff5fc8"/></linearGradient></defs><circle cx="100" cy="100" r="${R}" class="rt"/><circle id="tarc" cx="100" cy="100" r="${R}" class="rv" stroke="url(#rg2)" stroke-dasharray="0 ${C.toFixed(1)}" transform="rotate(-90 100 100)"/>${marks}</svg>`;
}

/* ---- review note lock ---- */
const NLSVG='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
function lockSecs(){return (state.settings.noteLock||7)*60;}
function inReviewOf(sl){return !!(session&&session.mode==='review'&&session.slug===sl);}
function noteHidden(sl){if(!noteDueLocked(state,sl,today()))return false;if(inReviewOf(sl)&&session.noteShown)return false;return true;}
function nlockRowHTML(sl){return `<div class="nlockrow">${NLSVG}<span>Your note is locked until you’ve redone this review. Start the review: it unlocks after ${state.settings.noteLock||7} minutes.</span><button class="btn sm" data-act="focus" data-slug="${sl}" data-mode="review">Start review</button></div>`;}
function nlockFocusHTML(){const left=lockSecs()-elapsed(),ready=left<=0;return `<div class="nlock${ready?' ready':''}" id="noteLock"><div class="nlic">${NLSVG}<span id="nlTxt">${ready?'Your saved note is ready if you want it. Try to finish without it first.':'Your saved note unlocks in <b id="nlClock">'+mmss(left)+'</b>. Rebuild it from memory first: that’s what makes it stick.'}</span></div><div class="acts"><button class="btn sm" data-act="noteshow" id="nlBtn"${ready?'':' disabled aria-disabled="true"'}>Show my note</button></div></div>`;}
let ladderSig='',rungPrev=[],revealK=null;
function renderFocus(){
  homeDuck();
  if(!session||!ix[session.slug]){$('focus').hidden=true;return;}
  const {t,p}=ix[session.slug],F=state.settings.focusMins,kind=session.mode==='review'?'Review':session.mode==='checkpoint'?'Checkpoint':'Focus';
  $('focus').innerHTML=horizon('f')+`<div class="fin"><div class="fbar"><button class="btn ghost sm" data-act="fclose" aria-label="Back to the app, keep the timer running">← Back</button><span class="fk">${kind} · ${esc(shortTitle(t.title))}${p.group?' › '+esc(p.group):''}</span><button class="btn ghost sm" data-act="fstop">Stop</button></div>`+
    `<div class="fhead"><h2 id="fTitle" tabindex="-1">${esc(p.title)}</h2>${probMeta(p)}${p.companies.length?`<p class="asked">${esc(askedLine(p.companies))}</p>`:''}${coChips(p,'f',false)}<a class="btn" href="${esc(lc(p.slug))}" target="_blank" rel="${relOf(p)}">Open on ${esc(platOf(p))}${EXT}</a>${p.url&&!p.side?`<p class="cd twinl">Not free on LeetCode, so this one lives on GeeksforGeeks.${twinTxt(p)}</p>`:''}</div>`+
    `<div class="timer">${timerSVG()}<div class="tc"><b id="fClock">0:00</b><span id="fSub">of ${F}:00 time box</span></div></div><div class="fduck"><div class="duckslot" id="fDuckSlot"></div><p class="fmsg nudge" id="fMsg"></p></div>`+
    `<ol class="ladder" id="ladder" aria-label="Stuck ladder"></ol>`+
    `<div class="fnotes" id="fNotes"><p class="fnl">Your notes for this problem${noteHidden(p.slug)?'':` <a href="#notes" data-act="nfocus" data-slug="${p.slug}">all notes</a>`}</p>${noteHidden(p.slug)?nlockFocusHTML():nedHTML(p.slug,'f')}</div>`+
    `<div class="fend"><div class="acts"><button class="btn pri" data-act="ffinish">${session.mode==='review'?'I’ve redone it':'I solved it'}</button></div></div></div>`;
  ladderSig='';rungPrev=[];$('fDuckSlot').appendChild($('quack'));tickFocus();growAll($('focus'));
}
function tickFocus(){
  if(!session)return;
  if(session.stuck&&Date.now()>=session.stuck.at){session.un[session.stuck.k]=true;session.stuck=null;saveSession();}
  const e=elapsed();
  document.querySelectorAll('[data-clock]').forEach(x=>x.textContent=mmss(e));
  if($('focus').hidden)return;
  const F=state.settings.focusMins*60,at=ladderAt(session.mode,state.settings.focusMins),max=Math.max(F,at[3]),C=2*Math.PI*86;
  const clk=$('fClock');if(clk)clk.textContent=mmss(e);
  const arc=$('tarc');if(arc)arc.setAttribute('stroke-dasharray',(Math.min(e/max,1)*C).toFixed(1)+' '+C.toFixed(1));
  const sub=$('fSub');if(sub)sub.textContent=e>F?`${mmss(e-F)} over the ${F/60}:00 box`:`of ${F/60}:00 time box`;
  const m=$('fMsg'),msg=focusMsg();if(m&&!sayLock&&(m.textContent!==msg||m.firstElementChild)){m.classList.remove('q');plainSay(m,msg);}
  if(clk)clk.classList.toggle('glitch',F-e>0&&F-e<=10);
  const sig=RUNGS.map((R,i)=>(rungOpen(i)?'o':'l')+(session.shown[R.k]?'s':'')).join('')+(session.stuck?session.stuck.k:'')+'|'+(session.ask||'');
  if(sig!==ladderSig){
    const before=ladderSig;ladderSig=sig;const f=focusKey(),ti=$('triedin'),tv=ti?ti.value:'',tf=ti&&document.activeElement===ti;$('ladder').innerHTML=ladderHTML();refocus(f);
    const ti2=$('triedin');if(ti2){if(tv)ti2.value=tv;if(tf)ti2.focus({preventScroll:true});}
    const nowOpen=RUNGS.map((R,i)=>rungOpen(i));
    if(before&&motion())nowOpen.forEach((o,i)=>{if(o&&!rungPrev[i]){const el=document.querySelector('.rung[data-rung="'+RUNGS[i].k+'"]');if(el)el.classList.add('just');}});
    rungPrev=nowOpen;
    if(revealK){const bd=document.querySelector('.rung[data-rung="'+revealK+'"] .rbd');revealK=null;reveal(bd);}
    if(before){RUNGS.forEach((R,i)=>{if(rungOpen(i)&&!session.said[R.k]&&i>0){session.said[R.k]=true;$('live').textContent=R.n+' unlocked.';if(i===1){sayQ('rung');mood('think',3000);}else if(i===3)sayQ('solutions');}});}
    else RUNGS.forEach((R,i)=>{if(rungOpen(i))session.said[R.k]=true;});
  }
  const nl=$('noteLock');if(nl){const left=lockSecs()-e;const c=$('nlClock');if(left>0){if(c)c.textContent=mmss(left);}else if(!nl.classList.contains('ready')){nl.classList.add('ready');const tx=$('nlTxt');if(tx)tx.textContent='Your saved note is ready if you want it. Try to finish without it first.';const bt=$('nlBtn');if(bt){bt.disabled=false;bt.removeAttribute('aria-disabled');}$('live').textContent='Your saved note is unlocked.';}}
  const sk=document.querySelector('[data-stk]');if(sk&&session.stuck){const v=mmss((session.stuck.at-Date.now())/1000);if(sk.textContent!==v){sk.textContent=v;anim(sk,[{transform:'translateY(-40%)',opacity:.25},{transform:'none',opacity:1}],{duration:180,easing:EASE.out});}}
}
function startTick(){if(tickT)return;tickT=setInterval(()=>{if(!session){clearInterval(tickT);tickT=null;return;}tickFocus();},1000);}
function setInert(on){for(const id of ['main','top','bnav'])void 0;document.querySelector('main').inert=on;document.querySelector('.top').inert=on;document.querySelector('.bnav').inert=on;document.querySelector('.foot').inert=on;}
function openFocus(){
  lastFocusEl=document.activeElement;$('focus').hidden=false;document.body.classList.add('lock');setInert(true);
  renderFocus();startTick();const h=$('fTitle');if(h)h.focus({preventScroll:true});
  fxAttach();poke();
  if(session&&elapsed()<5)setTimeout(()=>{if(session)sayQ(session.mode==='checkpoint'?'checkpoint':session.mode==='review'?'review':'focus',null,9000);},400);
}
function closeFocus(){
  homeDuck();$('focus').hidden=true;$('focus').innerHTML='';document.body.classList.remove('lock');setInert(false);sayLock=false;renderAll();fxAttach();
  if(lastFocusEl&&document.contains(lastFocusEl))try{lastFocusEl.focus({preventScroll:true});}catch(e){}
}

/* ---------- sheet ---------- */
let sheetT=null;
const sheetClosing=()=>$('sheet').classList.contains('closing');
function finishSheet(){clearTimeout(sheetT);sheetT=null;const w=$('sheet');w.classList.remove('closing');w.inert=false;w.hidden=true;$('sheetIn').innerHTML='';}
function openSheet(html,kind){
  const w=$('sheet'),was=sheetClosing();
  if(w.hidden||was)lastFocusEl=document.activeElement;
  if(was){clearTimeout(sheetT);sheetT=null;w.classList.remove('closing');w.inert=false;const si=$('sheetIn');si.style.animation='none';void si.offsetWidth;si.style.animation='';}
  sheetKind=kind||'';$('sheetIn').innerHTML=html;w.hidden=false;setInert(true);
  const f=$('sheetIn').querySelector('h3,button');if(f){if(f.tagName==='H3')f.setAttribute('tabindex','-1');f.focus({preventScroll:true});}
}
function closeSheet(){
  const w=$('sheet');sheetKind='';
  if(!w.hidden&&!sheetClosing()&&motion()){w.classList.add('closing');w.inert=true;clearTimeout(sheetT);sheetT=setTimeout(finishSheet,DUR.m);}
  else if(!sheetClosing())finishSheet();
  if($('focus').hidden)setInert(false);
  if(lastFocusEl&&document.contains(lastFocusEl))try{lastFocusEl.focus({preventScroll:true});}catch(e){}
}
function reflectSheet(slug,suggest){
  const {t,p}=ix[slug],gs=gateOf(t),cp=gs.includes(slug),early=!!state.early[slug],cpTxt=cp?(gs.length>1?'Counts for the checkpoint · ':'Counts for the checkpoint · '):'';
  openSheet(`<h3 class="sh" id="sheetT">How did <em>${esc(p.title)}</em> feel?</h3><p class="sd">${early?'You unlocked help early, so this comes back for review tomorrow whichever you pick.':'Be honest. This only decides when it comes back for review.'}</p><div class="feel">`+
    `<button class="fbtn${suggest==='easy'?' sug':''}" data-act="feel" data-v="easy" data-slug="${slug}"><b>Easy</b><span>${cpTxt}${cp?'one check-in review in a week':early?'Quick check-in tomorrow':'No review needed'}</span></button>`+
    `<button class="fbtn${suggest==='effort'?' sug':''}" data-act="feel" data-v="effort" data-slug="${slug}"><b>Took effort</b><span>${cpTxt}${early?'Review tomorrow':'Review in 3 days'}, then it spaces out</span></button>`+
    `<button class="fbtn${suggest==='help'?' sug':''}" data-act="feel" data-v="help" data-slug="${slug}"><b>Needed help</b><span>${cpTxt}Review tomorrow, then it spaces out as it sticks</span></button></div>`+
    `<div class="acts"><button class="btn ghost" data-act="sheetclose">Cancel</button></div>`,'reflect');
}
function tagSheet(slug,ctx){
  const p=ix[slug].p;
  openSheet(`<p class="done1">${ctx==='review'?'Review saved':'Saved'}</p><h3 class="sh" id="sheetT">What tripped you up on <em>${esc(p.title)}</em>?</h3><p class="sd">Optional, one tap. It builds your weak spots on Progress.</p><div class="rtags" role="group" aria-label="What tripped you up">${TAGS.map(x=>`<button class="chip" data-act="tag" data-v="${x.k}" data-slug="${slug}">${esc(x.n)}</button>`).join('')}</div><div class="acts"><button class="btn ghost" data-act="sheetclose">Skip</button></div>`,'tags');
}
/* after any solve/review: unlock the topic when every gate problem is done; true if it just unlocked */
function settleGate(t,td,wasUnl){gateUnlock(t,state,td);return !!state.unlocked[t.id]&&!wasUnl;}
function reviewSheet(slug){
  const p=ix[slug].p,r=state.reviews[slug];if(!r)return;
  const pv=gradePreview(r)||{},nx=g=>{if(g==='again')return 'Back tomorrow. Totally normal, that’s the system working.';const x=pv[g];return x==='mastered'?'Mastered. It leaves the rotation.':+x>0?'Next review in '+x+' day'+(+x===1?'':'s'):'It spaces out from here';};
  openSheet(`<h3 class="sh" id="sheetT">How did the redo of <em>${esc(p.title)}</em> go?</h3><p class="sd">Round ${roundOf(r)}. Be honest: it only decides when you see it next.</p><div class="feel">`+
    GRADES.map(g=>`<button class="fbtn" data-act="rvok" data-v="${g.v}" data-slug="${slug}"><b>${esc(g.n)}</b><span>${esc(nx(g.v))}</span></button>`).join('')+
    `</div><div class="acts"><button class="btn ghost" data-act="sheetclose">Cancel</button></div>`,'review');
}
async function celebrate(id){
  const t=byId[id];if(!t)return;
  celebrating=true;try{if(fx)await fxCelebrate('checkpoint');}finally{setTimeout(()=>{celebrating=false;},0);}confetti(44);mood('dance',2400);setTimeout(()=>sayQ('unlock'),500);
  const un=Object.keys(state.unlocked).filter(k=>byId[k]).length;
  openSheet(`<div class="cel">${sunMini('c','sun')}<span class="kl">Pattern unlocked</span><h3 id="sheetT">${esc(shortTitle(t.title))}</h3><p class="sd">${un} of ${topics.length} patterns unlocked. You proved it on the checkpoint, and that one’s yours now.</p>${confRow(t,'after')}<div id="cdelta" class="delta" aria-live="polite"></div><div class="acts" style="justify-content:center"><button class="btn pri" data-act="sheetclose">Keep going</button></div></div>`,'celebrate');
}
/* ---------- onboarding ---------- */
function renderOnb(){
  const dots=`<div class="odots" aria-hidden="true">${[0,1,2,3].map(i=>`<i class="${i<=onbStep?'on':''}"></i>`).join('')}</div>`;
  let h='';
  if(onbStep===0)h=`${dots}<div class="onbduck"><span class="qart">${duckSVG([],'o')}</span><p class="nudge q">Hi, I’m Quack. Rubber-duck debugging is real: explaining a problem to me out loud helps you solve it.</p></div><h2 id="onbT">DSA, one <b>small step</b> at a time.</h2><p class="lead">This is a coach for people who don’t love DSA. It tells you exactly what to do each day, makes being stuck less painful, and shows you that you’re getting better.</p><ul class="olist"><li><b>1</b><span><strong>No decisions</strong>Today always shows your next problem.</span></li><li><b>2</b><span><strong>No dead ends</strong>Hints unlock while you struggle.</span></li><li><b>3</b><span><strong>No forgetting</strong>Hard problems come back right before you’d lose them.</span></li></ul><div class="ofoot"><button class="btn pri" data-act="onbnext">How a day works</button><button class="btn ghost" data-act="onbskip">Skip</button></div>`;
  else if(onbStep===1)h=`${dots}<h2 id="onbT">How a <b>day</b> works</h2><ul class="olist"><li><b>1</b><span><strong>Open Today</strong>Your next 2 problems are waiting. Don’t choose, just start.</span></li><li><b>2</b><span><strong>Start focus</strong>A timer runs and a ladder unlocks: hint, then approach, then template, then solutions.</span></li><li><b>3</b><span><strong>Tap how it felt</strong>Easy, took effort, or needed help. Hard ones come back for review, sooner if they’re shaky.</span></li><li><b>4</b><span><strong>1 · 2 · 3</strong>One problem keeps your streak. Two is the goal. Three is a bonus day.</span></li></ul><div class="ofoot"><button class="btn pri" data-act="onbnext">Make a plan</button><button class="btn ghost" data-act="onbskip">Skip</button></div>`;
  else if(onbStep===2){const t0=topics[0];h=`${dots}<h2 id="onbT">Make a <b>plan</b></h2><p class="lead">Deciding when and where you’ll practise makes you much more likely to show up.</p><label for="onbplan">When and where will you practise? (optional)</label><input id="onbplan" class="field" maxlength="80" placeholder="9:30 pm, at my desk" value="${esc(state.settings.plan)}">${t0?confRow(t0,'before'):''}<div class="ofoot"><button class="btn pri" data-act="onbnext">One last thing</button><button class="btn ghost" data-act="onbskip">Skip</button></div>`;}
  else{const tg0=state.settings.targets||[],cos=loaded?companyCounts(topics):[];h=`${dots}<h2 id="onbT">Aiming <b>somewhere?</b></h2><p class="lead">Optional. Pick up to 3 companies and Today will flag the problems they ask. Add an interview date for a countdown and a pace that gets you there.</p><div class="chips tchips" role="group" aria-label="Target companies, up to 3" style="margin-top:16px">${cos.map(c=>`<button class="chip" data-act="target" data-k="${esc(c.name)}" aria-pressed="${tg0.includes(c.name)}">${esc(c.name)}</button>`).join('')}</div><label for="onbiv">Interview date (optional)</label><input id="onbiv" class="field" type="date" style="max-width:220px" value="${esc(state.settings.interviewDate||'')}"><div class="ofoot"><button class="btn pri" data-act="onbdone">Start step 0</button><button class="btn ghost" data-act="onbskip">Skip</button></div>`;}
  $('onb').innerHTML=horizon('o')+`<div class="oin">${h}</div>`;
  const f=$('onbT');if(f){f.setAttribute('tabindex','-1');f.focus({preventScroll:true});}
}
function openOnb(){onbStep=0;$('onb').hidden=false;document.body.classList.add('lock');setInert(true);renderOnb();}
function onbSave(){
  const pi=$('onbplan'),iv=$('onbiv');
  if(pi){const v=pi.value.trim().slice(0,80);if(v!==state.settings.plan)setSetting(state,'plan',v);}
  if(iv&&iv.value&&DATE.test(iv.value)&&iv.value!==state.settings.interviewDate)setSetting(state,'interviewDate',iv.value);
}
function closeOnb(){
  commit(()=>{state.seen.onboarded=true;onbSave();},null);
  $('onb').hidden=true;$('onb').innerHTML='';document.body.classList.remove('lock');setInert(false);fxAttach();
  setTimeout(()=>{sayQ('hello',null,9000);mood('wave',1600);},500);
}

/* ---------- import/export ---------- */
function clip(text,b,label){const reset=t=>{b.textContent=t;setTimeout(()=>{b.textContent=label;},1600);};try{navigator.clipboard.writeText(text).then(()=>reset('Copied'),()=>reset('Copy failed'));}catch(e){reset('Copy failed');}}
function exportJSON(){return JSON.stringify(Object.assign({app:'dsa-step-by-step'},state,{updated:state.updated||new Date().toISOString()}),null,2);}
function fmtWhen(iso){try{return new Date(iso).toLocaleString([],{dateStyle:'medium',timeStyle:'short'});}catch(e){return iso;}}
function checkImport(){
  const raw=$('imptext').value.trim(),out=$('impres');pendingImport=null;
  const bad=m=>{out.innerHTML=`<p class="err">${esc(m)}</p>`;};
  if(!raw)return bad('Paste JSON or choose a file first.');
  let o;try{o=JSON.parse(raw);}catch(e){return bad('That isn’t valid JSON.');}
  if(!isObj(o)||!isObj(o.done))return bad('That doesn’t look like a progress file (no “done” list).');
  const s=clean(o),n=Object.keys(s.done).length;
  if(!n&&!Object.keys(s.reviews).length)return bad('No progress found in it.');
  pendingImport=s;
  out.innerHTML=`<div class="confirm"><p>This backup has <b>${n}</b> solved and <b>${Object.keys(s.reviews).filter(k=>!s.reviews[k].mastered).length}</b> in review${s.updated?', saved '+esc(fmtWhen(s.updated)):''}.</p><p>Replace your current progress (<b>${Object.keys(state.done).length}</b> solved)?</p><div class="acts"><button class="btn pri" data-act="doimp">Replace</button><button class="btn ghost" data-act="cancelimp">Cancel</button></div></div>`;
}

/* ---------- events ---------- */
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');
  if(!b||b.dataset.act==='check')return;
  const a=b.dataset.act,s=b.dataset.slug,id=b.dataset.id,td=today();
  if(s!=null&&!ix[s])return;
  if(motion()&&b.matches('.fbtn,.chip')){b.classList.remove('chosen');void b.offsetWidth;b.classList.add('chosen');}
  switch(a){
    case 'focus':startFocus(s,b.dataset.mode||'new');break;
    case 'ten':{const q=buildQueue(topics,state,now()).find(x=>x.slug&&x.kind!=='rest');if(q)startFocus(q.slug,q.kind==='review'?'review':q.kind==='checkpoint'?'checkpoint':'new',true);break;}
    case 'fopen':if(session)openFocus();break;
    case 'fclose':closeFocus();break;
    case 'fstop':{const before=snapXP(),m=endSession();closeFocus();rewards(before,null);toast(m>0?`Stopped. Your ${m} minute${m===1?'':'s'} still count.`:'Stopped.');break;}
    case 'ffinish':{if(!session)break;const sl=session.slug,mode=session.mode,sh=session.shown,un=session.un;pendingSnap=snapXP();endSession();closeFocus();
      if(mode==='review'&&state.reviews[sl])reviewSheet(sl);else reflectSheet(sl,(sh.solutions||sh.approach||un.approach||state.early[sl])?'help':(sh.template||sh.hint)?'effort':'');break;}
    case 'rshow':if(session){revealK=b.dataset.k;session.shown[b.dataset.k]=true;saveSession();tickFocus();refocus({act:'rhide',k:'k',v:b.dataset.k});}break;
    case 'rhide':if(session){delete session.shown[b.dataset.k];saveSession();tickFocus();refocus({act:'rshow',k:'k',v:b.dataset.k});}break;
    case 'stuck':if(session){session.stuck={k:b.dataset.k,at:Date.now()+180000};session.ask=b.dataset.k;saveSession();tickFocus();const ti=$('triedin');if(ti)ti.focus({preventScroll:true});}break;
    case 'early':if(session&&RUNGS.some(R=>R.k===b.dataset.k)){session.ask=b.dataset.k;saveSession();tickFocus();const ti=$('triedin');if(ti)ti.focus({preventScroll:true});}break;
    case 'earlygo':earlyGo(b.dataset.k);break;
    case 'mark':reflectSheet(s,'');break;
    case 'reviewed':reviewSheet(s);break;
    case 'feel':{
      const v=b.dataset.v;if(!FEELS.includes(v))break;
      const t=ix[s].t,gs=gateOf(t),cp=gs.includes(s),wasUnl=!!state.unlocked[t.id];let unl=false;const snap=JSON.stringify(state),before=pendingSnap||snapXP();pendingSnap=null;const h=new Date().getHours(),ev=[];queueIn=true;justTick=s;
      commit(()=>{afterSolve(state,s,v,td,cp);unl=settleGate(t,td,wasUnl);
        if(h>=23||h<4)ev.push(...grantAch(state,['owl'],td));if(h>=5&&h<8)ev.push(...grantAch(state,['bird'],td));},null);
      for(const id of ev)achQueue.push(ACH.find(a=>a.id===id));
      if(unl){closeSheet();celebrate(t.id);}
      else{
        if(v==='effort'||v==='help')tagSheet(s,'solve');else closeSheet();
        const half=cp&&gs.length>1&&!state.unlocked[t.id];
        toast(half?'Checkpoint 1 of 2 done. One more, the twist, and it’s unlocked.':cp&&wasUnl&&gatePassed(t,state)?`Checkpoint complete. ${shortTitle(t.title)} is fully proven.`:v==='help'?'Saved. It comes back tomorrow, which is how it sticks.':v==='effort'?'Nice. That one took effort, and effort is the point.':winMsg(),true);undoSnap=snap;
        const c=dayCounts(state)[td]||0;mood('happy',1200);setTimeout(()=>sayQ(c===state.settings.goal?'goal':v),300);}
      rewards(before,s);
      break;}
    case 'tag':{const v=b.dataset.v;if(!TAGS.some(x=>x.k===v))break;const snap=JSON.stringify(state);commit(()=>{addTag(state,s,v,td);},null);closeSheet();toast(`Noted: ${TAG_TXT[v]}. Your weak spots are on Progress.`,snap);break;}
    case 'rvok':{
      const g=b.dataset.v;if(!GRADES.some(x=>x.v===g))break;
      const ok=g!=='again',t=ix[s].t,wasUnl=!!state.unlocked[t.id];let unl=false,r=null;const snap=JSON.stringify(state),before=pendingSnap||snapXP();pendingSnap=null;queueIn=true;
      commit(()=>{r=afterReview(state,s,g,td);unl=settleGate(t,td,wasUnl);},null);
      if(unl){closeSheet();celebrate(t.id);}
      else{if(!ok)tagSheet(s,'review');else closeSheet();
        toast(ok?(r&&r.mastered?'Mastered. That pattern is yours.':'Locked in. See you in '+((r&&r.ivl)||1)+' day'+(((r&&r.ivl)||1)===1?'':'s')+'.'):'No problem. Tomorrow’s redo will feel easier.',true);undoSnap=snap;mood(ok?'happy':'think',1200);setTimeout(()=>sayQ(ok?'easy':'help'),300);}
      rewards(before,s);
      break;}
    case 'conf':{const w=b.dataset.w,n=+b.dataset.n;if(!byId[id]||!['before','after'].includes(w)||!(n>=1&&n<=5))break;
      const snap=JSON.stringify(state);setConf(state,id,w,n);state.updated=new Date().toISOString();saveLocal();schedulePush();
      b.parentElement.querySelectorAll('.chip').forEach(c=>c.setAttribute('aria-pressed',String(c===b)));
      const cd=$('cdelta');if(cd&&w==='after'){const bf=state.conf[id].before;cd.textContent=bf?`Confidence: ${bf} → ${n}`:`Confidence: ${n} of 5`;}
      void snap;recordAch(false);break;}
    case 'introgo':commit(()=>{seeIntro(id);},null);startFocus(s,'new');break;
    case 'introdone':commit(()=>{seeIntro(id);},null);break;
    case 'recapok':commit(()=>{state.seen.recapWeek=b.dataset.k;},null);break;
    case 'rest':commit(()=>{state.seen.rest=td;},'Good work today. Rest is part of training.');sayQ('rest');mood('wave',1600);break;
    case 'planedit':location.hash='settings';setTimeout(()=>{const p=$('planin');if(p)p.focus();},50);break;
    case 'tg':{const k=b.dataset.k+':'+s,op=!tg.has(k);if(op)tg.add(k);else tg.delete(k);
      if(b.dataset.k==='n'){flushNotes();if(view==='review'){renderReview();}else{const li=document.querySelector('[data-row="'+s+'"]');if(li)li.outerHTML=rowHTML(ix[s].t,ix[s].p);}refocus({act:'tg',k:'slug',v:s});
        if(op){const el=document.querySelector('.ned[data-ned="'+CSS.escape(s)+'"][data-ctx="'+(view==='review'?'r':'p')+'"]');if(el){appear(el,-4);growAll(el);const ta=el.querySelector('textarea');if(ta&&!ta.hidden)ta.focus({preventScroll:true});}}break;}const li=document.querySelector('[data-row="'+s+'"]');if(li){li.outerHTML=rowHTML(ix[s].t,ix[s].p);refocus({act:'tg',k:'slug',v:s});if(op){const n=document.querySelector('[data-row="'+s+'"] .'+(b.dataset.k==='h'?'hint':'appr'));appear(n,-4);}}break;}
    case 'learn':{const op=!learnOpen.has(id);if(op)learnOpen.add(id);else learnOpen.delete(id);replaceTopic(id);refocus({act:'learn',k:'id',v:id});if(op){const c=cardEl(id)||document.getElementById('panel-'+id);if(c)appear(c.querySelector('.lb'),-4);}break;}
    case 'filter':filter=b.dataset.f;renderPath();refocus({act:'filter',k:'f',v:filter});break;
    case 'hotf':hotF=!hotF;renderPath();refocus({act:'hotf',k:'',v:''});break;
    case 'cos':{const k=b.dataset.k;if(!/^c:[qr]:[a-z0-9-]+$/.test(k))break;if(tg.has(k))tg.delete(k);else tg.add(k);if(view==='path'){const li=b.closest('[data-row]');if(li){li.outerHTML=rowHTML(ix[s].t,ix[s].p);}}else renderToday();refocus({act:'cos',k:'k',v:k});break;}
    case 'topic':{if(!byId[id])break;setOpen(id);refocus({act:'topic',k:'id',v:id});const el=openId&&document.querySelector('.th[data-id="'+CSS.escape(id)+'"]');if(el&&el.getBoundingClientRect().top<70)el.scrollIntoView({block:'start'});break;}
    case 'goto':e.preventDefault();if(byId[id]&&openId!==id){openId=id;}scrollTarget=id;if(location.hash==='#path'){renderPath();scrollToTopic();}else location.hash='path';break;
    case 'copy':{const t=byId[id]||sideOf(topics).find(x=>x.id===id);if(t)clip(t.template,b,'Copy');break;}
    case 'ntab':{const k=b.dataset.k==='preview'?'preview':'write';flushNotes();setNedMode(s,b.dataset.ctx,k);break;}
    case 'nfmt':fmtNote(s,b.dataset.ctx,b.dataset.k);break;
    case 'ntpl':tplNote(s,b.dataset.ctx);break;
    case 'nedit':{flushNotes();if(nEditing.has(s))nEditing.delete(s);else{nEditing.add(s);nedMode.set('n:'+s,'write');}renderNotes();refocus({act:'nedit',k:'slug',v:s});if(nEditing.has(s)){const el=nedEl(s,'n');if(el){appear(el,-4);const ta=el.querySelector('textarea');if(ta)ta.focus({preventScroll:true});}}break;}
    case 'ncopy':{flushNotes();const e1=noteEntries().find(x=>x.s===s);if(e1)clip(noteMd(e1,true),b,'Copy as Markdown');break;}
    case 'nopen':{const r=state.reviews[s];startFocus(s,r&&!r.mastered&&r.due&&r.due<=td?'review':'new');break;}
    case 'nmore':{if(nExpanded.has(s))nExpanded.delete(s);else nExpanded.add(s);const c=document.querySelector('.ncard[data-nslug="'+CSS.escape(s)+'"]');if(c){const bd=c.querySelector('.nbody');bd.classList.toggle('clip',!nExpanded.has(s));b.textContent=nExpanded.has(s)?'Show less':'Show more';}break;}
    case 'nsort':nSort=b.dataset.k==='path'?'path':'recent';renderNotes();refocus({act:'nsort',k:'k',v:nSort});break;
    case 'nexport':{flushNotes();const all=noteEntries();if(!all.length)break;toast(downloadText('dsa-notes-'+td+'.md','text/markdown',notesMarkdown(all))?`Downloaded ${all.length} note${all.length===1?'':'s'} as one Markdown file.`:'Download didn’t work here. Use Copy all instead.');break;}
    case 'ncopyall':{flushNotes();const all=noteEntries();if(all.length)clip(notesMarkdown(all),b,'Copy all');break;}
    case 'nfocus':{e.preventDefault();if(s){nQuery='';nFilter='';const t0=ix[s];if(t0&&$('focus').hidden===false)closeFocus();}location.hash='notes';setTimeout(()=>{const c=s&&document.querySelector('.ncard[data-nslug="'+CSS.escape(s)+'"]');if(c){c.scrollIntoView({block:'center'});c.classList.add('chosen');}},120);break;}
    case 'undo':if(undoSnap){const snap=undoSnap;undoSnap=null;undoTo(snap);state.updated=new Date().toISOString();saveLocal();renderAll();schedulePush();}$('toast').classList.remove('show');break;
    case 'sheetclose':closeSheet();if(pendingSnap){const b0=pendingSnap;pendingSnap=null;rewards(b0,null);}break;
    case 'lvclose':$('lvup').hidden=true;break;
    case 'sound':ls.set('dsa-step-sound',soundOn()?'':'1');renderSettings();if(soundOn())blip('solve');break;
    case 'ptrack':pathTrack=b.dataset.m==='side'?'side':'main';try{localStorage.setItem('dsa-step-ptrack',pathTrack);}catch(x){}renderPath();refocus({act:'ptrack',k:'',v:''});break;
    case 'sidego':e.preventDefault();openSide();break;
    case 'relgo':jumpToProblem(s);break;
    case 'pmode':pathMode=b.dataset.m==='list'?'list':'map';ls.set('dsa-step-pathmode',pathMode);renderPath();refocus({act:'pmode',k:'',v:''});break;
    case 'node':{if(!byId[id])break;openId=openId===id?null:id;renderPath();refocus({act:'node',k:'id',v:id});if(openId){const el=document.getElementById('panel-'+id);if(el){appear(el,-6);el.scrollIntoView({block:'nearest',behavior:reduced()?'auto':'smooth'});}}break;}
    case 'rh':{const k=b.dataset.k,cur=state.settings[k];commit(()=>{setSetting(state,k,cur+(+b.dataset.d));},null);break;}
    case 'noteshow':{if(!session||session.mode!=='review'||elapsed()<lockSecs())break;session.noteShown=true;saveSession();const fn=$('fNotes');if(fn){fn.innerHTML=`<p class="fnl">Your notes for this problem <a href="#notes" data-act="nfocus" data-slug="${session.slug}">all notes</a></p>${nedHTML(session.slug,'f')}`;growAll(fn);}break;}
    case 'nlock':{const m=+b.dataset.m;if([5,7,10].includes(m))commit(()=>{setSetting(state,'noteLock',m);},null);break;}
    case 'fmins':{const m=+b.dataset.m;if(FOCUS_OPTS.includes(m))commit(()=>{setSetting(state,'focusMins',m);},null);break;}
    case 'rcap':{const v=Math.max(1,Math.min(15,(state.settings.reviewCap|0)+(+b.dataset.d)));if(v!==state.settings.reviewCap)commit(()=>{setSetting(state,'reviewCap',v);},null);break;}
    case 'spread':{if(!dueNow(td).overdue)break;const snap=JSON.stringify(state);let res=null;commit(()=>{res=spreadOverdue(state,td,state.settings.reviewCap);},null);const n=res?res.moved:0;toast(n?`Spread ${n} review${n===1?'':'s'} out${res.until?' until '+fmtDay(res.until):''}. No pile-up.`:'Nothing to spread.',n?snap:null);break;}
    case 'target':{const k=b.dataset.k,cur=(state.settings.targets||[]).slice(),i=cur.indexOf(k);if(i>=0)cur.splice(i,1);else{if(cur.length>=3){toast('Pick up to 3. Tap one to remove it first.');break;}cur.push(k);}
      commit(()=>{setSetting(state,'targets',cur);},null);document.querySelectorAll('[data-act="target"]').forEach(c=>c.setAttribute('aria-pressed',String((state.settings.targets||[]).includes(c.dataset.k))));break;}
    case 'ivclear':commit(()=>{setSetting(state,'interviewDate','');},'Interview date cleared.');$('ivin').value='';break;
    case 'battery':{const on=!state.settings.battery;commit(()=>{setSetting(state,'battery',on);},on?'Battery saver on.':'Battery saver off.');applyHold();break;}
    case 'help':openHelp();break;
    case 'helpclose':closeHelp();break;
    case 'resetgo':startOver();break;
    case 'signout':if(!$('help').hidden)closeHelp();signOut('ask');break;
    case 'signoutgo':signOut(b.dataset.k);break;
    case 'nenc':{if(!sync.token)break;$('nencerr').textContent='';const enc=(sync.forceMode||sync.nmode)==='enc';sync.encUI=enc?'off':(sync.encUI==='on'?'':'on');renderNotesSync();const f=$('npass');if(f)f.focus({preventScroll:true});break;}
    case 'nencx':sync.encUI='';renderNotesSync();break;
    case 'nencoff':{sync.encUI='';if(sync.nmode==='enc'&&!NENC.pass){sync.nstate='locked';renderNotesSync();$('nencerr').textContent='Enter your passphrase first, so your synced notes can be decrypted before turning encryption off.';break;}sync.forceMode='plain';renderNotesSync();fullSync().then(()=>{if(sync.nmode==='plain')toast('Encryption off. Your notes sync readable again.');});break;}
    case 'sbfix':sbFix();break;
    case 'sbx':{const k=b.dataset.k;try{sessionStorage.setItem('dsa-step-sbx-'+k,'1');}catch(er){}renderBanner();break;}
    case 'onbopen':if(!$('help').hidden)closeHelp();openOnb();break;
    case 'onbnext':if($('onbplan'))commit(onbSave,null);onbStep=Math.min(3,onbStep+1);renderOnb();break;
    case 'onbskip':case 'onbdone':closeOnb();break;
    case 'export':try{const u=URL.createObjectURL(new Blob([exportJSON()],{type:'application/json'})),l=document.createElement('a');l.href=u;l.download='dsa-progress-'+td+'.json';document.body.appendChild(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),3000);toast('Backup downloaded.');}catch(err){toast('Download didn’t work here. Use Copy JSON instead.');}break;
    case 'copyjson':clip(exportJSON(),b,'Copy JSON');break;
    case 'checkimp':checkImport();break;
    case 'cancelimp':pendingImport=null;$('impres').innerHTML='';break;
    case 'doimp':{if(!pendingImport)break;const next=pendingImport;pendingImport=null;commit(()=>{const onb=state.seen.onboarded;state=next;state.seen.onboarded=onb||state.seen.onboarded;state.resetAt=Date.now()-1;restampAll();},'Progress imported. It replaces what was here, on every synced device.');$('impres').innerHTML='<p class="cd">Imported.</p>';$('imptext').value='';$('impfile').value='';break;}
    case 'duck':if(!fx)duckTap();break; /* with 3D on, fx3d fires duck.onTap for this click */
    case 'wear':{const k=b.dataset.k,mine=myCosmetics();if(!mine.includes(k))break;commit(()=>{setSetting(state,'wear',toggleWear(state.settings.wear,mine,k));},null);renderDuck();mood('happy',1000);previewWard();const nb=document.querySelector('.wi[data-k="'+k+'"]');if(nb)popEl(nb.querySelector('svg,.wimg'));break;}
    case 'theme':{const k=b.dataset.k;if(THEMES.includes(k))commit(()=>{setSetting(state,'theme',k);},null);fxWorld();break;}
    case 'fxtoggle':{const on=!state.settings.fx;commit(()=>{setSetting(state,'fx',on);},on?'3D effects on.':'3D effects off. Battery says thanks.');if(on){noWebGL=false;loadFx();}else dropFx();renderSettings();break;}
    case 'remsave':{const v=$('remin').value;if(v&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)){$('remerr').textContent='Pick a time like 21:30.';break;}$('remerr').textContent='';commit(()=>{setSetting(state,'remind',v);},v?'Reminder time saved.':'Reminder cleared.');break;}
    case 'ics':{const v=$('remin').value||state.settings.remind||parsePlanTime(state.settings.plan);if(!v){$('remerr').textContent='Pick a time first.';$('remin').focus();break;}$('remerr').textContent='';if(v!==state.settings.remind)commit(()=>{setSetting(state,'remind',v);},null);const tm=ymd(shift(now(),1)),ok=downloadText('dsa-daily-reminder.ics','text/calendar',icsFor(v,tm,location.href.split('#')[0].split('?')[0],state.settings.plan));toast(ok?'Calendar file downloaded. Open it to add a daily reminder.':'Download didn’t work in this browser.');break;}
    case 'notify':{
      if(!('Notification' in window))break;
      if(state.settings.notify&&Notification.permission==='granted'){commit(()=>{setSetting(state,'notify',false);},'Notifications off.');break;}
      if(!state.settings.remind&&!$('remin').value){$('remerr').textContent='Pick and save a reminder time first.';$('remin').focus();break;}
      const v=$('remin').value;Promise.resolve(Notification.requestPermission()).then(p=>{if(p==='granted')commit(()=>{setSetting(state,'notify',true);if(v&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v))setSetting(state,'remind',v);},'Notifications on. Keep a tab open around your reminder time.');else renderSettings();}).catch(()=>renderSettings());break;}
    case 'term':openTerm();break;
    case 'termclose':closeTerm();break;
    case 'syncnow':fullSync();break;
    case 'disconnect':clearTimeout(sync.timer);sync.token='';sync.gist='';sync.login='';sync.paused=false;ls.set(TOKEN,'');ls.set(GIST,'');ls.set(TOKEXP,'');setStatus('off');toast('Disconnected. Your progress is still saved here.');break;
  }
});
document.addEventListener('change',e=>{
  const c=e.target;
  if(c.id==='cof'){coF=MAJORS.includes(c.value)?c.value:'';renderPath();return;}
  if(c.id==='nf'){nFilter=/^[pt]:/.test(c.value)?c.value:'';renderNotes();return;}
  if(c.id==='impfile'){const f=c.files&&c.files[0];if(!f)return;if(f.size>2e6){$('impres').innerHTML='<p class="err">That file is too big to be a progress backup.</p>';return;}f.text().then(t=>{$('imptext').value=t;checkImport();},()=>{$('impres').innerHTML='<p class="err">Couldn’t read that file.</p>';});return;}
  if(!c.matches||!c.matches('input[data-act="check"]'))return;
  const s=c.dataset.slug;if(!ix[s])return;
  if(c.checked){c.checked=false;reflectSheet(s,'');}
  else{const t=ix[s].t;commit(()=>{unsolve(state,s);if(gateOf(t).includes(s)&&state.unlocked[t.id]){delete state.unlocked[t.id];mark('unlocked',t.id);}},'Unticked.',true);}
});
let nqT=null;
document.addEventListener('input',e=>{
  if(e.target.matches&&e.target.matches('textarea[data-note]')){const ta=e.target,sl=ta.dataset.note;if(!ix[sl])return;grow(ta);const c=ta.closest('.ned').querySelector('.ncount');if(c){c.textContent=ta.value.length.toLocaleString()+' / '+NOTE_CAP.toLocaleString();c.classList.toggle('hi',ta.value.length>NOTE_CAP*.9);}queueNote(sl,ta.value);}
  if(e.target.id==='nq'){nQuery=e.target.value.slice(0,120);clearTimeout(nqT);nqT=setTimeout(renderNotes,120);}
  if(e.target.id==='resetin'){$('resetbtn').disabled=e.target.value.trim().toLowerCase()!=='start over';$('reseterr').textContent='';}
  if(e.target.id==='triedin'){const er=$('triederr');if(er)er.textContent='';}
});
document.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&e.target&&e.target.id==='triedin'){e.preventDefault();const k=session&&session.ask;if(k)earlyGo(k);return;}
  if(e.target&&e.target.matches&&e.target.matches('textarea[data-note]')){
    const ta=e.target;
    if(e.key==='Tab'&&!e.shiftKey&&!e.altKey&&!e.ctrlKey&&!e.metaKey){e.preventDefault();ta.setRangeText('  ',ta.selectionStart,ta.selectionEnd,'end');ta.dispatchEvent(new Event('input',{bubbles:true}));return;}
    if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();flushNotes();setNedMode(ta.dataset.note,ta.dataset.ctx,'preview');const t=ta.closest('.ned').querySelector('.ntab[data-k="preview"]');if(t)t.focus({preventScroll:true});return;}
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();ta.blur();return;}
  }
  if(e.key!=='Escape')return;
  if(!$('help').hidden){closeHelp();e.preventDefault();}
  else if(!$('term').hidden){closeTerm();e.preventDefault();}
  else if(!$('sheet').hidden&&!sheetClosing()){closeSheet();e.preventDefault();}
  else if(!$('focus').hidden){closeFocus();e.preventDefault();}
});
$('planform').addEventListener('submit',e=>{e.preventDefault();const v=$('planin').value.trim().slice(0,80);commit(()=>{setSetting(state,'plan',v);},v?'Plan saved. See you then.':'Plan cleared.');});
document.addEventListener('submit',e=>{
  if(!e.target||e.target.id!=='nencform')return;e.preventDefault();
  const k=e.target.dataset.k,p1=($('npass')||{}).value||'',p2=($('npass2')||{}).value||'',rem=!!($('nrem')||{}).checked,er=$('nencerr');
  if(p1.length<8){er.textContent='Use at least 8 characters. A short sentence you’ll remember works well.';return;}
  if(k==='on'&&p1!==p2){er.textContent='The two passphrases don’t match.';return;}
  er.textContent='';NENC.pass=p1;NENC.key=null;ls.set(NPASS,rem?p1:'');
  if(k==='on'){sync.forceMode='enc';sync.rekey=sync.nmode!=='enc';}
  sync.encUI='';if(sync.nstate==='wrong'||sync.nstate==='locked')sync.nstate='idle';renderNotesSync();
  fullSync().then(()=>{if(sync.nstate==='wrong'){er.textContent='That passphrase doesn’t unlock your synced notes. Nothing was overwritten; your notes on this device are safe.';NENC.pass='';ls.set(NPASS,'');}else if(sync.nstate==='ok')toast(k==='on'?'Notes encrypted. Use the same passphrase on your other devices.':'Notes unlocked and synced.');});
});
$('ivform').addEventListener('submit',e=>{e.preventDefault();const v=$('ivin').value;if(v&&!DATE.test(v)){$('ivinfo').textContent='Pick a date.';return;}commit(()=>{setSetting(state,'interviewDate',v||'');},v?'Interview date saved. Today will keep you on pace.':'Interview date cleared.');});
function scrollToTopic(){if(!scrollTarget)return;const id=CSS.escape(scrollTarget);const el=document.getElementById('panel-'+scrollTarget)||document.querySelector('.th[data-id="'+id+'"]');scrollTarget=null;if(el)el.scrollIntoView({block:'start'});}
addEventListener('hashchange',()=>{
  const go=()=>{route();if(scrollTarget&&view==='path'){scrollToTopic();return;}window.scrollTo(0,0);};
  const next=viewOf(),changing=next!==view,quiet=!$('focus').hidden||!$('onb').hidden||document.hidden;
  if(changing&&!quiet&&motion()&&document.startViewTransition){
    const de=document.documentElement;de.classList.add('vt');
    try{const t=document.startViewTransition(go);t.finished.finally(()=>de.classList.remove('vt'));}catch(e){de.classList.remove('vt');go();}
    return;
  }
  go();
  if(changing&&!quiet)appear($('v-'+view),8,DUR.m);
});
setInterval(()=>{if(today()!==renderDay)renderAll();},30000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')return;if(today()!==renderDay)renderAll();if(session)tickFocus();if(sync.token&&!sync.busy&&Date.now()-sync.lastPull>60000)fullSync();});

/* ---------- GitHub Gist sync (optional, merge-safe) ---------- */
const TOKEXP='dsa-step-tokexp';
const sync={token:ls.get(TOKEN)||'',gist:ls.get(GIST)||'',login:'',status:'off',detail:'',timer:null,busy:null,again:false,lastPull:0,paused:false,notesAt:+(ls.get('dsa-step-nsyncat')||0),nstate:'idle',nmode:ls.get('dsa-step-nmode')==='enc'?'enc':'plain',forceMode:null,nsize:0,nlast:'',ncount:0,encUI:''};
if(!GID.test(sync.gist))sync.gist='';
function statusText(){switch(sync.status){case 'off':return 'Not connected. Progress saves in this browser.';case 'syncing':return 'Syncing…';case 'ok':return 'Synced '+sync.detail;case 'offline':return 'Offline — saved on this device';case 'bad':return sync.detail==='perm'?'Sync paused — this token can’t reach gists. Progress is safe here.':'Sync paused — token expired or revoked. Progress is safe here.';case 'limit':return 'GitHub rate limit hit — saved on this device, try again later';default:return 'Couldn’t sync'+(sync.detail?' ('+sync.detail+')':'')+' — saved on this device';}}
function tokDays(){const t=+(ls.get(TOKEXP)||0);if(!t)return null;return Math.ceil((t-Date.now())/864e5);}
function renderSync(){
  const on=!!sync.token;
  $('tokform').hidden=on&&sync.status!=='bad';$('conninfo').hidden=!on;
  $('login').textContent=sync.login?'Connected as '+sync.login+'.':'Token saved on this device.';
  const gl=$('gistlink');gl.hidden=!sync.gist;if(sync.gist)gl.href='https://gist.github.com/'+sync.gist;
  const dl=tokDays(),xd=dl!=null?fmtDay(ymd(new Date(+ls.get(TOKEXP))),{day:'numeric',month:'short',year:'numeric'}):'';$('tokexp').textContent=on&&dl!=null?(dl>1?`Token expires on ${xd} (in ${dl} days).`:dl===1?`Token expires tomorrow (${xd}).`:dl===0?'Token expires today.':`Token expired on ${xd}.`)+(dl<=14?' Make a new one before then so sync doesn’t pause.':''):'';
  $('sstatus').textContent=statusText();$('sdot').dataset.s=sync.status;$('syncdot').dataset.s=sync.status;$('syncdot').title='Sync: '+statusText();
  $('foot').textContent=on?'Progress is saved in this browser. GitHub: '+statusText():'Progress is saved in this browser. Connect GitHub in Settings to use it on your other devices.';
  renderBanner();renderNotesSync();
}
function renderNotesSync(){
  const st=$('nstatus');if(!st)return;const on=!!sync.token,n=Object.keys(state.notes).length,enc=(sync.forceMode||sync.nmode)==='enc';
  let txt,dot='off';
  if(!on)txt=`Notes: ${n} saved in this browser. Connect GitHub above to sync them.`;
  else if(sync.nstate==='locked'){txt='Notes are encrypted on GitHub. Enter your passphrase below to sync them here.';dot='locked';}
  else if(sync.nstate==='wrong'){txt='Wrong passphrase: notes not synced. Nothing was overwritten, and your notes on this device are safe.';dot='wrong';}
  else if(sync.status==='syncing'){txt='Notes: syncing…';dot='syncing';}
  else if(sync.nstate==='ok'){txt=`Notes: ${sync.ncount||n} synced${sync.nlast?' · last '+sync.nlast:''}${sync.nmode==='enc'?' · encrypted':''}`;dot='ok';}
  else txt=`Notes: ${n} saved in this browser. They sync with your progress.`;
  st.textContent=txt;$('ndot').dataset.s=dot;
  const b=$('nencbtn');b.setAttribute('aria-pressed',String(enc));b.textContent=enc?'On':'Off';b.disabled=!on;
  $('nsizewarn').textContent=sync.nsize>5e6?`Your notes file is ${(sync.nsize/1e6).toFixed(1)} MB. Gists handle it, but syncing slows down past about 5 MB. Consider exporting older notes from My notes and trimming them.`:'';
  const box=$('nencbox'),need=sync.encUI||((sync.nstate==='locked'||sync.nstate==='wrong')&&on?'unlock':'');
  if(box.dataset.k===need)return;box.dataset.k=need;
  const rem=`<label class="ck"><input type="checkbox" id="nrem"${ls.get(NPASS)?' checked':''}> Remember on this device (stored in this browser only)</label>`;
  if(need==='on')box.innerHTML=`<form class="nencf" id="nencform" data-k="on" autocomplete="off"><label for="npass">Passphrase (8+ characters; a short sentence is best)</label><input id="npass" class="field" type="password" autocomplete="new-password" spellcheck="false"><label for="npass2">Type it again</label><input id="npass2" class="field" type="password" autocomplete="new-password" spellcheck="false">${rem}<p class="cd">If you forget it, the synced copy can’t be recovered by anyone. Your notes on this device stay readable either way.</p><div class="acts"><button class="btn pri" type="submit">Encrypt my notes</button><button class="btn ghost" type="button" data-act="nencx">Cancel</button></div></form>`;
  else if(need==='unlock')box.innerHTML=`<form class="nencf" id="nencform" data-k="unlock" autocomplete="off"><label for="npass">Passphrase for your synced notes</label><input id="npass" class="field" type="password" autocomplete="current-password" spellcheck="false">${rem}<div class="acts"><button class="btn pri" type="submit">Unlock notes</button></div></form>`;
  else if(need==='off')box.innerHTML=`<div class="confirm"><p>Turn off encryption? Your synced notes will be stored readable in the secret gist again (and as dsa-notes.md).</p><div class="acts"><button class="btn pri" data-act="nencoff">Turn it off</button><button class="btn ghost" data-act="nencx">Cancel</button></div></div>`;
  else box.innerHTML='';
}
/* sign out on this device: sync first, then wipe every dsa-step-* key and start fresh */
function signoutBox(html){const b=$('signoutbox');if(b)b.innerHTML=html?`<div class="confirm">${html}</div>`:'';}
async function syncAndWait(){if(sync.busy){try{await sync.busy;}catch(e){}}await fullSync();return sync.status==='ok';}
function wipeDevice(){
  signingOut=true;clearTimeout(sync.timer);for(const [,o] of noteTimers)clearTimeout(o.t);noteTimers.clear();
  try{for(const k of Object.keys(localStorage))if(k.startsWith('dsa-step-'))localStorage.removeItem(k);}catch(e){}
  try{for(const k of Object.keys(sessionStorage))if(k.startsWith('dsa-step-'))sessionStorage.removeItem(k);}catch(e){}
  NENC.pass='';NENC.key=null;NENC.kPass='';sync.token='';sync.gist='';
  try{history.replaceState(null,'',location.pathname+location.search+'#today');}catch(e){}
  location.reload();
}
async function signOut(step){
  if(step==='ask'){
    if(view!=='settings'){location.hash='settings';setTimeout(()=>signOut('ask'),80);return;}
    const c=$('signoutbox');if(c)c.scrollIntoView({block:'center'});
    if(sync.token&&!sync.paused)signoutBox(`<p><b>Sign out on this device?</b> We’ll sync your latest changes to your gist first, then remove your progress, notes, token and passphrase from this browser.</p><div class="acts"><button class="btn pri" data-act="signoutgo" data-k="sync">Sync and sign out</button><button class="btn ghost" data-act="signoutgo" data-k="cancel">Cancel</button></div>`);
    else signoutBox(`<p><b>Sign out on this device?</b> ${sync.token?'Sync is paused right now, so':'You’re not connected to GitHub, so'} this browser holds the only copy of your progress and notes. Download a backup first.</p><div class="acts"><button class="btn pri" data-act="signoutgo" data-k="backup">Download backup and sign out</button><button class="btn ghost" data-act="signoutgo" data-k="force">Sign out without a backup</button><button class="btn ghost" data-act="signoutgo" data-k="cancel">Cancel</button></div>`);
    return;
  }
  if(step==='cancel'){signoutBox('');return;}
  if(step==='sync'){signoutBox('<p>Syncing your latest changes…</p>');flushNotes();const ok=await syncAndWait();
    if(!ok){signoutBox(`<p><b>Sync didn’t finish</b> (${esc(statusText())}). Download a backup before signing out?</p><div class="acts"><button class="btn pri" data-act="signoutgo" data-k="backup">Download backup and sign out</button><button class="btn ghost" data-act="signoutgo" data-k="force">Sign out anyway</button><button class="btn ghost" data-act="signoutgo" data-k="cancel">Cancel</button></div>`);return;}
    wipeDevice();return;}
  if(step==='backup'){flushNotes();if(!downloadText('dsa-progress-backup-'+today()+'.json','application/json',exportJSON())){signoutBox('<p class="err">The download didn’t work in this browser. Use Copy JSON above, then sign out.</p>');return;}setTimeout(wipeDevice,400);return;}
  if(step==='force')wipeDevice();
}
/* token problems get a banner on every tab (dismissible for this browser session) */
const sbOff=k=>{try{return sessionStorage.getItem('dsa-step-sbx-'+k)==='1';}catch(e){return false;}};
function renderBanner(){
  const el=$('sbanner');if(!el)return;let h='';
  if(sync.token&&sync.status==='bad'&&!sbOff('bad'))h=`<div class="sban bad" role="alert"><p><b>GitHub sync paused:</b> ${sync.detail==='perm'?'this token can’t read or write gists.':'your token expired or was revoked.'} Your progress is safe on this device.</p><div class="acts"><button class="btn sm pri" data-act="sbfix">Fix in 1 minute</button><button class="x" data-act="sbx" data-k="bad" aria-label="Dismiss for now">×</button></div></div>`;
  else{const dl=tokDays();if(sync.token&&dl!=null&&dl<=7&&!sbOff('exp'))h=`<div class="sban" role="status"><p><b>Heads up:</b> your GitHub token ${dl>1?`expires in ${dl} days`:dl===1?'expires tomorrow':dl===0?'expires today':'has expired'}. Make a new one so sync doesn’t pause.</p><div class="acts"><button class="btn sm" data-act="sbfix">Renew token</button><button class="x" data-act="sbx" data-k="exp" aria-label="Dismiss for now">×</button></div></div>`;}
  el.innerHTML=h;el.hidden=!h;
}
function sbFix(){
  const go=()=>{const how=$('tokhow');if(how)how.open=true;$('tokform').hidden=false;const c=$('s-sync');if(c)c.scrollIntoView({block:'start'});const t=$('tok');if(t)t.focus({preventScroll:true});};
  if(view!=='settings'){location.hash='settings';setTimeout(go,60);}else go();
}
function setStatus(st,detail){sync.status=st;sync.detail=detail||'';renderSync();}
function fail(e){
  if(!e||!e.status)return setStatus(e&&e.name==='TypeError'?'offline':'err');
  if(e.raw)return setStatus('err','notes file '+e.status);
  if((e.status===403||e.status===429)&&e.limit)return setStatus('limit');
  if(e.status===401||e.status===403||e.status===404){sync.paused=true;clearTimeout(sync.timer);sync.timer=null;return setStatus('bad',e.status===401?'expired':'perm');}
  setStatus('err','GitHub '+e.status);
}
function parseExp(v){const m=/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)\s*(UTC|Z|[+-]\d{2}:?\d{2})?$/.exec(String(v||'').trim());if(!m)return 0;let z=m[3]||'Z';if(z==='UTC')z='Z';else if(/^[+-]\d{4}$/.test(z))z=z.slice(0,3)+':'+z.slice(3);const t=Date.parse(m[1]+'T'+m[2]+z);return isNaN(t)?0:t;}
async function gh(path,opt){
  opt=opt||{};const headers={Authorization:'Bearer '+sync.token,Accept:'application/vnd.github+json'};if(opt.body)headers['Content-Type']='application/json';
  const r=await fetch(API+path,{method:opt.method||'GET',headers,body:opt.body,cache:'no-store'});
  const ex=parseExp(r.headers.get('github-authentication-token-expiration'));if(ex&&String(ex)!==ls.get(TOKEXP))ls.set(TOKEXP,String(ex));
  if(!r.ok){const er=new Error('HTTP '+r.status);er.status=r.status;er.limit=r.headers.get('x-ratelimit-remaining')==='0';throw er;}
  return r.json();
}
/* the progress file never carries notes (they live in their own file) */
function progressJSON(){const o=Object.assign({app:'dsa-step-by-step'},state,{updated:state.updated||new Date().toISOString()}),m={};o.notes={};for(const k of Object.keys(state.mod||{}))if(!k.startsWith('notes/'))m[k]=state.mod[k];o.mod=m;return JSON.stringify(o,null,1);}
/* ---------- notes sync: dsa-notes.json (+ readable dsa-notes.md), merged per note, optional AES-GCM ---------- */
const NFILE='dsa-notes.json',NMD='dsa-notes.md',NPASS='dsa-step-npass',NCHK='dsa-step-notes-v1';
const NENC={pass:ls.get(NPASS)||'',key:null,kSalt:'',kIter:0,kPass:''};
const b64e=u8=>{let x='';for(let i=0;i<u8.length;i+=0x8000)x+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(x);};
const b64d=t=>{const bin=atob(t),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u;};
async function nKey(pass,salt,iter){
  if(NENC.key&&NENC.kSalt===salt&&NENC.kIter===iter&&NENC.kPass===pass)return NENC.key;
  const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:b64d(salt),iterations:iter},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  Object.assign(NENC,{key,kSalt:salt,kIter:iter,kPass:pass});return key;
}
async function nEnc(key,text){const iv=crypto.getRandomValues(new Uint8Array(12)),ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(text)));return {iv:b64e(iv),ct:b64e(ct)};}
async function nDec(key,o){return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64d(o.iv)},key,b64d(o.ct)));}
async function readGistFile(f){
  if(!f)return null;
  if(f.truncated){if(typeof f.raw_url!=='string'||!/^https:\/\/gist\.githubusercontent\.com\//.test(f.raw_url)){const er=new Error('truncated');er.status=0;er.raw=true;throw er;}
    const r=await fetch(f.raw_url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok){const er=new Error('HTTP '+r.status);er.status=r.status;er.raw=true;throw er;}return r.text();}
  return typeof f.content==='string'?f.content:null;
}
const canonTxt=t=>{try{return canon(JSON.parse(t));}catch(e){return String(t);}};
async function decodeNotes(txt){
  let o;try{o=JSON.parse(txt);}catch(e){return {ok:false,why:'bad'};}
  if(!isObj(o)||!isObj(o.notes))return {ok:false,why:'bad'};
  const resetAt=Number.isFinite(+o.resetAt)?Math.max(0,+o.resetAt):0,out={};
  if(isObj(o.enc)){
    const e=o.enc,iter=Math.floor(+e.iterations),salt=String(e.salt||'');
    if(!(iter>=100000&&iter<=5e6)||!/^[A-Za-z0-9+/=]{16,200}$/.test(salt)||!isObj(e.chk))return {ok:false,why:'bad'};
    if(!NENC.pass)return {ok:false,why:'locked'};
    let key;try{key=await nKey(NENC.pass,salt,iter);if(await nDec(key,e.chk)!==NCHK)throw 0;}catch(er){return {ok:false,why:'wrong'};}
    for(const sl of Object.keys(o.notes)){const v=o.notes[sl];if(!SLUG.test(sl)||!isObj(v))continue;const mod=Math.floor(+v.mod)||0;if(!mod)continue;
      if(v.ct&&v.iv){try{out[sl]={text:(await nDec(key,v)).slice(0,NOTE_CAP),mod,iv:v.iv,ct:v.ct};}catch(er){return {ok:false,why:'wrong'};}}else out[sl]={text:'',mod};}
    return {ok:true,mode:'enc',notes:out,resetAt,enc:{salt,iter,chk:e.chk}};
  }
  for(const sl of Object.keys(o.notes)){const v=o.notes[sl];if(!SLUG.test(sl)||!isObj(v))continue;const mod=Math.floor(+v.mod)||0;if(!mod)continue;out[sl]={text:typeof v.text==='string'?v.text.slice(0,NOTE_CAP):'',mod};}
  return {ok:true,mode:'plain',notes:out,resetAt};
}
function notesPseudo(dec){const p=empty();p.resetAt=dec.resetAt||0;for(const sl of Object.keys(dec.notes)){const v=dec.notes[sl];p.mod['notes/'+sl]=v.mod;if(v.text)p.notes[sl]=v.text;}return p;}
function localNoteRecs(){
  for(const sl of Object.keys(state.notes))if(!modOf(state,'notes',sl))stamp(state,'notes',sl);
  const out={};for(const k of Object.keys(state.mod||{})){if(!k.startsWith('notes/'))continue;const sl=k.slice(6);if(SLUG.test(sl))out[sl]={text:state.notes[sl]||'',mod:state.mod[k]};}
  return out;
}
const wantMode=dec=>sync.forceMode||(dec&&dec.ok?dec.mode:(ls.get('dsa-step-nmode')==='enc'&&NENC.pass?'enc':'plain'));
async function buildNotesFile(mode,dec){
  const recs=localNoteRecs(),keys=Object.keys(recs).sort(),resetAt=state.resetAt||0,notes={};
  if(mode!=='enc'){for(const sl of keys)notes[sl]={text:recs[sl].text,mod:recs[sl].mod};return JSON.stringify({v:1,app:'dsa-step-by-step',notes,resetAt});}
  const same=dec&&dec.ok&&dec.mode==='enc'&&dec.enc&&!sync.rekey;
  const salt=same?dec.enc.salt:b64e(crypto.getRandomValues(new Uint8Array(16))),iter=same?dec.enc.iter:250000,key=await nKey(NENC.pass,salt,iter),chk=same?dec.enc.chk:await nEnc(key,NCHK);
  for(const sl of keys){const r=recs[sl];if(!r.text){notes[sl]={mod:r.mod};continue;}const old=same&&dec.notes[sl];notes[sl]=old&&old.iv&&old.text===r.text&&old.mod===r.mod?{iv:old.iv,ct:old.ct,mod:r.mod}:Object.assign(await nEnc(key,r.text),{mod:r.mod});}
  return JSON.stringify({v:1,app:'dsa-step-by-step',enc:{alg:'AES-GCM',kdf:'PBKDF2-SHA256',iterations:iter,salt,chk},notes,resetAt});
}
function notesSynced(mode){sync.nstate='ok';sync.notesAt=Date.now();ls.set('dsa-step-nsyncat',String(sync.notesAt));sync.nmode=mode;ls.set('dsa-step-nmode',mode==='enc'?'enc':'');if(sync.forceMode===mode)sync.forceMode=null;sync.rekey=false;sync.ncount=Object.keys(state.notes).length;sync.nlast=hhmm();}
function adopt(merged){if(sameProgress(merged,state))return false;const onb=state.seen.onboarded;state=merged;if(onb)state.seen.onboarded=true;state.updated=new Date().toISOString();saveLocal();return true;}
/* one pull → merge (progress, then notes) → one PATCH with only the files that changed */
async function syncFiles(g){
  flushNotes();let changed=false;
  const pf=g.files&&g.files[FILE];let remote=null;
  if(pf){const t=await readGistFile(pf);if(t!=null){try{remote=clean(JSON.parse(t));}catch(er){remote=null;}}}
  if(remote)changed=adopt(mergeStates(state,remote))||changed;
  const nf=g.files&&g.files[NFILE];let ntxt=null,dec=null,writeNotes=true;
  if(nf){ntxt=await readGistFile(nf);dec=ntxt!=null?await decodeNotes(ntxt):{ok:false,why:'bad'};}
  if(dec&&!dec.ok){if(dec.why==='locked'||dec.why==='wrong'){sync.nstate=dec.why;writeNotes=false;}else{dec=null;ntxt=null;}}
  if(dec&&dec.ok)changed=adopt(mergeStates(state,notesPseudo(dec)))||changed;
  const mode=wantMode(dec);
  if(writeNotes&&mode==='enc'&&!NENC.pass){sync.nstate='locked';writeNotes=false;}
  if(writeNotes&&dec&&dec.ok&&dec.mode==='enc'&&mode==='plain'&&!NENC.pass){sync.nstate='locked';writeNotes=false;}
  if(changed){renderAll();recordAch(true);}
  const files={},pj=progressJSON();
  if(!remote||!sameProgress(clean(JSON.parse(pj)),remote))files[FILE]={content:pj};
  if(writeNotes){
    const nj=await buildNotesFile(mode,dec);sync.nsize=nj.length;
    if(ntxt==null||canonTxt(ntxt)!==canonTxt(nj))files[NFILE]={content:nj};
    const mf=g.files&&g.files[NMD];
    if(mode==='plain'){if(!loaded)sync.mdStale=true;else{const md=notesMarkdown(noteEntries());if(!mf||mf.truncated||mf.content!==md)files[NMD]={content:md};sync.mdStale=false;}} /* the mirror needs titles: never write it before the sheet has loaded */
    else if(mf)files[NMD]=null;
  }
  if(Object.keys(files).length)await gh('/gists/'+sync.gist,{method:'PATCH',body:JSON.stringify({files})});
  if(writeNotes)notesSynced(mode);
}
/* pull → merge per entry (newest stamp wins) → save → push only if the gist is missing something */
async function fullSync(){
  if(!sync.token||sync.paused)return;
  if(sync.busy){sync.again=true;return;}
  clearTimeout(sync.timer);sync.timer=null;setStatus('syncing');
  sync.busy=(async()=>{
    if(!sync.login){const u=await gh('/user');sync.login=String(u&&u.login||'');}
    let g=null;
    if(sync.gist){try{g=await gh('/gists/'+sync.gist);}catch(er){if(er.status!==404)throw er;sync.gist='';ls.set(GIST,'');}}
    for(let page=1;!g&&page<=5;page++){
      const list=await gh('/gists?per_page=100&page='+page);if(!Array.isArray(list)||!list.length)break;
      const hit=list.find(x=>x&&x.files&&Object.prototype.hasOwnProperty.call(x.files,FILE)&&GID.test(String(x.id)));
      if(hit){sync.gist=String(hit.id);ls.set(GIST,sync.gist);g=await gh('/gists/'+sync.gist);}else if(list.length<100)break;
    }
    if(!g){flushNotes();const files={[FILE]:{content:progressJSON()}};const nm=wantMode(null);if(nm==='enc'&&!NENC.pass)sync.nstate='locked';else{const nj=await buildNotesFile(nm,null);files[NFILE]={content:nj};if(nm==='plain'&&loaded)files[NMD]={content:notesMarkdown(noteEntries())};else if(nm==='plain')sync.mdStale=true;}
      const made=await gh('/gists',{method:'POST',body:JSON.stringify({description:'DSA Step by Step — progress',public:false,files})});if(made&&GID.test(String(made.id))){sync.gist=String(made.id);ls.set(GIST,sync.gist);}if(files[NFILE])notesSynced(nm);return;}
    sync.lastPull=Date.now();
    await syncFiles(g);
  })();
  try{await sync.busy;if(sync.token)setStatus('ok',hhmm());else setStatus('off');}catch(er){if(sync.token)fail(er);}finally{sync.busy=null;renderNotesSync();refreshNedStatus();}
  if(sync.again){sync.again=false;await fullSync();}
}
function schedulePush(){if(!sync.token||sync.paused)return;clearTimeout(sync.timer);sync.timer=setTimeout(()=>{sync.timer=null;fullSync();},2000);}
$('tokform').addEventListener('submit',e=>{e.preventDefault();const v=$('tok').value.trim();if(!/^[A-Za-z0-9_]{20,255}$/.test(v)){$('tokerr').textContent='That doesn’t look like a GitHub token. Copy it again from GitHub.';return;}$('tokerr').textContent='';$('tok').value='';const fresh=v!==sync.token;sync.token=v;sync.login='';sync.paused=false;if(fresh)ls.set(TOKEXP,'');try{sessionStorage.removeItem('dsa-step-sbx-bad');sessionStorage.removeItem('dsa-step-sbx-exp');}catch(er){}ls.set(TOKEN,v);fullSync();});
addEventListener('online',()=>{if(sync.token)fullSync();});

/* ---------- 3D layer (fx3d.js, lazy) ---------- */
let fx=null,noWebGL=false,fxLoading=false;
const qs=new URLSearchParams(location.search);
const reduced=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(e){return false;}};
function lowPower(){const c=navigator.connection;return !!(c&&c.saveData)||(!!navigator.deviceMemory&&navigator.deviceMemory<=2)||(!!navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=2);}
async function loadFx(){
  if(fx||fxLoading||!state.settings.fx||qs.has('no3d')||reduced())return;
  fxLoading=true;
  try{
    const mod=await import(qs.has('fxstub')?'./fxstub.js':'./fx3d.js');
    const f=await mod.createFx({reducedMotion:reduced(),lowPower:lowPower(),onFallback:()=>dropFx()});
    if(!f){noWebGL=true;renderSettings();return;}
    if(!state.settings.fx){try{f.dispose();}catch(e){}return;}
    fx=f;fxIsPaused=false;document.documentElement.classList.add('fx3d');
    /* fx blits each view into a canvas inside its anchor; it listens for duck taps itself */
    try{fx.duck.wear(wearNow());fx.duck.mood('idle');fx.duck.onTap(()=>duckTap());}catch(e){}
    wardKey=null;thumbsAsked=false;
    fxAttach();fxWorld();if(view==='progress')renderProgress();
    loadThumbs();applyHold();
  }catch(e){fx=null;}finally{fxLoading=false;}
}
function dropFx(){const had=!!fx;if(fx){try{fx.dispose();}catch(e){}}fx=null;fxIsPaused=false;document.documentElement.classList.remove('fx3d');if(had&&view==='progress')renderProgress();}
function fxAttach(){
  if(!fx)return;
  const inFocus=!$('focus').hidden,modal=!$('onb').hidden;
  try{
    const worldOK=state.settings.theme!=='focus'&&state.settings.theme!=='light';
    if(view==='today'&&!inFocus&&!modal&&worldOK)fx.attach('world',$('worldAnchor'));else fx.detach('world');
    if((view==='today'||inFocus)&&!modal)fx.attach('duck',$('quack'));else fx.detach('duck');
    const ca=$('crysAnchor');if(view==='progress'&&!inFocus&&!modal&&ca)fx.attach('crystals',ca);else fx.detach('crystals');
  }catch(e){}
  if(fxW()){try{const wa=$('wardAnchor');if(view==='progress'&&!inFocus&&!modal&&wa){fx.attach('wardrobe',wa);previewWard();}else fx.detach('wardrobe');}catch(e){}}
}
let wardKey=null;
function previewWard(force){if(!fxW())return;const w=wearNow(),k=w.join(',');if(force||k!==wardKey){wardKey=k;try{fx.wardrobe.preview(w);}catch(e){}}}
/* 3D thumbnails for the wardrobe grid: rendered once by fx3d, then swapped in with a fade */
let thumbsAsked=false;
function loadThumbs(){
  if(thumbsAsked||!fx||typeof fx.thumbnails!=='function')return;thumbsAsked=true;
  Promise.resolve().then(()=>fx.thumbnails(COSMETIC_IDS.slice(),112)).then(m=>{
    const ok={};if(m&&typeof m==='object')for(const k of COSMETIC_IDS)if(thumbOK(m[k]))ok[k]=m[k];
    if(!Object.keys(ok).length){thumbsAsked=false;return;}
    thumbs=ok;if(view==='progress')swapThumbs();
  }).catch(()=>{thumbsAsked=false;});
}
function swapThumbs(){
  if(!fx||!thumbs)return;const mine=myCosmetics();
  document.querySelectorAll('#pgbody .wi[data-k]').forEach(b=>{
    const c=COSMETICS.find(x=>x.id===b.dataset.k),u=thumbs[b.dataset.k];if(!c||!u||(c.secret&&!mine.includes(c.id)))return;
    const old=b.querySelector('svg');if(!old)return;
    const im=new Image(56,56);im.className='wimg';im.alt='';im.decoding='async';im.src=u;old.replaceWith(im);
    anim(im,[{opacity:0,transform:'scale(.88)'},{opacity:1,transform:'none'}],{duration:DUR.l,easing:EASE.out});
  });
}
function fxWorld(){
  if(!fx||!loaded)return;
  const t=today(),c=dayCounts(state)[t]||0,st=state.settings,si=streakInfo(state,now());
  const energy=c<=0?0:c<st.goal?.4+.6*(c/st.goal)*.8:Math.min(1.5,1+(c-st.goal)/Math.max(1,st.bonus-st.goal)*.5);
  try{fx.world.set({energy:+energy.toFixed(2),combo:c,goldSun:goldSun(si),theme:st.theme==='midnight'?'midnight':'sunset'});}catch(e){}
}
function fxCrystals(){
  if(!fx||!loaded)return;
  try{fx.crystals.set(topics.map(t=>{const tc=topicCore(t),on=!!state.unlocked[t.id];return {id:t.id,phase:phaseIndex(t.phase),state:on?'unlocked':tc.done>0?'partial':'locked',progress:tc.total?tc.done/tc.total:0};}));}catch(e){}
  fxAttach();
}
async function fxCelebrate(kind){if(!fx)return;if(fxIsPaused){fxIsPaused=false;try{fx.resume();}catch(e){}}bump();try{await fx.celebrate(kind);}catch(e){}applyHold();}
/* battery saver: pause the 3D when the window loses focus or nothing has happened for a minute */
const fxHold={blur:false,idle:false};let fxIsPaused=false,idleT2=null,lastBump=0;
function applyHold(){if(!fx)return;const want=!!state.settings.battery&&(fxHold.blur||fxHold.idle);if(want&&!fxIsPaused){fxIsPaused=true;try{fx.pause();}catch(e){}}else if(!want&&fxIsPaused){fxIsPaused=false;try{fx.resume();}catch(e){}}}
function bump(){const t=Date.now();if(fxHold.idle){fxHold.idle=false;applyHold();}if(t-lastBump<800&&idleT2)return;lastBump=t;clearTimeout(idleT2);idleT2=setTimeout(()=>{fxHold.idle=true;applyHold();},60000);}
addEventListener('blur',()=>{fxHold.blur=true;applyHold();});
addEventListener('focus',()=>{fxHold.blur=false;bump();applyHold();});
for(const ev of ['pointerdown','pointermove','keydown','wheel','touchstart','scroll'])addEventListener(ev,bump,{passive:true,capture:true});
bump();
/* pointer forwarding: the canvas never takes events, the anchors do */
let dragX=null;
document.addEventListener('pointermove',e=>{
  if(!fx)return;
  const wa=$('worldAnchor');if(view==='today'&&wa){const r=wa.getBoundingClientRect();if(e.clientY>=r.top-120&&e.clientY<=r.bottom){try{fx.world.tilt(Math.max(-1,Math.min(1,(e.clientX-r.left)/r.width*2-1)),Math.max(-1,Math.min(1,(e.clientY-r.top)/Math.max(1,r.height)*2-1)));}catch(er){}}}
  if(dragX!=null){const dx=e.clientX-dragX;try{if(dragOn==='ward'){if(fxW())fx.wardrobe.spin(dx);}else fx.crystals.spin(dx);}catch(er){}dragX=e.clientX;}
},{passive:true});
let dragOn='';
document.addEventListener('pointerdown',e=>{if(!fx||!e.target.closest)return;if(e.target.closest('#crys')){dragX=e.clientX;dragOn='crys';}else if(e.target.closest('#wardAnchor')&&fxW()){dragX=e.clientX;dragOn='ward';}},{passive:true});
addEventListener('pointerup',()=>{dragX=null;},{passive:true});
addEventListener('pointercancel',()=>{dragX=null;},{passive:true});

/* ---------- delights: confetti, combo, matrix, turbo ---------- */
function confetti(n){
  if(reduced())return;const box=$('cfx'),G=['{','}',';','<','>','/','=','[',']','()'],C=['#ff5fc8','#5fe3ff','#ffd86b','#ffa45c','#5ef2c2','#8f7cff'];
  let h='';for(let i=0;i<(n||36);i++){const x=Math.random()*100,dx=(Math.random()*2-1)*120,dy=window.innerHeight*(.55+Math.random()*.5),r=(Math.random()*2-1)*540,t=(1.2+Math.random()*1.1).toFixed(2);h+=`<span style="left:${x.toFixed(1)}vw;--dx:${dx.toFixed(0)}px;--dy:${dy.toFixed(0)}px;--r:${r.toFixed(0)}deg;--t:${t}s;--c:${C[i%C.length]}">${esc(G[i%G.length])}</span>`;}
  box.innerHTML=h;setTimeout(()=>{box.innerHTML='';},2600);
}
function comboBanner(n){const el=$('combo');el.innerHTML=`<b>COMBO ×${n}</b><small>+${n===2?10:n===3?25:40}% XP</small>`;el.classList.remove('go');void el.offsetWidth;el.classList.add('go');}
let turboT=null;
function turbo(ms){if(fx)try{fx.world.turbo(ms);}catch(e){}const b=$('worldAnchor');b.classList.add('turbo');clearTimeout(turboT);turboT=setTimeout(()=>b.classList.remove('turbo'),ms);}
function matrix(ms){
  if(reduced())return false;const cv=$('matrix'),ctx=cv.getContext&&cv.getContext('2d');if(!ctx)return false;
  cv.hidden=false;const dpr=Math.min(2,window.devicePixelRatio||1),W=cv.width=innerWidth*dpr,H=cv.height=innerHeight*dpr,fs=16*dpr,cols=Math.ceil(W/fs),y=Array.from({length:cols},()=>Math.random()*-40),G='01{}[]<>/=+-*;:#$&ABCDEFXYZdpqbw∑λ',C=['#ff5fc8','#5fe3ff','#ffd86b','#8f7cff'];
  const end=performance.now()+ms;ctx.font=`700 ${fs}px "JetBrains Mono",monospace`;
  (function frame(t){
    ctx.fillStyle='rgba(14,10,20,0.16)';ctx.fillRect(0,0,W,H);
    for(let i=0;i<cols;i++){ctx.fillStyle=C[i%C.length];ctx.fillText(G[(Math.random()*G.length)|0],i*fs,y[i]*fs);y[i]=y[i]*fs>H&&Math.random()>.96?0:y[i]+1;}
    if(t<end)requestAnimationFrame(frame);else{let a=1;(function fade(){a-=.08;cv.style.opacity=String(Math.max(0,a));if(a>0)requestAnimationFrame(fade);else{cv.hidden=true;cv.style.opacity='';ctx.clearRect(0,0,W,H);}})();}
  })(performance.now());
  return true;
}
function duckTap(){mood('happy',1100);sayQ('tip');blip('squeak');}

/* ---------- terminal ---------- */
let termHist=[],termIdx=0,termLast=null;
function tprint(html,cls){const o=$('tout');o.insertAdjacentHTML('beforeend',`<div${cls?` class="${cls}"`:''}>${html}</div>`);o.scrollTop=o.scrollHeight;}
function openTerm(){
  if(!$('term').hidden)return;termLast=document.activeElement;$('term').hidden=false;
  if(!$('tout').childElementCount){tprint('<span class="y">quack-os 2.0</span> · type <span class="c">help</span> · Tab completes · ↑ history','d');}
  setTimeout(()=>$('tinput').focus(),0);
}
function closeTerm(){$('term').hidden=true;if(termLast&&document.contains(termLast))try{termLast.focus({preventScroll:true});}catch(e){}}
function runCmd(line){
  const {cmd,args,known}=parseCommand(line);tprint(`<span class="g">~/dsa $</span> ${esc(line)}`);
  if(!cmd)return;termHist.push(line);termIdx=termHist.length;
  if(cmd==='notes'){nQuery=args.join(' ').slice(0,120);nFilter='';closeTerm();if(location.hash==='#notes')renderNotes();else location.hash='notes';return;}
  if(!known){tprint(`command not found: ${esc(cmd)} · try <span class="c">help</span>`,'e');return;}
  const go=h=>{closeTerm();location.hash=h;};
  const td=today(),led=L(),lv=levelOf(led.total),si=streakInfo(state,now());
  switch(cmd){
    case 'help':tprint(COMMANDS.concat([['notes','notes [query]: search your notes']]).map(c=>`<span class="c">${c[0].padEnd(9,' ')}</span> ${esc(c[1])}`).join('\n'));break;
    case 'side':closeTerm();openSide();break;
    case 'today':go('today');break;case 'review':go('review');break;case 'path':go('path');break;case 'progress':go('progress');break;
    case 'next':{if(!loaded){tprint('the sheet is still on its way…','d');break;}const q=buildQueue(topics,state,now()).find(x=>x.slug&&x.kind!=='rest');if(!q){tprint('nothing left in the queue. legend.','g');break;}closeTerm();startFocus(q.slug,q.kind==='review'?'review':q.kind==='checkpoint'?'checkpoint':'new');break;}
    case 'streak':tprint(`streak: <span class="y">${si.streak}</span> day${si.streak===1?'':'s'} · best ${si.best} · freezes ${si.freezes}${si.today?' · today counted ✓':' · one problem today keeps it'}`);break;
    case 'xp':tprint(`level <span class="y">${lv.level}</span> · ${esc(lv.title)} · ${led.total} XP · ${lv.need-lv.into} to next`);break;
    case 'quests':{const q=led.quests[td]||{ids:loaded?questsFor(topics,state,td):[],done:[]};tprint(q.ids.map(id=>`${q.done.includes(id)?'<span class="g">[x]</span>':'[ ]'} ${esc((QUESTS.find(x=>x.id===id)||{}).name||id)}`).join('\n')||'no quests yet','');break;}
    case 'goto':{const t=findTopic(topics,args.join(' '));if(!t){tprint('no topic like that · try <span class="c">goto 7</span> or <span class="c">goto sliding</span>','e');break;}openId=t.id;scrollTarget=t.id;closeTerm();if(location.hash==='#path'){renderPath();scrollToTopic();}else location.hash='path';break;}
    case 'motivate':tprint(esc(quackLine(['effort','goal','comeback','hello'][(Math.random()*4)|0],Math.random(),'',{n:si.streak})),'y');break;
    case 'fortune':tprint('» '+esc(FORTUNES[(Math.random()*FORTUNES.length)|0]),'y');break;
    case 'duck':tprint('   __\n<(o )___\n ( ._> /\n  `---\'   quack!','y');mood('dance',2400);if(view!=='today')tprint('(Quack is dancing on Today)','d');break;
    case 'turbo':closeTerm();if(view!=='today')location.hash='today';setTimeout(()=>turbo(10000),80);break;
    case 'matrix':closeTerm();if(!matrix(5000))toast('Matrix is off while reduced motion is on.');break;
    case 'theme':{const t=args[0];if(!THEMES.includes(t)){tprint('usage: theme '+THEMES.join('|'),'e');break;}commit(()=>{setSetting(state,'theme',t);},null);tprint('theme → '+t,'g');break;}
    case 'sound':{const v=args[0];if(v!=='on'&&v!=='off'){tprint('usage: sound on|off','e');break;}ls.set('dsa-step-sound',v==='on'?'1':'');if(view==='settings')renderSettings();if(v==='on')blip('solve');tprint('sound '+v,'g');break;}
    case 'clear':$('tout').innerHTML='';break;
    case 'exit':closeTerm();break;
  }
}
$('tform').addEventListener('submit',e=>{e.preventDefault();const i=$('tinput'),v=i.value;i.value='';runCmd(v);});
$('tinput').addEventListener('keydown',e=>{
  const i=e.target;
  if(e.key==='Tab'){e.preventDefault();const t=i.value.trim().toLowerCase();if(t&&!/\s/.test(i.value.trim())&&'notes'.startsWith(t)&&!COMMANDS.some(c=>c[0]!=='notes'&&c[0].startsWith(t))){i.value='notes ';return;}const r=completeCommand(i.value,topics);if(t&&!/\s/.test(i.value.trim())&&'notes'.startsWith(t))r.options=r.options.concat('notes');i.value=r.line;if(r.options.length>1)tprint(r.options.join('  '),'d');}
  else if(e.key==='ArrowUp'){e.preventDefault();if(termIdx>0){termIdx--;i.value=termHist[termIdx]||'';}}
  else if(e.key==='ArrowDown'){e.preventDefault();if(termIdx<termHist.length){termIdx++;i.value=termHist[termIdx]||'';}}
  else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeTerm();}
});
let kpos=0;
document.addEventListener('keydown',e=>{
  const tag=(e.target&&e.target.tagName)||'',typing=/INPUT|TEXTAREA|SELECT/.test(tag)||(e.target&&e.target.isContentEditable);
  if(!typing&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&(e.key==='/'||e.key==='`')&&$('term').hidden&&$('sheet').hidden&&$('onb').hidden&&$('help').hidden){e.preventDefault();openTerm();return;}
  if(!typing&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&e.key==='?'&&$('term').hidden&&$('sheet').hidden&&$('onb').hidden&&$('help').hidden){e.preventDefault();openHelp();return;}
  if(typing)return;
  kpos=konamiStep(kpos,e.key);
  if(kpos===KONAMI.length){kpos=0;konami();}
});
function konami(){
  const first=!state.ach.cheat;
  if(first){commit(()=>{grantAch(state,['cheat'],today());},null);achQueue.push(ACH.find(a=>a.id==='cheat'));showAch();confetti(48);}
  mood('dance',2600);sayQ('crit');turbo(6000);
  if(first)setTimeout(()=>toast('Cheat code accepted. Quack found some pixel shades.'),900);
}

/* ---------- reminders ---------- */
function downloadText(name,type,text){try{const u=URL.createObjectURL(new Blob([text],{type})),l=document.createElement('a');l.href=u;l.download=name;document.body.appendChild(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),3000);return true;}catch(e){return false;}}
function notifyCheck(){
  const st=state.settings;if(!st.notify||!st.remind||!('Notification' in window)||Notification.permission!=='granted')return;
  const d=now(),t=ymd(d),hm=pad(d.getHours())+':'+pad(d.getMinutes());
  if(hm<st.remind||(dayCounts(state)[t]||0)>0||ls.get('dsa-step-notified')===t)return;
  ls.set('dsa-step-notified',t);
  const body=quackLine('hello',Math.random(),'')+' (Your plan: '+(st.plan||st.remind)+')',opt={body,icon:'icons/icon-192.png',badge:'icons/icon-192.png',tag:'dsa-daily'};
  try{if(navigator.serviceWorker&&navigator.serviceWorker.controller)navigator.serviceWorker.ready.then(r=>r.showNotification('Quack: one problem today?',opt));else new Notification('Quack: one problem today?',opt);}catch(e){}
}
setInterval(notifyCheck,60000);

/* ---------- service worker (offline app shell) ---------- */
if('serviceWorker' in navigator&&(!navigator.webdriver||qs.has('sw'))&&(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1')){
  addEventListener('load',()=>{navigator.serviceWorker.register('sw.js').catch(()=>{});});
}

/* ---------- start ---------- */
route();renderSync();
if(sync.token)fullSync();
fetch('curriculum.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.json();}).then(d=>{
  topics=normTopics(d);ix=fullIndex(topics);byId={};for(const t of topics)byId[t.id]=t;groups=groupPhases(topics);loaded=true;if(sync.mdStale&&sync.token)schedulePush();
  if(session&&!ix[session.slug]){session=null;saveSession();}
  const cur=currentTopic(topics,state);openId=pathMode==='map'?null:cur?cur.id:topics[0]?topics[0].id:null;
  if(cur&&!cur.problems.some(p=>state.done[p.slug]))learnOpen.add(cur.id);
  renderAll();recordAch(true);
  if(!state.seen.onboarded)openOnb();else setTimeout(()=>{if($('focus').hidden){const g=greetKind(state,now());sayQ(g.kind,g.vars,9000);mood('wave',1600);}},700);
  if(session)startTick();
  poke();
  const go3d=()=>loadFx();if('requestIdleCallback' in window)requestIdleCallback(go3d,{timeout:1500});else setTimeout(go3d,400);
  notifyCheck();
}).catch(()=>{
  const m='<div class="card"><p class="err">Couldn’t load the problem list. Check your connection and refresh.</p></div>';
  $('queue').innerHTML=m;$('plist').innerHTML=m;$('rvbody').innerHTML=m;$('pgbody').innerHTML=m;
});
}
