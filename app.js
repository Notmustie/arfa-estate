/* ARFA estate app. Step 1: logins, map, plot editing, approvals, people. */
(async () => {
const STATUSES=[['Not recorded','--s-nr'],['Available','--s-av'],['Allocated','--s-al'],['Sold','--s-so'],['Reserved','--s-re'],['Disputed','--s-di'],['Not for allocation','--s-na']];
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').toLowerCase().replace(/\s+/g,' ').trim();
let BASE=null,PLOTS=[],BYID={},ROADS={},LISTS=null,REQ=[],PEOPLE={},ME=null,sel=-1,match=new Set(),listMode=false,isActive=false,mode='view',saving=false,api=null,loadedAt=0;
const cv=$('map'),ctx=cv.getContext('2d');
let view={s:1,tx:0,ty:0},W=0,H=0,dpr=1,col={};
const admin=()=>ME&&ME.role==='admin';
function readColors(){const cs=getComputedStyle(document.documentElement);for(const k of ['--water','--land','--road','--roadedge','--block','--plot','--open','--hl','--ink','--panel','--brown',...STATUSES.map(s=>s[1])])col[k]=cs.getPropertyValue(k).trim();
  // resolve light-dark() via a probe element
  const pr=document.createElement('span');document.body.appendChild(pr);for(const k in col){pr.style.color=`var(${k})`;col[k]=getComputedStyle(pr).color}pr.remove()}
function pathOf(rings){const p=new Path2D();for(const r of rings){r.forEach((pt,i)=>i?p.lineTo(pt[0],pt[1]):p.moveTo(pt[0],pt[1]));p.closePath()}return p}
function bbox(rings){let a=[1e9,1e9,-1e9,-1e9];for(const r of rings)for(const [x,y] of r){if(x<a[0])a[0]=x;if(y<a[1])a[1]=y;if(x>a[2])a[2]=x;if(y>a[3])a[3]=y}return a}
function pip(x,y,ring){let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [xi,yi]=ring[i],[xj,yj]=ring[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c}return c}
function centroid(ring){let a=0,cx=0,cy=0;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const f=ring[j][0]*ring[i][1]-ring[i][0]*ring[j][1];a+=f;cx+=(ring[j][0]+ring[i][0])*f;cy+=(ring[j][1]+ring[i][1])*f}a*=3;return a?[cx/a,cy/a]:ring[0]}
const roadLabel=r=>[r[1],r[0]].filter(Boolean).join(' – ');const roadName=id=>{const r=ROADS[id];return r?roadLabel([r.name,r.code]):''};
const statusOf=p=>p.status;let byStatus=false,fSt='';

function resize(){const r=cv.parentElement.getBoundingClientRect();if(!r.width)return;dpr=window.devicePixelRatio||1;W=r.width;H=r.height;cv.width=W*dpr;cv.height=H*dpr;draw()}
function fit(b,pad=30){const w=b[2]-b[0],h=b[3]-b[1];const s=Math.min((W-2*pad)/Math.max(w,1),(H-2*pad)/Math.max(h,1));view.s=Math.min(s,40);view.tx=W/2-view.s*(b[0]+w/2);view.ty=H/2+view.s*(b[1]+h/2);draw()}
const toWorld=(sx,sy)=>[(sx-view.tx)/view.s,-(sy-view.ty)/view.s];
let raf=0;function draw(){if(raf)return;raf=requestAnimationFrame(()=>{raf=0;render()})}
function render(){
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);if(!BASE)return;
  ctx.setTransform(dpr*view.s,0,0,-dpr*view.s,dpr*view.tx,dpr*view.ty);
  const px=1/view.s;
  ctx.fillStyle=col['--land'];ctx.strokeStyle=col['--ink'];ctx.lineWidth=2*px;for(const p of BASE._b){ctx.fill(p,'evenodd');ctx.stroke(p)}
  ctx.fillStyle=col['--open'];for(const p of BASE._o)ctx.fill(p,'evenodd');
  ctx.fillStyle=col['--road'];ctx.strokeStyle=col['--roadedge'];ctx.lineWidth=.6*px;for(const r of BASE.roads){ctx.fill(r._p,'evenodd')}
  ctx.fillStyle=col['--water'];for(const w of BASE._w)ctx.fill(w,'evenodd');ctx.save();ctx.strokeStyle=col['--water'];ctx.lineWidth=2.5*px;for(const w of BASE._wl)ctx.stroke(w);ctx.restore();
  const [wx0,wy1]=toWorld(0,0),[wx1,wy0]=toWorld(W,H);
  const any=match.size>0&&match.size<PLOTS.length;
  for(let i=0;i<PLOTS.length;i++){const p=PLOTS[i],b=p._bb;if(b[2]<wx0||b[0]>wx1||b[3]<wy0||b[1]>wy1)continue;
    const st=statusOf(p),on=byStatus||(fSt&&match.has(i)&&st!=='Not recorded');ctx.fillStyle=col[on?(STATUSES.find(s=>s[0]===st)||STATUSES[0])[1]:'--s-nr'];ctx.fill(p._p);
    if(any&&!on&&match.has(i)){ctx.save();ctx.globalAlpha=.45;ctx.fillStyle=col['--hl'];ctx.fill(p._p);ctx.restore()}
    ctx.strokeStyle=col['--plot'];ctx.lineWidth=.7*px;ctx.stroke(p._p)}
  ctx.strokeStyle=col['--block'];ctx.lineWidth=1.3*px;for(const b of BASE.blocks)ctx.stroke(b._p);
  if(BASE._f){ctx.save();ctx.strokeStyle=col['--brown'];ctx.lineWidth=2*px;ctx.setLineDash([6*px,4*px]);for(const f of BASE._f)ctx.stroke(f);ctx.restore()}
  if(sel>=0){const p=PLOTS[sel];ctx.fillStyle=col['--hl'];ctx.save();ctx.globalAlpha=.75;ctx.fill(p._p);ctx.restore();ctx.strokeStyle=col['--ink'];ctx.lineWidth=3*px;ctx.stroke(p._p)}
  if(listMode&&any){ctx.strokeStyle=col['--hl'];ctx.lineWidth=2.5*px;for(const i of match)if(i!==sel)ctx.stroke(PLOTS[i]._p);
    ctx.fillStyle=col['--hl'];ctx.strokeStyle=col['--panel'];ctx.lineWidth=1.5*px;for(const i of match){const p=PLOTS[i];if((p._bb[2]-p._bb[0])*view.s<16){ctx.beginPath();ctx.arc(p._c[0],p._c[1],6*px,0,7);ctx.fill();ctx.stroke()}}}
  // labels in screen space
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.textAlign='center';ctx.textBaseline='middle';
  const S=(x,y)=>[x*view.s+view.tx,-y*view.s+view.ty];
  if(view.s<1.2){ctx.font='600 11px Overpass,sans-serif';ctx.fillStyle=col['--block'];for(const b of BASE.blocks){const [x,y]=S(b._c[0],b._c[1]);if(x>0&&x<W&&y>0&&y<H)ctx.fillText(b._name||b.b,x,y)}}
  else{const big=view.s>3.2;ctx.font=`${big?600:400} ${big?12:10}px Overpass,sans-serif`;
    for(let i=0;i<PLOTS.length;i++){const p=PLOTS[i],[x,y]=S(p._c[0],p._c[1]);if(x<-40||x>W+40||y<-20||y>H+20)continue;
      const w=(p._bb[2]-p._bb[0])*view.s;if(w<26)continue;ctx.fillStyle=(i===sel)?col['--panel']:col['--ink'];ctx.fillText(big?(p.k||p.n):p.n,x,y);
      if(big&&p.ap&&view.s>5){ctx.font='400 10px Overpass,sans-serif';ctx.fillText(p.ap+' m²',x,y+13);ctx.font='600 12px Overpass,sans-serif'}}
    if(view.s>1.2){ctx.font='italic 600 11px Overpass,sans-serif';ctx.fillStyle=col['--brown'];for(const r of BASE.roads){const t=roadName(r.id);if(!t)continue;for(const l of r.l||[r._c]){const [x,y]=S(l[0],l[1]);if(x>0&&x<W&&y>0&&y<H)ctx.fillText(t,x,y)}}}}
}
function hit(sx,sy){const [x,y]=toWorld(sx,sy);for(let i=0;i<PLOTS.length;i++){const p=PLOTS[i],b=p._bb;if(x<b[0]||x>b[2]||y<b[1]||y>b[3])continue;if(pip(x,y,p.g[0]))return i}return -1}

// interaction
let drag=null,moved=false;const pts=new Map();
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.offsetX,e.offsetY]);drag={x:e.offsetX,y:e.offsetY,tx:view.tx,ty:view.ty};moved=false;cv.style.cursor='grabbing'});
cv.addEventListener('pointermove',e=>{
  if(pts.has(e.pointerId)){const prev=pts.get(e.pointerId);pts.set(e.pointerId,[e.offsetX,e.offsetY]);
    if(pts.size===2){const [a,b]=[...pts.values()];const d1=Math.hypot(a[0]-b[0],a[1]-b[1]);const other=[...pts.entries()].find(([k])=>k!==e.pointerId)[1];const d0=Math.hypot(prev[0]-other[0],prev[1]-other[1]);if(d0>0)zoomAt((a[0]+b[0])/2,(a[1]+b[1])/2,d1/d0);moved=true;return}
    if(drag){const dx=e.offsetX-drag.x,dy=e.offsetY-drag.y;if(Math.abs(dx)+Math.abs(dy)>4)moved=true;view.tx=drag.tx+dx;view.ty=drag.ty+dy;draw()}}
  else{const i=hit(e.offsetX,e.offsetY);const t=$('tip');if(i>=0){t.hidden=false;t.textContent=(PLOTS[i].k||'Plot '+PLOTS[i].n)+' · '+statusOf(PLOTS[i]);t.style.left=e.offsetX+'px';t.style.top=e.offsetY+'px'}else t.hidden=true}});
const up=e=>{pts.delete(e.pointerId);if(pts.size===0){if(drag&&!moved){const i=hit(e.offsetX,e.offsetY);select(i,false,true)}drag=null;cv.style.cursor='grab'}else{const [p]=pts.values();drag={x:p[0],y:p[1],tx:view.tx,ty:view.ty}}};
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',e=>{pts.delete(e.pointerId);drag=null});
cv.addEventListener('pointerleave',()=>{$('tip').hidden=true});
function zoomAt(sx,sy,f){const ns=Math.max(.05,Math.min(60,view.s*f));f=ns/view.s;view.tx=sx-(sx-view.tx)*f;view.ty=sy-(sy-view.ty)*f;view.s=ns;draw()}
cv.addEventListener('wheel',e=>{e.preventDefault();zoomAt(e.offsetX,e.offsetY,Math.exp(-e.deltaY*.0015))},{passive:false});
$('zin').onclick=()=>zoomAt(W/2,H/2,1.6);$('zout').onclick=()=>zoomAt(W/2,H/2,1/1.6);$('zfit').onclick=()=>fit(BASE._bbox);

// several plots at once: addresses or plot IDs split by commas, semicolons, tabs, new lines or spaces
const code=s=>norm(s).replace(/^["'(\[]+|["')\].]+$/g,'').replace(/[\s\u2010-\u2015_\/-]+/g,'-').replace(/^-|-$/g,'');
let IDX=null;
function plotIndex(){if(IDX)return IDX;IDX={full:new Map(),short:new Map()};
  const add=(m,k,i)=>{if(!k)return;if(!m.has(k))m.set(k,[]);if(!m.get(k).includes(i))m.get(k).push(i)};
  PLOTS.forEach((p,i)=>{add(IDX.full,code(p.pid),i);if(p.k)add(IDX.full,code(p.k),i);if(p.b)add(IDX.short,code(p.b+'-'+p.n),i)});return IDX}
function findPlots(t,fb,fr){const x=plotIndex(),c=code(t);if(!c)return [];
  if(x.full.has(c))return x.full.get(c);if(x.short.has(c))return x.short.get(c);
  if((fb||fr)&&!/-/.test(c)){const r=[];PLOTS.forEach((p,i)=>{if(code(p.n)===c&&(!fb||p.b===fb)&&(!fr||p._rids.includes(fr)))r.push(i)});return r}
  return []}
function readList(raw,fb,fr){
  const parts=raw.split(/[,;|\t\r\n]+/).map(t=>t.trim()).filter(Boolean),items=[];
  for(const t of parts){const w=t.split(/\s+/);
    if(w.length>1&&!findPlots(t,fb,fr).length&&w.some(z=>findPlots(z,fb,fr).length)&&w.every(z=>/\d/.test(z)))items.push(...w);else items.push(t)}
  if(items.length<2)return null;
  const found=new Set(),missing=[],several=[],seen=new Set();let repeats=0;
  for(const t of items){const c=code(t);if(seen.has(c)){repeats++;continue}seen.add(c);
    const f=findPlots(t,fb,fr);if(!f.length)missing.push(t);else{if(f.length>1)several.push(`${t} (${f.length} plots)`);f.forEach(i=>found.add(i))}}
  return found.size||items.every(t=>/\d/.test(t)&&!/\s/.test(t))?{found,missing,several,repeats}:null}
function applyFilters(noFit){
  const raw=$('q').value,L=readList(raw,$('fBlock').value,$('fRoad').value),q=L?'':norm(raw.replace(/[,;|]+/g,' ')),fb=$('fBlock').value,fr=$('fRoad').value,fs=$('fStatus').value,fu=$('fUse').value,fg=$('fGroup').value,mn=parseFloat($('fMin').value),mx=parseFloat($('fMax').value),rv=$('fReview').checked;
  match=new Set();
  (L?[...L.found]:PLOTS.map((_,i)=>i)).forEach(i=>{const p=PLOTS[i];
    if(fb&&p.b!==fb)return;if(fr&&!p._rids.includes(fr))return;if(fs&&statusOf(p)!==fs)return;
    if(fg&&(fg==='-'?p.group:p.group!==fg))return;if(fu==='*'&&!p.lu)return;if(fu&&fu!=='*'&&p.lu!==fu)return;
    const a=p.ap||p.ad;if(!isNaN(mn)&&a<mn)return;if(!isNaN(mx)&&a>mx)return;if(rv&&!p.rv)return;
    if(q){const hay=p._hay;
      const exact=norm(p.pid)===q||norm(p.k)===q||(norm(p.n)===q);const bk=q.match(/^(?:block|blk) (\S+)$/);if(bk?norm(p.b)!==bk[1]:!exact&&!q.split(' ').every(t=>hay.includes(t)))return}
    match.add(i)});
  const active=!!L||q||fb||fr||fs||fu||fg||!isNaN(mn)||!isNaN(mx)||rv;
  $('nRes').textContent=active?match.size:PLOTS.length;$('nResTxt').textContent=active?(match.size===1?'plot matches':'plots match'):'plots in the layout';
  if(!active)match=new Set(PLOTS.map((_,i)=>i));
  listMode=!!L;isActive=!!active;fSt=fs;legend();const m=$('qMsg');m.hidden=!L;
  if(L){const hid=L.found.size-match.size,out=[`${L.found.size} ${L.found.size===1?'plot':'plots'} found.`];
    if(L.missing.length)out.push(`Not found: ${L.missing.join(', ')}.`);if(L.several.length)out.push(`More than one plot fits: ${L.several.join(', ')}. Add the road code to pick one.`);
    if(L.repeats)out.push(`${L.repeats} repeated ${L.repeats===1?'entry':'entries'} skipped.`);if(hid)out.push(`${hid} hidden by the filters below.`);m.textContent=out.join(' ')}
  renderList(active);bulkButton();
  if(!noFit&&active&&match.size&&match.size<PLOTS.length){let b=[1e9,1e9,-1e9,-1e9];for(const i of match){const bb=PLOTS[i]._bb;b=[Math.min(b[0],bb[0]),Math.min(b[1],bb[1]),Math.max(b[2],bb[2]),Math.max(b[3],bb[3])]}fit(b,match.size===1?Math.min(W,H)*.36:60)}
  else draw();
  if(!noFit&&active&&match.size===1)select([...match][0],false);
}
function renderList(active){
  const ids=[...match].slice(0,300);
  $('list').innerHTML=active?ids.map(i=>{const p=PLOTS[i];return `<button type="button" role="listitem" data-i="${i}" aria-current="${i===sel}">${esc(p.k||('Plot '+p.n))}<span>${esc(p.pid)} · ${esc(statusOf(p))} · ${esc(p.ap||Math.round(p.ad))} m²</span></button>`}).join('')+(match.size>300?`<p class="note" style="padding:6px 8px">Showing the first 300. Download the CSV for all ${match.size}.</p>`:''):'<p class="note" style="padding:6px 8px">Search or pick a filter to list plots. Matching plots are highlighted on the map.</p>';
}
$('list').addEventListener('click',e=>{const b=e.target.closest('button[data-i]');if(b)select(+b.dataset.i,true)});
for(const id of ['q','fBlock','fRoad','fStatus','fUse','fGroup','fMin','fMax','fReview'])$(id).addEventListener(id==='q'||id==='fMin'||id==='fMax'?'input':'change',()=>{clearTimeout(applyFilters._t);applyFilters._t=setTimeout(()=>applyFilters(),180)});
$('clear').onclick=()=>{for(const id of ['q','fBlock','fRoad','fStatus','fUse','fGroup','fMin','fMax'])$(id).value='';$('fReview').checked=false;applyFilters();fit(BASE._bbox)};

// ---------- one plot, as the database gives it ----------
const money=n=>n==null?'':'₦'+Number(n).toLocaleString('en-US',{maximumFractionDigits:2});
const day=d=>d?new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'';
const when=d=>new Date(d).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
const areaOf=g=>{let t=0;g.forEach((r,k)=>{let a=0;for(let i=0,j=r.length-1;i<r.length;j=i++)a+=r[j][0]*r[i][1]-r[i][0]*r[j][1];t+=(k?-1:1)*Math.abs(a/2)});return Math.round(t*100)/100};
function shape(r){const g=r.outline||[[[0,0],[0,0],[0,0]]],p={raw:r,pid:r.plot_id,k:r.block?r.address:null,b:r.block,n:r.plot_no,lu:r.land_use,ap:r.area_m2==null?null:+r.area_m2,ad:areaOf(g),bc:r.beacons,d:r.sides||[],g,nt:r.note,rv:r.needs_review,status:r.status,owner:r.current_owner,phone:r.phone,group:r.plot_group,density:r.density};
  p._p=pathOf(g);p._bb=bbox(g);p._c=centroid(g[0]);dress(p);return p}
function dress(p){const rid=p.raw.road_id;p._road=roadName(rid);p._rids=[...new Set([rid,...(BASE.adj[p.pid]||[])])].filter(Boolean);p._also=p._rids.filter(x=>x!==rid).map(roadName).filter(Boolean);p.rd=p._rids.map(x=>[(ROADS[x]||{}).name,(ROADS[x]||{}).code]);
  const c=(ROADS[rid]||{}).code;p._hay=norm([p.pid,p.k,p.n,p.b,'block '+p.b,p.lu,p._road,c?'road '+c:'',p._also.join(' '),p.bc,p.owner,p.phone,p.group].join(' '))}
function nameBlocks(){for(const b of BASE.blocks){const n={};for(const p of PLOTS)if(p.b&&p._c[0]>b._bb[0]&&p._c[0]<b._bb[2]&&p._c[1]>b._bb[1]&&p._c[1]<b._bb[3]&&b.g.some(pg=>pip(p._c[0],p._c[1],pg[0])))n[p.b]=(n[p.b]||0)+1;const top=Object.entries(n).sort((x,y)=>y[1]-x[1])[0];b._name=top?top[0]:b.b}}
async function refreshPlots(ids){for(const r of await api.plotsById(ids)){const i=BYID[r.plot_id];if(i!=null)PLOTS[i]=shape(r)}IDX=null;nameBlocks();fillFilters();applyFilters(true)}

// ---------- plot panel ----------
const hint='<p class="note">Select a plot on the map or in the list to see its record.</p>';
const dirty=()=>{const f=$('editForm');return !!f&&Object.keys(readForm(f)).length>0};
function select(i,zoom,fromMap){
  if(saving)return;if(mode!=='view'&&dirty()){msg('You have changes that are not saved. Save or cancel them first.',true);return}
  mode='view';sel=i;draw();for(const b of $('list').querySelectorAll('button[data-i]'))b.setAttribute('aria-current',+b.dataset.i===i);
  if(i<0){$('detail').innerHTML=hint;return}
  const p=PLOTS[i];if(zoom){const b=p._bb,cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;view.s=Math.max(view.s,Math.min(8,Math.min(W,H)/((b[2]-b[0])*4)));view.tx=W/2-view.s*cx;view.ty=H/2+view.s*cy;draw()}
  renderDetail();if(fromMap&&innerWidth<=820)$('detail').scrollIntoView({behavior:'smooth',block:'start'})}
function renderDetail(){
  if(sel<0){$('detail').innerHTML=hint;return}const p=PLOTS[sel],r=p.raw;
  const row=(k,v)=>v?`<dt>${k}</dt><dd>${esc(v)}</dd>`:'';
  const dims=p.d.map(d=>`<tr><td>${esc(d[0]||'?')} → ${esc(d[1]||'?')}</td><td class="num">${d[2]!=null?esc(d[2]):'<span class="note">not labelled ('+esc(d[4])+')</span>'}</td><td class="num">${esc(d[3]||'')}</td></tr>`).join('');
  const wait=REQ.filter(q=>q.plot_id===p.pid&&q.state==='Waiting');
  $('detail').innerHTML=`<div class="card"><h2>${esc(p.k||'Plot '+p.n)}</h2><p style="margin:4px 0"><span class="pill" style="background:var(${(STATUSES.find(s=>s[0]===p.status)||STATUSES[0])[1]})">${esc(p.status)}</span></p>
   ${wait.map(q=>`<div class="flag">Waiting for approval: ${changeText(q.changes)}</div>`).join('')}
   ${r.disputed?`<div class="flag">Disputed: ${esc(r.dispute_reason)}</div>`:''}
   <div class="row" style="margin:8px 0"><button class="primary" type="button" id="bEdit">${admin()?'Edit plot':'Ask for a change'}</button><button type="button" id="dlOne">Download report (PDF)</button></div>
   <dl class="facts">${row('Plot ID',p.pid)}${row('Block',p.b||'not assigned')}${row('Plot no.',p.n)}${row('Road',p._road||'not assigned')}${row('Also adjoins',p._also.join(', '))}
   <dt>Area</dt><dd>${p.ap?'<b>'+esc(p.ap.toLocaleString('en-US'))+' m²</b>':'not labelled on the survey drawing'}</dd>${row('Density',p.density)}${row('Group',p.group||'not recorded')}${row('Land use',p.lu)}${row('Reserved for',r.reserved_for)}${row('Beacons',p.bc||'none found')}${row('Note',p.nt)}</dl>
   ${p.rv?`<div class="flag">Needs review: ${esc(p.rv)}</div>`:''}
   <h3>Owner</h3><dl class="facts">${row('Current owner',p.owner||'none recorded')}${p.owner?row('Phone',p.phone||'not recorded'):''}${row('Owner since',p.owner?day(r.owner_since)||'date not recorded':'')}${row('Price',money(r.agreed_price))}${p.owner&&(r.agreed_price!=null||+r.paid)?row('Paid',money(r.paid)):''}${r.balance!=null?row('Balance',money(r.balance)):''}</dl>
   <details id="dPast"><summary>Past owners and payments</summary><div class="note">Loading…</div></details>
   <details><summary>Dimensions and beacons</summary><div class="tablewrap"><table><thead><tr><th>Side (beacons)</th><th>Length m</th><th>Bearing</th></tr></thead><tbody>${dims}</tbody></table></div><p class="note">Area, lengths and bearings are the ones labelled on the survey drawing. Lengths in brackets are measured from the map where the drawing has no label.</p></details>
   ${r.sheet_history?`<details><summary>From the 2026 master table</summary>${r.sheet_history.split(' | ').map(t=>`<p class="note" style="margin:4px 0;overflow-wrap:anywhere">${esc(t)}</p>`).join('')}</details>`:''}
   ${admin()?'<details id="dHist"><summary>Changes made to this plot</summary><div class="note">Loading…</div></details>':''}</div>`;
  $('bEdit').onclick=()=>openEdit([p.pid]);$('dlOne').onclick=()=>dlReport([p]);
  once($('dPast'),async el=>{const [c,t]=await Promise.all([api.chain([p.pid]),api.payments(p.pid)]);c.sort((a,b)=>(a.start_date||'').localeCompare(b.start_date||'')||a.ownership_id-b.ownership_id);
    el.innerHTML=(c.length?`<ol class="hist">${c.map(x=>`<li>${esc(x.owners)} · ${esc(x.acquired)} · ${x.start_date?day(x.start_date):'date not recorded'}${x.end_date?' to '+day(x.end_date):' · current'}</li>`).join('')}</ol>`:'<p>No owners recorded.</p>')+(t.length?`<div class="tablewrap"><table><thead><tr><th>Date</th><th>Type</th><th>Amount</th></tr></thead><tbody>${t.map(x=>`<tr><td>${day(x.paid_on)||'not recorded'}</td><td>${esc(x.kind)}${x.cancelled_at?' (cancelled)':''}</td><td class="num">${money(x.amount)}</td></tr>`).join('')}</tbody></table></div>`:'<p>No payments recorded.</p>')});
  if(admin())once($('dHist'),async el=>{const h=(await api.history(p.pid)).filter(x=>x.after);el.innerHTML=h.length?`<ul class="hist">${h.map(x=>`<li>${when(x.at)} · ${esc(who(x.who))} · ${changeText(x.after,x.before)}</li>`).join('')}</ul>`:'<p>No changes yet.</p>'})}
function once(d,f){d.addEventListener('toggle',()=>{if(!d.open||d._done)return;d._done=true;const el=d.querySelector('div');f(el).catch(e=>{d._done=false;el.textContent='Could not load this. '+say(e)})})}
const who=id=>id?(PEOPLE[id]&&PEOPLE[id].full_name)||(ME&&id===ME.id&&ME.full_name)||'Someone':'Loaded with the data';

// ---------- editing ----------
const LABEL={plot_no:'Plot number',block:'Block',road_id:'Road',plot_group:'Group',density_override:'Density',land_use:'Land use',note:'Note',reserved_for:'Reserved for',for_sale:'For sale',disputed:'Disputed',dispute_reason:'Reason for dispute',needs_review:'Needs review'};
const show=(k,v)=>k==='road_id'?roadName(v)||'none':k==='density_override'&&!v?'set by block':typeof v==='boolean'?(v?'yes':'no'):v==null||v===''?'none':String(v);
const changeText=(a,b)=>Object.keys(a).filter(k=>LABEL[k]).map(k=>`${esc(LABEL[k])}${b?' '+esc(show(k,b[k])):''} → ${esc(show(k,a[k]))}`).join('; ');
let editIds=[];
function openEdit(ids){
  if(mode!=='view'&&dirty()){msg('You have changes that are not saved. Save or cancel them first.',true);return}
  $('msg').hidden=true;editIds=ids;const many=ids.length>1,A=admin(),p=PLOTS[BYID[ids[0]]],r=p.raw,keep='<option value="~">Keep as it is</option>';mode='edit';
  const opt=(v,t,cur)=>`<option value="${esc(v)}"${!many&&(cur??'')===v?' selected':''}>${esc(t)}</option>`;
  const pick=(k,opts,none)=>`<div><label for="e_${k}">${LABEL[k]}</label><select id="e_${k}" name="${k}">${many?keep:''}${opt('',none,r[k])}${opts.map(o=>opt(o[0],o[1],r[k])).join('')}</select></div>`;
  const text=(k,ph='')=>`<div><label for="e_${k}">${LABEL[k]}</label><input type="text" id="e_${k}" name="${k}" maxlength="200" autocomplete="off" value="${many?'':esc(r[k]??'')}" placeholder="${many?'Leave empty to keep as it is':ph}"></div>`;
  const tick=(k,t)=>`<label class="check"><input type="checkbox" name="${k}"${r[k]?' checked':''}> ${t}</label>`;
  const blocks=LISTS.blocks.map(b=>b.code).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})),roads=Object.values(ROADS).map(x=>[x.id,roadName(x.id)]).sort((a,b)=>a[1].localeCompare(b[1]));
  $('detail').innerHTML=`<div class="card"><h2>${many?ids.length+' plots':esc(p.k||'Plot '+p.n)}</h2><p class="note">${many?esc(ids.slice(0,12).map(i=>PLOTS[BYID[i]].k||i).join(', '))+(ids.length>12?' and '+(ids.length-12)+' more':''):esc(p.pid)+' · the plot ID never changes'}</p>
   <form id="editForm" class="form"><fieldset id="eAll">
   <div class="grid2">${pick('block',blocks.map(b=>[b,b]),'No block')}${many?pick('plot_group',LISTS.groups.map(g=>[g,g]),'Not recorded'):text('plot_no')}</div>
   ${pick('road_id',roads,'No road')}
   <div class="grid2">${many?'':pick('plot_group',LISTS.groups.map(g=>[g,g]),'Not recorded')}${pick('density_override',LISTS.bands.map(g=>[g,g]),'Set by block')}${many?text('land_use'):''}</div>
   ${many?'':text('land_use')}
   ${many?'':`<div><label for="e_note">Note</label><textarea id="e_note" name="note" maxlength="1000">${esc(r.note??'')}</textarea></div>`}
   ${A&&!many?`${text('reserved_for','Who is it held for?')}${tick('for_sale','For sale (shows as Available when it has no owner)')}${tick('disputed','Disputed')}<div id="eDis">${text('dispute_reason')}</div>${r.needs_review?`<label class="check"><input type="checkbox" name="_reviewed"> Reviewed: clear “${esc(r.needs_review)}”</label>`:''}`:''}
   ${A?'':`<div><label for="e_reason">Why should this change? An admin will read this.</label><textarea id="e_reason" maxlength="500" placeholder="Beacon plate on site says 70"></textarea></div>`}
   <div class="preview" id="ePrev"></div><p class="err" id="eErr" role="alert"></p>
   <div class="row"><button class="primary" id="eSave" type="submit">${A?(many?`Save ${ids.length} plots`:'Save changes'):'Send for approval'}</button><button type="button" id="eCancel">Cancel</button></div></fieldset></form></div>`;
  const f=$('editForm');f.oninput=()=>preview(f);f.onsubmit=e=>{e.preventDefault();saveEdit(f)};$('eCancel').onclick=()=>{mode='view';renderDetail();draw()};preview(f);$('detail').scrollIntoView({block:'nearest'})}
function readForm(f){const many=editIds.length>1,r=many?null:PLOTS[BYID[editIds[0]]].raw,out={};
  for(const el of f.elements){const k=el.name;if(!k)continue;if(k==='_reviewed'){if(el.checked)out.needs_review=null;continue}
    if(el.type==='checkbox'){if(el.checked!==!!r[k])out[k]=el.checked;continue}
    const v=el.value.replace(/[ \t]+/g,' ').trim();if(many){if(v==='~'||(el.type==='text'&&!v))continue;out[k]=v||null}else if((v||null)!==(r[k]||null))out[k]=v||null}
  if(!many){if(out.disputed===false&&r.dispute_reason)out.dispute_reason=null}
  return out}
const newAddress=(p,ch)=>{const r={...p.raw,...ch};return r.block?[r.block,(ROADS[r.road_id]||{}).code,r.plot_no].filter(Boolean).join('-'):null};
function clashes(ch){if(!('block' in ch||'road_id' in ch||'plot_no' in ch))return [];const E=new Set(editIds),seen=new Map();for(const p of PLOTS)if(p.k&&!E.has(p.pid))seen.set(p.k.toUpperCase(),p.pid);
  const bad=[];for(const i of editIds){const a=newAddress(PLOTS[BYID[i]],ch);if(!a)continue;const u=a.toUpperCase();if(seen.has(u))bad.push(`${a} is already ${seen.get(u)}`);else seen.set(u,i)}return bad}
function preview(f){const ch=readForm(f),n=Object.keys(ch).length,bad=clashes(ch),many=editIds.length>1,dis=f.elements.disputed;
  if($('eDis'))$('eDis').hidden=!dis.checked;
  let t=n?'':'Nothing changed yet.';
  if(n&&('block' in ch||'road_id' in ch||'plot_no' in ch)){const L=editIds.slice(0,6).map(i=>{const p=PLOTS[BYID[i]];return `${esc(p.k||'no address')} → <b>${esc(newAddress(p,ch)||'no address')}</b>`});t=(many?'New addresses: <br>':'New address: ')+L.join('<br>')+(editIds.length>6?`<br>and ${editIds.length-6} more`:'');const o=Object.fromEntries(Object.entries(ch).filter(([k])=>!['block','road_id','plot_no'].includes(k)));if(Object.keys(o).length)t+='<br>'+changeText(o,many?null:PLOTS[BYID[editIds[0]]].raw)}
  else if(n)t=many?`Changes ${editIds.length} plots: ${changeText(ch)}`:changeText(ch,PLOTS[BYID[editIds[0]]].raw);
  $('ePrev').innerHTML=t;$('eErr').textContent=bad.length?`Two plots can't have the same address: ${bad.slice(0,5).join(', ')}${bad.length>5?` and ${bad.length-5} more`:''}.`:'';$('eSave').disabled=!n||bad.length>0}
async function saveEdit(f){const ch=readForm(f),many=editIds.length>1;if(!Object.keys(ch).length)return;const err=t=>{$('eErr').textContent=t};
  if('plot_no' in ch&&!ch.plot_no)return err('A plot needs a number.');
  if(f.elements.disputed&&f.elements.disputed.checked&&!f.elements.dispute_reason.value.trim())return err('Write the reason for the dispute.');
  const why=$('e_reason')&&$('e_reason').value.trim();if(!admin()&&!why)return err('Write why this should change.');
  saving=true;$('eAll').disabled=true;const ids=editIds;
  try{if(admin()){await api.save(ids,ch);saving=false;mode='view';await refreshPlots(ids);msg(many?`${ids.length} plots saved.`:`${PLOTS[BYID[ids[0]]].k||ids[0]} saved.`)}
    else{await api.ask(ids[0],ch,why);saving=false;mode='view';await loadRequests();msg('Sent. An admin will approve or reject it.')}
    renderDetail()}
  catch(e){saving=false;if(mode==='view'){renderDetail();msg('Saved, but the map could not refresh. Reload the page.',true)}else{$('eAll').disabled=false;err(say(e))}}}
function bulkButton(){const n=isActive?match.size:0,b=$('bBulk');b.hidden=!admin()||n<2;b.disabled=n>500;b.textContent=n>500?`Edit all (500 at most)`:`Edit these ${n} plots`}
$('bBulk').onclick=()=>openEdit([...match].map(i=>PLOTS[i].pid));

// ---------- approvals ----------
async function loadRequests(){REQ=await api.requests();const n=REQ.filter(q=>q.state==='Waiting').length;$('nReq').textContent=n;$('nReq').hidden=!n}
function renderRequests(){const A=admin(),card=q=>{const p=PLOTS[BYID[q.plot_id]],w=q.state==='Waiting';return `<div class="item" data-q="${q.id}"><p><b>${esc(p?p.k||'Plot '+p.n:q.plot_id)}</b> <span class="note">${esc(q.plot_id)} · asked by ${esc(who(q.asked_by))} · ${when(q.asked_at)}</span></p>
    <dl class="chg">${Object.keys(q.changes).map(k=>`<dt>${esc(LABEL[k]||k)}</dt><dd>${w&&p?`<s>${esc(show(k,p.raw[k]))}</s> → `:''}<b>${esc(show(k,q.changes[k]))}</b></dd>`).join('')}<dt>Reason</dt><dd>${esc(q.reason)}</dd></dl>
    ${w?(A?`<div><label for="dn${q.id}">Note to the person who asked (optional)</label><input type="text" id="dn${q.id}" maxlength="300"></div><p class="err" role="alert"></p><div class="row"><button class="primary" data-do="yes">Approve</button><button data-do="no">Reject</button><button data-do="map">See on map</button></div>`:'<p class="note">Waiting for an admin.</p>')
      :`<p><span class="pill">${esc(q.state)}</span> <span class="note">${esc(q.decided_by?(A||q.decided_by===ME.id?who(q.decided_by):'by an admin'):'')} ${q.decided_at?'· '+when(q.decided_at):''}</span></p>${q.decision_note?`<p>${esc(q.decision_note)}</p>`:''}`}</div>`};
  const w=REQ.filter(q=>q.state==='Waiting').reverse(),d=REQ.filter(q=>q.state!=='Waiting').slice(0,50);
  $('pApprovals').innerHTML=`<h2>${A?'Changes to approve':'Changes you asked for'}</h2>${w.length?w.map(card).join(''):`<p class="note">${A?'Nothing is waiting for a decision.':'Nothing is waiting. To ask for a change, open a plot on the map.'}</p>`}${d.length?'<h3>Decided</h3>'+d.map(card).join(''):''}`}
$('pApprovals').addEventListener('click',async e=>{const b=e.target.closest('button[data-do]');if(!b)return;const it=b.closest('.item'),id=+it.dataset.q,q=REQ.find(x=>x.id===id);
  if(b.dataset.do==='map'){go('map');select(BYID[q.plot_id],true);return}
  for(const x of it.querySelectorAll('button'))x.disabled=true;
  try{await api.decide(id,b.dataset.do==='yes',it.querySelector('input').value.trim());if(b.dataset.do==='yes'){await refreshPlots([q.plot_id]);if(mode==='view')renderDetail()}await loadRequests();renderRequests();msg(b.dataset.do==='yes'?'Approved and saved.':'Rejected.')}
  catch(x){it.querySelector('.err').textContent=say(x);for(const y of it.querySelectorAll('button'))y.disabled=false}});

// ---------- people ----------
async function loadPeople(){if(!admin())return;PEOPLE=Object.fromEntries((await api.people()).map(p=>[p.id,p]))}
function renderPeople(){const L=Object.values(PEOPLE).sort((a,b)=>a.active-b.active||a.full_name.localeCompare(b.full_name));
  $('pPeople').innerHTML=`<h2>People</h2><p class="note">New accounts stay off until an admin switches them on. Admins can change anything. Employees can look, print and ask for changes.</p>${L.map(p=>`<div class="item" data-p="${esc(p.id)}"><p><b>${esc(p.full_name||'No name')}</b>${p.id===ME.id?' (you)':''} <span class="note">${esc(p.email||'')}</span></p><p><span class="pill">${p.active?(p.role==='admin'?'Admin':'Employee'):'Switched off'}</span></p><p class="err" role="alert"></p>
    <div class="row">${p.active?`<button data-do="role">${p.role==='admin'?'Make employee':'Make admin'}</button><button data-do="off">Switch off</button>`:'<button class="primary" data-do="on">Switch on as employee</button>'}</div></div>`).join('')}`}
$('pPeople').addEventListener('click',async e=>{const b=e.target.closest('button[data-do]');if(!b)return;const it=b.closest('.item'),p=PEOPLE[it.dataset.p],d=b.dataset.do;for(const x of it.querySelectorAll('button'))x.disabled=true;
  try{await api.setPerson(p.id,d==='on'?{active:true,role:'employee'}:d==='off'?{active:false}:{role:p.role==='admin'?'employee':'admin'});
    if(p.id===ME.id){start(ME.id);return}await loadPeople();renderPeople();msg('Saved.')}
  catch(x){it.querySelector('.err').textContent=say(x);for(const y of it.querySelectorAll('button'))y.disabled=false}});

// ---------- downloads ----------
async function saveFile(filename,data,type){if(window.claude&&claude.use){const d=await claude.use('downloads');if(!d)throw new Error('Downloads are not available in this view');return d.save({filename,data})}
  const u=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type})),a=document.createElement('a');a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)}
const csvCell=v=>{v=v==null?'':String(v);if(/^[=+\-@\t\r]/.test(v))v="'"+v;return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
$('dlCsv').onclick=async()=>{const L=isActive?[...match].map(i=>PLOTS[i]):PLOTS;if(!L.length)return msg('No plots to download.');const A=admin();
  const head=['plot_id','plot_address','block','road','plot_no','area_m2','density','group','land_use','status',...(A?['owner','phone','price','paid','balance']:[]),'beacons','dimensions','note','needs_review'];
  const rows=L.map(p=>[p.pid,p.k,p.b,p._road,p.n,p.ap,p.density,p.group,p.lu,p.status,...(A?[p.owner,p.phone,p.raw.agreed_price,p.raw.paid,p.raw.balance]:[]),p.bc,p.d.map(d=>`${d[0]||'?'}-${d[1]||'?'} ${d[2]??d[4]}m ${d[3]||''}`.trim()).join(' | '),p.nt,p.rv].map(csvCell).join(','));
  try{await saveFile('ARFA_plots.csv','\ufeff'+head.join(',')+'\n'+rows.join('\n'),'text/csv');msg('CSV saved.')}catch(e){msg(e&&e.code==='declined'?'Download cancelled.':'Could not download the CSV.',true)}};
let pdfReady=null;const loadJs=u=>new Promise((ok,no)=>{const e=document.createElement('script');e.src=u;e.onload=ok;e.onerror=()=>{e.remove();no(new Error(u))};document.head.appendChild(e)});
async function dlReport(list){if(!list.length)return msg('No plots to put in a report.');if(list.length>100)return msg(`A report holds up to 100 plots and this is ${list.length}. Search for the plots you need first.`,true);
  try{msg('Making the report…');pdfReady=pdfReady||loadJs('jspdf.umd.min.js').then(()=>loadJs('report.js'));await pdfReady}catch(_){pdfReady=null;return msg('Could not load the report tool. Try again.',true)}
  try{const chain=await api.chain(list.map(p=>p.pid)),past={};for(const c of chain.sort((a,b)=>a.ownership_id-b.ownership_id))if(c.end_date)(past[c.plot_id]=past[c.plot_id]||[]).push(`${c.owners} (to ${day(c.end_date)})`);
    const rec={};for(const p of list){const r=p.raw;rec[p.pid]={owner:p.owner,rows:[['Current owner',p.owner||'None recorded'],['Phone',p.owner?p.phone||'Not recorded':''],['Owner since',p.owner?day(r.owner_since)||'Date not recorded':''],['Price',r.agreed_price!=null?money(r.agreed_price):''],['Paid',p.owner&&(r.agreed_price!=null||+r.paid)?money(r.paid):''],['Balance',r.balance!=null?money(r.balance):''],['Past owners',(past[p.pid]||[]).join(', ')]]}}
    const L=list.slice();L._all=PLOTS;L._by=ME.full_name;const base={...BASE,blocks:BASE.blocks.map(b=>({...b,b:b._name||b.b})),roads:BASE.roads.map(r=>({...r,n:(ROADS[r.id]||{}).name,c:(ROADS[r.id]||{}).code}))};
    const d=ARFAReport.build({plots:L,rec,status:statusOf,base,road:roadLabel,filters:L.length>1?$('q').value.replace(/\s+/g,' ').trim():''}),one=L[0];
    await saveFile(L.length===1?`${one.pid}_${one.k||'plot_'+one.n}_report.pdf`:`ARFA_report_${L.length}_plots.pdf`,d.output('blob'));api.logReport(L.map(p=>p.pid)).catch(()=>{});msg('Report saved.')}
  catch(e){console.error(e);msg(e&&e.code==='declined'?'Download cancelled.':'Could not make the report.',true)}}
$('dlPdf').onclick=()=>dlReport(isActive?[...match].map(i=>PLOTS[i]):sel>=0?[PLOTS[sel]]:PLOTS);
function legend(){const L=byStatus?STATUSES:fSt?STATUSES.filter(s=>s[0]===fSt&&s[0]!=='Not recorded'):[],e=$('legend');e.classList.toggle('on',L.length>0);
  e.innerHTML=L.map(s=>`<span><i style="background:var(${s[1]})"></i>${s[0]}</span>`).join('')+(isActive&&!(fSt&&fSt!=='Not recorded')&&!byStatus?'<span><i style="background:var(--hl);opacity:.6"></i>Search match</span>':'')+(isActive&&byStatus?'<span><i style="border:2px solid var(--hl)"></i>Search match</span>':'')+'<span><i style="background:var(--water)"></i>Waterway</span>'}
$('fColor').onchange=()=>{byStatus=$('fColor').checked;legend();draw()};legend();

// ---------- screens ----------
const msg=(t,bad)=>{const m=$('msg');m.textContent=t;m.className='toast'+(bad?' bad':'');m.hidden=false;clearTimeout(msg._t);msg._t=setTimeout(()=>{m.hidden=true},bad?7000:4000)};
const say=e=>{const t=(e&&(e.message||e.error_description))||'Something went wrong.';if(/failed to fetch|networkerror|load failed/i.test(t))return 'No connection. Check the internet and try again.';if(/invalid login/i.test(t))return 'Wrong email or password.';if(/already registered/i.test(t))return 'There is already an account with this email.';if(/row-level security|permission denied/i.test(t))return 'Your account is not allowed to do this.';if(/dispute/i.test(t)&&/constraint/i.test(t))return 'Write the reason for the dispute.';return /[.!?]$/.test(t)?t:t+'.'};
function go(p){for(const x of ['map','approvals','people'])$('p'+x[0].toUpperCase()+x.slice(1)).hidden=x!==p;for(const b of $('nav').children)b.dataset.p===p?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current');if(p==='map')resize();
  if(p==='approvals'){renderRequests();loadRequests().then(renderRequests).catch(()=>{})}if(p==='people'){renderPeople();loadPeople().then(renderPeople).catch(e=>msg(say(e),true))}}
$('nav').onclick=e=>{const b=e.target.closest('button');if(b)go(b.dataset.p)};
function gate(html){document.body.classList.toggle('out',!ME);$('main').hidden=true;$('gate').hidden=false;$('gate').innerHTML=html}
const sample=()=>api.demo;
function signInForm(up){const D=sample();gate(`<div class="login"><div class="brand"><canvas id="gArt" aria-hidden="true"></canvas><div><p class="big">ARFA estate</p><p>Plots, owners and payments of the ARFA Eco Neighbourhood layout.</p></div></div>
  <form><h2>${up?'Ask for an account':'Sign in'}</h2>${up?'<p class="note">An admin switches your account on before you can use it.</p><div><label for="gName">Full name</label><input type="text" id="gName" required maxlength="80" autocomplete="name"></div>':''}
  ${D&&!up?'<div><p class="note" style="margin:0 0 6px">This is the try-out. Pick who to sign in as:</p><div class="row"><button type="button" data-as="admin@example.com">Admin</button><button type="button" data-as="employee@example.com">Employee</button><button type="button" data-as="new@example.com">New person</button></div></div>':''}
  <div><label for="gMail">Email</label><input type="email" id="gMail" required autocomplete="username" ${D&&!up?'value="admin@example.com"':''}></div><div><label for="gPw">Password${up&&!D?' (at least 8 characters)':D?' (filled in for you; don’t type a real one)':''}</label><input type="password" id="gPw" required ${D?'readonly value="try-out-only"':''} ${up?'minlength="8"':''} autocomplete="${D?'off':(up?'new':'current')+'-password'}"></div>
  ${D?'':'<label class="check"><input type="checkbox" id="gShow"> Show password</label>'}
  <p class="err" role="alert"></p><button class="primary" type="submit">${up?'Create account':'Sign in'}</button><button type="button" class="link">${up?'I already have an account':'Ask for an account'}</button>${up?'':'<p class="note">Forgot your password? Ask an admin.</p>'}</form></div>`);
  const f=$('gate').querySelector('form'),b=f.querySelector('.primary');f.querySelector('.link').onclick=()=>signInForm(!up);if($('gShow'))$('gShow').onchange=()=>{$('gPw').type=$('gShow').checked?'text':'password'};
  for(const x of f.querySelectorAll('[data-as]'))x.onclick=()=>{$('gMail').value=x.dataset.as;f.requestSubmit()};
  loginArt();
  f.onsubmit=async e=>{e.preventDefault();if(b.disabled)return;b.disabled=true;f.querySelector('.err').textContent='';try{if(up){const inNow=await api.signUp($('gName').value.trim(),$('gMail').value.trim(),$('gPw').value);if(!inNow)gate('<div class="box"><h2>Check your email</h2><p>Open the link we sent you, then come back and sign in.</p></div>')}else await api.signIn($('gMail').value.trim(),$('gPw').value)}catch(x){f.querySelector('.err').textContent=say(x);b.disabled=false}}}
// the layout's roads, drawn behind the name on the sign-in page
let artData=null;
async function loginArt(){try{artData=artData||await fetch('base.json').then(r=>r.json())}catch(_){return}const c=$('gArt');if(!c)return;const R=c.parentElement.getBoundingClientRect(),q=devicePixelRatio||1;c.width=R.width*q;c.height=R.height*q;
  const bb=bbox(artData.boundary.flat()),s=Math.max(R.width/(bb[2]-bb[0]),R.height/(bb[3]-bb[1]))*.92,g=c.getContext('2d');g.setTransform(s*q,0,0,-s*q,q*(R.width/2-s*(bb[0]+bb[2])/2),q*(R.height/2+s*(bb[1]+bb[3])/2));g.fillStyle='rgba(255,255,255,.13)';for(const r of artData.roads)g.fill(pathOf(r.g.flat()),'evenodd')}
function fillFilters(){const keep=(id,first,opts)=>{const s=$(id),v=s.value;s.innerHTML=first+opts.map(o=>`<option value="${esc(o[0])}">${esc(o[1])}</option>`).join('');s.value=v;if(s.selectedIndex<0)s.value=''};
  const b=[...new Set(PLOTS.map(x=>x.b).filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})),r=[...new Set(PLOTS.flatMap(x=>x._rids))].map(x=>[x,roadName(x)]).sort((a,b)=>a[1].localeCompare(b[1])),u=[...new Set(PLOTS.map(x=>x.lu).filter(Boolean))].sort();
  keep('fBlock','<option value="">All blocks</option>',b.map(x=>[x,x]));keep('fRoad','<option value="">All roads</option>',r);keep('fUse','<option value="">Any</option><option value="*">Has a land use</option>',u.map(x=>[x,x]));keep('fStatus','<option value="">Any status</option>',STATUSES.map(s=>[s[0],s[0]]));keep('fGroup','<option value="">Any group</option><option value="-">Not recorded</option>',LISTS.groups.map(g=>[g,g]));
  $('sub').textContent=`${PLOTS.length.toLocaleString()} plots, ${b.length} blocks`}
async function loadAll(first){const [b,l,rows]=await Promise.all([BASE||fetch('base.json').then(r=>r.json()),api.lists(),api.plots()]);
  if(!BASE){const line=r=>{const p=new Path2D();r.forEach((pt,i)=>i?p.lineTo(pt[0],pt[1]):p.moveTo(pt[0],pt[1]));return p};BASE=b;b._b=b.boundary.map(pathOf);b._w=(b.water||[]).flat().map(pathOf);b._wl=(b.waterlines||[]).map(line);b._f=(b.fences||[]).map(line);b._o=b.open.flat().map(pathOf);b._bbox=bbox(b.boundary.flat());
    for(const r of b.roads){r._p=pathOf(r.g.flat());r._c=centroid(r.g[0][0])}for(const x of b.blocks){x._p=pathOf(x.g.flat());x._bb=bbox(x.g.map(g=>g[0]));x._c=centroid(x.g.reduce((m,pg)=>pg[0].length>m[0].length?pg:m,x.g[0])[0])}}
  const cur=sel>=0?PLOTS[sel].pid:null;LISTS=l;ROADS=Object.fromEntries(l.roads.map(r=>[r.id,r]));PLOTS=rows.map(shape);BYID=Object.fromEntries(PLOTS.map((p,i)=>[p.pid,i]));IDX=null;sel=cur!=null&&BYID[cur]!=null?BYID[cur]:-1;nameBlocks();fillFilters();loadedAt=Date.now();
  await Promise.all([loadRequests(),loadPeople()])}
let run=0;
async function start(id){const my=++run;try{gate('<p class="note">Loading…</p>');ME=await api.me(id);if(my!==run)return;
    if(!ME||!ME.active){gate(`<div class="box"><h2>Waiting for an admin</h2><p>Your account${ME&&ME.full_name?', '+esc(ME.full_name)+',':''} is not switched on yet. Ask an admin to switch it on, then try again.</p><button class="primary" id="gAgain">Try again</button><button class="link" id="gOut">Sign out</button></div>`);$('gAgain').onclick=()=>start(id);$('gOut').onclick=()=>api.signOut();return}
    await loadAll();if(my!==run)return;document.body.classList.remove('out');$('gate').hidden=true;$('main').hidden=false;$('nav').hidden=false;$('whoBox').hidden=false;$('meName').textContent=`${ME.full_name||ME.email||''} · ${admin()?'Admin':'Employee'}`;$('navPeople').hidden=!admin();$('navReq').firstChild.textContent=admin()?'Approvals':'My requests';
    mode='view';readColors();go('map');fit(BASE._bbox);applyFilters(true);renderDetail()}
  catch(e){if(my!==run)return;console.error(e);gate(`<div class="box"><h2>Could not load the estate</h2><p>${esc(say(e))}</p><button class="primary" id="gAgain">Try again</button><button class="link" id="gOut">Sign out</button></div>`);$('gAgain').onclick=()=>start(id);$('gOut').onclick=()=>api.signOut()}}
function reset(){run++;$('msg').hidden=true;ME=null;PLOTS=[];BYID={};REQ=[];PEOPLE={};sel=-1;mode='view';match=new Set();$('q').value='';$('fColor').checked=byStatus=false;$('fStatus').value='';$('list').innerHTML='';$('detail').innerHTML='';$('pApprovals').innerHTML='';$('pPeople').innerHTML='';$('nav').hidden=true;$('whoBox').hidden=true;$('sub').textContent='';draw()}
$('bOut').onclick=()=>api.signOut();
$('bPw').onclick=()=>{const d=$('dlgPw');d.showModal();$('npw').value='';d.querySelector('.err').textContent=''};
$('dlgPw').querySelector('form').onsubmit=async e=>{e.preventDefault();if(e.submitter&&e.submitter.value==='cancel')return $('dlgPw').close();try{await api.changePassword($('npw').value);$('dlgPw').close();msg('Password changed.')}catch(x){$('dlgPw').querySelector('.err').textContent=say(x)}};
// pick up other people's changes when someone comes back to the page
document.addEventListener('visibilitychange',()=>{if(document.hidden||!ME||!PLOTS.length||mode!=='view'||Date.now()-loadedAt<120000)return;loadAll().then(()=>{applyFilters(true);if(mode==='view')renderDetail()}).catch(()=>{})});
new ResizeObserver(resize).observe(cv.parentElement);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{readColors();draw()});
new MutationObserver(()=>{readColors();draw()}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
readColors();

const cfg=window.ARFA_CONFIG||{};
if(window.ArfaDemo){api=await ArfaDemo();$('demoBar').hidden=false;$('bPw').hidden=true}
else if(!/^https?:\/\//.test(cfg.url||'')||!cfg.key||/PASTE/.test(cfg.url+cfg.key)){gate('<div class="box"><h2>Not connected yet</h2><p>Open config.js and paste in the address and the public key of your Supabase project. The steps are in START_HERE.txt.</p></div>');return}
else api=ArfaApi(cfg);
let curUser=null;
api.onAuth((e,u)=>{if(!u){curUser=null;reset();signInForm(false);return}if(u.id===curUser&&!api.demo)return;curUser=u.id;reset();start(u.id)});
})();
