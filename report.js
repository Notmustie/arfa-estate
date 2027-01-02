/* PDF reports and certificates. Uses the page's own data; nothing leaves the browser. */
window.ARFAReport=(()=>{
const INK=[19,36,46],MUTE=[95,108,118],LINE=[205,210,214],ROAD=[236,216,174],HL=[205,38,128],ACC=[168,85,27],GREEN=[0,140,62],DEEP=[0,92,46],LIME=[128,188,34],AMBER=[247,172,43];
const CO={name:'ARFA Holdings Nigeria Limited',rc:'RC 143912',at:'ARFA Plaza, No. 7, KM 4, Ungwan Kaji, Kaduna - Zaria Express Way, Kaduna State',tel:'08037868225, 08037867824, 08034511985, 08036300068',mail:'arfaholdings@gmail.com'};
// the wording of the registered survey plan. If a plan number changes, change it here
const LAY={part:'LAYOUT SURVEY PLAN OF A PORTION OF LAND (PART OF) KD. LP. 990',name:'ARFA ECO NEIGHBOURHOOD MIXED LAND USE LAYOUT, BASED ON APPROVED TPO. 1001',at:'DANKANDE, IGABI LOCAL GOVERNMENT AREA, KADUNA STATE',prefix:'ZRF',zone:'Origin UTM Zone 32',topo:'TOPO SHEET 123 S.E.'};
// pictures and the certificate font, filled in by the app before the first report
const art={};
const safe=s=>String(s==null?'':s).replace(/→/g,'to').replace(/[\u2010\u2011]/g,'-').replace(/\u20a6/g,'NGN ').replace(/[^\x20-\x7e\u00a0-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\n]/g,'?');
const num=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:2});
const area=p=>p.ap?num(p.ap)+' m²':'Not labelled';
function kit(){
  const doc=new window.jspdf.jsPDF({unit:'mm',format:'a4',compress:true}),W=210,H=297,M=14;
  if(art.font){doc.addFileToVFS('cert.ttf',art.font);doc.addFont('cert.ttf','Cert','normal')}
  const when=new Date().toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
  const pic=(k,x,y,w)=>{if(art[k])doc.addImage(art[k].src,'PNG',x,y,w,w*art[k].h/art[k].w,k,'FAST')};
  const T=(t,x,y,o={})=>{o.f&&art.font?doc.setFont('Cert','normal'):doc.setFont('helvetica',o.b?'bold':o.i?'italic':'normal');doc.setFontSize(o.s||9.5);doc.setTextColor(...(o.c||INK));t=safe(t);const z=o.s||9.5;
    // some PDF viewers drop the small 2 in m², so it is drawn as a raised digit
    if(t.includes('²')&&!o.opt&&!t.includes('\n')){for(const [i,part] of t.split('²').entries()){if(i){doc.setFontSize(z*.62);doc.text('2',x,y-z*.12);x+=doc.getTextWidth('2');doc.setFontSize(z)}doc.text(part,x,y);x+=doc.getTextWidth(part)}return}
    doc.text(t,x,y,o.opt)};
  const fitText=(t,w,s,b)=>{doc.setFont('helvetica',b?'bold':'normal');doc.setFontSize(s);t=safe(t);if(doc.getTextWidth(t)<=w)return t;while(t.length>1&&doc.getTextWidth(t+'...')>w)t=t.slice(0,-1);return t+'...'};
  const head=t=>{doc.setFillColor(...GREEN);doc.rect(0,0,W,2.6,'F');doc.setFillColor(...AMBER);doc.rect(0,2.6,W,.9,'F');if(art.eco)pic('eco',M,4.8,24.5);else T('ARFA Eco Neighbourhood',M,13,{b:1,s:10,c:GREEN});T(CO.name,W-M,10.5,{b:1,s:9,c:DEEP,opt:{align:'right'}});T(t,W-M,15,{s:9,c:MUTE,opt:{align:'right'}});doc.setDrawColor(...GREEN);doc.setLineWidth(.4);doc.line(M,19,W-M,19)};
  const foot=(by,left)=>{const n=doc.getNumberOfPages();for(let i=1;i<=n;i++){doc.setPage(i);doc.setDrawColor(...GREEN);doc.setLineWidth(.4);doc.line(M,H-16,W-M,H-16);T(left,M,H-11.5,{s:7.5,c:MUTE});T(CO.at+'   '+CO.tel,M,H-7.6,{s:6.8,c:DEEP});T(when+(by?'   Printed by '+by:'')+'   Page '+i+' of '+n,W-M,H-11.5,{s:7.5,c:MUTE,opt:{align:'right'}})}};
  return {doc,W,H,M,T,fitText,head,foot,pic}}
function build({plots,rec,status,base,road,name,listOnly,sum,certs}){
  const {doc,W,H,M,T,fitText,head,foot,pic}=kit();
  const ringPath=(rs,X,Y,mode)=>{for(const r of rs){doc.moveTo(X(r[0][0]),Y(r[0][1]));for(let i=1;i<r.length;i++)doc.lineTo(X(r[i][0]),Y(r[i][1]));doc.close()}mode==='F'?doc.fillEvenOdd():mode==='S'?doc.stroke():doc.fillStrokeEvenOdd()};
  function clipBox(x,y,w,h,fn){doc.saveGraphicsState();doc.rect(x,y,w,h,null);doc.clip();doc.discardPath();fn();doc.restoreGraphicsState();doc.setDrawColor(...LINE);doc.setLineWidth(.3);doc.rect(x,y,w,h,'S')}
  const touches=(b,v)=>!(b[2]<v[0]||b[0]>v[2]||b[3]<v[1]||b[1]>v[3]);
  const box=rs=>{let b=[1e9,1e9,-1e9,-1e9];for(const r of rs)for(const [x,y] of r)b=[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x),Math.max(b[3],y)];return b};
  const SCALES=[50,75,100,125,150,200,250,300,400,500,600,750,1000,1250,1500,2000,2500,3000,4000,5000,7500,10000,20000];
  const scaleOf=(p,w,h)=>{const b=p._bb,s=Math.min((w-Math.min(34,w*.36))/(b[2]-b[0]),(h-Math.min(26,h*.32))/(b[3]-b[1]));return SCALES.find(n=>1000/n<=s)||SCALES[SCALES.length-1]};
  // the heading of the survey plan, for this plot. Returns the height it used
  function planHead(p,owner,x,y,w){const c=x+w/2,mid={opt:{align:'center'}},line=(t,s,o={})=>{doc.setFont('helvetica',o.b?'bold':'normal');for(;s>6;s-=.25){doc.setFontSize(s);if(doc.getTextWidth(safe(t))<=w-6)break}return s};
    const top=LAY.part+(owner?' FOR':''),L=[[top,8.2]];if(owner){const n=owner.toUpperCase();doc.setFont('helvetica','bold');doc.setFontSize(9);const two=doc.getTextWidth(safe(n))>(w-6)*1.2?doc.splitTextToSize(safe(n),w-6).slice(0,3):[n];for(const t of two)L.push([t,two.length>1?9:11,1])}
    L.push([LAY.name,8.2],[LAY.at,8.2]);if(p.ap)L.push(['AREA = '+num(p.ap)+' m² ('+(p.ap/10000).toFixed(4)+' Ha)',9,1,[200,24,24]]);
    const h=L.reduce((a,l)=>a+l[1]*.47,0)+3.4;doc.setDrawColor(...GREEN);doc.setLineWidth(.3);doc.line(x,y,x+w,y);doc.line(x,y+h,x+w,y+h);let yy=y+1;
    for(const [t,s0,b,col] of L){const s=line(t,s0,{b});yy+=s0*.47;const o={s,b,c:col||INK};if(t.includes('²')){const wd=doc.getTextWidth(safe(t).replace('²',''))+doc.getTextWidth('2')*.62;T(t,c-wd/2,yy,o)}else T(t,c,yy,{...o,...mid})}return h}
  // the notes of the survey plan. The co-ordinates are those of the plot's most westerly named beacon, as on the plan
  function planNotes(p,x,y,w,scale){let k=-1;p.d.forEach((d,i)=>{const a=p.g[0][i];if(a&&d[0]&&(k<0||a[0]<p.g[0][k][0]))k=i});
    const sp=v=>v.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g,' '),L=['ALL BEACONS ARE PREFIXED "'+LAY.prefix+'"'];if(k>=0&&base.origin){const a=p.g[0][k];L.push('UTM Co-ordinates of '+LAY.prefix+' '+p.d[k][0]+' ('+LAY.zone+')','N '+sp(base.origin[1]+a[1])+' m     E '+sp(base.origin[0]+a[0])+' m')}
    L.push('Scale 1:'+num(scale)+'     '+LAY.topo);L.forEach((t,i)=>T(t,x,y+i*3.5,{s:7.6,b:!i}));
    ['Detail shewn not the result of accurate survey.','All bearings and distances shewn on this plan','have been computed from Registered Co-ordinates.',...(p.d.some(d=>d[2]==null)?['Lengths in brackets are measured from the map.']:[])].forEach((t,i)=>T(t,x+w/2+3,y+i*3.5,{s:7.6}))}
  function sketch(p,x,y,w,h){const b=p._bb,s=1000/scaleOf(p,w,h),cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2,X=v=>x+w/2+(v-cx)*s,Y=v=>y+h/2-(v-cy)*s,r=p.g[0],mid=p._c;
    clipBox(x,y,w,h,()=>{doc.setFillColor(251,251,242);doc.setDrawColor(...INK);doc.setLineWidth(.5);ringPath([r],X,Y);
      const many=p.d.length>14;
      p.d.forEach((d,i)=>{const a=r[i],c=r[(i+1)%r.length];if(!a||!c)return;let ax=X(a[0]),ay=Y(a[1]),bx=X(c[0]),by=Y(c[1]),L=Math.hypot(bx-ax,by-ay);if(L<9||d[2]==null)return;
        let ang=Math.atan2(ay-by,bx-ax)*180/Math.PI;if(ang>90)ang-=180;if(ang<=-90)ang+=180;const mx=(ax+bx)/2,my=(ay+by)/2,ux=X(mid[0])-mx,uy=Y(mid[1])-my;
        let nx=-(by-ay)/L,ny=(bx-ax)/L;if(nx*ux+ny*uy<0){nx=-nx;ny=-ny}const rad=ang*Math.PI/180,tw=(t,z)=>{doc.setFontSize(z);return doc.getTextWidth(safe(t))};doc.setFont('helvetica','normal');
        const put=(t,off,z,col)=>{const wd=tw(t,z),px=mx+nx*off,py=my+ny*off,hh=z*.12;doc.setTextColor(...col);doc.text(safe(t),px-Math.cos(rad)*wd/2+Math.sin(rad)*hh,py+Math.sin(rad)*wd/2+Math.cos(rad)*hh,{angle:ang})};
        put(d[2]+' m',2.4,many?6:7.5,ACC);if(!many&&d[3]&&L>16)put(d[3],-2.4,6.5,MUTE)});
      const put2=[];p.d.forEach((d,i)=>{const a=r[i];if(!a||!d[0])return;const px=X(a[0]),py=Y(a[1]);doc.setFillColor(...INK);doc.circle(px,py,.6,'F');const dx=px-X(mid[0]),dy=py-Y(mid[1]),L=Math.hypot(dx,dy)||1,lx=px+dx/L*4.5,ly=py+dy/L*3.6+.9;if(put2.some(q=>Math.abs(q[0]-lx)<5.5&&Math.abs(q[1]-ly)<2.4))return;put2.push([lx,ly]);T(d[0],lx,ly,{s:many?5.5:7,opt:{align:'center'}})});
      const big=Math.min(b[2]-b[0],b[3]-b[1])*s;T(p.n,X(mid[0]),Y(mid[1])+1.5,{b:1,s:big>28?14:10,opt:{align:'center'}});});
    T('N',x+w-6,y+5.5,{b:1,s:8,opt:{align:'center'}});doc.setDrawColor(...INK);doc.setLineWidth(.4);doc.line(x+w-6,y+12,x+w-6,y+7);doc.line(x+w-6,y+7,x+w-7,y+8.6);doc.line(x+w-6,y+7,x+w-5,y+8.6)}
  function locate(p,x,y,w,h,all){const b=p._bb,size=Math.max(b[2]-b[0],b[3]-b[1],0),half=Math.max(130,size*1.1),s=w/(2*half),cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2,v=[cx-half,cy-h/2/s,cx+half,cy+h/2/s],X=q=>x+(q-v[0])*s,Y=q=>y+h-(q-v[1])*s;
    clipBox(x,y,w,h,()=>{doc.setFillColor(...ROAD);for(const r of base.roads)for(const pg of r.g)if(touches(box(pg),v))ringPath(pg,X,Y,'F');
      doc.setFillColor(130,180,230);for(const g of (base.water||[]).flat())if(touches(box(g),v))ringPath(g,X,Y,'F');
      doc.setDrawColor(150,160,168);doc.setLineWidth(.12);for(const q of all)if(q!==p&&touches(q._bb,v)){ringPath(q.g[0]?[q.g[0]]:[],X,Y,'S')}
      doc.setFillColor(...HL);doc.setDrawColor(...INK);doc.setLineWidth(.3);ringPath([p.g[0]],X,Y);
      const done=[];const lab=(t,px,py,o)=>{if(px<x+6||px>x+w-6||py<y+4||py>y+h-3)return;const wd=fitText(t,60,o.s,o.b).length*o.s*.19;if(done.some(d=>Math.abs(d[0]-px)<(d[2]+wd)/2+1&&Math.abs(d[1]-py)<3.2))return;done.push([px,py,wd]);T(t,px,py,{...o,opt:{align:'center'}})};
      for(const k of base.blocks)lab(k.b,X(k._c[0]),Y(k._c[1]),{b:1,s:8});
      for(const r of base.roads){const t=road([r.n,r.c]);if(t)for(const l of r.l||[])lab(t,X(l[0]),Y(l[1]),{i:1,s:6.5,c:ACC})}})}
  function plotPage(p,all){const r=rec[p.pid]||{};head('Plot report');T(p.k||('Plot '+p.n),M,30,{b:1,s:22,c:DEEP});T(p.pid,W-M,30,{b:1,s:12,c:MUTE,opt:{align:'right'}});
    const facts=[['Status',status(p)],['Area',area(p)],['Block',p.b||'Not assigned'],['Plot number',p.n],['Road',p._road||'None recorded'],['Also adjoins',p.rd.map(road).filter(t=>t!==p._road).join(', ')],['Group',p.group],['Density',p.density],['Land use',p.lu],['Beacons',p.bc||'None recorded'],['KADGIS',p.land.kadgis],['KDL number',p.land.kdl],['CofO',p.land.cofo+(p.land.past?'. In a previous owner\'s name':'')],['Note',p.nt]].filter(f=>f[1]);
    const ph0=planHead(p,r.owner,M,34,W-2*M);let y=34+ph0+6;const lx=M,vx=M+25,cw=54,sy=y-4,sh=68;planNotes(p,M,H-32,W-2*M,scaleOf(p,96,sh));for(const [k,v] of facts){doc.setFont('helvetica','normal');doc.setFontSize(9.5);const L=doc.splitTextToSize(safe(v),cw).slice(0,k==='Beacons'?4:3);T(k,lx,y,{c:MUTE});T(L.join('\n'),vx,y,{b:k==='Area'||k==='Status'});y+=4.3*L.length+1.9}
    sketch(p,W-M-96,sy,96,sh);let y2=Math.max(y+2,sy+sh+5);
    T('Owner record',M,y2,{b:1,s:11});y2+=6;const own=(r.rows||[]).filter(f=>f[1]);
    for(const [k,v] of own){doc.setFont('helvetica','normal');doc.setFontSize(9.5);const L=doc.splitTextToSize(safe(v),W-2*M-32).slice(0,8);T(k,M,y2,{c:MUTE});T(L.join('\n'),M+32,y2);y2+=4.3*L.length+1.7}
    y2+=4;T('Dimensions',M,y2,{b:1,s:11});const top=y2;sides(p,M,y2+6,p.d.length>14?88:82,H-37-(y2+6),p.d.length>14?2:1,LINE);
    const mapY=top+3,mapH=Math.min(92,H-38-mapY);T('Location',W-M-90,top,{b:1,s:11});locate(p,W-M-90,mapY,90,mapH,all)}
  // the sides of a plot in c columns, in print small enough to stay inside the box
  function sides(p,x,y,w,h,c,col){const n=p.d.length,per=Math.ceil(n/c),rh=Math.min(5.2,(h-3)/per),gap=c>3?5:8,cw=(w-gap*(c-1))/c,s=Math.min(9,rh*1.95,cw*.165);
    for(let k=0;k<c;k++){const x0=x+k*(cw+gap),b=x0+cw*.64;T('Side (beacons)',x0,y,{s:Math.min(8,s),c:MUTE});T('Length',b,y,{s:Math.min(8,s),c:MUTE,opt:{align:'right'}});T('Bearing',x0+cw,y,{s:Math.min(8,s),c:MUTE,opt:{align:'right'}});doc.setDrawColor(...col);doc.setLineWidth(.3);doc.line(x0,y+1.5,x0+cw,y+1.5);
      p.d.slice(k*per,k*per+per).forEach((d,i)=>{const yy=y+1.5+rh*(i+.85),ok=d[2]!=null;T((d[0]||'none')+' to '+(d[1]||'none'),x0,yy,{s});T(ok?d[2]+' m':'('+d[4]+' m)',b,yy,{s,c:ok?INK:MUTE,opt:{align:'right'}});T(d[3]||'',x0+cw,yy,{s,opt:{align:'right'}})})}
    return p.d.some(d=>d[2]==null)}
  // ---------- certificate: one A4 page for each plot ----------
  const curve=(col,pts)=>{doc.setFillColor(...col);doc.moveTo(...pts[0]);for(const q of pts.slice(1))q.length===6?doc.curveTo(...q):doc.lineTo(...q);doc.close();doc.fill()};
  function rosette(cx,cy,R){doc.setDrawColor(226,240,229);doc.setLineWidth(.12);for(let k=0;k<12;k++)for(const [n,lo,hi] of [[9,.62,1],[7,.3,.6]]){let first=1;for(let i=0;i<=200;i++){const t=i/200*2*Math.PI,q=R*(lo+(hi-lo)*(.5+.5*Math.cos(n*t+k*Math.PI/6))),x=cx+q*Math.cos(t),y=cy+q*Math.sin(t);first?doc.moveTo(x,y):doc.lineTo(x,y);first=0}doc.stroke()}}
  function band(){const y=H-18;doc.setFillColor(...AMBER);doc.rect(0,y,W,18,'F');curve(GREEN,[[0,y-3],[78,y-3],[70,y+4,65,H-6,60,H],[0,H]]);const w=[255,255,255];
    T(CO.name,14,y+6.5,{b:1,s:9,c:w});T(CO.rc,14,y+11.5,{s:8,c:w});T(CO.at,W-10,y+5.2,{b:1,s:7,c:DEEP,opt:{align:'right'}});T(CO.tel,W-10,y+9.8,{b:1,s:7.6,c:DEEP,opt:{align:'right'}});T(CO.mail,W-10,y+14.4,{b:1,s:7.6,c:DEEP,opt:{align:'right'}})}
  function certPage(p,c,all){const L=16,R=W-L,TW=R-L;rosette(W/2,108,64);
    curve(AMBER,[[W-98,0],[W-58,3,W-19,19,W,62],[W,0]]);curve(LIME,[[W-86,0],[W-50,3,W-16,16,W,52],[W,0]]);curve(GREEN,[[W-52,0],[W-30,3,W-9,12,W,30],[W,0]]);
    pic('eco',L,9,42);pic('hold',W-45,6.5,30);
    T(c.title,L,51,{f:1,s:33,c:DEEP});T('This is to certify that',L,60,{s:11,c:MUTE});
    let s=26,N;const names=safe(c.names);do{doc.setFont(art.font?'Cert':'helvetica','normal');doc.setFontSize(s);N=doc.splitTextToSize(names,TW);s-=1}while((N.length>2||(N.length>1&&s>20))&&s>11);s+=1;N=N.slice(0,4);
    let y=60+s*.42;for(const l of N){T(l,L,y,{f:1,s,c:INK});y+=s*.41}y-=s*.41;doc.setDrawColor(...AMBER);doc.setLineWidth(.9);doc.line(L,y+3.6,L+36,y+3.6);y+=10.5;
    const say=(c.full?(c.joint?'are the recorded joint owners of ':'is the recorded owner of '):(c.joint?'are the recorded joint allottees of ':'is the recorded allottee of '))+(p.k?'plot '+p.k:'plot '+p.n+' ('+p.pid+')')+', as described and shown on this page.';
    doc.setFont('helvetica','normal');doc.setFontSize(11);const B=doc.splitTextToSize(safe(say),TW);T(B.join('\n'),L,y,{s:11});y+=B.length*4.5+3.5;
    const more=c.since?['Owner since',c.since]:p.lu?['Land use',p.lu]:p.density?['Density',p.density]:null,F=[['Plot address',p.k||'Plot '+p.n],['Plot ID',p.pid],['Road',p._road||'None recorded'],['KDL number',p.land.kdl],['CofO',p.land.past?'In a previous owner\'s name':p.land.brief],['KADGIS processing',p.land.kadgis],more,['Certificate number',c.no],['Date of issue',c.date]],cx=[L,L+50,L+126],cw=[48,74,TW-126];
    F.forEach((f,i)=>{if(!f)return;const k=i%3,yy=y+Math.floor(i/3)*11.4;T(f[0],cx[k],yy,{s:8,c:MUTE});let z=11;doc.setFont('helvetica','bold');for(;z>8;z-=.5){doc.setFontSize(z);if(doc.getTextWidth(safe(f[1]))<=cw[k])break}T(fitText(f[1],cw[k],z,1),cx[k],yy+4.7,{b:1,s:z})});y+=35;
    if(!c.full){T('This certificate records an allocation. It does not confirm that the plot has been paid for in full.',L,y-2,{s:8.6,c:[176,32,32]});y+=5}
    // two drawings side by side, then the measurements. The drawings give up height when there are many sides.
    y+=planHead(p,c.names,L,y-1.5,TW)+3;const sign=H-42.5,n=p.d.length,cols=n>12?4:2,per=Math.ceil(n/cols),th=3+per*Math.min(n>12?3.4:4.8,34/per),gap=6,pw=(TW-gap)/2,ph=Math.min(84,sign-(n>12?8:11)-th-23-y),x2=L+pw+gap;
    T('Plan of the plot',L,y,{b:1,s:9.5,c:DEEP});T('Location in the layout',x2,y,{b:1,s:9.5,c:DEEP});doc.setFillColor(255,255,255);doc.rect(L,y+2.5,pw,ph,'F');doc.rect(x2,y+2.5,pw,ph,'F');sketch(p,L,y+2.5,pw,ph);locate(p,x2,y+2.5,pw,ph,all);planNotes(p,L,y+ph+6.7,TW,scaleOf(p,pw,ph));y+=ph+23;
    sides(p,L,y,TW,th,cols,GREEN);
    doc.setDrawColor(...INK);doc.setLineWidth(.25);for(const [x,t] of [[L,'Authorised signatory'],[L+70,'Second signatory']]){doc.line(x,sign,x+62,sign);T(t,x,sign+4.2,{b:1,s:8.6});T(CO.name,x,sign+7.9,{s:7.6,c:MUTE});T('Name and date:',x,sign+12,{s:7.6,c:MUTE})}
    doc.setDrawColor(...GREEN);doc.setLineWidth(.3);doc.setLineDashPattern([1.2,1.2],0);doc.circle(R-13,sign+2.5,12.5,'S');doc.setLineDashPattern([],0);T('Company stamp',R-13,sign+3.3,{s:7.6,c:MUTE,opt:{align:'center'}});
    T('Valid only when signed and stamped. Issued from the estate records; it does not replace a Certificate of Occupancy from Kaduna State.',L,H-24.3,{s:7.2,c:MUTE});band()}
  if(certs){plots.forEach((p,i)=>{if(i)doc.addPage();certPage(p,certs[p.pid],plots._all)});return doc}
  if(plots.length>1){const top=listOnly?'Plot list':'Plot report';head(top);T(fitText(name||'Plots',W-2*M,22,1),M,30,{b:1,s:22,c:DEEP});
    let y=36;if(sum){const cw=(W-2*M)/4,rows=sum.rows.flatMap(r=>{const o=[];for(let i=0;i<r.length;i+=4)o.push(r.slice(i,i+4));return o}),h=rows.length*11.4+3;doc.setFillColor(236,246,239);doc.rect(M,y,W-2*M,h,'F');doc.setFillColor(...AMBER);doc.rect(M,y,1.6,h,'F');
      rows.forEach((r,k)=>r.forEach(([a,b],i)=>{const x=M+5+i*cw;T(a,x,y+5+k*11.4,{s:8,c:MUTE});let z=k?10.5:12.5;doc.setFont('helvetica','bold');for(;z>7;z-=.5){doc.setFontSize(z);if(doc.getTextWidth(safe(b))<=cw-6)break}T(b,x,y+10+k*11.4,{b:1,s:z,c:k?INK:DEEP})}));y+=h+5;for(const t of sum.notes){T(t,M,y,{s:8.5,c:MUTE});y+=4.2}}
    y+=2;
    const C=[[M,'Address',32],[M+34,'Plot ID',20],[M+56,'Road',58],[M+116,'Area',0],[M+130,'Status',20],[M+152,'Owner',30]];
    const th=()=>{for(const c of C)T(c[1],c[1]==='Area'?c[0]+11:c[0],y,{s:8,c:MUTE,opt:c[1]==='Area'?{align:'right'}:{}});doc.setDrawColor(...LINE);doc.line(M,y+1.5,W-M,y+1.5);y+=6};y+=3;th();
    for(const p of plots){if(y>H-22){doc.addPage();head(top+', continued');y=26;th()}const r=rec[p.pid]||{};
      T(fitText(p.k||('Plot '+p.n),32,9,1),C[0][0],y,{b:1,s:9});T(p.pid,C[1][0],y,{s:9});T(fitText(p._road||'None',52,9),C[2][0],y,{s:9});T(p.ap?num(p.ap):'-',C[3][0]+11,y,{s:9,opt:{align:'right'}});T(fitText(status(p),20,9),C[4][0],y,{s:9});T(fitText(r.owner||'-',30,9),C[5][0],y,{s:9});y+=5.2}
    if(!listOnly)doc.addPage()}
  if(!listOnly)plots.forEach((p,i)=>{if(i)doc.addPage();plotPage(p,plots._all)});
  foot(plots._by,'Areas, lengths and bearings are as labelled on the survey drawing. Not a title document.');
  return doc}
// lists and owner reports: facts, then tables that run over as many pages as they need. Column widths are in mm and add up to 182.
function tables({title,kicker,sub,note,facts=[],sections,by}){const {doc,W,H,M,T,fitText,head,foot}=kit(),top=kicker||title;head(top);T(fitText(title,W-2*M,22,1),M,30,{b:1,s:22,c:DEEP});let y=38;
  const wrap=(t,w,o={})=>{doc.setFont('helvetica','normal');doc.setFontSize(o.s||9.5);const L=doc.splitTextToSize(safe(t),w);return L};
  if(sub){const L=wrap(sub,W-2*M);T(L.join('\n'),M,y);y+=4.3*L.length+2}
  for(const [k,v] of facts){const L=wrap(v,W-2*M-36).slice(0,4);T(k,M,y,{c:MUTE});T(L.join('\n'),M+36,y);y+=4.3*L.length+1.7}
  if(note){T(note,M,y,{s:8.5,c:MUTE});y+=5}
  const page=()=>{doc.addPage();head(top+(kicker?': '+title:'')+', continued');y=27};
  for(const s of sections){if(s.head){if(y>H-45)page();y+=4;T(s.head,M,y,{b:1,s:11});y+=7}else y+=2;
    if(!s.rows.length){T(s.empty||'None.',M,y);y+=6;continue}
    const x=[];s.cols.reduce((a,c,i)=>(x[i]=a,a+c[1]),M);
    const line=(r,o,fit)=>s.cols.forEach((c,i)=>{const t=fit?fitText(r[i]??'',c[1]-2,o.s,o.b||(!i&&fit===1)):r[i]??'';T(t,c[2]?x[i]+c[1]-(s.cols[i+1]&&!s.cols[i+1][2]?4:0):x[i],y,{...o,b:o.b||(!i&&fit===1),opt:c[2]?{align:'right'}:undefined})});
    const th=()=>{line(s.cols.map(c=>c[0]),{s:8,c:MUTE});doc.setDrawColor(...LINE);doc.setLineWidth(.3);doc.line(M,y+1.6,W-M,y+1.6);y+=6.2};th();
    for(const r of s.rows){if(y>H-22){page();th()}line(r,{s:8.5},1);y+=5.1}
    if(s.total){if(y>H-22){page();th()}doc.line(M,y-3.4,W-M,y-3.4);y+=.6;line(s.total,{s:8.5,b:1},2);y+=6}}
  foot(by,'From the ARFA estate records on the date shown. Not a receipt or a title document.');return doc}
// ---------- payment receipt: one A4 page, the customer's copy above and the office copy below ----------
const ONES=['','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'],TENS=['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
const under=n=>n<20?ONES[n]:n<100?TENS[Math.floor(n/10)]+(n%10?'-'+ONES[n%10]:''):ONES[Math.floor(n/100)]+' hundred'+(n%100?' and '+under(n%100):'');
function words(v){const k=Math.round(v*100),kobo=k%100;let n=Math.floor(k/100),out=[];for(const [s,t] of [[1e9,'billion'],[1e6,'million'],[1e3,'thousand']])if(n>=s){out.push(under(Math.floor(n/s))+' '+t);n%=s}if(n)out.push((out.length&&n<100?'and ':'')+under(n));let t=out.join(', ').replace(', and',' and')||'zero';t+=' naira'+(kobo?' and '+under(kobo)+' kobo':'')+' only';return t[0].toUpperCase()+t.slice(1)}
function receipt(r){const {doc,W,H,T,fitText,pic}=kit(),half=H/2,L=16,R=W-L,amt=v=>'NGN '+Number(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const copy=(o,name)=>{doc.setFillColor(...GREEN);doc.rect(0,o,W,2.4,'F');doc.setFillColor(...AMBER);doc.rect(0,o+2.4,W,.9,'F');pic('eco',L,o+7.5,33);pic('hold',R-22,o+6.5,22);
    T('Payment receipt',L+44,o+18,{f:1,s:24,c:DEEP});T(name,L+44,o+24,{s:8.5,c:MUTE});
    let y=o+37;T('Receipt number',L,y,{s:8,c:MUTE});T(fitText(r.no,80,11.5,1),L,y+5,{b:1,s:11.5});T('Date paid',L+92,y,{s:8,c:MUTE});T(r.date,L+92,y+5,{b:1,s:11.5});
    y+=13;T('Received from',L,y,{s:8,c:MUTE});T(fitText(r.from,W-2*L,13,1),L,y+5.6,{b:1,s:13});
    y+=11;doc.setFillColor(236,246,239);doc.rect(L,y,W-2*L,17,'F');doc.setFillColor(...AMBER);doc.rect(L,y,1.6,17,'F');T(amt(r.amount),L+6,y+7.4,{b:1,s:16,c:DEEP});doc.setFont('helvetica','normal');let s=9.5;const w=safe(words(r.amount));for(;s>6.5;s-=.25){doc.setFontSize(s);if(doc.getTextWidth(w)<=W-2*L-10)break}T(w,L+6,y+13.6,{s});
    y+=24;const F=[['For',r.kind+', plot '+r.plot],['Paid by',r.method||'Not stated'],...(r.road?[['Road',r.road]]:[]),...(r.note?[['Note',r.note]]:[])];F.forEach((f,i)=>{T(f[0],L,y+i*5.4,{s:9,c:MUTE});T(fitText(f[1],72,9),L+18,y+i*5.4,{s:9})});
    if(r.price!=null)[['Agreed price',r.price],['Paid to date',r.paid||0],['Balance',r.balance||0]].forEach((f,i)=>{T(f[0],L+100,y+i*5.4,{s:9,c:MUTE,b:i===2});T(amt(f[1]),R,y+i*5.4,{s:9,b:i===2,opt:{align:'right'}})});
    const g=o+half-23;doc.setDrawColor(...INK);doc.setLineWidth(.25);doc.line(L,g,L+66,g);T('Received by, for '+CO.name,L,g+4,{s:8,c:MUTE});doc.line(R-60,g,R,g);T('Customer signature',R-60,g+4,{s:8,c:MUTE});
    T('Not a title document. Paid to date and balance are as at '+new Date().toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})+(r.by?', printed by '+r.by:'')+'.',L,g+9.6,{s:7,c:MUTE});T(CO.at+'   '+CO.tel+'   '+CO.mail,L,g+13.4,{s:6.6,c:DEEP})};
  copy(0,'Customer copy');copy(half,'Office copy');doc.setDrawColor(...MUTE);doc.setLineWidth(.2);doc.setLineDashPattern([2,1.6],0);doc.line(6,half-1.2,W-6,half-1.2);doc.setLineDashPattern([],0);return doc}
return {build,tables,receipt,words,art}})();
