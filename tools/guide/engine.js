/* ═════════ 手繪夜光地圖：平面（俯視）的城市導覽地圖 ═════════
   由 tools/build_guide.py 插入 index.html 程式的最後（同一個作用域）。同名 function 覆寫天際線版的繪製與互動；
   資料、卡片、日記、信箱等其他程式完全沿用 index.html（localStorage 與備份檔三版互通）。
   ‧ 白天＝手繪導覽地圖：米色紙張、咖啡墨線、水彩街區色塊、立起來的小插畫地標、今日散步路線、手寫字標籤。
   ‧ 夜晚＝夜之燈光地圖：街燈連成光的街道、窗燈點點、河面倒影、發光線稿地標、燈塔光束掃過整座城；日記是河面上倒映的星星。
   ‧ 跟著真實時間（與「時光」滑桿）漸變：黃昏紙張慢慢變暗、燈一盞盞亮起；清晨反過來。晚安城市（23–4 點）是最暗的樣子。
   ‧ 互動比照街道地圖版：縮放、拖曳、全覽；點建物打開面板；「城市指南」；小劇場點了才演出。
   效能：底圖畫在 #city-base，只在停止縮放／移出範圍／日夜改變時重畫，其餘時間用 CSS transform；
   線條、色塊預先做成 Path2D；光暈預先畫成小圖再貼上（不每格建立漸層）；#city 每格只畫畫面內會動的小東西；
   觸控裝置解析度上限 1.5 倍、每秒最多 30 次重畫；輕量模式 1 倍。 */
const PZ=.5,P=(x,y,z=0)=>[x,y-z*PZ],toPlan=(sx,sy)=>[sx,sy];
const baseCv=$('city-base'),bctx=baseCv.getContext('2d');
const mainEl=document.querySelector('main');
let bdpr=1,BW=0,BH=0,bcam={x:0,y:0,z:1},baseKey='',baseAt=0,lastTf='',STAGE_VIS=true,viewH=0,camY=0;
const CX0=500,CY0=350;
const cam={x:CX0,y:CY0,z:1};let camAnim=null,FIT=1,ZMIN=.3,ZMAX=3.4,gesture=0,gestureEnd=0,hoverPoi=-1,FOC=null,calmPx=300,calmDir=1;
const msr=rng(20261201);
const SHC={};
function shd(h,f){const key=h+f;if(SHC[key])return SHC[key];const c=R(h),m=v=>Math.max(0,Math.min(255,Math.round(f>1?v+(255-v)*(f-1):v*f)));return SHC[key]='#'+c.map(v=>m(v).toString(16).padStart(2,'0')).join('')}
const vis=(x,pad=60)=>x>camX-pad&&x<camX+viewW+pad;
const visP=(x,y,pad=60)=>x>camX-pad&&x<camX+viewW+pad&&y>camY-pad&&y<camY+viewH+pad*2;
const UK=()=>clamp(1/cam.z,.62,2.7);
function hash2(a,b){let h=(Math.imul(a|0,374761393)+Math.imul(b|0,668265263))|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296}
const HAND='"LXGW WenKai TC","Kaiti TC","BiauKai",serif';
/* ───── 光暈：預先畫好的小圖（取代每次建立放射漸層） ───── */
const GSPR={};
function gspr(c){const k=(c[0]|0)+','+(c[1]|0)+','+(c[2]|0);let s=GSPR[k];if(!s){s=document.createElement('canvas');s.width=s.height=64;const g=s.getContext('2d'),gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,rgba(c,1));gr.addColorStop(.45,rgba(c,.42));gr.addColorStop(1,rgba(c,0));g.fillStyle=gr;g.fillRect(0,0,64,64);GSPR[k]=s}return s}
function glowOn(c,x,y,r,col,a){if(a<=.005||r<=0)return;const ga=c.globalAlpha;c.globalAlpha=ga*Math.min(1,a);c.drawImage(gspr(col),x-r,y-r,2*r,2*r);c.globalAlpha=ga}
function glow(x,y,r,c,a){glowOn(ctx,x,y,r,c,a)}
/* 燈塔光束：預先畫好的一道楔形光 */
const BEAM=(()=>{const s=document.createElement('canvas');s.width=512;s.height=128;const g=s.getContext('2d'),gr=g.createLinearGradient(0,0,512,0);gr.addColorStop(0,'rgba(255,244,205,1)');gr.addColorStop(.35,'rgba(255,240,190,.45)');gr.addColorStop(1,'rgba(255,240,190,0)');g.fillStyle=gr;g.beginPath();g.moveTo(0,58);g.lineTo(512,0);g.lineTo(512,128);g.lineTo(0,70);g.closePath();g.fill();return s})();
/* ───── 日夜配色：NB＝底圖的夜色程度（0 白天，1 夜晚），LB＝晚安程度 ───── */
let NB=0,LB=0,LITF=.78;
const DARK=[3,5,14],NAVY=[15,21,46];
const NCOL={};
function nightOf(h){return NCOL[h]||(NCOL[h]=mixc(R(h),NAVY,.86))}
function dn(d,n,a=1){const nc=LB>0?mixc(R(n),DARK,.42*LB):R(n);return rgba(mixc(R(d),nc,NB),a)}
function ill(h,a=1){let nc=nightOf(h);if(LB>0)nc=mixc(nc,DARK,.42*LB);return rgba(mixc(R(h),nc,NB),a)}
const INK=(a=1)=>dn('#4A3A2E','#2B3560',a);
const PAPER='#FBF3E4',PAPER2='#F1E4CC';
/* ───── 手繪線條：沿著折線取點，加一點自然的抖動 ───── */
function nz(s,seed){return Math.sin(s*.043+seed)*.55+Math.sin(s*.117+seed*1.7)*.3+Math.sin(s*.29+seed*.31)*.15}
function wob(pts,amp=1.4,step=14,seed=1){const out=[];let s=0;for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l,n=Math.max(1,Math.ceil(l/step));
  for(let k=i===1?0:1;k<=n;k++){const t=k/n,o=amp*nz(s+l*t,seed);out.push([a[0]+(b[0]-a[0])*t+nx*o,a[1]+(b[1]-a[1])*t+ny*o])}s+=l}return out}
function poly(pts,close=true,p=new Path2D()){pts.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));if(close)p.closePath();return p}
function circ(x,y,r,p=new Path2D()){p.moveTo(x+r,y);p.arc(x,y,r,0,6.2832);return p}
function hrect(x,y,w,h){const j=k=>(hash2(Math.round(x*7+k),Math.round(y*13+k*3))-.5)*1.3;return poly([[x+j(1),y+j(2)],[x+w+j(3),y+j(4)],[x+w+j(5),y+h+j(6)],[x+j(7),y+h+j(8)]])}
function blob(cx,cy,rx,ry,seed,amp=.07){const pts=[];for(let k=0;k<48;k++){const a=k/48*6.2832,f=1+amp*(Math.sin(a*3+seed)*.6+Math.sin(a*5+seed*2.3)*.4);pts.push([cx+Math.cos(a)*rx*f,cy+Math.sin(a)*ry*f])}return poly(pts)}
/* ───── 城市平面：中心 1000×700，河由西向東延伸到城外 ───── */
const RIV=[[-30,330],[80,305],[170,318],[260,352],[340,362],[420,348],[500,336],[580,332],[660,348],[740,372],[830,352],[910,318],[1030,326]];
function riverY(x){if(x<-30)return 330+28*Math.sin((x+30)/170);if(x>1030)return 326+28*Math.sin((x-1030)/190);for(let i=1;i<RIV.length;i++)if(x<=RIV[i][0]){const a=RIV[i-1],b=RIV[i],t=(x-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*t}return 330}
const rivPts=[];for(let x=0;x<=1000;x+=20)rivPts.push([x,riverY(x)]);
const offR=dy=>rivPts.map(([x,y])=>[x,y+dy]);
const RX0=-1800,RX1=2800;const rivAll=[];for(let x=RX0;x<=RX1;x+=20)rivAll.push([x,riverY(x)]);
const offRA=dy=>rivAll.map(([x,y])=>[x,y+dy]);
function ribbon(pts,h){const A=[],B=[];for(let i=0;i<pts.length;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)];let dx=b[0]-a[0],dy=b[1]-a[1];const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;A.push([pts[i][0]-dy*h,pts[i][1]+dx*h]);B.push([pts[i][0]+dy*h,pts[i][1]-dx*h])}return A.concat(B.reverse())}
const DIST={joy:[170,520],free:[170,165],true:[500,205],brave:[830,165],beauty:[830,520],warm:[500,560]};
const DPOS=VALUES.map(v=>DIST[v.k]);
const LBL={joy:[170,616],free:[170,244],true:[596,236],brave:[830,252],beauty:[830,608],warm:[520,640]};
const SHORT={joy:'摩天輪公園',free:'風箏廣場',true:'玻璃燈塔',brave:'勇氣之塔',beauty:'社區花園',warm:'老街巷'};
const PLACE={joy:'河濱摩天輪公園',free:'沒有圍牆的風箏廣場',true:'透明的玻璃燈塔',brave:'一步一步的勇氣之塔',beauty:'會落花的社區花園',warm:'亮著燈的老街巷'};
VALUES.forEach((v,i)=>{const t=LBL[v.k],c=DPOS[i];LM[i].cx=c[0];LM[i].cy=c[1];LM[i].ly=t[1];LM[i].tx=t[0];LM[i].hw=110});
const DGR=VALUES.map((v,i)=>{const[x,y]=DPOS[i],n=y<300;return[[x-150,n?y-150:y-90],[x+150,n?y-150:y-90],[x+150,n?y+90:y+140],[x-150,n?y+90:y+140]]});
const DGRS=DGR;
function inPoly(x,y,pts){let a=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const[xi,yi]=pts[i],[xj,yj]=pts[j];if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))a=!a}return a}
/* ───── 地圖上可以點的地方（打開面板）：pl＝地面位置，h＝小插畫的高度 ───── */
const POIS=[
  {id:'gov',g:'府',name:'市政府・陪伴',c:'#6F86C2',pl:[500,452],h:70,w:96},
  {id:'letter',g:'郵',name:'城市郵局・今日來信',c:'#2F8A5A',pl:[620,490],h:42,w:46},
  {id:'mail',g:'信',name:'心事信箱',c:'#D9412E',pl:[446,480],h:32,w:34},
  {id:'notice',g:'告',name:'市政公告欄',c:'#8A6A52',pl:[312,492],h:36,w:40},
  {id:'season',g:'時',name:'節氣鐘塔・今日時節',c:'#2E9C8C',pl:[392,252],h:86,w:30},
  {id:'diary',g:'星',name:'星空觀景台・心情日記',c:'#7A6FD0',pl:[708,616],h:44,w:48},
  {id:'six',g:'導',name:'城市導覽站・六個街區的小事',c:'#D99A1E',pl:[300,610],h:34,w:32},
  {id:'residents',g:'人',name:'社區活動中心・城裡的人',c:'#D9609A',pl:[618,252],h:44,w:56},
  {id:'quote',g:'言',name:'河上大螢幕・今日名言',c:'#3C86C9',pl:[660,0,16],h:36,w:0},
  {id:'calm',g:'坐',name:'河邊長椅・在河邊坐一下',c:'#C98A2E',pl:[262,0,88],h:18,w:0}];
POIS.forEach(o=>{if(o.pl.length===3)o.pl=[o.pl[0],riverY(o.pl[0])+o.pl[2]];o.sp=P(o.pl[0],o.pl[1]);o.tp=[o.pl[0],o.pl[1]-o.h-4]});
/* ───── 不放房子的地方（地標、建物、居民與活動的位置） ───── */
const AVOID=[[96,88,246,232],[466,138,534,258],[786,54,874,238],[104,440,236,598],[756,446,904,594],[448,378,552,458],[398,466,642,632],[918,58,998,134],[498,218,574,264],[206,556,300,602],
  ...POIS.filter(o=>o.w).map(o=>[o.pl[0]-o.w/2-8,o.pl[1]-o.h-10,o.pl[0]+o.w/2+8,o.pl[1]+8])];
const COMP_AT=[[384,0,82],[420,400],[560,500],[470,500],[700,400],[60,0,80],[380,290],[488,560],[620,520],[740,0,78],[250,122],[604,440]];
COMP_AT.forEach(a=>{const y=a.length===3?riverY(a[0])+a[2]:a[1];AVOID.push([a[0]-14,y-28,a[0]+14,y+4])});
const avoidHit=(x0,y0,x1,y1)=>AVOID.some(a=>x0<a[2]&&x1>a[0]&&y0<a[3]&&y1>a[1]);
/* ───── 街道（城內＋城外）：預先做成手繪感的 Path2D ───── */
const VROADS_IN=[340,660],VROADS_MAIN=[170,500,830],OUT_VX=[],OUT_HY=[];
for(let x=-100;x>=-1700;x-=200)OUT_VX.push(x);for(let x=1100;x<=2700;x+=200)OUT_VX.push(x);
for(let y=-160;y>=-1160;y-=200)OUT_HY.push(y);for(let y=860;y<=1860;y+=200)OUT_HY.push(y);
const ROADL=[offRA(-70),offRA(70),[[RX0,40],[RX1,40]],[[RX0,660],[RX1,660]]];
VROADS_IN.forEach(x=>ROADL.push([[x,40],[x,riverY(x)-70]],[[x,riverY(x)+70],[x,660]]));
[...VROADS_MAIN,...OUT_VX].forEach(x=>ROADL.push([[x,-1200],[x,riverY(x)-58]],[[x,riverY(x)+58],[x,1900]]));
OUT_HY.forEach(y=>ROADL.push([[RX0,y],[RX1,y]]));
const ROADP=new Path2D();ROADL.forEach((r,i)=>poly(wob(r,1.3,16,i*1.7+.3),false,ROADP));
const RD_VX=[...VROADS_MAIN,...OUT_VX],RD_HY=[40,660,...OUT_HY];
function roadNear(x0,y0,x1,y1,pad=10){for(const x of RD_VX)if(x>x0-pad&&x<x1+pad)return true;for(const x of VROADS_IN)if(x>x0-pad&&x<x1+pad&&y1>40&&y0<660)return true;
  for(const y of RD_HY)if(y>y0-pad&&y<y1+pad)return true;const m=(x0+x1)/2,ry=riverY(m);if(y1>ry-82&&y0<ry+82)return true;return false}
/* 河：墨線河岸、河水、亮線 */
const RIV_INK=poly(wob(offRA(-47),1.6,14,3).concat(wob(offRA(47),1.6,14,7).reverse()));
const RIV_W=poly(wob(offRA(-44),1.2,14,4).concat(wob(offRA(44),1.2,14,8).reverse()));
const RIV_HI=poly(wob(offRA(-22),2,18,11),false);
const BRIDGES=[...VROADS_MAIN,...OUT_VX];
/* 街區水彩色塊與草地 */
const WASH=VALUES.map((v,i)=>{const[x,y]=DPOS[i],dy=y<300?6:-8;return[blob(x,y+dy,152,y<300?118:112,i*1.3),blob(x+5,y+dy+4,140,y<300?108:104,i*2.1+.7,.09),blob(x-6,y+dy-3,124,y<300?96:92,i*.7+2.2,.11)]});
const GRASS=[blob(830,520,96,72,.4),blob(170,160,92,68,1.3),blob(170,522,112,82,2.1)];
const CITY_EDGE=blob(500,350,560,420,.9,.025);
/* ───── 房子與樹（小插畫） ───── */
const ITEMS=[];
const ROOFC=['#D98B6A','#C8643F','#D9A05B','#B97A8E','#7FA6B8','#9CB07A'];
function addItem(y,fn,x,r=40){ITEMS.push({y,fn,x,r})}
function addHouse(x,y,w,h,rc,t){const body=hrect(x,y,w,h),roof=poly([[x-2,y],[x+w/2,y-7],[x+w+2,y]]),wins=[];const n=1+(t>.55?1:0);for(let k=0;k<n;k++)wins.push([x+w*(n===1?.38:.28+k*.44),y+h*.52,hash2(Math.round(x*3+k),Math.round(y*5)),hash2(Math.round(y*3),Math.round(x*7+k))]);
  addItem(y+h,c=>{c.fillStyle=ill('#FFF8EC');c.fill(body);c.fillStyle=ill(rc);c.fill(roof);if(NB<.97){c.strokeStyle=INK(1-NB*.8);c.lineWidth=1.25;c.stroke(body);c.stroke(roof)}winDots(c,wins)},x+w/2,30)}
function winDots(c,wins,r=1.8){if(NB<.12)return;for(const[wx,wy,t,t2]of wins){const lit=NB>.12+t*.55&&t2>LB*.78&&t<LITF+.25;if(lit){glowOn(c,wx,wy,7,[255,200,120],.5*NB);c.fillStyle=t>.85?'rgba(207,227,255,'+NB+')':'rgba(255,213,138,'+NB+')';c.beginPath();c.arc(wx,wy,r,0,6.283);c.fill()}}}
function addTree(x,y,s=1,col='#9CBF7E'){const p=circ(x,y,(4+((x*7+y*3)%3))*s);addItem(y,c=>{c.fillStyle=ill(col);c.fill(p);if(NB<.97){c.strokeStyle=INK((1-NB*.8)*.9);c.lineWidth=1;c.stroke(p)}},x,12)}
for(let gx=26;gx<980;gx+=34)for(let gy=62;gy<640;gy+=30){
  const x=gx+msr()*8,y=gy+msr()*8,w=16+msr()*8,h=12+msr()*6,r1=msr(),r2=msr(),rc=ROOFC[Math.floor(msr()*ROOFC.length)];
  if(x<8||x+w>992||y-9<50||y+h>650)continue;
  if(roadNear(x-4,y-9,x+w+4,y+h+3,8))continue;
  if(avoidHit(x-3,y-9,x+w+3,y+h+2))continue;
  if(r1<.34){if(r1<.16)addTree(x+w/2,y+h/2);continue}
  addHouse(x,y,w,h,rc,r2)}
for(let i=0;i<60;i++){const x=20+msr()*960,y=60+msr()*580;if(roadNear(x-6,y-6,x+6,y+6,6)||avoidHit(x-6,y-6,x+6,y+6))continue;addTree(x,y,.9)}
for(let x=30;x<1000;x+=46){if(VROADS_MAIN.some(b=>Math.abs(b-x)<24)||VROADS_IN.some(b=>Math.abs(b-x)<16))continue;addTree(x,riverY(x)+84,.85,'#8DB872');addTree(x+20,riverY(x+20)-84,.85,'#8DB872')}
/* ───── 地標與公共建物：插畫（白天）＋發光線稿（夜晚） ───── */
function ILL(x,y,r){const o={parts:[],wins:[],extra:null};addItem(y,c=>drawIll(c,o),x,r);return o}
function part(o,p,f,n,k=1.8,dash){o.parts.push({p,f,n,k,dash});return o}
function drawIll(c,o){c.lineJoin='round';c.lineCap='round';
  for(const q of o.parts){if(q.f){c.fillStyle=ill(q.f);c.fill(q.p)}if(q.k&&NB<.97){c.strokeStyle=INK(1-NB*.75);c.lineWidth=q.k;if(q.dash)c.setLineDash(q.dash);c.stroke(q.p);if(q.dash)c.setLineDash([])}}
  if(NB>.03)for(const q of o.parts){if(!q.n)continue;if(q.dash)c.setLineDash(q.dash);c.strokeStyle=rgba(R(q.n),.22*NB);c.lineWidth=5.5;c.stroke(q.p);c.strokeStyle=rgba(mixc(R(q.n),[255,255,255],.3),.95*NB);c.lineWidth=1.4;c.stroke(q.p);if(q.dash)c.setLineDash([])}
  winDots(c,o.wins,2);if(o.extra)o.extra(c)}
/* 1 自由：沒有圍牆的風箏廣場（風箏在動畫層） */
{const o=ILL(170,224,110);part(o,circ(170,165,58),'#FFFDF7','#4E9FE0',2,[6,5]);part(o,circ(170,165,22),'#EFE3CC',null,1);[[150,180,'#E5553F'],[188,184,'#4E9FE0'],[172,150,'#F2B33D']].forEach(([x,y,c])=>part(o,circ(x,y,3.5),c,null,0))}
/* 2 真實：透明的玻璃燈塔（燈與光束在動畫層） */
{const o=ILL(500,254,90);part(o,poly([[486,254],[492,182],[508,182],[514,254]]),'#FFFDF7','#3FB8A6');part(o,poly([[489,232],[511,232]],false),null,null,0);
  const st=new Path2D();poly([[488,232],[512,232]],false,st);poly([[490,208],[510,208]],false,st);o.parts.push({p:st,f:null,n:null,k:0});o.extra=c=>{c.strokeStyle=ill('#3FB8A6');c.lineWidth=5;c.stroke(st)};
  part(o,hrect(489,164,22,18),'#BFEDE5','#7FE6D4');part(o,poly([[486,164],[500,150],[514,164]]),'#3FB8A6','#3FB8A6');part(o,hrect(496,240,8,14),'#B8E6DC',null,1.2)}
/* 3 勇氣：一步一步的勇氣之塔 */
{const o=ILL(830,234,130);part(o,poly([[800,232],[806,90],[854,90],[860,232]]),'#FFF3EE','#E5553F');const sp=new Path2D();for(let i=0;i<6;i++)poly([[806+i*1.5,210-i*22],[854-i*1.5,198-i*22]],false,sp);
  o.extra=c=>{c.strokeStyle=NB>.5?rgba(R('#FF8A70'),.55+.3*NB):ill('#E5553F');c.lineWidth=2.5;c.stroke(sp)};part(o,poly([[830,90],[830,62]],false),null,'#E5553F',2);
  for(let i=0;i<4;i++){part(o,hrect(812+i*9,120+i*26,7,9),null,null,1);o.wins.push([815.5+i*9,124.5+i*26,.1+i*.12,.95])}}
/* 4 快樂：河濱摩天輪（輪子在動畫層） */
{const o=ILL(170,592,80);part(o,poly([[146,592],[170,510],[194,592]],false),null,'#F2B33D',2.2);part(o,poly([[156,560],[184,560]],false),null,null,1.4);part(o,hrect(150,588,40,6),'#E8D9BF',null,1.2)}
/* 5 溫暖：亮著燈的老街巷（燈籠在動畫層） */
const ALLEY=[[420,524],[470,540],[520,506],[570,540],[606,566],[612,600],[590,622]];
{const a=wob(ALLEY,1.2,10,5);const o=ILL(500,470,10);const pa=poly(a,false);o.extra=c=>{c.lineCap='round';c.lineJoin='round';c.strokeStyle=INK(.7*(1-NB*.6));c.lineWidth=13;c.stroke(pa);c.strokeStyle=dn('#F6E2C6','#2A2238');c.lineWidth=9;c.stroke(pa);if(NB>.03){c.strokeStyle=rgba([240,136,58],.16*NB);c.lineWidth=16;c.stroke(pa)}}}
[[420,488],[456,500],[492,478],[528,486],[566,505],[606,526],[414,556],[508,572],[544,556],[616,584],[564,604]].forEach(([x,y],k)=>{const o=ILL(x+11,y+16,30);part(o,hrect(x,y,22,16),'#FFF1E0',null,1.4);part(o,poly([[x-3,y],[x+11,y-9],[x+25,y]]),k%3?'#C8643F':'#D9734A',null,1.4);part(o,hrect(x+8,y+6,5,5),null,null,.8);o.wins.push([x+10.5,y+8.5,.05+k*.03,.9]);
  o.extra=c=>{if(FK==='cny'){c.fillStyle='#D9412E';c.fillRect(x+2,y+3,3,10);c.fillRect(x+17,y+3,3,10)}}});
{const o=ILL(470,548,40);part(o,hrect(456,534,28,14),'#F0883A','#F0883A',1.6);part(o,poly([[452,534],[488,534],[484,526],[456,526]]),'#FFF3E2',null,1.4);o.extra=c=>{c.fillStyle=ill('#D9412E');for(let k=0;k<4;k++)c.fillRect(457+k*8,526,4,8)}}
/* 6 美好：會落花的社區花園 */
{const o=ILL(830,584,100);part(o,circ(830,520,62),'#E7F0D6','#E87FAE',2);const pth=new Path2D();poly([[768,520],[892,520]],false,pth);poly([[830,458],[830,582]],false,pth);
  const fl=[];for(let i=0;i<40;i++){const a=msr()*6.28,d=14+msr()*44;fl.push([830+Math.cos(a)*d,520+Math.sin(a)*d,['#E87FAE','#F2B33D','#FFFFFF','#E5553F'][i%4]])}
  o.extra=c=>{c.strokeStyle=dn('#E9D9BE','#1E2A3E');c.lineWidth=8;c.stroke(pth);for(const[x,y,col]of fl){c.fillStyle=NB>.5?rgba(mixc(R(col),[255,255,255],.3),.35+.4*NB):ill(col);c.beginPath();c.arc(x,y,NB>.5?1.6:3,0,6.283);c.fill()}
    if(NB>.03){c.setLineDash([2,4]);c.strokeStyle=rgba(R('#E87FAE'),.6*NB);c.lineWidth=.9;c.beginPath();c.arc(830,520,36,0,6.283);c.stroke();c.setLineDash([])}};
  [[790,480],[870,480],[790,562],[870,562]].forEach(([x,y],k)=>{const t=ILL(x,y+15,30);part(t,circ(x,y,15),BLOSSOM.c[k%BLOSSOM.c.length],'#E87FAE',1.6)})}
/* 市政府 */
{const x=500,y=452,o=ILL(x,y,80);part(o,hrect(x-34,y-30,68,30),'#FFF8EC','#CFE3FF');part(o,poly([[x-40,y-30],[x,y-48],[x+40,y-30]]),'#B9C6E0','#CFE3FF');
  const col=new Path2D();[-24,-12,0,12,24].forEach(d=>poly([[x+d,y-26],[x+d,y-2]],false,col));o.parts.push({p:col,f:null,n:'#CFE3FF',k:1.5});part(o,poly([[x,y-48],[x,y-64]],false),null,null,2);part(o,hrect(x-6,y-12,12,12),'#E9DCC6',null,1.2);
  o.wins.push([x-18,y-14,.05,.9],[x+18,y-14,.15,.92],[x-6,y-20,.25,.95],[x+6,y-20,.2,.95]);
  o.extra=c=>{c.fillStyle='#E5553F';c.beginPath();c.moveTo(x,y-64);c.bezierCurveTo(x+4,y-69,x+11,y-64,x,y-56);c.bezierCurveTo(x-11,y-64,x-4,y-69,x,y-64);c.fill();if(NB>.1)glowOn(c,x,y-60,16,[255,138,138],.5*NB)}}
/* 城市郵局 */
{const x=620,y=490,o=ILL(x,y,50);part(o,hrect(x-19,y-24,38,24),'#F4F1E6','#7FD8A6');part(o,poly([[x-23,y-24],[x,y-38],[x+23,y-24]]),'#2F8A5A','#7FD8A6');part(o,hrect(x-6,y-12,12,12),'#E3D7C2',null,1.2);
  part(o,hrect(x-9,y-34,18,10),'#FFFDF7',null,1.1);part(o,poly([[x-9,y-34],[x,y-28],[x+9,y-34]],false),null,null,1);o.wins.push([x-13,y-14,.1,.9],[x+13,y-14,.3,.92])}
/* 紅色郵筒（心事信箱） */
{const x=446,y=480,o=ILL(x,y,30);part(o,hrect(x-14,y-22,10,22),'#2F8A5A','#7FD8A6',1.4);part(o,hrect(x-2,y-30,14,30),'#D9412E','#FF8A70',1.4);part(o,poly([[x+1,y-22],[x+9,y-22]],false),null,null,1.6)}
/* 市政公告欄 */
{const x=312,y=492,o=ILL(x,y,30);const lg=new Path2D();poly([[x-14,y],[x-14,y-12]],false,lg);poly([[x+14,y],[x+14,y-12]],false,lg);o.parts.push({p:lg,f:null,n:null,k:2.2});part(o,hrect(x-18,y-34,36,22),'#C9A27E','#E8C28E',1.6);
  [[x-15,y-31,12,8],[x+1,y-32,12,12],[x-14,y-21,9,6]].forEach(([a,b,w,h])=>part(o,hrect(a,b,w,h),'#FFF8E8',null,.8))}
/* 節氣鐘塔（指針在動畫層） */
{const x=392,y=252,o=ILL(x,y,90);part(o,hrect(x-11,y-70,22,70),'#EAF4F1','#2E9C8C');part(o,poly([[x-14,y-70],[x,y-88],[x+14,y-70]]),'#2E9C8C','#2E9C8C');part(o,circ(x,y-54,8),'#FFFDF5','#BFF0E6',1.4);part(o,hrect(x-4,y-14,8,14),'#CFE5DE',null,1.1);o.wins.push([x,y-32,.08,.95])}
/* 星空觀景台 */
{const x=708,y=616,o=ILL(x,y,50);part(o,hrect(x-20,y-20,40,20),'#EEECF8','#B9B2EA');const dm=new Path2D();dm.moveTo(x-16,y-20);dm.arc(x,y-20,16,Math.PI,0);dm.closePath();part(o,dm,'#B9B2EA','#B9B2EA');part(o,poly([[x+2,y-34],[x+14,y-44]],false),null,'#B9B2EA',2.4);o.wins.push([x-10,y-10,.1,.9],[x+10,y-10,.2,.95])}
/* 城市導覽站 */
{const x=300,y=610,o=ILL(x,y,30);part(o,hrect(x-12,y-20,24,20),'#FFF5D8','#F2C14E');part(o,poly([[x-16,y-20],[x,y-32],[x+16,y-20]]),'#F2B33D','#F2C14E');part(o,hrect(x-7,y-14,14,8),'#FFFDF7',null,1);o.wins.push([x,y-10,.05,.9])}
/* 社區活動中心 */
{const x=618,y=252,o=ILL(x,y,50);part(o,hrect(x-26,y-26,52,26),'#FDEFF5','#F3A9CB');part(o,poly([[x-30,y-26],[x,y-42],[x+30,y-26]]),'#E87FAE','#F3A9CB');part(o,hrect(x-6,y-14,12,14),'#F0DCE5',null,1.2);
  o.wins.push([x-17,y-15,.05,.9],[x+17,y-15,.18,.92],[x-17,y-7,.3,.92],[x+17,y-7,.42,.95])}
/* 河上大螢幕（畫面內容在動畫層） */
{const q=POIS.find(o=>o.id==='quote'),x=q.pl[0],y=q.pl[1],o=ILL(x,y,40);part(o,poly([[x-30,y],[x+30,y]],false),null,null,3);const lg=new Path2D();poly([[x-20,y],[x-20,y-8]],false,lg);poly([[x+20,y],[x+20,y-8]],false,lg);o.parts.push({p:lg,f:null,n:null,k:2});part(o,hrect(x-28,y-38,56,30),'#2E3550','#7FA7E0',2)}
/* 河邊長椅 */
{const cp=POIS.find(o=>o.id==='calm'),x=cp.pl[0],y=cp.pl[1],o=ILL(x,y,24);part(o,hrect(x-12,y-9,24,3),'#B08A66',null,1);part(o,hrect(x-12,y-15,24,2.6),'#B08A66',null,1);const lg=new Path2D();poly([[x-10,y-6],[x-10,y]],false,lg);poly([[x+10,y-6],[x+10,y]],false,lg);o.parts.push({p:lg,f:null,n:null,k:1.8})}
/* 9. 陪伴你的城市：每一樣東西在地圖上的位置 */
const SPOT_Y=new Map();const regSpot=(x,y)=>{SPOT_Y.set(Math.round(x),y);return x};
COMP.forEach((it,i)=>{const a=COMP_AT[i]||[500,450];const py=a.length===3?riverY(a[0])+a[2]:a[1];const p=P(a[0],py);it.x=regSpot(p[0],p[1]);it.y=p[1];it.d=py;it.px=a[0];it.py=py});
COMP.forEach((it,i)=>{if(i<Math.min(VISIT_N,COMP.length))addItem(it.py+.5,c=>compSprite(c,it,i),it.px,40)});
ITEMS.sort((a,b)=>a.y-b.y);
const tint=(h,k=.6,a=1)=>ill(h,a);
function compSprite(c,it,i){const x=it.x,y=it.y,S=h=>ill(h);
  if(it.t==='bench'){c.fillStyle=S('#8A6A52');c.fillRect(x-11,y-9,22,3);c.fillRect(x-11,y-15,22,2.5);c.fillRect(x-10,y-6,2,6);c.fillRect(x+8,y-6,2,6)}
  else if(it.t==='tree'){c.fillStyle=S('#6E4B3A');c.fillRect(x-1.5,y-16,3,16);c.fillStyle=S('#5FA86A');for(const[dx,dy,r]of[[0,-24,9],[-6,-19,6.5],[6,-19,6.5]]){c.beginPath();c.arc(x+dx,y+dy,r,0,6.283);c.fill()}}
  else if(it.t==='pot'||it.t==='pot2'){const fc=it.t==='pot2'?'#F2C14E':'#E5553F';c.strokeStyle=S('#5FA86A');c.lineWidth=1.3;for(const dx of[-3,0,3]){c.beginPath();c.moveTo(x+dx,y-8);c.lineTo(x+dx*1.4,y-17-Math.abs(dx));c.stroke()}c.fillStyle=S(fc);for(const dx of[-3,0,3]){c.beginPath();c.arc(x+dx*1.4,y-18-Math.abs(dx),2.6,0,6.283);c.fill()}
    c.fillStyle=S('#B8623A');c.beginPath();c.moveTo(x-6,y-9);c.lineTo(x+6,y-9);c.lineTo(x+4.5,y);c.lineTo(x-4.5,y);c.fill()}
  else if(it.t==='mailbox'){for(const[dx,col]of[[-6,'#D9412E'],[6,'#2F8A5A']]){c.fillStyle=S('#3A3F58');c.fillRect(x+dx-1,y-6,2,6);c.fillStyle=S(col);c.fillRect(x+dx-4.5,y-20,9,14);c.fillStyle='rgba(0,0,0,.35)';c.fillRect(x+dx-3,y-16,6,1.5)}}
  else if(it.t==='bike'){c.strokeStyle=S('#4E9FE0');c.lineWidth=1.4;for(const dx of[-7,7]){c.beginPath();c.arc(x+dx,y-5,5,0,6.283);c.stroke()}c.beginPath();c.moveTo(x-7,y-5);c.lineTo(x-1,y-12);c.lineTo(x+5,y-12);c.lineTo(x+7,y-5);c.moveTo(x-1,y-12);c.lineTo(x+1,y-5);c.lineTo(x-7,y-5);c.moveTo(x+5,y-12);c.lineTo(x+4,y-15);c.stroke()}
  else if(it.t==='lamp'){c.strokeStyle=S('#6F7689');c.lineWidth=2;c.beginPath();c.moveTo(x,y);c.lineTo(x,y-40);c.stroke();if(NB>.15)glowOn(c,x,y-42,14,[255,214,140],.6*NB);c.fillStyle=NB>.15?'#FFE3A8':S('#D6DAE2');c.beginPath();c.arc(x,y-42,3.4,0,6.283);c.fill();c.fillStyle=S(PAL[(i*2)%6]);c.beginPath();c.moveTo(x+1,y-34);c.lineTo(x+13,y-31);c.lineTo(x+1,y-27);c.fill()}
  else if(it.t==='bowl'){c.fillStyle=S('#F0883A');c.beginPath();c.ellipse(x,y-2.5,6,3,0,0,Math.PI);c.fill();c.fillStyle=S('#FFF3D6');c.beginPath();c.ellipse(x,y-3,5,1.4,0,0,6.283);c.fill()}
  else if(it.t==='board'){c.fillStyle=S('#7A5A40');c.fillRect(x-10,y-8,2,8);c.fillRect(x+8,y-8,2,8);c.fillRect(x-12,y-26,24,18);c.fillStyle=S('#FFF8E8');c.fillRect(x-9,y-23,8,6);c.fillRect(x+1,y-24,8,9);c.fillRect(x-8,y-15,6,5)}}
function drawComp(){}
/* ───── 今日散步路線：從城市導覽站走到今日主題的街區 ───── */
const ROUTE=(()=>{const[x,y]=DPOS[FEATURED],s=[[300,622],[340,622]];
  if(y>300)return s.concat([[340,660],[x,660],[x,x===500?606:y+70]]);return s.concat([[340,riverY(340)+70],[x,riverY(x)+70],[x,riverY(x)-70],[x,y+(x===500?52:72)]])})();
const ROUTE_P=poly(wob(ROUTE,1.6,12,9),false);
/* ───── 城外的街廓（依座標雜湊產生，只畫看得到的部分） ───── */
const LCW=36,LCH=32;
function drawOutskirts(c,x0,y0,x1,y1){c.globalAlpha=.82;
  for(let gx=Math.floor(x0/LCW);gx<=Math.ceil(x1/LCW);gx++)for(let gy=Math.floor(y0/LCH);gy<=Math.ceil(y1/LCH);gy++){
    const x=gx*LCW+hash2(gx,gy*3)*8,y=gy*LCH+hash2(gx*5,gy)*8,h0=hash2(gx*11+7,gy*13+3);if(x>-30&&x<1030&&y>-30&&y<730)continue;
    const w=15+h0*8,h=11+((h0*7)%1)*6;if(roadNear(x-4,y-9,x+w+4,y+h+3,8))continue;
    if(h0<.3){if(h0<.14){c.fillStyle=ill('#A9C98E');c.beginPath();c.arc(x+w/2,y+h/2,4.5,0,6.283);c.fill();if(NB<.95){c.strokeStyle=INK(.8*(1-NB));c.lineWidth=1;c.stroke()}}continue}
    c.fillStyle=ill('#FFF8EC');c.fillRect(x,y,w,h);c.fillStyle=ill(ROOFC[Math.floor(((h0*13)%1)*ROOFC.length)]);c.beginPath();c.moveTo(x-2,y);c.lineTo(x+w/2,y-6);c.lineTo(x+w+2,y);c.closePath();c.fill();
    if(NB<.95){c.strokeStyle=INK(.85*(1-NB));c.lineWidth=1.1;c.strokeRect(x,y,w,h);c.stroke()}
    if(NB>.12){const t=(h0*31)%1,t2=(h0*57)%1;if(NB>.12+t*.55&&t2>LB*.78){glowOn(c,x+w*.4,y+h*.5,6,[255,200,120],.45*NB);c.fillStyle='rgba(255,213,138,'+NB+')';c.fillRect(x+w*.4-1.4,y+h*.5-1.4,2.8,2.8)}}}
  c.globalAlpha=1}
/* ───── 底圖繪製：只畫看得到的範圍 ───── */
let GRAIN=null;
function grain(){if(GRAIN)return GRAIN;const s=document.createElement('canvas');s.width=s.height=96;const g=s.getContext('2d'),r=rng(7);for(let i=0;i<520;i++){g.fillStyle=`rgba(${90+r()*40|0},${60+r()*30|0},${40+r()*20|0},${.05+r()*.09})`;g.fillRect(r()*96,r()*96,1+r()*1.4,1+r()*1.2)}GRAIN=bctx.createPattern(s,'repeat');return GRAIN}
function bridge(c,x){const y=riverY(x),w=13;c.fillStyle=dn('#FFFDF7','#161F40');c.fillRect(x-w,y-60,2*w,120);
  if(NB<.97){c.strokeStyle=INK(1-NB*.8);c.lineWidth=2.2;c.strokeRect(x-w,y-60,2*w,120);c.lineWidth=1;c.strokeStyle=dn('#8A7462','#2B3560');c.beginPath();for(let k=-48;k<=48;k+=16){c.moveTo(x-w,y+k);c.lineTo(x+w,y+k)}c.stroke()}
  if(NB>.05){c.strokeStyle=rgba([255,200,119],.8*NB);c.lineWidth=1;c.strokeRect(x-w+2,y-58,2*w-4,116);for(let k=0;k<5;k++){const lx=x+(k%2?w-3:-w+3),ly=y-46+k*23,on=NB>.2+hash2(x,k)*.5;if(on){glowOn(c,lx,ly,9,[255,214,140],.55*NB);c.fillStyle='#FFE7B0';c.beginPath();c.arc(lx,ly,1.8,0,6.283);c.fill()}}}}
function drawBase(){const c=bctx,z=bcam.z;c.setTransform(1,0,0,1,0,0);
  c.setTransform(bdpr*z,0,0,bdpr*z,bdpr*(BW/2-bcam.x*z),bdpr*(BH/2-bcam.y*z));
  const wx0=bcam.x-BW/2/z,wx1=bcam.x+BW/2/z,wy0=bcam.y-BH/2/z,wy1=bcam.y+BH/2/z;
  NB=N;LB=LATE;LITF=.78-LATE*.62;c.lineCap='round';c.lineJoin='round';
  try{c.fillStyle=dn(PAPER2,'#070B1D');c.fillRect(wx0-10,wy0-10,wx1-wx0+20,wy1-wy0+20);
    c.fillStyle=dn(PAPER,'#0B1128');c.fill(CITY_EDGE);c.fillRect(-14,-14,1028,728);
    // 街區：白天是水彩色塊，夜裡是各自顏色的光暈
    VALUES.forEach((v,i)=>{const[x,y]=DPOS[i];if(NB<.98){c.globalAlpha=1-NB;c.fillStyle=rgba(R(v.color),.09);WASH[i].forEach(p=>c.fill(p));c.fillStyle=rgba(R(v.color),.06);c.fill(WASH[i][0]);c.globalAlpha=1}
      if(NB>.02){c.save();c.translate(x,y);c.scale(1,.8);glowOn(c,0,0,215,R(v.color),.5*NB*(1-.35*LB));c.restore()}});
    c.fillStyle=dn('#CFE1B4','#101B30',.7);GRASS.forEach(p=>c.fill(p));
    if(NB<.9&&!LITE){try{const g=grain();c.globalAlpha=1-NB;c.fillStyle=g;c.fillRect(wx0,wy0,wx1-wx0,wy1-wy0);c.globalAlpha=1}catch(_){}}
    // 河
    c.fillStyle=INK(.55*(1-NB*.5));c.fill(RIV_INK);c.fillStyle=dn('#A9D2DF','#0C1D44');c.fill(RIV_W);c.strokeStyle=dn('#CFE7EE','#1B3266',.8);c.lineWidth=8;c.stroke(RIV_HI);
    // 街道：白天是墨線與白色小路，夜裡街燈連成光
    c.strokeStyle=INK(.72*(1-NB*.7));c.lineWidth=15;c.stroke(ROADP);c.strokeStyle=dn('#FFFDF7','#121A36');c.lineWidth=11;c.stroke(ROADP);
    if(NB>.03){c.strokeStyle=rgba([255,176,74],.1*NB*(1-.4*LB));c.lineWidth=16;c.stroke(ROADP);c.strokeStyle=rgba([255,176,74],.22*NB*(1-.4*LB));c.lineWidth=6;c.stroke(ROADP);c.strokeStyle=rgba([255,200,119],.9*NB*(1-.3*LB));c.lineWidth=1.8;c.stroke(ROADP)}
    for(const x of BRIDGES)if(x>wx0-30&&x<wx1+30)bridge(c,x);
    // 河堤街燈：一盞一盞亮起
    if(NB>.08){const s=Math.floor(Math.max(wx0,RX0)/22)*22;for(let x=s;x<Math.min(wx1,RX1)+22;x+=22){if(BRIDGES.some(b=>Math.abs(b-x)<16))continue;for(const dy of[-54,54]){const t=hash2(x,dy),y=riverY(x)+dy;if(NB<.12+t*.6||hash2(dy,x)<LB*.5)continue;glowOn(c,x,y,9,[255,200,119],.5*NB);c.fillStyle='#FFF1C9';c.beginPath();c.arc(x,y,1.7,0,6.283);c.fill()}}}
    // 今日散步路線
    c.setLineDash([7,6]);c.strokeStyle=NB>.5?rgba([255,140,110],.55+.35*NB):rgba(R('#C2452D'),.85);c.lineWidth=2.6;c.stroke(ROUTE_P);c.setLineDash([]);
    if(NB>.03){c.strokeStyle=rgba([255,120,90],.18*NB);c.lineWidth=7;c.stroke(ROUTE_P)}
    // 城外的街廓
    if(wx0<-30||wx1>1030||wy0<-30||wy1>730)drawOutskirts(c,wx0-30,wy0-30,wx1+30,wy1+40);
    // 房子、樹、地標（由上往下畫，前面的蓋住後面的）
    for(const it of ITEMS){if(it.x<wx0-it.r||it.x>wx1+it.r||it.y<wy0-10||it.y>wy1+it.r*1.6)continue;it.fn(c)}
    decor(c);
  }catch(e){if(!drawBase.w){drawBase.w=1;console.error(e)}}}
/* 指北針、比例尺、圖例 */
function decor(c){const ink=dn('#4A3A2E','#C9C2D8'),pap=dn(PAPER,'#0B1128');c.save();c.translate(958,96);c.fillStyle=pap;c.strokeStyle=ink;c.lineWidth=1.6;c.beginPath();c.arc(0,0,24,0,6.283);c.fill();c.stroke();
  c.fillStyle=ink;c.globalAlpha=.85;c.beginPath();c.moveTo(0,-20);c.lineTo(5.5,0);c.lineTo(0,20);c.lineTo(-5.5,0);c.closePath();c.fill();c.globalAlpha=1;c.fillStyle=NB>.5?'#FF8A70':'#C2452D';c.beginPath();c.moveTo(0,-20);c.lineTo(5.5,0);c.lineTo(-5.5,0);c.closePath();c.fill();
  c.fillStyle=ink;c.font=`700 13px ${HAND}`;c.textAlign='center';c.textBaseline='middle';c.fillText('北',0,-33);c.restore();
  c.strokeStyle=ink;c.fillStyle=ink;c.lineWidth=3;c.beginPath();c.moveTo(24,686);c.lineTo(104,686);c.stroke();c.lineWidth=1.5;c.beginPath();[24,64,104].forEach(x=>{c.moveTo(x,681);c.lineTo(x,691)});c.stroke();
  c.font=`12px ${HAND}`;c.textAlign='left';c.fillText('走路五分鐘',112,687);
  c.setLineDash([7,6]);c.strokeStyle=NB>.5?'#FF8C6E':'#C2452D';c.lineWidth=2.5;c.beginPath();c.moveTo(716,686);c.lineTo(744,686);c.stroke();c.setLineDash([]);c.fillText(`今日散步路線：導覽站 → ${SHORT[VALUES[FEATURED].k]}`,750,687)}
function placeBase(){const k=cam.z/bcam.z,tx=(bcam.x-cam.x)*cam.z+cssW/2-k*BW/2,ty=(bcam.y-cam.y)*cam.z+cssH/2-k*BH/2;const tf=`translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) scale(${k.toFixed(4)})`;if(tf!==lastTf){lastTf=tf;baseCv.style.transform=tf}}
/* 舞台不可捲動（底圖比畫面大，焦點移動時瀏覽器可能把 overflow:hidden 的舞台捲開，點擊位置就會偏掉） */
stage.addEventListener('scroll',()=>{if(stage.scrollLeft||stage.scrollTop){stage.scrollLeft=0;stage.scrollTop=0}},{passive:true});
const VIG=document.createElement('div');VIG.className='gd-vig';VIG.setAttribute('aria-hidden','true');stage.insertBefore(VIG,cv.nextSibling);
function syncBase(now){const key=Math.round(N*40)+'|'+Math.round(LATE*8)+'|'+BW+'x'+BH;const k=cam.z/bcam.z;
  const hw=BW/2/bcam.z,hh=BH/2/bcam.z,vw=cssW/2/cam.z,vh=cssH/2/cam.z,out=cam.x-vw<bcam.x-hw-1||cam.x+vw>bcam.x+hw+1||cam.y-vh<bcam.y-hh-1||cam.y+vh>bcam.y+hh+1;
  const idle=!gesture&&!camAnim&&now-gestureEnd>140;
  if((key!==baseKey&&(!baseKey||now-baseAt>140))||out||((k<.8||k>1.25)&&now-baseAt>240)||(idle&&Math.abs(k-1)>.015)||(idle&&(Math.abs(cam.x-bcam.x)*cam.z>(BW-cssW)*.38||Math.abs(cam.y-bcam.y)*cam.z>(BH-cssH)*.38))){baseKey=key;baseAt=now;bcam={x:cam.x,y:cam.y,z:cam.z};drawBase()}
  placeBase();const bg=Math.round(N*40)+'|'+Math.round(LATE*8);if(bg!==syncBase.k){syncBase.k=bg;NB=N;LB=LATE;stage.style.background=dn(PAPER2,'#070B1D');document.body.style.background=stage.style.background;
    VIG.style.opacity=(N*.8+LATE*.2).toFixed(3);document.documentElement.classList.toggle('gd-night',N>.55)}}
/* ───── 尺寸、鏡頭、縮放 ───── */
function resize(){cssW=stage.clientWidth||innerWidth;cssH=stage.clientHeight||innerHeight;cv.style.height=cssH+'px';
  dpr=Math.min(LITE?1:COARSE?1.5:2,devicePixelRatio||1);const nw=Math.round(cssW*dpr),nh=Math.round(cssH*dpr);if(cv.width!==nw)cv.width=nw;if(cv.height!==nh)cv.height=nh;
  const M=LITE?1.25:COARSE?1.45:1.35;BW=Math.round(cssW*M);BH=Math.round(cssH*M);bdpr=Math.min(dpr,Math.sqrt((LITE?2.4e6:COARSE?3.6e6:6.5e6)/(BW*BH)));
  baseCv.style.width=BW+'px';baseCv.style.height=BH+'px';const bW=Math.round(BW*bdpr),bH=Math.round(BH*bdpr);if(baseCv.width!==bW||baseCv.height!==bH){baseCv.width=bW;baseCv.height=bH}
  FIT=Math.min(cssW/1060,cssH/740)*.96;ZMIN=FIT*.8;ZMAX=COARSE?3.6:3.2;
  if(!resize.done){resize.done=1;cam.z=Math.max(FIT,Math.min(.62,FIT*1.8));cam.x=CX0;cam.y=CY0}cam.z=clamp(cam.z,ZMIN,ZMAX);clampView();baseKey='';applyCam()}
function clampView(){cam.x=clamp(cam.x,-80,1080);cam.y=clamp(cam.y,-60,760)}
function applyCam(){scale=cam.z;viewW=cssW/cam.z;viewH=cssH/cam.z;camX=cam.x-viewW/2;camY=cam.y-viewH/2}
function camBounds(){return[camX,camX]}
function clampCam(){}
const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
function panelOffset(z){if(!document.body.classList.contains('panel-open'))return[0,0];if(innerWidth>860)return[(mainEl.offsetWidth||460)/2/z,0];return[0,(mainEl.offsetHeight||innerHeight*.6)/2/z]}
function flyTo(x,y,z,dur){z=clamp(z,ZMIN,ZMAX);const off=panelOffset(z);x+=off[0];y+=off[1];if(RM||dur===0){cam.x=x;cam.y=y;cam.z=z;clampView();camAnim=null;gestureEnd=performance.now();return}camAnim={f:{x:cam.x,y:cam.y,z:cam.z},t:{x,y,z},t0:performance.now(),d:dur||900}}
function zoomAt(sx,sy,f){const wx=cam.x+(sx-cssW/2)/cam.z,wy=cam.y+(sy-cssH/2)/cam.z;const z=clamp(cam.z*f,ZMIN,ZMAX);cam.x=wx-(sx-cssW/2)/z;cam.y=wy-(sy-cssH/2)/z;cam.z=z;camAnim=null;clampView()}
function overview(){FOC=null;updFocus();closeSheet();flyTo(CX0,CY0,FIT,900)}
function goTo(vi,scroll){closePanel();const c=P(...DPOS[vi]);setFocus(DPOS[vi][0],DPOS[vi][1],230,SHORT[VALUES[vi].k]);flyTo(c[0],c[1]-10,Math.max(cam.z,FIT*2.1),900);openSheet(vi)}
/* ───── 小劇場：點了才在那一區演出 ───── */
const AUTOZ=()=>Math.max(FIT*1.8,1.4);let AUTO=false;
const inF=(px,py)=>{if(FOC&&Math.hypot(px-FOC.px,py-FOC.py)<FOC.r)return true;if(!AUTO)return false;const p=P(px,py);return visP(p[0],p[1],80)};
function setFocus(px,py,r,name){FOC={px,py,r,name};updFocus()}
function updFocus(){const el=$('foc');if(!el)return;if(FOC){el.hidden=false;$('foc-t').textContent=`小劇場：${FOC.name}`;$('foc-x').hidden=false}else if(AUTO){el.hidden=false;$('foc-t').textContent='放大中，畫面裡的小劇場正在演出';$('foc-x').hidden=true}else el.hidden=true}
function districtAtPlan(px,py){let best=0,bd=1e9;DPOS.forEach((d,i)=>{const dd=Math.hypot(px-d[0],py-d[1]);if(dd<bd){bd=dd;best=i}});return best}
/* ───── 點選與命中 ───── */
const HRp=px=>px/cam.z;
const POI_Z=()=>Math.max(FIT*1.25,.5);
function hit(wx,wy){let best=-1,bd=1e9;const u=UK();VALUES.forEach((v,i)=>{const l=LM[i],inG=inPoly(wx,wy,DGRS[i]),inT=Math.abs(wx-l.tx)<80*u&&Math.abs(wy-l.ly)<16*u;
  if(inG||inT){const d=inT?0:Math.hypot(wx-l.cx,wy-l.cy);if(d<bd){bd=d;best=i}}});return best}
function poiHit(wx,wy){const u=UK();let best=-1;if(cam.z>=POI_Z()){let bd=HRp(24);POIS.forEach((o,i)=>{const d=Math.hypot(wx-o.tp[0],wy-(o.tp[1]-16*u));if(d<bd){bd=d;best=i}});if(best>=0)return best}
  POIS.forEach((o,i)=>{if(best<0&&Math.abs(wx-o.pl[0])<Math.max(14,(o.w||30)/2)&&wy<o.pl[1]+6&&wy>o.pl[1]-o.h)best=i});return best}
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
const SPOT={roof:[548,520,0],house:[300,452,0],light:[518,250,0],garden:[770,530,0],ferris:[230,592,0],tower:[846,236,0],stall:[490,552,0],plaza:[200,196,0],grass:[420,0,92]};
const CATPL=(()=>{const s=CAT_SPOTS[CH]||'';if(!CAT_XY[CH])return null;const k=/阿福伯家/.test(s)?'house':/屋頂|遮雨棚/.test(s)?'roof':/燈塔/.test(s)?'light':/花園/.test(s)?'garden':/摩天輪/.test(s)?'ferris':/勇氣之塔/.test(s)?'tower':/湯圓攤/.test(s)?'stall':/風箏廣場/.test(s)?'plaza':/河堤/.test(s)?'grass':'roof';const a=SPOT[k];return[a[0],k==='grass'?riverY(a[0])+a[2]:a[1],0]})();
const CATP=CATPL?P(...CATPL):null;
function fuPos(){const span=880,u=(T*5)%(span*2),px=60+(u<span?u:span*2-u),py=riverY(px)+64,p=P(px,py);return{x:p[0],y:p[1],dir:u<span?1:-1,px,py}}
function catPos(){if(CATP)return{x:CATP[0],y:CATP[1],px:CATPL[0],py:CATPL[1]};const f=fuPos();return{x:f.x+16*f.dir,y:f.y+4,px:f.px,py:f.py}}
const YUEPL=[462,556],YUPL=[232,566],YUEP=P(...YUEPL),YUP=P(...YUPL),GONGP=P(250,572);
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
/* ───── 街上的人（夜裡也帶著一點手電筒的光） ───── */
function polyLen(pts){let s=0;const L2=[0];for(let i=1;i<pts.length;i++){s+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);L2.push(s)}return{pts,L:L2,len:s}}
function along(path,u){u=((u%path.len)+path.len)%path.len;const L2=path.L;let i=1;while(i<L2.length-1&&L2[i]<u)i++;const a=path.pts[i-1],b=path.pts[i],t=(u-L2[i-1])/((L2[i]-L2[i-1])||1);return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]}
const PATHS=[offR(66),offR(-66),[[0,664],[1000,664]],[[500,44],[500,656]],[[830,44],[830,656]],[[170,44],[170,656]],[[340,44],[340,300]],[[660,410],[660,656]],[[0,44],[1000,44]]].map(polyLen);
const WALK=Array.from({length:LITE?12:28},(_,i)=>({p:i%PATHS.length,u:msr()*1000,sp:(10+msr()*10)*(msr()<.5?-1:1),c:PAL[Math.floor(msr()*6)],ph:msr()*6,s:.9+msr()*.2,pair:msr()<.35}));
function drawWalkers(dt){if(!FOC&&!AUTO)return;for(const w of WALK){w.u+=w.sp*dt;w.ph+=dt*Math.abs(w.sp)*.45;const pa=PATHS[w.p],[px,py]=along(pa,w.u);if(!inF(px,py))continue;const p=P(px,py);if(!vis(p[0],30))continue;
  const q=P(...along(pa,w.u+Math.sign(w.sp))),dir=q[0]>=p[0]?1:-1;if(N>.4)glow(p[0]+dir*6,p[1]-4,10,[255,251,234],.45*N);person(p[0],p[1],sh(w.c,.35),w.ph,true,w.s,dir*.6);
  if(w.pair){const p2=P(...along(pa,w.u-Math.sign(w.sp)*12));person(p2[0],p2[1],sh(PAL[(PAL.indexOf(w.c)+2)%6],.35),w.ph+1,true,w.s*.85,dir*.6)}
  if(WEATHER==='rain'&&!w.pair){ctx.fillStyle=sh(w.c,.2);ctx.beginPath();ctx.arc(p[0],p[1]-26,10,Math.PI,0);ctx.fill();ctx.strokeStyle=sh('#3A3F58',.2);ctx.lineWidth=1;L(p[0],p[1]-26,p[0],p[1]-16)}}}
const CMP_P=[PATHS[0],PATHS[2]];
function drawCompanions(dt){COMPS.forEach((c,i)=>{if(c.u==null){c.u=i?600:200}c.u+=c.dir*c.sp*dt;const pa=CMP_P[i],[px,py]=along(pa,c.u);if(!inF(px,py))return;const p=P(px,py);if(!vis(p[0],40))return;
  const q=P(...along(pa,c.u+c.dir)),d=q[0]>=p[0]?1:-1,x=p[0],y=p[1];
  if(i===0){person(x,y,sh('#9A8A7A',.3),T*2.2,true,1,d*1.3);ctx.fillStyle='#ECECEC';ctx.beginPath();ctx.arc(x+d*1.3,y-22.5,3.4,Math.PI,0);ctx.fill();ctx.strokeStyle=sh('#9A7A58',.3);ctx.lineWidth=1.3;L(x+d*5,y-10,x+d*8,y);
    const v=P(...along(pa,c.u-c.dir*12));person(v[0],v[1],sh('#2FA866',.25),T*2.2+1,true,1,d*.6);ctx.fillStyle=sh('#7CE0A3',.25);ctx.fillRect(v[0]-3,v[1]-18,6,4)}
  else{ctx.strokeStyle=sh('#5A6080',.3);ctx.lineWidth=1.4;C(x,y-4,4);ctx.stroke();ctx.fillStyle=sh('#5A6080',.3);ctx.fillRect(x-5,y-10,10,2);ctx.fillStyle=sh('#9A8A7A',.3);RR(x-3,y-18,6,8,2);ctx.fill();ctx.fillStyle=sh('#EFD2B8',.45);C(x,y-21,3);ctx.fill();ctx.fillStyle='#ECECEC';ctx.beginPath();ctx.arc(x,y-21.5,3.2,Math.PI,0);ctx.fill();
    const v=P(...along(pa,c.u-c.dir*14));person(v[0],v[1],sh('#3FB8A6',.25),T*2.5,true,1,d*.8)}})}
/* ───── 城市本身的動態（一直都在：摩天輪、風箏、燈塔、燈籠、河光、電車） ───── */
const ink=a=>rgba(mixc([74,58,46],[200,190,215],N),a*(1-N*.55));
function neon(col,w,a){const c=R(col);ctx.strokeStyle=rgba(c,.2*a);ctx.lineWidth=w*3.6;ctx.stroke();ctx.strokeStyle=rgba(mixc(c,[255,255,255],.3),.95*a);ctx.lineWidth=w;ctx.stroke()}
const WHC=[170,505],WR=52;
function drawFerris(){if(!visP(WHC[0],WHC[1],80))return;const[x,y]=WHC,a0=RM?0:T*.12,lw=2;ctx.lineCap='round';
  C(x,y,WR);if(N<.97){ctx.strokeStyle=ink(1);ctx.lineWidth=lw;ctx.stroke()}if(N>.03)neon('#F2B33D',1.8,N);
  ctx.beginPath();for(let k=0;k<8;k++){const t=a0+k/8*6.283;ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(t)*WR,y+Math.sin(t)*WR)}if(N<.97){ctx.strokeStyle=ink(.9);ctx.lineWidth=1.2;ctx.stroke()}if(N>.03){ctx.strokeStyle=rgba([242,179,61],.45*N);ctx.lineWidth=.8;ctx.stroke()}
  for(let k=0;k<8;k++){const t=a0+k/8*6.283,gx=x+Math.cos(t)*WR,gy=y+Math.sin(t)*WR,col=['#F2B33D','#E87FAE','#4E9FE0','#3FB8A6'][k%4];
    if(N>.3){glow(gx,gy,12,R(col),.55*N);ctx.fillStyle=k%3?'#FFE3A8':'#FFB3CF';C(gx,gy,3.4);ctx.fill()}else{ctx.fillStyle=sh(col,.4);C(gx,gy,7);ctx.fill();ctx.strokeStyle=ink(1);ctx.lineWidth=1.6;ctx.stroke()}}
  ctx.fillStyle=N>.3?'#FFE3A8':sh('#F2B33D',.4);C(x,y,6);ctx.fill();if(N<.5){ctx.strokeStyle=ink(1);ctx.lineWidth=1.6;ctx.stroke()}}
const KITES=[[130,118,'#4E9FE0'],[198,104,'#F2B33D'],[226,148,'#E87FAE']];
function drawPlaza(){if(!visP(170,150,130))return;const on=inF(170,165);KITES.forEach(([kx0,ky0,col],i)=>{const sx=Math.sin(T*.8+i*2)*(RM?0:5),kx=kx0+sx,ky=ky0+Math.cos(T*.7+i)*(RM?0:3),hx=on?150+i*20:170,hy=on?196:190;
  ctx.strokeStyle=N>.4?rgba([154,184,232],.55):ink(.55);ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(hx,hy-8);ctx.quadraticCurveTo((hx+kx)/2-10,(hy+ky)/2+16,kx,ky+12);ctx.stroke();if(on)person(hx,hy,sh(PAL[(i+3)%6],.3),0,false,.8);
  ctx.beginPath();ctx.moveTo(kx,ky-14);ctx.lineTo(kx+10,ky);ctx.lineTo(kx,ky+12);ctx.lineTo(kx-10,ky);ctx.closePath();
  if(N<.6){ctx.fillStyle=sh(col,.4);ctx.fill();ctx.strokeStyle=ink(1);ctx.lineWidth=1.8;ctx.stroke()}if(N>.03)neon(col,1.5,N);
  ctx.strokeStyle=N>.5?rgba(R(col),.6):sh(col,.4);ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(kx,ky+12);ctx.quadraticCurveTo(kx+5,ky+18,kx,ky+24);ctx.quadraticCurveTo(kx-5,ky+30,kx+1,ky+36);ctx.stroke()})}
const LHP=[500,173];
function drawLighthouse(){if(!visP(LHP[0],LHP[1],140))return;glow(LHP[0],LHP[1],N>.25?34:16,[255,236,170],N>.25?.75*N:.5);ctx.fillStyle=N>.25?'#FFF3C0':'#FFD866';C(LHP[0],LHP[1],4.6);ctx.fill();
  if(N<.6){const a=RM?.4:T*.25;ctx.save();ctx.translate(LHP[0],LHP[1]);ctx.globalAlpha=.32*(1-N/.6);for(const s of[0,Math.PI]){ctx.save();ctx.rotate(a+s);ctx.drawImage(BEAM,0,-12,110,24);ctx.restore()}ctx.restore()}}
function drawBeam(){if(N<.25||CALM&&LITE)return;const a=RM?-.25:T*.22,len=1500;ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.26*Math.min(1,(N-.25)/.4)*(1-.35*LATE);ctx.translate(LHP[0],LHP[1]);ctx.rotate(a);ctx.drawImage(BEAM,0,-len*.11,len,len*.22);ctx.restore()}
function drawTower(){if(!visP(830,150,110))return;const w=RM?0:Math.sin(T*2.4)*2;ctx.beginPath();ctx.moveTo(830,62);ctx.quadraticCurveTo(842,64+w,852,68+w);ctx.lineTo(830,76);ctx.closePath();ctx.fillStyle=sh('#E5553F',.3);ctx.fill();if(N<.9){ctx.strokeStyle=ink(1);ctx.lineWidth=1.4;ctx.stroke()}if(N>.03)neon('#E5553F',1.2,N);
  if(N>.3){glow(830,90,18,[255,120,100],.5*N)}
  if(!inF(830,165))return;const u=(T*.06)%1,lv=u*6,i=Math.floor(lv),f=lv-i,yy=228-i*22-f*22,xx=812+((i%2?1-f:f))*36;person(xx,yy,sh('#E5553F',.3),T*6,true,.7)}
const LANS=[];{const pl=polyLen(ALLEY);for(let i=0;i<=10;i++)LANS.push(along(pl,pl.len*i/10*.96))}
function drawOldStreet(){if(!visP(510,560,150))return;ctx.strokeStyle=N>.4?rgba([240,136,58],.6):ink(.6);ctx.lineWidth=1;ctx.setLineDash([2,3]);ctx.beginPath();LANS.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]-14):ctx.moveTo(p[0],p[1]-14));ctx.stroke();ctx.setLineDash([]);
  LANS.forEach((p,i)=>{const fl=.8+.2*Math.sin(T*3+i*1.7),x=p[0],y=p[1]-14;if(N>.1)glow(x,y+3,13,[255,138,76],.6*N*fl);ctx.fillStyle=N>.1?rgba(mixc([229,85,63],[255,138,76],N)):sh('#E5553F',.3);ctx.beginPath();ctx.ellipse(x,y+3,3.4,4.4,0,0,6.283);ctx.fill();if(N<.5){ctx.strokeStyle=ink(1);ctx.lineWidth=1;ctx.stroke()}});
  if(FK==='dongzhi'||FK==='dragon'){ctx.fillStyle='#D9412E';RR(486,500,34,14,3);ctx.fill();ctx.fillStyle='#FFF3D6';ctx.font=`700 10px ${HAND}`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(FK==='dragon'?'粽子':'湯圓',503,507.5)}}
const CLK=[392,198];
function drawClock(){if(!visP(CLK[0],CLK[1],40))return;const h=hourNow(),a=(h%12)/12*6.283,m=(h%1)*6.283;ctx.strokeStyle=N>.4?'#BFF0E6':'#2E3550';ctx.lineCap='round';ctx.lineWidth=1.3;L(CLK[0],CLK[1],CLK[0]+Math.sin(a)*4,CLK[1]-Math.cos(a)*4);ctx.lineWidth=.9;L(CLK[0],CLK[1],CLK[0]+Math.sin(m)*6,CLK[1]-Math.cos(m)*6);if(N>.3)glow(CLK[0],CLK[1],14,[191,240,230],.35*N)}
const SCR=(()=>{const q=POIS.find(o=>o.id==='quote');return[q.pl[0],q.pl[1]-23]})();
function drawScreen(){const x=SCR[0],y=SCR[1],w=50,hh=24;if(!visP(x,y,80))return;
  if(actOn('match')){ctx.fillStyle='#3E8F4E';ctx.fillRect(x-w/2,y-hh/2,w,hh);ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=.8;ctx.strokeRect(x-w/2+3,y-hh/2+3,w-6,hh-6);L(x,y-hh/2+3,x,y+hh/2-3);
    for(let k=0;k<8;k++){ctx.fillStyle=k<4?'#F2B33D':'#4E9FE0';C(x+Math.sin(T*.7+k*1.9)*(w/2-6),y+Math.cos(T*.9+k*2.3)*(hh/2-5),1.6);ctx.fill()}}
  else if(actOn('movie')){ctx.fillStyle=rgba(mixc([255,170,110],[120,150,230],(Math.sin(T*.3)+1)/2));ctx.fillRect(x-w/2,y-hh/2,w,hh);ctx.fillStyle='rgba(10,10,20,.8)';C(x-8,y+5,3.4);ctx.fill();ctx.fillRect(x-11,y+8,6,4);C(x+8,y+6,3);ctx.fill();ctx.fillRect(x+5,y+8,6,4)}
  else{ctx.fillStyle=N>.4?'#7FA7E0':sh('#8CB4EA',.4);ctx.fillRect(x-w/2,y-hh/2,w,hh);ctx.fillStyle='rgba(255,255,255,.92)';ctx.font=`700 11px ${HAND}`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(['快樂','自由','真實','勇氣','美好','溫暖'][Math.floor(T/6)%6],x,y+1)}
  if(N>.2)glow(x,y,52,[127,167,224],.3*N)}
/* 河面：白天是紙色的小波紋，夜裡是燈光的倒影與日記星星的倒影 */
const RIPS=Array.from({length:90},()=>({x:msr()*2000-500,o:msr()*60-30,ph:msr()*6,w:10+msr()*14}));
function drawRiverFx(){ctx.lineCap='round';const night=N>.45;
  for(const r of RIPS){const x=r.x+(RM?0:Math.sin(T*.5+r.ph)*6),y=riverY(x)+r.o;if(!visP(x,y,20))continue;
    if(night){ctx.fillStyle=`rgba(255,200,119,${(.25+.25*Math.sin(T*1.3+r.ph))*N})`;ctx.fillRect(x,y,r.w*.8,1.4)}
    else{ctx.strokeStyle=`rgba(255,253,247,${.65+.25*Math.sin(T*1.3+r.ph)})`;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+2.5,y-3,x+5,y);ctx.quadraticCurveTo(x+7.5,y+3,x+10,y);ctx.stroke()}}
  if(N>.2){refreshStars();for(const s of myStars){if(!visP(s.x,s.y,20))continue;const tw=.6+.4*Math.sin(T*1.1+s.x*.05);ctx.fillStyle=rgba(mixc(s.c,[255,255,255],.6),.22*N*tw);for(let k=0;k<4;k++)ctx.fillRect(s.x-3+k*.8+Math.sin(T*2+k)*1.2,s.y+7+k*5,6-k*1.4,1.6)}}
  const bu=(T*9)%1100-50,bpy=riverY(bu)+12;if(inF(bu,bpy)&&vis(bu)){ctx.fillStyle=sh('#F1E6D6',.45);ctx.beginPath();ctx.ellipse(bu,bpy,15,6,0,0,6.283);ctx.fill();if(N<.5){ctx.strokeStyle=ink(1);ctx.lineWidth=1.2;ctx.stroke()}person(bu,bpy+2,sh('#4E9FE0',.3),0,false,.7);if(N>.2){glow(bu-10,bpy-8,20,WARM,.6*N);ctx.fillStyle='#FFE3A8';C(bu-10,bpy-8,2);ctx.fill()}}
  if(FK==='dragon'){const du=1050-((T*20)%1150),dpy=riverY(du)-10;if(inF(du,dpy)&&vis(du,100)){ctx.strokeStyle=sh('#D9412E',.4);ctx.lineWidth=7;L(du,dpy,du+70,riverY(du+70)-10);ctx.fillStyle='#F2C14E';C(du-4,dpy-4,3.4);ctx.fill();
    for(let k=0;k<6;k++){const q=du+10+k*10;person(q,riverY(q)-10,sh(PAL[k%6],.3),0,false,.6)}}}}
function drawTram(){const u=(T*40)%2600-600,ok=u>=-60&&u<=1060;TRAIN_X=ok?u:-9999;if(!vis(u,80)||!visP(u,40,40))return;for(let k=0;k<2;k++){const x=u-k*32;ctx.fillStyle=sh('#6FA8DC',.55);RR(x-14,34,28,12,4);ctx.fill();if(N<.6){ctx.strokeStyle=ink(1);ctx.lineWidth=1.2;ctx.stroke()}
  ctx.fillStyle=N>.3?'#FFE3A0':'rgba(255,255,255,.85)';for(let w=0;w<3;w++)ctx.fillRect(x-10+w*8,37,5,3);if(N>.3)glow(x,40,22,[255,227,160],.35*N)}if(N>.3)glow(u+18,40,16,[255,251,234],.6*N)}
/* 今日散步路線上，一個慢慢走的小點 */
const ROUTE_L=polyLen(ROUTE);
function drawRouteWalker(){const u=(T*14)%(ROUTE_L.len+60);if(u>ROUTE_L.len)return;const[x,y]=along(ROUTE_L,u);if(!visP(x,y,20))return;if(N>.3)glow(x,y,12,[255,140,110],.6*N);ctx.fillStyle=N>.3?'#FFB49C':'#C2452D';C(x,y,3);ctx.fill();if(N<.5){ctx.strokeStyle=ink(1);ctx.lineWidth=1;ctx.stroke()}}
/* ───── 粒子（小劇場的一部分：只在演出的那一區產生） ───── */
const FERPL=[205,470],GARPL=[830,520],STALLPL=[470,545],FERP=P(...FERPL),GARP=P(830,520,40),STALLP=P(...STALLPL),WARMP=P(520,540,30);
const FLIES2=Array.from({length:LITE?8:20},()=>({a:msr()*6.28,d:msr()*62,ph:msr()*6}));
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
function drawRain(){if(WEATHER!=='rain')return;const u=UK();ctx.strokeStyle=N>.5?'rgba(200,210,240,.35)':'rgba(120,140,170,.45)';ctx.lineWidth=u;const n=LITE?60:RAIN.length;for(let i=0;i<n;i++){const d=RAIN[i],x=camX+d.fx*viewW,y=camY+((d.fy*viewH+T*d.sp*u)%viewH);L(x,y,x-3*u,y+12*u)}}
/* ───── 市府活動在地圖上（點了那一區才看得到） ───── */
const AP={band:[470,0,-70],call:[500,452],picnic:[800,0,96],meal:[548,548],tea:[536,252],kids:[256,584],friends:[170,165],match:[660,0,58],movie:[660,0,58]};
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
  if(on('call')){const a=[500,404];[[312,450],[620,452],[392,190],[618,206]].forEach((b,i)=>{const cxp=(a[0]+b[0])/2,cyp=Math.min(a[1],b[1])-50;ctx.strokeStyle=N>.4?'rgba(255,226,170,.6)':'rgba(194,69,45,.55)';ctx.lineWidth=1.1;ctx.setLineDash([4,5]);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.quadraticCurveTo(cxp,cyp,b[0],b[1]);ctx.stroke();ctx.setLineDash([]);glow(b[0],b[1],16,WARM,.6);
    const u=(T*.3+i*.25)%1,hx=(1-u)**2*a[0]+2*(1-u)*u*cxp+u*u*b[0],hy=(1-u)**2*a[1]+2*(1-u)*u*cyp+u*u*b[1];ctx.fillStyle='#FF6A6A';ctx.font='13px serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('♥',hx,hy)})}
  if(on('picnic')){const base=AP.picnic[0];[[-50,'#E5553F'],[0,'#4E9FE0'],[50,'#F2B33D']].forEach(([dx,c],k)=>{const px=base+dx,p=P(px,riverY(px)+96);ctx.fillStyle=sh(c,.4,.85);ctx.fillRect(p[0]-14,p[1]-6,28,14);seated(p[0]-6,p[1]+4,sh(PAL[(k*2)%6],.3),.8,1);seated(p[0]+8,p[1]+6,sh(PAL[(k*2+3)%6],.3),.8,-1)})}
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
function tip(x,y,txt){ctx.font=`700 12px ${HAND}`;ctx.textAlign='center';ctx.textBaseline='middle';const w=ctx.measureText(txt).width+18;ctx.fillStyle=N>.45?'rgba(12,18,40,.88)':'rgba(74,58,46,.92)';RR(x-w/2,y-9,w,18,9);ctx.fill();ctx.fillStyle='#FFF8EC';ctx.fillText(txt,x,y+.5)}
function atUK(x,y,fn){const u=UK();ctx.save();ctx.translate(x,y);ctx.scale(u,u);fn();ctx.restore()}
function drawMarks(){MARKS.forEach((m,i)=>{if(!visP(m.x,m.y))return;const p=POLICY[m.pi],hv=i===markHov,pulse=(T*.35+i*.2)%1;atUK(m.x,m.y,()=>{const y=-20;
  ctx.strokeStyle=ink(.8);ctx.lineWidth=1.2;L(0,0,0,y+6);if(pulse<.5){ctx.strokeStyle=rgba(R(p.c),.5*(1-pulse*2));C(0,y,6+pulse*20);ctx.stroke()}
  ctx.fillStyle=p.c;C(0,y,hv?9:7);ctx.fill();ctx.strokeStyle=N>.45?'#FFF':'#4A3A2E';ctx.lineWidth=1.2;ctx.stroke();ctx.fillStyle='#1E1A2E';ctx.font=`900 ${hv?10:8}px "Noto Serif TC",serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(p.g,0,y+.5);
  if(hv)tip(0,y-22,p.name)})})}
function drawSigns(){for(const k of signList()){const a=ACTS[k],x=SIGN_X[k],G0=SIGN_Y[k];if(!visP(x,G0))continue;const st=signState(k),hv=signHov===k,s=hv?1.25:1;atUK(x,G0,()=>{const y=-26;
  ctx.globalAlpha=(st==='done'&&!hv?.45:1)*MAPA;ctx.strokeStyle=ink(1);ctx.lineWidth=1.6;L(0,0,0,y+6);ctx.fillStyle=a.c;ctx.beginPath();ctx.moveTo(0,y-7*s);ctx.lineTo(18*s,y-2*s);ctx.lineTo(0,y+6*s);ctx.closePath();ctx.fill();ctx.strokeStyle=N>.45?'#FFF':'#4A3A2E';ctx.lineWidth=1.1;ctx.stroke();
  ctx.fillStyle='#1E1A2E';ctx.font=`900 ${Math.round(8*s)}px "Noto Serif TC",serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(a.g,6*s,y-.5);ctx.globalAlpha=MAPA;
  if(st==='on'){ctx.fillStyle='#4FD18B';C(-4*s,y-7*s,2.4);ctx.fill()}
  if(hv)tip(0,y-24,`${a.name}・${fmtT(a.from)}–${fmtT(a.to)}・${st==='on'?'進行中':st==='soon'?'還沒開始':'今天已結束'}`)})}}
function drawFlags(){FLAG_X.forEach((x,i)=>{const G0=FLAG_Y[i];if(!visP(x,G0))return;const l=LIFE[i],hv=i===flagHov,s=hv?1.3:1,w=Math.sin(T*2.4+i)*1.6;atUK(x,G0,()=>{const y=-32;
  ctx.strokeStyle=ink(1);ctx.lineWidth=1.3;L(0,0,0,y-2);ctx.fillStyle=l.c;ctx.beginPath();ctx.moveTo(0,y);ctx.quadraticCurveTo(8*s,y+3*s+w,16*s,y+6*s+w);ctx.lineTo(0,y+13*s);ctx.closePath();ctx.fill();ctx.strokeStyle=N>.45?'rgba(255,255,255,.8)':'#4A3A2E';ctx.lineWidth=.8;ctx.stroke();
  ctx.fillStyle='#1E1A2E';ctx.font=`900 ${Math.round(8*s)}px "Noto Serif TC",serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(l.g,5*s,y+6*s);if(hv)tip(6,y-14,`人生的第 ${i+1} 站・${l.name}`)})})}
function drawBubs(){BUB_X.forEach((x,i)=>{const G0=BUB_Y[i];if(!visP(x,G0))return;const f=FINDER[i],col=LIFE[f.st].c,hv=i===bubHov,s=hv?1.3:1,bob=Math.sin(T*1.5+i)*1.2;atUK(x,G0,()=>{const y=-36+bob;
  ctx.strokeStyle=ink(.8);ctx.lineWidth=1.1;L(0,0,0,y+7*s);ctx.fillStyle=N>.45?'#FFFFFF':'#FFFDF7';RR(-9*s,y-6*s,18*s,12*s,5*s);ctx.fill();ctx.strokeStyle=col;ctx.lineWidth=1.2;ctx.stroke();
  ctx.fillStyle=col;for(let q=-1;q<=1;q++){C(q*3.6,y,1.2);ctx.fill()}if(hv)tip(0,y-20,`我現在遇到：${f.q}`)})})}
/* ───── 日記星星：倒映在河面上 ───── */
function refreshStars(){const k=diary.length+':'+diary.map(e=>e.id).join(',').length+':'+(diary.length?diary[diary.length-1].id:'');if(k===starKey)return;starKey=k;
  myStars=diary.map((e,i)=>{const a=hash32(e.id),b=hash32(e.id+'✦'),px=20+(a%10000)/10000*960,py=riverY(px)+((b%10000)/10000-.5)*60,p=P(px,py);return{e,i,x:p[0],y:p[1],c:R(VALUES[e.v].color)}})}
/* ───── 節日 ───── */
function drawFestBack(){if(FK==='xmas'){const x=560,y=470;if(!visP(x,y))return;ctx.fillStyle=sh('#2F7A4A',.45);for(let k=0;k<3;k++){const w=30-k*7,top=y-18-k*15;ctx.beginPath();ctx.moveTo(x,top-16);ctx.lineTo(x+w/2,top+6);ctx.lineTo(x-w/2,top+6);ctx.fill()}
  ctx.fillStyle=sh('#6E4B3A',.4);ctx.fillRect(x-2,y-12,4,12);for(let k=0;k<10;k++){const a=k*2.4,lx=x+Math.sin(a)*(12-k),ly=y-16-k*4;const on=Math.sin(T*3+k)>0;ctx.fillStyle=on?PAL[k%6]:'rgba(255,255,255,.3)';C(lx,ly,1.6);ctx.fill()}ctx.fillStyle='#FFE27A';sparkle(x,y-66,2.6);glow(x,y-66,16,[255,226,122],.6)}}
function drawFestFront(){
  if(FK==='peace'){for(let k=0;k<9;k++){const x=452+k*12,y=462;if(!vis(x))continue;const fl=Math.sin(T*8+k)*.8;ctx.fillStyle='#F4EFE6';ctx.fillRect(x-2,y-8,4,8);glow(x,y-11,13,[255,210,140],.55+.15*N);ctx.fillStyle='#FFD37A';ctx.beginPath();ctx.ellipse(x+fl*.4,y-11,1.6,3,0,0,Math.PI*2);ctx.fill()}}
  if(FK==='midautumn'&&inF(720,riverY(720)+84)){const x=720,y=riverY(720)+84;ctx.fillStyle=sh('#3A3F58',.2);ctx.fillRect(x-12,y-8,24,5);ctx.fillRect(x-9,y-3,2,7);ctx.fillRect(x+7,y-3,2,7);if(N>.2)glow(x,y-8,24,[255,140,60],.5*N);person(x-20,y+6,sh('#4E9FE0',.3),0,false,.9);person(x+20,y+6,sh('#E87FAE',.3),0,false,.85)}}
/* ───── 手寫字的街區標籤與地點（大小不隨縮放改變） ───── */
function drawLabels(){const u=UK(),night=N;ctx.textBaseline='middle';TAKEN=[];
  LM.forEach((l,i)=>{const v=VALUES[i],feat=i===FEATURED,hov=i===hover||i===openVi;if(!visP(l.tx,l.ly,160))return;const s=u*(hov?1.08:1),y=l.ly,col=R(v.color);
    const name=(feat?'★':'')+v.name,sub=cam.z>Math.max(FIT*1.3,1.1)?PLACE[v.k]:'';ctx.font=`700 ${Math.round(22*s)}px ${HAND}`;const nw=ctx.measureText(name).width;ctx.font=`${Math.round(12*s)}px ${HAND}`;const sw=sub?ctx.measureText(sub).width+8*s:0;
    const W=24*s+6*s+nw+sw,x0=l.tx-W/2;TAKEN.push([x0,y-16*s,x0+W,y+16*s]);
    const bx=x0+12*s;C(bx,y,11*s);ctx.fillStyle=v.color;ctx.fill();ctx.lineWidth=1.6*s;ctx.strokeStyle=night>.5?'rgba(255,255,255,.75)':'#4A3A2E';ctx.stroke();if(night>.3)glow(bx,y,22*s,col,.45*night);
    ctx.fillStyle='#fff';ctx.font=`700 ${Math.round(13*s)}px ${HAND}`;ctx.textAlign='center';ctx.fillText(String(i+1),bx,y+1*s);
    ctx.textAlign='left';ctx.font=`700 ${Math.round(22*s)}px ${HAND}`;ctx.lineJoin='round';const tx=x0+30*s;
    if(night<.6){ctx.strokeStyle=rgba(R(PAPER),.92*(1-night/.6));ctx.lineWidth=5*s;ctx.strokeText(name,tx,y+1*s)}if(night>.2){ctx.strokeStyle=rgba(col,.22*night);ctx.lineWidth=6*s;ctx.strokeText(name,tx,y+1*s)}
    ctx.fillStyle=rgba(mixc(mixc(col,[74,58,46],feat||hov?.18:.08),mixc(col,[255,255,255],.25),night));ctx.fillText(name,tx,y+1*s);
    if(sub){ctx.font=`${Math.round(12*s)}px ${HAND}`;const sx=tx+nw+8*s;if(night<.6){ctx.strokeStyle=rgba(R(PAPER),.9*(1-night/.6));ctx.lineWidth=4*s;ctx.strokeText(sub,sx,y+2*s)}ctx.fillStyle=night>.5?'#AEB6D6':'#4A3A2E';ctx.fillText(sub,sx,y+2*s)}
    if(burstAt===i){const a=1-burstT/2.2;ctx.textAlign='center';for(let k=0;k<8;k++){const an=k/8*Math.PI*2,r=(20+burstT*38)*u;ctx.fillStyle=rgba(col,a);ctx.font=`${16*u}px serif`;ctx.fillText('♥',l.tx+Math.cos(an)*r,y+Math.sin(an)*r*.6-burstT*20*u)}}
    ctx.textAlign='center'})}
let TAKEN=[];const hitRect=(a)=>TAKEN.some(b=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1]);
function drawPois(){if(cam.z<POI_Z())return;const u=UK(),showName0=cam.z>Math.max(FIT*1.55,.8),night=N>.45;const order=POIS.map((o,i)=>i).sort((a,b)=>(b===hoverPoi)-(a===hoverPoi));order.forEach(i=>{const o=POIS[i];const[x,y0]=o.tp;if(!visP(x,y0,120))return;const hv=i===hoverPoi,y=y0-16*u;let showName=showName0;
  ctx.strokeStyle=night?'rgba(255,255,255,.5)':'rgba(74,58,46,.5)';ctx.lineWidth=1.2*u;ctx.setLineDash([2*u,3*u]);L(x,y+10*u,x,y0);ctx.setLineDash([]);
  const nm=hv||cam.z>FIT*2.6?o.name:o.name.split('・')[0];ctx.font=`700 ${Math.round(13*u)}px ${HAND}`;const nw0=ctx.measureText(nm).width+30*u,rc=[x-11*u,y-11*u,x-11*u+nw0,y+11*u];if(showName&&!hv&&hitRect(rc))showName=false;TAKEN.push(showName||hv?rc:[x-10*u,y-10*u,x+10*u,y+10*u]);
  if(showName||hv){const w=nw0,h=22*u;ctx.fillStyle=night?'rgba(14,20,44,.88)':'rgba(255,251,242,.97)';RR(x-11*u,y-h/2,w,h,h/2);ctx.fill();ctx.strokeStyle=night?o.c:'#4A3A2E';ctx.lineWidth=1.3*u;ctx.stroke();
    ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillStyle=night?'#FFF':'#4A3A2E';ctx.fillText(nm,x+12*u,y+1*u);ctx.textAlign='center'}
  if(night)glow(x,y,20*u,R(o.c),.5);ctx.fillStyle=o.c;C(x,y,10*u*(hv?1.15:1));ctx.fill();ctx.strokeStyle=night?'#fff':'#4A3A2E';ctx.lineWidth=1.5*u;ctx.stroke();ctx.fillStyle='#fff';ctx.textBaseline='middle';ctx.font=`700 ${Math.round(12*u)}px ${HAND}`;ctx.fillText(o.g,x,y+1*u)})}
function drawResMark(){const now=performance.now(),u=UK();const list=[];if(resHov>=0)list.push(resHov);if(HL&&now<HL.until&&HL.i!==resHov)list.push(HL.i);
  for(const i of list){const p=resPos(i),r=RESIDENTS[i],pulse=Math.sin(now/180);
    if(HL&&HL.i===i&&now<HL.until){ctx.strokeStyle=rgba(R(r.color),.9);ctx.lineWidth=2.5*u;C(p.x,p.y-10,(18+pulse*3)*u);ctx.stroke();ctx.strokeStyle=rgba(R(r.color),.35);ctx.lineWidth=6*u;C(p.x,p.y-10,(25+pulse*4)*u);ctx.stroke()}
    ctx.font=`700 ${Math.round(13*u)}px ${HAND}`;ctx.textAlign='center';ctx.textBaseline='middle';const w=ctx.measureText(r.name).width+18*u,y=p.y-30-18*u;
    ctx.fillStyle=N>.45?'rgba(12,18,40,.86)':'rgba(74,58,46,.9)';RR(p.x-w/2,y-11*u,w,22*u,11*u);ctx.fill();ctx.fillStyle='#FFF8EC';ctx.fillText(r.name,p.x,y+1*u)}}
function drawCompMark(){if(!compHL||performance.now()>compHL.until)return;const p=Math.sin(performance.now()/180),y=SPOT_Y.has(Math.round(compHL.x))?SPOT_Y.get(Math.round(compHL.x)):fuPos().y,u=UK();ctx.strokeStyle=N>.45?'rgba(255,226,150,.95)':'rgba(194,69,45,.9)';ctx.lineWidth=2.5*u;C(compHL.x,y-14,(22+p*4)*u);ctx.stroke();ctx.strokeStyle=N>.45?'rgba(255,226,150,.35)':'rgba(194,69,45,.3)';ctx.lineWidth=6*u;C(compHL.x,y-14,(30+p*5)*u);ctx.stroke()}
function drawFocusRing(){if(!FOC)return;ctx.save();ctx.strokeStyle=N>.45?'rgba(255,230,170,.45)':'rgba(194,69,45,.55)';ctx.lineWidth=2/cam.z;ctx.setLineDash([6/cam.z,6/cam.z]);C(FOC.px,FOC.py,FOC.r);ctx.stroke();ctx.restore()}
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
  <h3>地圖</h3><div class="cm-row"><button type="button" data-act="all">全覽整座城市</button><button type="button" data-act="calm">在河邊坐一下</button><button type="button" class="comp-open">🌱 城市為你多了的東西</button><button type="button" data-act="route">走今日散步路線</button></div>
  <h3>換個樣子看城市</h3><div class="cm-row"><a class="ver-link" href="index.html">切換到天際線城市 →</a><a class="ver-link" href="map.html">切換到街道地圖 →</a><a class="ver-link" href="birthday.html">🎂 生日陪伴：做一張賀卡</a><a class="ver-link" href="moment.html">✈️ 此刻・寄給你</a><a class="ver-link" href="drone.html">✨ 夜空・無人機表演</a> <a class="ver-link" href="band.html">🎺 城市管樂團</a><a class="ver-link" href="remember.html">🕯 寄不出的信</a></div>
  <p class="cm-tip">這是一張手繪夜光地圖：白天是手繪導覽地圖，天黑後街燈一盞盞亮起，變成夜之燈光地圖（可用下方「時光」滑桿看不同時刻）。拖曳可以移動地圖，滾輪或兩指可以縮放；點街區、建築與圓形地標，會打開故事和小劇場。紅色虛線是今日散步路線。</p>
  <p class="cv-credit">烏托邦城市設計：Allan Lo（<a href="https://www.123hi.org" target="_blank" rel="noopener">www.123hi.org</a>）<span>© 2026 Allan Lo 版權所有</span></p>`}
menu.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.go){goTo(+b.dataset.go)}else if(b.dataset.poi){poiGo(+b.dataset.poi)}else if(b.dataset.act==='all'){closePanel();overview()}else if(b.dataset.act==='calm'){closePanel();enterCalm()}
  else if(b.dataset.act==='route'){closePanel();const[x,y]=ROUTE[ROUTE.length-1];setFocus(x,y,200,'今日散步路線・'+SHORT[VALUES[FEATURED].k]);let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;ROUTE.forEach(([a,b])=>{x0=Math.min(x0,a);x1=Math.max(x1,a);y0=Math.min(y0,b);y1=Math.max(y1,b)});flyTo((x0+x1)/2,(y0+y1)/2,Math.min(cssW/(x1-x0+260),cssH/(y1-y0+260)),900)}});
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
  $('hint').textContent='點街區、建築或圓形地標，打開故事與小劇場。紅色虛線是今日散步路線；天黑後，街燈會一盞盞亮起。';}
/* 陪伴地圖的圖例：手機上縮成小按鈕，點一下展開，5 秒後自動收起 */
{const lg=$('map-legend');lg.setAttribute('role','button');lg.tabIndex=0;let tm=0;const small=()=>innerWidth<=860;
  const fold=f=>{lg.classList.toggle('folded',f);lg.setAttribute('aria-expanded',!f);clearTimeout(tm);if(!f&&small())tm=setTimeout(()=>fold(true),5000)};
  lg.addEventListener('click',()=>fold(!lg.classList.contains('folded')));lg.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();lg.click()}});
  $('mapbtn').addEventListener('click',()=>{if(MAPON)fold(false)});if(small())fold(true);addEventListener('resize',()=>{if(!small())fold(false)})}
/* ───── 每一格畫面 ───── */
function drawWorld(dt){
  drawRiverFx();drawTram();drawScreen();drawClock();drawOldStreet();drawFestBack();drawResBack();drawRouteWalker();
  drawFerris();drawPlaza();drawTower();drawLighthouse();drawWalkers(dt);drawCompanions(dt);drawResFront(dt);drawActsFront();drawFestFront();drawParticles();drawPetals();drawMyStars();drawBeam();drawRain();
  if(LATE>0){ctx.fillStyle=`rgba(3,5,14,${(.14*LATE).toFixed(3)})`;ctx.fillRect(camX-4,camY-4,viewW+8,viewH+8)}
  if(!CALM){drawFocusRing();if(MAPA>.01){ctx.globalAlpha=MAPA;drawBubs();drawFlags();drawMarks();drawSigns();ctx.globalAlpha=1}drawLabels();drawPois();drawResMark();drawCompMark()}}
frame.prev=0;
function frame(ts){
  const cap=LITE?48:COARSE?33:0;if(cap&&ts-frame.prev<cap){requestAnimationFrame(frame);return}frame.prev=ts;
  const rdt=clamp(((ts-last)/1000)||0,0,.05);last=ts;try{const dt=rdt*(RM?.3:1);T+=dt;
  const h=hourNow();LATE=h>=23?1:h>=22.5?(h-22.5)/.5:h<4?1:h<4.5?(4.5-h)/.5:0;nightNote();ACT_H=h;actChip();MAPA+=((MAPON?1:0)-MAPA)*Math.min(1,rdt*5);let[st,sb]=skyAt(h);
  if(WEATHER!=='sun'){const k=WEATHER==='rain'?.45:.28;st=mixc(st,[128,138,156],k*(1-nightAt(h)));sb=mixc(sb,[160,168,182],k*(1-nightAt(h)))}
  SKYT=st;SKYB=sb;N=nightAt(h);WIND=.8+.5*Math.sin(T*.13)+(WEATHER==='rain'?.3:0);
  if(clockOverride==null)clockEl.value=h.toFixed(2);
  $('clock-label').textContent=(clockOverride==null?'現在 ':'時光 ')+fmtH(h);
  if(CALM){if(!frame.calm){frame.calm=1;calmPx=clamp(cam.x,120,880);flyTo(calmPx,riverY(calmPx),FIT*1.8,1400)}else if(!camAnim&&!RM){calmPx+=calmDir*5*rdt;if(calmPx>880)calmDir=-1;if(calmPx<120)calmDir=1;cam.x=lerp(cam.x,calmPx,.05);cam.y=lerp(cam.y,riverY(calmPx),.05)}}else frame.calm=0;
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
