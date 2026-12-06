/* DSA Step by Step: tiny, SAFE Markdown renderer for personal notes. Pure (no DOM, no deps, no network).
   Everything is HTML-escaped first; only a fixed set of tags is ever emitted. Links: http(s)/mailto only.
   Browser: globals mdRender(text) → HTML, mdPlain(text, n) → plain-text preview. Node: module.exports. */
'use strict';
(function(root){
const ESC={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>ESC[c]);

/* ---------- code highlighting (C++ / Python / Java / JS) ---------- */
const W=s=>new Set(s.split(' '));
const LANGS={
  cpp:{kw:W('auto break case catch class const constexpr continue default delete do else enum explicit extern for friend goto if inline namespace new noexcept nullptr operator private protected public return sizeof static struct switch template this throw try typedef typename union using virtual volatile while true false include define'),
       ty:W('int long short char bool double float void unsigned signed size_t string vector map unordered_map set unordered_set multiset multimap pair queue priority_queue stack deque list array tuple int64_t uint64_t int32_t greater less ll'),line:'//',block:true,hash:false},
  py:{kw:W('and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield True False None self'),
      ty:W('int str list dict set tuple float bool range len print enumerate zip sorted min max sum deque heapq defaultdict Counter'),line:'#',block:false,hash:true},
  java:{kw:W('abstract break case catch class continue default do else enum extends final finally for if implements import instanceof interface new null package private protected public return static super switch this throw throws try while true false var'),
        ty:W('int long short byte char boolean double float void String Integer Long Character Boolean List ArrayList LinkedList Map HashMap TreeMap Set HashSet TreeSet Deque ArrayDeque Queue PriorityQueue Arrays Collections Math'),line:'//',block:true,hash:false},
  js:{kw:W('async await break case catch class const continue default delete do else export extends finally for function if import in instanceof let new return static super switch this throw try typeof var void while yield true false null undefined of'),
      ty:W('Array Map Set Object String Number Math JSON Promise console'),line:'//',block:true,hash:false}
};
const ALIAS={'c++':'cpp',cpp:'cpp',cc:'cpp',c:'cpp',h:'cpp',hpp:'cpp',python:'py',py:'py',python3:'py',java:'java',javascript:'js',js:'js',ts:'js',typescript:'js'};
function highlight(code,lang){
  const L=LANGS[ALIAS[String(lang||'').toLowerCase()]];
  if(!L)return esc(code);
  let out='',i=0;const n=code.length,span=(c,t)=>'<span class="'+c+'">'+esc(t)+'</span>';
  while(i<n){
    const ch=code[i],rest=code.slice(i);
    if(L.line&&rest.startsWith(L.line)){const e=code.indexOf('\n',i);const j=e<0?n:e;out+=span('hc',code.slice(i,j));i=j;continue;}
    if(L.block&&rest.startsWith('/*')){const e=code.indexOf('*/',i+2);const j=e<0?n:e+2;out+=span('hc',code.slice(i,j));i=j;continue;}
    if(ch==='"'||ch==="'"||(L===LANGS.js&&ch==='`')){let j=i+1;while(j<n&&code[j]!==ch&&code[j]!=='\n'){if(code[j]==='\\')j++;j++;}j=Math.min(n,j+1);out+=span('hs',code.slice(i,j));i=j;continue;}
    let m=/^(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?(?:e[+-]?\d+)?)(?:[uUlLfF]{0,3})\b/.exec(rest);
    if(m&&!/[A-Za-z_0-9]/.test(code[i-1]||'')){out+=span('hn',m[0]);i+=m[0].length;continue;}
    m=/^[A-Za-z_][A-Za-z_0-9]*/.exec(rest);
    if(m){const w=m[0];out+=L.kw.has(w)?span('hk',w):L.ty.has(w)?span('ht',w):esc(w);i+=w.length;continue;}
    if(L===LANGS.cpp&&ch==='#'&&/^#\s*\w+/.test(rest)){const mm=/^#\s*\w+/.exec(rest)[0];out+=span('hk',mm);i+=mm.length;continue;}
    out+=esc(ch);i++;
  }
  return out;
}

/* ---------- inline ---------- */
const SAFE_URL=/^(?:https?:\/\/[^\s<>"'`]+|mailto:[^\s<>"'`]+)$/i;
function safeUrl(u){u=String(u||'').trim();return SAFE_URL.test(u)&&!/[\u0000-\u001f]/.test(u)?u:null;}
const linkTag=(href,text)=>'<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+text+'</a>';
/* raw (unescaped) inline text in → safe HTML out */
function inline(raw,depth){
  depth=depth||0;const slots=[];const keep=html=>'\u0000'+(slots.push(html)-1)+'\u0000';
  let s=String(raw).replace(/\u0000/g,'');
  // code spans first: their contents are never formatted
  s=s.replace(/(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g,(_,t,c)=>keep('<code>'+esc(c.replace(/^ (.*) $/,'$1'))+'</code>'));
  // images → safe link (no remote loads from notes)
  s=s.replace(/!\[([^\]\n]{0,200})\]\(([^)\s]{1,2000})\)/g,(m,alt,u)=>{const h=safeUrl(u);return h?keep(linkTag(h,esc(alt||h))):m;});
  // [text](url)
  s=s.replace(/\[([^\]\n]{1,300})\]\(([^)\s]{1,2000})(?:\s+"[^"\n]*")?\)/g,(m,txt,u)=>{const h=safeUrl(u);return h&&depth<2?keep(linkTag(h,inline(txt,depth+1))):m;});
  // bare https links
  s=s.replace(/\bhttps?:\/\/[^\s<>"'`\u0000]+/gi,u=>{let tail='';while(/[.,;:!?)\]]$/.test(u)){tail=u.slice(-1)+tail;u=u.slice(0,-1);}const h=safeUrl(u);return h?keep(linkTag(h,esc(u)))+tail:u+tail;});
  // escape everything that's left, then the emphasis forms (on escaped text, so no tag can sneak in)
  s=esc(s);
  s=s.replace(/~~(?=\S)([\s\S]*?\S)~~/g,'<del>$1</del>');
  s=s.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g,'<strong>$1</strong>').replace(/(^|[^\w])__(?=\S)([\s\S]*?\S)__(?!\w)/g,'$1<strong>$2</strong>');
  s=s.replace(/(^|[^*\w])\*(?=[^\s*])([^*\n]*?[^\s*])\*(?!\*)/g,'$1<em>$2</em>').replace(/(^|[^\w])_(?=[^\s_])([^_\n]*?[^\s_])_(?!\w)/g,'$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g,(_,i)=>slots[+i]);
}

/* ---------- blocks ---------- */
const RX={
  fence:/^\s{0,3}(```+|~~~+)\s*([A-Za-z0-9+#._-]{0,20})\s*$/,
  h:/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/,
  hr:/^\s{0,3}(?:-\s*){3,}$|^\s{0,3}(?:\*\s*){3,}$|^\s{0,3}(?:_\s*){3,}$/,
  quote:/^\s{0,3}>\s?(.*)$/,
  ul:/^(\s*)([-*+])\s+(.*)$/,
  ol:/^(\s*)(\d{1,9})[.)]\s+(.*)$/,
  tsep:/^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)*\|?\s*$/,
  trow:/\|/
};
const cells=line=>{let t=line.trim();if(t.startsWith('|'))t=t.slice(1);if(t.endsWith('|')&&!t.endsWith('\\|'))t=t.slice(0,-1);return t.split(/(?<!\\)\|/).map(c=>c.trim().replace(/\\\|/g,'|'));};
function taskify(html,raw){
  const m=/^\[([ xX])\]\s+([\s\S]*)$/.exec(raw);
  if(!m)return null;const on=m[1]!==' ';
  return {cls:' class="task"',html:'<input type="checkbox" disabled'+(on?' checked':'')+' aria-label="'+(on?'done':'not done')+'"> '+inline(m[2])};
}
function listBlock(lines,start,depth){
  // returns [html, nextIndex]; one level of nesting (indent >= 2 spaces under an item)
  const first=RX.ul.exec(lines[start])||RX.ol.exec(lines[start]);const ordered=!RX.ul.exec(lines[start]);
  const baseIndent=first[1].replace(/\t/g,'    ').length;const items=[];let i=start;
  while(i<lines.length){
    const line=lines[i];if(!line.trim())break;
    const mu=RX.ul.exec(line),mo=RX.ol.exec(line),m=mu||mo,ind=m?m[1].replace(/\t/g,'    ').length:line.match(/^\s*/)[0].length;
    if(m&&ind<=baseIndent+1&&ind>=baseIndent){
      if(!!mo!==ordered&&ind===baseIndent&&items.length)break;
      items.push({raw:m[3],kids:'',start:mo?+mo[2]:null});i++;continue;
    }
    if(m&&ind>=baseIndent+2&&items.length&&depth<1){const [h,ni]=listBlock(lines,i,depth+1);items[items.length-1].kids+=h;i=ni;continue;}
    if(!m&&ind>=baseIndent+2&&items.length){items[items.length-1].raw+='\n'+line.trim();i++;continue;}
    if(!m&&items.length&&!RX.h.test(line)&&!RX.fence.test(line)&&!RX.quote.test(line)&&!RX.hr.test(line)){items[items.length-1].raw+='\n'+line.trim();i++;continue;}
    break;
  }
  const tag=ordered?'ol':'ul',st=ordered&&items[0]&&items[0].start>1?' start="'+Math.min(items[0].start,1e6)+'"':'';
  const body=items.map(it=>{const t=taskify(null,it.raw);return t?'<li'+t.cls+'>'+t.html.replace(/\n/g,'<br>')+it.kids+'</li>':'<li>'+inline(it.raw).replace(/\n/g,'<br>')+it.kids+'</li>';}).join('');
  return ['<'+tag+st+'>'+body+'</'+tag+'>',i];
}
function blocks(lines,depth){
  let out='',i=0,para=[];
  const flush=()=>{if(para.length){out+='<p>'+para.map(l=>inline(l)).join('<br>')+'</p>';para=[];}};
  while(i<lines.length){
    const line=lines[i];
    if(!line.trim()){flush();i++;continue;}
    let m=RX.fence.exec(line);
    if(m){flush();const fence=m[1],lang=m[2]||'';const body=[];i++;while(i<lines.length&&!(lines[i].trim().startsWith(fence[0].repeat(3))&&lines[i].trim().replace(/[`~]/g,'')==='')){body.push(lines[i]);i++;}i++;
      const L=ALIAS[lang.toLowerCase()];out+='<pre class="code"'+(L?' data-lang="'+esc(lang.toLowerCase())+'"':'')+'><code>'+highlight(body.join('\n'),lang)+'</code></pre>';continue;}
    if(RX.hr.test(line)&&!para.length){flush();out+='<hr>';i++;continue;}
    m=RX.h.exec(line);
    if(m){flush();const lv=Math.min(3,m[1].length);out+='<h'+(lv+3)+' class="mh'+lv+'">'+inline(m[2])+'</h'+(lv+3)+'>';i++;continue;}
    if(RX.quote.test(line)){flush();const q=[];while(i<lines.length&&RX.quote.test(lines[i])){q.push(RX.quote.exec(lines[i])[1]);i++;}out+='<blockquote>'+(depth<2?blocks(q,depth+1):'<p>'+q.map(l=>inline(l)).join('<br>')+'</p>')+'</blockquote>';continue;}
    if((RX.ul.test(line)||RX.ol.test(line))&&!(para.length&&RX.ol.test(line)&&!/^\s*1[.)]/.test(line))){flush();const [h,ni]=listBlock(lines,i,0);out+=h;i=ni;continue;}
    if(RX.trow.test(line)&&i+1<lines.length&&RX.tsep.test(lines[i+1])&&cells(line).length>1){
      flush();const head=cells(line),al=cells(lines[i+1]).map(c=>/^:-+:$/.test(c)?'center':/-+:$/.test(c)?'right':/^:-+/.test(c)?'left':'');i+=2;const rows=[];
      while(i<lines.length&&lines[i].trim()&&RX.trow.test(lines[i])){rows.push(cells(lines[i]));i++;}
      const td=(t,c,j)=>'<'+t+(al[j]?' style="text-align:'+al[j]+'"':'')+'>'+inline(c||'')+'</'+t+'>';
      out+='<div class="tbl"><table><thead><tr>'+head.map((c,j)=>td('th',c,j)).join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+head.map((_,j)=>td('td',r[j],j)).join('')+'</tr>').join('')+'</tbody></table></div>';continue;}
    para.push(line.trim());i++;
  }
  flush();return out;
}
function render(text){
  const src=String(text==null?'':text).replace(/\r\n?/g,'\n').slice(0,50000);
  if(!src.trim())return '';
  return blocks(src.split('\n'),0);
}
/* plain text for previews/search: markdown syntax stripped, whitespace collapsed */
function plain(text,n){
  let s=String(text==null?'':text).replace(/\r\n?/g,'\n');
  s=s.replace(/^\s*(```+|~~~+).*$/gm,'').replace(/!\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/\[([^\]]*)\]\([^)]*\)/g,'$1')
     .replace(/^\s{0,3}#{1,6}\s+/gm,'').replace(/^\s{0,3}>\s?/gm,'').replace(/^\s*(?:[-*+]|\d+[.)])\s+(\[[ xX]\]\s+)?/gm,'')
     .replace(/(\*\*|__|~~|`)/g,'').replace(/(^|\W)[*_](\S[^*_]*?)[*_](?=\W|$)/g,'$1$2').replace(/^\s*\|?\s*:?-{2,}.*$/gm,'').replace(/\|/g,' ')
     .replace(/\s+/g,' ').trim();
  return n&&s.length>n?s.slice(0,Math.max(0,n-1)).replace(/\s+\S*$/,'')+'…':s;
}
root.mdRender=render;root.mdPlain=plain;root.mdHighlight=highlight;
if(typeof module!=='undefined'&&module.exports)module.exports={render,plain,highlight,safeUrl};
})(typeof globalThis!=='undefined'?globalThis:this);
