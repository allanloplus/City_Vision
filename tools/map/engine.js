/* ═════════ 街道地圖版：等角城市引擎 ═════════
   這一段由 tools/build_map.py 插入 index.html 的程式最後面（同一個作用域）。
   同名的 function 會覆寫天際線版的繪製函式；資料、卡片、日記、信箱等其他程式完全沿用 index.html。
   效能：底圖（地台、街道、房子）畫在 #city-base，只有日夜或尺寸改變時才重畫，平移用 CSS transform；
   #city 每格只清空、重畫畫面內的小東西；不複製整張畫布；觸控裝置解析度上限 1.5 倍；輕量模式 1 倍。 */
const MW=1400,MH=780,IK=.74,IOX=645,IOY=102,IC=.866;
const P=(x,y,z=0)=>[IOX+(x-y)*IC*IK,IOY+(x+y)*.5*IK-z*IK];
const baseCv=$('city-base'),bctx=baseCv.getContext('2d');
let bdpr=1,baseKey='',baseAt=0,lastTx='',skyKey='',STAGE_VIS=true;
try{new IntersectionObserver(es=>{STAGE_VIS=es[0].isIntersecting},{rootMargin:'80px'}).observe(stage)}catch(e){}
const DRX=[176,1306];
const msr=rng(20261130);
const SHC={};
function shd(h,f){const key=h+f;if(SHC[key])return SHC[key];const c=R(h),m=v=>Math.max(0,Math.min(255,Math.round(f>1?v+(255-v)*(f-1):v*f)));return SHC[key]='#'+c.map(v=>m(v).toString(16).padStart(2,'0')).join('')}
function pg(c,pts){c.beginPath();c.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);c.closePath()}
const vis=(x,pad=60)=>x>camX-pad&&x<camX+viewW+pad;
/* 城市平面（1000×700，河由西向東） */
const RIV=[[-30,330],[80,305],[170,318],[260,352],[340,362],[420,348],[500,336],[580,332],[660,348],[740,372],[830,352],[910,318],[1030,326]];
function riverY(x){for(let i=1;i<RIV.length;i++)if(x<=RIV[i][0]){const a=RIV[i-1],b=RIV[i],t=(x-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*t}return 330}
const rivPts=[];for(let x=0;x<=1000;x+=20)rivPts.push([x,riverY(x)]);
const offR=dy=>rivPts.map(([x,y])=>[x,y+dy]);
function ribbon(pts,h){const A=[],B=[];for(let i=0;i<pts.length;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)];let dx=b[0]-a[0],dy=b[1]-a[1];const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;A.push([pts[i][0]-dy*h,pts[i][1]+dx*h]);B.push([pts[i][0]+dy*h,pts[i][1]-dx*h])}return A.concat(B.reverse())}
const DIST={joy:[170,520],free:[170,165],true:[500,205],brave:[830,165],beauty:[830,520],warm:[500,560]};
const DPOS=VALUES.map(v=>DIST[v.k]);
const TAGZ={joy:[170,500,158],free:[170,150,150],true:[500,225,178],brave:[830,165,192],beauty:[830,520,80],warm:[500,548,72]};
const SHORT={joy:'摩天輪公園',free:'風箏廣場',true:'玻璃燈塔',brave:'勇氣之塔',beauty:'社區花園',warm:'老街巷'};
VALUES.forEach((v,i)=>{const t=P(...TAGZ[v.k]),c=P(...DPOS[i]);LM[i].cx=c[0];LM[i].ly=t[1];LM[i].tx=t[0];LM[i].hw=110});
const DGR=VALUES.map((v,i)=>{const[x,y]=DPOS[i],n=y<300;return[[x-140,n?y-140:y-85],[x+140,n?y-140:y-85],[x+140,n?y+85:y+130],[x-140,n?y+85:y+130]]});
const DGRS=DGR.map(q=>q.map(p=>P(...p)));
function inPoly(x,y,pts){let a=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const[xi,yi]=pts[i],[xj,yj]=pts[j];if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))a=!a}return a}
/* 天空範圍：地台以外（含高樓與名牌） */
const ISLAND=[[IOX,IOY-110],[1310,410],[860,790],[170,300]];
const inSky=(x,y)=>!inPoly(x,y,ISLAND);
const SKYSTARS=STARS.map(s=>({x:s.fx*MW,y:s.fy*MH*1.25,r:s.r,ph:s.ph,sp:s.sp})).filter(s=>inSky(s.x,s.y));
/* ───── 靜態底圖：地面 ───── */
const GROUND=[],ITEMS=[];
const tint=(h,k=.6,a=1)=>sh(h,k,a);
function gfill(pts,col,k=.6){const s=pts.map(p=>P(...p));GROUND.push(c=>{c.fillStyle=tint(col,k);pg(c,s);c.fill()})}
{const T0=26,c0=P(0,0),c1=P(1000,0),c2=P(1000,700),c3=P(0,700);
  GROUND.push(c=>{c.fillStyle=tint('#C9A77E',.55);pg(c,[c3,c2,[c2[0],c2[1]+T0],[c3[0],c3[1]+T0]]);c.fill();c.fillStyle=tint('#B08D64',.55);pg(c,[c2,c1,[c1[0],c1[1]+T0],[c2[0],c2[1]+T0]]);c.fill();
    c.fillStyle='rgba(30,40,60,.12)';c.beginPath();c.ellipse(c2[0],c2[1]+T0+16,420,24,0,0,Math.PI*2);c.fill()});
  gfill([[0,0],[1000,0],[1000,700],[0,700]],'#DCEBC6')}
VALUES.forEach((v,i)=>gfill(DGR[i],shd(v.color,1.72)));
gfill(ribbon(rivPts,46),'#A8CCDC');gfill(ribbon(rivPts,37),'#7FB6D8',.68);
const ROADS=[offR(-70),offR(70),[[0,40],[1000,40]],[[0,660],[1000,660]]];
[340,660].forEach(x=>ROADS.push([[x,40],[x,riverY(x)-70]],[[x,riverY(x)+70],[x,660]]));
[170,500,830].forEach(x=>ROADS.push([[x,40],[x,riverY(x)-52]],[[x,riverY(x)+52],[x,660]]));
ROADS.forEach(r=>gfill(ribbon(r,11),'#F4EEE2',.62));
ROADS.slice(0,2).forEach(r=>{const s=r.filter((_,i)=>i%2===0).map(p=>P(...p));GROUND.push(c=>{c.strokeStyle=tint('#E2D6C2',.6);c.lineWidth=1;c.setLineDash([5,7]);c.beginPath();s.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.stroke();c.setLineDash([])})});
/* 河邊步道的護欄與草地點綴 */
for(let i=0;i<120;i++){const x=msr()*1000,y=msr()*700;if(Math.abs(y-riverY(x))<90)continue;const p=P(x,y);GROUND.push(c=>{c.fillStyle=tint('#C4DCA8',.6,.7);c.fillRect(p[0],p[1],3,1.5)})}
/* 橋 */
[170,500,830].forEach(x=>{const y=riverY(x),top=[P(x-11,y-54,6),P(x+11,y-54,6),P(x+11,y+54,6),P(x-11,y+54,6)],side=[P(x+11,y-54,6),P(x+11,y+54,6),P(x+11,y+54,0),P(x+11,y-54,0)];
  GROUND.push(c=>{c.fillStyle=tint('#B79B78');pg(c,side);c.fill();c.fillStyle=tint('#EAD9C0');pg(c,top);c.fill();c.strokeStyle=tint('#C9B08E');c.lineWidth=1;for(let k=-40;k<=40;k+=16){const a=P(x-11,y+k,6),b=P(x+11,y+k,6);c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke()}})});
/* 風箏廣場、花園地面、市府廣場 */
function gEllipse(x,y,r,fill,stroke,dash){const p=P(x,y);GROUND.push(c=>{c.fillStyle=tint(fill);c.beginPath();c.ellipse(p[0],p[1],r*1.2247*IK,r*.7071*IK,0,0,Math.PI*2);c.fill();if(stroke){c.strokeStyle=tint(stroke,.4);c.lineWidth=2;if(dash)c.setLineDash(dash);c.stroke();c.setLineDash([])}})}
gEllipse(170,165,72,'#F7F1E4','#4E9FE0',[6,5]);gEllipse(830,520,80,'#CFE7B8','#E87FAE');gEllipse(500,440,44,'#EEE7DA','#B9C6E0');
for(let i=0;i<70;i++){const a=msr()*6.28,d=10+msr()*66,p=P(830+Math.cos(a)*d,520+Math.sin(a)*d),col=['#E87FAE','#F2B33D','#FFFFFF','#E5553F'][i%4];GROUND.push(c=>{c.fillStyle=tint(col,.5);c.beginPath();c.arc(p[0],p[1],2.3,0,6.283);c.fill()})}
/* ───── 靜態底圖：會依深度排序的立體物件 ───── */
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
    for(const wn of wins){const lit=N>.25&&wn.r<LITF;c.fillStyle=lit?(wn.r<LITF*.2?'#FFE9B8':'#FFD27A'):N>.25?tint('#5A6482',.3):(wn.s?'rgba(255,255,255,.4)':'rgba(255,255,255,.55)');pg(c,wn.q);c.fill()}}}
function addItem(d,fn){ITEMS.push({d,fn})}
function tree(x,y,s=1,col='#8FC27A'){const p=P(x,y);addItem(x+y,c=>{c.fillStyle='rgba(40,60,40,.16)';c.beginPath();c.ellipse(p[0]+4,p[1]+2,11*s*IK*1.2,6*s*IK,0,0,6.283);c.fill();
  c.fillStyle=tint('#8A6A4A');c.fillRect(p[0]-1.2,p[1]-14*s,2.4,14*s);c.fillStyle=tint(col,.55);c.beginPath();c.arc(p[0],p[1]-18*s,9*s,0,6.283);c.fill();c.fillStyle='rgba(255,255,255,.22)';c.beginPath();c.arc(p[0]-3*s,p[1]-21*s,4*s,0,6.283);c.fill()})}
const AVOID=[[170,520,100],[170,165,95],[500,215,70],[830,165,80],[830,520,95],[500,440,58],[500,548,105]];
const ROOFS=['#E8846B','#F2B33D','#7FB6D8','#E87FAE','#8FC9B9','#C98BD8'];
for(let gx=26;gx<970;gx+=52)for(let gy=52;gy<646;gy+=46){
  const x=gx+msr()*6,y=gy+msr()*6,w=26+msr()*10,d=22+msr()*8;
  if([[x,y],[x+w,y],[x,y+d],[x+w,y+d]].some(([a,b])=>Math.abs(b-riverY(a))<86))continue;
  if([0,170,340,500,660,830,1000].some(r=>r>x-14&&r<x+w+14))continue;
  if(y<54||y+d>648)continue;
  if(AVOID.some(([ax,ay,r])=>Math.hypot(x+w/2-ax,y+d/2-ay)<r+12))continue;
  if(msr()<.3){tree(x+12,y+12);continue}
  const tall=msr()<.22,h=tall?40+msr()*42:16+msr()*10;addItem(x+y+w,box(x,y,w,d,h,'#FBF4E8',tall?{}:{roof:9,rc:ROOFS[Math.floor(msr()*6)]}));
}
for(let x=30;x<1000;x+=40){if([170,500,830].some(b=>Math.abs(b-x)<24))continue;tree(x,riverY(x)+90,.8);tree(x+20,riverY(x+20)-90,.8)}
/* 街燈 */
const LAMPS=[];for(let x=40;x<1000;x+=80){LAMPS.push([x,riverY(x)+60],[x+40,riverY(x+40)-60])}
LAMPS.forEach(([x,y])=>{const b=P(x,y),t=P(x,y,24);addItem(x+y,c=>{c.strokeStyle=tint('#6F7689',.4);c.lineWidth=1.4;c.beginPath();c.moveTo(b[0],b[1]);c.lineTo(t[0],t[1]);c.stroke();
  if(N>.15){const g=c.createRadialGradient(t[0],t[1],0,t[0],t[1],16);g.addColorStop(0,`rgba(255,214,140,${.5*N})`);g.addColorStop(1,'rgba(255,214,140,0)');c.fillStyle=g;c.fillRect(t[0]-16,t[1]-16,32,32);
    const g2=c.createRadialGradient(b[0],b[1],0,b[0],b[1],18);g2.addColorStop(0,`rgba(255,214,140,${.28*N})`);g2.addColorStop(1,'rgba(255,214,140,0)');c.fillStyle=g2;c.beginPath();c.ellipse(b[0],b[1],18,9,0,0,6.283);c.fill()}
  c.fillStyle=N>.15?'#FFF1C9':tint('#D6DAE2');c.beginPath();c.arc(t[0],t[1],2,0,6.283);c.fill()})});
/* 地標（不會動的部分） */
{// 真實：玻璃燈塔
  const b=P(500,225),h=120*IK;addItem(500+225+30,c=>{c.fillStyle='rgba(40,60,40,.16)';c.beginPath();c.ellipse(b[0]+4,b[1]+2,22,11,0,0,6.283);c.fill();
    c.fillStyle=tint('#FDFEFF',.5);c.beginPath();c.moveTo(b[0]-12,b[1]);c.lineTo(b[0]-8,b[1]-h);c.lineTo(b[0]+8,b[1]-h);c.lineTo(b[0]+12,b[1]);c.fill();
    c.fillStyle=tint('#DCE9EE',.5);c.beginPath();c.moveTo(b[0],b[1]);c.lineTo(b[0]+12,b[1]);c.lineTo(b[0]+8,b[1]-h);c.lineTo(b[0],b[1]-h);c.fill();
    c.fillStyle=tint('#3FB8A6',.4);c.fillRect(b[0]-11,b[1]-34,22,8);c.fillRect(b[0]-9.5,b[1]-70,19,8);
    c.fillStyle=N>.3?'rgba(255,233,168,.9)':tint('#BFF0E6',.4);c.fillRect(b[0]-10,b[1]-h-18,20,18);c.strokeStyle=tint('#3FB8A6',.4);c.lineWidth=2;c.strokeRect(b[0]-10,b[1]-h-18,20,18);
    c.fillStyle=tint('#3FB8A6',.4);c.beginPath();c.moveTo(b[0]-13,b[1]-h-18);c.lineTo(b[0],b[1]-h-32);c.lineTo(b[0]+13,b[1]-h-18);c.fill();
    c.fillStyle=N>.2?'#FFF6D8':tint('#FFFFFF',.4);c.fillRect(b[0]-4,b[1]-14,8,14)});
  // 勇氣：一層一層的塔
  for(let i=0;i<6;i++){const w=60-i*8;addItem(830+165+40+i*.1,box(830-w/2,165-w/2,w,w,22,i%2?'#F8E1DA':'#F3D2C8',{z:i*22}))}
  // 溫暖：老街房子（兩排）與湯圓攤
  [[405,494],[441,500],[477,490],[513,496],[549,502],[585,494],[410,574],[446,580],[482,576],[540,572],[576,580]].forEach(([x,y],k)=>{const fn=box(x,y,28,22,18,'#FFF3E2',{roof:10,rc:k%3?'#D9734A':'#C8643F'});
    addItem(x+y+30,c=>{fn(c);if(FK==='cny'){const a=P(x+6,y+22,4),b2=P(x+22,y+22,4);c.fillStyle='#D9412E';c.fillRect(a[0]-1,a[1]-12,3,11);c.fillRect(b2[0]-1,b2[1]-12,3,11)}})});
  const st=P(470,545);addItem(470+545+12,c=>{c.fillStyle=tint('#F0883A',.4);c.fillRect(st[0]-15,st[1]-15,30,15);c.fillStyle=tint('#FFF3E2',.4);c.beginPath();c.moveTo(st[0]-18,st[1]-15);c.lineTo(st[0]+18,st[1]-15);c.lineTo(st[0]+14,st[1]-24);c.lineTo(st[0]-14,st[1]-24);c.fill();
    c.fillStyle=tint('#D9412E',.4);for(let k=0;k<4;k++)c.fillRect(st[0]-14+k*8,st[1]-24,4,9)});
  // 美好：花園的樹（依季節換花色）
  [[790,478],[870,478],[790,562],[870,562],[830,452],[760,520],[900,520]].forEach(([x,y],k)=>tree(x,y,1.3,BLOSSOM.c[k%BLOSSOM.c.length]));
  // 市政府
  const hb=box(464,410,72,40,26,'#F1F4FB',{roof:14,rc:'#9FB3DA'}),hf=P(500,430,46);
  addItem(500+430+40,c=>{hb(c);c.strokeStyle=tint('#55607A',.3);c.lineWidth=2;c.beginPath();c.moveTo(hf[0],hf[1]);c.lineTo(hf[0],hf[1]-22);c.stroke();c.fillStyle='#E5553F';c.beginPath();c.moveTo(hf[0],hf[1]-22);c.bezierCurveTo(hf[0]+4,hf[1]-28,hf[0]+12,hf[1]-22,hf[0],hf[1]-13);c.bezierCurveTo(hf[0]-12,hf[1]-22,hf[0]-4,hf[1]-28,hf[0],hf[1]-22);c.fill()});
  // 摩天輪的售票亭、長椅
  addItem(230+470,box(222,462,18,14,14,'#FFE9B0',{roof:6,rc:'#E5553F',noWin:1}));
  // 河上大螢幕的支架
  const sc=P(660,349);addItem(660+349,c=>{c.fillStyle=tint('#2E3550',.2);c.fillRect(sc[0]-2,sc[1]-6,4,12);c.fillRect(sc[0]-34,sc[1]-46,68,40)});
  // 捷運高架（北邊大街）
  const ra=P(0,40,14),rb=P(1000,40,14);GROUND.push(c=>{c.strokeStyle=tint('#B7BFD0',.5);c.lineWidth=3;c.beginPath();c.moveTo(ra[0],ra[1]);c.lineTo(rb[0],rb[1]);c.stroke();for(let x=40;x<1000;x+=120){const a=P(x,40),b2=P(x,40,14);c.lineWidth=2;c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b2[0],b2[1]);c.stroke()}});
}
/* 9. 陪伴你的城市：每一樣東西在地圖上的位置 */
const COMP_AT=[[300,0,82],[420,400],[560,474],[452,474],[700,400],[60,0,80],[380,250],[488,560],[620,604],[740,0,78],[250,122],[604,452]];
const SPOT_Y=new Map();const regSpot=(x,y)=>{SPOT_Y.set(Math.round(x),y);return x};
COMP.forEach((it,i)=>{const a=COMP_AT[i]||[500,450];const py=a.length===3?riverY(a[0])+a[2]:a[1];const p=P(a[0],py);it.x=regSpot(p[0],p[1]);it.y=p[1];it.d=a[0]+py});
COMP.forEach((it,i)=>{if(i<Math.min(VISIT_N,COMP.length))addItem(it.d+.5,c=>compSprite(c,it,i))});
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
/* ───── 底圖繪製（只在日夜、尺寸改變時重畫） ───── */
function drawBase(){const c=bctx;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,baseCv.width,baseCv.height);const k=scale*bdpr;c.setTransform(k,0,0,k,0,0);
  LITF=.78-LATE*.62;c.lineCap='butt';
  try{for(const g of GROUND)g(c);for(const it of ITEMS)it.fn(c)}catch(e){if(!drawBase.w){drawBase.w=1;console.error(e)}}}
function syncBase(now){const key=Math.round(N*40)+'|'+Math.round(LATE*8)+'|'+baseCv.width+'x'+baseCv.height;
  if(key!==baseKey&&(!baseKey||now-baseAt>140||!key.endsWith(baseKey.split('|')[2]))){baseKey=key;baseAt=now;drawBase()}
  const tx=(-camX*scale).toFixed(1);if(tx!==lastTx){lastTx=tx;baseCv.style.transform=`translate3d(${tx}px,0,0)`}
  const sk=SKYT.map(v=>v|0).join(',')+'|'+SKYB.map(v=>v|0).join(',');if(sk!==skyKey){skyKey=sk;stage.style.background=`linear-gradient(180deg,${rgba(SKYT)},${rgba(SKYB)})`}}
/* ───── 尺寸與鏡頭 ───── */
function resize(){
  if(CALM){const r=stage.getBoundingClientRect();cssW=Math.round(r.width)||innerWidth}else cssW=cv.clientWidth||innerWidth;
  const want=cssW*MH/MW,minH=Math.min(460,innerHeight*.64),maxH=Math.max(minH,innerHeight*.82);
  cssH=CALM?Math.round(stage.getBoundingClientRect().height||innerHeight):Math.round(clamp(want,minH,maxH));
  cv.style.height=cssH+'px';
  dpr=Math.min(LITE?1:COARSE?1.5:2,devicePixelRatio||1);
  const nw=Math.round(cssW*dpr),nh=Math.round(cssH*dpr);if(cv.width!==nw)cv.width=nw;if(cv.height!==nh)cv.height=nh;
  scale=cssH/MH;viewW=cssW/scale;
  const bw=MW*scale,bh=MH*scale;bdpr=Math.min(dpr,Math.sqrt((LITE?2.2e6:COARSE?3.2e6:6e6)/(bw*bh)));
  baseCv.style.width=bw.toFixed(1)+'px';baseCv.style.height=bh.toFixed(1)+'px';const bW=Math.round(bw*bdpr),bH=Math.round(bh*bdpr);if(baseCv.width!==bW||baseCv.height!==bH){baseCv.width=bW;baseCv.height=bH}
  baseKey='';lastTx='';clampCam()}
function camBounds(){const w=DRX[1]-DRX[0];return viewW>=w?[(DRX[0]+DRX[1]-viewW)/2,(DRX[0]+DRX[1]-viewW)/2]:[DRX[0],DRX[1]-viewW]}
function goTo(vi,scroll){const[a,b]=camBounds();camTarget=clamp(LM[vi].cx-viewW/2,a,b);openSheet(vi);if(scroll)stage.scrollIntoView({behavior:RM?'auto':'smooth',block:'center'})}
const HR=()=>Math.max(16,20/scale);
function hit(wx,wy){let best=-1,bd=1e9;VALUES.forEach((v,i)=>{const l=LM[i],inG=inPoly(wx,wy,DGRS[i]),inT=Math.abs(wx-l.tx)<64&&Math.abs(wy-l.ly)<24;const lmk=P(...DPOS[i]),inL=Math.abs(wx-lmk[0])<46&&wy<lmk[1]+14&&wy>l.ly;
  if(inG||inT||inL){const d=Math.hypot(wx-l.cx,wy-lmk[1]);if(d<bd){bd=d;best=i}}});return best}
/* ───── 居民 ───── */
const SPOT={roof:[520,500,30],house:[300,440,28],light:[516,240,0],garden:[762,526,0],ferris:[236,474,0],tower:[830,165,134],stall:[490,552,0],plaza:[200,196,0],grass:[420,0,92]};
function catSpot(){const s=CAT_SPOTS[CH]||'';if(!CAT_XY[CH])return null;
  const k=/阿福伯家/.test(s)?'house':/屋頂|遮雨棚/.test(s)?'roof':/燈塔/.test(s)?'light':/花園/.test(s)?'garden':/摩天輪/.test(s)?'ferris':/勇氣之塔/.test(s)?'tower':/湯圓攤/.test(s)?'stall':/風箏廣場/.test(s)?'plaza':/河堤/.test(s)?'grass':'roof';
  const a=SPOT[k];return P(a[0],k==='grass'?riverY(a[0])+a[2]:a[1],k==='grass'?0:a[2])}
const CATP=catSpot();
function fuPos(){const span=880,u=(T*5)%(span*2),px=60+(u<span?u:span*2-u),py=riverY(px)+64,p=P(px,py);return{x:p[0],y:p[1],dir:u<span?1:-1,px,py}}
function catPos(){if(CATP)return{x:CATP[0],y:CATP[1]};const f=fuPos();return{x:f.x+16*f.dir,y:f.y+4}}
const YUEP=P(462,556),YUP=P(232,560),GONGP=P(246,566);
function resPos(i){if(i===0)return catPos();if(i===1)return{x:YUEP[0],y:YUEP[1]};if(i===2)return fuPos();return{x:YUP[0],y:YUP[1]}}
function resHit(wx,wy){let best=-1,bd=HR();for(let i=0;i<RESIDENTS.length;i++){if(i===0&&CAT_HIDDEN)continue;const p=resPos(i),d=Math.hypot(wx-p.x,wy-(p.y-10));if(d<bd){bd=d;best=i}}return best}
function drawResBack(){if(CATP&&!CAT_HIDDEN&&vis(CATP[0])){drawCat(CATP[0],CATP[1]);drawKits(CATP[0],CATP[1])}}
function drawResFront(dt){
  const f=fuPos();if(vis(f.x)){person(f.x,f.y,sh('#5D6B80',.3),T*3,true,1.02,f.dir*1.2);ctx.fillStyle=sh('#E4E4E4',.3);ctx.beginPath();ctx.arc(f.x+f.dir*1.2,f.y-22.5,3.4,Math.PI,0);ctx.fill();
    ctx.strokeStyle=sh('#7A5A40',.3);ctx.lineWidth=1.4;L(f.x+5*f.dir,f.y-11,f.x+8*f.dir,f.y)}
  if(!CATP&&!CAT_HIDDEN){const c=catPos();if(vis(c.x)){drawCat(c.x,c.y);drawKits(c.x,c.y,f.dir)}}
  if(vis(YUEP[0])){const st=Math.sin(T*2)*1.5;person(YUEP[0],YUEP[1],sh('#E87FAE',.3),0,false,1,st);ctx.fillStyle=sh('#FFF8E8',.35);ctx.fillRect(YUEP[0]-3,YUEP[1]-14,6,6);ctx.fillStyle=sh('#9A8A7A',.3);ctx.beginPath();ctx.arc(YUEP[0]+st,YUEP[1]-23,3.4,Math.PI,0);ctx.fill()}
  if(vis(YUP[0])){seated(GONGP[0],GONGP[1],sh('#7A86A6',.3),.95,-1);ctx.fillStyle='#ECECEC';ctx.beginPath();ctx.arc(GONGP[0]-1,GONGP[1]-14.5,3.2,Math.PI,0);ctx.fill();person(YUP[0],YUP[1],sh('#F2B33D',.3),T*2,false,.72,Math.sin(T*1.3))}
  tBubble-=dt;if(tBubble<=0){tBubble=(actOn('kids')?.14:.5)+Math.random()*.5;const kx=actOn('kids')?YUP[0]+Math.random()*60-10:YUP[0]+3;bubbles.push({x:kx,y:YUP[1]-14,r:2.5+Math.random()*4,ph:Math.random()*6,t:0})}
  for(let i=bubbles.length-1;i>=0;i--){const b=bubbles[i];b.t+=dt;b.y-=14*dt;b.x+=(8+Math.sin(T*1.3+b.ph)*10+WIND*6)*dt;if(b.t>5){bubbles.splice(i,1);continue}if(!vis(b.x))continue;
    const a=Math.min(1,b.t*2)*(1-b.t/5);ctx.strokeStyle=`rgba(255,255,255,${.8*a})`;ctx.lineWidth=1;C(b.x,b.y,b.r);ctx.stroke();ctx.fillStyle=`rgba(200,230,255,${.2*a})`;ctx.fill();ctx.fillStyle=`rgba(255,255,255,${.8*a})`;C(b.x-b.r*.35,b.y-b.r*.35,b.r*.22);ctx.fill()}}
/* ───── 走在街上的人 ───── */
function polyLen(pts){let s=0;const L2=[0];for(let i=1;i<pts.length;i++){s+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);L2.push(s)}return{pts,L:L2,len:s}}
function along(path,u){u=((u%path.len)+path.len)%path.len;const L2=path.L;let i=1;while(i<L2.length-1&&L2[i]<u)i++;const a=path.pts[i-1],b=path.pts[i],t=(u-L2[i-1])/((L2[i]-L2[i-1])||1);return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]}
const PATHS=[offR(66),offR(-66),[[0,664],[1000,664]],[[500,44],[500,656]],[[830,44],[830,656]],[[170,44],[170,656]],[[340,44],[340,300]],[[660,410],[660,656]]].map(polyLen);
const WALK=Array.from({length:LITE?8:18},(_,i)=>({p:i%PATHS.length,u:msr()*1000,sp:(10+msr()*10)*(msr()<.5?-1:1),c:PAL[Math.floor(msr()*6)],ph:msr()*6,s:.9+msr()*.2,pair:msr()<.35}));
function drawWalkers(dt){for(const w of WALK){w.u+=w.sp*dt;w.ph+=dt*Math.abs(w.sp)*.45;const pa=PATHS[w.p],[px,py]=along(pa,w.u),p=P(px,py);if(!vis(p[0],30))continue;
  const[qx,qy]=along(pa,w.u+Math.sign(w.sp)),q=P(qx,qy),dir=q[0]>=p[0]?1:-1;person(p[0],p[1],sh(w.c,.35),w.ph,true,w.s,dir*.6);
  if(w.pair){const p2=P(...along(pa,w.u-Math.sign(w.sp)*12));person(p2[0],p2[1],sh(PAL[(PAL.indexOf(w.c)+2)%6],.35),w.ph+1,true,w.s*.85,dir*.6)}
  if(WEATHER==='rain'&&!w.pair){ctx.fillStyle=sh(w.c,.2);ctx.beginPath();ctx.arc(p[0],p[1]-26,10,Math.PI,0);ctx.fill();ctx.strokeStyle=sh('#3A3F58',.2);ctx.lineWidth=1;L(p[0],p[1]-26,p[0],p[1]-16)}}}
const CMP_P=[PATHS[0],PATHS[2]];
function drawCompanions(dt){COMPS.forEach((c,i)=>{if(c.u==null){c.u=i?600:200}c.u+=c.dir*c.sp*dt;const pa=CMP_P[i],[px,py]=along(pa,c.u),p=P(px,py);if(!vis(p[0],40))return;
  const q=P(...along(pa,c.u+c.dir)),d=q[0]>=p[0]?1:-1,x=p[0],y=p[1];
  if(i===0){person(x,y,sh('#9A8A7A',.3),T*2.2,true,1,d*1.3);ctx.fillStyle='#ECECEC';ctx.beginPath();ctx.arc(x+d*1.3,y-22.5,3.4,Math.PI,0);ctx.fill();ctx.strokeStyle=sh('#9A7A58',.3);ctx.lineWidth=1.3;L(x+d*5,y-10,x+d*8,y);
    const v=P(...along(pa,c.u-c.dir*12));person(v[0],v[1],sh('#2FA866',.25),T*2.2+1,true,1,d*.6);ctx.fillStyle=sh('#7CE0A3',.25);ctx.fillRect(v[0]-3,v[1]-18,6,4)}
  else{ctx.strokeStyle=sh('#5A6080',.3);ctx.lineWidth=1.4;C(x,y-4,4);ctx.stroke();ctx.fillStyle=sh('#5A6080',.3);ctx.fillRect(x-5,y-10,10,2);ctx.fillStyle=sh('#9A8A7A',.3);RR(x-3,y-18,6,8,2);ctx.fill();ctx.fillStyle=sh('#EFD2B8',.45);C(x,y-21,3);ctx.fill();ctx.fillStyle='#ECECEC';ctx.beginPath();ctx.arc(x,y-21.5,3.2,Math.PI,0);ctx.fill();
    const v=P(...along(pa,c.u-c.dir*14));person(v[0],v[1],sh('#3FB8A6',.25),T*2.5,true,1,d*.8)}})}
/* ───── 會動的地標 ───── */
const WH0=[170,500],WR=62,WZ=80;
function drawFerris(){const hub=P(WH0[0],WH0[1],WZ);if(!vis(hub[0],90))return;const a0=RM?0:T*.12;
  ctx.strokeStyle=sh('#7A86A6',.4);ctx.lineWidth=3;ctx.lineCap='round';const l1=P(WH0[0]-26,WH0[1]),l2=P(WH0[0]+26,WH0[1]);L(l1[0],l1[1],hub[0],hub[1]);L(l2[0],l2[1],hub[0],hub[1]);
  const pts=[];for(let k=0;k<=48;k++){const t=k/48*6.283;pts.push(P(WH0[0]+Math.cos(t)*WR,WH0[1],WZ+Math.sin(t)*WR))}
  ctx.strokeStyle=sh('#F2B33D',.35);ctx.lineWidth=3.2;ctx.beginPath();pts.forEach((p,k)=>k?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.stroke();
  for(let k=0;k<10;k++){const t=a0+k/10*6.283,p=P(WH0[0]+Math.cos(t)*WR,WH0[1],WZ+Math.sin(t)*WR);ctx.strokeStyle=sh('#F2B33D',.35,.7);ctx.lineWidth=1.1;L(hub[0],hub[1],p[0],p[1]);
    ctx.fillStyle=sh(['#E5553F','#4E9FE0','#E87FAE','#3FB8A6','#F0883A'][k%5],.35);RR(p[0]-5,p[1],10,9,3);ctx.fill();if(N>.3){glow(p[0],p[1]+4,10,WARM,.5*N);ctx.fillStyle='#FFF1B0';C(p[0],p[1]+4,1.6);ctx.fill()}}
  ctx.fillStyle=sh('#F2B33D',.3);C(hub[0],hub[1],6);ctx.fill()}
const LHP=P(500,225,129);
function drawLighthouse(){if(!vis(LHP[0],300))return;if(N>.25){const a=T*.5,dx=Math.cos(a),dy=Math.sin(a)*.5;ctx.save();ctx.globalAlpha=.32*N;const g=ctx.createLinearGradient(LHP[0],LHP[1],LHP[0]+dx*300,LHP[1]+dy*300);g.addColorStop(0,'rgba(255,240,190,1)');g.addColorStop(1,'rgba(255,240,190,0)');ctx.fillStyle=g;
  ctx.beginPath();ctx.moveTo(LHP[0],LHP[1]);ctx.lineTo(LHP[0]+dx*300-dy*60,LHP[1]+dy*300+dx*30);ctx.lineTo(LHP[0]+dx*300+dy*60,LHP[1]+dy*300-dx*30);ctx.fill();ctx.restore();glow(LHP[0],LHP[1],34,[255,236,170],.7*N)}
  ctx.fillStyle=N>.25?'#FFF3C0':sh('#FFD866',.3);C(LHP[0],LHP[1],4.5);ctx.fill()}
const TWB=[830,165];
function drawTower(){const top=P(TWB[0],TWB[1],132);if(!vis(top[0],60))return;const w=Math.sin(T*2.4)*2;ctx.strokeStyle=sh('#55607A',.3);ctx.lineWidth=2;L(top[0],top[1],top[0],top[1]-26);ctx.fillStyle=sh('#E5553F',.3);ctx.beginPath();ctx.moveTo(top[0],top[1]-26);ctx.quadraticCurveTo(top[0]+10,top[1]-24+w,top[0]+20,top[1]-20+w);ctx.lineTo(top[0],top[1]-14);ctx.fill();
  // 一步一步往上爬的人
  const u=(T*.08)%1,lv=u*6,i=Math.floor(lv),f=lv-i,wd=(60-i*8)/2,ang=f*6.283,cx=TWB[0]+Math.cos(ang)*wd*.9,cy=TWB[1]+Math.sin(ang)*wd*.9,p=P(cx,cy,(i+1)*22);if(Math.sin(ang)>-.3)person(p[0],p[1],sh('#E5553F',.3),T*6,true,.7)}
function drawPlaza(){const c0=P(170,165);if(!vis(c0[0],120))return;[[130,120,'#4E9FE0',96],[212,140,'#F2B33D',118],[160,205,'#E87FAE',84]].forEach(([x,y,col,z],i)=>{const g=P(x+30,y+30),sx=Math.sin(T*.8+i*2)*8,k=P(x,y,z);const kx=k[0]+sx,ky=k[1]+Math.cos(T*.7+i)*4;
  ctx.strokeStyle=sh('#55607A',.3,.6);ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(g[0],g[1]-10);ctx.quadraticCurveTo(g[0]+16,(g[1]+ky)/2,kx,ky+12);ctx.stroke();person(g[0],g[1],sh(PAL[(i+3)%6],.3),0,false,.8);
  ctx.fillStyle=sh(col,.3);ctx.beginPath();ctx.moveTo(kx,ky-12);ctx.lineTo(kx+11,ky);ctx.lineTo(kx,ky+13);ctx.lineTo(kx-11,ky);ctx.fill();ctx.strokeStyle='rgba(255,255,255,.8)';ctx.lineWidth=1.2;ctx.stroke();
  ctx.strokeStyle=sh(col,.3);ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(kx,ky+13);ctx.quadraticCurveTo(kx+6+sx*.3,ky+20,kx,ky+27);ctx.quadraticCurveTo(kx-6,ky+33,kx+1,ky+39);ctx.stroke()})}
const LANS=[];{const a=[418,522],b=[600,546];for(let i=0;i<=8;i++){const t=i/8;LANS.push(P(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,26-Math.sin(Math.PI*t)*6))}}
function drawOldStreet(){const st=P(470,545);if(!vis(st[0],150))return;ctx.strokeStyle=sh('#7A5A48',.3,.8);ctx.lineWidth=1;ctx.beginPath();LANS.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.stroke();
  LANS.forEach((p,i)=>{const fl=.8+.2*Math.sin(T*3+i*1.7);if(N>.1)glow(p[0],p[1]+4,14,[255,150,90],.55*N*fl);ctx.fillStyle=N>.1?'#FF7A4C':sh('#E5553F',.3);ctx.beginPath();ctx.ellipse(p[0],p[1]+4,3.6,4.6,0,0,6.283);ctx.fill()});
  if(FK==='dongzhi'||FK==='dragon'){ctx.fillStyle='#D9412E';RR(st[0]+12,st[1]-40,34,14,3);ctx.fill();ctx.fillStyle='#FFF3D6';ctx.font='700 10px "Huninn",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(FK==='dragon'?'粽子':'湯圓',st[0]+29,st[1]-32.5)}}
const SCR=P(660,349);
function drawScreen(){const x=SCR[0],y=SCR[1]-26,w=60,hh=34;if(!vis(x,80))return;
  if(actOn('match')){ctx.fillStyle='#3E8F4E';ctx.fillRect(x-w/2,y-hh/2,w,hh);ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=.8;ctx.strokeRect(x-w/2+3,y-hh/2+3,w-6,hh-6);L(x,y-hh/2+3,x,y+hh/2-3);
    for(let k=0;k<8;k++){ctx.fillStyle=k<4?'#F2B33D':'#4E9FE0';C(x+Math.sin(T*.7+k*1.9)*(w/2-6),y+Math.cos(T*.9+k*2.3)*(hh/2-5),1.6);ctx.fill()}}
  else if(actOn('movie')){const g=ctx.createLinearGradient(x-w/2,y-hh/2,x+w/2,y+hh/2);const ph=(Math.sin(T*.3)+1)/2;g.addColorStop(0,rgba(mixc([255,170,110],[120,150,230],ph)));g.addColorStop(1,rgba(mixc([90,60,140],[30,40,90],ph)));ctx.fillStyle=g;ctx.fillRect(x-w/2,y-hh/2,w,hh);
    ctx.fillStyle='rgba(10,10,20,.8)';C(x-8,y+6,4);ctx.fill();ctx.fillRect(x-11,y+9,7,8);C(x+8,y+7,3.6);ctx.fill();ctx.fillRect(x+5,y+10,6,7)}
  else{ctx.fillStyle=sh('#8CB4EA',.45);ctx.fillRect(x-w/2,y-hh/2,w,hh);ctx.fillStyle=sh('#FFFFFF',.5,.85);ctx.font='12px "Huninn",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(['快樂','自由','真實','勇氣','美好','溫暖'][Math.floor(T/6)%6],x,y+1)}
  if(N>.2)glow(x,y,60,[170,200,255],.25*N)}
const RIPS=Array.from({length:40},()=>({x:msr()*1000,o:msr()*50-25,ph:msr()*6,w:10+msr()*16}));
function drawRiverFx(){ctx.lineWidth=1.3;ctx.lineCap='round';for(const r of RIPS){const x=r.x+Math.sin(T*.5+r.ph)*8,a=P(x,riverY(x)+r.o),b=P(x+r.w,riverY(x+r.w)+r.o);if(!vis(a[0],20))continue;ctx.strokeStyle=N>.4?`rgba(255,220,160,${.25+.2*Math.sin(T*1.3+r.ph)})`:`rgba(240,250,255,${.45+.3*Math.sin(T*1.3+r.ph)})`;L(a[0],a[1],b[0],b[1])}
  // 小船
  const bu=(T*9)%1100-50,bp=P(bu,riverY(bu)+12);if(vis(bp[0])){ctx.fillStyle=sh('#F1E6D6',.45);ctx.beginPath();ctx.moveTo(bp[0]-14,bp[1]-6);ctx.lineTo(bp[0]+14,bp[1]+2);ctx.lineTo(bp[0]+8,bp[1]+7);ctx.lineTo(bp[0]-16,bp[1]-1);ctx.fill();person(bp[0],bp[1],sh('#4E9FE0',.3),0,false,.7);if(N>.2){glow(bp[0]-10,bp[1]-10,20,WARM,.6*N);ctx.fillStyle='#FFE3A8';C(bp[0]-10,bp[1]-10,2);ctx.fill()}}
  if(FK==='dragon'){const du=1050-((T*20)%1150),dp=P(du,riverY(du)-10);if(vis(dp[0],100)){const e=P(du+70,riverY(du+70)-10);ctx.strokeStyle=sh('#D9412E',.4);ctx.lineWidth=6;L(dp[0],dp[1],e[0],e[1]);ctx.fillStyle='#F2C14E';C(dp[0]-4,dp[1]-6,3);ctx.fill();
    for(let k=0;k<6;k++){const q=P(du+10+k*10,riverY(du+10+k*10)-10);person(q[0],q[1],sh(PAL[k%6],.3),0,false,.6)}}}}
const TRAM=polyLen([[-60,40],[1060,40]]);
function drawTram(){const u=(T*40)%2600-400,ok=u>=-60&&u<=1060;TRAIN_X=ok?P(u,40,14)[0]:-9999;if(!ok)return;for(let k=0;k<2;k++){const x=u-k*30;if(x<-40||x>1040)continue;const a=P(x,40-6,14),b=P(x+26,40-6,14),c=P(x+26,40+6,14),d=P(x,40+6,14),hgt=11;
  ctx.fillStyle=sh('#6FA8DC',.45);ctx.beginPath();ctx.moveTo(d[0],d[1]);ctx.lineTo(c[0],c[1]);ctx.lineTo(c[0],c[1]-hgt);ctx.lineTo(d[0],d[1]-hgt);ctx.fill();ctx.fillStyle=sh('#9CC6EC',.45);ctx.beginPath();ctx.moveTo(a[0],a[1]-hgt);ctx.lineTo(b[0],b[1]-hgt);ctx.lineTo(c[0],c[1]-hgt);ctx.lineTo(d[0],d[1]-hgt);ctx.fill();
  ctx.fillStyle=N>.3?'#FFE3A0':'rgba(255,255,255,.8)';for(let w=0;w<3;w++){const p=P(x+4+w*8,40+6,14);ctx.fillRect(p[0],p[1]-8,4,3)}}}
/* ───── 天空 ───── */
const CLOUD2=CLOUDS.map((c,i)=>({x:c.fx*MW,y:30+((c.y-40)/170)*260,s:c.s,sp:c.sp}));
function drawSkyFx(h){if(N>.02){for(const s of SKYSTARS){if(!vis(s.x,4))continue;const a=N*(.45+.55*Math.sin(T*s.sp+s.ph));if(a<=0)continue;ctx.fillStyle=`rgba(255,250,235,${a})`;ctx.fillRect(s.x,s.y,s.r,s.r)}}
  if(h>=5.6&&h<=18.6){const p=(h-5.6)/13,x=1080+p*220,y=230-Math.sin(Math.PI*p)*170;if(vis(x,80)){glow(x,y,110,[255,220,160],.45*(WEATHER==='sun'?1:.5));ctx.fillStyle=rgba(mixc([255,246,214],[255,170,110],Math.abs(p-.5)*1.6));C(x,y,24);ctx.fill()}}
  else{const p=((h-18.6+24)%24)/11,x=90+clamp(p,0,1)*240,y=200-Math.sin(Math.PI*clamp(p,0,1))*120;const mr=FK==='midautumn'?34:20;if(vis(x,90)){glow(x,y,mr*4.5,[200,215,255],FK==='midautumn'?.42:.25);ctx.fillStyle='#F3F1E4';C(x,y,mr);ctx.fill();ctx.fillStyle='rgba(180,180,170,.35)';C(x-6,y-4,4);ctx.fill();C(x+5,y+6,3);ctx.fill()}}
  if(FK==='qixi'&&N>.3){const a={x:camX+viewW*.25,y:70},b={x:camX+viewW*.75,y:64};for(const s of[a,b]){glow(s.x,s.y,24,[220,230,255],.7*N);ctx.fillStyle='#FFF';sparkle(s.x,s.y,3.5)}ctx.strokeStyle=`rgba(255,255,255,${.25*N})`;ctx.lineWidth=1.2;ctx.setLineDash([3,6]);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.quadraticCurveTo((a.x+b.x)/2,30,b.x,b.y);ctx.stroke();ctx.setLineDash([])}}
function drawClouds2(dt){const a=(1-N*.92)*(WEATHER==='sun'?.75:.95);if(a<.05)return;for(const c of CLOUD2){c.x+=c.sp*WIND*dt;if(c.x>MW+120)c.x=-120;if(!vis(c.x,120))continue;ctx.fillStyle=`rgba(255,255,255,${a*.8})`;const s=c.s*1.1;for(const[dx,dy,r]of[[0,0,22],[22,4,17],[-22,5,16],[10,-10,16]]){C(c.x+dx*s,c.y+dy*s,r*s);ctx.fill()}}}
/* ───── 粒子：氣球、花瓣、蒸氣、鳥、煙火、天燈 ───── */
const FERP=P(205,470),GARP=P(830,520,40),STALLP=P(470,545),WARMP=P(520,540,30);
const FLIES2=Array.from({length:LITE?8:20},()=>({a:msr()*6.28,d:msr()*70,ph:msr()*6}));
function updateParticles(dt){
  tBalloon-=dt;if(tBalloon<=0){tBalloon=2.6+Math.random()*2;balloons.push({x:FERP[0]+Math.random()*40-20,y:FERP[1]-20,c:PAL[Math.floor(Math.random()*6)],ph:Math.random()*6})}
  for(let i=balloons.length-1;i>=0;i--){const b=balloons[i];b.y-=24*dt;b.x+=(Math.sin(T*.9+b.ph)*8+WIND*10)*dt;if(b.y<-30)balloons.splice(i,1)}
  if(!LITE){tPetal-=dt;if(tPetal<=0){tPetal=.22;petals.push({x:GARP[0]+Math.random()*120-60,y:GARP[1]-Math.random()*30,y0:GARP[1]+30,r:Math.random()*6,vr:(Math.random()-.5)*4,ph:Math.random()*6})}}
  for(let i=petals.length-1;i>=0;i--){const p=petals[i];p.x+=(10+WIND*14+Math.sin(T*1.5+p.ph)*8)*dt;p.y+=(12+Math.sin(T*2+p.ph)*6)*dt;p.r+=p.vr*dt;if(p.y>p.y0+30)petals.splice(i,1)}
  tSteam-=dt;if(tSteam<=0){tSteam=.18;steam.push({x:STALLP[0]+Math.random()*8-4,y:STALLP[1]-26,a:.5,r:3,ph:Math.random()*6})}
  for(let i=steam.length-1;i>=0;i--){const s=steam[i];s.y-=16*dt;s.x+=Math.sin(T*2+s.ph)*6*dt+WIND*4*dt;s.r+=5*dt;s.a-=.24*dt;if(s.a<=0)steam.splice(i,1)}
  tFlock-=dt;if(tFlock<=0){tFlock=14+Math.random()*10;flocks.push({x:camX-80,y:60+Math.random()*120,sp:46+Math.random()*20,n:5+Math.floor(Math.random()*5),ph:Math.random()*6})}
  for(let i=flocks.length-1;i>=0;i--){const f=flocks[i];f.x+=f.sp*dt;f.y+=Math.sin(T*.7+f.ph)*4*dt;if(f.x>camX+viewW+160||f.x>MW+400)flocks.splice(i,1)}
  if(N>.7){tNight-=dt;if(tNight<=0){if(NIGHT_EVENT==='fireworks'){tNight=2.4+Math.random()*3;const side=Math.random()<.5,x=side?40+Math.random()*300:1100+Math.random()*260,y=60+Math.random()*150,c=R(PAL[Math.floor(Math.random()*6)]);for(let k=0;k<(LITE?24:46);k++){const a=k/46*Math.PI*2,v=46+Math.random()*46;sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,c,life:1.6})}}
    else{tNight=FK==='lantern'?.7+Math.random()*1.2:5+Math.random()*5;lanterns.push({x:WARMP[0]+Math.random()*80-40,y:WARMP[1],ph:Math.random()*6,m:1})}}}
  for(let i=sparks.length-1;i>=0;i--){const s=sparks[i];s.x+=s.vx*dt;s.y+=s.vy*dt;s.vy+=34*dt;s.vx*=.985;s.life-=dt;if(s.life<=0)sparks.splice(i,1)}
  for(let i=lanterns.length-1;i>=0;i--){const l=lanterns[i];if(!l.m){l.m=1;l.x=WARMP[0]+Math.random()*60-30;l.y=WARMP[1]}l.y-=13*dt;l.x+=(Math.sin(T*.5+l.ph)*4+WIND*6)*dt;if(l.y<-40)lanterns.splice(i,1)}
  if(burstAt>=0){burstT+=dt;if(burstT>2.2)burstAt=-1}}
function drawParticles(){
  for(const b of balloons){if(!vis(b.x,20))continue;ctx.strokeStyle='rgba(120,120,140,.5)';ctx.lineWidth=.8;L(b.x,b.y+11,b.x+Math.sin(T*2+b.ph)*3,b.y+30);ctx.fillStyle=sh(b.c,.3);ctx.beginPath();ctx.ellipse(b.x,b.y,8,10.5,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='rgba(255,255,255,.45)';C(b.x-3,b.y-4,2.2);ctx.fill()}
  for(const s of steam){ctx.fillStyle=`rgba(255,255,255,${s.a*(.6+N*.3)})`;C(s.x,s.y,s.r);ctx.fill()}
  ctx.strokeStyle=N>.5?'rgba(230,235,250,.7)':'rgba(40,46,70,.7)';ctx.lineWidth=1.5;ctx.lineCap='round';
  for(const f of flocks)for(let k=0;k<f.n;k++){const row=Math.ceil(k/2),side=k%2?1:-1,x=f.x-row*16,y=f.y+side*row*10,w=Math.sin(T*8+k)*4;ctx.beginPath();ctx.moveTo(x-7,y-w);ctx.quadraticCurveTo(x-3,y-2,x,y);ctx.quadraticCurveTo(x+3,y-2,x+7,y-w);ctx.stroke()}
  if(N>.1&&vis(GARP[0],120)){for(const f of FLIES2){const a=N*(.3+.7*Math.max(0,Math.sin(T*1.7+f.ph))),p=P(830+Math.cos(f.a+T*.05)*f.d,520+Math.sin(f.a+T*.05)*f.d,8+Math.sin(T+f.ph)*6);glow(p[0],p[1],7,[220,255,150],a*.6);ctx.fillStyle=`rgba(240,255,190,${a})`;C(p[0],p[1],1.2);ctx.fill()}}
  ctx.save();ctx.globalCompositeOperation='lighter';for(const s of sparks){ctx.fillStyle=rgba(s.c,Math.min(1,s.life));C(s.x,s.y,1.8);ctx.fill()}ctx.restore();
  for(const l of lanterns){if(!vis(l.x,40))continue;glow(l.x,l.y,34,[255,170,90],.55);ctx.fillStyle='#FFD38A';ctx.beginPath();ctx.moveTo(l.x-6,l.y-9);ctx.lineTo(l.x+6,l.y-9);ctx.lineTo(l.x+4.5,l.y+8);ctx.lineTo(l.x-4.5,l.y+8);ctx.fill()}}
function drawPetals(){ctx.fillStyle=sh(BLOSSOM.petal,.35,.9);for(const p of petals){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.r);ctx.beginPath();ctx.ellipse(0,0,3.2,1.8,0,0,Math.PI*2);ctx.fill();ctx.restore()}}
function drawRain(){if(WEATHER!=='rain')return;ctx.strokeStyle=N>.5?'rgba(200,210,240,.35)':'rgba(255,255,255,.5)';ctx.lineWidth=1;const n=LITE?60:RAIN.length;for(let i=0;i<n;i++){const d=RAIN[i],x=camX+d.fx*viewW,y=(d.fy*MH+T*d.sp)%MH;L(x,y,x-3,y+12)}}
/* ───── 市府活動在地圖上 ───── */
const AP={call:[500,432],picnic:[800,0,96],meal:[548,548],tea:[532,248],kids:[256,580],friends:[170,165],match:[660,0,56],movie:[660,0,56]};
const apt=k=>{const a=AP[k];return a.length===3?P(a[0],riverY(a[0])+a[2]):P(a[0],a[1])};
Object.keys(ACT_LOC).forEach(k=>{const L0=ACT_LOC[k];if(k==='walk'){L0.x=()=>fuPos().x;return}if(k==='run'){L0.x=()=>{const p=P(...along(PATHS[1],T*60));return p[0]};return}const p=apt(k);L0.x=regSpot(p[0],p[1]);L0.hw=46;L0.y0=p[1]-60;L0.y1=p[1]+20});
function actHit(wx,wy){for(const k of Object.keys(ACTS)){if(!actOn(k))continue;let x,y;if(k==='walk'){const f=fuPos();x=f.x-f.dir*40;y=f.y}else if(k==='run')continue;else{const p=apt(k);x=p[0];y=p[1]}if(Math.abs(wx-x)<Math.max(46,30/scale)&&wy>y-60&&wy<y+22)return k}return null}
function tableAt(x,y,lan){if(lan||N>.3){const p0=[x-62,y-30],p1=[x+62,y-30];ctx.strokeStyle=sh('#3A3F58',.2,.6);ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(...p0);ctx.quadraticCurveTo(x,y-16,...p1);ctx.stroke();
    for(let k=1;k<6;k++){const t=k/6,lx=(1-t)**2*p0[0]+2*(1-t)*t*x+t*t*p1[0],ly=(1-t)**2*p0[1]+2*(1-t)*t*(y-16)+t*t*p1[1];if(N>.1)glow(lx,ly+5,18,WARM,.55*N);ctx.fillStyle=N>.1?'#FFD38A':sh('#F2C14E',.3);C(lx,ly+5,3);ctx.fill()}}
  for(let k=0;k<6;k++)seated(x-50+k*20,y-2,sh(PAL[(k+1)%6],.3),.85,Math.sin(T*.8+k)*1.2);ctx.fillStyle=sh('#8A6A52',.5);ctx.fillRect(x-60,y-2,120,4);ctx.fillRect(x-56,y+2,3,8);ctx.fillRect(x+53,y+2,3,8);
  for(let k=0;k<6;k++){ctx.fillStyle=sh('#FFF8E8',.4);ctx.beginPath();ctx.ellipse(x-50+k*20,y-3,5,1.8,0,0,Math.PI*2);ctx.fill();if(k%2===0){ctx.fillStyle='rgba(255,255,255,.4)';C(x-50+k*20,y-9-((T*12+k*7)%10),1.6+((T*12+k*7)%10)*.15);ctx.fill()}}
  for(let k=0;k<6;k++)seated(x-40+k*16,y+16,sh(PAL[(k+4)%6],.3),.85,Math.sin(T*.7+k)*1.2)}
function drawActsFront(){
  if(actOn('walk')){const f=fuPos();for(let k=0;k<5;k++){const px=f.px-f.dir*(18+k*13),p=P(px,riverY(px)+64+(k%2)*6);if(vis(p[0]))person(p[0],p[1],sh(PAL[(k+2)%6],.3),T*3+k,true,.9+(k%2)*.12,f.dir*.8)}}
  if(actOn('meal')){const p=apt('meal');if(vis(p[0],80))tableAt(p[0],p[1],false)}
  if(actOn('friends')){const p=apt('friends');if(vis(p[0],80))tableAt(p[0],p[1]+10,true)}
  if(actOn('kids')){const p=apt('kids');if(vis(p[0],80))for(let k=0;k<5;k++)person(p[0]-30+k*16+Math.sin(T*1.6+k)*6,p[1]+(k%2)*6,sh(PAL[k%6],.3),T*6+k,true,.66)}
  if(actOn('run'))for(let k=0;k<7;k++){const p=P(...along(PATHS[1],T*60+k*34));if(!vis(p[0]))continue;person(p[0],p[1],sh(PAL[k%6],.3),T*15+k,true,1,1.3);if(N>.2)glow(p[0]+2,p[1]-14,14,[255,250,220],.55*N)}
  if(actOn('tea')){const[x,y]=apt('tea');if(vis(x)){if(N>.1)glow(x,y-10,44,WARM,.5*N);ctx.fillStyle=sh('#8A6A52',.4);ctx.fillRect(x-12,y-10,24,3);ctx.fillRect(x-1.5,y-7,3,7);seated(x-18,y+2,sh('#E87FAE',.3),.8,1);seated(x+18,y+2,sh('#4E9FE0',.3),.8,-1);
    for(const dx of[-5,5]){ctx.fillStyle='#FFF8E8';ctx.fillRect(x+dx-2,y-14,4,4);const ph=(T*.5+dx*.1)%1;ctx.fillStyle=`rgba(255,255,255,${.5*(1-ph)})`;C(x+dx,y-18-ph*10,1.6);ctx.fill()}}}
  if(actOn('call')){const a=P(500,430,40);if(vis(a[0],200)){const tg=[P(330,470,30),P(640,500,30),P(390,250,40),P(700,230,40)];tg.forEach((b,i)=>{const cxp=(a[0]+b[0])/2,cyp=Math.min(a[1],b[1])-50;ctx.strokeStyle='rgba(255,226,170,.55)';ctx.lineWidth=1.1;ctx.setLineDash([4,5]);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.quadraticCurveTo(cxp,cyp,b[0],b[1]);ctx.stroke();ctx.setLineDash([]);glow(b[0],b[1],16,WARM,.6);
    const u=(T*.3+i*.25)%1,hx=(1-u)**2*a[0]+2*(1-u)*u*cxp+u*u*b[0],hy=(1-u)**2*a[1]+2*(1-u)*u*cyp+u*u*b[1];ctx.fillStyle='#FF6A6A';ctx.font='13px serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('♥',hx,hy)})}}
  if(actOn('picnic')){const base=AP.picnic[0];[[-50,'#E5553F'],[0,'#4E9FE0'],[50,'#F2B33D']].forEach(([dx,c],k)=>{const px=base+dx,p=P(px,riverY(px)+96);if(!vis(p[0]))return;ctx.fillStyle=sh(c,.4,.85);ctx.beginPath();ctx.moveTo(p[0]-18,p[1]+4);ctx.lineTo(p[0]+10,p[1]+14);ctx.lineTo(p[0]+22,p[1]+6);ctx.lineTo(p[0]-6,p[1]-4);ctx.fill();seated(p[0]-4,p[1]+4,sh(PAL[(k*2)%6],.3),.8,1);seated(p[0]+10,p[1]+8,sh(PAL[(k*2+3)%6],.3),.8,-1)})}
  if(actOn('match')||actOn('movie')){for(let k=0;k<14;k++){const px=606+k*8,p=P(px,riverY(px)+58+(k%2)*6);if(!vis(p[0]))continue;const cheer=actOn('match')&&Math.sin(T*1.3)>.92?Math.abs(Math.sin(T*9+k))*4:0;seated(p[0],p[1]-cheer,sh(PAL[k%6],.3),.8,0)}}}
function drawActsWater(){}
/* ───── 陪伴地圖：站牌、活動牌、人生小旗、對話泡泡 ───── */
const MARK_AT=[[262,470],[600,628],[262,214],[720,412],[566,262]];
MARKS.forEach((m,i)=>{const p=P(...(MARK_AT[m.pi]||MARK_AT[i]));m.x=p[0];m.y=p[1]});
const SIGN_AT={walk:[380,0,78],call:[540,452],picnic:[760,0,80],meal:[430,540],tea:[548,268],kids:[210,600],friends:[234,236],match:[620,0,78],movie:[620,0,78],run:[300,0,-80]};const SIGN_Y={};
Object.keys(SIGN_X).forEach(k=>{const a=SIGN_AT[k]||[500,450],py=a.length===3?riverY(a[0])+a[2]:a[1],p=P(a[0],py);SIGN_X[k]=p[0];SIGN_Y[k]=p[1]});
const FLAG_AT=[[760,612],[110,420],[912,612],[722,256],[912,252],[612,640],[60,262]];const FLAG_Y=[];
FLAG_X.forEach((_,i)=>{const p=P(...FLAG_AT[i]);FLAG_X[i]=p[0];FLAG_Y[i]=p[1]});
const BUB_AT=[[836,618],[110,606],[946,560],[700,120],[904,92],[380,628],[84,120],[420,120]];const BUB_Y=[];
BUB_X.forEach((_,i)=>{const p=P(...BUB_AT[i]);BUB_X[i]=p[0];BUB_Y[i]=p[1]});
const MR=()=>Math.max(12,16/scale);
function markHit(wx,wy){if(!MAPON)return -1;for(let i=0;i<MARKS.length;i++){const m=MARKS[i];if(Math.hypot(wx-m.x,wy-(m.y-20))<MR())return i}return -1}
function drawMarks(){MARKS.forEach((m,i)=>{if(!vis(m.x))return;const p=POLICY[m.pi],hv=i===markHov,G0=m.y,y=G0-20,pulse=(T*.35+i*.2)%1;
  ctx.strokeStyle=sh('#9097A6',.4,.8);ctx.lineWidth=1.2;L(m.x,G0,m.x,y+6);
  if(pulse<.5){ctx.strokeStyle=rgba(R(p.c),.5*(1-pulse*2));ctx.lineWidth=1.2;C(m.x,y,6+pulse*20);ctx.stroke()}
  ctx.globalAlpha=(hv?1:.9)*MAPA;ctx.fillStyle=p.c;C(m.x,y,hv?9:7);ctx.fill();ctx.strokeStyle='#FFF';ctx.lineWidth=1.2;ctx.stroke();
  ctx.fillStyle='#1E1A2E';ctx.font=`900 ${hv?10:8}px "Noto Serif TC",serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(p.g,m.x,y+.5);ctx.globalAlpha=MAPA;
  if(hv){ctx.font='700 11px "Huninn",sans-serif';const w=ctx.measureText(p.name).width+16;ctx.fillStyle='rgba(12,18,40,.82)';RR(m.x-w/2,y-31,w,18,9);ctx.fill();ctx.fillStyle='#FFF';ctx.fillText(p.name,m.x,y-21.5)}})}
function signHit(wx,wy){if(!MAPON)return null;for(const k of signList()){if(Math.hypot(wx-SIGN_X[k],wy-(SIGN_Y[k]-26))<MR())return k}return null}
function drawSigns(){for(const k of signList()){const a=ACTS[k],x=SIGN_X[k],G0=SIGN_Y[k];if(!vis(x))continue;const st=signState(k),hv=signHov===k,y=G0-26,s=hv?1.25:1;
  ctx.globalAlpha=(st==='done'&&!hv?.45:1)*MAPA;ctx.strokeStyle=sh('#8A6A52',.4);ctx.lineWidth=1.6;L(x,G0,x,y+6);
  ctx.fillStyle=a.c;RR(x-8*s,y-7*s,16*s,13*s,3);ctx.fill();ctx.strokeStyle='#FFF';ctx.lineWidth=1.1;ctx.stroke();
  ctx.fillStyle='#1E1A2E';ctx.font=`900 ${Math.round(9*s)}px "Noto Serif TC",serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(a.g,x,y+.5);ctx.globalAlpha=MAPA;
  if(st==='on'){const bl=.5+.5*Math.sin(T*4);glow(x+9*s,y-7*s,8,[124,224,163],.6*bl);ctx.fillStyle='#4FD18B';C(x+9*s,y-7*s,2.2);ctx.fill()}
  if(hv){const txt=`${a.name}・${fmtT(a.from)}–${fmtT(a.to)}・${st==='on'?'進行中':st==='soon'?'還沒開始':'今天已結束'}`;ctx.font='700 11px "Huninn",sans-serif';const w=ctx.measureText(txt).width+18;ctx.fillStyle='rgba(12,18,40,.85)';RR(x-w/2,y-36,w,18,9);ctx.fill();ctx.fillStyle='#FFF';ctx.fillText(txt,x,y-26.5)}}ctx.globalAlpha=MAPA}
function flagHit(wx,wy){if(!MAPON)return -1;for(let i=0;i<FLAG_X.length;i++){if(Math.hypot(wx-(FLAG_X[i]+6),wy-(FLAG_Y[i]-26))<MR())return i}return -1}
function drawFlags(){FLAG_X.forEach((x,i)=>{if(!vis(x))return;const l=LIFE[i],G0=FLAG_Y[i],hv=i===flagHov,y=G0-32,s=hv?1.3:1,w=Math.sin(T*2.4+i)*1.6;
  ctx.globalAlpha=(hv?1:.9)*MAPA;ctx.strokeStyle=sh('#6F7689',.4);ctx.lineWidth=1.3;L(x,G0,x,y-2);ctx.fillStyle='#FFF';C(x,y-3,1.5);ctx.fill();
  ctx.fillStyle=l.c;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+8*s,y+3*s+w,x+16*s,y+6*s+w);ctx.lineTo(x,y+13*s);ctx.closePath();ctx.fill();ctx.strokeStyle='rgba(255,255,255,.8)';ctx.lineWidth=.8;ctx.stroke();
  ctx.fillStyle='#1E1A2E';ctx.font=`900 ${Math.round(8*s)}px "Noto Serif TC",serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(l.g,x+5*s,y+6*s);ctx.globalAlpha=MAPA;
  if(hv){const txt=`人生的第 ${i+1} 站・${l.name}`;ctx.font='700 11px "Huninn",sans-serif';const tw=ctx.measureText(txt).width+18;ctx.fillStyle='rgba(12,18,40,.85)';RR(x-tw/2+6,y-25,tw,18,9);ctx.fill();ctx.fillStyle='#FFF';ctx.fillText(txt,x+6,y-15.5)}})}
function bubHit(wx,wy){if(!MAPON)return -1;for(let i=0;i<BUB_X.length;i++){if(Math.hypot(wx-BUB_X[i],wy-(BUB_Y[i]-36))<MR())return i}return -1}
function drawBubs(){BUB_X.forEach((x,i)=>{if(!vis(x))return;const f=FINDER[i],col=LIFE[f.st].c,G0=BUB_Y[i],hv=i===bubHov,s=hv?1.3:1,bob=Math.sin(T*1.5+i)*1.2,y=G0-36+bob;
  ctx.globalAlpha=(hv?1:.85)*MAPA;ctx.strokeStyle=sh('#9097A6',.4);ctx.lineWidth=1.1;L(x,G0,x,y+7*s);
  ctx.fillStyle='#FFFFFF';RR(x-9*s,y-6*s,18*s,12*s,5*s);ctx.fill();ctx.beginPath();ctx.moveTo(x-2*s,y+6*s);ctx.lineTo(x,y+9*s);ctx.lineTo(x+3*s,y+6*s);ctx.fill();ctx.strokeStyle=col;ctx.lineWidth=1.2;RR(x-9*s,y-6*s,18*s,12*s,5*s);ctx.stroke();
  if(hv){ctx.fillStyle='#E5553F';ctx.font='9px serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('♥',x,y)}else{ctx.fillStyle=col;for(let q=-1;q<=1;q++){C(x+q*3.6,y,1.2);ctx.fill()}}ctx.globalAlpha=MAPA;
  if(hv){const txt=`我現在遇到：${f.q}`;ctx.font='700 11px "Huninn",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';const tw=ctx.measureText(txt).width+18;const lx=clamp(x,camX+tw/2+4,camX+viewW-tw/2-4);ctx.fillStyle='rgba(12,18,40,.85)';RR(lx-tw/2,y-31,tw,18,9);ctx.fill();ctx.fillStyle='#FFF';ctx.fillText(txt,lx,y-21.5)}})}
/* ───── 日記星星：放在城市模型外的天空 ───── */
function refreshStars(){const k=diary.length+':'+diary.map(e=>e.id).join(',').length+':'+(diary.length?diary[diary.length-1].id:'');if(k===starKey)return;starKey=k;
  myStars=diary.map((e,i)=>{let x=0,y=0;for(let t=0;t<12;t++){const a=hash32(e.id+(t?'#'+t:'')),b=hash32(e.id+'✦'+(t?t:''));x=30+(a%10000)/10000*(MW-60);y=24+(b%10000)/10000*(MH*.62);if(inSky(x,y))break}return{e,i,x,y,c:R(VALUES[e.v].color)}})}
function starHit(wx,wy){let best=null,bd=Math.max(16,18/scale);for(const s of myStars){const d=Math.hypot(wx-s.x,wy-s.y);if(d<bd&&vis(s.x,30)){bd=d;best=s}}return best}
/* ───── 節日 ───── */
function drawFestBack(){if(FK==='xmas'){const p=P(560,452),x=p[0],y=p[1];if(!vis(x))return;ctx.fillStyle=sh('#2F7A4A',.45);for(let k=0;k<3;k++){const w=30-k*7,top=y-18-k*15;ctx.beginPath();ctx.moveTo(x,top-16);ctx.lineTo(x+w/2,top+6);ctx.lineTo(x-w/2,top+6);ctx.fill()}
  ctx.fillStyle=sh('#6E4B3A',.4);ctx.fillRect(x-2,y-12,4,12);for(let k=0;k<10;k++){const a=k*2.4,lx=x+Math.sin(a)*(12-k),ly=y-16-k*4;const on=Math.sin(T*3+k)>0;ctx.fillStyle=on?PAL[k%6]:'rgba(255,255,255,.3)';C(lx,ly,1.6);ctx.fill();if(on&&N>.2)glow(lx,ly,7,R(PAL[k%6]),.5*N)}ctx.fillStyle='#FFE27A';sparkle(x,y-66,2.6);glow(x,y-66,16,[255,226,122],.6)}}
function drawFestFront(){
  if(FK==='peace'){for(let k=0;k<9;k++){const p=P(452+k*12,470),x=p[0],y=p[1];if(!vis(x))continue;const fl=Math.sin(T*8+k)*.8;ctx.fillStyle='#F4EFE6';ctx.fillRect(x-2,y-8,4,8);glow(x,y-11,13,[255,210,140],.55+.15*N);ctx.fillStyle='#FFD37A';ctx.beginPath();ctx.ellipse(x+fl*.4,y-11,1.6,3,0,0,Math.PI*2);ctx.fill()}}
  if(FK==='midautumn'){const p=P(720,riverY(720)+84),x=p[0],y=p[1];if(vis(x)){ctx.fillStyle=sh('#3A3F58',.2);ctx.fillRect(x-12,y-8,24,5);ctx.fillRect(x-9,y-3,2,7);ctx.fillRect(x+7,y-3,2,7);if(N>.2)glow(x,y-8,24,[255,140,60],.5*N);person(x-20,y+6,sh('#4E9FE0',.3),0,false,.9);person(x+20,y+6,sh('#E87FAE',.3),0,false,.85)}}}
/* ───── 名牌 ───── */
function drawLabels(){ctx.textAlign='center';ctx.textBaseline='middle';const ls=scale<.7?1.25:1;
  LM.forEach((l,i)=>{const v=VALUES[i],feat=i===FEATURED,hov=i===hover||i===openVi,s=(hov?1.1:1)*ls;if(!vis(l.tx,90))return;const y=l.ly+Math.sin(T*1.2+i)*2.5;
    const name=(feat?'★ ':'')+v.name;ctx.font=`${Math.round(18*s)}px "Huninn","PingFang TC",sans-serif`;const nw=ctx.measureText(name).width;ctx.font=`${Math.round(10*s)}px "Huninn","PingFang TC",sans-serif`;const sw=ctx.measureText(SHORT[v.k]).width;
    const h=30*s,w=nw+sw+(14+14+8)*s+22*s,x0=l.tx-w/2;
    ctx.fillStyle=N>.45?'rgba(14,20,44,.82)':'rgba(255,255,255,.94)';RR(x0,y-h/2,w,h,h/2);ctx.fill();ctx.strokeStyle=v.color;ctx.lineWidth=feat||hov?3:2;ctx.stroke();
    ctx.fillStyle=v.color;C(x0+h/2,y,10*s);ctx.fill();ctx.fillStyle='#fff';ctx.font=`${Math.round(12*s)}px "Huninn","PingFang TC",sans-serif`;ctx.fillText(String(i+1),x0+h/2,y+.5);
    ctx.textAlign='left';ctx.font=`${Math.round(18*s)}px "Huninn","PingFang TC",sans-serif`;ctx.fillStyle=N>.45?'#FFFFFF':shd(v.color,.7);ctx.fillText(name,x0+h/2+14*s,y+1);
    ctx.font=`${Math.round(10*s)}px "Huninn","PingFang TC",sans-serif`;ctx.fillStyle=N>.45?'#C9CEE6':'#6D7896';ctx.fillText(SHORT[v.k],x0+h/2+14*s+nw+8*s,y+2);ctx.textAlign='center';
    if(burstAt===i){const a=1-burstT/2.2;for(let k=0;k<8;k++){const an=k/8*Math.PI*2,r=20+burstT*38;ctx.fillStyle=rgba(R(v.color),a);ctx.font='16px serif';ctx.fillText('♥',l.tx+Math.cos(an)*r,y+Math.sin(an)*r*.6-burstT*20)}}})}
function drawCompMark(){if(!compHL||performance.now()>compHL.until)return;const p=Math.sin(performance.now()/180),y=SPOT_Y.has(Math.round(compHL.x))?SPOT_Y.get(Math.round(compHL.x)):fuPos().y;ctx.strokeStyle='rgba(255,226,150,.95)';ctx.lineWidth=2.5;C(compHL.x,y-14,22+p*4);ctx.stroke();ctx.strokeStyle='rgba(255,226,150,.35)';ctx.lineWidth=6;C(compHL.x,y-14,30+p*5);ctx.stroke()}
/* ───── 每一格畫面 ───── */
function drawWorld(dt,h){
  drawSkyFx(h);drawMyStars();drawClouds2(dt);
  drawRiverFx();drawTram();drawScreen();drawPlaza();drawLighthouse();drawTower();drawOldStreet();drawFestBack();drawResBack();
  drawFerris();drawWalkers(dt);drawCompanions(dt);drawResFront(dt);drawActsFront();drawFestFront();drawParticles();drawPetals();drawRain();
  if(LATE>0){ctx.fillStyle=`rgba(4,6,18,${(.2*LATE).toFixed(3)})`;ctx.fillRect(camX-4,0,viewW+8,MH)}
  if(!CALM){if(MAPA>.01){ctx.globalAlpha=MAPA;drawBubs();drawFlags();drawMarks();drawSigns();ctx.globalAlpha=1}drawLabels();drawResMark();drawCompMark()}}
frame.prev=0;
function frame(ts){
  const cap=LITE?48:COARSE?30:0;if(cap&&ts-frame.prev<cap){requestAnimationFrame(frame);return}frame.prev=ts;
  const rdt=clamp(((ts-last)/1000)||0,0,.05);last=ts;try{const dt=rdt*(RM?.3:1);T+=dt;
  const h=hourNow();LATE=h>=23?1:h>=22.5?(h-22.5)/.5:h<4?1:h<4.5?(4.5-h)/.5:0;nightNote();ACT_H=h;actChip();MAPA+=((MAPON?1:0)-MAPA)*Math.min(1,rdt*5);let[st,sb]=skyAt(h);
  if(WEATHER!=='sun'){const k=WEATHER==='rain'?.45:.28;st=mixc(st,[128,138,156],k*(1-nightAt(h)));sb=mixc(sb,[160,168,182],k*(1-nightAt(h)))}
  SKYT=st;SKYB=sb;N=nightAt(h);WIND=.8+.5*Math.sin(T*.13)+(WEATHER==='rain'?.3:0);
  if(clockOverride==null)clockEl.value=h.toFixed(2);
  $('clock-label').textContent=(clockOverride==null?'現在 ':'時光 ')+fmtH(h);
  if(camTarget!=null){camX+=(camTarget-camX)*Math.min(1,rdt*3);if(Math.abs(camTarget-camX)<.5){camX=camTarget;camTarget=null;autoPause=10}}
  else if(!down&&!tStart&&(!RM||CALM)){if(autoPause>0)autoPause-=rdt;else{const[a,b]=camBounds();camX+=autoDir*(CALM?5:10)*rdt;if(camX>=b){camX=b;autoDir=-1;autoPause=4}if(camX<=a){camX=a;autoDir=1;autoPause=4}}}
  clampCam();
  updateParticles(dt);syncBase(ts);
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,cv.width,cv.height);
  if(STAGE_VIS||CALM){const px=scale*dpr;ctx.setTransform(px,0,0,px,-camX*px,0);drawWorld(dt,h)}
  Sound.update();calmTick();if(!CALM)drawScenes(performance.now());
  }catch(err){if(!frame.warned){frame.warned=1;console.error(err)}}
  requestAnimationFrame(frame)}
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{baseKey=''});
