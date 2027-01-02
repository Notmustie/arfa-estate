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
  const raw=$('q').value,L=readList(raw,$('fBlock').value,$('fRoad').value),q=L?'':norm(raw.replace(/[,;|]+/g,' ')),fb=$('fBlock').value,fr=$('fRoad').value,fs=$('fStatus').value,fu=$('fUse').value,fg=$('fGroup').value,fl=$('fLand').value,mn=parseFloat($('fMin').value),mx=parseFloat($('fMax').value),rv=$('fReview').checked;
  const one=q&&PLOTS.some(p=>norm(p.k)===q||norm(p.pid)===q);match=new Set();
  (L?[...L.found]:PLOTS.map((_,i)=>i)).forEach(i=>{const p=PLOTS[i];
    if(fb&&p.b!==fb)return;if(fr&&!p._rids.includes(fr))return;if(fs&&statusOf(p)!==fs)return;
    if(fg&&(fg==='-'?p.group:p.group!==fg))return;if(fu==='*'&&!p.lu)return;if(fu&&fu!=='*'&&p.lu!==fu)return;
    const a=p.ap||p.ad;if(!isNaN(mn)&&a<mn)return;if(!isNaN(mx)&&a>mx)return;if(rv&&!p.rv)return;if(fl){const [k,v]=fl.split(':'),x=p.raw;if(k==='wait'?x.cofo_status!=='Processed'||x.cofo_collected:k==='kdl'?!x.kdl_number:(x[k+'_status']||'-')!==v)return}
    if(one){if(norm(p.k)===q||norm(p.pid)===q)match.add(i);return}
    if(q){const hay=p._hay;
      const exact=norm(p.pid)===q||norm(p.k)===q||(norm(p.n)===q);const bk=q.match(/^(?:block|blk) (\S+)$/);if(bk?norm(p.b)!==bk[1]:!exact&&!q.split(' ').every(t=>hay.includes(t)))return}
    match.add(i)});
  const active=!!L||q||fb||fr||fs||fu||fg||!isNaN(mn)||!isNaN(mx)||rv||fl;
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
for(const id of ['q','fBlock','fRoad','fStatus','fUse','fGroup','fMin','fMax','fReview','fLand'])$(id).addEventListener(id==='q'||id==='fMin'||id==='fMax'?'input':'change',()=>{clearTimeout(applyFilters._t);applyFilters._t=setTimeout(()=>applyFilters(),180)});
$('clear').onclick=()=>{for(const id of ['q','fBlock','fRoad','fStatus','fUse','fGroup','fMin','fMax','fLand'])$(id).value='';$('fReview').checked=false;applyFilters();fit(BASE._bbox)};

// ---------- sales: plots sold, payments, owners ----------
const S0=()=>({tab:'plots',view:null,form:null,touched:false,more:200,top:0,done:null,q:{plots:'',pays:'',owners:'',cuts:''},show:'owned',block:'',group:'',kind:'',from:'',to:'',sort:{plots:['addr',1],pays:['on',-1],owners:['name',1],cuts:['on',-1]}});
let S=S0(),OWNERS={},TENURE={},PAYS=[],DEDUCT={},RATES=null,salesReady=false,salesRun=0;
const coll=new Intl.Collator('en',{numeric:true,sensitivity:'base'}),HOW=['Purchase','Allocation','Transfer','Inheritance','Family share'],PAYKIND=['Instalment','Deposit','Full payment','Transfer fee','Refund'],METHOD=['Bank transfer','Cash','POS','Cheque','Other'],OKIND=['Person','Family','Organisation','Government'];
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const num=v=>{v=String(v??'').replace(/[₦,\s]/g,'');return v===''?null:/^\d+(\.\d{1,2})?$/.test(v)?+v:NaN};
const plot=id=>PLOTS[BYID[id]],pname=id=>{const p=plot(id);return p?p.k||p.pid:id};
const names=t=>TENURE[t]?TENURE[t].owners.map(i=>(OWNERS[i]||{}).name||'?').join(' & '):'';
const pillOf=s=>`<span class="pill" style="background:var(${(STATUSES.find(x=>x[0]===s)||STATUSES[0])[1]})">${esc(s)}</span>`;
const signed=t=>t.cancelled_at||t.kind==='Transfer fee'?0:t.kind==='Refund'?-t.amount:+t.amount;
async function loadSales(){const my=++salesRun,A=admin(),[o,l,p,d,rt]=await Promise.all([api.owners(),api.holdings(),api.allPayments(),A?api.deductions():[],A?api.rates():null]);if(my!==salesRun||!ME)return;
  OWNERS=Object.fromEntries(o.map(x=>[x.id,{...x,cur:[],past:0}]));TENURE={};for(const x of l){const t=TENURE[x.ownership_id]=TENURE[x.ownership_id]||{plot:x.ownerships.plot_id,end:x.ownerships.end_date,owners:[]};t.owners.push(x.owner_id)}
  for(const t of Object.values(TENURE)){t.owners.sort((a,b)=>a-b);for(const i of t.owners)if(OWNERS[i])t.end?OWNERS[i].past++:OWNERS[i].cur.push(t.plot)}
  for(const x of Object.values(OWNERS)){x.paid=x.owed=0;for(const i of x.cur){const r=(plot(i)||{raw:{}}).raw;x.paid+=+r.paid||0;x.owed+=+r.balance||0}}
  PAYS=p.map(x=>({...x,amount:+x.amount,plot:x.ownerships.plot_id}));RATES=rt;DEDUCT=Object.fromEntries(d.map(x=>{const price=+x.ownerships.agreed_price||0,commission=+x.commission,processing=+x.processing;return [x.ownership_id,{id:x.ownership_id,plot:x.ownerships.plot_id,on:x.ownerships.start_date,seller:x.seller||'ARFA',price,commission,processing,net:price-commission-processing}]}));salesReady=true}
const refreshSales=()=>loadSales().then(()=>{if(!S.form)S.view?renderSales():salesOut()});

// tables: click a heading to sort
const COLS={
  plots:[['addr','Plot',p=>p.k,p=>`<button class="link" data-plot="${p.pid}">${esc(p.k||'Plot '+p.n)}</button><span class="note">${esc(p.pid)}</span>`],['owner','Owner',p=>p.owner,p=>esc(p.owner||'')],['status','Status',p=>p.status,p=>pillOf(p.status)],['price','Price',p=>p.raw.agreed_price==null?null:+p.raw.agreed_price,p=>money(p.raw.agreed_price),1],['paid','Paid',p=>p.owner?+p.raw.paid:null,p=>p.owner&&(p.raw.agreed_price!=null||+p.raw.paid)?money(p.raw.paid):'',1],['bal','Balance',p=>p.raw.balance==null?null:+p.raw.balance,p=>p.raw.balance!=null?money(p.raw.balance):'',1],['','',null,p=>`<button class="small" data-map="${p.pid}" aria-label="See ${esc(p.k||p.pid)} on the map">Map</button>`]],
  pays:[['on','Date',t=>t.paid_on,t=>day(t.paid_on)||'<span class="note">not recorded</span>'],['addr','Plot',t=>pname(t.plot),t=>`<button class="link" data-plot="${esc(t.plot)}">${esc(pname(t.plot))}</button>`],['owner','Owner',t=>names(t.ownership_id),t=>esc(names(t.ownership_id))],['kind','Type',t=>t.kind,t=>esc(t.kind)+(t.method?`<span class="note">${esc(t.method)}</span>`:'')+(t.cancelled_at?`<span class="note bad">Cancelled: ${esc(t.cancel_reason)}</span>`:'')],['rec','Receipt',t=>t.receipt_no,t=>esc(t.receipt_no||'')+(canReceipt(t)?` <button class="small" data-rec="${t.id}">Print</button>`:'')],['amt','Amount',t=>t.kind==='Refund'?-t.amount:t.amount,t=>t.cancelled_at?`<s>${money(t.amount)}</s>`:(t.kind==='Refund'?'−':'')+money(t.amount),1]],
  owners:[['name','Owner',o=>o.name,o=>`<button class="link" data-owner="${o.id}">${esc(o.name)}</button>${o.kind!=='Person'?`<span class="note">${esc(o.kind)}</span>`:''}`],['phone','Phone',o=>o.phone,o=>esc(o.phone||'')],['n','Plots',o=>o.cur.length,o=>o.cur.length||(o.past?'0 now':'0'),1],['paid','Paid',o=>o.paid||null,o=>o.paid?money(o.paid):'',1],['owed','Balance',o=>o.owed||null,o=>o.owed?money(o.owed):'',1]],
  cuts:[['on','Date',c=>c.on,c=>day(c.on)],['addr','Plot',c=>pname(c.plot),c=>`<button class="link" data-plot="${esc(c.plot)}">${esc(pname(c.plot))}</button>`],['seller','Seller',c=>c.seller,c=>`<span class="wrap">${esc(c.seller)}</span>`],['buyer','Buyer',c=>names(c.id),c=>`<span class="wrap">${esc(names(c.id))}</span>`],['price','Price',c=>c.price,c=>money(c.price),1],['com','Commission',c=>c.commission,c=>money(c.commission),1],['pro','Processing',c=>c.processing,c=>money(c.processing),1],['net','To seller',c=>c.net,c=>money(c.net),1]]};
function sorted(id,rows){const [k,d]=S.sort[id],f=COLS[id].find(c=>c[0]===k)[2],e=v=>v==null||v==='';return rows.map(r=>[f(r),r]).sort((a,b)=>e(a[0])||e(b[0])?e(a[0])-e(b[0]):d*(typeof a[0]==='number'?a[0]-b[0]:coll.compare(a[0],b[0]))).map(x=>x[1])}
function grid(id,rows){if(!rows.length)return '<p class="note">Nothing matches.</p>';const [k,d]=S.sort[id];
  return `<div class="tablewrap"><table class="grid"><thead><tr>${COLS[id].map(c=>`<th${c[4]?' class="num"':''}${c[0]===k?` aria-sort="${d>0?'ascending':'descending'}"`:''}>${c[0]?`<button data-sort="${c[0]}">${c[1]}${c[0]===k?(d>0?' ↑':' ↓'):''}</button>`:''}</th>`).join('')}</tr></thead><tbody>${rows.slice(0,S.more).map(r=>`<tr>${COLS[id].map(c=>`<td${c[4]?' class="num"':''} data-l="${c[1]}">${c[3](r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${rows.length>S.more?`<p class="row" style="align-items:center"><button data-more>Show more</button><span class="note">${S.more.toLocaleString('en-US')} of ${rows.length.toLocaleString('en-US')} shown</span></p>`:''}`}
const stat=(t,v)=>`<div><dt>${t}</dt><dd>${v}</dd></div>`,N=n=>n.toLocaleString('en-US');

const SHOW=[['owned','Plots with an owner'],['Sold','Sold (fully paid)'],['Allocated','Allocated (not fully paid)'],['owes','Balance still to pay'],['noprice','Owner but no price recorded'],['Available','Available'],['Disputed','Disputed'],['all','All plots']];
function salesRows(){const id=S.tab,q=norm(S.q[id]),w=q.split(' ').filter(Boolean),hit=t=>w.every(x=>t.includes(x));
  if(id==='plots'){const ex=q&&PLOTS.filter(p=>norm(p.k)===q||norm(p.pid)===q);if(ex&&ex.length)return ex;
    return PLOTS.filter(p=>{const r=p.raw,s=S.show;return (s==='all'||(s==='owned'?p.owner:s==='owes'?+r.balance>0:s==='noprice'?p.owner&&r.agreed_price==null&&!r.settled:p.status===s))&&(!S.block||p.b===S.block)&&(!S.group||(S.group==='-'?!p.group:p.group===S.group))&&(!w.length||hit(norm([p.k,p.pid,p.owner,r.previous_owners,p.phone].join(' '))))})}
  if(id==='pays')return PAYS.filter(t=>(!S.from||(t.paid_on&&t.paid_on>=S.from))&&(!S.to||(t.paid_on&&t.paid_on<=S.to))&&(!w.length||hit(norm([pname(t.plot),t.plot,names(t.ownership_id),t.receipt_no,t.kind,t.method].join(' ')))));
  if(id==='cuts')return Object.values(DEDUCT).filter(c=>(!S.from||c.on>=S.from)&&(!S.to||c.on<=S.to)&&(!w.length||hit(norm([pname(c.plot),c.plot,c.seller,names(c.id)].join(' ')))));
  return Object.values(OWNERS).filter(o=>(!S.kind||o.kind===S.kind)&&(!w.length||hit(norm([o.name,o.phone,o.phone2,(o.phone||'').replace('+234','0'),o.contact_person].join(' ')))))}
function salesOut(){const out=$('sOut');if(!out||S.view)return;if(S.tab!=='plots'&&!salesReady){out.innerHTML='<p class="note">Loading…</p>';return}
  const L=sorted(S.tab,salesRows()),sum=f=>L.reduce((a,x)=>a+(+f(x)||0),0),cnt=s=>N(L.filter(p=>p.status===s).length);let head,note='';
  if(S.tab==='plots'){head=stat('Plots',N(L.length))+stat('Sold',cnt('Sold'))+stat('Allocated',cnt('Allocated'))+stat('Agreed prices',money(sum(p=>p.raw.agreed_price)))+stat('Paid',money(sum(p=>p.owner?p.raw.paid:0)))+stat('Balance',money(sum(p=>p.raw.balance)));const n=L.filter(p=>p.owner&&p.raw.agreed_price==null&&!p.raw.settled).length,np=sum(p=>p.owner&&p.raw.agreed_price==null&&!p.raw.settled?p.raw.paid:0);if(n&&S.show!=='noprice')note=`${N(n)} of these plots have an owner but no price recorded, so anything they owe is not in the balance.${np?` ${money(np)} has been paid on them.`:''}`}
  else if(S.tab==='pays'){head=stat('Payments',N(L.filter(t=>!t.cancelled_at).length))+stat('Received',money(sum(t=>t.cancelled_at||t.kind==='Refund'?0:t.amount)))+stat('Refunded',money(sum(t=>!t.cancelled_at&&t.kind==='Refund'?t.amount:0)));if(L.some(t=>!t.paid_on))note='Payments loaded from the Sales Record sheet have no date, because the sheet did not give one.'}
  else if(S.tab==='cuts'){head=stat('Sales',N(L.length))+stat('Prices',money(sum(c=>c.price)))+stat('Commission',money(sum(c=>c.commission)))+stat('Processing',money(sum(c=>c.processing)))+stat('To sellers',money(sum(c=>c.net)));note=`Standard rates: commission ${+RATES.commission_pct}% and processing ${+RATES.processing_pct}% of the price. <button class="link" data-act="rates">Change the rates</button><br>Sales loaded from the 2026 sheets are not here, because the sheets do not give these amounts.`}
  else head=stat('Owners',N(L.length))+stat('Hold a plot now',N(L.filter(o=>o.cur.length).length))+stat('Owe a balance',N(L.filter(o=>o.owed>0).length));
  out.innerHTML=`<dl class="stats">${head}</dl>${note?`<p class="note">${note}</p>`:''}${grid(S.tab,L)}`}
function renderSales(){if(S.view)return S.view.owner?ownerPage(S.view.owner):salePage(S.view.plot);
  const A=admin(),el=$('pSales'),opt=(L,v)=>L.map(o=>`<option value="${esc(o[0])}"${o[0]===v?' selected':''}>${esc(o[1])}</option>`).join(''),blocks=[...new Set(PLOTS.map(p=>p.b).filter(Boolean))].sort(coll.compare).map(b=>[b,b]);
  const sel=(k,t,L)=>`<div><label for="s_${k}">${t}</label><select id="s_${k}" data-f="${k}">${opt(L,S[k])}</select></div>`,find=ph=>`<div><label for="s_q">Search</label><input type="text" id="s_q" data-q autocomplete="off" spellcheck="false" placeholder="${ph}" value="${esc(S.q[S.tab])}"></div>`;
  el.innerHTML=`<div class="bar"><h2>Sales</h2>${A?'<div class="row"><button class="primary" data-act="newsale">Record a sale</button><button data-act="newpay">Add a payment</button></div>':''}</div>
   <div class="tabs">${[['plots','Plots'],['pays','Payments'],['owners','Owners'],...(A?[['cuts','Commission']]:[])].map(t=>`<button data-tab="${t[0]}"${t[0]===S.tab?' aria-current="true"':''}>${t[1]}</button>`).join('')}</div><div id="sForm"></div>
   <div class="tools">${S.tab==='plots'?find('Plot, owner or phone')+sel('show','Show',SHOW)+sel('block','Block',[['','All blocks'],...blocks])+sel('group','Group',[['','Any group'],['-','Not recorded'],...LISTS.groups.map(g=>[g,g])])
     :S.tab==='pays'||S.tab==='cuts'?find(S.tab==='pays'?'Plot, owner or receipt':'Plot, seller or buyer')+`<div><label for="s_from">From</label><input type="date" id="s_from" data-f="from" value="${S.from}"></div><div><label for="s_to">To</label><input type="date" id="s_to" data-f="to" value="${S.to}"></div>`
     :find('Name or phone')+sel('kind','Kind',[['','Any kind'],...OKIND.map(k=>[k,k])])}</div>
   <div class="row" style="margin:12px 0 0"><button data-act="listpdf">Download list (PDF)</button>${A?'<button data-act="listcsv">CSV</button>':''}</div><div id="sOut"></div>`;salesOut()}
function openSales(v){if(!formFree())return;S.done=null;if(!S.view)S.top=$('pSales').scrollTop;S.view=v;S.form=null;renderSales();$('pSales').scrollTop=0;if(innerWidth<=820)scrollTo(0,0);const h=$('pSales').querySelector('h2');if(h){h.tabIndex=-1;h.focus({preventScroll:true})}}
function backToList(){if(!formFree())return;S.done=null;S.view=null;S.form=null;renderSales();$('pSales').scrollTop=S.top}
const formFree=()=>{if(S.form&&S.touched){msg('This form is not saved yet. Save or cancel it first.',true);return false}return true};

// ---------- the sale of one plot ----------
const cutTable=c=>`<h3>What the seller gets</h3><table class="sum"><tr><td>Price sold</td><td>${money(c.price)}</td></tr><tr><td>Less commission</td><td>−${money(c.commission)}</td></tr><tr><td>Less processing</td><td>−${money(c.processing)}</td></tr><tr><th>To ${esc(c.seller)}</th><th>${money(c.net)}</th></tr></table><p class="note">Admins only. This is not printed on reports, receipts or certificates.</p>`;
const factRow=(k,v)=>v?`<dt>${k}</dt><dd>${esc(v)}</dd>`:'';
const noSale=p=>p.raw.disputed?'This plot is disputed, so it cannot be sold until the dispute is settled.':p.group==='Public Amenities'?'Public Amenities plots are not given to owners.':'';
const canReceipt=t=>!!t.id&&!t.cancelled_at&&t.kind!=='Refund';
function payTable(L,A,withPlot){return `<div class="tablewrap"><table class="grid"><thead><tr><th>Date</th>${withPlot?'<th>Plot</th>':''}<th>Type</th><th>Receipt</th><th class="num">Amount</th><th></th></tr></thead><tbody>${L.map(t=>`<tr><td data-l="Date">${day(t.paid_on)||'<span class="note">not recorded</span>'}</td>${withPlot?`<td data-l="Plot"><button class="link" data-plot="${esc(t.plot)}">${esc(pname(t.plot))}</button></td>`:''}<td data-l="Type">${esc(t.kind)}${[t.method,t.note].filter(Boolean).map(x=>`<span class="note">${esc(x)}</span>`).join('')}${t.cancelled_at?`<span class="note bad">Cancelled${t.cancel_reason?': '+esc(t.cancel_reason):''}</span>`:''}</td><td data-l="Receipt">${esc(t.receipt_no||'')}</td><td class="num" data-l="Amount">${t.cancelled_at?`<s>${money(t.amount)}</s>`:(t.kind==='Refund'?'−':'')+money(t.amount)}</td><td>${canReceipt(t)?`<button class="small" data-rec="${t.id}">Receipt</button> `:''}${A&&!t.cancelled_at?`<button class="small" data-cancel="${t.id}">Cancel</button>`:''}</td></tr>`).join('')}</tbody></table></div>`}
function salePage(id){const p=plot(id),r=p.raw,A=admin(),no=noSale(p),cur=Object.entries(TENURE).find(([,t])=>t.plot===id&&!t.end),L=PAYS.filter(t=>t.plot===id).sort((a,b)=>(b.paid_on||'').localeCompare(a.paid_on||'')||b.id-a.id),mine=cur?L.filter(t=>t.ownership_id===+cur[0]):[],old=L.filter(t=>!mine.includes(t));
  $('pSales').innerHTML=`<button class="link" data-act="back">← Back to the list</button><h2>${esc(p.k||'Plot '+p.n)}</h2><p style="margin:4px 0 12px">${pillOf(p.status)} <span class="note">${esc(p.pid)}${p.ap?' · '+N(p.ap)+' m²':''}${p.group?' · '+esc(p.group):''}</span></p>
   ${r.agreed_price!=null||+r.paid?`<dl class="stats">${stat('Price',r.agreed_price!=null?money(r.agreed_price):'Not recorded')}${stat('Paid',money(r.paid||0))}${r.balance!=null?stat('Balance',money(r.balance)):''}</dl>`:''}
   ${no&&A?`<div class="flag">${no}</div>`:''}
   ${S.done&&S.done.plot===id?`<div class="done" role="status"><b>${esc(S.done.text)}</b><div class="row">${canCert(p)?`<button data-act="cert">${certName(p)}</button>`:''}${S.done.pay?`<button data-rec="${S.done.pay}">Payment receipt</button>`:''}<button data-act="another">Record another sale</button></div></div>`:''}
   <div class="row" style="margin:12px 0">${A?`${p.owner?'<button class="primary" data-act="pay">Add a payment</button>':''}${no?'':`<button${p.owner?'':' class="primary"'} data-act="sale">${p.owner?'Sell or transfer':'Record a sale'}</button>`}${p.owner?'<button data-act="terms">Edit price</button>':''}`:''}<button data-map="${p.pid}">See on map</button><button data-act="plotpdf">Plot report (PDF)</button>${canCert(p)?`<button data-act="cert">${certName(p)} (PDF)</button>`:''}</div><div id="sForm"></div>
   <h3>Owner</h3>${p.owner?`<dl class="facts"><dt>Current owner</dt><dd>${cur?TENURE[cur[0]].owners.map(o=>`<button class="link" data-owner="${o}">${esc((OWNERS[o]||{}).name)}</button>`).join(' and '):esc(p.owner)}</dd>${factRow('Phone',p.phone)}${factRow('Owner since',day(r.owner_since)||'date not recorded')}<dt id="cHow" hidden>Got it by</dt><dd hidden></dd><dt id="cRef" hidden>Reference</dt><dd hidden></dd>${factRow('Previous owners',r.previous_owners)}${factRow('Beneficiary of the sale',r.sale_beneficiary)}${factRow('Note in the sheets',r.ownership_note)}${r.settled?factRow('Payment','marked as fully paid'):''}</dl>${cur&&DEDUCT[cur[0]]?cutTable(DEDUCT[cur[0]]):''}`:`<p class="note">No owner is recorded.${r.reserved_for?' Reserved for '+esc(r.reserved_for)+'.':''}</p>`}
   <h3>Payments</h3>${!salesReady?'<p class="note">Loading…</p>':mine.length?payTable(mine,A):'<p class="note">No payments recorded.</p>'}${old.length?`<h3>Payments by past owners</h3>${payTable(old,A)}`:''}
   <h3>Chain of owners</h3><div id="sChain"><p class="note">Loading…</p></div>${A&&p.owner&&r.owner_since&&cur&&!mine.length?'<p><button class="link" data-act="undo">Entered by mistake? Undo this sale</button></p>':''}`;
  if(S.form)openForm(S.form);
  api.chain([id]).then(c=>{const e=$('sChain');if(!e||!S.view||S.view.plot!==id)return;c.sort((a,b)=>(a.start_date||'').localeCompare(b.start_date||'')||a.ownership_id-b.ownership_id);const now=c.find(x=>!x.end_date);
    e.innerHTML=c.length||r.previous_owners?`<ol class="hist big">${r.previous_owners?`<li>${esc(r.previous_owners)}<span class="note">previous owners named in the sheets</span></li>`:''}${c.map(x=>`<li>${esc(x.owners)}<span class="note">${esc(x.acquired)} · ${x.start_date?day(x.start_date):'date not recorded'}${x.end_date?' to '+day(x.end_date):' · owner now'}${x.agreed_price!=null?' · '+money(x.agreed_price):''}</span></li>`).join('')}</ol>`:'<p class="note">Nobody yet.</p>';
    for(const [k,v] of [['cHow',now&&now.acquired],['cRef',now&&now.reference_no]])if(v&&$(k)){$(k).hidden=false;const d=$(k).nextElementSibling;d.hidden=false;d.textContent=v}}).catch(x=>{if($('sChain'))$('sChain').textContent='Could not load this. '+say(x)})}

// ---------- one owner ----------
function ownerPage(id){const o=OWNERS[id],A=admin();if(!o){if(salesReady){S.view=null;return renderSales()}$('pSales').innerHTML='<p class="note">Loading…</p>';return}
  const joint=o.cur.some(i=>Object.values(TENURE).some(t=>t.plot===i&&!t.end&&t.owners.length>1));
  $('pSales').innerHTML=`<button class="link" data-act="back">← Back to the list</button><h2>${esc(o.name)}</h2><p class="note">${esc(o.kind)}</p>
   <dl class="stats">${stat('Plots',N(o.cur.length))}${stat('Paid',money(o.paid))}${stat('Balance',money(o.owed))}</dl>${joint?'<p class="note">Some of these plots have joint owners. The amounts are for the whole plot.</p>':''}
   <div class="row" style="margin:12px 0"><button class="primary" data-act="ownerpdf">Owner report (PDF)</button>${A&&o.cur.length?`<button data-act="ownercert">${o.cur.length>1?'Certificates for all plots':'Certificate'} (PDF)</button>`:''}${o.cur.length?'<button data-act="ownermap">See plots on map</button>':''}${A?'<button data-act="owneredit">Edit details</button><button data-act="join">Same person as another owner</button>':''}</div><div id="sForm"></div>
   <h3>Details</h3><dl class="facts">${factRow('Contact person',o.contact_person)}${factRow('Phone',o.phone||'not recorded')}${factRow('Second phone',o.phone2)}${factRow('Email',o.email)}${factRow('Address',o.address)}${factRow('Permanent address',o.permanent_address)}${factRow('Next of kin',[o.next_of_kin,o.next_of_kin_phone].filter(Boolean).join(', '))}</dl><dl class="facts" id="oIds"></dl>
   <h3>Plots</h3><div id="oPlots"><p class="note">Loading…</p></div><h3>Payments</h3><div id="oPays"><p class="note">Loading…</p></div>${A&&!o.cur.length&&!o.past?'<p><button class="link" data-act="removeowner">This owner has never had a plot. Remove the record</button></p>':''}`;
  if(S.form)openForm(S.form);
  api.ownerReport(id).then(R=>{if(!$('oPlots')||!S.view||S.view.owner!==id)return;S.report=R;$('oIds').innerHTML=(R.identification||[]).map(x=>factRow(x.kind,x.id_number)).join('');const P=R.plots.slice().sort((a,b)=>coll.compare(a.address||'',b.address||''));
    $('oPlots').innerHTML=P.length?`<div class="tablewrap"><table class="grid"><thead><tr><th>Plot</th><th>Status</th><th>From</th><th>To</th><th class="num">Price</th><th class="num">Balance</th></tr></thead><tbody>${P.map(x=>{const q=plot(x.plot_id),b=!x.to&&q&&q.raw.balance;return `<tr><td data-l="Plot"><button class="link" data-plot="${esc(x.plot_id)}">${esc(pname(x.plot_id))}</button></td><td data-l="Status">${x.to?'Past owner':pillOf(x.status)}</td><td data-l="From">${day(x.from)||'<span class="note">not recorded</span>'}</td><td data-l="To">${day(x.to)}</td><td class="num" data-l="Price">${money(x.agreed_price)}</td><td class="num" data-l="Balance">${b!=null&&b!==false?money(b):''}</td></tr>`}).join('')}</tbody></table></div>`:'<p class="note">No plots.</p>';
    const T=R.payments.map(t=>({...t,plot:t.plot_id,cancelled_at:t.cancelled})).reverse();$('oPays').innerHTML=T.length?payTable(T,false,true):'<p class="note">No payments recorded.</p>'}).catch(x=>{if($('oPlots')){$('oPlots').textContent='Could not load this. '+say(x);$('oPays').textContent=''}})}

// choose owners already on record, or add new ones
function picker(el,{many,fresh,skip=[],change}){const got=[];let t='';
  el.innerHTML='<div class="chosen"></div><input type="text" id="pkQ" autocomplete="off" spellcheck="false" placeholder="Type a name or phone number"><div class="hits"></div>';const box=el.querySelector('.chosen'),inp=el.querySelector('#pkQ'),hits=el.querySelector('.hits');
  const draw=()=>{box.innerHTML=got.map((g,i)=>g.id?`<div class="pickd"><b>${esc(g.name)}</b><span class="note">${esc(g.phone||'')}</span><button type="button" class="small" data-x="${i}">Remove</button></div>`
      :`<fieldset class="pickd new" data-n="${i}"><legend>New owner</legend><div class="grid2"><div><label>Name<input type="text" data-k="name" maxlength="120" value="${esc(g.name)}"></label></div><div><label>Kind<select data-k="kind">${OKIND.map(k=>`<option${k===g.kind?' selected':''}>${k}</option>`).join('')}</select></label></div><div><label>Phone<input type="text" inputmode="tel" data-k="phone" maxlength="20" placeholder="0803 000 0000" value="${esc(g.phone)}"></label></div><div${/Family|Organisation/.test(g.kind)?'':' hidden'}><label>Contact person<input type="text" data-k="contact_person" maxlength="120" value="${esc(g.contact_person)}"></label></div></div><label>Address<input type="text" data-k="address" maxlength="250" value="${esc(g.address)}"></label><button type="button" class="small" data-x="${i}">Remove</button></fieldset>`).join('');
    inp.hidden=!many&&got.length>0;look()};
  const look=()=>{const q=norm(t);if(q.length<2){hits.innerHTML='';return}const w=q.split(' '),L=Object.values(OWNERS).filter(o=>!skip.includes(o.id)&&!got.some(g=>g.id===o.id)&&w.every(x=>norm([o.name,o.phone,(o.phone||'').replace('+234','0')].join(' ')).includes(x))).sort((a,b)=>coll.compare(a.name,b.name)).slice(0,6);
    hits.innerHTML=L.map(o=>`<button type="button" data-id="${o.id}"><b>${esc(o.name)}</b> <span class="note">${esc([o.phone,o.cur.length+(o.cur.length===1?' plot':' plots')].filter(Boolean).join(' · '))}</span></button>`).join('')+(fresh?`<button type="button" data-new>Add “${esc(t.trim())}” as a new owner</button>`:L.length?'':'<p class="note">No owner matches.</p>')};
  inp.oninput=e=>{e.stopPropagation();t=inp.value;look()};inp.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()};
  hits.onclick=e=>{const b=e.target.closest('button');if(!b)return;got.push(b.dataset.id?OWNERS[b.dataset.id]:{name:t.trim(),kind:'Person',phone:'',contact_person:'',address:''});t=inp.value='';draw();S.touched=true;change()};
  box.onclick=e=>{const b=e.target.closest('[data-x]');if(b){got.splice(+b.dataset.x,1);draw();change()}};
  box.oninput=e=>{const f=e.target.closest('[data-n]');if(!f)return;const g=got[+f.dataset.n];g[e.target.dataset.k]=e.target.value;if(e.target.dataset.k==='kind')f.querySelector('[data-k=contact_person]').closest('div').hidden=!/Family|Organisation/.test(g.kind);change()};
  draw();return got}
const isNin=t=>/^\d{11}$/.test(t.replace(/[\s-]/g,''));
// the plot of a sale: type part of the address and pick it
function plotPick(el,P,free,change){const flat=t=>norm(t).replace(/[\s-]+/g,'');
  const draw=()=>{const no=P&&noSale(P);el.innerHTML=P?`<div class="pickd"><div style="flex:1"><b>${esc(P.k||'Plot '+P.n)}</b> ${pillOf(P.status)}<br><span class="note">${esc([P.pid,P.ap?N(P.ap)+' m²':'',P._road].filter(Boolean).join(' · '))}<br>${P.owner?'Seller: '+esc(P.owner):'No owner on record. ARFA is selling this plot.'}</span></div>${free?'<button type="button" class="small" data-change>Change</button>':''}</div>${no?`<div class="flag">${no}</div>`:''}`
      :'<label for="slQ">Plot address or plot ID</label><input type="text" id="slQ" autocomplete="off" spellcheck="false" placeholder="Start typing, such as C-AB"><div class="hits"></div>';
    const q=el.querySelector('#slQ');if(q){q.oninput=()=>{const t=flat(q.value);el.querySelector('.hits').innerHTML=t.length<2?'':PLOTS.filter(x=>flat(x.k).startsWith(t)||flat(x.pid).includes(t)).sort((a,b)=>coll.compare(a.k||'',b.k||'')).slice(0,8).map(x=>`<button type="button" data-pick="${x.pid}"><b>${esc(x.k||'Plot '+x.n)}</b> <span class="note">${esc([x.status,x.owner,x.ap?N(x.ap)+' m²':''].filter(Boolean).join(' · '))}</span></button>`).join('')||'<p class="note">No plot starts with this.</p>'};q.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();const b=el.querySelector('[data-pick]');if(b&&el.querySelectorAll('[data-pick]').length===1)b.click()}}}};
  el.onclick=e=>{const b=e.target.closest('[data-pick]');if(b)P=PLOTS[BYID[b.dataset.pick]];else if(e.target.closest('[data-change]'))P=null;else return;draw();change(P);if(!P)el.querySelector('#slQ').focus();else{const n=document.querySelector('#slBuyers input');if(n)n.focus()}};draw()}
// the buyers of a sale. The first one is open from the start; joint buyers are added below it
function buyers(el,change){const fresh=()=>({name:'',kind:'Person',phone:'',permanent_address:'',address:'',email:'',contact_person:'',next_of_kin:'',next_of_kin_phone:'',nin:'',passport:'',hasNin:false,hasPass:false}),L=[fresh()];
  const box=(b,k,t,x='')=>`<div><label>${t}<input type="text" data-k="${k}" autocomplete="off" value="${esc(b[k])}" ${x}></label></div>`,org=b=>/Family|Organisation/.test(b.kind);
  const one=(b,i)=>b.id?`<div class="pickd"><div style="flex:1"><b>${esc(b.name)}</b> <span class="note">already on record</span><br><span class="note">${esc([b.phone,b.permanent_address||b.address,b.cur.length+(b.cur.length===1?' plot':' plots')].filter(Boolean).join(' · '))}</span></div><button type="button" class="small" data-x="${i}">Change</button></div>`
    :`<fieldset class="pickd new" data-n="${i}">${i?'<legend>Joint buyer</legend>':''}<div class="grid2">${box(b,'name','Full name','maxlength="120"')}${box(b,'phone','Phone number','inputmode="tel" maxlength="20" placeholder="0803 000 0000"')}</div><div class="hits"></div>${box(b,'permanent_address','Permanent address','maxlength="250"')}
      <div><span class="lab">ID</span><div class="row"><label class="check"><input type="checkbox" data-k="hasNin"${b.hasNin?' checked':''}> NIMC ID (NIN)</label><label class="check"><input type="checkbox" data-k="hasPass"${b.hasPass?' checked':''}> International passport</label></div></div>
      <div class="grid2"><div data-if="hasNin"${b.hasNin?'':' hidden'}><label>NIN, 11 digits<input type="text" inputmode="numeric" data-k="nin" maxlength="14" autocomplete="off" value="${esc(b.nin)}"></label></div><div data-if="hasPass"${b.hasPass?'':' hidden'}><label>Passport number<input type="text" data-k="passport" maxlength="20" autocomplete="off" value="${esc(b.passport)}"></label></div></div>
      <details${b.open?' open':''}><summary>More details: email, next of kin, family or company</summary><div class="grid2"><div><label>Buyer is a<select data-k="kind">${OKIND.map(k=>`<option${k===b.kind?' selected':''}>${k}</option>`).join('')}</select></label></div><div data-if="org"${org(b)?'':' hidden'}><label>Contact person<input type="text" data-k="contact_person" maxlength="120" value="${esc(b.contact_person)}"></label></div>${box(b,'email','Email','inputmode="email" maxlength="120"')}${box(b,'address','Present address, if different','maxlength="250"')}${box(b,'next_of_kin','Next of kin','maxlength="120"')}${box(b,'next_of_kin_phone','Next of kin phone','inputmode="tel" maxlength="20"')}</div></details>
      ${i?`<button type="button" class="small" data-x="${i}">Remove this buyer</button>`:''}</fieldset>`;
  const draw=()=>{el.innerHTML=L.map(one).join('')+'<button type="button" class="link" data-add>+ Add a joint buyer</button>'};
  const known=(b,f)=>{const n=norm(b.name),d=b.phone.replace(/\D/g,'').replace(/^(234|0)/,''),used=L.map(x=>x.id),M=n.length<3&&d.length<7?[]:Object.values(OWNERS).filter(o=>!used.includes(o.id)&&(n.length>2&&n.split(' ').every(w=>norm(o.name).includes(w))||d.length>6&&[o.phone,o.phone2].some(t=>(t||'').replace(/\D/g,'').endsWith(d)))).sort((x,y)=>coll.compare(x.name,y.name)).slice(0,4);
    f.querySelector('.hits').innerHTML=M.length?`<p class="note" style="margin:0">Already on record? Pick the same person so they are not entered twice.</p>${M.map(o=>`<button type="button" data-use="${o.id}"><b>${esc(o.name)}</b> <span class="note">${esc([o.phone,o.cur.length+(o.cur.length===1?' plot':' plots')].filter(Boolean).join(' · '))}</span></button>`).join('')}`:''};
  el.addEventListener('input',e=>{const f=e.target.closest('[data-n]'),k=e.target.dataset.k;if(!f||!k)return;const b=L[+f.dataset.n];b[k]=e.target.type==='checkbox'?e.target.checked:e.target.value;
    if(k==='hasNin'||k==='hasPass'){const x=f.querySelector(`[data-if=${k}]`);x.hidden=!b[k];if(b[k])x.querySelector('input').focus()}if(k==='kind')f.querySelector('[data-if=org]').hidden=!org(b);if(k==='name'||k==='phone')known(b,f);change()});
  el.addEventListener('toggle',e=>{const f=e.target.closest('[data-n]');if(f&&L[+f.dataset.n])L[+f.dataset.n].open=e.target.open},true);
  el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const f=b.closest('[data-n]');if(b.dataset.use)L[+f.dataset.n]=OWNERS[b.dataset.use];else if(b.dataset.x){+b.dataset.x?L.splice(+b.dataset.x,1):L[0]=fresh()}else if('add' in b.dataset)L.push(fresh());else return;draw();change();if('add' in b.dataset)el.querySelector(`[data-n="${L.length-1}"] input`).focus()});
  draw();
  return {list:()=>L,check:()=>L.map(b=>{if(b.id)return b;const g={...b,name:b.name.trim(),nin:b.hasNin?b.nin.trim():'',passport:b.hasPass?b.passport.trim():''};if(g.name.length<2)throw new Error('Enter the buyer’s name');if(b.hasNin&&!isNin(g.nin))throw new Error('A NIN has 11 digits. Untick it if you don’t have it yet');if(b.hasPass&&g.passport.replace(/[\s-]/g,'').length<5)throw new Error('Enter the passport number, or untick it');if(org(b)){if(!g.contact_person.trim())throw new Error('A family or organisation needs a contact person. Open “More details”')}else g.contact_person='';if(g.email.trim()&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(g.email.trim()))throw new Error('That email address is not complete');for(const k of ['hasNin','hasPass','open'])delete g[k];return g})}}
// commission and processing: worked out from the price until someone types over them
function cutBoxes(F,el,{price,on,was}){const K=[['commission','Commission'],['processing','Processing']],std=(k,p)=>Math.round(p*RATES[k+'_pct'])/100,auto={},E={};let last=price();
  el.innerHTML=`<div class="grid2">${K.map(([k,t])=>FD(k,`${t} (₦)${on?', required':''}`,was?N(was[k]):'','inputmode="decimal"')).join('')}</div><div class="cutline note"></div>`;
  for(const [k] of K){E[k]=F.elements[k];auto[k]=was?last!=null&&Math.abs(was[k]-std(k,last))<.01:on;E[k].addEventListener('input',()=>{auto[k]=false})}
  const fill=()=>{const p=price();for(const [k] of K)if(auto[k])E[k].value=p?N(std(k,p)):''},val=k=>num(E[k].value);
  el.addEventListener('click',e=>{if(e.target.closest('[data-std]')){for(const [k] of K)auto[k]=true;fill();S.touched=true;api_.draw(who_)}});let who_;
  const api_={draw(seller){who_=seller;fill();const p=price(),c=val('commission'),q=val('processing'),out=el.querySelector('.cutline'),off=K.some(([k])=>!auto[k]),put=t=>{if(out._t!==t)out.innerHTML=out._t=t};/* redrawing under the pointer would lose the click */if(!p){put(on?`Fills in from the price: ${+RATES.commission_pct}% commission and ${+RATES.processing_pct}% processing.`:'');return}
      const btn=off?' <button type="button" class="link" data-std>Use the standard rates</button>':'';put(c==null&&q==null&&!on?'Commission and processing are not recorded for this sale.'+btn:`${money(p)} less commission ${money(c||0)||'₦0'} less processing ${money(q||0)||'₦0'} = <b>${money(p-(c||0)-(q||0))}</b> ${on?`to ${seller?esc(seller):'ARFA'}`:'to the seller'}.${btn}`)},
    read(p){const c=val('commission'),q=val('processing');if(Number.isNaN(c)||Number.isNaN(q))throw new Error('Commission and processing should be numbers, such as 150,000');if(c==null&&q==null&&(!on||!p)&&!was)return null;if(on&&(c==null||q==null))throw new Error('Commission and processing are required. Write 0 if nothing is taken off');if((c||0)+(q||0)>(p||0))throw new Error('Commission and processing are more than the price');return [c||0,q||0]}};
  return api_}
// from the map straight to the sale form, with the plot filled in
async function sellPlot(id){if(S.form&&S.touched){go('sales');formFree();return}S.form=null;S.touched=false;S.done=null;S.view={plot:id};go('sales');$('pSales').scrollTop=0;if(!salesReady)try{await loadSales()}catch(e){return msg(say(e),true)}if(S.view&&S.view.plot===id&&!S.form){renderSales();openForm('sale')}}
const FD=(k,t,v='',x='')=>`<div><label for="f_${k}">${t}</label><input type="text" id="f_${k}" name="${k}" autocomplete="off" value="${esc(v)}" ${x}></div>`;
const FDate=(k,t)=>`<div><label for="f_${k}">${t}</label><input type="date" id="f_${k}" name="${k}" value="${today()}" max="${today()}" required></div>`;
const FSel=(k,t,L)=>`<div><label for="f_${k}">${t}</label><select id="f_${k}" name="${k}">${L.map(o=>`<option>${o}</option>`).join('')}</select></div>`,MONEYBOX='inputmode="decimal" placeholder="1,500,000"';
const FMeth=`<div><label for="f_method">Paid by</label><select id="f_method" name="method"><option value="">Not stated</option>${METHOD.map(o=>`<option>${o}</option>`).join('')}</select></div>`;
function openForm(kind){const el=$('sForm');S.form=kind;S.touched=false;const id=S.view&&S.view.plot,p=id&&plot(id),r=p&&p.raw,o=S.view&&S.view.owner&&OWNERS[S.view.owner];let got=[],F;
  const shell=(title,body,save)=>{el.innerHTML=`<form class="item form" autocomplete="off"><h3 style="margin:0">${title}</h3><fieldset>${body}<div class="preview" hidden></div><p class="err" role="alert"></p><div class="row"><button class="primary" type="submit">${save}</button><button type="button" data-act="closeform">Cancel</button></div></fieldset></form>`;F=el.querySelector('form')};
  const v=k=>F.elements[k].value.trim(),amt=(k,t)=>{const n=num(v(k));if(Number.isNaN(n))throw new Error(`${t} should be a number, such as 1,500,000`);return n},prev=t=>{const e=F.querySelector('.preview');e.innerHTML=t;e.hidden=!t};
  let look=()=>{},send;
  let after=null;S.done=null;
  if(kind==='newpay'){shell('Add a payment',FD('plot','Plot address or plot ID','','placeholder="C-AB-20 or PLT-0123" required'),'Continue');
    send=async()=>{const q=norm(v('plot')).replace(/\s/g,''),hit=PLOTS.find(x=>norm(x.k)===q||norm(x.pid)===q);if(!hit)throw new Error('There is no plot with this address or ID');if(!hit.owner)throw new Error('This plot has no owner yet. Record the sale first');S.touched=false;S.form=null;openSales({plot:hit.pid});openForm('pay');return 'stay'}}
  else if(kind==='sale'||kind==='newsale'){let P=p||null,B,cuts,mode2='None';
    shell('Record a sale',`<div><h4>1. Plot</h4><div id="slPlot"></div></div><div><h4>2. Buyer</h4><div id="slBuyers"></div></div>
      <div><h4>3. Sale</h4><div class="grid2">${FD('price','Price sold (₦)','',MONEYBOX)}${FDate('date','Date')}${FSel('how','How it changes hands',['Purchase','Transfer','Inheritance','Family share','Allocation'])}${FD('ref','Reference or letter no.')}</div><div id="slCuts"></div></div>
      <div><h4>4. Payment now</h4><div class="seg" role="radiogroup" aria-label="Payment now">${['None','Part','Full'].map(x=>`<label><input type="radio" name="pays" value="${x}"${x==='None'?' checked':''}><span>${x==='None'?'Not yet':x==='Part'?'Part payment':'Full price'}</span></label>`).join('')}</div>
      <div class="grid2" id="slPay" hidden>${FD('paid','Amount paid (₦)','',MONEYBOX)}${FMeth}${FD('receipt','Receipt no. (leave empty and the app gives one)')}</div></div>`,'Record the sale');
    const price=()=>{const n=num(v('price'));return Number.isNaN(n)?null:n},paid=()=>mode2==='None'?0:mode2==='Full'?price()||0:num(v('paid'))||0;
    look=()=>{if(!B)return;const L=[],nm=B.list().map(b=>b.name.trim()).filter(Boolean).join(' and '),pr=price(),pd=paid();mode2=F.elements.pays.value;F.querySelector('#slPay').hidden=mode2==='None';F.elements.paid.readOnly=mode2==='Full';if(mode2==='Full')F.elements.paid.value=pr?N(pr):'';
      cuts.draw(P&&P.owner);if(P&&nm)L.push(`<b>${esc(P.k||P.pid)}</b> to <b>${esc(nm)}</b>${pr?`, ${money(pr)}, paid ${money(paid())||'₦0'}, balance ${money(Math.max(0,pr-paid()))}`:''}.`);
      if(P&&P.owner)L.push(`${esc(P.owner)} stays on record as the previous owner.${+P.raw.balance>0?` They still have ${money(P.raw.balance)} to pay, and that does not pass to the buyer.`:''}`);
      if(P&&nm&&!pr)L.push('No price yet, so no balance or commission will be kept. You can add it later with “Edit price”.');
      if(P&&P.raw.reserved_for)L.push(`The plot is reserved for ${esc(P.raw.reserved_for)}. This sale removes the reservation.`);
      if(P&&P.raw.cofo_status==='Processed')L.push('The CofO on this plot is in the present owner’s name, so the buyer will need a new one.');
      prev(L.join('<br>'))};
    cuts=cutBoxes(F,F.querySelector('#slCuts'),{price,on:true});B=buyers(F.querySelector('#slBuyers'),()=>{S.touched=true;look()});
    plotPick(F.querySelector('#slPlot'),P,!p,x=>{P=x;look()});F.addEventListener('input',()=>{F.querySelector('.err').textContent=''});F.addEventListener('change',e=>{if(['price','paid','commission','processing'].includes(e.target.name)){const n=num(e.target.value);if(n>0)e.target.value=N(n)}look()});look();
    send=async()=>{if(!P)throw new Error('Choose the plot from the list');if(noSale(P))throw new Error(noSale(P));const L=B.check(),pr=amt('price','The price'),now=mode2==='None'?null:amt('paid','The payment');
      if(mode2==='Full'&&!pr)throw new Error('Enter the price first');if(mode2==='Part'&&!now)throw new Error('Enter the amount paid, or choose “Not yet”');if(now&&pr!=null&&now>pr)throw new Error('The payment is more than the price');const c=cuts.read(pr);
      const pid=P.pid,w=await api.recordSale({plot:pid,owners:L.filter(b=>b.id).map(b=>b.id),fresh:L.filter(b=>!b.id),how:v('how'),date:v('date'),price:pr,ref:v('ref'),paid:now||null,method:now?v('method'):'',receipt:now?v('receipt'):'',commission:c?c[0]:null,processing:c?c[1]:null});
      after=[pid];S.view={plot:pid};S.done={plot:pid,w,text:`Sale recorded. ${P.k||P.pid} now belongs to ${L.map(b=>b.name.trim()).join(' and ')}.`};return 'Sale recorded.'}}
  else if(kind==='pay'){shell('Add a payment',`<div class="grid2">${FD('amount','Amount (₦)','',MONEYBOX+' required')}${FDate('date','Date paid')}${FSel('kind','Type',PAYKIND)}${FMeth}${FD('receipt','Receipt no.')}${FD('note','Note')}</div>`,'Save payment');
    look=()=>{const n=num(v('amount')),k=v('kind');if(!n||Number.isNaN(n))return prev('');if(k==='Transfer fee')return prev('A transfer fee does not reduce the balance.');if(r.agreed_price==null)return prev('No price is recorded for this plot, so there is no balance to work out. You can add it with Edit price.');const paid=+r.paid+(k==='Refund'?-n:n),left=+r.agreed_price-paid;prev(left<0?`This is ${money(-left)} more than the balance.`:left===0?'This clears the balance. The plot becomes <b>Sold</b>.':`Balance after this payment: <b>${money(left)}</b>`)};
    send=async()=>{const n=amt('amount','The amount');if(!n)throw new Error('Enter the amount');await api.addPayment({plot:id,date:v('date'),amount:n,kind:v('kind'),method:v('method'),receipt:v('receipt'),note:v('note')});return 'Payment saved.'}}
  else if(kind==='terms'){shell('Edit price',`<div class="grid2">${FD('price','Agreed price (₦)',r.agreed_price!=null?N(+r.agreed_price):'',MONEYBOX)}${FD('ref','Reference or allocation letter no.')}</div><div id="slCuts"></div><label class="check"><input type="checkbox" name="settled"${r.settled?' checked':''}> Fully paid before this system. The plot shows as Sold even without payments on record.</label>`,'Save');
    const w0=Object.entries(TENURE).find(([,t])=>t.plot===id&&!t.end),cuts=cutBoxes(F,F.querySelector('#slCuts'),{price:()=>{const n=num(v('price'));return Number.isNaN(n)?null:n},on:false,was:w0&&DEDUCT[w0[0]]});look=()=>cuts.draw();look();
    F.elements.ref.disabled=true;api.chain([id]).then(c=>{const w=c.find(x=>!x.end_date);F.elements.ref.value=(w&&w.reference_no)||'';F.elements.ref.disabled=false}).catch(()=>{F.querySelector('.err').textContent='Could not load the reference. Cancel and try again.';F.querySelector('.primary').disabled=true});
    send=async()=>{if(F.elements.ref.disabled)throw new Error('Still loading. Try again in a moment');const pr=amt('price','The price'),c=cuts.read(pr);await api.editSale({plot:id,price:pr,ref:v('ref'),settled:F.elements.settled.checked,commission:c?c[0]:null,processing:c?c[1]:null});return 'Saved.'}}
  else if(kind==='owneredit'){const E=[['name','Name'],['contact_person','Contact person'],['phone','Phone'],['phone2','Second phone'],['email','Email'],['address','Address'],['permanent_address','Permanent address'],['next_of_kin','Next of kin'],['next_of_kin_phone','Next of kin phone']];
    shell('Edit details',`<div class="grid2"><div><label for="f_kind">Kind</label><select id="f_kind" name="kind">${OKIND.map(k=>`<option${k===o.kind?' selected':''}>${k}</option>`).join('')}</select></div>${E.map(([k,t])=>FD(k,t,o[k]||'','maxlength="250"')).join('')}</div><h4>Identification (admins only)</h4><div class="grid2">${FD('nin','NIMC ID (NIN), 11 digits','','inputmode="numeric" maxlength="14" disabled')}${FD('passport','International passport no.','','maxlength="20" disabled')}</div>`,'Save details');
    let was=null;api.ownerReport(o.id).then(R=>{const g=k=>((R.identification||[]).find(x=>x.kind===k)||{}).id_number||'';was=[g('National ID (NIN)'),g('International passport')];['nin','passport'].forEach((k,i)=>{const e=F.elements[k];if(e){e.value=was[i];e.disabled=false}})}).catch(()=>{});
    send=async()=>{if(v('name').length<2)throw new Error('Enter the name');if(/Family|Organisation/.test(v('kind'))&&!v('contact_person'))throw new Error('A family or organisation needs a contact person');const ch={kind:v('kind')};for(const [k] of E)ch[k]=v(k)||null;const ids=was&&[v('nin'),v('passport')];if(ids&&ids[0]&&!isNin(ids[0]))throw new Error('A NIN has 11 digits');await api.saveOwner(o.id,ch);if(ids&&ids.join('|')!==was.join('|'))await api.saveIds(o.id,...ids);return 'Details saved.'}}
  else if(kind==='join'){shell('Same person as another owner','<p class="note">Use this when one person is on record twice, for example with two spellings.</p><label for="pkQ">The other record</label><div id="pk"></div>','Join the two records');look=()=>prev(got.length?`<b>${esc(got[0].name)}</b> will be removed. Its plots and payments move to <b>${esc(o.name)}</b>. This cannot be undone.`:'');got=picker(el.querySelector('#pk'),{many:false,fresh:false,skip:[o.id],change:()=>look()});
    send=async()=>{if(!got.length)throw new Error('Choose the other record');await api.joinOwners(o.id,got[0].id);return 'The two records are now one.'}}
  F.oninput=()=>{S.touched=true;look()};F.onsubmit=async e=>{e.preventDefault();const fs=F.querySelector('fieldset'),er=F.querySelector('.err');if(fs.disabled)return;er.textContent='';let done;const job=send();fs.disabled=true;
    try{done=await job}catch(x){fs.disabled=false;er.textContent=say(x);return}if(done==='stay')return;await afterSale(done,after||(id?[id]:o.cur.concat(kind==='join'?got[0].cur:[])))};
  el.scrollIntoView({block:'nearest'});const first=F.querySelector('input,select');if(first)first.focus({preventScroll:true})}
async function afterSale(text,ids){S.form=null;S.touched=false;try{if(ids.length)await refreshPlots(ids);await loadSales();if(S.done){const t=PAYS.find(x=>x.ownership_id===S.done.w);S.done.pay=t&&t.id}if(mode==='view'&&sel>=0)renderDetail();msg(text)}catch(_){msg(text+' The page could not refresh, so reload it.',true)}renderSales();if(S.done)$('pSales').scrollTop=0}
// a small question box; gives the text, true, or null when cancelled
function askBox(title,text,label,yes){return new Promise(res=>{const d=document.createElement('dialog');d.innerHTML=`<form method="dialog" class="form" style="margin:0"><b>${title}</b><p style="margin:0">${text}</p>${label?`<label for="askT">${label}</label><input type="text" id="askT" required minlength="3" maxlength="300" autocomplete="off">`:''}<div class="row"><button class="primary" value="ok">${yes}</button><button value="no" formnovalidate>Go back</button></div></form>`;document.body.appendChild(d);d.onclose=()=>{const v=d.returnValue==='ok'?(label?d.querySelector('input').value.trim():true):null;d.remove();res(v)};d.showModal()})}

$('pSales').addEventListener('input',e=>{const t=e.target;if('q' in t.dataset){S.q[S.tab]=t.value}else if(t.dataset.f)S[t.dataset.f]=t.value;else return;S.more=200;salesOut()});
$('pSales').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset,id=S.view&&S.view.plot,o=S.view&&S.view.owner&&OWNERS[S.view.owner];
  if(d.plot)return openSales({plot:d.plot});if(d.owner)return openSales({owner:+d.owner});
  if(d.map){if(!formFree())return;S.form=null;$('sForm')&&($('sForm').innerHTML='');go('map');select(BYID[d.map],true);return}
  if(d.tab){if(!formFree())return;S.form=null;S.tab=d.tab;S.more=200;return renderSales()}
  if(d.sort){const c=S.sort[S.tab];S.sort[S.tab]=[d.sort,c[0]===d.sort?-c[1]:COLS[S.tab].find(x=>x[0]===d.sort)[4]||d.sort==='on'?-1:1];return salesOut()}
  if('more' in d){S.more+=500;return salesOut()}
  if(d.rec)return dlReceipt(PAYS.find(x=>x.id===+d.rec));
  if(d.cancel){const t=PAYS.find(x=>x.id===+d.cancel);if(!t||!formFree())return;const why=await askBox('Cancel this payment?',`${money(t.amount)}${t.paid_on?', '+day(t.paid_on):''}. It stays on record, crossed out, and no longer counts.`,'Why is it cancelled?','Cancel the payment');if(!why)return;try{await api.cancelPayment(t.id,why)}catch(x){return msg(say(x),true)}return afterSale('Payment cancelled.',[t.plot])}
  switch(d.act){case 'back':return backToList();case 'closeform':S.form=null;S.touched=false;$('sForm').innerHTML='';return;
    case 'another':S.done=null;S.view=null;S.form=null;renderSales();return openForm('newsale');
    case 'rates':return formBox('Standard rates',`<div class="grid2"><div><label for="rC">Commission, % of the price</label><input type="text" inputmode="decimal" id="rC" name="c" value="${+RATES.commission_pct}"></div><div><label for="rP">Processing, % of the price</label><input type="text" inputmode="decimal" id="rP" name="p" value="${+RATES.processing_pct}"></div></div><p class="note">Used for new sales only. Past sales keep their own amounts.</p>`,'Save',async v=>{const c=num(v.c),q=num(v.p);if(c==null||q==null||Number.isNaN(c)||Number.isNaN(q)||c+q>100)throw new Error('Write each rate as a number, such as 5 or 2.5');await api.saveRates({commission_pct:c,processing_pct:q});await loadSales();salesOut();msg('Rates saved.')});
    case 'newsale':case 'newpay':case 'sale':case 'pay':case 'terms':case 'owneredit':case 'join':if(!formFree())return;if(!salesReady)return msg('Still loading. Try again in a moment.');return openForm(d.act);
    case 'plotpdf':return dlReport([plot(id)]);case 'cert':return dlCert([plot(id)]);case 'ownercert':return dlCert(o.cur.map(plot).filter(Boolean));case 'ownerpdf':return ownerPdf(o);case 'listpdf':return listPdf();case 'listcsv':return listCsv();
    case 'ownermap':if(!formFree())return;go('map');$('clear').click();$('q').value=o.cur.join(', ');applyFilters();return;
    case 'undo':{if(await askBox('Undo this sale?','The present owner is taken off this plot and the owner before, if there was one, comes back.','','Undo the sale')){try{await api.undoSale(id)}catch(x){return msg(say(x),true)}return afterSale('Sale undone.',[id])}return}
    case 'removeowner':{if(await askBox('Remove this owner?',esc(o.name)+' has never had a plot.','','Remove')){try{await api.removeOwner(o.id)}catch(x){return msg(say(x),true)}S.view=null;return afterSale('Owner removed.',[])}}}});

// ---------- sales downloads ----------
async function dlReceipt(t){if(!t||!await pdfTools())return;const p=plot(t.plot),cur=TENURE[t.ownership_id]&&!TENURE[t.ownership_id].end,r=p.raw;
  try{await saveFile(`${t.plot}_receipt_${t.receipt_no||t.id}.pdf`.replace(/[^\w.-]+/g,'_'),ARFAReport.receipt({no:t.receipt_no||'R-'+String(t.id).padStart(5,'0'),date:day(t.paid_on)||'Not recorded',from:names(t.ownership_id),amount:t.amount,kind:t.kind,method:t.method,note:t.note,plot:(p.k||'Plot '+p.n)+', '+p.pid,road:p._road,price:cur?r.agreed_price:null,paid:cur?r.paid:null,balance:cur?r.balance:null,by:ME.full_name}).output('blob'));api.logReport([t.plot],'Receipt').catch(()=>{});msg('Receipt saved.')}
  catch(e){console.error(e);msg(e&&e.code==='declined'?'Download cancelled.':'Could not make the receipt.',true)}}
const TITLE={plots:'Sales list',pays:'Payments',owners:'Owners',cuts:'Commission'};
const filterText=()=>[S.tab==='plots'?SHOW.find(x=>x[0]===S.show)[1]:'',S.tab==='plots'&&S.block?'block '+S.block:'',S.tab==='plots'&&S.group?'group '+(S.group==='-'?'not recorded':S.group):'',S.tab==='owners'?S.kind:'',(S.tab==='pays'||S.tab==='cuts')&&S.from?'from '+day(S.from):'',(S.tab==='pays'||S.tab==='cuts')&&S.to?'to '+day(S.to):'',S.q[S.tab]&&'search “'+S.q[S.tab].trim()+'”'].filter(Boolean).join(', ');
async function pdfTools(){msg('Making the report…');try{await loadPdf();return true}catch(_){pdfReady=null;msg('Could not load the report tool. Try again.',true);return false}}
async function sendPdf(name,spec){if(!await pdfTools())return false;try{await saveFile(name,ARFAReport.tables({by:ME.full_name,...spec}).output('blob'));msg('Report saved.');return true}catch(e){console.error(e);msg(e&&e.code==='declined'?'Download cancelled.':'Could not make the report.',true);return false}}
const naira=v=>v==null||v===''?'':N(+v);
function listPdf(){if(S.tab!=='plots'&&!salesReady)return;const L=sorted(S.tab,salesRows()),sum=f=>L.reduce((a,x)=>a+(+f(x)||0),0);if(!L.length)return msg('Nothing to put in the list.');
  const T={plots:()=>({cols:[['Plot',26],['Plot ID',18],['Owner',45],['Status',20],['Price',25,1],['Paid',24,1],['Balance',24,1]],rows:L.map(p=>[p.k||'Plot '+p.n,p.pid,p.owner||'',p.status,naira(p.raw.agreed_price),p.owner&&(p.raw.agreed_price!=null||+p.raw.paid)?naira(p.raw.paid):'',naira(p.raw.balance)]),total:['Total','','','',naira(sum(p=>p.raw.agreed_price)),naira(sum(p=>p.owner?p.raw.paid:0)),naira(sum(p=>p.raw.balance))]}),
    pays:()=>({cols:[['Date',24],['Plot',27],['Owner',48],['Type',38],['Receipt',20],['Amount',25,1]],rows:L.map(t=>[day(t.paid_on)||'Not recorded',pname(t.plot),names(t.ownership_id),t.kind+(t.cancelled_at?' (cancelled)':''),t.receipt_no||'',(t.kind==='Refund'?'-':'')+naira(t.amount)]),total:['Counted','','','','',naira(sum(t=>t.cancelled_at?0:t.kind==='Refund'?-t.amount:t.amount))]}),
    owners:()=>({cols:[['Owner',64],['Kind',24],['Phone',34],['Plots',14,1],['Paid',23,1],['Balance',23,1]],rows:L.map(o=>[o.name,o.kind,o.phone||'',String(o.cur.length),o.paid?naira(o.paid):'',o.owed?naira(o.owed):''])}),
    cuts:()=>({cols:[['Date',20],['Plot',22],['Seller',31],['Buyer',31],['Price',21,1],['Commission',19,1],['Processing',18,1],['To seller',20,1]],rows:L.map(c=>[day(c.on),pname(c.plot),c.seller,names(c.id),naira(c.price),naira(c.commission),naira(c.processing),naira(c.net)]),total:['Total','','','',naira(sum(c=>c.price)),naira(sum(c=>c.commission)),naira(sum(c=>c.processing)),naira(sum(c=>c.net))]})}[S.tab]();
  sendPdf(listName()+'.pdf',{title:TITLE[S.tab],sub:`${N(L.length)} ${L.length===1?'row':'rows'}. ${filterText()}`.trim(),note:'Amounts are in naira.',sections:[T]})}
const listName=()=>{const t=filterText().replace(/^All plots(, )?|^Plots with an owner(, )?/,'');return fileOf(TITLE[S.tab]+(t?', '+t:''))};
async function listCsv(){if(S.tab!=='plots'&&!salesReady)return;const L=sorted(S.tab,salesRows());if(!L.length)return msg('Nothing to download.');
  const [h,f]={plots:[['plot_id','plot_address','block','group','status','owner','previous_owners','phone','owner_since','price','paid','balance'],p=>[p.pid,p.k,p.b,p.group,p.status,p.owner,p.raw.previous_owners,p.phone,p.raw.owner_since,p.raw.agreed_price,p.owner?p.raw.paid:'',p.raw.balance]],pays:[['date','plot_id','plot_address','owner','type','method','receipt_no','amount','note','cancelled','cancel_reason'],t=>[t.paid_on,t.plot,pname(t.plot),names(t.ownership_id),t.kind,t.method,t.receipt_no,t.amount,t.note,t.cancelled_at?'yes':'',t.cancel_reason]],owners:[['owner','kind','contact_person','phone','second_phone','email','address','permanent_address','plots_now','paid','balance','plot_addresses'],o=>[o.name,o.kind,o.contact_person,o.phone,o.phone2,o.email,o.address,o.permanent_address,o.cur.length,o.paid,o.owed,o.cur.map(pname).join(', ')]],cuts:[['date','plot_id','plot_address','seller','buyer','price','commission','processing','to_seller'],c=>[c.on,c.plot,pname(c.plot),c.seller,names(c.id),c.price,c.commission,c.processing,c.net]]}[S.tab];
  try{await saveFile(listName()+'.csv','\ufeff'+h.join(',')+'\n'+L.map(x=>f(x).map(csvCell).join(',')).join('\n'),'text/csv');msg('CSV saved.')}catch(e){msg(e&&e.code==='declined'?'Download cancelled.':'Could not download the CSV.',true)}}
async function ownerPdf(o){let R;try{R=await api.ownerReport(o.id)}catch(x){return msg(say(x),true)}const P=R.plots.slice().sort((a,b)=>coll.compare(a.address||'',b.address||'')),now=P.filter(x=>!x.to),past=P.filter(x=>x.to),raw=x=>(plot(x.plot_id)||{raw:{}}).raw;
  const joint=now.some(x=>/ & /.test(raw(x).current_owner||''));
  if(await sendPdf(`ARFA_owner_${o.name.replace(/[^A-Za-z0-9]+/g,'_').slice(0,50)}.pdf`,{title:o.name,kicker:'Owner report',facts:[['Kind',o.kind],['Contact person',o.contact_person],['Phone',[o.phone,o.phone2].filter(Boolean).join(', ')||'Not recorded'],['Email',o.email],['Address',o.address],['Permanent address',o.permanent_address],['Plots now',String(now.length)],['Total paid',naira(o.paid)],['Total balance',naira(o.owed)]].filter(x=>x[1]),note:'Amounts are in naira.'+(joint?' Where a plot has joint owners, the amounts are for the whole plot.':''),
    sections:[{head:'Plots',cols:[['Plot',32],['Plot ID',20],['Area (sq m)',18,1],['Status',20],['Owner since',24],['Price',23,1],['Paid',22,1],['Balance',23,1]],rows:now.map(x=>[x.address||x.plot_id,x.plot_id,naira(x.area_m2),x.status,day(x.from)||'Not recorded',naira(x.agreed_price),x.agreed_price!=null||+raw(x).paid?naira(raw(x).paid):'',naira(raw(x).balance)]),empty:'No plots at present.'},
      ...(past.length?[{head:'Plots held in the past',cols:[['Plot',40],['Plot ID',24],['From',34],['To',34],['Price',24,1]],rows:past.map(x=>[x.address||x.plot_id,x.plot_id,day(x.from)||'Not recorded',day(x.to),naira(x.agreed_price)])}]:[]),
      {head:'Payments',cols:[['Date',28],['Plot',34],['Type',40],['Paid by',28],['Receipt',28],['Amount',24,1]],rows:R.payments.map(t=>[day(t.paid_on)||'Not recorded',pname(t.plot_id),t.kind+(t.cancelled?' (cancelled)':''),t.method||'',t.receipt_no||'',(t.kind==='Refund'?'-':'')+naira(t.amount)]),empty:'No payments recorded.'}]}))api.logOwnerReport(o.id).catch(()=>{})}
// ---------- one plot, as the database gives it ----------
const money=n=>n==null?'':'₦'+Number(n).toLocaleString('en-US',{maximumFractionDigits:2});
const day=d=>d?new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'';
const when=d=>new Date(d).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
// where the plot stands with KADGIS. An empty status means nobody has recorded it, which is not the same as None
const landText=r=>{const issued=r.cofo_status==='Processed',past=issued&&r.owner_since&&r.owner_since>r.cofo_date;
  return {brief:issued?(r.cofo_number?r.cofo_number+', ':'Issued ')+day(r.cofo_date):r.cofo_status||'Not recorded',kadgis:r.kadgis_status?r.kadgis_status+(r.kadgis_date&&r.kadgis_status!=='None'?', '+day(r.kadgis_date):''):'Not recorded',kdl:r.kdl_number||'None',cofo:issued?`Processed, issued ${day(r.cofo_date)}${r.cofo_number?', no. '+r.cofo_number:''}`:r.cofo_status||'Not recorded',collected:issued?r.cofo_collected?day(r.cofo_collected):'Not collected yet':'',past}};
const areaOf=g=>{let t=0;g.forEach((r,k)=>{let a=0;for(let i=0,j=r.length-1;i<r.length;j=i++)a+=r[j][0]*r[i][1]-r[i][0]*r[j][1];t+=(k?-1:1)*Math.abs(a/2)});return Math.round(t*100)/100};
function shape(r){const g=r.outline||[[[0,0],[0,0],[0,0]]],p={raw:r,pid:r.plot_id,k:r.block?r.address:null,b:r.block,n:r.plot_no,lu:r.land_use,ap:r.area_m2==null?null:+r.area_m2,ad:areaOf(g),bc:r.beacons,d:r.sides||[],g,nt:r.note,rv:r.needs_review,status:r.status,owner:r.current_owner,phone:r.phone,group:r.plot_group,density:r.density};
  p.land=landText(r);p._p=pathOf(g);p._bb=bbox(g);p._c=centroid(g[0]);dress(p);return p}
function dress(p){const rid=p.raw.road_id;p._road=roadName(rid);p._rids=[...new Set([rid,...(BASE.adj[p.pid]||[])])].filter(Boolean);p._also=p._rids.filter(x=>x!==rid).map(roadName).filter(Boolean);p.rd=p._rids.map(x=>[(ROADS[x]||{}).name,(ROADS[x]||{}).code]);
  const c=(ROADS[rid]||{}).code;p._hay=norm([p.pid,p.k,p.n,p.b,'block '+p.b,p.lu,p._road,c?'road '+c:'',p._also.join(' '),p.bc,p.owner,p.raw.previous_owners,p.phone,p.group].join(' '))}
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
   <div class="row" style="margin:8px 0"><button class="primary" type="button" id="bEdit">${admin()?'Edit plot':'Ask for a change'}</button>${admin()&&!noSale(p)?'<button type="button" id="bSell">Sell this plot</button>':''}<button type="button" id="bSale">Sales record</button><button type="button" id="dlOne">Plot report (PDF)</button>${canCert(p)?`<button type="button" id="dlCert">${certName(p)} (PDF)</button>`:''}</div>
   <dl class="facts">${row('Plot ID',p.pid)}${row('Block',p.b||'not assigned')}${row('Plot no.',p.n)}${row('Road',p._road||'not assigned')}${row('Also adjoins',p._also.join(', '))}
   <dt>Area</dt><dd>${p.ap?'<b>'+esc(p.ap.toLocaleString('en-US'))+' m²</b>':'not labelled on the survey drawing'}</dd>${row('Density',p.density)}${row('Group',p.group||'not recorded')}${row('Land use',p.lu)}${row('Reserved for',r.reserved_for)}${row('Beacons',p.bc||'none found')}${row('Note',p.nt)}</dl>
   ${p.rv?`<div class="flag">Needs review: ${esc(p.rv)}</div>`:''}
   <h3>Owner</h3><dl class="facts">${row('Current owner',p.owner||'none recorded')}${row('Previous owners',r.previous_owners)}${p.owner?row('Phone',p.phone||'not recorded'):''}${row('Owner since',p.owner?day(r.owner_since)||'date not recorded':'')}${row('Price',money(r.agreed_price))}${p.owner&&(r.agreed_price!=null||+r.paid)?row('Paid',money(r.paid)):''}${r.balance!=null?row('Balance',money(r.balance)):''}${row('Beneficiary of the sale',r.sale_beneficiary)}${row('Note in the sheets',r.ownership_note)}</dl>
   <h3>KADGIS and CofO</h3>${p.land.past?'<div class="flag">The CofO was issued before the present owner got this plot, so it is in a previous owner’s name.</div>':''}<dl class="facts">${row('KADGIS processing',p.land.kadgis)}${row('KDL number',p.land.kdl)}${row('CofO',p.land.cofo)}${row('CofO collected',p.land.collected)}</dl>
   ${admin()?`<div class="row" style="margin:8px 0"><button type="button" id="bLand">Update land record</button>${r.cofo_status==='Processed'?'':'<button type="button" id="bCofo">Record CofO issued</button>'}</div>`:''}
   <details id="dPast"><summary>Past owners and payments</summary><div class="note">Loading…</div></details>
   <details><summary>Dimensions and beacons</summary><div class="tablewrap"><table><thead><tr><th>Side (beacons)</th><th>Length m</th><th>Bearing</th></tr></thead><tbody>${dims}</tbody></table></div><p class="note">Area, lengths and bearings are the ones labelled on the survey drawing. Lengths in brackets are measured from the map where the drawing has no label.</p></details>
   ${r.sheet_history?`<details><summary>From the 2026 master table</summary>${r.sheet_history.split(' | ').map(t=>`<p class="note" style="margin:4px 0;overflow-wrap:anywhere">${esc(t)}</p>`).join('')}</details>`:''}
   ${admin()?'<details id="dHist"><summary>Changes made to this plot</summary><div class="note">Loading…</div></details>':''}</div>`;
  $('bEdit').onclick=()=>openEdit([p.pid]);$('dlOne').onclick=()=>dlReport([p]);if($('dlCert'))$('dlCert').onclick=()=>dlCert([p]);if($('bLand'))$('bLand').onclick=()=>landBox(p);if($('bCofo'))$('bCofo').onclick=()=>landBox(p,true);if($('bSell'))$('bSell').onclick=()=>sellPlot(p.pid);$('bSale').onclick=()=>{if(S.form&&S.touched&&!(S.view&&S.view.plot===p.pid)){go('sales');formFree();return}if(!(S.view&&S.view.plot===p.pid&&S.form)){S.form=null;S.touched=false;S.view={plot:p.pid}}go('sales');$('pSales').scrollTop=0;if(innerWidth<=820)scrollTo(0,0)};
  once($('dPast'),async el=>{const [c,t]=await Promise.all([api.chain([p.pid]),api.payments(p.pid)]);c.sort((a,b)=>(a.start_date||'').localeCompare(b.start_date||'')||a.ownership_id-b.ownership_id);
    el.innerHTML=(c.length?`<ol class="hist">${c.map(x=>`<li>${esc(x.owners)} · ${esc(x.acquired)} · ${x.start_date?day(x.start_date):'date not recorded'}${x.end_date?' to '+day(x.end_date):' · current'}</li>`).join('')}</ol>`:'<p>No owners recorded.</p>')+(t.length?`<div class="tablewrap"><table><thead><tr><th>Date</th><th>Type</th><th>Amount</th></tr></thead><tbody>${t.map(x=>`<tr><td>${day(x.paid_on)||'not recorded'}</td><td>${esc(x.kind)}${x.cancelled_at?' (cancelled)':''}</td><td class="num">${money(x.amount)}</td></tr>`).join('')}</tbody></table></div>`:'<p>No payments recorded.</p>')});
  if(admin())once($('dHist'),async el=>{const h=(await api.history(p.pid)).filter(x=>x.after);el.innerHTML=h.length?`<ul class="hist">${h.map(x=>`<li>${when(x.at)} · ${esc(who(x.who))} · ${changeText(x.after,x.before)}</li>`).join('')}</ul>`:'<p>No changes yet.</p>'})}
function once(d,f){d.addEventListener('toggle',()=>{if(!d.open||d._done)return;d._done=true;const el=d.querySelector('div');f(el).catch(e=>{d._done=false;el.textContent='Could not load this. '+say(e)})})}
const who=id=>id?(PEOPLE[id]&&PEOPLE[id].full_name)||(ME&&id===ME.id&&ME.full_name)||'Someone':'Loaded with the data';

// ---------- land record ----------
const LAND=['None','On-going','Processed'];
function landBox(p,issued){const r=p.raw,sel=(k,t,v)=>`<div><label for="l_${k}">${t}</label><select id="l_${k}" name="${k}"><option value="">Not recorded</option>${LAND.map(x=>`<option${x===v?' selected':''}>${x}</option>`).join('')}</select></div>`,date=(k,t,v)=>`<div><label for="l_${k}">${t}</label><input type="date" id="l_${k}" name="${k}" max="${today()}" value="${v||''}"></div>`,text=(k,t,v)=>`<div><label for="l_${k}">${t}</label><input type="text" id="l_${k}" name="${k}" maxlength="60" autocomplete="off" value="${esc(v||'')}"></div>`;
  return formBox(`Land record of ${esc(p.k||p.pid)}`,`<div class="grid2">${sel('kadgis_status','KADGIS processing',r.kadgis_status)}${date('kadgis_date','Since',r.kadgis_date)}</div>${text('kdl_number','KDL number',r.kdl_number)}
    ${sel('cofo_status','CofO',issued?'Processed':r.cofo_status)}<div id="l_more"><div class="grid2">${date('cofo_date','Date issued by KADGIS',r.cofo_date)}${text('cofo_number','CofO number',r.cofo_number)}</div>${date('cofo_collected','Collected by the owner on (leave empty if it is still in the office)',r.cofo_collected)}</div><p class="note" id="l_note" hidden></p>`,'Save',
    async(v,F)=>{if(v.cofo_status==='Processed'&&!v.cofo_date)throw new Error('Enter the date the CofO was issued');await api.saveLand({plot:p.pid,...v});await refreshPlots([p.pid]);if(mode==='view')renderDetail();if(!$('pSales').hidden&&!S.form)renderSales();msg('Land record saved.')},
    F=>{const E=F.elements,look=()=>{F.querySelector('#l_more').hidden=E.cofo_status.value!=='Processed';const k=norm(E.kdl_number.value),twin=k&&PLOTS.find(x=>x!==p&&norm(x.raw.kdl_number)===k),n=F.querySelector('#l_note');n.hidden=!twin;n.textContent=twin?`This KDL number is already on ${twin.k||twin.pid}. Check it before saving.`:''};
      E.kadgis_status.onchange=()=>{E.kadgis_date.value=E.kadgis_status.value&&E.kadgis_status.value!=='None'?today():''};F.addEventListener('input',look);F.addEventListener('change',look);look();if(issued)E.cofo_date.focus()})}
// a small form in a box. It stays open, with the reason, until the save works
function formBox(title,body,yes,save,ready){const d=document.createElement('dialog');d.innerHTML=`<form class="form" style="margin:0"><b>${title}</b>${body}<p class="err" role="alert"></p><div class="row"><button class="primary" type="submit">${yes}</button><button type="button" data-no>Go back</button></div></form>`;document.body.appendChild(d);d.onclose=()=>d.remove();const F=d.querySelector('form');F.querySelector('[data-no]').onclick=()=>d.close();
  F.onsubmit=async e=>{e.preventDefault();const b=F.querySelector('.primary'),er=F.querySelector('.err');if(b.disabled)return;b.disabled=true;er.textContent='';try{await save(Object.fromEntries([...new FormData(F)].map(([k,v])=>[k,v.trim()||null])),F);d.close()}catch(x){er.textContent=say(x);b.disabled=false}};d.showModal();if(ready)ready(F)}

// ---------- editing ----------
const LABEL={plot_no:'Plot number',block:'Block',road_id:'Road',plot_group:'Group',density_override:'Density',land_use:'Land use',note:'Note',reserved_for:'Reserved for',for_sale:'For sale',disputed:'Disputed',dispute_reason:'Reason for dispute',needs_review:'Needs review',kadgis_status:'KADGIS processing',kadgis_date:'KADGIS date',kdl_number:'KDL number',cofo_status:'CofO',cofo_number:'CofO number',cofo_date:'CofO issued',cofo_collected:'CofO collected'};
const show=(k,v)=>/_date$|_collected$/.test(k)?day(v)||'none':k==='road_id'?roadName(v)||'none':k==='density_override'&&!v?'set by block':typeof v==='boolean'?(v?'yes':'no'):v==null||v===''?'none':String(v);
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
const seenText=p=>p.seen?'Last here '+when(p.seen):'Has not signed in yet';
function renderPeople(){const all=Object.values(PEOPLE),L=all.filter(p=>!p.removed_at).sort((a,b)=>a.active-b.active||a.full_name.localeCompare(b.full_name)),gone=all.filter(p=>p.removed_at);
  $('pPeople').innerHTML=`<h2>People</h2><p class="note">New accounts stay off until an admin switches them on. Admins can change anything. Employees can look, print and ask for changes. Switch someone off to pause them; remove them when they have left for good.</p>${L.map(p=>`<div class="item" data-p="${esc(p.id)}"><p><b>${esc(p.full_name||'No name')}</b>${p.id===ME.id?' (you)':''} <span class="note">${esc(p.email||'')}</span></p><p class="note">${seenText(p)}</p><div class="row"><div><label for="u${esc(p.id)}">User name</label><input type="text" id="u${esc(p.id)}" value="${esc(p.username||'')}" maxlength="30" autocapitalize="none" spellcheck="false" autocomplete="off"></div><button data-do="user" style="align-self:end">Save user name</button></div><p><span class="pill">${p.active?(p.role==='admin'?'Admin':'Employee'):'Switched off'}</span></p><p class="err" role="alert"></p>
    <div class="row">${p.active?`<button data-do="role">${p.role==='admin'?'Make employee':'Make admin'}</button><button data-do="off">Switch off</button>`:'<button class="primary" data-do="on">Switch on as employee</button>'}<button data-do="log">See activity</button>${p.id===ME.id?'':'<button class="danger" data-do="remove">Remove</button>'}</div></div>`).join('')}
   ${gone.length?`<details><summary>Removed users (${gone.length})</summary>${gone.map(p=>`<div class="item" data-p="${esc(p.id)}"><p><b>${esc(p.full_name||'No name')}</b> <span class="note">${esc(p.email||'')} · removed ${day(p.removed_at)}</span></p><div class="row"><button data-do="log">See activity</button></div></div>`).join('')}</details>`:''}`}
$('pPeople').addEventListener('click',async e=>{const b=e.target.closest('button[data-do]');if(!b)return;const it=b.closest('.item'),p=PEOPLE[it.dataset.p],d=b.dataset.do;if(d==='log'){AC=AC0();AC.who=p.id;return go('activity')}
  if(d==='remove'){if(!await askBox('Remove '+esc(p.full_name||p.email||'this user')+'?','They can no longer sign in, and this cannot be undone. Their name stays in the activity list. To come back they would need a new account.','','Remove'))return;for(const x of it.querySelectorAll('button'))x.disabled=true;try{await api.removePerson(p.id);await loadPeople();renderPeople();return msg('User removed.')}catch(x){it.querySelector('.err').textContent=say(x);for(const y of it.querySelectorAll('button'))y.disabled=false;return}}
  for(const x of it.querySelectorAll('button'))x.disabled=true;
  try{const un=it.querySelector('input').value.trim().toLowerCase();if(d==='user'&&!okUser(un))throw new Error(USER_RULE);await api.setPerson(p.id,d==='user'?{username:un}:d==='on'?{active:true,role:'employee'}:d==='off'?{active:false}:{role:p.role==='admin'?'employee':'admin'});
    if(p.id===ME.id&&d!=='user'){start(ME.id);return}await loadPeople();renderPeople();msg('Saved.')}
  catch(x){it.querySelector('.err').textContent=say(x);for(const y of it.querySelectorAll('button'))y.disabled=false}});

// ---------- activity: who signed in, and what was changed or printed ----------
const AC0=()=>({who:'',area:'',from:'',to:'',rows:[],start:0,more:false,run:0}),AREAS=[['','Everything'],['Sign-ins','Sign-ins'],['Sales','Sales and payments'],['Plots','Plots'],['Owners','Owners'],['Requests','Change requests'],['Reports','Reports and certificates'],['People','User accounts'],['Lists','Blocks, roads and lists']],PAGE=400;
let AC=AC0(),acRun=0;
const OWN_LABEL={name:'Name',kind:'Kind',contact_person:'Contact person',phone:'Phone',phone2:'Second phone',email:'Email',address:'Address',permanent_address:'Permanent address',next_of_kin:'Next of kin',next_of_kin_phone:'Next of kin phone'};
const diff=(L,x)=>Object.keys(x.after||{}).filter(k=>L[k]).map(k=>`${L[k]} ${esc(show(k,(x.before||{})[k]))} → ${esc(show(k,x.after[k]))}`).join('; ');
// one press of a button can change several tables at once. Those rows share a time and a person, and are told as one line.
function actLines(G){const by=(t,a)=>G.filter(x=>x.table_name===t&&(!a||x.action===a)),P=id=>`<b>${esc(pname(id))}</b>`,some=L=>L.slice(0,5).map(P).join(', ')+(L.length>5?` and ${L.length-5} more`:''),oname=id=>(OWNERS[id]||{}).name||'a removed owner',plotOf=w=>(TENURE[w]||{}).plot,out=[];
  for(const x of by('sign_ins'))out.push(x.action);
  for(const k of ['Certificate','Receipt','Report']){const L=by('report_log',k),p=L.filter(x=>x.after.plot_id).map(x=>x.after.plot_id);if(p.length)out.push(`${k==='Certificate'?(p.length>1?'Made certificates':'Made a certificate'):k==='Receipt'?'Printed a payment receipt':'Printed a plot report'} for ${some(p)}`);for(const x of L)if(x.after.owner_id)out.push(`Printed the owner report of <b>${esc(oname(x.after.owner_id))}</b>`)}
  const made=by('ownerships','insert'),gone=by('ownerships','delete'),paidNow=by('transactions','insert');
  for(const x of made){const n=G.filter(y=>y.table_name==='ownership_owners'&&y.action==='insert'&&y.after.ownership_id===x.after.id).map(y=>oname(y.after.owner_id)).join(' and ');out.push(`Recorded a new owner of ${P(x.record)}: ${esc(n||'?')} (${esc(x.after.acquired.toLowerCase())}${x.after.agreed_price!=null?', price '+money(x.after.agreed_price):''})`)}
  for(const x of gone)out.push(`Undid the sale of ${P(x.record)}`);
  if(!made.length&&!gone.length)for(const x of by('ownerships','update')){const a=x.after,b=x.before||{},t=[];if('agreed_price' in a)t.push(`price ${b.agreed_price==null?'none':money(b.agreed_price)} → ${a.agreed_price==null?'none':money(a.agreed_price)}`);if('settled' in a)t.push(a.settled?'marked as fully paid':'no longer marked as fully paid');if('reference_no' in a)t.push(`reference ${esc(b.reference_no||'none')} → ${esc(a.reference_no||'none')}`);if('end_date' in a)t.push(a.end_date?'ownership ended '+day(a.end_date):'ownership opened again');out.push(`Changed the sale of ${P(x.record)}${t.length?': '+t.join('; '):''}`)}
  for(const x of by('sale_deductions')){const a=x.after||{},pl=plotOf(x.record);out.push(x.action==='insert'?`Commission ${money(a.commission)||'₦0'} and processing ${money(a.processing)||'₦0'} taken off`:`Changed the deductions${pl?' of '+P(pl):''}: ${['commission','processing'].filter(k=>k in a).map(k=>`${k} ${money((x.before||{})[k])||'₦0'} → ${money(a[k])||'₦0'}`).join('; ')}`)}
  for(const x of by('sale_rates'))out.push('Changed the standard rates: '+Object.keys(x.after||{}).map(k=>`${k.replace('_pct','')} ${+(x.before||{})[k]}% → ${+x.after[k]}%`).join('; '));
  for(const x of paidNow){const p=plotOf(x.after.ownership_id)||(made.find(m=>m.after.id===x.after.ownership_id)||{}).record;out.push(`Recorded a payment of ${money(x.after.amount)} (${esc(x.after.kind.toLowerCase())})${p?' for '+P(p):''}`)}
  for(const x of by('transactions','update')){const t=PAYS.find(y=>y.id===+x.record);if(x.after.cancelled_at)out.push(`Cancelled ${t?`a payment of ${money(t.amount)} for ${P(t.plot)}`:'a payment'}${x.after.cancel_reason?': '+esc(x.after.cancel_reason):''}`)}
  const joined=by('owners','delete'),links=by('ownership_owners');
  if(!made.length&&!gone.length){for(const x of joined){const k=links.find(y=>y.action==='insert');out.push(k||links.length?`Joined the owner record of <b>${esc(x.before.name)}</b>${k?` into <b>${esc(oname(k.after.owner_id))}</b>`:' into another record'}`:`Removed the owner <b>${esc(x.before.name)}</b>`)}
    if(!joined.length){for(const w of [...new Set(links.map(y=>(y.after||y.before).ownership_id))])out.push(`Changed the owners of ${plotOf(w)?P(plotOf(w)):'a plot'}`);for(const x of by('owners','insert'))out.push(`Added the owner <b>${esc(x.after.name)}</b>`)}}
  if(!joined.length)for(const x of by('owners','update'))out.push(`Changed the owner <b>${esc(oname(x.record))}</b>: ${diff(OWN_LABEL,x)}`);
  const pl=by('plots','update').filter(x=>!made.length||Object.keys(x.after).some(k=>k!=='for_sale')),same=pl.length>1&&pl.every(x=>JSON.stringify(x.after)===JSON.stringify(pl[0].after));
  if(same)out.push(`Changed ${pl.length} plots, ${some(pl.map(x=>x.record))}: ${changeText(pl[0].after)}`);else{for(const x of pl.slice(0,6))out.push(`Changed ${P(x.record)}: ${changeText(x.after,x.before||{})||'details'}`);if(pl.length>6)out.push(`Changed ${pl.length-6} more plots`)}
  for(const x of by('change_requests'))out.push(x.action==='insert'?`Asked for a change to ${P(x.record)}: ${changeText(x.after.changes||{})}${x.after.reason?`. Reason: ${esc(x.after.reason)}`:''}`:x.after&&x.after.state?`${esc(x.after.state)} the request for ${P(x.record)}${x.after.decision_note?': '+esc(x.after.decision_note):''}`:`Changed the request for ${P(x.record)}`);
  for(const x of by('profiles')){const n=`<b>${esc(who(x.record))}</b>`,a=x.after||{};if(x.action==='insert')out.push(`New account asked for by ${n}`);else if(a.removed_at)out.push(`Removed the user ${n}`);else{const t=[];if('active' in a)t.push(a.active?'switched on':'switched off');if('role' in a)t.push(a.role==='admin'?'made admin':'made employee');if('username' in a)t.push(`user name ${esc((x.before||{}).username||'none')} → ${esc(a.username||'none')}`);if('full_name' in a)t.push(`name → ${esc(a.full_name)}`);if('email' in a)t.push('email changed');out.push(`${n}: ${t.join(', ')||'account changed'}`)}}
  const known=['sign_ins','report_log','ownerships','ownership_owners','transactions','owners','plots','change_requests','profiles','sale_deductions','sale_rates'],LIST={blocks:'block',roads:'road',plot_groups:'group',density_bands:'density band',owner_identity:'identification of owner',files:'file'},VERB={insert:'Added',update:'Changed',delete:'Removed'};
  for(const x of G)if(!known.includes(x.table_name))out.push(`${VERB[x.action]||esc(x.action)} the ${LIST[x.table_name]||esc(x.table_name)} <b>${esc(x.table_name==='roads'?roadName(x.record)||x.record:x.table_name==='owner_identity'?oname(x.record):x.record)}</b>`);
  return out}
function renderActivity(){const people=Object.values(PEOPLE).sort((a,b)=>!!a.removed_at-!!b.removed_at||a.full_name.localeCompare(b.full_name)),opt=(L,v)=>L.map(o=>`<option value="${esc(o[0])}"${o[0]===v?' selected':''}>${esc(o[1])}</option>`).join('');
  $('pActivity').innerHTML=`<h2>Activity</h2><p class="note">Who signed in, and everything that was changed or printed. This list cannot be edited.</p><div class="tools" style="margin-top:14px">
   <div><label for="a_who">Person</label><select id="a_who" data-f="who">${opt([['','Everyone'],...people.map(p=>[p.id,(p.full_name||p.email||'No name')+(p.removed_at?' (removed)':'')])],AC.who)}</select></div><div><label for="a_area">Show</label><select id="a_area" data-f="area">${opt(AREAS,AC.area)}</select></div>
   <div><label for="a_from">From</label><input type="date" id="a_from" data-f="from" value="${AC.from}"></div><div><label for="a_to">To</label><input type="date" id="a_to" data-f="to" value="${AC.to}"></div></div><div id="aOut"><p class="note">Loading…</p></div>`;
  loadActivity(true)}
async function loadActivity(fresh){const my=++acRun,out=$('aOut');if(fresh){AC.rows=[];AC.start=0}
  try{const d=(s,n)=>{if(!s)return '';const x=new Date(s+'T00:00:00');x.setDate(x.getDate()+n);return x.toISOString()},[R]=await Promise.all([api.activity({who:AC.who,area:AC.area,from:d(AC.from,0),to:d(AC.to,1),start:AC.start,size:PAGE}),fresh?loadSales().catch(()=>{}):null,fresh?loadPeople().catch(()=>{}):null]);
    if(my!==acRun||!ME)return;const have=new Set(AC.rows.map(x=>x.id));AC.rows.push(...R.filter(x=>!have.has(x.id)));AC.start+=R.length;AC.more=R.length===PAGE;drawActivity()}
  catch(x){if(my===acRun&&out)out.innerHTML=`<p class="err" role="alert">${esc(say(x))}</p>`}}
function drawActivity(){const out=$('aOut');if(!out)return;const G=new Map();for(const x of AC.rows){const k=x.at+'|'+x.who;G.has(k)?G.get(k).push(x):G.set(k,[x])}
  let last='',h='';for(const L of G.values()){const lines=actLines(L);if(!lines.length)continue;const d=new Date(L[0].at),t=d.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});if(t!==last){h+=`${last?'</ul>':''}<h3>${t}</h3><ul class="act">`;last=t}
    const self=!L[0].who;h+=`<li><time>${d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}</time><span class="by">${self?'':esc(who(L[0].who))}</span><div>${lines.map(x=>`<p>${x}</p>`).join('')}</div></li>`}
  out.innerHTML=(h?h+'</ul>':'<p class="note" style="margin-top:18px">Nothing here for this choice.</p>')+(AC.more?'<p><button data-more>Show older</button></p>':'')}
$('pActivity').addEventListener('change',e=>{const f=e.target.dataset.f;if(!f)return;AC[f]=e.target.value;$('aOut').innerHTML='<p class="note">Loading…</p>';loadActivity(true)});
$('pActivity').addEventListener('click',e=>{const b=e.target.closest('[data-more]');if(b){b.disabled=true;loadActivity(false)}});

// ---------- downloads ----------
// downloads are named after what was chosen on the map page, such as "Infrastructure" or "Block A12, Sold"
const fileOf=t=>t.replace(/[\\/:*?"<>|\u0000-\u001f]+/g,' ').replace(/\s+/g,' ').replace(/^[. ]+|[. ]+$/g,'').slice(0,110).trim();
function chosen(){if(!isActive)return 'All plots';const v=k=>$(k).value,t=k=>$(k).selectedOptions[0].text,q=$('q').value.replace(/\s+/g,' ').trim(),mn=v('fMin'),mx=v('fMax'),out=[];
  if(v('fGroup'))out.push(v('fGroup')==='-'?'No group':t('fGroup'));if(v('fBlock'))out.push('Block '+v('fBlock'));if(v('fRoad'))out.push(t('fRoad'));if(v('fStatus'))out.push(t('fStatus'));if(v('fUse'))out.push(t('fUse'));if(v('fLand'))out.push(t('fLand'));
  if(mn||mx)out.push(mn&&mx?`${mn} to ${mx} m²`:mn?`from ${mn} m²`:`up to ${mx} m²`);if($('fReview').checked)out.push('Needs review');
  if(q)out.push(listMode?`${match.size} listed plots`:q[0].toUpperCase()+q.slice(1,60));return out.join(', ')}
async function saveFile(filename,data,type){if(window.claude&&claude.use){const d=await claude.use('downloads');if(!d)throw new Error('Downloads are not available in this view');return d.save({filename,data})}
  const u=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type})),a=document.createElement('a');a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)}
const csvCell=v=>{v=v==null?'':String(v);if(/^[=+\-@\t\r]/.test(v))v="'"+v;return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
$('dlCsv').onclick=async()=>{const L=isActive?[...match].map(i=>PLOTS[i]):PLOTS;if(!L.length)return msg('No plots to download.');const A=admin();
  const head=['plot_id','plot_address','block','road','plot_no','area_m2','density','group','land_use','status',...(A?['owner','previous_owners','phone','price','paid','balance','sale_beneficiary','ownership_note']:[]),'kadgis_processing','kadgis_date','kdl_number','cofo','cofo_number','cofo_date','cofo_collected','beacons','dimensions','note','needs_review'];
  const rows=L.map(p=>[p.pid,p.k,p.b,p._road,p.n,p.ap,p.density,p.group,p.lu,p.status,...(A?[p.owner,p.raw.previous_owners,p.phone,p.raw.agreed_price,p.raw.paid,p.raw.balance,p.raw.sale_beneficiary,p.raw.ownership_note]:[]),p.raw.kadgis_status,p.raw.kadgis_date,p.raw.kdl_number,p.raw.cofo_status,p.raw.cofo_number,p.raw.cofo_date,p.raw.cofo_collected,p.bc,p.d.map(d=>`${d[0]||'?'}-${d[1]||'?'} ${d[2]??d[4]}m ${d[3]||''}`.trim()).join(' | '),p.nt,p.rv].map(csvCell).join(','));
  try{await saveFile(fileOf(chosen())+'.csv','\ufeff'+head.join(',')+'\n'+rows.join('\n'),'text/csv');msg('CSV saved.')}catch(e){msg(e&&e.code==='declined'?'Download cancelled.':'Could not download the CSV.',true)}};
const VER='18';let pdfReady=null;
const b64=async u=>{const x=await fetch(u+'?v='+VER);if(!x.ok)throw new Error(u);const b=await x.blob();return new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result);f.onerror=no;f.readAsDataURL(b)})};
// the reports still work, without the logo, if a picture is missing
async function loadArt(){const A=ARFAReport.art,img=async(k,u)=>{const src=await b64(u),i=new Image();i.src=src;await i.decode();A[k]={src,w:i.naturalWidth,h:i.naturalHeight}};await Promise.allSettled([img('eco','logo-eco.png'),img('hold','logo-holdings.png'),b64('certificate-font.ttf').then(s=>{A.font=s.split(',')[1]})])}
const loadPdf=()=>pdfReady=pdfReady||loadJs('jspdf.umd.min.js').then(()=>loadJs('report.js?v='+VER)).then(loadArt);
const loadJs=u=>new Promise((ok,no)=>{const e=document.createElement('script');e.src=u;e.onload=ok;e.onerror=()=>{e.remove();no(new Error(u))};document.head.appendChild(e)});
const pdfBase=()=>({...BASE,blocks:BASE.blocks.map(b=>({...b,b:b._name||b.b})),roads:BASE.roads.map(r=>({...r,n:(ROADS[r.id]||{}).name,c:(ROADS[r.id]||{}).code}))});
// certificates: a fully paid plot gets one of ownership, any other owned plot gets one of allocation
const canCert=p=>admin()&&!!p.owner&&!p.raw.disputed,certName=p=>p.status==='Sold'?'Certificate of ownership':'Certificate of allocation';
async function dlCert(list){list=list.filter(canCert);if(!list.length)return msg('There is no plot here that can have a certificate.',true);if(list.length>50)return msg(`Up to 50 certificates can be made at once and this is ${list.length}.`,true);
  if(!await pdfTools())return;msg('Making the certificate…');
  try{const now={};for(const c of await api.chain(list.map(p=>p.pid)))if(!c.end_date)now[c.plot_id]=c;
    const certs={},date=new Date().toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});for(const p of list){const c=now[p.pid];if(!c)throw new Error('No owner record for '+p.pid);const full=p.status==='Sold';
      certs[p.pid]={full,title:full?'Certificate of Ownership':'Certificate of Allocation',names:p.owner,joint:/ & /.test(p.owner),since:day(p.raw.owner_since),date,no:`ARFA/${p.pid.replace('PLT-','')}/${c.ownership_id}`}}
    const L=list.slice();L._all=PLOTS;const d=ARFAReport.build({plots:L,rec:{},status:statusOf,base:pdfBase(),road:roadLabel,certs}),one=L[0];
    await saveFile(L.length===1?`${one.pid}_${one.k||'plot_'+one.n}_certificate.pdf`:`ARFA_certificates_${L.length}_plots.pdf`,d.output('blob'));api.logReport(L.map(p=>p.pid),'Certificate').catch(()=>{});msg(L.length===1?'Certificate saved.':'Certificates saved.')}
  catch(e){console.error(e);msg(e&&e.code==='declined'?'Download cancelled.':'Could not make the certificate.',true)}}
// the figures at the top of a report on several plots.
function summary(L){const add=f=>L.reduce((a,p)=>a+(+f(p)||0),0),n=f=>L.filter(f).length,lab=n(p=>p.ap),area=add(p=>p.ap);
  const top=[['Plots',N(L.length)],['Total area',N(Math.round(area))+' m²'],['In hectares',(area/10000).toFixed(2)+' Ha'],['Blocks',N(new Set(L.map(p=>p.b).filter(Boolean)).size)]],st=STATUSES.map(s=>[s[0],n(p=>statusOf(p)===s[0])]).filter(x=>x[1]).map(([k,c])=>[k,`${N(c)} (${c===L.length?100:Math.min(99,Math.max(1,Math.round(c/L.length*100)))}%)`]),rows=[top,st],notes=[];
  const land=[['KADGIS processed',n(p=>p.raw.kadgis_status==='Processed')],['KADGIS on-going',n(p=>p.raw.kadgis_status==='On-going')],['CofO issued',n(p=>p.raw.cofo_status==='Processed')],['CofO on-going',n(p=>p.raw.cofo_status==='On-going')]];if(land.some(x=>x[1]))rows.push(land.map(x=>[x[0],N(x[1])]));
  if(lab<L.length)notes.push(`${N(L.length-lab)} ${L.length-lab===1?'plot has':'plots have'} no labelled area and ${L.length-lab===1?'is':'are'} not in the total area.`);
  return {rows,notes}}
// up to 100 plots get a page each. More than that is a list, because a page each would be too heavy to open or print
async function dlReport(list){if(!list.length)return msg('No plots to put in a report.');const listOnly=list.length>100,name=list.length>1?chosen():'';
  try{msg('Making the report…');await loadPdf()}catch(_){pdfReady=null;return msg('Could not load the report tool. Try again.',true)}
  try{const chain=listOnly?[]:await api.chain(list.map(p=>p.pid)),past={};for(const c of chain.sort((a,b)=>a.ownership_id-b.ownership_id))if(c.end_date)(past[c.plot_id]=past[c.plot_id]||[]).push(`${c.owners} (to ${day(c.end_date)})`);
    const rec={};for(const p of list){const r=p.raw;rec[p.pid]={owner:p.owner,rows:[['Current owner',p.owner||'None recorded'],['Previous owners',[r.previous_owners,...(past[p.pid]||[])].filter(Boolean).join(', ')||'None recorded'],['Phone',p.owner?p.phone||'Not recorded':''],['Owner since',p.owner?day(r.owner_since)||'Date not recorded':''],['Price',r.agreed_price!=null?money(r.agreed_price):''],['Paid',p.owner&&(r.agreed_price!=null||+r.paid)?money(r.paid):''],['Balance',r.balance!=null?money(r.balance):''],['Beneficiary',r.sale_beneficiary],['Note in the sheets',r.ownership_note]]}}
    const L=list.slice();L._all=PLOTS;L._by=ME.full_name;const base=pdfBase();
    const d=ARFAReport.build({plots:L,rec,status:statusOf,base,road:roadLabel,name,listOnly,sum:L.length>1?summary(L):null}),one=L[0];
    await saveFile(L.length===1?`${one.pid}_${one.k||'plot_'+one.n}_report.pdf`:fileOf(name+(listOnly?" list":" report"))+".pdf",d.output('blob'));api.logReport(L.map(p=>p.pid)).catch(()=>{});msg(listOnly?`List of ${N(L.length)} plots saved. Choose 100 plots or fewer to get a full page for each plot.`:'Report saved.')}
  catch(e){console.error(e);msg(e&&e.code==='declined'?'Download cancelled.':'Could not make the report.',true)}}
$('dlPdf').onclick=()=>dlReport(isActive?[...match].map(i=>PLOTS[i]):sel>=0?[PLOTS[sel]]:PLOTS);
function legend(){const L=byStatus?STATUSES:fSt?STATUSES.filter(s=>s[0]===fSt&&s[0]!=='Not recorded'):[],e=$('legend');e.classList.toggle('on',L.length>0);
  e.innerHTML=L.map(s=>`<span><i style="background:var(${s[1]})"></i>${s[0]}</span>`).join('')+(isActive&&!(fSt&&fSt!=='Not recorded')&&!byStatus?'<span><i style="background:var(--hl);opacity:.6"></i>Search match</span>':'')+(isActive&&byStatus?'<span><i style="border:2px solid var(--hl)"></i>Search match</span>':'')+'<span><i style="background:var(--water)"></i>Waterway</span>'}
$('fColor').onchange=()=>{byStatus=$('fColor').checked;legend();draw()};legend();

// ---------- screens ----------
const msg=(t,bad)=>{const m=$('msg');m.textContent=t;m.className='toast'+(bad?' bad':'');m.hidden=false;clearTimeout(msg._t);msg._t=setTimeout(()=>{m.hidden=true},bad?7000:4000)};
const say=e=>{const t=(e&&(e.message||e.error_description))||'Something went wrong.';if(/failed to fetch|networkerror|load failed/i.test(t))return 'No connection. Check the internet and try again.';if(/invalid login/i.test(t))return 'Wrong user name or password.';if(/database error saving new user|profiles_username_key/i.test(t))return 'That user name is already taken. Try another one.';if(/already registered/i.test(t))return 'There is already an account with this email.';if(/row-level security|permission denied/i.test(t))return 'Your account is not allowed to do this.';if(/dispute/i.test(t)&&/constraint/i.test(t))return 'Write the reason for the dispute.';if(/receipt_no_key/.test(t))return 'That receipt number is already on another payment.';if(/owners_check/.test(t))return 'A family or organisation needs a contact person.';if(/owners_email_check/.test(t))return 'That email address is not complete.';if(/could not find the (function|table)|does not exist/i.test(t))return 'The database needs its latest update first (step_14).';if(/foreign key/i.test(t))return 'This record is still in use, so it cannot be removed.';return /[.!?]$/.test(t)?t:t+'.'};
function go(p){for(const x of ['map','sales','approvals','activity','people'])$('p'+x[0].toUpperCase()+x.slice(1)).hidden=x!==p;for(const b of $('nav').children)b.dataset.p===p?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current');if(p==='map')resize();if(p==='sales'){if(!S.form)renderSales();refreshSales().catch(e=>msg(say(e),true))}
  if(p==='activity')renderActivity();if(p==='approvals'){renderRequests();loadRequests().then(renderRequests).catch(()=>{})}if(p==='people'){renderPeople();loadPeople().then(renderPeople).catch(e=>msg(say(e),true))}}
$('nav').onclick=e=>{const b=e.target.closest('button');if(b)go(b.dataset.p)};
function gate(html){document.body.classList.toggle('out',!ME);$('main').hidden=true;$('gate').hidden=false;$('gate').innerHTML=html}
const sample=()=>api.demo,okUser=u=>/^[a-z0-9][a-z0-9._-]{2,29}$/.test(u),USER_RULE='A user name needs 3 to 30 letters or numbers. It can also have a dot, hyphen or underscore, but no spaces.';
function signInForm(up){const D=sample();gate(`<div class="login"><div class="brand"><canvas id="gArt" aria-hidden="true"></canvas><img class="houses" src="houses.webp?v=${VER}" alt=""><div class="words"><img class="chip" src="logo-eco.png?v=${VER}" alt="ARFA Eco Neighbourhood and Agro Park, sustainable living" width="704" height="387"><p class="big">Estate records</p><p>Plots, owners and payments of the ARFA Eco Neighbourhood layout.</p>
  <address>ARFA Holdings Nigeria Limited, RC 143912<br>ARFA Plaza, No. 7, KM 4, Ungwan Kaji, Kaduna - Zaria Express Way, Kaduna State<br>08037868225, 08037867824,<br>08034511985, 08036300068<br>arfaholdings@gmail.com</address></div></div>
  <form><h2>${up?'Ask for an account':'Sign in'}</h2>${up?'<p class="note">An admin switches your account on before you can use it.</p><div><label for="gName">Full name</label><input type="text" id="gName" required maxlength="80" autocomplete="name"></div>':''}
  ${D&&!up?'<div><p class="note" style="margin:0 0 6px">This is the try-out. Pick who to sign in as:</p><div class="row"><button type="button" data-as="admin">Admin</button><button type="button" data-as="employee">Employee</button><button type="button" data-as="newperson">New person</button></div></div>':''}
  <div>${up?'<label for="gUser">User name (3 to 30 small letters or numbers)</label><input type="text" id="gUser" required maxlength="30" autocapitalize="none" spellcheck="false" autocomplete="username"></div><div>':''}<label for="gMail">${up?'Email':'User name or email'}</label><input type="${up?'email':'text'}" id="gMail" required autocapitalize="none" spellcheck="false" autocomplete="${up?'email':'username'}" ${D&&!up?'value="admin"':''}></div><div><label for="gPw">Password${up&&!D?' (at least 8 characters)':D?' (filled in for you; don’t type a real one)':''}</label><input type="password" id="gPw" required ${D?'readonly value="try-out-only"':''} ${up?'minlength="8"':''} autocomplete="${D?'off':(up?'new':'current')+'-password'}"></div>
  ${D?'':'<label class="check"><input type="checkbox" id="gShow"> Show password</label>'}
  <p class="err" role="alert"></p><button class="primary" type="submit">${up?'Create account':'Sign in'}</button><button type="button" class="link">${up?'I already have an account':'Ask for an account'}</button>${up?'':'<p class="note">Forgot your password? Ask an admin.</p>'}</form></div>`);
  const f=$('gate').querySelector('form'),b=f.querySelector('.primary');f.querySelector('.link').onclick=()=>signInForm(!up);if($('gShow'))$('gShow').onchange=()=>{$('gPw').type=$('gShow').checked?'text':'password'};
  for(const x of f.querySelectorAll('[data-as]'))x.onclick=()=>{$('gMail').value=x.dataset.as;f.requestSubmit()};
  loginArt();
  f.onsubmit=async e=>{e.preventDefault();if(b.disabled)return;b.disabled=true;f.querySelector('.err').textContent='';try{if(up){if(!okUser($('gUser').value.trim().toLowerCase()))throw new Error(USER_RULE);const inNow=await api.signUp($('gName').value.trim(),$('gUser').value.trim(),$('gMail').value.trim(),$('gPw').value);if(!inNow)gate('<div class="box"><h2>Check your email</h2><p>Open the link we sent you, then come back and sign in.</p></div>')}else await api.signIn($('gMail').value.trim(),$('gPw').value)}catch(x){f.querySelector('.err').textContent=say(x);b.disabled=false}}}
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
  await Promise.all([loadRequests(),loadPeople().catch(()=>{})])}
let run=0;
async function start(id){const my=++run;try{gate('<p class="note">Loading…</p>');ME=await api.me(id);if(my!==run)return;
    if(!ME||!ME.active){gate(`<div class="box"><h2>Waiting for an admin</h2><p>Your account${ME&&ME.full_name?', '+esc(ME.full_name)+',':''} is not switched on yet. Ask an admin to switch it on, then try again.</p><button class="primary" id="gAgain">Try again</button><button class="link" id="gOut">Sign out</button></div>`);$('gAgain').onclick=()=>start(id);$('gOut').onclick=()=>api.signOut();return}
    await loadAll();if(my!==run)return;document.body.classList.remove('out');$('gate').hidden=true;$('main').hidden=false;$('nav').hidden=false;$('whoBox').hidden=false;$('meName').textContent=`${ME.full_name||ME.email||''} · ${admin()?'Admin':'Employee'}`;$('navPeople').hidden=$('navActivity').hidden=!admin();api.visit().catch(()=>{});$('navReq').firstChild.textContent=admin()?'Approvals':'My requests';
    mode='view';readColors();go('map');fit(BASE._bbox);applyFilters(true);renderDetail()}
  catch(e){if(my!==run)return;console.error(e);gate(`<div class="box"><h2>Could not load the estate</h2><p>${esc(say(e))}</p><button class="primary" id="gAgain">Try again</button><button class="link" id="gOut">Sign out</button></div>`);$('gAgain').onclick=()=>start(id);$('gOut').onclick=()=>api.signOut()}}
function reset(){run++;$('msg').hidden=true;ME=null;PLOTS=[];BYID={};REQ=[];PEOPLE={};sel=-1;mode='view';match=new Set();$('q').value='';$('fColor').checked=byStatus=false;$('fStatus').value=$('fLand').value='';$('list').innerHTML='';$('detail').innerHTML='';$('pApprovals').innerHTML='';$('pPeople').innerHTML='';$('pActivity').innerHTML='';AC=AC0();$('pSales').innerHTML='';salesRun++;S=S0();OWNERS={};TENURE={};PAYS=[];DEDUCT={};RATES=null;salesReady=false;$('nav').hidden=true;$('whoBox').hidden=true;$('sub').textContent='';draw()}
$('bOut').onclick=()=>api.signOut();
$('bPw').onclick=()=>{const d=$('dlgPw');d.showModal();$('npw').value='';d.querySelector('.err').textContent=''};
$('dlgPw').querySelector('form').onsubmit=async e=>{e.preventDefault();if(e.submitter&&e.submitter.value==='cancel')return $('dlgPw').close();try{await api.changePassword($('npw').value);$('dlgPw').close();msg('Password changed.')}catch(x){$('dlgPw').querySelector('.err').textContent=say(x)}};
// pick up other people's changes when someone comes back to the page
document.addEventListener('visibilitychange',()=>{if(document.hidden||!ME||!PLOTS.length||mode!=='view'||Date.now()-loadedAt<120000)return;loadAll().then(()=>{applyFilters(true);if(mode==='view')renderDetail();if(!$('pSales').hidden)return refreshSales()}).catch(()=>{})});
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
