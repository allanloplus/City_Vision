/* ═════════ 街道地圖版：全螢幕等角城市地圖 ═════════
   由 tools/build_map.py 插入 index.html 程式的最後（同一個作用域）。同名 function 覆寫天際線版的繪製與互動；
   資料、卡片、日記、信箱等其他程式完全沿用 index.html。
   ‧ 整個畫面都是城市：中心六個街區，四周依規則延伸出街廓（只畫看得到的部分）。
   ‧ 可縮放（滾輪、兩指、＋－）、拖曳移動、「全覽」回到整座城市。
   ‧ 頁面各區塊收進面板：點地圖上的建物才打開；會動的小劇場平常隱藏，點了某一區才在那裡演出。
   效能：底圖（地面、街道、房子）畫在 #city-base，只在停止縮放／移出範圍／日夜改變時重畫，其餘時間用 CSS transform；
   #city 每格只清空、重畫畫面內的小東西；不複製整張畫布；觸控裝置解析度上限 1.5 倍；輕量模式 1 倍。 */
const IK=.74,IOX=645,IOY=102,IC=.866,PX=IC*IK,PY=.5*IK;
const P=(x,y,z=0)=>[IOX+(x-y)*PX,IOY+(x+y)*PY-z*IK];
const toPlan=(sx,sy)=>{const u=(sx-IOX)/PX,v=(sy-IOY)/PY;return[(u+v)/2,(v-u)/2]};
const baseCv=$('city-base'),bctx=baseCv.getContext('2d');
const mainEl=document.querySelector('main');
let bdpr=1,BW=0,BH=0,bcam={x:0,y:0,z:1},baseKey='',baseAt=0,lastTf='',STAGE_VIS=true,viewH=0,camY=0;
const cam={x:741,y:440,z:1};let camAnim=null,FIT=1,ZMIN=.3,ZMAX=3.2,gesture=0,gestureEnd=0,hoverPoi=-1,FOC=null,calmPx=300,calmDir=1;
const msr=rng(20261130);
const SHC={};
function shd(h,f){const key=h+f;if(SHC[key])return SHC[key];const c=R(h),m=v=>Math.max(0,Math.min(255,Math.round(f>1?v+(255-v)*(f-1):v*f)));return SHC[key]='#'+c.map(v=>m(v).toString(16).padStart(2,'0')).join('')}
function pg(c,pts){c.beginPath();c.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);c.closePath()}
const vis=(x,pad=60)=>x>camX-pad&&x<camX+viewW+pad;
const visP=(x,y,pad=60)=>x>camX-pad&&x<camX+viewW+pad&&y>camY-pad&&y<camY+viewH+pad*2;
const UK=()=>clamp(1/cam.z,.62,2.7);
function hash2(a,b){let h=(Math.imul(a|0,374761393)+Math.imul(b|0,668265263))|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296}
/* ───── 城市平面：中心 1000×700，河由西向東延伸到城外 ───── */
const RIV=[[-30,330],[80,305],[170,318],[260,352],[340,362],[420,348],[500,336],[580,332],[660,348],[740,372],[830,352],[910,318],[1030,326]];
function riverY(x){if(x<-30)return 330+28*Math.sin((x+30)/170);if(x>1030)return 326+28*Math.sin((x-1030)/190);for(let i=1;i<RIV.length;i++)if(x<=RIV[i][0]){const a=RIV[i-1],b=RIV[i],t=(x-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*t}return 330}
const rivPts=[];for(let x=0;x<=1000;x+=20)rivPts.push([x,riverY(x)]);
const offR=dy=>rivPts.map(([x,y])=>[x,y+dy]);
function ribbon(pts,h){const A=[],B=[];for(let i=0;i<pts.length;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)];let dx=b[0]-a[0],dy=b[1]-a[1];const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;A.push([pts[i][0]-dy*h,pts[i][1]+dx*h]);B.push([pts[i][0]+dy*h,pts[i][1]-dx*h])}return A.concat(B.reverse())}
const DIST={joy:[170,520],free:[170,165],true:[500,205],brave:[830,165],beauty:[830,520],warm:[500,560]};
const DPOS=VALUES.map(v=>DIST[v.k]);
const TAGZ={joy:[170,500,158],free:[170,150,150],true:[500,225,178],brave:[830,165,192],beauty:[830,520,80],warm:[500,548,72]};
const SHORT={joy:'摩天輪公園',free:'風箏廣場',true:'玻璃燈塔',brave:'勇氣之塔',beauty:'社區花園',warm:'老街巷'};
VALUES.forEach((v,i)=>{const t=P(...TAGZ[v.k]),c=P(...DPOS[i]);LM[i].cx=c[0];LM[i].cy=c[1];LM[i].ly=t[1];LM[i].tx=t[0];LM[i].hw=110});
const DGR=VALUES.map((v,i)=>{const[x,y]=DPOS[i],n=y<300;return[[x-140,n?y-140:y-85],[x+140,n?y-140:y-85],[x+140,n?y+85:y+130],[x-140,n?y+85:y+130]]});
const DGRS=DGR.map(q=>q.map(p=>P(...p)));
function inPoly(x,y,pts){let a=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const[xi,yi]=pts[i],[xj,yj]=pts[j];if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))a=!a}return a}
/* ───── 地圖上可以點的地方（打開面板） ───── */
const POIS=[
  {id:'gov',g:'府',name:'市政府・陪伴',c:'#6F86C2',pl:[500,430],z:64},
  {id:'letter',g:'郵',name:'城市郵局・今日來信',c:'#2F8A5A',pl:[620,474],z:48},
  {id:'mail',g:'信',name:'心事信箱',c:'#D9412E',pl:[446,478],z:34},
  {id:'notice',g:'告',name:'市政公告欄',c:'#8A6A52',pl:[312,488],z:34},
  {id:'season',g:'時',name:'節氣鐘塔・今日時節',c:'#2E9C8C',pl:[392,246],z:104},
  {id:'diary',g:'星',name:'星空觀景台・心情日記',c:'#7A6FD0',pl:[684,612],z:56},
  {id:'six',g:'導',name:'城市導覽站・六個街區的小事',c:'#D99A1E',pl:[300,606],z:34},
  {id:'residents',g:'人',name:'社區活動中心・城裡的人',c:'#D9609A',pl:[628,236],z:46},
  {id:'quote',g:'言',name:'河上大螢幕・今日名言',c:'#3C86C9',pl:[660,349],z:66},
  {id:'calm',g:'坐',name:'河邊長椅・在河邊坐一下',c:'#C98A2E',pl:[262,0,88],z:28}];
POIS.forEach(o=>{if(o.pl.length===3)o.pl=[o.pl[0],riverY(o.pl[0])+o.pl[2]];o.sp=P(o.pl[0],o.pl[1]);o.tp=P(o.pl[0],o.pl[1],o.z)});
/* ───── 靜態底圖：中心城區的地面 ───── */
const GROUND=[],ITEMS=[];
const tint=(h,k=.6,a=1)=>sh(h,k,a);
function gfill(pts,col,k=.6){const s=pts.map(p=>P(...p));GROUND.push(c=>{c.fillStyle=tint(col,k);pg(c,s);c.fill()})}
gfill([[-14,-14],[1014,-14],[1014,714],[-14,714]],'#EDE6D8',.62);
gfill([[0,0],[1000,0],[1000,700],[0,700]],'#DCEBC6');
VALUES.forEach((v,i)=>gfill(DGR[i],shd(v.color,1.72)));
const ROADS=[offR(-70),offR(70),[[0,40],[1000,40]],[[0,660],[1000,660]]];
[340,660].forEach(x=>ROADS.push([[x,40],[x,riverY(x)-70]],[[x,riverY(x)+70],[x,660]]));
[170,500,830].forEach(x=>ROADS.push([[x,-14],[x,riverY(x)-52]],[[x,riverY(x)+52],[x,714]]));
ROADS.forEach(r=>gfill(ribbon(r,11),'#F4EEE2',.62));
ROADS.slice(0,2).forEach(r=>{const s=r.filter((_,i)=>i%2===0).map(p=>P(...p));GROUND.push(c=>{c.strokeStyle=tint('#E2D6C2',.6);c.lineWidth=1;c.setLineDash([5,7]);c.beginPath();s.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.stroke();c.setLineDash([])})});
for(let i=0;i<120;i++){const x=msr()*1000,y=msr()*700;if(Math.abs(y-riverY(x))<90)continue;const p=P(x,y);GROUND.push(c=>{c.fillStyle=tint('#C4DCA8',.6,.7);c.fillRect(p[0],p[1],3,1.5)})}
function gEllipse(x,y,r,fill,stroke,dash){const p=P(x,y);GROUND.push(c=>{c.fillStyle=tint(fill);c.beginPath();c.ellipse(p[0],p[1],r*1.2247*IK,r*.7071*IK,0,0,Math.PI*2);c.fill();if(stroke){c.strokeStyle=tint(stroke,.4);c.lineWidth=2;if(dash)c.setLineDash(dash);c.stroke();c.setLineDash([])}})}
gEllipse(170,165,72,'#F7F1E4','#4E9FE0',[6,5]);gEllipse(830,520,80,'#CFE7B8','#E87FAE');gEllipse(500,440,44,'#EEE7DA','#B9C6E0');
for(let i=0;i<70;i++){const a=msr()*6.28,d=10+msr()*66,p=P(830+Math.cos(a)*d,520+Math.sin(a)*d),col=['#E87FAE','#F2B33D','#FFFFFF','#E5553F'][i%4];GROUND.push(c=>{c.fillStyle=tint(col,.5);c.beginPath();c.arc(p[0],p[1],2.3,0,6.283);c.fill()})}
{const ra=P(-14,40,14),rb=P(1014,40,14);GROUND.push(c=>{c.strokeStyle=tint('#B7BFD0',.5);c.lineWidth=3;c.beginPath();c.moveTo(ra[0],ra[1]);c.lineTo(rb[0],rb[1]);c.stroke();for(let x=40;x<1000;x+=120){const a=P(x,40),b2=P(x,40,14);c.lineWidth=2;c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b2[0],b2[1]);c.stroke()}})}
/* 河（城內＋城外）與橋：依畫面範圍即時產生 */
function drawRiverBase(c,x0,x1){const pts=[];for(let x=Math.floor(x0/20)*20-40;x<=x1+40;x+=20)pts.push([x,riverY(x)]);if(pts.length<2)return;
  c.fillStyle=tint('#CFE2C0',.6);pg(c,ribbon(pts,60).map(p=>P(...p)));c.fill();c.fillStyle=tint('#A8CCDC');pg(c,ribbon(pts,46).map(p=>P(...p)));c.fill();c.fillStyle=tint('#7FB6D8',.68);pg(c,ribbon(pts,37).map(p=>P(...p)));c.fill()}
function bridge(c,x){const y=riverY(x),w=11,top=[P(x-w,y-56,6),P(x+w,y-56,6),P(x+w,y+56,6),P(x-w,y+56,6)],side=[P(x+w,y-56,6),P(x+w,y+56,6),P(x+w,y+56,0),P(x+w,y-56,0)];
  c.fillStyle=tint('#B79B78');pg(c,side);c.fill();c.fillStyle=tint('#EAD9C0');pg(c,top);c.fill();c.strokeStyle=tint('#C9B08E');c.lineWidth=1;for(let k=-40;k<=40;k+=16){const a=P(x-w,y+k,6),b=P(x+w,y+k,6);c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke()}}
/* ───── 城外的街廓（依座標雜湊產生，不佔記憶體） ───── */
const GP=256,GR=24,LOT=56;
const ROOFS=['#E8846B','#F2B33D','#7FB6D8','#E87FAE','#8FC9B9','#C98BD8','#D9734A','#9FB3DA'];
function outRoads(c,pb){const[x0,y0,x1,y1]=pb;c.fillStyle=tint('#F1EADD',.62);
  for(let k=Math.floor(x0/GP);k<=Math.ceil(x1/GP);k++){const x=k*GP;pg(c,[P(x-GR/2,y0),P(x+GR/2,y0),P(x+GR/2,y1),P(x-GR/2,y1)]);c.fill()}
  for(let k=Math.floor(y0/GP);k<=Math.ceil(y1/GP);k++){const y=k*GP;pg(c,[P(x0,y-GR/2),P(x1,y-GR/2),P(x1,y+GR/2),P(x0,y+GR/2)]);c.fill()}}
function outLots(pb,ub,out){const[x0,y0,x1,y1]=pb;
  for(let bx=Math.floor(x0/GP);bx<=Math.floor(x1/GP);bx++)for(let by=Math.floor(y0/GP);by<=Math.floor(y1/GP);by++){
    const ox=bx*GP+GR/2+4,oy=by*GP+GR/2+4,park=hash2(bx*7+3,by*13+5)<.12;
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){const lx=ox+i*LOT,ly=oy+j*LOT;if(lx>x1||ly>y1||lx+LOT<x0||ly+LOT<y0)continue;
      if(lx+LOT>-34&&lx<1034&&ly+LOT>-34&&ly<734)continue;
      if(Math.abs(ly+LOT/2-riverY(lx+LOT/2))<98)continue;
      const u=lx-ly,v=lx+ly;if(u<ub[0]-90||u>ub[1]+90||v<ub[2]-90||v>ub[3]+170)continue;
      out.push({d:lx+ly+LOT,lx,ly,h:hash2(bx*4+i,by*4+j),park})}}}
function drawLot(c,L,low){const{lx,ly,h}=L;
  if(L.park||h<.1){for(let k=0;k<3;k++){const tx=lx+12+((h*97+k*.31)%1)*30,ty=ly+12+((h*53+k*.17)%1)*30,p=P(tx,ty);c.fillStyle=tint('#8A6A4A');c.fillRect(p[0]-1,p[1]-10,2,10);c.fillStyle=tint('#8FC27A',.55);c.beginPath();c.arc(p[0],p[1]-13,7,0,6.283);c.fill()}return}
  const w=30+((h*7)%1)*14,d=28+((h*11)%1)*14,x=lx+(LOT-w)/2,y=ly+(LOT-d)/2,tall=h>.84,hh=tall?34+((h*13)%1)*26:14+((h*17)%1)*14,col=((h*19)%1)<.5?'#FBF4E8':'#F3EBDD';
  const roof=!tall&&!low,rc=ROOFS[Math.floor(((h*23)%1)*ROOFS.length)];
  c.fillStyle='rgba(40,60,40,.12)';const sp=P(x+w/2,y+d/2);c.beginPath();c.ellipse(sp[0]+3,sp[1]+2,(w+d)*.48*IK,(w+d)*.26*IK,0,0,6.283);c.fill();
  c.fillStyle=tint(shd(col,.84));pg(c,[P(x,y+d),P(x+w,y+d),P(x+w,y+d,hh),P(x,y+d,hh)]);c.fill();c.fillStyle=tint(shd(col,.7));pg(c,[P(x+w,y),P(x+w,y+d),P(x+w,y+d,hh),P(x+w,y,hh)]);c.fill();
  if(roof){const ry=y+d/2,r=8;c.fillStyle=tint(shd(rc,1.05));pg(c,[P(x,y,hh),P(x+w,y,hh),P(x+w,ry,hh+r),P(x,ry,hh+r)]);c.fill();c.fillStyle=tint(shd(rc,.82));pg(c,[P(x,ry,hh+r),P(x+w,ry,hh+r),P(x+w,y+d,hh),P(x,y+d,hh)]);c.fill();c.fillStyle=tint(shd(rc,.64));pg(c,[P(x+w,y,hh),P(x+w,ry,hh+r),P(x+w,y+d,hh)]);c.fill()}
  else{c.fillStyle=tint(tall?shd(col,1.08):shd(rc,1.2));pg(c,[P(x,y,hh),P(x+w,y,hh),P(x+w,y+d,hh),P(x,y+d,hh)]);c.fill()}
  if(N>.25||!low){const rows=Math.floor((hh-4)/12),cols=Math.floor(w/11),step=low?2:1;for(let r=0;r<rows;r+=step)for(let k=0;k<cols;k+=step){const lit=N>.25&&hash2(Math.floor(h*1e6)+k,r)<LITF;if(low&&!lit)continue;const wx=x+4+k*11,wz=4+r*12;c.fillStyle=lit?'#FFD27A':(N>.25?tint('#5A6482',.3):'rgba(255,255,255,.5)');pg(c,[P(wx,y+d,wz),P(wx+5,y+d,wz),P(wx+5,y+d,wz+6),P(wx,y+d,wz+6)]);c.fill()}}}
/* ───── 中心城區：會依深度排序的立體物件 ───── */
let LITF=0;
function box(x,y,w,d,h,col,o={}){const z0=o.z||0,roof=o.roof||0,rc=o.rc||col;
  const Lf=[P(x,y+d,z0),P(x+w,y+d,z0),P(x+w,y+d,z0+h),P(x,y+d,z0+h)],Rf=[P(x+w,y,z0),P(x+w,y+d,z0),P(x+w,y+d,z0+h),P(x+w,y,z0+h)];
  let top=null,r1,r2,r3;if(roof){const ry=y+d/2;r1=[P(x,y,z0+h),P(x+w,y,z0+h),P(x+w,ry,z0+h+roof),P(x,ry,z0+h+roof)];r2=[P(x,ry,z0+h+roof),P(x+w,ry,z0+h+roof),P(x+w,y+d,z0+h),P(x,y+d,z0+h)];r3=[P(x+w,y,z0+h),P(x+w,ry,z0+h+roof),P(x+w,y+d,z0+h)]}
  else top=[P(x,y,z0+h),P(x+w,y,z0+h),P(x+w,y+d,z0+h),P(x,y+d,z0+h)];
  const wins=[];if(!o.noWin){const rows=Math.max(1,Math.floor(h/12));for(let r=0;r<rows;r++){const wz=z0+4+r*12;if(wz+6>z0+h)continue;
    for(let k=0;k<Math.floor(w/10);k++){const wx=x+4+k*10;wins.push({q:[P(wx,y+d,wz),P(wx+5,y+d,wz),P(wx+5,y+d,wz+6),P(wx,y+d,wz+6)],r:msr(),s:0})}
    for(let k=0;k<Math.floor(d/10);k++){const wy=y+3+k*10;wins.push({q:[P(x+w,wy,wz),P(x+w,wy+5,wz),P(x+w,wy+5,wz+6),P(x+w,wy,wz+6)],r:msr(),s:1})}}}
  const sp=P(x+w/2,y+d/2,z0);
  return c=>{if(!z0){c.fillStyle='rgba(40,60,40,.16)';c.beginPath();c.ellipse(sp[0]+4,sp[1]+3,(w+d)*.5*IK,(w+d)*.28*IK,0,0,6.283);c.fill()}
    c.fillStyle=tint(shd(col,.84));pg(c,Lf);c.fill();c.fillStyle=tint(shd(col,.7));pg(c,Rf);c.fill();
    if(roof){c.fillStyle=tint(shd(rc,1.05));pg(c,r1);c.fill();c.fillStyle=tint(shd(rc,.82));pg(c,r2);c.fill();c.fillStyle=tint(shd(rc,.64));pg(c,r3);c.fill()}else{c.fillStyle=tint(shd(col,1.1));pg(c,top);c.fill()}
    const low=bcam.z<.5;if(low&&N<=.25)return;for(const wn of wins){const lit=N>.25&&wn.r<LITF;if(low&&!lit)continue;c.fillStyle=lit?(wn.r<LITF*.2?'#FFE9B8':'#FFD27A'):N>.25?tint('#5A6482',.3):(wn.s?'rgba(255,255,255,.4)':'rgba(255,255,255,.55)');pg(c,wn.q);c.fill()}}}
function addItem(d,fn,px,py,r=90){const p=P(px,py);ITEMS.push({d,fn,x:p[0],y:p[1],r})}
function tree(x,y,s=1,col='#8FC27A'){const p=P(x,y);addItem(x+y,c=>{c.fillStyle='rgba(40,60,40,.16)';c.beginPath();c.ellipse(p[0]+4,p[1]+2,11*s*IK*1.2,6*s*IK,0,0,6.283);c.fill();
  c.fillStyle=tint('#8A6A4A');c.fillRect(p[0]-1.2,p[1]-14*s,2.4,14*s);c.fillStyle=tint(col,.55);c.beginPath();c.arc(p[0],p[1]-18*s,9*s,0,6.283);c.fill();c.fillStyle='rgba(255,255,255,.22)';c.beginPath();c.arc(p[0]-3*s,p[1]-21*s,4*s,0,6.283);c.fill()},x,y,30)}
const AVOID=[[170,520,100],[170,165,95],[500,215,70],[830,165,80],[830,520,95],[500,440,58],[500,548,105],...POIS.filter(o=>o.id!=='quote'&&o.id!=='calm').map(o=>[o.pl[0],o.pl[1],40])];
for(let gx=26;gx<970;gx+=52)for(let gy=52;gy<646;gy+=46){
  const x=gx+msr()*6,y=gy+msr()*6,w=26+msr()*10,d=22+msr()*8;
  if([[x,y],[x+w,y],[x,y+d],[x+w,y+d]].some(([a,b])=>Math.abs(b-riverY(a))<86))continue;
  if([0,170,340,500,660,830,1000].some(r=>r>x-14&&r<x+w+14))continue;
  if(y<54||y+d>648)continue;
  if(AVOID.some(([ax,ay,r])=>Math.hypot(x+w/2-ax,y+d/2-ay)<r+12))continue;
  if(msr()<.3){tree(x+12,y+12);continue}
  const tall=msr()<.22,h=tall?40+msr()*42:16+msr()*10;addItem(x+y+w,box(x,y,w,d,h,'#FBF4E8',tall?{}:{roof:9,rc:ROOFS[Math.floor(msr()*6)]}),x+w/2,y+d/2,110);
}
for(let x=30;x<1000;x+=40){if([170,500,830].some(b=>Math.abs(b-x)<24))continue;tree(x,riverY(x)+90,.8);tree(x+20,riverY(x+20)-90,.8)}
const LAMPS=[];for(let x=40;x<1000;x+=80){LAMPS.push([x,riverY(x)+60],[x+40,riverY(x+40)-60])}
LAMPS.forEach(([x,y])=>{const b=P(x,y),t=P(x,y,24);addItem(x+y,c=>{c.strokeStyle=tint('#6F7689',.4);c.lineWidth=1.4;c.beginPath();c.moveTo(b[0],b[1]);c.lineTo(t[0],t[1]);c.stroke();
  if(N>.15){const g=c.createRadialGradient(t[0],t[1],0,t[0],t[1],16);g.addColorStop(0,`rgba(255,214,140,${.5*N})`);g.addColorStop(1,'rgba(255,214,140,0)');c.fillStyle=g;c.fillRect(t[0]-16,t[1]-16,32,32);
    const g2=c.createRadialGradient(b[0],b[1],0,b[0],b[1],18);g2.addColorStop(0,`rgba(255,214,140,${.28*N})`);g2.addColorStop(1,'rgba(255,214,140,0)');c.fillStyle=g2;c.beginPath();c.ellipse(b[0],b[1],18,9,0,0,6.283);c.fill()}
  c.fillStyle=N>.15?'#FFF1C9':tint('#D6DAE2');c.beginPath();c.arc(t[0],t[1],2,0,6.283);c.fill()},x,y,30)});
const T0H=NOW.getHours()%12+NOW.getMinutes()/60;
/* 地標與公共建物（不會動的部分） */
{const b=P(500,225),h=120*IK;addItem(500+225+30,c=>{c.fillStyle='rgba(40,60,40,.16)';c.beginPath();c.ellipse(b[0]+4,b[1]+2,22,11,0,0,6.283);c.fill();
    c.fillStyle=tint('#FDFEFF',.5);c.beginPath();c.moveTo(b[0]-12,b[1]);c.lineTo(b[0]-8,b[1]-h);c.lineTo(b[0]+8,b[1]-h);c.lineTo(b[0]+12,b[1]);c.fill();
    c.fillStyle=tint('#DCE9EE',.5);c.beginPath();c.moveTo(b[0],b[1]);c.lineTo(b[0]+12,b[1]);c.lineTo(b[0]+8,b[1]-h);c.lineTo(b[0],b[1]-h);c.fill();
    c.fillStyle=tint('#3FB8A6',.4);c.fillRect(b[0]-11,b[1]-34,22,8);c.fillRect(b[0]-9.5,b[1]-70,19,8);
    c.fillStyle=N>.3?'rgba(255,233,168,.9)':tint('#BFF0E6',.4);c.fillRect(b[0]-10,b[1]-h-18,20,18);c.strokeStyle=tint('#3FB8A6',.4);c.lineWidth=2;c.strokeRect(b[0]-10,b[1]-h-18,20,18);
    c.fillStyle=tint('#3FB8A6',.4);c.beginPath();c.moveTo(b[0]-13,b[1]-h-18);c.lineTo(b[0],b[1]-h-32);c.lineTo(b[0]+13,b[1]-h-18);c.fill();
    c.fillStyle=N>.2?'#FFF6D8':tint('#FFFFFF',.4);c.fillRect(b[0]-4,b[1]-14,8,14)},500,225,160);
  for(let i=0;i<6;i++){const w=60-i*8;addItem(830+165+40+i*.1,box(830-w/2,165-w/2,w,w,22,i%2?'#F8E1DA':'#F3D2C8',{z:i*22}),830,165,170)}
  [[405,494],[441,500],[477,490],[513,496],[549,502],[585,494],[410,574],[446,580],[482,576],[540,572],[576,580]].forEach(([x,y],k)=>{const fn=box(x,y,28,22,18,'#FFF3E2',{roof:10,rc:k%3?'#D9734A':'#C8643F'});
    addItem(x+y+30,c=>{fn(c);if(FK==='cny'){const a=P(x+6,y+22,4),b2=P(x+22,y+22,4);c.fillStyle='#D9412E';c.fillRect(a[0]-1,a[1]-12,3,11);c.fillRect(b2[0]-1,b2[1]-12,3,11)}},x+14,y+11,60)});
  const st=P(470,545);addItem(470+545+12,c=>{c.fillStyle=tint('#F0883A',.4);c.fillRect(st[0]-15,st[1]-15,30,15);c.fillStyle=tint('#FFF3E2',.4);c.beginPath();c.moveTo(st[0]-18,st[1]-15);c.lineTo(st[0]+18,st[1]-15);c.lineTo(st[0]+14,st[1]-24);c.lineTo(st[0]-14,st[1]-24);c.fill();
    c.fillStyle=tint('#D9412E',.4);for(let k=0;k<4;k++)c.fillRect(st[0]-14+k*8,st[1]-24,4,9)},470,545,40);
  [[790,478],[870,478],[790,562],[870,562],[830,452],[760,520],[900,520]].forEach(([x,y],k)=>tree(x,y,1.3,BLOSSOM.c[k%BLOSSOM.c.length]));
  const hb=box(464,410,72,40,26,'#F1F4FB',{roof:14,rc:'#9FB3DA'}),hf=P(500,430,46);
  addItem(500+430+40,c=>{hb(c);c.strokeStyle=tint('#55607A',.3);c.lineWidth=2;c.beginPath();c.moveTo(hf[0],hf[1]);c.lineTo(hf[0],hf[1]-22);c.stroke();c.fillStyle='#E5553F';c.beginPath();c.moveTo(hf[0],hf[1]-22);c.bezierCurveTo(hf[0]+4,hf[1]-28,hf[0]+12,hf[1]-22,hf[0],hf[1]-13);c.bezierCurveTo(hf[0]-12,hf[1]-22,hf[0]-4,hf[1]-28,hf[0],hf[1]-22);c.fill()},500,430,100);
  addItem(230+470,box(222,462,18,14,14,'#FFE9B0',{roof:6,rc:'#E5553F',noWin:1}),230,470,40);
  const sc=P(660,349);addItem(660+349,c=>{c.fillStyle=tint('#2E3550',.2);c.fillRect(sc[0]-2,sc[1]-6,4,12);c.fillRect(sc[0]-34,sc[1]-46,68,40)},660,349,70);
  // 公共建物：郵局、郵筒、公告欄、節氣鐘塔、星空觀景台、導覽站、社區活動中心、河邊長椅
  addItem(602+458+70,box(602,458,38,30,26,'#F4F1E6',{roof:12,rc:'#2F8A5A'}),620,474,90);
  const mb=P(446,478);addItem(446+478+2,c=>{c.fillStyle=tint('#2F8A5A',.35);c.fillRect(mb[0]-14,mb[1]-22,10,20);c.beginPath();c.arc(mb[0]-9,mb[1]-22,5,Math.PI,0);c.fill();c.fillStyle=tint('#D9412E',.35);c.fillRect(mb[0]-2,mb[1]-28,14,26);c.beginPath();c.arc(mb[0]+5,mb[1]-28,7,Math.PI,0);c.fill();c.fillStyle='rgba(0,0,0,.35)';c.fillRect(mb[0]+1,mb[1]-22,8,2);c.fillRect(mb[0]-12,mb[1]-17,6,1.5)},446,478,40);
  const nb=P(312,488);addItem(312+488+2,c=>{c.fillStyle=tint('#7A5A40',.45);c.fillRect(nb[0]-14,nb[1]-10,3,10);c.fillRect(nb[0]+11,nb[1]-10,3,10);c.fillRect(nb[0]-17,nb[1]-32,34,22);c.fillStyle=tint('#FFF8E8',.45);c.fillRect(nb[0]-14,nb[1]-29,12,8);c.fillRect(nb[0],nb[1]-30,12,12);c.fillRect(nb[0]-13,nb[1]-19,9,6)},312,488,40);
  const ctb=box(381,235,22,22,72,'#EAF4F1',{roof:16,rc:'#2E9C8C',noWin:1}),cf=P(392,257,60);addItem(392+246+30,c=>{ctb(c);c.fillStyle='#FFFDF5';c.beginPath();c.arc(cf[0]-4,cf[1],6,0,6.283);c.fill();c.strokeStyle='#2E3550';c.lineWidth=1.2;const a=T0H*Math.PI/6;c.beginPath();c.moveTo(cf[0]-4,cf[1]);c.lineTo(cf[0]-4+Math.sin(a)*3.5,cf[1]-Math.cos(a)*3.5);c.stroke()},392,246,120);
  const ob=box(666,594,36,36,22,'#EEECF8',{noWin:1}),od=P(684,612,22);addItem(684+612+40,c=>{ob(c);c.fillStyle=tint('#B9B2EA',.4);c.beginPath();c.arc(od[0],od[1]-4,15,Math.PI,0);c.fill();c.fillStyle=tint('#3A3F58',.3);c.fillRect(od[0]-2,od[1]-18,4,14)},684,612,80);
  addItem(290+596+30,box(290,596,22,20,16,'#FFF5D8',{roof:8,rc:'#F2B33D',noWin:1}),300,606,50);
  addItem(604+222+60,box(604,222,50,30,24,'#FDEFF5',{roof:12,rc:'#E87FAE'}),628,236,90);
  const cp=POIS.find(o=>o.id==='calm'),bp=cp.sp;addItem(cp.pl[0]+cp.pl[1],c=>{c.fillStyle=tint('#8A6A52',.5);c.fillRect(bp[0]-12,bp[1]-9,24,3);c.fillRect(bp[0]-12,bp[1]-15,24,2.5);c.fillRect(bp[0]-11,bp[1]-6,2,6);c.fillRect(bp[0]+9,bp[1]-6,2,6)},cp.pl[0],cp.pl[1],30);
}
/* 9. 陪伴你的城市：每一樣東西在地圖上的位置 */
const COMP_AT=[[384,0,82],[420,400],[560,500],[470,500],[700,400],[60,0,80],[380,290],[488,560],[620,520],[740,0,78],[250,122],[604,440]];
const SPOT_Y=new Map();const regSpot=(x,y)=>{SPOT_Y.set(Math.round(x),y);return x};
COMP.forEach((it,i)=>{const a=COMP_AT[i]||[500,450];const py=a.length===3?riverY(a[0])+a[2]:a[1];const p=P(a[0],py);it.x=regSpot(p[0],p[1]);it.y=p[1];it.d=a[0]+py;it.px=a[0];it.py=py});
COMP.forEach((it,i)=>{if(i<Math.min(VISIT_N,COMP.length))addItem(it.d+.5,c=>compSprite(c,it,i),it.px,it.py,40)});
ITEMS.sort((a,b)=>a.d-b.d);
function compSprite(c,it,i){const x=it.x,y=it.y,S=(h,k=.5)=>tint(h,k);
  if(it.t==='bench'){c.fillStyle=S('#8A6A52');c.fillRect(x-11,y-9,22,3);c.fillRect(x-11,y-15,22,2.5);c.fillRect(x-10,y-6,2,6);c.fillRect(x+8,y-6,2,6)}
  else if(it.t==='tree'){c.fillStyle=S('#6E4B3A');c.fillRect(x-1.5,y-16,3,16);c.fillStyle=S('#5FA86A',.55);for(const[dx,dy,r]of[[0,-24,9],[-6,-19,6.5],[6,-19,6.5]]){c.beginPath();c.arc(x+dx,y+dy,r,0,6.283);c.fill()}}
  else if(it.t==='pot'||it.t==='pot2'){const fc=it.t==='pot2'?'#F2C14E':'#E5553F';c.strokeStyle=S('#5FA86A');c.lineWidth=1.3;for(const dx of[-3,0,3]){c.beginPath();c.moveTo(x+dx,y-8);c.lineTo(x+dx*1.4,y-17-Math.abs(dx));c.stroke()}c.fillStyle=S(fc,.35);for(const dx of[-3,0,3]){c.beginPath();c.arc(x+dx*1.4,y-18-Math.abs(dx),2.6,0,6.283);c.fill()}
    c.fillStyle=S('#B8623A');c.beginPath();c.moveTo(x-6,y-9);c.lineTo(x+6,y-9);c.lineTo(x+4.5,y);c.lineTo(x-4.5,y);c.fill()}
  else if(it.t==='mailbox'){for(const[dx,col]of[[-6,'#D9412E'],[6,'#2F8A5A']]){c.fillStyle=S('#3A3F58',.3);c.fillRect(x+dx-1,y-6,2,6);c.fillStyle=S(col,.35);c.fillRect(x+dx-4.5,y-20,9,14);c.fillStyle='rgba(0,0,0,.35)';c.fillRect(x+dx-3,y-16,6,1.5)}}
  else if(it.t==='bike'){c.strokeStyle=S('#4E9FE0',.35);c.lineWidth=1.4;for(const dx of[-7,7]){c.beginPath();c.arc(x+dx,y-5,5,0,6.283);c.stroke()}c.beginPath();c.moveTo(x-7,y-5);c.lineTo(x-1,y-12);c.lineTo(x+5,y-12);c.lineTo(x+7,y-5);c.moveTo(x-1,y-12);c.lineTo(x+1,y-5);c.lineTo(x-7,y-5);c.moveTo(x+5,y-12);c.lineTo(x+4,y-15);c.stroke()}
  else if(it.t==='lamp'){c.strokeStyle=S('#6F7689');c.lineWidth=2;c.beginPath();c.moveTo(x,y);c.lineTo(x,y-40);c.stroke();c.fillStyle=N>.15?'#FFE3A8':S('#D6DAE2',.4);c.beginPath();c.arc(x,y-42,3.4,0,6.283);c.fill();c.fillStyle=S(PAL[(i*2)%6],.3);c.beginPath();c.moveTo(x+1,y-34);c.lineTo(x+13,y-31);c.lineTo(x+1,y-27);c.fill()}
  else if(it.t==='bowl'){c.fillStyle=S('#F0883A',.35);c.beginPath();c.ellipse(x,y-2.5,6,3,0,0,Math.PI);c.fill();c.fillStyle=S('#FFF3D6',.4);c.beginPath();c.ellipse(x,y-3,5,1.4,0,0,6.283);c.fill()}
  else if(it.t==='board'){c.fillStyle=S('#7A5A40',.45);c.fillRect(x-10,y-8,2,8);c.fillRect(x+8,y-8,2,8);c.fillRect(x-12,y-26,24,18);c.fillStyle=S('#FFF8E8',.45);c.fillRect(x-9,y-23,8,6);c.fillRect(x+1,y-24,8,9);c.fillRect(x-8,y-15,6,5)}}
function drawComp(){}
/* ───── 底圖繪製：只畫看得到的範圍 ───── */
function drawBase(){const c=bctx,z=bcam.z;c.setTransform(1,0,0,1,0,0);
  c.setTransform(bdpr*z,0,0,bdpr*z,bdpr*(BW/2-bcam.x*z),bdpr*(BH/2-bcam.y*z));
  const wx0=bcam.x-BW/2/z,wx1=bcam.x+BW/2/z,wy0=bcam.y-BH/2/z,wy1=bcam.y+BH/2/z;
  LITF=.78-LATE*.62;c.lineCap='butt';
  try{c.fillStyle=tint('#DDE6CF',.62);c.fillRect(wx0-10,wy0-10,wx1-wx0+20,wy1-wy0+20);
    const ub=[(wx0-IOX)/PX,(wx1-IOX)/PX,(wy0-IOY)/PY,(wy1+60-IOY)/PY],pb=[(ub[0]+ub[2])/2-60,(ub[2]-ub[1])/2-60,(ub[1]+ub[3])/2+60,(ub[3]-ub[0])/2+60];
    outRoads(c,pb);for(const g of GROUND)g(c);drawRiverBase(c,pb[0],pb[2]);
    for(let k2=Math.floor(pb[0]/GP);k2<=Math.ceil(pb[2]/GP);k2++){const x=k2*GP;if(x>-60&&x<1060)continue;bridge(c,x)}[170,500,830].forEach(x=>bridge(c,x));
    const lots=[];outLots(pb,ub,lots);const low=z<.55;
    const list=lots.map(L=>({d:L.d,L}));for(const it of ITEMS){if(it.x<wx0-it.r||it.x>wx1+it.r||it.y<wy0-it.r*.3||it.y>wy1+it.r*1.6)continue;list.push({d:it.d,it})}
    list.sort((a,b)=>a.d-b.d);for(const e of list){if(e.it)e.it.fn(c);else drawLot(c,e.L,low)}
  }catch(e){if(!drawBase.w){drawBase.w=1;console.error(e)}}}
function placeBase(){const k=cam.z/bcam.z,tx=(bcam.x-cam.x)*cam.z+cssW/2-k*BW/2,ty=(bcam.y-cam.y)*cam.z+cssH/2-k*BH/2;const tf=`translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) scale(${k.toFixed(4)})`;if(tf!==lastTf){lastTf=tf;baseCv.style.transform=tf}}
/* 舞台不可捲動（底圖比畫面大，焦點移動時瀏覽器可能把 overflow:hidden 的舞台捲開，點擊位置就會偏掉） */
stage.addEventListener('scroll',()=>{if(stage.scrollLeft||stage.scrollTop){stage.scrollLeft=0;stage.scrollTop=0}},{passive:true});
function syncBase(now){const key=Math.round(N*40)+'|'+Math.round(LATE*8)+'|'+BW+'x'+BH;const k=cam.z/bcam.z;
  const hw=BW/2/bcam.z,hh=BH/2/bcam.z,vw=cssW/2/cam.z,vh=cssH/2/cam.z,out=cam.x-vw<bcam.x-hw-1||cam.x+vw>bcam.x+hw+1||cam.y-vh<bcam.y-hh-1||cam.y+vh>bcam.y+hh+1;
  const idle=!gesture&&!camAnim&&now-gestureEnd>140;
  if((key!==baseKey&&(!baseKey||now-baseAt>140))||out||((k<.8||k>1.25)&&now-baseAt>240)||(idle&&Math.abs(k-1)>.015)||(idle&&(Math.abs(cam.x-bcam.x)*cam.z>(BW-cssW)*.38||Math.abs(cam.y-bcam.y)*cam.z>(BH-cssH)*.38))){baseKey=key;baseAt=now;bcam={x:cam.x,y:cam.y,z:cam.z};drawBase()}
  placeBase();const bg=Math.round(N*40);if(bg!==syncBase.k){syncBase.k=bg;stage.style.background=rgba(mixc(R('#DDE6CF'),NIGHTC,N*.62))}}
/* ───── 尺寸、鏡頭、縮放 ───── */
function resize(){cssW=stage.clientWidth||innerWidth;cssH=stage.clientHeight||innerHeight;cv.style.height=cssH+'px';
  dpr=Math.min(LITE?1:COARSE?1.5:2,devicePixelRatio||1);const nw=Math.round(cssW*dpr),nh=Math.round(cssH*dpr);if(cv.width!==nw)cv.width=nw;if(cv.height!==nh)cv.height=nh;
  const M=LITE?1.25:COARSE?1.45:1.35;BW=Math.round(cssW*M);BH=Math.round(cssH*M);bdpr=Math.min(dpr,Math.sqrt((LITE?2.4e6:COARSE?3.6e6:6.5e6)/(BW*BH)));
  baseCv.style.width=BW+'px';baseCv.style.height=BH+'px';const bW=Math.round(BW*bdpr),bH=Math.round(BH*bdpr);if(baseCv.width!==bW||baseCv.height!==bH){baseCv.width=bW;baseCv.height=bH}
  FIT=Math.min(cssW/1140,cssH/700)*.96;ZMIN=FIT*.8;ZMAX=COARSE?3.4:3;
  if(!resize.done){resize.done=1;cam.z=Math.max(FIT,Math.min(.62,FIT*1.8));cam.x=741;cam.y=440}cam.z=clamp(cam.z,ZMIN,ZMAX);clampView();baseKey='';applyCam()}
function clampView(){cam.x=clamp(cam.x,120,1360);cam.y=clamp(cam.y,40,820)}
function applyCam(){scale=cam.z;viewW=cssW/cam.z;viewH=cssH/cam.z;camX=cam.x-viewW/2;camY=cam.y-viewH/2}
function camBounds(){return[camX,camX]}
function clampCam(){}
const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
function panelOffset(z){if(!document.body.classList.contains('panel-open'))return[0,0];if(innerWidth>860)return[(mainEl.offsetWidth||460)/2/z,0];return[0,(mainEl.offsetHeight||innerHeight*.6)/2/z]}
function flyTo(x,y,z,dur){z=clamp(z,ZMIN,ZMAX);const off=panelOffset(z);x+=off[0];y+=off[1];if(RM||dur===0){cam.x=x;cam.y=y;cam.z=z;clampView();camAnim=null;gestureEnd=performance.now();return}camAnim={f:{x:cam.x,y:cam.y,z:cam.z},t:{x,y,z},t0:performance.now(),d:dur||900}}
function zoomAt(sx,sy,f){const wx=cam.x+(sx-cssW/2)/cam.z,wy=cam.y+(sy-cssH/2)/cam.z;const z=clamp(cam.z*f,ZMIN,ZMAX);cam.x=wx-(sx-cssW/2)/z;cam.y=wy-(sy-cssH/2)/z;cam.z=z;camAnim=null;clampView()}
function overview(){FOC=null;updFocus();closeSheet();flyTo(741,440,FIT,900)}
function goTo(vi,scroll){closePanel();const c=P(...DPOS[vi]);setFocus(DPOS[vi][0],DPOS[vi][1],250,SHORT[VALUES[vi].k]);flyTo(c[0],c[1]-40,Math.max(cam.z,FIT*2.1),900);openSheet(vi)}
/* ───── 小劇場：點了才在那一區演出 ───── */
const AUTOZ=()=>Math.max(FIT*1.8,.85);let AUTO=false;
const inF=(px,py)=>{if(FOC&&Math.hypot(px-FOC.px,py-FOC.py)<FOC.r)return true;if(!AUTO)return false;const p=P(px,py);return visP(p[0],p[1],80)};
function setFocus(px,py,r,name){FOC={px,py,r,name};updFocus()}
function updFocus(){const el=$('foc');if(!el)return;if(FOC){el.hidden=false;$('foc-t').textContent=`小劇場：${FOC.name}`;$('foc-x').hidden=false}else if(AUTO){el.hidden=false;$('foc-t').textContent='放大中，畫面裡的小劇場正在演出';$('foc-x').hidden=true}else el.hidden=true}
function districtAtPlan(px,py){let best=0,bd=1e9;DPOS.forEach((d,i)=>{const dd=Math.hypot(px-d[0],py-d[1]);if(dd<bd){bd=dd;best=i}});return best}
/* ───── 點選與命中 ───── */
const HRp=px=>px/cam.z;
function hit(wx,wy){let best=-1,bd=1e9;const u=UK();VALUES.forEach((v,i)=>{const l=LM[i],inG=inPoly(wx,wy,DGRS[i]),inT=Math.abs(wx-l.tx)<60*u&&Math.abs(wy-l.ly)<14*u;const lmk=P(...DPOS[i]),inL=Math.abs(wx-lmk[0])<46&&wy<lmk[1]+14&&wy>l.ly;
  if(inG||inT||inL){const d=inT?0:Math.hypot(wx-l.cx,wy-lmk[1]);if(d<bd){bd=d;best=i}}});return best}
function poiHit(wx,wy){if(cam.z<Math.max(FIT*1.25,.55))return -1;const u=UK();let best=-1,bd=HRp(24);POIS.forEach((o,i)=>{const d=Math.hypot(wx-o.tp[0],wy-(o.tp[1]-16*u));if(d<bd){bd=d;best=i}});if(best>=0)return best;
  POIS.forEach((o,i)=>{if(best<0&&Math.abs(wx-o.sp[0])<20&&wy<o.sp[1]+6&&wy>o.tp[1])best=i});return best}
function poiGo(i){const o=POIS[i];closeSheet();if(o.id==='calm'){closePanel();enterCalm();return}openPanel(o.id);setFocus(o.pl[0],o.pl[1],150,o.name.split('・')[0]);flyTo(o.sp[0],o.sp[1]-20,Math.max(cam.z,FIT*1.9),800)}
function resHit(wx,wy){let best=-1,bd=HRp(24);for(let i=0;i<RESIDENTS.length;i++){if(i===0&&CAT_HIDDEN)continue;const p=resPos(i);if(!inF(p.px,p.py))continue;const d=Math.hypot(wx-p.x,wy-(p.y-10));if(d<bd){bd=d;best=i}}return best}
function starHit(wx,wy){let best=null,bd=HRp(18);for(const s of myStars){const d=Math.hypot(wx-s.x,wy-s.y);if(d<bd){bd=d;best=s}}return best}
function tapAt(wx,wy){
  const ri=resHit(wx,wy);if(ri>=0){openRes(ri);return}const ak=actHit(wx,wy);if(ak){openAct(ak);return}
  const mk=markHit(wx,wy);if(mk>=0){openMark(mk);return}const sg=signHit(wx,wy);if(sg){openAct(sg);return}const fl=flagHit(wx,wy);if(fl>=0){openLife(fl);return}const bb=bubHit(wx,wy);if(bb>=0){openBub(bb);return}
  const st=starHit(wx,wy);if(st){openStar(st);return}const pi=poiHit(wx,wy);if(pi>=0){poiGo(pi);return}const h=hit(wx,wy);if(h>=0){goTo(h,false);return}
  const[px,py]=toPlan(wx,wy);if(px>-30&&px<1030&&py>-30&&py<730){const d=districtAtPlan(px,py);setFocus(px,py,190,SHORT[VALUES[d].k]+'附近');flyTo(wx,wy,Math.max(cam.z,FIT*1.8),700)}else{FOC=null;updFocus();closeSheet()}}
function hoverAt(wx,wy){resHov=resHit(wx,wy);markHov=markHit(wx,wy);signHov=markHov>=0?null:signHit(wx,wy);flagHov=markHov>=0||signHov?-1:flagHit(wx,wy);bubHov=markHov>=0||signHov||flagHov>=0?-1:bubHit(wx,wy);
  starHov=starHit(wx,wy);hoverPoi=poiHit(wx,wy);hover=resHov>=0||hoverPoi>=0?-1:hit(wx,wy);const ak=actHit(wx,wy);
  cv.classList.toggle('hot',hover>=0||!!starHov||resHov>=0||hoverPoi>=0||markHov>=0||!!signHov||flagHov>=0||bubHov>=0||!!ak)}
/* ───── 手勢：拖曳移動、滾輪／兩指縮放、點一下 ───── */
const ptrs=new Map();let drag=null,pinch=null;
const toW=(sx,sy)=>[cam.x+(sx-cssW/2)/cam.z,cam.y+(sy-cssH/2)/cam.z];
const rel=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
const own=e=>e.target===cv;
addEventListener('pointerdown',e=>{if(!own(e)||CALM)return;e.stopPropagation();try{cv.setPointerCapture(e.pointerId)}catch(_){}const[sx,sy]=rel(e);ptrs.set(e.pointerId,{sx,sy});camAnim=null;gesture=1;
  if(ptrs.size===1)drag={sx,sy,cx:cam.x,cy:cam.y,moved:false};
  else if(ptrs.size===2){const[a,b]=[...ptrs.values()];pinch={d:Math.hypot(a.sx-b.sx,a.sy-b.sy)||1,mx:(a.sx+b.sx)/2,my:(a.sy+b.sy)/2,z:cam.z,cx:cam.x,cy:cam.y};if(drag)drag.moved=true}},true);
addEventListener('pointermove',e=>{if(!own(e))return;e.stopPropagation();const[sx,sy]=rel(e);
  if(ptrs.has(e.pointerId)){ptrs.set(e.pointerId,{sx,sy});
    if(pinch&&ptrs.size>=2){const[a,b]=[...ptrs.values()];const d=Math.hypot(a.sx-b.sx,a.sy-b.sy)||1,mx=(a.sx+b.sx)/2,my=(a.sy+b.sy)/2;const z=clamp(pinch.z*d/pinch.d,ZMIN,ZMAX);
      const wx=pinch.cx+(pinch.mx-cssW/2)/pinch.z,wy=pinch.cy+(pinch.my-cssH/2)/pinch.z;cam.z=z;cam.x=wx-(mx-cssW/2)/z;cam.y=wy-(my-cssH/2)/z;clampView()}
    else if(drag){const dx=sx-drag.sx,dy=sy-drag.sy;if(Math.hypot(dx,dy)>6)drag.moved=true;if(drag.moved){cam.x=drag.cx-dx/cam.z;cam.y=drag.cy-dy/cam.z;clampView()}}}
  else if(e.pointerType==='mouse'&&!CALM){const[wx,wy]=toW(sx,sy);hoverAt(wx,wy)}},true);
function ptrEnd(e){if(!ptrs.has(e.pointerId))return;e.stopPropagation();ptrs.delete(e.pointerId);
  if(ptrs.size<2&&pinch){pinch=null;if(ptrs.size===1){const[a]=[...ptrs.values()];drag={sx:a.sx,sy:a.sy,cx:cam.x,cy:cam.y,moved:true}}}
  if(!ptrs.size){const d=drag;drag=null;gesture=0;gestureEnd=performance.now();if(d&&!d.moved&&e.type==='pointerup'&&!CALM){const[sx,sy]=rel(e);const[wx,wy]=toW(sx,sy);tapAt(wx,wy)}}}
addEventListener('pointerup',ptrEnd,true);addEventListener('pointercancel',ptrEnd,true);
['touchstart','touchmove','touchend','touchcancel'].forEach(n=>addEventListener(n,e=>{if(own(e)){e.stopPropagation();if(n==='touchmove'&&e.cancelable)e.preventDefault()}},{capture:true,passive:false}));
addEventListener('wheel',e=>{if(!own(e)||CALM)return;e.preventDefault();const[sx,sy]=rel(e);const f=Math.exp(-clamp(e.deltaY*(e.deltaMode===1?16:1),-120,120)*.0022);zoomAt(sx,sy,f);gestureEnd=performance.now()},{passive:false});
cv.addEventListener('dblclick',e=>{const[sx,sy]=rel(e);zoomAt(sx,sy,1.8);gestureEnd=performance.now()});
cv.tabIndex=0;cv.addEventListener('keydown',e=>{const k=e.key,s=60/cam.z;if(k==='+'||k==='='){zoomAt(cssW/2,cssH/2,1.3)}else if(k==='-'||k==='_'){zoomAt(cssW/2,cssH/2,1/1.3)}else if(k==='0'){overview()}else if(k==='ArrowLeft'){cam.x-=s}else if(k==='ArrowRight'){cam.x+=s}else if(k==='ArrowUp'){cam.y-=s}else if(k==='ArrowDown'){cam.y+=s}else return;e.preventDefault();clampView();gestureEnd=performance.now()});
/* ───── 居民 ───── */
const SPOT={roof:[520,500,30],house:[300,440,28],light:[516,240,0],garden:[762,526,0],ferris:[236,474,0],tower:[830,165,134],stall:[490,552,0],plaza:[200,196,0],grass:[420,0,92]};
const CATPL=(()=>{const s=CAT_SPOTS[CH]||'';if(!CAT_XY[CH])return null;const k=/阿福伯家/.test(s)?'house':/屋頂|遮雨棚/.test(s)?'roof':/燈塔/.test(s)?'light':/花園/.test(s)?'garden':/摩天輪/.test(s)?'ferris':/勇氣之塔/.test(s)?'tower':/湯圓攤/.test(s)?'stall':/風箏廣場/.test(s)?'plaza':/河堤/.test(s)?'grass':'roof';const a=SPOT[k];return[a[0],k==='grass'?riverY(a[0])+a[2]:a[1],k==='grass'?0:a[2]]})();
const CATP=CATPL?P(...CATPL):null;
function fuPos(){const span=880,u=(T*5)%(span*2),px=60+(u<span?u:span*2-u),py=riverY(px)+64,p=P(px,py);return{x:p[0],y:p[1],dir:u<span?1:-1,px,py}}
function catPos(){if(CATP)return{x:CATP[0],y:CATP[1],px:CATPL[0],py:CATPL[1]};const f=fuPos();return{x:f.x+16*f.dir,y:f.y+4,px:f.px,py:f.py}}
const YUEPL=[462,556],YUPL=[232,560],YUEP=P(...YUEPL),YUP=P(...YUPL),GONGP=P(246,566);
function resPos(i){if(i===0)return catPos();if(i===1)return{x:YUEP[0],y:YUEP[1],px:YUEPL[0],py:YUEPL[1]};if(i===2)return fuPos();return{x:YUP[0],y:YUP[1],px:YUPL[0],py:YUPL[1]}}
function findResident(i){closePanel(true);const p=resPos(i);setFocus(p.px,p.py,220,RESIDENTS[i].name+'身邊');flyTo(p.x,p.y-20,Math.max(cam.z,FIT*2.1),900);HL={i,until:performance.now()+8000}}
function drawResBack(){if(CATP&&!CAT_HIDDEN&&inF(CATPL[0],CATPL[1])&&vis(CATP[0])){drawCat(CATP[0],CATP[1]);drawKits(CATP[0],CATP[1])}}
function drawResFront(dt){
  const f=fuPos();if(inF(f.px,f.py)&&vis(f.x)){person(f.x,f.y,sh('#5D6B80',.3),T*3,true,1.02,f.dir*1.2);ctx.fillStyle=sh('#E4E4E4',.3);ctx.beginPath();ctx.arc(f.x+f.dir*1.2,f.y-22.5,3.4,Math.PI,0);ctx.fill();ctx.strokeStyle=sh('#7A5A40',.3);ctx.lineWidth=1.4;L(f.x+5*f.dir,f.y-11,f.x+8*f.dir,f.y)}
  if(!CATP&&!CAT_HIDDEN){const c=catPos();if(inF(c.px,c.py)&&vis(c.x)){drawCat(c.x,c.y);drawKits(c.x,c.y,f.dir)}}
  if(inF(...YUEPL)){const st=Math.sin(T*2)*1.5;person(YUEP[0],YUEP[1],sh('#E87FAE',.3),0,false,1,st);ctx.fillStyle=sh('#FFF8E8',.35);ctx.fillRect(YUEP[0]-3,YUEP[1]-14,6,6);ctx.fillStyle=sh('#9A8A7A',.3);ctx.beginPath();ctx.arc(YUEP[0]+st,YUEP[1]-23,3.4,Math.PI,0);ctx.fill()}
  const yuOn=inF(...YUPL);if(yuOn){seated(GONGP[0],GONGP[1],sh('#7A86A6',.3),.95,-1);ctx.fillStyle='#ECECEC';ctx.beginPath();ctx.arc(GONGP[0]-1,GONGP[1]-14.5,3.2,Math.PI,0);ctx.fill();person(YUP[0],YUP[1],sh('#F2B33D',.3),T*2,false,.72,Math.sin(T*1.3))}
  tBubble-=dt;if(yuOn&&tBubble<=0){tBubble=(actOn('kids')?.14:.5)+Math.random()*.5;const kx=actOn('kids')?YUP[0]+Math.random()*60-10:YUP[0]+3;bubbles.push({x:kx,y:YUP[1]-14,r:2.5+Math.random()*4,ph:Math.random()*6,t:0})}
  for(let i=bubbles.length-1;i>=0;i--){const b=bubbles[i];b.t+=dt;b.y-=14*dt;b.x+=(8+Math.sin(T*1.3+b.ph)*10+WIND*6)*dt;if(b.t>5){bubbles.splice(i,1);continue}
    const a=Math.min(1,b.t*2)*(1-b.t/5);ctx.strokeStyle=`rgba(255,255,255,${.85*a})`;ctx.lineWidth=1;C(b.x,b.y,b.r);ctx.stroke();ctx.fillStyle=`rgba(200,230,255,${.2*a})`;ctx.fill()}}
/* ───── 街上的人 ───── */
function polyLen(pts){let s=0;const L2=[0];for(let i=1;i<pts.length;i++){s+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);L2.push(s)}return{pts,L:L2,len:s}}
function along(path,u){u=((u%path.len)+path.len)%path.len;const L2=path.L;let i=1;while(i<L2.length-1&&L2[i]<u)i++;const a=path.pts[i-1],b=path.pts[i],t=(u-L2[i-1])/((L2[i]-L2[i-1])||1);return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]}
const PATHS=[offR(66),offR(-66),[[0,664],[1000,664]],[[500,44],[500,656]],[[830,44],[830,656]],[[170,44],[170,656]],[[340,44],[340,300]],[[660,410],[660,656]],[[0,40],[1000,40]]].map(polyLen);
const WALK=Array.from({length:LITE?12:28},(_,i)=>({p:i%PATHS.length,u:msr()*1000,sp:(10+msr()*10)*(msr()<.5?-1:1),c:PAL[Math.floor(msr()*6)],ph:msr()*6,s:.9+msr()*.2,pair:msr()<.35}));
function drawWalkers(dt){if(!FOC&&!AUTO)return;for(const w of WALK){w.u+=w.sp*dt;w.ph+=dt*Math.abs(w.sp)*.45;const pa=PATHS[w.p],[px,py]=along(pa,w.u);if(!inF(px,py))continue;const p=P(px,py);if(!vis(p[0],30))continue;
  const q=P(...along(pa,w.u+Math.sign(w.sp))),dir=q[0]>=p[0]?1:-1;person(p[0],p[1],sh(w.c,.35),w.ph,true,w.s,dir*.6);
  if(w.pair){const p2=P(...along(pa,w.u-Math.sign(w.sp)*12));person(p2[0],p2[1],sh(PAL[(PAL.indexOf(w.c)+2)%6],.35),w.ph+1,true,w.s*.85,dir*.6)}
  if(WEATHER==='rain'&&!w.pair){ctx.fillStyle=sh(w.c,.2);ctx.beginPath();ctx.arc(p[0],p[1]-26,10,Math.PI,0);ctx.fill();ctx.strokeStyle=sh('#3A3F58',.2);ctx.lineWidth=1;L(p[0],p[1]-26,p[0],p[1]-16)}}}
const CMP_P=[PATHS[0],PATHS[2]];
function drawCompanions(dt){COMPS.forEach((c,i)=>{if(c.u==null){c.u=i?600:200}c.u+=c.dir*c.sp*dt;const pa=CMP_P[i],[px,py]=along(pa,c.u);if(!inF(px,py))return;const p=P(px,py);if(!vis(p[0],40))return;
  const q=P(...along(pa,c.u+c.dir)),d=q[0]>=p[0]?1:-1,x=p[0],y=p[1];
  if(i===0){person(x,y,sh('#9A8A7A',.3),T*2.2,true,1,d*1.3);ctx.fillStyle='#ECECEC';ctx.beginPath();ctx.arc(x+d*1.3,y-22.5,3.4,Math.PI,0);ctx.fill();ctx.strokeStyle=sh('#9A7A58',.3);ctx.lineWidth=1.3;L(x+d*5,y-10,x+d*8,y);
    const v=P(...along(pa,c.u-c.dir*12));person(v[0],v[1],sh('#2FA866',.25),T*2.2+1,true,1,d*.6);ctx.fillStyle=sh('#7CE0A3',.25);ctx.fillRect(v[0]-3,v[1]-18,6,4)}
  else{ctx.strokeStyle=sh('#5A6080',.3);ctx.lineWidth=1.4;C(x,y-4,4);ctx.stroke();ctx.fillStyle=sh('#5A6080',.3);ctx.fillRect(x-5,y-10,10,2);ctx.fillStyle=sh('#9A8A7A',.3);RR(x-3,y-18,6,8,2);ctx.fill();ctx.fillStyle=sh('#EFD2B8',.45);C(x,y-21,3);ctx.fill();ctx.fillStyle='#ECECEC';ctx.beginPath();ctx.arc(x,y-21.5,3.2,Math.PI,0);ctx.fill();
    const v=P(...along(pa,c.u-c.dir*14));person(v[0],v[1],sh('#3FB8A6',.25),T*2.5,true,1,d*.8)}})}
/* ───── 城市本身的動態（一直都在：摩天輪、燈塔、河光、捷運） ───── */
const WH0=[170,500],WR=62,WZ=80;
function drawFerris(){const hub=P(WH0[0],WH0[1],WZ);if(!visP(hub[0],hub[1],90))return;const a0=RM?0:T*.12;
  ctx.strokeStyle=sh('#7A86A6',.4);ctx.lineWidth=3;ctx.lineCap='round';const l1=P(WH0[0]-26,WH0[1]),l2=P(WH0[0]+26,WH0[1]);L(l1[0],l1[1],hub[0],hub[1]);L(l2[0],l2[1],hub[0],hub[1]);
  ctx.strokeStyle=sh('#F2B33D',.35);ctx.lineWidth=3.2;ctx.beginPath();for(let k=0;k<=48;k++){const t=k/48*6.283,p=P(WH0[0]+Math.cos(t)*WR,WH0[1],WZ+Math.sin(t)*WR);k?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])}ctx.stroke();
  for(let k=0;k<10;k++){const t=a0+k/10*6.283,p=P(WH0[0]+Math.cos(t)*WR,WH0[1],WZ+Math.sin(t)*WR);ctx.strokeStyle=sh('#F2B33D',.35,.7);ctx.lineWidth=1.1;L(hub[0],hub[1],p[0],p[1]);
    ctx.fillStyle=sh(['#E5553F','#4E9FE0','#E87FAE','#3FB8A6','#F0883A'][k%5],.35);RR(p[0]-5,p[1],10,9,3);ctx.fill();if(N>.3){glow(p[0],p[1]+4,10,WARM,.5*N);ctx.fillStyle='#FFF1B0';C(p[0],p[1]+4,1.6);ctx.fill()}}
  ctx.fillStyle=sh('#F2B33D',.3);C(hub[0],hub[1],6);ctx.fill()}
const LHP=P(500,225,129);
function drawLighthouse(){if(!visP(LHP[0],LHP[1],320))return;if(N>.25){const a=T*.5,dx=Math.cos(a),dy=Math.sin(a)*.5;ctx.save();ctx.globalAlpha=.3*N;const g=ctx.createLinearGradient(LHP[0],LHP[1],LHP[0]+dx*300,LHP[1]+dy*300);g.addColorStop(0,'rgba(255,240,190,1)');g.addColorStop(1,'rgba(255,240,190,0)');ctx.fillStyle=g;
  ctx.beginPath();ctx.moveTo(LHP[0],LHP[1]);ctx.lineTo(LHP[0]+dx*300-dy*60,LHP[1]+dy*300+dx*30);ctx.lineTo(LHP[0]+dx*300+dy*60,LHP[1]+dy*300-dx*30);ctx.fill();ctx.restore();glow(LHP[0],LHP[1],34,[255,236,170],.7*N)}
  ctx.fillStyle=N>.25?'#FFF3C0':sh('#FFD866',.3);C(LHP[0],LHP[1],4.5);ctx.fill()}
const TWB=[830,165];
function drawTower(){const top=P(TWB[0],TWB[1],132);if(!visP(top[0],top[1],60))return;const w=Math.sin(T*2.4)*2;ctx.strokeStyle=sh('#55607A',.3);ctx.lineWidth=2;L(top[0],top[1],top[0],top[1]-26);ctx.fillStyle=sh('#E5553F',.3);ctx.beginPath();ctx.moveTo(top[0],top[1]-26);ctx.quadraticCurveTo(top[0]+10,top[1]-24+w,top[0]+20,top[1]-20+w);ctx.lineTo(top[0],top[1]-14);ctx.fill();
  if(!inF(...TWB))return;const u=(T*.08)%1,lv=u*6,i=Math.floor(lv),f=lv-i,wd=(60-i*8)/2,ang=f*6.283,p=P(TWB[0]+Math.cos(ang)*wd*.9,TWB[1]+Math.sin(ang)*wd*.9,(i+1)*22);if(Math.sin(ang)>-.3)person(p[0],p[1],sh('#E5553F',.3),T*6,true,.7)}
function drawPlaza(){const c0=P(170,165);if(!visP(c0[0],c0[1],140)||!inF(170,165))return;[[130,120,'#4E9FE0',96],[212,140,'#F2B33D',118],[160,205,'#E87FAE',84]].forEach(([x,y,col,z],i)=>{const g=P(x+30,y+30),sx=Math.sin(T*.8+i*2)*8,k=P(x,y,z);const kx=k[0]+sx,ky=k[1]+Math.cos(T*.7+i)*4;
  ctx.strokeStyle=sh('#55607A',.3,.6);ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(g[0],g[1]-10);ctx.quadraticCurveTo(g[0]+16,(g[1]+ky)/2,kx,ky+12);ctx.stroke();person(g[0],g[1],sh(PAL[(i+3)%6],.3),0,false,.8);
  ctx.fillStyle=sh(col,.3);ctx.beginPath();ctx.moveTo(kx,ky-12);ctx.lineTo(kx+11,ky);ctx.lineTo(kx,ky+13);ctx.lineTo(kx-11,ky);ctx.fill();ctx.strokeStyle='rgba(255,255,255,.8)';ctx.lineWidth=1.2;ctx.stroke();
  ctx.strokeStyle=sh(col,.3);ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(kx,ky+13);ctx.quadraticCurveTo(kx+6+sx*.3,ky+20,kx,ky+27);ctx.quadraticCurveTo(kx-6,ky+33,kx+1,ky+39);ctx.stroke()})}
const LANS=[];{const a=[418,522],b=[600,546];for(let i=0;i<=8;i++){const t=i/8;LANS.push(P(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,26-Math.sin(Math.PI*t)*6))}}
function drawOldStreet(){const st=P(470,545);if(!visP(st[0],st[1],150))return;ctx.strokeStyle=sh('#7A5A48',.3,.8);ctx.lineWidth=1;ctx.beginPath();LANS.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.stroke();
  LANS.forEach((p,i)=>{const fl=.8+.2*Math.sin(T*3+i*1.7);if(N>.1)glow(p[0],p[1]+4,14,[255,150,90],.55*N*fl);ctx.fillStyle=N>.1?'#FF7A4C':sh('#E5553F',.3);ctx.beginPath();ctx.ellipse(p[0],p[1]+4,3.6,4.6,0,0,6.283);ctx.fill()});
  if(FK==='dongzhi'||FK==='dragon'){ctx.fillStyle='#D9412E';RR(st[0]+12,st[1]-40,34,14,3);ctx.fill();ctx.fillStyle='#FFF3D6';ctx.font='700 10px "Huninn",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(FK==='dragon'?'粽子':'湯圓',st[0]+29,st[1]-32.5)}}
const SCR=P(660,349);
function drawScreen(){const x=SCR[0],y=SCR[1]-26,w=60,hh=34;if(!visP(x,y,80))return;
  if(actOn('match')){ctx.fillStyle='#3E8F4E';ctx.fillRect(x-w/2,y-hh/2,w,hh);ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=.8;ctx.strokeRect(x-w/2+3,y-hh/2+3,w-6,hh-6);L(x,y-hh/2+3,x,y+hh/2-3);
    for(let k=0;k<8;k++){ctx.fillStyle=k<4?'#F2B33D':'#4E9FE0';C(x+Math.sin(T*.7+k*1.9)*(w/2-6),y+Math.cos(T*.9+k*2.3)*(hh/2-5),1.6);ctx.fill()}}
  else if(actOn('movie')){const g=ctx.createLinearGradient(x-w/2,y-hh/2,x+w/2,y+hh/2);const ph=(Math.sin(T*.3)+1)/2;g.addColorStop(0,rgba(mixc([255,170,110],[120,150,230],ph)));g.addColorStop(1,rgba(mixc([90,60,140],[30,40,90],ph)));ctx.fillStyle=g;ctx.fillRect(x-w/2,y-hh/2,w,hh);
    ctx.fillStyle='rgba(10,10,20,.8)';C(x-8,y+6,4);ctx.fill();ctx.fillRect(x-11,y+9,7,8);C(x+8,y+7,3.6);ctx.fill();ctx.fillRect(x+5,y+10,6,7)}
  else{ctx.fillStyle=sh('#8CB4EA',.45);ctx.fillRect(x-w/2,y-hh/2,w,hh);ctx.fillStyle=sh('#FFFFFF',.5,.85);ctx.font='12px "Huninn",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(['快樂','自由','真實','勇氣','美好','溫暖'][Math.floor(T/6)%6],x,y+1)}
  if(N>.2)glow(x,y,60,[170,200,255],.25*N)}
const RIPS=Array.from({length:70},()=>({x:msr()*1800-400,o:msr()*50-25,ph:msr()*6,w:10+msr()*16}));
function drawRiverFx(){ctx.lineWidth=1.3;ctx.lineCap='round';for(const r of RIPS){const x=r.x+Math.sin(T*.5+r.ph)*8,a=P(x,riverY(x)+r.o),b=P(x+r.w,riverY(x+r.w)+r.o);if(!visP(a[0],a[1],20))continue;ctx.strokeStyle=N>.4?`rgba(255,220,160,${.25+.2*Math.sin(T*1.3+r.ph)})`:`rgba(240,250,255,${.45+.3*Math.sin(T*1.3+r.ph)})`;L(a[0],a[1],b[0],b[1])}
  const bu=(T*9)%1100-50,bpy=riverY(bu)+12,bp=P(bu,bpy);if(inF(bu,bpy)&&vis(bp[0])){ctx.fillStyle=sh('#F1E6D6',.45);ctx.beginPath();ctx.moveTo(bp[0]-14,bp[1]-6);ctx.lineTo(bp[0]+14,bp[1]+2);ctx.lineTo(bp[0]+8,bp[1]+7);ctx.lineTo(bp[0]-16,bp[1]-1);ctx.fill();person(bp[0],bp[1],sh('#4E9FE0',.3),0,false,.7);if(N>.2){glow(bp[0]-10,bp[1]-10,20,WARM,.6*N);ctx.fillStyle='#FFE3A8';C(bp[0]-10,bp[1]-10,2);ctx.fill()}}
  if(FK==='dragon'){const du=1050-((T*20)%1150),dpy=riverY(du)-10,dp=P(du,dpy);if(inF(du,dpy)&&vis(dp[0],100)){const e=P(du+70,riverY(du+70)-10);ctx.strokeStyle=sh('#D9412E',.4);ctx.lineWidth=6;L(dp[0],dp[1],e[0],e[1]);ctx.fillStyle='#F2C14E';C(dp[0]-4,dp[1]-6,3);ctx.fill();
    for(let k=0;k<6;k++){const q=P(du+10+k*10,riverY(du+10+k*10)-10);person(q[0],q[1],sh(PAL[k%6],.3),0,false,.6)}}}}
function drawTram(){const u=(T*40)%2600-400,ok=u>=-14&&u<=1014;TRAIN_X=ok?P(u,40,14)[0]:-9999;if(!ok)return;for(let k=0;k<2;k++){const x=u-k*30;if(x<-20||x>1020)continue;const a=P(x,34,14),b=P(x+26,34,14),c=P(x+26,46,14),d=P(x,46,14),hgt=11;
  ctx.fillStyle=sh('#6FA8DC',.45);ctx.beginPath();ctx.moveTo(d[0],d[1]);ctx.lineTo(c[0],c[1]);ctx.lineTo(c[0],c[1]-hgt);ctx.lineTo(d[0],d[1]-hgt);ctx.fill();ctx.fillStyle=sh('#9CC6EC',.45);ctx.beginPath();ctx.moveTo(a[0],a[1]-hgt);ctx.lineTo(b[0],b[1]-hgt);ctx.lineTo(c[0],c[1]-hgt);ctx.lineTo(d[0],d[1]-hgt);ctx.fill();
  ctx.fillStyle=N>.3?'#FFE3A0':'rgba(255,255,255,.8)';for(let w=0;w<3;w++){const p=P(x+4+w*8,46,14);ctx.fillRect(p[0],p[1]-8,4,3)}}}
/* ───── 粒子（小劇場的一部分：只在演出的那一區產生） ───── */
const FERPL=[205,470],GARPL=[830,520],STALLPL=[470,545],FERP=P(...FERPL),GARP=P(830,520,40),STALLP=P(...STALLPL),WARMP=P(520,540,30);
const FLIES2=Array.from({length:LITE?8:20},()=>({a:msr()*6.28,d:msr()*70,ph:msr()*6}));
function updateParticles(dt){
  tBalloon-=dt;if(tBalloon<=0){tBalloon=(BDAYS.length?.7:2.6)+Math.random()*(BDAYS.length?.8:2);if(inF(...FERPL))balloons.push({x:FERP[0]+Math.random()*40-20,y:FERP[1]-20,c:PAL[Math.floor(Math.random()*6)],ph:Math.random()*6,y0:FERP[1]-240})}
  for(let i=balloons.length-1;i>=0;i--){const b=balloons[i];b.y-=24*dt;b.x+=(Math.sin(T*.9+b.ph)*8+WIND*10)*dt;if(b.y<(b.y0==null?-30:b.y0))balloons.splice(i,1)}
  if(!LITE&&inF(...GARPL)){tPetal-=dt;if(tPetal<=0){tPetal=.22;petals.push({x:GARP[0]+Math.random()*120-60,y:GARP[1]-Math.random()*30,y0:GARP[1]+30,r:Math.random()*6,vr:(Math.random()-.5)*4,ph:Math.random()*6})}}
  for(let i=petals.length-1;i>=0;i--){const p=petals[i];p.x+=(10+WIND*14+Math.sin(T*1.5+p.ph)*8)*dt;p.y+=(12+Math.sin(T*2+p.ph)*6)*dt;p.r+=p.vr*dt;if(p.y>p.y0+30)petals.splice(i,1)}
  tSteam-=dt;if(tSteam<=0){tSteam=.18;if(inF(...STALLPL))steam.push({x:STALLP[0]+Math.random()*8-4,y:STALLP[1]-26,a:.5,r:3,ph:Math.random()*6})}
  for(let i=steam.length-1;i>=0;i--){const s=steam[i];s.y-=16*dt;s.x+=Math.sin(T*2+s.ph)*6*dt+WIND*4*dt;s.r+=5*dt;s.a-=.24*dt;if(s.a<=0)steam.splice(i,1)}
  if(N>.7){tNight-=dt;if(tNight<=0){if(NIGHT_EVENT==='fireworks'){tNight=2.6+Math.random()*3;const x=camX+viewW*(.15+Math.random()*.7),y=camY+viewH*(.08+Math.random()*.25),c=R(PAL[Math.floor(Math.random()*6)]),sc=UK();for(let k=0;k<(LITE?24:46);k++){const a=k/46*Math.PI*2,v=(46+Math.random()*46)*sc;sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,c,life:1.6,s:sc})}}
    else{tNight=FK==='lantern'?.7+Math.random()*1.2:5+Math.random()*5;lanterns.push({x:WARMP[0]+Math.random()*80-40,y:WARMP[1],ph:Math.random()*6,m:1})}}}
  for(let i=sparks.length-1;i>=0;i--){const s=sparks[i];s.x+=s.vx*dt;s.y+=s.vy*dt;s.vy+=34*(s.s||1)*dt;s.vx*=.985;s.life-=dt;if(s.life<=0)sparks.splice(i,1)}
  for(let i=lanterns.length-1;i>=0;i--){const l=lanterns[i];if(!l.m){l.m=1;l.x=WARMP[0]+Math.random()*60-30;l.y=WARMP[1]}l.y-=13*dt;l.x+=(Math.sin(T*.5+l.ph)*4+WIND*6)*dt;if(l.y<WARMP[1]-700)lanterns.splice(i,1)}
  if(burstAt>=0){burstT+=dt;if(burstT>2.2)burstAt=-1}}
function drawParticles(){
  for(const b of balloons){if(!vis(b.x,20))continue;ctx.strokeStyle='rgba(120,120,140,.5)';ctx.lineWidth=.8;L(b.x,b.y+11,b.x+Math.sin(T*2+b.ph)*3,b.y+30);ctx.fillStyle=sh(b.c,.3);ctx.beginPath();ctx.ellipse(b.x,b.y,8,10.5,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='rgba(255,255,255,.45)';C(b.x-3,b.y-4,2.2);ctx.fill()}
  for(const s of steam){ctx.fillStyle=`rgba(255,255,255,${s.a*(.6+N*.3)})`;C(s.x,s.y,s.r);ctx.fill()}
  if(N>.1&&inF(...GARPL)&&vis(GARP[0],120)){for(const f of FLIES2){const a=N*(.3+.7*Math.max(0,Math.sin(T*1.7+f.ph))),p=P(830+Math.cos(f.a+T*.05)*f.d,520+Math.sin(f.a+T*.05)*f.d,8+Math.sin(T+f.ph)*6);glow(p[0],p[1],7,[220,255,150],a*.6);ctx.fillStyle=`rgba(240,255,190,${a})`;C(p[0],p[1],1.2);ctx.fill()}}
  ctx.save();ctx.globalCompositeOperation='lighter';for(const s of sparks){ctx.fillStyle=rgba(s.c,Math.min(1,s.life));C(s.x,s.y,1.8*(s.s||1));ctx.fill()}ctx.restore();
  for(const l of lanterns){if(!vis(l.x,40))continue;glow(l.x,l.y,34,[255,170,90],.55);ctx.fillStyle='#FFD38A';ctx.beginPath();ctx.moveTo(l.x-6,l.y-9);ctx.lineTo(l.x+6,l.y-9);ctx.lineTo(l.x+4.5,l.y+8);ctx.lineTo(l.x-4.5,l.y+8);ctx.fill()}}
function drawPetals(){ctx.fillStyle=sh(BLOSSOM.petal,.35,.9);for(const p of petals){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.r);ctx.beginPath();ctx.ellipse(0,0,3.2,1.8,0,0,Math.PI*2);ctx.fill();ctx.restore()}}
function drawRain(){if(WEATHER!=='rain')return;const u=UK();ctx.strokeStyle=N>.5?'rgba(200,210,240,.35)':'rgba(255,255,255,.5)';ctx.lineWidth=u;const n=LITE?60:RAIN.length;for(let i=0;i<n;i++){const d=RAIN[i],x=camX+d.fx*viewW,y=camY+((d.fy*viewH+T*d.sp*u)%viewH);L(x,y,x-3*u,y+12*u)}}
/* ───── 市府活動在地圖上（點了那一區才看得到） ───── */
const AP={band:[470,0,-70],call:[500,432],picnic:[800,0,96],meal:[548,548],tea:[532,248],kids:[256,580],friends:[170,165],match:[660,0,56],movie:[660,0,56]};
const apl=k=>{const a=AP[k];return a.length===3?[a[0],riverY(a[0])+a[2]]:a};
const apt=k=>P(...apl(k));
Object.keys(ACT_LOC).forEach(k=>{const L0=ACT_LOC[k];if(k==='walk'){L0.x=()=>fuPos().x;return}if(k==='run'){L0.x=()=>P(...along(PATHS[1],T*60))[0];return}if(k==='parade'){L0.x=()=>P(...along(PATHS[0],T*30))[0];return}const p=apt(k);L0.x=regSpot(p[0],p[1]);L0.hw=46;L0.y0=p[1]-60;L0.y1=p[1]+20});
const actPl=k=>k==='walk'?(f=>[f.px,f.py])(fuPos()):k==='run'?along(PATHS[1],T*60):k==='parade'?along(PATHS[0],T*30):apl(k);
function actHit(wx,wy){for(const k of Object.keys(ACTS)){if(!actOn(k)||k==='run'||k==='parade')continue;const pl=actPl(k);if(!inF(...pl))continue;let x,y;if(k==='walk'){const f=fuPos();x=f.x-f.dir*40;y=f.y}else{const p=apt(k);x=p[0];y=p[1]}if(Math.abs(wx-x)<Math.max(46,30/cam.z)&&wy>y-60&&wy<y+22)return k}return null}
function seeAct(k){const a=ACTS[k];PREVIEW=k;clockOverride=k==='walk'?7:(a.from+a.to)/2;clockEl.value=clockOverride;chipKey=null;closePanel(true);
  setTimeout(()=>{const pl=actPl(k),p=P(...pl);setFocus(pl[0],pl[1],230,a.name);flyTo(p[0],p[1]-20,Math.max(cam.z,FIT*2),900);compHL={x:regSpot(p[0],p[1]),until:performance.now()+7000}},k==='walk'?120:0)}
function tableAt(x,y,lan){if(lan||N>.3){const p0=[x-62,y-30],p1=[x+62,y-30];ctx.strokeStyle=sh('#3A3F58',.2,.6);ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(...p0);ctx.quadraticCurveTo(x,y-16,...p1);ctx.stroke();
    for(let k=1;k<6;k++){const t=k/6,lx=(1-t)**2*p0[0]+2*(1-t)*t*x+t*t*p1[0],ly=(1-t)**2*p0[1]+2*(1-t)*t*(y-16)+t*t*p1[1];if(N>.1)glow(lx,ly+5,18,WARM,.55*N);ctx.fillStyle=N>.1?'#FFD38A':sh('#F2C14E',.3);C(lx,ly+5,3);ctx.fill()}}
  for(let k=0;k<6;k++)seated(x-50+k*20,y-2,sh(PAL[(k+1)%6],.3),.85,Math.sin(T*.8+k)*1.2);ctx.fillStyle=sh('#8A6A52',.5);ctx.fillRect(x-60,y-2,120,4);ctx.fillRect(x-56,y+2,3,8);ctx.fillRect(x+53,y+2,3,8);
  for(let k=0;k<6;k++){ctx.fillStyle=sh('#FFF8E8',.4);ctx.beginPath();ctx.ellipse(x-50+k*20,y-3,5,1.8,0,0,Math.PI*2);ctx.fill();if(k%2===0){ctx.fillStyle='rgba(255,255,255,.4)';C(x-50+k*20,y-9-((T*12+k*7)%10),1.6+((T*12+k*7)%10)*.15);ctx.fill()}}
  for(let k=0;k<6;k++)seated(x-40+k*16,y+16,sh(PAL[(k+4)%6],.3),.85,Math.sin(T*.7+k)*1.2)}
function drawActsFront(){if(!FOC&&!AUTO)return;const on=k=>actOn(k)&&inF(...actPl(k));
  if(on('band')){const[x,y]=apt('band');if(N>.1)glow(x,y-20,60,WARM,.45*N);[[-30,3],[-17,1],[-4,0],[9,0],[22,1],[34,2]].forEach(([dx,it],k)=>bandsman(x+dx,y-4+(k%2)*5,sh(PAL[k%6],.3),0,false,.8,it));person(x-2,y+14,sh('#1E1A2E',.2),0,false,.9,-.6);bandNotes(x,y-34,80,6)}
  if(actOn('parade'))for(let k=0;k<12;k++){const pl=along(PATHS[0],T*30-k*16);if(!inF(...pl))continue;const p=P(...pl);bandsman(p[0],p[1],sh(PAL[k%6],.3),T*6+k*.3,true,1,[0,0,1,0,2,1,0,3,2,0,1,3][k])}
  if(on('walk')){const f=fuPos();for(let k=0;k<5;k++){const px=f.px-f.dir*(18+k*13),p=P(px,riverY(px)+64+(k%2)*6);if(vis(p[0]))person(p[0],p[1],sh(PAL[(k+2)%6],.3),T*3+k,true,.9+(k%2)*.12,f.dir*.8)}}
  if(on('meal')){const p=apt('meal');tableAt(p[0],p[1],false)}
  if(on('friends')){const p=apt('friends');tableAt(p[0],p[1]+10,true)}
  if(on('kids')){const p=apt('kids');for(let k=0;k<5;k++)person(p[0]-30+k*16+Math.sin(T*1.6+k)*6,p[1]+(k%2)*6,sh(PAL[k%6],.3),T*6+k,true,.66)}
  if(actOn('run'))for(let k=0;k<7;k++){const pl=along(PATHS[1],T*60+k*34);if(!inF(...pl))continue;const p=P(...pl);person(p[0],p[1],sh(PAL[k%6],.3),T*15+k,true,1,1.3);if(N>.2)glow(p[0]+2,p[1]-14,14,[255,250,220],.55*N)}
  if(on('tea')){const[x,y]=apt('tea');if(N>.1)glow(x,y-10,44,WARM,.5*N);ctx.fillStyle=sh('#8A6A52',.4);ctx.fillRect(x-12,y-10,24,3);ctx.fillRect(x-1.5,y-7,3,7);seated(x-18,y+2,sh('#E87FAE',.3),.8,1);seated(x+18,y+2,sh('#4E9FE0',.3),.8,-1);
    for(const dx of[-5,5]){ctx.fillStyle='#FFF8E8';ctx.fillRect(x+dx-2,y-14,4,4);const ph=(T*.5+dx*.1)%1;ctx.fillStyle=`rgba(255,255,255,${.5*(1-ph)})`;C(x+dx,y-18-ph*10,1.6);ctx.fill()}}
  if(on('call')){const a=P(500,430,40);[P(330,470,30),P(640,500,30),P(390,250,40),P(700,230,40)].forEach((b,i)=>{const cxp=(a[0]+b[0])/2,cyp=Math.min(a[1],b[1])-50;ctx.strokeStyle='rgba(255,226,170,.6)';ctx.lineWidth=1.1;ctx.setLineDash([4,5]);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.quadraticCurveTo(cxp,cyp,b[0],b[1]);ctx.stroke();ctx.setLineDash([]);glow(b[0],b[1],16,WARM,.6);
    const u=(T*.3+i*.25)%1,hx=(1-u)**2*a[0]+2*(1-u)*u*cxp+u*u*b[0],hy=(1-u)**2*a[1]+2*(1-u)*u*cyp+u*u*b[1];ctx.fillStyle='#FF6A6A';ctx.font='13px serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('♥',hx,hy)})}
  if(on('picnic')){const base=AP.picnic[0];[[-50,'#E5553F'],[0,'#4E9FE0'],[50,'#F2B33D']].forEach(([dx,c],k)=>{const px=base+dx,p=P(px,riverY(px)+96);ctx.fillStyle=sh(c,.4,.85);ctx.beginPath();ctx.moveTo(p[0]-18,p[1]+4);ctx.lineTo(p[0]+10,p[1]+14);ctx.lineTo(p[0]+22,p[1]+6);ctx.lineTo(p[0]-6,p[1]-4);ctx.fill();seated(p[0]-4,p[1]+4,sh(PAL[(k*2)%6],.3),.8,1);seated(p[0]+10,p[1]+8,sh(PAL[(k*2+3)%6],.3),.8,-1)})}
  if(on('match')||on('movie')){for(let k=0;k<14;k++){const px=606+k*8,p=P(px,riverY(px)+58+(k%2)*6);const cheer=actOn('match')&&Math.sin(T*1.3)>.92?Math.abs(Math.sin(T*9+k))*4:0;seated(p[0],p[1]-cheer,sh(PAL[k%6],.3),.8,0)}}}
function drawActsWater(){}
/* ───── 陪伴地圖：站牌、活動牌、人生小旗、對話泡泡（大小不隨縮放改變） ───── */
const MARK_AT=[[262,470],[600,628],[262,214],[720,412],[566,262]];
MARKS.forEach((m,i)=>{const p=P(...(MARK_AT[m.pi]||MARK_AT[i]));m.x=p[0];m.y=p[1]});
const SIGN_AT={band:[440,0,-84],parade:[350,0,84],walk:[380,0,78],call:[540,452],picnic:[760,0,80],meal:[430,540],tea:[548,268],kids:[210,600],friends:[234,236],match:[620,0,78],movie:[620,0,78],run:[300,0,-80]};const SIGN_Y={};
Object.keys(SIGN_X).forEach(k=>{const a=SIGN_AT[k]||[500,450],py=a.length===3?riverY(a[0])+a[2]:a[1],p=P(a[0],py);SIGN_X[k]=p[0];SIGN_Y[k]=p[1]});
const FLAG_AT=[[760,612],[110,420],[912,612],[722,256],[912,252],[612,640],[60,262]];const FLAG_Y=[];
FLAG_X.forEach((_,i)=>{const p=P(...FLAG_AT[i]);FLAG_X[i]=p[0];FLAG_Y[i]=p[1]});
const BUB_AT=[[836,618],[110,606],[946,560],[700,120],[904,92],[380,628],[84,120],[420,120]];const BUB_Y=[];
BUB_X.forEach((_,i)=>{const p=P(...BUB_AT[i]);BUB_X[i]=p[0];BUB_Y[i]=p[1]});
function placeLegend(){}
function markHit(wx,wy){if(!MAPON)return -1;const u=UK();for(let i=0;i<MARKS.length;i++){const m=MARKS[i];if(Math.hypot(wx-m.x,wy-(m.y-20*u))<HRp(18))return i}return -1}
function signHit(wx,wy){if(!MAPON)return null;const u=UK();for(const k of signList()){if(Math.hypot(wx-SIGN_X[k],wy-(SIGN_Y[k]-26*u))<HRp(18))return k}return null}
function flagHit(wx,wy){if(!MAPON)return -1;const u=UK();for(let i=0;i<FLAG_X.length;i++){if(Math.hypot(wx-(FLAG_X[i]+6*u),wy-(FLAG_Y[i]-26*u))<HRp(18))return i}return -1}
function bubHit(wx,wy){if(!MAPON)return -1;const u=UK();for(let i=0;i<BUB_X.length;i++){if(Math.hypot(wx-BUB_X[i],wy-(BUB_Y[i]-36*u))<HRp(18))return i}return -1}
function tip(x,y,txt){ctx.font='700 11px "Huninn",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';const w=ctx.measureText(txt).width+18;ctx.fillStyle='rgba(12,18,40,.86)';RR(x-w/2,y-9,w,18,9);ctx.fill();ctx.fillStyle='#FFF';ctx.fillText(txt,x,y+.5)}
function atUK(x,y,fn){const u=UK();ctx.save();ctx.translate(x,y);ctx.scale(u,u);fn();ctx.restore()}
function drawMarks(){MARKS.forEach((m,i)=>{if(!visP(m.x,m.y))return;const p=POLICY[m.pi],hv=i===markHov,pulse=(T*.35+i*.2)%1;atUK(m.x,m.y,()=>{const y=-20;
  ctx.strokeStyle=sh('#9097A6',.4,.8);ctx.lineWidth=1.2;L(0,0,0,y+6);if(pulse<.5){ctx.strokeStyle=rgba(R(p.c),.5*(1-pulse*2));C(0,y,6+pulse*20);ctx.stroke()}
  ctx.fillStyle=p.c;C(0,y,hv?9:7);ctx.fill();ctx.strokeStyle='#FFF';ctx.lineWidth=1.2;ctx.stroke();ctx.fillStyle='#1E1A2E';ctx.font=`900 ${hv?10:8}px "Noto Serif TC",serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(p.g,0,y+.5);
  if(hv)tip(0,y-22,p.name)})})}
function drawSigns(){for(const k of signList()){const a=ACTS[k],x=SIGN_X[k],G0=SIGN_Y[k];if(!visP(x,G0))continue;const st=signState(k),hv=signHov===k,s=hv?1.25:1;atUK(x,G0,()=>{const y=-26;
  ctx.globalAlpha=(st==='done'&&!hv?.45:1)*MAPA;ctx.strokeStyle=sh('#8A6A52',.4);ctx.lineWidth=1.6;L(0,0,0,y+6);ctx.fillStyle=a.c;RR(-8*s,y-7*s,16*s,13*s,3);ctx.fill();ctx.strokeStyle='#FFF';ctx.lineWidth=1.1;ctx.stroke();
  ctx.fillStyle='#1E1A2E';ctx.font=`900 ${Math.round(9*s)}px "Noto Serif TC",serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(a.g,0,y+.5);ctx.globalAlpha=MAPA;
  if(st==='on'){ctx.fillStyle='#4FD18B';C(9*s,y-7*s,2.4);ctx.fill()}
  if(hv)tip(0,y-24,`${a.name}・${fmtT(a.from)}–${fmtT(a.to)}・${st==='on'?'進行中':st==='soon'?'還沒開始':'今天已結束'}`)})}}
function drawFlags(){FLAG_X.forEach((x,i)=>{const G0=FLAG_Y[i];if(!visP(x,G0))return;const l=LIFE[i],hv=i===flagHov,s=hv?1.3:1,w=Math.sin(T*2.4+i)*1.6;atUK(x,G0,()=>{const y=-32;
  ctx.strokeStyle=sh('#6F7689',.4);ctx.lineWidth=1.3;L(0,0,0,y-2);ctx.fillStyle=l.c;ctx.beginPath();ctx.moveTo(0,y);ctx.quadraticCurveTo(8*s,y+3*s+w,16*s,y+6*s+w);ctx.lineTo(0,y+13*s);ctx.closePath();ctx.fill();ctx.strokeStyle='rgba(255,255,255,.8)';ctx.lineWidth=.8;ctx.stroke();
  ctx.fillStyle='#1E1A2E';ctx.font=`900 ${Math.round(8*s)}px "Noto Serif TC",serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(l.g,5*s,y+6*s);if(hv)tip(6,y-14,`人生的第 ${i+1} 站・${l.name}`)})})}
function drawBubs(){BUB_X.forEach((x,i)=>{const G0=BUB_Y[i];if(!visP(x,G0))return;const f=FINDER[i],col=LIFE[f.st].c,hv=i===bubHov,s=hv?1.3:1,bob=Math.sin(T*1.5+i)*1.2;atUK(x,G0,()=>{const y=-36+bob;
  ctx.strokeStyle=sh('#9097A6',.4);ctx.lineWidth=1.1;L(0,0,0,y+7*s);ctx.fillStyle='#FFFFFF';RR(-9*s,y-6*s,18*s,12*s,5*s);ctx.fill();ctx.strokeStyle=col;ctx.lineWidth=1.2;ctx.stroke();
  ctx.fillStyle=col;for(let q=-1;q<=1;q++){C(q*3.6,y,1.2);ctx.fill()}if(hv)tip(0,y-20,`我現在遇到：${f.q}`)})})}
/* ───── 日記星星：倒映在河面上 ───── */
function refreshStars(){const k=diary.length+':'+diary.map(e=>e.id).join(',').length+':'+(diary.length?diary[diary.length-1].id:'');if(k===starKey)return;starKey=k;
  myStars=diary.map((e,i)=>{const a=hash32(e.id),b=hash32(e.id+'✦'),px=20+(a%10000)/10000*960,py=riverY(px)+((b%10000)/10000-.5)*56,p=P(px,py);return{e,i,x:p[0],y:p[1],c:R(VALUES[e.v].color)}})}
/* ───── 節日 ───── */
function drawFestBack(){if(FK==='xmas'){const p=P(560,452),x=p[0],y=p[1];if(!visP(x,y))return;ctx.fillStyle=sh('#2F7A4A',.45);for(let k=0;k<3;k++){const w=30-k*7,top=y-18-k*15;ctx.beginPath();ctx.moveTo(x,top-16);ctx.lineTo(x+w/2,top+6);ctx.lineTo(x-w/2,top+6);ctx.fill()}
  ctx.fillStyle=sh('#6E4B3A',.4);ctx.fillRect(x-2,y-12,4,12);for(let k=0;k<10;k++){const a=k*2.4,lx=x+Math.sin(a)*(12-k),ly=y-16-k*4;const on=Math.sin(T*3+k)>0;ctx.fillStyle=on?PAL[k%6]:'rgba(255,255,255,.3)';C(lx,ly,1.6);ctx.fill()}ctx.fillStyle='#FFE27A';sparkle(x,y-66,2.6);glow(x,y-66,16,[255,226,122],.6)}}
function drawFestFront(){
  if(FK==='peace'){for(let k=0;k<9;k++){const p=P(452+k*12,470),x=p[0],y=p[1];if(!vis(x))continue;const fl=Math.sin(T*8+k)*.8;ctx.fillStyle='#F4EFE6';ctx.fillRect(x-2,y-8,4,8);glow(x,y-11,13,[255,210,140],.55+.15*N);ctx.fillStyle='#FFD37A';ctx.beginPath();ctx.ellipse(x+fl*.4,y-11,1.6,3,0,0,Math.PI*2);ctx.fill()}}
  if(FK==='midautumn'&&inF(720,riverY(720)+84)){const p=P(720,riverY(720)+84),x=p[0],y=p[1];ctx.fillStyle=sh('#3A3F58',.2);ctx.fillRect(x-12,y-8,24,5);ctx.fillRect(x-9,y-3,2,7);ctx.fillRect(x+7,y-3,2,7);if(N>.2)glow(x,y-8,24,[255,140,60],.5*N);person(x-20,y+6,sh('#4E9FE0',.3),0,false,.9);person(x+20,y+6,sh('#E87FAE',.3),0,false,.85)}}
/* ───── 名牌與地點（大小不隨縮放改變） ───── */
function pill(x,y,u,txt,sub,col,num,strong){ctx.font=`${Math.round(15*u)}px "Huninn","PingFang TC",sans-serif`;const nw=ctx.measureText(txt).width;let sw=0;if(sub){ctx.font=`${Math.round(10*u)}px "Huninn","PingFang TC",sans-serif`;sw=ctx.measureText(sub).width+7*u}
  const h=25*u,w=nw+sw+h+12*u,x0=x-w/2;ctx.fillStyle=N>.45?'rgba(14,20,44,.84)':'rgba(255,255,255,.95)';RR(x0,y-h/2,w,h,h/2);ctx.fill();ctx.strokeStyle=col;ctx.lineWidth=(strong?2.6:1.8)*u;ctx.stroke();
  ctx.fillStyle=col;C(x0+h/2,y,8.5*u);ctx.fill();ctx.fillStyle='#fff';ctx.font=`${Math.round(11*u)}px "Huninn","PingFang TC",sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(num,x0+h/2,y+.5*u);
  ctx.textAlign='left';ctx.font=`${Math.round(15*u)}px "Huninn","PingFang TC",sans-serif`;ctx.fillStyle=N>.45?'#FFFFFF':shd(col,.7);ctx.fillText(txt,x0+h,y+1*u);
  if(sub){ctx.font=`${Math.round(10*u)}px "Huninn","PingFang TC",sans-serif`;ctx.fillStyle=N>.45?'#C9CEE6':'#6D7896';ctx.fillText(sub,x0+h+nw+7*u,y+1.5*u)}ctx.textAlign='center'}
function drawLabels(){const u=UK();ctx.textBaseline='middle';TAKEN=[];
  LM.forEach((l,i)=>{const v=VALUES[i],feat=i===FEATURED,hov=i===hover||i===openVi;if(!visP(l.tx,l.ly,120))return;const y=l.ly+Math.sin(T*1.2+i)*2*u;
    TAKEN.push([l.tx-60*u,y-14*u,l.tx+60*u,y+14*u]);pill(l.tx,y,u*(hov?1.08:1),(feat?'★ ':'')+v.name,cam.z>FIT*1.3?SHORT[v.k]:'',v.color,String(i+1),feat||hov);
    if(burstAt===i){const a=1-burstT/2.2;for(let k=0;k<8;k++){const an=k/8*Math.PI*2,r=(20+burstT*38)*u;ctx.fillStyle=rgba(R(v.color),a);ctx.font=`${16*u}px serif`;ctx.fillText('♥',l.tx+Math.cos(an)*r,y+Math.sin(an)*r*.6-burstT*20*u)}}})}
let TAKEN=[];const hitRect=(a)=>TAKEN.some(b=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1]);
function drawPois(){if(cam.z<Math.max(FIT*1.25,.55))return;const u=UK(),showName0=cam.z>Math.max(FIT*1.55,.8);const order=POIS.map((o,i)=>i).sort((a,b)=>(b===hoverPoi)-(a===hoverPoi));order.forEach(i=>{const o=POIS[i];const[x,y0]=o.tp;if(!visP(x,y0,120))return;const hv=i===hoverPoi,y=y0-16*u;let showName=showName0;
  ctx.strokeStyle=N>.45?'rgba(255,255,255,.5)':'rgba(40,50,80,.35)';ctx.lineWidth=1.2*u;L(x,y+10*u,x,y0);
  const nm=hv||cam.z>FIT*2.6?o.name:o.name.split('・')[0];ctx.font=`${Math.round(12*u)}px "Huninn","PingFang TC",sans-serif`;const nw0=ctx.measureText(nm).width+30*u,rc=[x-11*u,y-11*u,x-11*u+nw0,y+11*u];if(showName&&!hv&&hitRect(rc))showName=false;TAKEN.push(showName||hv?rc:[x-10*u,y-10*u,x+10*u,y+10*u]);
  if(showName||hv){const w=nw0,h=22*u;ctx.fillStyle=N>.45?'rgba(14,20,44,.86)':'rgba(255,255,255,.96)';RR(x-11*u,y-h/2,w,h,h/2);ctx.fill();ctx.strokeStyle=o.c;ctx.lineWidth=1.4*u;ctx.stroke();
    ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillStyle=N>.45?'#FFF':'#33405E';ctx.fillText(nm,x+12*u,y+1*u);ctx.textAlign='center'}
  ctx.fillStyle=o.c;C(x,y,10*u*(hv?1.15:1));ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1.6*u;ctx.stroke();ctx.fillStyle='#fff';ctx.textBaseline='middle';ctx.font=`${Math.round(11*u)}px "Huninn","PingFang TC",sans-serif`;ctx.fillText(o.g,x,y+1*u)})}
function drawResMark(){const now=performance.now(),u=UK();const list=[];if(resHov>=0)list.push(resHov);if(HL&&now<HL.until&&HL.i!==resHov)list.push(HL.i);
  for(const i of list){const p=resPos(i),r=RESIDENTS[i],pulse=Math.sin(now/180);
    if(HL&&HL.i===i&&now<HL.until){ctx.strokeStyle=rgba(R(r.color),.9);ctx.lineWidth=2.5*u;C(p.x,p.y-10,(18+pulse*3)*u);ctx.stroke();ctx.strokeStyle=rgba(R(r.color),.35);ctx.lineWidth=6*u;C(p.x,p.y-10,(25+pulse*4)*u);ctx.stroke()}
    ctx.font=`${Math.round(13*u)}px "Huninn","PingFang TC",sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';const w=ctx.measureText(r.name).width+18*u,y=p.y-30-18*u;
    ctx.fillStyle='rgba(12,18,40,.8)';RR(p.x-w/2,y-11*u,w,22*u,11*u);ctx.fill();ctx.fillStyle='#FFF';ctx.fillText(r.name,p.x,y+1*u)}}
function drawCompMark(){if(!compHL||performance.now()>compHL.until)return;const p=Math.sin(performance.now()/180),y=SPOT_Y.has(Math.round(compHL.x))?SPOT_Y.get(Math.round(compHL.x)):fuPos().y,u=UK();ctx.strokeStyle='rgba(255,226,150,.95)';ctx.lineWidth=2.5*u;C(compHL.x,y-14,(22+p*4)*u);ctx.stroke();ctx.strokeStyle='rgba(255,226,150,.35)';ctx.lineWidth=6*u;C(compHL.x,y-14,(30+p*5)*u);ctx.stroke()}
function drawFocusRing(){if(!FOC)return;const p=P(FOC.px,FOC.py);ctx.save();ctx.strokeStyle=N>.45?'rgba(255,230,170,.4)':'rgba(255,255,255,.7)';ctx.lineWidth=2/cam.z;ctx.setLineDash([6/cam.z,6/cam.z]);ctx.beginPath();ctx.ellipse(p[0],p[1],FOC.r*1.2247*IK,FOC.r*.7071*IK,0,0,6.283);ctx.stroke();ctx.restore()}
/* ───── 陪伴你的城市（提示） ───── */
function showCompToast(){const n=VISIT_N;const it=COMP[n-1];const t=$('toast');
  t.innerHTML=it?`<span>因為你今天來了，城市多了<b>${it.name}</b>。</span><button type="button" id="toast-go">去看看</button><button type="button" class="tx" id="toast-x" aria-label="關閉">×</button>`:`<span>你已經陪這座城市走了 <b>${n}</b> 天。謝謝你。</span><button type="button" class="tx" id="toast-x" aria-label="關閉">×</button>`;
  t.hidden=false;const hide=()=>{t.hidden=true};const timer=setTimeout(hide,12000);$('toast-x').addEventListener('click',()=>{clearTimeout(timer);hide()});
  if(it)$('toast-go').addEventListener('click',()=>{clearTimeout(timer);hide();goComp(it)})}
function goComp(it){closePanel(true);setFocus(it.px,it.py,160,it.name);flyTo(it.x,it.y-20,Math.max(cam.z,FIT*2.8),900);compHL={x:it.x,until:performance.now()+7000}}
/* ───── 晚安城市：顯示在地圖上 ───── */
function nightNote(){const show=LATE>.5;if(show===nightShown)return;nightShown=show;let el=$('sq-night');
  if(!el){el=document.createElement('div');el.id='sq-night';el.className='sq-night map-night';stage.appendChild(el)}
  if(show){el.innerHTML=`<p class="nn-t">晚安。今天辛苦了。</p><p class="nn-s">${NIGHT_LINES[((DAY%NIGHT_LINES.length)+NIGHT_LINES.length)%NIGHT_LINES.length]}</p><button type="button" class="nn-x" aria-label="關閉晚安訊息">×</button>`;el.hidden=false;el.onclick=()=>{el.hidden=true};clearTimeout(nightNote.t);nightNote.t=setTimeout(()=>{el.hidden=true},12000)}else el.hidden=true}
/* ═════════ 面板：頁面各區塊收起來，點地圖上的地方才打開 ═════════ */
const PANELS={letter:['今日城市來信',$('lead')],season:['今日時節',$('season')],quote:['今日名言',$('sq')],six:['今天，六個街區的小事',$('cards').closest('section')],residents:['城裡的人',document.querySelector('.residents')],
  gov:['市政府・陪伴',$('gov')],mail:['心事信箱',document.querySelector('.mailbox')],notice:['市政公告',$('notices').closest('section')],diary:['心情日記',document.querySelector('.diary')]};
let PANEL=null;
const mwrap=mainEl.querySelector('.wrap');
mwrap.appendChild($('sq'));$('sq').classList.add('sq-panel');
Object.entries(PANELS).forEach(([id,[,el]])=>{el.dataset.pid=id;el.hidden=true;if(el.parentElement!==mwrap)mwrap.appendChild(el)});
{const lw=mainEl.querySelector('.lower');if(lw&&!lw.children.length)lw.remove()}
$('nav').hidden=true;
const ph=document.createElement('div');ph.className='panel-h';ph.innerHTML='<span class="panel-grip" aria-hidden="true"></span><p class="panel-t" id="panel-t"></p><button type="button" class="panel-x" id="panel-x" aria-label="關閉面板，回到地圖">回到地圖 ✕</button>';mainEl.prepend(ph);
mainEl.id='panel';mainEl.setAttribute('role','dialog');mainEl.setAttribute('aria-labelledby','panel-t');
const menu=document.createElement('section');menu.className='city-menu';menu.dataset.pid='menu';menu.hidden=true;mwrap.prepend(menu);PANELS.menu=['城市指南',menu];
function renderMenu(){menu.innerHTML=`<div class="cm-meta">${$('meta').innerHTML}</div>
  <h3>六個街區</h3><div class="cm-row">${VALUES.map((v,i)=>`<button type="button" data-go="${i}"><i style="background:${v.color}"></i>${v.name}<small>${SHORT[v.k]}</small></button>`).join('')}</div>
  <h3>城市裡的地方</h3><div class="cm-list">${POIS.map((o,i)=>`<button type="button" data-poi="${i}"><b style="background:${o.c}">${o.g}</b>${o.name}</button>`).join('')}</div>
  <h3>地圖</h3><div class="cm-row"><button type="button" data-act="all">全覽整座城市</button><button type="button" data-act="calm">在河邊坐一下</button><button type="button" class="comp-open">🌱 城市為你多了的東西</button><a class="ver-link" href="index.html">切換到天際線城市 →</a><a class="ver-link" href="guide.html">切換到手繪夜光地圖 →</a><a class="ver-link" href="birthday.html">🎂 生日陪伴：做一張賀卡</a><a class="ver-link" href="moment.html">✈️ 此刻・寄給你</a><a class="ver-link" href="drone.html">✨ 夜空・無人機表演</a> <a class="ver-link" href="band.html">🎺 城市管樂團</a><a class="ver-link" href="remember.html">🕯 寄不出的信</a></div>
  <p class="cm-tip">拖曳可以移動地圖，滾輪或兩指可以縮放。點街區、建築與地圖上的圓形地標，會打開故事和小劇場。</p>
  <p class="cv-credit">烏托邦城市設計：Allan Lo（<a href="https://www.123hi.org" target="_blank" rel="noopener">www.123hi.org</a>）<span>© 2026 Allan Lo 版權所有</span></p>`}
menu.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.go){goTo(+b.dataset.go)}else if(b.dataset.poi){poiGo(+b.dataset.poi)}else if(b.dataset.act==='all'){closePanel();overview()}else if(b.dataset.act==='calm'){closePanel();enterCalm()}});
function openPanel(id){const p=PANELS[id];if(!p)return;if(id==='menu')renderMenu();Object.values(PANELS).forEach(([,el])=>{el.hidden=el!==p[1]});$('panel-t').textContent=p[0];PANEL=id;
  document.body.classList.add('panel-open');mainEl.scrollTop=0;setTimeout(()=>{try{$('panel-x').focus({preventScroll:true})}catch(_){}},60)}
function closePanel(onlyPhone){if(!PANEL)return;if(onlyPhone===true&&innerWidth>860)return;PANEL=null;document.body.classList.remove('panel-open');try{cv.focus({preventScroll:true})}catch(_){}}
$('panel-x').addEventListener('click',()=>closePanel());
addEventListener('keydown',e=>{if(e.key==='Escape'&&PANEL&&$('rcard').hidden&&$('scard').hidden&&$('pcard').hidden&&$('fcard').hidden&&$('acard').hidden)closePanel()});
const _siv=Element.prototype.scrollIntoView;
Element.prototype.scrollIntoView=function(o){try{if(this===stage||stage.contains(this))return;const sec=this.closest&&this.closest('[data-pid]');if(sec&&mainEl.contains(sec)){const id=sec.dataset.pid;if(PANEL!==id)openPanel(id);const el=this;requestAnimationFrame(()=>{if(el===sec)mainEl.scrollTop=0;else _siv.call(el,{block:'start'})});return}}catch(_){}return _siv.call(this,o)};
/* 地圖上的按鈕：城市指南、縮放、全覽、小劇場 */
{const mb=document.createElement('button');mb.type='button';mb.className='menu-btn';mb.id='menu-btn';mb.innerHTML='<span aria-hidden="true">☰</span> 城市指南';mb.addEventListener('click',()=>PANEL==='menu'?closePanel():openPanel('menu'));document.querySelector('.mast .wrap>div').appendChild(mb);
  const zb=document.createElement('div');zb.className='zoom-ctl';zb.innerHTML='<button type="button" id="z-in" aria-label="放大">＋</button><button type="button" id="z-out" aria-label="縮小">－</button><button type="button" id="z-all" class="z-all">全覽</button>';stage.appendChild(zb);
  $('z-in').addEventListener('click',()=>{zoomAt(cssW/2,cssH/2,1.45);gestureEnd=performance.now()});$('z-out').addEventListener('click',()=>{zoomAt(cssW/2,cssH/2,1/1.45);gestureEnd=performance.now()});$('z-all').addEventListener('click',overview);
  const fc=document.createElement('div');fc.className='foc-chip';fc.id='foc';fc.hidden=true;fc.innerHTML='<i aria-hidden="true"></i><span id="foc-t"></span><button type="button" id="foc-x" aria-label="收起小劇場">收起</button>';stage.appendChild(fc);
  $('foc-x').addEventListener('click',()=>{FOC=null;updFocus()});
  $('hint').textContent='點街區、建築或圓形地標，打開故事與小劇場。拖曳移動、滾輪或兩指縮放。';}
/* 陪伴地圖的圖例：手機上縮成小按鈕，點一下展開，5 秒後自動收起 */
{const lg=$('map-legend');lg.setAttribute('role','button');lg.tabIndex=0;let tm=0;const small=()=>innerWidth<=860;
  const fold=f=>{lg.classList.toggle('folded',f);lg.setAttribute('aria-expanded',!f);clearTimeout(tm);if(!f&&small())tm=setTimeout(()=>fold(true),5000)};
  lg.addEventListener('click',()=>fold(!lg.classList.contains('folded')));lg.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();lg.click()}});
  $('mapbtn').addEventListener('click',()=>{if(MAPON)fold(false)});if(small())fold(true);addEventListener('resize',()=>{if(!small())fold(false)})}
/* ───── 每一格畫面 ───── */
function drawWorld(dt){
  drawRiverFx();drawTram();drawScreen();drawPlaza();drawLighthouse();drawTower();drawOldStreet();drawFestBack();drawResBack();
  drawFerris();drawWalkers(dt);drawCompanions(dt);drawResFront(dt);drawActsFront();drawFestFront();drawParticles();drawPetals();drawMyStars();drawRain();
  if(LATE>0){ctx.fillStyle=`rgba(4,6,18,${(.2*LATE).toFixed(3)})`;ctx.fillRect(camX-4,camY-4,viewW+8,viewH+8)}
  if(!CALM){drawFocusRing();if(MAPA>.01){ctx.globalAlpha=MAPA;drawBubs();drawFlags();drawMarks();drawSigns();ctx.globalAlpha=1}drawLabels();drawPois();drawResMark();drawCompMark()}}
frame.prev=0;
function frame(ts){
  const cap=LITE?48:COARSE?30:0;if(cap&&ts-frame.prev<cap){requestAnimationFrame(frame);return}frame.prev=ts;
  const rdt=clamp(((ts-last)/1000)||0,0,.05);last=ts;try{const dt=rdt*(RM?.3:1);T+=dt;
  const h=hourNow();LATE=h>=23?1:h>=22.5?(h-22.5)/.5:h<4?1:h<4.5?(4.5-h)/.5:0;nightNote();ACT_H=h;actChip();MAPA+=((MAPON?1:0)-MAPA)*Math.min(1,rdt*5);let[st,sb]=skyAt(h);
  if(WEATHER!=='sun'){const k=WEATHER==='rain'?.45:.28;st=mixc(st,[128,138,156],k*(1-nightAt(h)));sb=mixc(sb,[160,168,182],k*(1-nightAt(h)))}
  SKYT=st;SKYB=sb;N=nightAt(h);WIND=.8+.5*Math.sin(T*.13)+(WEATHER==='rain'?.3:0);
  if(clockOverride==null)clockEl.value=h.toFixed(2);
  $('clock-label').textContent=(clockOverride==null?'現在 ':'時光 ')+fmtH(h);
  if(CALM){if(!frame.calm){frame.calm=1;calmPx=clamp(toPlan(cam.x,cam.y)[0],120,880);const p=P(calmPx,riverY(calmPx));flyTo(p[0],p[1],FIT*1.8,1400)}else if(!camAnim&&!RM){calmPx+=calmDir*5*rdt;if(calmPx>880)calmDir=-1;if(calmPx<120)calmDir=1;const p=P(calmPx,riverY(calmPx));cam.x=lerp(cam.x,p[0],.05);cam.y=lerp(cam.y,p[1],.05)}}else frame.calm=0;
  if(camAnim){const u=clamp((ts-camAnim.t0)/camAnim.d,0,1),e=ease(u);cam.x=lerp(camAnim.f.x,camAnim.t.x,e);cam.y=lerp(camAnim.f.y,camAnim.t.y,e);cam.z=camAnim.f.z*Math.pow(camAnim.t.z/camAnim.f.z,e);if(u>=1){camAnim=null;gestureEnd=ts}}
  clampView();applyCam();
  {const a=cam.z>=AUTOZ()&&!CALM;if(a!==AUTO){AUTO=a;updFocus()}}
  updateParticles(dt);syncBase(ts);
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,cv.width,cv.height);
  if(STAGE_VIS||CALM){const px=cam.z*dpr;ctx.setTransform(px,0,0,px,dpr*(cssW/2-cam.x*cam.z),dpr*(cssH/2-cam.y*cam.z));drawWorld(dt)}
  Sound.update();calmTick();if(!CALM)drawScenes(performance.now());
  }catch(err){if(!frame.warned){frame.warned=1;console.error(err)}}
  requestAnimationFrame(frame)}
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{baseKey=''});
