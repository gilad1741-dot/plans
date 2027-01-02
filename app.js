// Plans app. Views: #home (map), #b26 (building), #b26-f03 (floor picker), #b26-s-<sheet id> (plan viewer).
{
const $=i=>document.getElementById(i),esc=t=>String(t).replace(/[&<>"']/g,c=>`&#${c.charCodeAt()};`);
const DN={a:'אדריכלות',p:'אינסטלציה',e:'חשמל',k:'קונסטרוקציה'},HUE={D:'#c9ad62',L:'#ff8d88',LM:'#ff8d88',HC:'#74e3ea',HCM:'#74e3ea',H18:'#ff9a3d',H19:'#f5ee7a',HC2:'#dc97f5'};
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const FMT=document.documentElement.dataset.packs||'json';
const ENC=document.documentElement.dataset.enc;let KEY=null;
// hosted copy: every file but the shell is AES-GCM encrypted (12 byte iv, then ciphertext)
const open_=async b=>{if(!ENC)return b;const a=new Uint8Array(await b.arrayBuffer());return new Blob([await crypto.subtle.decrypt({name:'AES-GCM',iv:a.subarray(0,12)},KEY,a.subarray(12))])};
const idb=(w,v)=>new Promise((ok,no)=>{const q=indexedDB.open('k',1);q.onupgradeneeded=()=>q.result.createObjectStore('k');q.onerror=no;q.onsuccess=()=>{const o=q.result.transaction('k',w?'readwrite':'readonly').objectStore('k'),z=w?o.put(v,'k'):o.get('k');z.onsuccess=()=>ok(z.result);z.onerror=no}});
async function unlock(code){
  const j=await(await fetch('key.json')).json(),u=t=>Uint8Array.from(atob(t),c=>c.charCodeAt()),m=await crypto.subtle.importKey('raw',new TextEncoder().encode(code.toLowerCase().replace(/[^a-z0-9]/g,'')),'PBKDF2',false,['deriveKey']);
  const w=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:u(j.salt),iterations:j.n},m,{name:'AES-GCM',length:256},false,['decrypt']);
  const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:u(j.iv)},w,u(j.key));KEY=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);await idb(1,KEY).catch(()=>{});
}
function gate(){return new Promise(ok=>{const g=document.createElement('form');g.id='gate';g.innerHTML='<h1>תוכניות</h1><label for="code">קוד כניסה</label><input id="code" dir="ltr" autocomplete="off" autocapitalize="none" spellcheck="false"><button>כניסה</button><p role="alert"></p>';document.body.append(g);
  g.onsubmit=async e=>{e.preventDefault();const b=g.querySelector('button'),p=g.querySelector('p');b.disabled=true;p.textContent='';try{await unlock($('code').value);g.remove();ok()}catch(x){b.disabled=false;p.textContent=x?.name==='OperationError'?'הקוד לא נכון. כדאי לבדוק ולנסות שוב.':'אין חיבור. הכניסה הראשונה צריכה אינטרנט.'}}})}
const purl=s=>`p/${s.id}.${FMT}${s.v?'?v='+s.v:''}`; // v changes when a plan is replaced
let D,by={},cur=null,curF=null;

// ---------- data helpers
const sheetsOf=n=>{const b=D.buildings[n],t=D.types[b.t];return t?D.sheets.filter(s=>t.dirs.includes(s.g)&&(!s.lot||s.lot===b.lot)&&(!s.b||s.b===n)):[]};
const main=s=>/^(תוכנית|אינסטלציה|כוח)/.test(s.t)?0:1,GO=['חזית','חתך','מדרגות','ביסוס','חתכי','לוח','חיבורים','סכמת','פרטי','רשימת'],gen=(a,b)=>GO.findIndex(g=>a.t.startsWith(g))-GO.findIndex(g=>b.t.startsWith(g));
const floorName=(n,k)=>D.types[D.buildings[n].t].f.find(f=>f.k===k)?.n||'כללי לבניין';
const short=k=>({'00':'קרקע',roof:'גג',tech:'טכנית'})[k]||String(+k);
const go=(h,rep)=>{h='#'+h;if(rep)location.replace(h);else location.hash=h};

// ---------- home
function drawMap(){
  const m=D.map,ns=Object.keys(m.b);
  const g=ns.map(n=>{const b=m.b[n],ok=!!D.types[D.buildings[n].t],[x0,y0,x1,y1]=b.bb,cx=(x0+x1)/2,cy=(y0+y1)/2;
    return `<g class="b${ok?'':' no'}" data-n="${n}" tabindex="0" role="button" aria-label="בניין ${n}${ok?'':', עדיין אין תוכניות'}"><path d="${b.d}" fill="${ok?HUE[D.buildings[n].t]:'url(#no)'}" fill-rule="evenodd"/></g>`}).join('');
  const t=ns.map(n=>{const b=m.b[n],ok=!!D.types[D.buildings[n].t],[x,y]=b.p;return `<text x="${x}" y="${y+7}"${ok?'':' style="font-size:18px;fill:#6b675f"'}>${n}</text>`}).join('');
  $('map').innerHTML=`<svg viewBox="52 98 732 690" role="group" aria-label="תוכנית המתחם"><defs><pattern id="no" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#f3f1ec"/><rect width="2" height="7" fill="#d3cec3"/></pattern></defs>
  <path d="${m.block}" fill="#fff" fill-rule="evenodd"/><path d="${m.green}" fill="#8cc47c"/><path d="${m.grey}" fill="#cfcdc8" fill-rule="evenodd"/>${g}${t}</svg>`;
}
function mapHit(e){
  const g=e.target.closest?.('.b');if(g)return g.dataset.n;
  const s=$('map').firstChild,p=new DOMPoint(e.clientX,e.clientY).matrixTransform(s.getScreenCTM().inverse());let best=null,bd=26;
  for(const[n,b]of Object.entries(D.map.b)){const[x0,y0,x1,y1]=b.bb,d=Math.hypot(Math.max(x0-p.x,0,p.x-x1),Math.max(y0-p.y,0,p.y-y1));if(d<bd){bd=d;best=n}}
  return best;
}
function drawRecent(){
  const r=store.get('recent',[]).filter(([n,i])=>D.buildings[n]&&by[i]);
  $('recent').innerHTML=r.length?'<h2>נפתחו לאחרונה</h2>'+r.slice(0,4).map(([n,i])=>{const s=by[i];return `<button data-go="b${n}-s-${i}"><b>${n}</b><span>${esc(s.k?floorName(n,s.k)+', ':'')+esc(s.t)}</span><small style="background:var(--${s.d})">${DN[s.d]}</small></button>`}).join(''):'<p>לחיצה על בניין פותחת את החתך שלו, ומשם בוחרים קומה ותוכנית.</p>';
}

// ---------- building
function drawBuilding(n){
  const b=D.buildings[n],t=D.types[b.t];cur=n;
  $('bName').textContent='בניין '+n;
  $('bInfo').textContent=`טיפוס ${b.t.replace(/M$/,' ראי')} · מגרש ${b.lot}`+(b.z?` · \u200e0.00\u00a0=\u00a0${b.z.join('\u00a0/\u00a0')}`:'');
  $('general').hidden=$('elev').hidden=!t;$('sec').classList.toggle('none',!t);
  if(!t){$('floors').innerHTML='';$('floors').style.display='none';$('draw').style.display='none';
    let p=$('noplan');if(!p){p=document.createElement('p');p.id='noplan';p.style.cssText='margin:auto;padding:24px;text-align:center;font-size:19px';$('sec').append(p)}p.hidden=false;p.textContent='עדיין אין תוכניות לבניין הזה. הוא ייפתח כשהן יעלו.';offUI();return}
  if($('noplan'))$('noplan').hidden=true;$('floors').style.display='';$('draw').style.display='';
  secSrc(`s-${b.t.toLowerCase()}.webp`);
  const rest=sheetsOf(n).filter(s=>!s.k&&!s.e).sort(gen);
  $('general').innerHTML=`כללי לבניין<span>${[...new Set(rest.map(s=>s.t.replace(/ [\d-]+$|,.*/,'')))].slice(0,2).map(esc).join(', ')} ועוד</span>`;
  layout();offUI();
}
const pics={};async function pic(u){return ENC?pics[u]||=URL.createObjectURL(await open_(await(await fetch(u+'.enc')).blob())):u}
async function secSrc(u){const n=cur,x=await pic(u);if(cur===n)$('secImg').src=x}
function layout(){
  const t=cur&&D.types[D.buildings[cur].t];if(!t||$('bldg').hidden)return;
  const room=$('sec').clientHeight,tot=t.f.at(-1).l+3.9,min=(t.f.length-1)*50/.9;
  const H=Math.round(Math.max(Math.max(min,Math.min(room,tot*34))*.7,Math.min(room,t.f.length*42))); // Gilad: 30% smaller than filling the screen
  $('floors').style.height=$('strip').style.height=H+'px';
  const w=Math.max(H*t.w/t.h,$('draw').clientWidth);$('strip').style.width=H*t.w/t.h+'px';$('strip').style.margin=H*t.w/t.h<$('draw').clientWidth?'0 auto':'0';
  $('floors').innerHTML=t.f.map((f,i)=>{const top=i<t.f.length-1?t.f[i+1].y:0;return `<button data-k="${f.k}" style="top:${top*H}px;height:${(f.y-top)*H}px"><b>${f.n}</b><span>+${f.l.toFixed(2)}</span></button>`}).reverse().join('');
  $('draw').scrollLeft=t.c*H*t.w/t.h-$('draw').clientWidth/2;
}
function mark(k){
  const t=cur&&D.types[D.buildings[cur].t];for(const x of $('floors').children)x.classList.toggle('on',x.dataset.k===k);
  const i=t?t.f.findIndex(f=>f.k===k):-1;$('band').classList.toggle('on',i>=0);
  if(i>=0){const top=i<t.f.length-1?t.f[i+1].y:0;$('band').style.cssText=`top:${top*100}%;height:${(t.f[i].y-top)*100}%`}
}

// ---------- floor picker
const byName=(a,b)=>a.t.localeCompare(b.t,'he',{numeric:true});
function openElev(){
  const t=D.types[D.buildings[cur].t],S=sheetsOf(cur).filter(s=>s.e).sort(byName),c=(h,L,m)=>L.length?`<h3>${h}</h3><div>${L.map(s=>`<button data-s="${s.id}"><img alt="" data-u="s-e-${s.id}.webp"><b>${esc(s.t)}</b></button>`).join('')}</div>${m?`<p>${esc(m)}</p>`:''}`:'';
  $('pTitle').textContent='חזיתות וחתכים, בניין '+cur;
  $('pList').innerHTML='<div class="ev">'+c('חזיתות',S.filter(s=>s.t.startsWith('חזית')))+c('חתכים',S.filter(s=>s.t.startsWith('חתך')),t.miss)+'</div>';
  for(const i of $('pList').querySelectorAll('img'))pic(i.dataset.u).then(u=>i.src=u).catch(()=>{});
  $('panel').hidden=$('shade').hidden=false;$('pList').scrollTop=0;mark(null);
}
function openPanel(k){
  if(k==='ev')return openElev();
  const S=sheetsOf(cur).filter(s=>k==='all'?!s.k&&!s.e:s.k===k).sort(k==='all'?gen:(a,b)=>main(a)-main(b));
  $('pTitle').textContent=k==='all'?'כללי לבניין '+cur:floorName(cur,k);
  $('pList').innerHTML=Object.keys(DN).map(d=>{const L=S.filter(s=>s.d===d);if(!L.length)return '';
    return `<div class="g" data-d="${d}">${L.length===1&&k!=='all'?`<div><button class="one" data-s="${L[0].id}">${DN[d]}</button></div>`:`<h3>${DN[d]}</h3><div>${L.map(s=>`<button data-s="${s.id}">${esc(s.t)}</button>`).join('')}</div>`}</div>`}).join('')||'<p>אין גיליונות לקומה הזאת.</p>';
  $('panel').hidden=$('shade').hidden=false;$('pList').scrollTop=0;mark(k);
}
const closePanel=()=>{$('panel').hidden=$('shade').hidden=true;mark(null)};

// ---------- tile packs
const packs=new Map();
async function getPack(s,onp){
  if(packs.has(s.f)){const p=packs.get(s.f);packs.delete(s.f);packs.set(s.f,p);return p}
  const url=purl(s);let r=canOff&&await caches.match(url).catch(()=>null);r=r||await fetch(url);if(!r.ok)throw Error(r.status);
  const tot=s.z8*(FMT==='json'?1.13:1),rd=r.body?.getReader();let blob;
  if(rd){const c=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;c.push(value);n+=value.length;onp?.(n/tot)}blob=new Blob(c)}else blob=await r.blob();blob=await open_(blob);
  // a tile is a byte range of a .bin pack, or a base64 string of a .json pack
  let ix,o=0;if(FMT==='json')ix=JSON.parse(await blob.text());else{const n=new DataView(await blob.slice(0,4).arrayBuffer()).getUint32(0,true);ix=JSON.parse(await blob.slice(4,4+n).text());o=4+n}
  const p={blob,T:ix.s,l:ix.l.map(l=>({w:l.w,h:l.h,nx:Math.ceil(l.w/ix.s),t:l.t.map(z=>{if(!z||typeof z==='string')return z||null;const a=[o,o+z];o+=z;return a})})),c:new Map()};
  packs.set(s.f,p);while(packs.size>3){const k=packs.keys().next().value,q=packs.get(k);q.c.forEach(b=>b.close?.());packs.delete(k)}
  return p;
}

// ---------- viewer
const cv=$('cv'),cx=cv.getContext('2d',{alpha:false});let V=null,raf=0,busy=0,ver=0;
const full=()=>V.p.l.at(-1),size=()=>[cv.clientWidth,cv.clientHeight],pad=()=>$('view').classList.contains('full')?[8,8]:[$('vTop').offsetHeight+6,$('vBot').offsetHeight+($('vZone').offsetHeight||0)+6];
function fitRect(r){const F=full(),[w,h]=size(),[pt,pb]=pad(),[a,b,c,d]=r,s=Math.min((w-12)/((c-a)*F.w),(h-pt-pb)/((d-b)*F.h));
  return{s,x:(a+c)/2*F.w-w/2/s,y:(b+d)/2*F.h-(pt+(h-pt-pb)/2)/s}}
const focus=(s,n,z)=>s.z?(s.z.find(q=>q[0]===z)||s.z[0]).slice(1):s.fb?.[n]||s.fo||[0,0,1,1];
function clamp(){const F=full(),[w,h]=size(),lo=Math.min(w/F.w,h/F.h)*.6;const s=Math.max(lo,Math.min(3,V.s));if(s!==V.s){V.x+=w/2/V.s-w/2/s;V.y+=h/2/V.s-h/2/s;V.s=s}
  V.x=Math.max(-w/2/s,Math.min(F.w-w/2/s,V.x));V.y=Math.max(-h/2/s,Math.min(F.h-h/2/s,V.y))}
const draw=()=>{raf||=requestAnimationFrame(paint)};
function paint(){
  raf=0;if(!V||$('view').hidden)return;const dpr=Math.min(3,devicePixelRatio||1),[w,h]=size();
  if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}
  cx.setTransform(1,0,0,1,0,0);cx.fillStyle='#cfd2d4';cx.fillRect(0,0,cv.width,cv.height);
  // th turns the picture around the middle of the free area; ex, ey: how far past the screen edges that reaches
  let ex=0,ey=0;const sm=th?.6:0;if(th){const[a,b]=piv(),c=Math.cos(th),n=Math.sin(th);cx.setTransform(c,n,-n,c,(a-c*a+n*b)*dpr,(b-n*a-c*b)*dpr);for(const[x,y]of[[0,0],[w,0],[0,h],[w,h]]){const[u,v]=un(x,y);ex=Math.max(ex,-u,u-w);ey=Math.max(ey,-v,v-h)}}
  const F=full(),k=V.s*dpr;cx.fillStyle='#fff';cx.fillRect(-V.x*k,-V.y*k,F.w*k,F.h*k);
  const L=V.p.l,T=V.p.T;let want=L.findIndex(l=>l.w/F.w>=k*.8);if(want<0)want=L.length-1;
  const need=[];
  for(let i=0;i<=want;i++){const l=L[i],q=l.w/F.w,z=k/q,x0=Math.max(0,Math.floor((V.x-ex/V.s)*q/T)),y0=Math.max(0,Math.floor((V.y-ey/V.s)*q/T)),x1=Math.min(l.nx-1,Math.floor((V.x+(w+ex)/V.s)*q/T)),y1=Math.min(Math.ceil(l.h/T)-1,Math.floor((V.y+(h+ey)/V.s)*q/T));
    cx.imageSmoothingEnabled=true;cx.imageSmoothingQuality='high';
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const j=y*l.nx+x,a=l.t[j],id=i+'/'+j;
      const X=Math.round(x*T*z-V.x*k),Y=Math.round(y*T*z-V.y*k),X2=Math.round(Math.min(l.w,(x+1)*T)*z-V.x*k),Y2=Math.round(Math.min(l.h,(y+1)*T)*z-V.y*k);
      if(!a){if(i===want){cx.fillStyle='#fff';cx.fillRect(X-sm,Y-sm,X2-X+2*sm,Y2-Y+2*sm)}continue}
      const b=V.p.c.get(id);if(b){V.p.c.delete(id);V.p.c.set(id,b);cx.drawImage(b,X-sm,Y-sm,X2-X+2*sm,Y2-Y+2*sm)}
      else if(i===want||i===0)need.push([i?Math.hypot((x+.5)*T/q-V.x-w/2/V.s,(y+.5)*T/q-V.y-h/2/V.s):-1,id,a])}}
  need.sort((a,b)=>a[0]-b[0]);V.need=need;pump();
}
function pump(){
  while(V&&busy<4&&V.need?.length){const[,id,a]=V.need.shift(),p=V.p;if(p.c.has(id)||p.w?.has(id))continue;(p.w||=new Set).add(id);busy++;
    decode(typeof a==='string'?new Blob([Uint8Array.from(atob(a),c=>c.charCodeAt())],{type:'image/webp'}):p.blob.slice(a[0],a[1],'image/webp')).then(b=>{p.c.set(id,b);let n=p.c.size;if(n>44)for(const[k,o]of p.c){if(n<=44)break;if(k[0]==='0')continue;o.close?.();p.c.delete(k);n--}}).catch(()=>{}).finally(()=>{p.w.delete(id);busy--;if(V?.p===p)draw();else pump()})}
}
const decode=b=>self.createImageBitmap?createImageBitmap(b):new Promise((ok,no)=>{const i=new Image,u=URL.createObjectURL(b);i.onload=()=>{URL.revokeObjectURL(u);ok(i)};i.onerror=no;i.src=u});

async function openSheet(n,id,keep){
  const s=by[id],me=++ver;if(!s)return go('b'+n,true);cur=n;
  const t=D.types[D.buildings[n].t],S=sheetsOf(n),zone=store.get('zone','מחיר מטרה');
  const old=V&&keep&&V.sheet.d===s.d?{f:focus(V.sheet,n,V.zone),F:full(),v:{...V},moved:V.moved}:null;
  $('view').hidden=false;$('view').dataset.d=s.d;
  $('vName').textContent=`בניין ${n}, ${s.k?floorName(n,s.k):s.e?'חזיתות וחתכים':'כללי'}`;$('vSub').textContent=(s.t===DN[s.d]?s.t:DN[s.d]+', '+s.t)+', גיליון '+s.n;
  // floor stepper: nearest floor up / down that has this discipline
  const fi=t.f.findIndex(f=>f.k===s.k),pick=i=>{const L=S.filter(q=>q.k===t.f[i]?.k&&q.d===s.d);return L.find(q=>q.t===s.t)||L[0]};
  const step=dr=>{for(let i=fi+dr;i>=0&&i<t.f.length;i+=dr)if(pick(i))return pick(i)};
  $('vFloor').hidden=fi<0;if(fi>=0){$('vK').textContent=short(s.k);for(const[b,dr]of[['up',1],['dn',-1]]){const q=step(dr);$(b).disabled=!q;$(b).onclick=()=>q&&go(`b${n}-s-${q.id}`,true)}}
  const same=S.filter(q=>q.k===s.k&&!q.e===!s.e).sort(s.e?byName:s.k?(a,b)=>main(a)-main(b):gen),vars=same.filter(q=>q.d===s.d);
  $('vDisc').innerHTML=Object.keys(DN).filter(d=>S.some(q=>q.d===d)).map(d=>{const q=same.find(q=>q.d===d&&/^(תוכנית|אינסטלציה|כוח)/.test(q.t))||same.find(q=>q.d===d);return `<button data-d="${d}" class="${d===s.d?'on':''}" ${q?`data-s="${q.id}"`:'disabled'}>${DN[d]}</button>`}).join('');
  $('vVar').innerHTML=vars.length>1?vars.map(q=>`<button data-s="${q.id}" class="${q===s?'on':''}">${esc(q.t)}</button>`).join(''):'';$('vVar').querySelector('.on')?.scrollIntoView({inline:'center',block:'nearest'});
  $('vZone').innerHTML=s.z?s.z.map(q=>q[0]).sort().map(z=>`<button data-z="${z}">${z}</button>`).join(''):'';
  const rec=store.get('recent',[]).filter(r=>!(r[0]===n&&r[1]===id));rec.unshift([n,id]);store.set('recent',rec.slice(0,8));
  dirSheet(s,n);
  const bar=$('vLoad');bar.hidden=packs.has(s.f);bar.firstChild.style.width='4%';bar.lastChild.textContent='';
  let p;try{p=await getPack(s,f=>{if(me===ver)bar.firstChild.style.width=Math.min(100,f*100)+'%'})}
  catch{if(me===ver){V=null;cx.setTransform(1,0,0,1,0,0);cx.fillStyle='#cfd2d4';cx.fillRect(0,0,cv.width,cv.height);bar.hidden=false;bar.lastChild.textContent='התוכנית לא נפתחה. אין חיבור, והיא לא שמורה בטלפון.'}return}
  if(me!==ver)return;bar.hidden=true;
  V={sheet:s,n,p,zone,moved:false};Object.assign(V,fitRect(focus(s,n,zone)));
  if(old?.moved){const nf=focus(s,n,zone),F=full(),[w,h]=size(),o=old.v,cxr=((o.x+w/2/o.s)/old.F.w-old.f[0])/(old.f[2]-old.f[0]),cyr=((o.y+h/2/o.s)/old.F.h-old.f[1])/(old.f[3]-old.f[1]);
    V.s=o.s*((old.f[2]-old.f[0])*old.F.w)/((nf[2]-nf[0])*F.w);V.x=(nf[0]+cxr*(nf[2]-nf[0]))*F.w-w/2/V.s;V.y=(nf[1]+cyr*(nf[3]-nf[1]))*F.h-h/2/V.s;V.moved=true;clamp()}
  zoneUI();draw();
}
const zoneUI=()=>{const on=V?.sheet.z&&(V.sheet.z.some(q=>q[0]===V.zone)?V.zone:V.sheet.z[0][0]);for(const b of $('vZone').children)b.classList.toggle('on',b.dataset.z===on)};
function setZone(z){if(!V)return;const a=focus(V.sheet,V.n,V.zone),b=focus(V.sheet,V.n,z),F=full();store.set('zone',z);V.zone=z;if(V.moved){V.x+=(b[0]-a[0])*F.w;V.y+=(b[1]-a[1])*F.h;clamp()}else Object.assign(V,fitRect(b));zoneUI();draw()}
function closeView(){dirStop();ver++;$('view').hidden=true;$('view').classList.remove('full');V=null}

// ---------- direction arrow: where the phone points, drawn relative to the open floor plan
const DECL=5,rad=Math.PI/180;let dir=null,dirOn=false,dirUp=0,dirRaf=0,dirT=0,msgT=0; // DECL: magnetic to true north around Ofakim
const say=t=>{$('vMsg').textContent=t;$('vMsg').hidden=!t;clearTimeout(msgT);if(t)msgT=setTimeout(()=>$('vMsg').hidden=true,8000)};
// heading of the screen's top when the phone lies flat, sliding to the back camera's direction when it is held upright
function aim(a,b,g,z){const sa=Math.sin(a*rad),ca=Math.cos(a*rad),sb=Math.sin(b*rad),cb=Math.cos(b*rad),sg=Math.sin(g*rad),cg=Math.cos(g*rad),t=(screen.orientation?.angle??self.orientation??0)*rad,x=z?Math.sin(t):0,y=z?Math.cos(t):1;
  return Math.atan2(x*(ca*cg-sa*sb*sg)-y*cb*sa-z*(cg*sa*sb+ca*sg),x*(cg*sa+ca*sb*sg)+y*ca*cb-z*(sa*sg-ca*cg*sb))/rad}
let rotOn=false,th=0,turning=false; // th: how far the picture is turned, clockwise, radians
const piv=()=>{const[w,h]=size(),a=$('vTop').offsetHeight,b=$('vBot').offsetHeight;return[w/2,a+(h-a-b)/2]};
const un=(x,y)=>{if(!th)return[x,y];const[a,b]=piv(),c=Math.cos(th),n=Math.sin(th);x-=a;y-=b;return[a+c*x+n*y,b-n*x+c*y]};
const norm=a=>Math.atan2(Math.sin(a),Math.cos(a));
function aimed(snap){ // arrow and picture after a new heading or another sheet
  if(!dir)return;const f=Math.atan2(dir[0],dir[1])-dirUp*rad;
  if(rotOn&&!pt.size){const d=norm(-f-th);if(snap||Math.abs(d)>.035)turning=true;if(turning){th=norm(th+(snap?d:d*.5));if(Math.abs(d)<.006)turning=false;draw()}}
  $('vDir').querySelector('path').style.transform=`rotate(${((f+th)/rad).toFixed(1)}deg)`;
}
function rotStop(){rotOn=turning=false;$('vRot').classList.remove('on');$('vRot').ariaPressed='false';if(!th)return;if(!V){th=0;return}
  const st=()=>{if(rotOn)return;th=Math.abs(th)<.01?0:th*.75;if(V)draw();else th=0;if(th)requestAnimationFrame(st);else aimed()};requestAnimationFrame(st)}
function rotStart(){rotOn=true;$('vRot').classList.add('on');$('vRot').ariaPressed='true';turning=true}
let iosOff=null;
function onDir(e){
  let h;const a=e.alpha??0,b=e.beta??0,g=e.gamma??0;
  if(e.webkitCompassHeading!=null){if(e.webkitCompassHeading<0)return;if(iosOff==null||Math.abs(b)<50&&Math.abs(g)<40)iosOff=e.webkitCompassHeading-aim(a,b,g,0);h=aim(a,b,g,1)+iosOff}
  else{if(e.alpha==null||!(e.absolute||e.type==='deviceorientationabsolute'))return;h=aim(a,b,g,1)}
  clearTimeout(dirT);dirT=0;h=(h+DECL)*rad;const k=dir?.22:1;dir=dir||[0,0];dir=[dir[0]+(Math.sin(h)-dir[0])*k,dir[1]+(Math.cos(h)-dir[1])*k];
  dirRaf||=requestAnimationFrame(()=>{dirRaf=0;aimed()});
}
const EV='ondeviceorientationabsolute'in self?'deviceorientationabsolute':'deviceorientation';
function dirStop(){rotStop();removeEventListener(EV,onDir);clearTimeout(dirT);dir=null;dirOn=false;$('vDir').classList.remove('on');$('vDir').ariaPressed='false';$('vDir').querySelector('path').style.transform='';say('')}
async function dirStart(tap){
  const P=self.DeviceOrientationEvent?.requestPermission;
  if(P){let r;try{r=await DeviceOrientationEvent.requestPermission()}catch{r='denied'}if(r!=='granted')return void(tap&&say('אין אישור להשתמש במצפן. צריך לסגור את האפליקציה, לפתוח שוב וללחוץ "אישור".'))}
  if($('view').hidden||$('vDir').hidden||dirOn)return;dirOn=true;$('vDir').classList.add('on');$('vDir').ariaPressed='true';addEventListener(EV,onDir);if(store.get('rot',0))rotStart();
  dirT=setTimeout(()=>{dirStop();say('לא התקבל כיוון מהטלפון. ייתכן שאין בו מצפן.')},3000);
  if(tap&&!rotOn)say('החץ מראה לאן הטלפון מכוון ביחס לתוכנית. ליד ברזל המצפן יכול לטעות.');
}
// only in the installed copy: the artifact preview gets no sensors
function dirSheet(s,n){const b=D.buildings[n],ok=!!s.k&&b.r!=null&&!!ENC&&!!self.DeviceOrientationEvent;$('vDir').hidden=$('vRot').hidden=!ok;if(!ok)return dirStop();
  dirUp=D.up+b.r+(s.u||0);if(dirOn)aimed(true);else if(store.get('dir',0))dirStart(false)}
$('vDir').onclick=()=>{if(dirOn){store.set('dir',0);dirStop()}else{store.set('dir',1);store.set('rot',0);dirStart(true)}};
$('vRot').onclick=()=>{if(rotOn){store.set('rot',0);rotStop();return}store.set('rot',1);store.set('dir',1);if(dirOn)rotStart();else dirStart(true);say('מה שמולך נמצא למעלה במסך. לחיצה נוספת על "סיבוב" מחזירה את התוכנית למצב רגיל.')};

// gestures
const pt=new Map();let g0=null,vel=[0,0],lastT=0,tapT=0,tapTimer=0,down=null,anim=0;
const zoomAt=(x,y,f)=>{const X=V.x+x/V.s,Y=V.y+y/V.s;V.s*=f;const[w,h]=size(),F=full(),lo=Math.min(w/F.w,h/F.h)*.6;V.s=Math.max(lo,Math.min(3,V.s));V.x=X-x/V.s;V.y=Y-y/V.s;V.moved=true;clamp();draw()};
const grab=()=>{const a=[...pt.values()];g0=a.length>1?{x:(a[0][0]+a[1][0])/2,y:(a[0][1]+a[1][1])/2,d:Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1])}:a.length?{x:a[0][0],y:a[0][1],d:0}:null};
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture?.(e.pointerId);cancelAnimationFrame(anim);const P=un(e.clientX,e.clientY);pt.set(e.pointerId,P);grab();vel=[0,0];lastT=e.timeStamp;down=pt.size===1?[...P,e.timeStamp]:null});
cv.addEventListener('pointermove',e=>{if(!pt.has(e.pointerId)||!V)return;const o=g0,P=un(e.clientX,e.clientY);pt.set(e.pointerId,P);if(down&&Math.hypot(P[0]-down[0],P[1]-down[1])<7)return;down=null;grab();
  const dx=g0.x-o.x,dy=g0.y-o.y,dt=Math.max(1,e.timeStamp-lastT);lastT=e.timeStamp;V.x-=dx/V.s;V.y-=dy/V.s;V.moved=true;vel=[vel[0]*.6+dx/dt*.4,vel[1]*.6+dy/dt*.4];
  if(g0.d&&o.d)zoomAt(g0.x,g0.y,g0.d/o.d);else{clamp();draw()}});
const lift=e=>{if(!pt.delete(e.pointerId))return;grab();if(pt.size){vel=[0,0];return}
  if(down&&V&&e.type==='pointerup'&&e.timeStamp-down[2]<400){const[x,y]=down;down=null;if(e.timeStamp-tapT<320){clearTimeout(tapTimer);tapT=0;const from=V.s,F=fitRect(focus(V.sheet,V.n,V.zone)).s,to=from<F*2.2?2.6:0;if(to)glide(x,y,to);else{Object.assign(V,fitRect(focus(V.sheet,V.n,V.zone)));V.moved=false;draw()}}
    else{tapT=e.timeStamp;tapTimer=setTimeout(()=>$('view').classList.toggle('full'),330)}return}
  if(V&&e.timeStamp-lastT<60&&Math.hypot(...vel)>.15){let t=performance.now();const f=n=>{if(!V)return;const d=Math.min(40,n-t);t=n;V.x-=vel[0]*d/V.s;V.y-=vel[1]*d/V.s;const k=Math.pow(.995,d);vel=[vel[0]*k,vel[1]*k];clamp();draw();if(Math.hypot(...vel)>.03)anim=requestAnimationFrame(f)};anim=requestAnimationFrame(f)}};
cv.addEventListener('pointerup',lift);cv.addEventListener('pointercancel',lift);
function glide(x,y,f){let t0=0,done=1;const st=n=>{t0||=n;const q=Math.min(1,(n-t0)/180),want=Math.pow(f,q*(2-q));if(!V)return;zoomAt(x,y,want/done);done=want;if(q<1)anim=requestAnimationFrame(st)};anim=requestAnimationFrame(st)}
cv.addEventListener('wheel',e=>{e.preventDefault();if(V)zoomAt(...un(e.clientX,e.clientY),Math.exp(-e.deltaY*(e.ctrlKey?.01:.0016)))},{passive:false});
document.addEventListener('gesturestart',e=>e.preventDefault());

// ---------- offline copies (only where the app is installed from its own address)
const canOff='serviceWorker'in navigator&&!!self.caches&&document.querySelector('link[rel=manifest]');
const mb=L=>Math.round(L.reduce((a,s)=>a+s.z8,0)/1e6);
async function missing(L){const c=await caches.open('plans');const have=new Set((await c.keys()).map(r=>'p/'+decodeURI(r.url).split('/p/').pop()));return L.filter(s=>!have.has(purl(s)))}
let saving=false;if(canOff)navigator.serviceWorker.register('sw.js').catch(()=>{});
async function offUI(){
  if(!canOff||saving)return;const all=[...new Set(Object.keys(D.buildings).flatMap(sheetsOf))];
  for(const[b,L]of[['offAll',all],['offB',cur?sheetsOf(cur):[]]]){const m=L.length?await missing(L):[];$(b).hidden=!L.length;$(b).classList.toggle('ok',!m.length);$(b).disabled=!m.length;$(b).innerHTML=m.length?(b==='offAll'?'שמירת הכול':'שמירת הבניין')+`<br>${mb(m)} מ״ב`:'שמור בטלפון';$(b).onclick=()=>save(b,m)}
}
async function save(b,L){
  if(saving)return;saving=true;const c=await caches.open('plans'),tot=mb(L)||1;let done=0,bad=0;$(b).disabled=true;try{navigator.storage?.persist?.()}catch{}
  for(const s of L){$(b).innerHTML=`נשמר<br>${Math.round(done/1e6)} מתוך ${tot}`;try{await c.delete(`p/${s.id}.${FMT}`,{ignoreSearch:true});await c.add(purl(s));done+=s.z8}catch{if(++bad>2)break}}
  saving=false;await offUI();if(bad)$(b).innerHTML='נעצר<br>ללחוץ להמשך';
}

// ---------- routing
function route(){
  const h=decodeURIComponent(location.hash.slice(1)),m=h.match(/^b(\d\d)(?:-f(\w+)|-s-(.+))?$/);
  const ok=m&&D.buildings[m[1]];$('home').hidden=!!ok;$('bldg').hidden=!ok;
  if(!ok){closePanel();closeView();cur=null;drawRecent();offUI();return}
  if(cur!==m[1]||!$('floors').children.length||!m[3])drawBuilding(m[1]);
  if(m[3]){closePanel();openSheet(m[1],m[3],!!V)}else{closeView();if(m[2]&&D.types[D.buildings[m[1]].t])openPanel(m[2]);else closePanel()}
}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-go],[data-s],[data-z]');if(!b||b.disabled)return;
  if(b.dataset.go)go(b.dataset.go);else if(b.dataset.s)go(`b${cur}-s-${b.dataset.s}`,!$('view').hidden||!$('panel').hidden);else setZone(b.dataset.z)});
$('map').addEventListener('click',e=>{const n=mapHit(e);if(n)go('b'+n)});
$('map').addEventListener('keydown',e=>{const n=e.target.dataset?.n;if(n&&(e.key==='Enter'||e.key===' '))go('b'+n)});
$('floors').addEventListener('click',e=>{const k=e.target.closest('button')?.dataset.k;if(k)go(`b${cur}-f${k}`)});
$('strip').addEventListener('click',e=>{const t=D.types[D.buildings[cur].t],y=(e.clientY-$('strip').getBoundingClientRect().top)/$('strip').offsetHeight;const i=t.f.findIndex((f,i)=>y<=f.y&&y>(t.f[i+1]?.y??-1));go(`b${cur}-f${t.f[Math.max(0,i)].k}`)});
$('general').onclick=()=>go(`b${cur}-fall`);$('elev').onclick=()=>go(`b${cur}-fev`);$('bBack').onclick=()=>go('home',true);$('vBack').onclick=()=>go('b'+cur,true);
$('pX').onclick=$('shade').onclick=()=>go('b'+cur,true);$('vFit').onclick=()=>{if(V){Object.assign(V,fitRect(focus(V.sheet,V.n,V.zone)));V.moved=false;draw()}};
addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('view').hidden||!$('panel').hidden)go('b'+cur,true);else if(cur)go('home',true)}});
addEventListener('hashchange',route);
const ro=new ResizeObserver(()=>{layout();if(V){if(!V.moved)Object.assign(V,fitRect(focus(V.sheet,V.n,V.zone)));draw()}});
(async()=>{if(ENC){KEY=await idb(0).catch(()=>null);if(!KEY)await gate()}const r=await fetch(ENC?'data.json.enc':'data.json');return JSON.parse(await(await open_(await r.blob())).text())})().then(d=>{D=d;for(const s of d.sheets)by[s.id]=s;if($('site')){$('site').textContent=d.name;$('sub').textContent=d.sub}drawMap();route();ro.observe(document.body);ro.observe($('sec'))}).catch(()=>{$('recent').innerHTML='<p>האפליקציה לא נטענה. כדאי לבדוק את החיבור ולפתוח שוב.</p>'});
}
