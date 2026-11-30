/* 設計稿共用資料：街區位置、居民、今日活動、範例內容（取自 index.html，實作時會直接沿用原資料） */
window.CV = {
  W: 1000, H: 700,
  // 河流中線（由西向東）
  river: [[-30,330],[80,305],[170,318],[260,352],[340,362],[420,348],[500,336],[580,332],[660,348],[740,372],[830,352],[910,318],[1030,326]],
  // 三座橋：自由↔快樂、真實↔溫暖、勇氣↔美好
  bridges: [170, 500, 830],
  districts: [
    {k:'free',  name:'自由', place:'沒有圍牆的風箏廣場', short:'風箏廣場', c:'#4E9FE0', x:170, y:165, n:1},
    {k:'true',  name:'真實', place:'透明的玻璃燈塔', short:'玻璃燈塔',     c:'#3FB8A6', x:500, y:200, n:2},
    {k:'brave', name:'勇氣', place:'一步一步的勇氣之塔', short:'勇氣之塔', c:'#E5553F', x:830, y:165, n:3},
    {k:'joy',   name:'快樂', place:'河濱摩天輪公園', short:'摩天輪公園',     c:'#F2B33D', x:170, y:520, n:4},
    {k:'warm',  name:'溫暖', place:'亮著燈的老街巷', short:'老街巷',     c:'#F0883A', x:500, y:560, n:5},
    {k:'beauty',name:'美好', place:'會落花的社區花園', short:'社區花園',   c:'#E87FAE', x:830, y:520, n:6}
  ],
  hall: {name:'市政府・陪伴', x:500, y:432},
  screen: {name:'河上大螢幕', x:660, y:349},
  residents: [
    {k:'cat', name:'橘子',     g:'貓', c:'#F0883A', x:548, y:520, where:'老街的屋頂'},
    {k:'yue', name:'阿月姨',   g:'月', c:'#E87FAE', x:452, y:585, where:'老街的湯圓攤'},
    {k:'fu',  name:'阿福伯',   g:'福', c:'#4E9FE0', x:300, y:398, where:'河堤步道'},
    {k:'yu',  name:'小宇與阿公',g:'宇', c:'#F2B33D', x:238, y:560, where:'摩天輪下'}
  ],
  // 2026/11/30（星期一）的陪伴活動：河濱晨走、問候電話、長者共餐
  acts: [
    {g:'走', name:'河濱晨走', time:'06:00–08:00', c:'#4E9FE0', x:360, y:400},
    {g:'問', name:'問候電話', time:'09:00–12:00', c:'#3FB8A6', x:560, y:430},
    {g:'餐', name:'長者共餐', time:'11:30–13:30', c:'#F0883A', x:430, y:520}
  ],
  sample: {
    featured: 'warm',
    story: '湯圓攤的阿月姨今天多煮了一鍋，說是給「還沒下班的人」。晚上九點，鍋子見底了。',
    sign: '一位老街湯圓攤的常客',
    quote: {q:'如果你下午四點來，那麼從三點開始，我就會覺得幸福。', who:'狐狸', src:'《小王子》，聖修伯里'},
    notice: '市立圖書館今晚開到午夜，童書區備有熱可可。'
  }
};
/* 由河流中線產生平滑路徑 */
CV.smooth = function(pts, dy){ dy=dy||0; let d='M'+pts[0][0]+','+(pts[0][1]+dy);
  for(let i=1;i<pts.length;i++){const p=pts[i-1],q=pts[i];const mx=(p[0]+q[0])/2,my=(p[1]+q[1])/2+dy;d+=' Q'+p[0]+','+(p[1]+dy)+' '+mx+','+my}
  const l=pts[pts.length-1];return d+' T'+l[0]+','+(l[1]+dy)};
CV.riverY = function(x){const r=CV.river;for(let i=1;i<r.length;i++)if(x<=r[i][0]){const a=r[i-1],b=r[i],t=(x-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*t}return 330};
/* 日夜切換（設計稿用） */
CV.initToggle = function(){
  const root=document.documentElement, btns=document.querySelectorAll('[data-mode]');
  const h=new Date().getHours(); let mode=(h>=18||h<6)?'night':'day';
  const q=new URLSearchParams(location.search).get('mode'); if(q) mode=q;
  const set=m=>{root.dataset.mode=m;btns.forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===m))};
  btns.forEach(b=>b.addEventListener('click',()=>set(b.dataset.mode))); set(mode);
};
