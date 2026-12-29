/* PDF reports and certificates. Uses the page's own data; nothing leaves the browser. */
window.ARFAReport=(()=>{
const INK=[19,36,46],MUTE=[95,108,118],LINE=[205,210,214],ROAD=[236,216,174],HL=[205,38,128],ACC=[168,85,27],GREEN=[0,140,62],DEEP=[0,92,46],LIME=[128,188,34],AMBER=[247,172,43];
const CO={name:'ARFA Holdings Nigeria Limited',rc:'RC 143912',at:'ARFA Plaza, No. 7, KM 4, Ungwan Kaji, Kaduna - Zaria Express Way, Kaduna State',tel:'08037868225, 08037867824, 08034511985, 08036300068',mail:'arfaholdings@gmail.com'};
// pictures and the certificate font, filled in by the app before the first report
const art={};
const safe=s=>String(s==null?'':s).replace(/→/g,'to').replace(/[\u2010\u2011]/g,'-').replace(/\u20a6/g,'NGN ').replace(/[^\x20-\x7e\u00a0-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\n]/g,'?');
const num=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:2});
const area=p=>p.ap?num(p.ap)+' m²':'Not labelled';
function kit(wide){
  const doc=new window.jspdf.jsPDF({unit:'mm',format:'a4',orientation:wide?'landscape':'portrait',compress:true}),W=wide?297:210,H=wide?210:297,M=14;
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
function build({plots,rec,status,base,road,filters,certs}){
  const {doc,W,H,M,T,fitText,head,foot,pic}=kit(!!certs);
  const ringPath=(rs,X,Y,mode)=>{for(const r of rs){doc.moveTo(X(r[0][0]),Y(r[0][1]));for(let i=1;i<r.length;i++)doc.lineTo(X(r[i][0]),Y(r[i][1]));doc.close()}mode==='F'?doc.fillEvenOdd():mode==='S'?doc.stroke():doc.fillStrokeEvenOdd()};
  function clipBox(x,y,w,h,fn){doc.saveGraphicsState();doc.rect(x,y,w,h,null);doc.clip();doc.discardPath();fn();doc.restoreGraphicsState();doc.setDrawColor(...LINE);doc.setLineWidth(.3);doc.rect(x,y,w,h,'S')}
  const touches=(b,v)=>!(b[2]<v[0]||b[0]>v[2]||b[3]<v[1]||b[1]>v[3]);
  const box=rs=>{let b=[1e9,1e9,-1e9,-1e9];for(const r of rs)for(const [x,y] of r)b=[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x),Math.max(b[3],y)];return b};
  function sketch(p,x,y,w,h){const b=p._bb,s=Math.min((w-34)/(b[2]-b[0]),(h-26)/(b[3]-b[1])),cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2,X=v=>x+w/2+(v-cx)*s,Y=v=>y+h/2-(v-cy)*s,r=p.g[0],mid=p._c;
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
    const facts=[['Status',status(p)],['Area',area(p)],['Block',p.b||'Not assigned'],['Plot number',p.n],['Road',p._road||'None recorded'],['Also adjoins',p.rd.map(road).filter(t=>t!==p._road).join(', ')],['Group',p.group],['Density',p.density],['Land use',p.lu],['Beacons',p.bc||'None recorded'],['Note',p.nt]].filter(f=>f[1]);
    let y=39;const lx=M,vx=M+25,cw=54;for(const [k,v] of facts){doc.setFont('helvetica','normal');doc.setFontSize(9.5);const L=doc.splitTextToSize(safe(v),cw).slice(0,k==='Beacons'?4:3);T(k,lx,y,{c:MUTE});T(L.join('\n'),vx,y,{b:k==='Area'||k==='Status'});y+=4.3*L.length+1.9}
    sketch(p,W-M-96,35,96,84);let y2=Math.max(y+2,124);
    T('Owner record',M,y2,{b:1,s:11});y2+=6;const own=(r.rows||[]).filter(f=>f[1]);
    for(const [k,v] of own){doc.setFont('helvetica','normal');doc.setFontSize(9.5);const L=doc.splitTextToSize(safe(v),W-2*M-32).slice(0,8);T(k,M,y2,{c:MUTE});T(L.join('\n'),M+32,y2);y2+=4.3*L.length+1.7}
    y2+=4;T('Dimensions',M,y2,{b:1,s:11});const top=y2;y2+=6;const tx=M,cw2=82,rows=p.d,cols=[0,38,62];
    const th=yy=>{T('Side (beacons)',tx,yy,{s:8,c:MUTE});T('Length',tx+54,yy,{s:8,c:MUTE,opt:{align:'right'}});T('Bearing',tx+cw2,yy,{s:8,c:MUTE,opt:{align:'right'}});doc.setDrawColor(...LINE);doc.line(tx,yy+1.5,tx+cw2,yy+1.5)};th(y2);let yy=y2+6;
    const mapY=top+3,mapH=Math.min(92,H-26-mapY);T('Location',W-M-90,top,{b:1,s:11});locate(p,W-M-90,mapY,90,mapH,all);
    rows.forEach(d=>{if(yy>H-26){doc.addPage();head('Plot report: '+(p.k||p.pid)+', dimensions continued');th(27);yy=33}
      T((d[0]||'no number')+' to '+(d[1]||'no number'),tx,yy,{s:9});T(d[2]!=null?d[2]+' m':'not labelled ('+d[4]+')',tx+54,yy,{s:d[2]!=null?9:7.5,c:d[2]!=null?INK:MUTE,opt:{align:'right'}});T(d[3]||'',tx+cw2,yy,{s:9,opt:{align:'right'}});yy+=5.2})}
  // ---------- certificate: one signed page, then the plot's measurements ----------
  const curve=(col,pts)=>{doc.setFillColor(...col);doc.moveTo(...pts[0]);for(const q of pts.slice(1))q.length===6?doc.curveTo(...q):doc.lineTo(...q);doc.close();doc.fill()};
  function rosette(cx,cy,R){doc.setDrawColor(226,240,229);doc.setLineWidth(.12);for(let k=0;k<12;k++)for(const [n,lo,hi] of [[9,.62,1],[7,.3,.6]]){let first=1;for(let i=0;i<=200;i++){const t=i/200*2*Math.PI,q=R*(lo+(hi-lo)*(.5+.5*Math.cos(n*t+k*Math.PI/6))),x=cx+q*Math.cos(t),y=cy+q*Math.sin(t);first?doc.moveTo(x,y):doc.lineTo(x,y);first=0}doc.stroke()}}
  function band(){const y=H-19;doc.setFillColor(...AMBER);doc.rect(0,y,W,19,'F');curve(GREEN,[[0,y-4],[88,y-4],[78,y+4,72,H-6,66,H],[0,H]]);
    T(CO.name.toUpperCase(),14,y+6.5,{b:1,s:9.5,c:[255,255,255]});T(CO.rc,14,y+12,{s:8.5,c:[255,255,255]});
    T(CO.at,W-14,y+7,{b:1,s:8.5,c:DEEP,opt:{align:'right'}});T(CO.tel+'     '+CO.mail,W-14,y+12.6,{b:1,s:8.5,c:DEEP,opt:{align:'right'}})}
  function certPage(p,c){
    rosette(98,103,62);
    curve(AMBER,[[W-118,0],[W-70,3,W-22,22,W,74],[W,0]]);curve(LIME,[[W-104,0],[W-60,3,W-19,19,W,62],[W,0]]);curve(GREEN,[[W-62,0],[W-36,3,W-10,14,W,36],[W,0]]);
    pic('eco',18,9,46);pic('hold',W-52,7,34);
    const L=18,TW=158;T(c.title,L,51,{f:1,s:33,c:DEEP});
    T('This is to certify that',L,62,{s:11.5,c:MUTE});
    let s=27,N;const names=safe(c.names);do{doc.setFont(art.font?'Cert':'helvetica','normal');doc.setFontSize(s);N=doc.splitTextToSize(names,TW);s-=1}while((N.length>2||(N.length>1&&s>21))&&s>11);s+=1;N=N.slice(0,4);
    let y=62+s*.42;for(const l of N){T(l,L,y,{f:1,s,c:INK});y+=s*.41}y-=s*.41;
    doc.setDrawColor(...AMBER);doc.setLineWidth(.9);doc.line(L,y+4,L+38,y+4);y+=12;
    const say=(c.full?(c.joint?'are the recorded joint owners of ':'is the recorded owner of '):(c.joint?'are the recorded joint allottees of ':'is the recorded allottee of '))+(p.k?'plot '+p.k:'plot '+p.n+' ('+p.pid+')')+' in the ARFA Eco Neighbourhood layout, Dankande, Kaduna, as described below and shown on the plan beside this text.';
    doc.setFont('helvetica','normal');doc.setFontSize(11.5);const B=doc.splitTextToSize(safe(say),TW);T(B.join('\n'),L,y,{s:11.5});y+=B.length*4.7+6;
    const F=[['Plot address',p.k||'Plot '+p.n],['Plot ID',p.pid],['Area',area(p)],['Block',p.b||'Not assigned'],['Road',p._road||'None recorded'],...(c.since||p.lu||p.density?[c.since?['Owner since',c.since]:p.lu?['Land use',p.lu]:['Density',p.density]]:[])],cx=[L,L+44,L+116],cw=[42,69,42];
    F.forEach((f,i)=>{const k=i%3,yy=y+(i>2?14:0);T(f[0],cx[k],yy,{s:8.5,c:MUTE});T(fitText(f[1],cw[k],12,1),cx[k],yy+5.4,{b:1,s:12})});y+=27;
    if(!c.full){T('This certificate records an allocation. It does not confirm that the plot has been paid for in full.',L,y,{s:9,c:[176,32,32]})}
    const sy=164;doc.setDrawColor(...INK);doc.setLineWidth(.25);for(const [x,t,u] of [[L,'Authorised signatory',CO.name],[L+82,'Second signatory',CO.name]]){doc.line(x,sy,x+72,sy);T(t,x,sy+4.6,{b:1,s:9});T(u,x,sy+8.6,{s:8,c:MUTE});T('Name and date:',x,sy+13.2,{s:8,c:MUTE})}
    // plan of the plot, and a place for the stamp
    const px=190,pw=W-px-18;doc.setFillColor(255,255,255);doc.rect(px,58,pw,72,'F');sketch(p,px,58,pw,72);T('Lengths and bearings are as labelled on the survey drawing.',px,134,{s:7.2,c:MUTE});
    T('Certificate number',px,143,{s:8.5,c:MUTE});T(c.no,px,148.6,{b:1,s:11.5});T('Date of issue',px,157,{s:8.5,c:MUTE});T(c.date,px,162.6,{b:1,s:11.5});
    doc.setDrawColor(...GREEN);doc.setLineWidth(.3);doc.setLineDashPattern([1.2,1.2],0);doc.circle(W-36,158,17,'S');doc.setLineDashPattern([],0);T('Company stamp',W-36,159,{s:8,c:MUTE,opt:{align:'center'}});
    T('Valid only when signed and stamped. Issued from the estate records; it does not replace a Certificate of Occupancy from Kaduna State.',L,H-25.2,{s:7.6,c:MUTE});band()}
  function schedule(p,c,all){doc.addPage();const top=t=>{head('Schedule to certificate '+c.no);T(t,M,30,{f:1,s:20,c:DEEP})};top('Measurements of '+(p.k||'plot '+p.n));
    const mx=150,mw=W-M-mx;T('Location in the layout',mx,30,{b:1,s:11});locate(p,mx,34,mw,H-34-24,all);
    let y=39;for(const [k,v] of [['Name',c.names],['Plot ID',p.pid],['Area',area(p)],['Also adjoins',p.rd.map(road).filter(t=>t!==p._road).join(', ')],['Beacons',p.bc||'None recorded']]){if(!v)continue;doc.setFont('helvetica','normal');doc.setFontSize(9.5);const L=doc.splitTextToSize(safe(v),mx-M-34).slice(0,4);T(k,M,y,{c:MUTE});T(L.length>1?L.join('\n'):L[0],M+26,y);y+=4.3*L.length+1.8}
    y+=5;const th=()=>{T('Side (beacons)',M,y,{s:8,c:MUTE});T('Length',M+74,y,{s:8,c:MUTE,opt:{align:'right'}});T('Bearing',M+112,y,{s:8,c:MUTE,opt:{align:'right'}});doc.setDrawColor(...GREEN);doc.setLineWidth(.3);doc.line(M,y+1.6,M+112,y+1.6);y+=6.4};th();
    for(const d of p.d){if(y>H-24){doc.addPage();top('Measurements, continued');y=40;th()}T((d[0]||'no number')+' to '+(d[1]||'no number'),M,y,{s:9.5});T(d[2]!=null?d[2]+' m':'not labelled ('+d[4]+')',M+74,y,{s:9.5,c:d[2]!=null?INK:MUTE,opt:{align:'right'}});T(d[3]||'',M+112,y,{s:9.5,opt:{align:'right'}});y+=5.6}
    }
  if(certs){const at=[];plots.forEach((p,i)=>{if(i)doc.addPage();at.push(doc.getNumberOfPages());certPage(p,certs[p.pid]);schedule(p,certs[p.pid],plots._all)});
    for(let i=1;i<=doc.getNumberOfPages();i++)if(!at.includes(i)){doc.setPage(i);doc.setDrawColor(...GREEN);doc.setLineWidth(.4);doc.line(M,H-16,W-M,H-16);T('Part of the certificate on the page before. Areas, lengths and bearings are as labelled on the survey drawing.',M,H-11.5,{s:7.5,c:MUTE});T(CO.at+'   '+CO.tel,M,H-7.6,{s:6.8,c:DEEP})}
    return doc}
  if(plots.length>1){head('Plot report');T(plots.length+' plots',M,30,{b:1,s:22,c:DEEP});const lab=plots.filter(p=>p.ap),sum=lab.reduce((a,p)=>a+p.ap,0);
    T('Total labelled area: '+num(sum)+' m²'+(lab.length<plots.length?' ('+(plots.length-lab.length)+' with no labelled area left out)':''),M,38);let y=44;if(filters){const L=doc.splitTextToSize(safe('Search: '+filters),W-2*M).slice(0,3);T(L.join('\n'),M,y,{c:MUTE,s:9});y+=4.2*L.length+3}
    const C=[[M,'Address',32],[M+34,'Plot ID',20],[M+56,'Road',58],[M+116,'Area',0],[M+130,'Status',20],[M+152,'Owner',30]];
    const th=()=>{for(const c of C)T(c[1],c[1]==='Area'?c[0]+11:c[0],y,{s:8,c:MUTE,opt:c[1]==='Area'?{align:'right'}:{}});doc.setDrawColor(...LINE);doc.line(M,y+1.5,W-M,y+1.5);y+=6};y+=3;th();
    for(const p of plots){if(y>H-22){doc.addPage();head('Plot report: list continued');y=26;th()}const r=rec[p.pid]||{};
      T(fitText(p.k||('Plot '+p.n),32,9,1),C[0][0],y,{b:1,s:9});T(p.pid,C[1][0],y,{s:9});T(fitText(p._road||'None',52,9),C[2][0],y,{s:9});T(p.ap?num(p.ap):'-',C[3][0]+11,y,{s:9,opt:{align:'right'}});T(fitText(status(p),20,9),C[4][0],y,{s:9});T(fitText(r.owner||'-',30,9),C[5][0],y,{s:9});y+=5.2}
    doc.addPage()}
  plots.forEach((p,i)=>{if(i)doc.addPage();plotPage(p,plots._all)});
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
return {build,tables,art}})();
