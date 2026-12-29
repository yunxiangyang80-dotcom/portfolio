const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)];
const src=n=>'art/'+n.split('.')[0]+'.webp';
const items=[
 {name:'脆皮青年的宝藏地图',short:'脆皮青年',tag:'角色动画',en:'Character Animation',img:'poster0',url:'https://yunxiangyang80-dotcom.github.io/cypark/',link:'进入七站寻宝'},
 {name:'一影知蜀',tag:'数字皮影',en:'Digital Shadow Play',img:'scene.jpg',url:'https://piying-stage-yklc883u8v2.qoder.website/',link:'进入皮影手作台'},
 {name:'看不见的城市',tag:'声音与空间',en:'Invisible Cities',img:'city16',link:'体验网页片段'},
 {name:'问月计划',tag:'航天科普游戏',en:'Moon Mission',img:'moon',url:'https://ask-the-moon-yklc883u8v2.qoder.website/play/index.html',link:'进入登月游戏'},
 {name:'云吞',tag:'个人互动网站',en:'Yuntun',img:'dog',url:'https://my-dog-lyfup8l7wos.qoder.zone/',link:'进入云吞网站'}
];
const stage=$('#stage'),dialog=$('#viewer'),content=$('#content'),reduced=matchMedia('(prefers-reduced-motion:reduce)'),mobile=matchMedia('(max-width:740px),(max-aspect-ratio:4/5)');
const title=i=>items[i].short||items[i].name;
const indexOrder=[0,1,3,4,2];
const toolsButton=$('#tools'),controls=$('#controls');
function showTools(open){toolsButton.setAttribute('aria-expanded',String(open));controls.hidden=!open}
toolsButton.onclick=()=>showTools(controls.hidden);
document.addEventListener('pointerdown',e=>{if(!controls.hidden&&!e.target.closest('#tools,#controls'))showTools(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!controls.hidden){showTools(false);toolsButton.focus()}});
controls.onclick=e=>{if(e.target.closest('#reset,.full'))showTools(false)};
const paths={
Y:'M0 0H31L50 63L69 0H100L64.5 105V170H35.5V105Z',
U:'M0 0H29V106C29 127 36 136 50 136S71 127 71 106V0H100V105C100 150 83 172 50 172S0 150 0 105Z',
N:'M0 0H30L71.7 96V0H100V170H70L28.3 74V170H0Z',
X:'M0 0H32L50 51L68 0H100L67 83L100 170H68L50 116L32 170H0L33 83Z',
I:'M0 0H30V170H0Z',
A:'M33 0H67L100 170H70L65 139H35L30 170H0ZM41 105H59L50 49Z',
G:'M99 57H70C67 44 61 35 50 35C36 35 28 54 28 85C28 117 36 136 51 136C62 136 70 126 72 109H50V77H100V170H81L79 153Q68 172 48 172C18 172 0 136 0 85C0 34 19 -2 50 -2C76 -2 94 19 99 57Z'
};
let edits=[],manual=null,nextEdit=5200;
let W=0,H=0,mx=-1e4,my=-1e4,held=false,paused=false,clock=0,last=0,assembling=true,mxVel=0,myVel=0;
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h)),rand=(a,b)=>a+Math.random()*(b-a),ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const letters=[...'YUNXIANGYANG'].map((ch,i)=>{
 let el=document.createElement('div'),select=document.createElement('div');
 el.className='glyph';el.innerHTML='<svg viewBox="0 0 '+(ch==='I'?30:100)+' 170" preserveAspectRatio="none"><path fill-rule="evenodd" d="'+paths[ch]+'"/></svg>';
 select.className='selection';select.innerHTML='<i></i><i></i><i></i><i></i>';el.append(select);$('#letters').append(el);
 return {el,ch,i,select,shape:el.querySelector('path'),ratio:ch==='I'?.32:1,pose:null};
});
const names=['Type','Grid','Motion','Space','Align','Code','Design','Scale','Frame','Layout','Shape','Visual','Edit','Track','Draw','Focus'];
const palette=['#ffe467','#83d9ff','#ffaccd','#c5f178','#c4b0ff','#ff727c','#66e4ca','#ffca82'];
const cursors=names.map((label,i)=>{
 let node=document.createElement('div');node.className='pointer '+(i%3===0?'outline':'solid');node.style.setProperty('--cursor-color',palette[i%palette.length]);node.innerHTML='<svg viewBox="0 0 32 34"><use href="#point"/></svg>'+(i<12?'<label>'+label+'</label>':'');$('#pointers').append(node);
 return {node,i,label,caption:node.querySelector('label'),x:0,y:0,dx:0,dy:0,vx:0,vy:0,tx:0,ty:0,until:0,t:Math.random()*9,orbit:rand(0,Math.PI*2)};
});
// Collaborative editing is a repeating sequence: approach, edit, hold, restore.
const neutral=()=>({dx:0,dy:0,sx:1,sy:1,r:0,k:0,red:18,green:18,blue:18,outline:0});
const mixed=(a,b,t)=>Object.fromEntries(Object.keys(a).map(k=>[k,a[k]+(b[k]-a[k])*t]));
function paint(v,p,selected=false,color='#121212'){
 v.pose=p;v.el.style.transform='translate3d('+(v.fx+p.dx)+'px,'+(v.fy+p.dy)+'px,0) rotate('+p.r+'deg) skewX('+p.k+'deg) scale('+p.sx+','+p.sy+')';
 v.shape.style.fill='rgb('+Math.round(p.red)+','+Math.round(p.green)+','+Math.round(p.blue)+')';
 v.shape.style.stroke=p.outline>0.01?'#151515':selected?'#fff':'none';v.shape.style.strokeWidth=(p.outline>0.01?p.outline*3.1:1.4)+'px';
 v.el.classList.toggle('editing',selected);v.select.style.opacity=selected?'1':'0';
 if(selected){v.select.style.setProperty('--cursor-color',color);v.select.style.borderColor='#343434'}
}
function setEditor(c,label){
 c.dragging=false;c.node.classList.add('is-editing');
 if(c.caption)c.caption.textContent=label;
}
function clearEditor(c){
 c.node.classList.remove('is-editing','flip','up');if(c.caption)c.caption.textContent=c.label;c.until=0;
}
function attachCursor(c,v,p,dt,approach=false){
 let a=p.r*Math.PI/180,k=Math.tan(p.k*Math.PI/180),u=v.w*p.sx/2-v.h*p.sy*k/2,w=-v.h*p.sy/2;
 let tx=clamp(v.fx+p.dx+v.w/2+u*Math.cos(a)-w*Math.sin(a),3,W-18),ty=clamp(v.fy+p.dy+v.h/2+u*Math.sin(a)+w*Math.cos(a),3,H-18);
 const f=approach?1-Math.exp(-dt/65):1;
 c.x+=(tx-c.x)*f;c.y+=(ty-c.y)*f;c.vx=c.vy=0;c.node.style.transform='translate3d('+c.x+'px,'+c.y+'px,0)';
}
let duel=null, mode='duel', speed=2;
try{mode=localStorage.getItem('yx-mode')==='cooperate'?'cooperate':'duel';speed=clamp(parseInt(localStorage.getItem('yx-frequency-v8')??2,10)||0,0,2)}catch{}
const interval=()=>[rand(2400,3900),rand(700,1200),rand(120,360)][speed];
function settings(){
 $('#mode').textContent=mode==='duel'?'对抗 ⇄':'协作 ⇄';
 $('#frequency').textContent='频率 · '+['慢','中','快'][speed];
 try{localStorage.setItem('yx-mode',mode);localStorage.setItem('yx-frequency-v8',speed)}catch{}
}
settings();
$('#mode').onclick=()=>{mode=mode==='duel'?'cooperate':'duel';if(!assembling)stopEdits();nextEdit=assembling?3940:clock+90;settings()};
$('#frequency').onclick=()=>{speed=(speed+1)%3;nextEdit=assembling?4050:clock+Math.min(800,interval());settings()};
function startDuel(){
 const pool=letters.filter(v=>[1,2,3,5,6,9,10].includes(v.i)),v=pool[Math.floor(rand(0,pool.length))];
 let team=[...cursors.filter(c=>c.caption)],crew=['Width','Height','Undo'].map(n=>{const c=team.splice(Math.floor(rand(0,team.length)),1)[0];setEditor(c,n);return c});
 duel={v,crew,start:clock,side:Math.random()<.5?1:-1};
}
function endDuel(except){
 if(!duel)return;
 if(duel.v!==except)paint(duel.v,neutral());
 duel.crew.forEach(clearEditor);duel=null
}
function pull(dt){
 const {v,crew,start,side}=duel,t=(clock-start)*[.85,1.18,1.48][speed],f=(a,b)=>ease(clamp((t-a)/(b-a),0,1));
 if(t>=4950){endDuel();nextEdit=clock+interval();$('#motion-status').textContent='拖动字母 / 按住空白处聚集';return new Set()}
 const stretch=f(410,1200)-.66*f(1330,1900)+.72*f(2060,2660)-.59*f(2770,3310)+.57*f(3300,3770),
 lift=f(1140,1880)-.68*f(1970,2610)+.70*f(2670,3260)-.24*f(3300,3760),
 reset=1-f(3740,4850),x=stretch*reset,y=lift*reset;
 let p=neutral();p.sx=1+x*.335-y*.12;p.sy=1+y*.26-x*.1;p.dx=side*(p.sx-1)*v.w*.13;p.dy=(v.i<8?-1:1)*y*v.h*.03;
 p.r=side*(x-y)*4;let tint=clamp((x+y)*.82,0,1);p.red+=211*tint;p.green+=9*tint;p.blue+=36*tint;
 paint(v,p,t>340&&t<4790,palette[crew[0].i%8]);
 const a=v.fx+p.dx+v.w/2,b=v.fy+p.dy+v.h/2,w=v.w*p.sx/2,h=v.h*p.sy/2;
 const targets=[[a+side*w,b],[a,b+(v.i<8?-h:h)],[a-side*w,b+(v.i<8?h:-h)]];
 crew.forEach((c,j)=>{
  let [u,z]=targets[j];if(j===2){let approach=1-f(2700,3400);u-=side*approach*v.w*.93;z+=(v.i<8?1:-1)*approach*24}
  const blend=1-Math.exp(-dt/(t<430?110:39));c.x+=(clamp(u,3,W-18)-c.x)*blend;c.y+=(clamp(z,2,H-35)-c.y)*blend;
  c.vx=c.vy=0;c.node.style.transform='translate3d('+c.x+'px,'+c.y+'px,0)'
 });
 $('#motion-status').textContent=t<1250?'拉宽':t<2750?'拉宽 vs 拉高':t<3750?'撤销介入':'正在复原…';
 return new Set(crew)
}

function stopEdits(except=null){endDuel(except);
 edits.forEach(e=>{if(e.v!==except)paint(e.v,neutral());clearEditor(e.c)});
 edits=[];nextEdit=clock+interval();
}
function cancelManual(){
 if(!manual)return;paint(manual.v,neutral());clearEditor(manual.c);manual=null;stage.classList.remove('letter-drag');
}

const editColors=[[222,22,44],[31,103,238],[132,74,225],[14,146,112],[198,58,139]];
function prepareEdit(v,type){
 let p=neutral(),direction=Math.random()<.5?-1:1;
 if(type==='Move'){
  p.dx=clamp(direction*rand(v.w*.2,v.w*.46),-v.fx+4,W-v.fx-v.w-4);
  p.dy=clamp(rand(-v.h*.33,v.h*.33),-v.fy+4,H-v.fy-v.h-4);p.r=rand(-15,15);
 }else if(type==='Scale'){
  p.sx=p.sy=Math.random()<.45?rand(.48,.72):rand(1.1,1.25);
 }else if(type==='Stretch'){
  p.sx=rand(.5,.75);p.sy=rand(1.12,1.25);if(Math.random()<.5){let t=p.sx;p.sx=p.sy;p.sy=t}
 }else if(type==='Rotate'){p.r=direction*rand(13,26);p.dx=direction*v.w*.10}
 else if(type==='Color'){[p.red,p.green,p.blue]=editColors[Math.floor(rand(0,editColors.length))]}
 else if(type==='Shape'){p.k=direction*rand(13,24);p.sx=rand(.7,1.1);p.sy=rand(.82,1.16)}
 else if(type==='Outline'){p.red=p.green=p.blue=252;p.outline=1}
 if(type==='Move'){
  const top=v.fy<v.h, last=v.fy+v.h*1.4>H;
  p.dx=direction*rand(.045,.16)*v.w;
  p.dy=(top?-1:last?1:direction)*Math.min(v.h*rand(.18,.36),top?v.fy*.77:last?(H-v.h-v.fy)*.75:v.h*.12);
  p.r*=.48;p.sx=p.sy=.84;
 }
 if(type==='Shape'||type==='Rotate'){
  const a=Math.abs(p.r)*Math.PI/180,skew=Math.abs(Math.tan(p.k*Math.PI/180));
  const size=Math.min(.92,1.08*v.w/(v.w*Math.cos(a)+v.h*(Math.sin(a)+skew)));
  p.sx=p.sy=Math.max(.61,size);p.dx=0;
 }
 if(type==='Scale'&&p.sx>1)p.sx=p.sy=1.13;
 if(type==='Stretch'){p.sx=Math.min(p.sx,1.14);p.sy=Math.min(p.sy,1.16)}
 return p;
}
let lastPick=-1, wave=0;
const pick=arr=>arr[Math.floor(Math.random()*arr.length)];
function startEdits(){
 const small=W<680;
 const count=speed===0?1:(small||duel||speed===1?2:3);
 let used=duel?[duel.v]:[],agents=cursors.filter(c=>!c.node.hidden&&c.caption&&!duel?.crew.includes(c));
 const types=['Move','Stretch','Rotate','Scale','Shape','Outline','Color'];
 if(duel)types.pop();
 for(let j=0;j<count;j++){
  const available=letters.filter(v=>v.i!==lastPick&&!used.some(x=>x===v||(Math.abs(x.fx-v.fx)<Math.max(x.w,v.w)*1.2&&Math.abs(x.fy-v.fy)<v.h*1.3)));
  if(!available.length)break;
  const v=pick(available),c=pick(agents),type=pick(v.ch==='I'?types.filter(t=>!['Shape','Rotate'].includes(t)):types);
  used.push(v);agents.splice(agents.indexOf(c),1);types.splice(types.indexOf(type),1);
  if(j===0)lastPick=v.i;
  const rate=[1.3,1.08,1][speed],delay=j*rand(130,275),approach=rand(300,440)*rate,change=rand(400,600)*rate,hold=rand(240,465)*rate,restore=rand(460,625)*rate;
  edits.push({v,c,type,p:prepareEdit(v,type),start:clock+delay,approach,change,hold,restore});
  setEditor(c,type);
 }
}
function updateEdits(dt){
 if(manual)return new Set([manual.c]);
 if(held){if(duel||edits.length)stopEdits();return new Set()}
 if(!duel&&!edits.length&&clock>=nextEdit){
  if(mode==='duel'&&wave%3===1)startDuel();
  if(!duel||speed>0)startEdits();
  wave++;
 }
 const reserved=duel?pull(dt):new Set();
 edits=edits.filter(e=>{
  let t=clock-e.start,begin=e.approach,end=begin+e.change,rest=end+e.hold,done=rest+e.restore;
  if(t>=done){paint(e.v,neutral());clearEditor(e.c);return false}
  reserved.add(e.c);
  if(t<0)return true;
  const amount=t<begin?0:t<end?ease((t-begin)/e.change):t<rest?1:1-ease((t-rest)/e.restore);
  const p=mixed(neutral(),e.p,amount);paint(e.v,p,t>begin*.72&&t<done-70,palette[e.c.i%palette.length]);attachCursor(e.c,e.v,p,dt,t<begin);
  return true;
 });
 if(!edits.length&&duel&&speed===2&&(clock-duel.start)<2350)startEdits();
 if(!edits.length&&!duel&&clock>=nextEdit)nextEdit=clock+interval();
 return reserved;
}
function dragStart(e,v){
 if(assembling||e.button!==0)return false;
 const pose={...(v.pose||neutral())};if(manual)cancelManual();stopEdits(v);
 const c=cursors[v.i];setEditor(c,'Align');manual={v,c,id:e.pointerId,x:e.clientX,y:e.clientY,from:pose,p:pose,returning:false};
 paint(v,pose,true,palette[c.i%palette.length]);stage.classList.add('letter-drag');stage.setPointerCapture?.(e.pointerId);
 $('#motion-status').textContent='松手，让光标把字母送回去';return true;
}
function dragMove(e){
 if(!manual||manual.returning||e.pointerId!==manual.id)return;
 let m=manual,v=m.v,p={...m.from};
 p.dx=clamp(m.from.dx+e.clientX-m.x,-v.fx+2,W-v.fx-v.w-2);
 p.dy=clamp(m.from.dy+e.clientY-m.y,-v.fy+2,H-v.fy-v.h-2);
 m.p=p;paint(v,p,true,palette[m.c.i%palette.length]);attachCursor(m.c,v,p,16);
}
function dragEnd(e){
 if(!manual||manual.returning||e.pointerId!==manual.id)return;
 manual.returning=true;manual.release=performance.now();manual.from={...manual.p};stage.classList.remove('letter-drag');
 if(reduced.matches){cancelManual();$('#motion-status').textContent='拖动字母';}
 else $('#motion-status').textContent='正在对齐…';
}
function updateManual(time){
 if(!manual||!manual.returning)return;
 let m=manual,q=ease(clamp((time-m.release)/680,0,1)),p=mixed(m.from,neutral(),q);
 paint(m.v,p,q<1,palette[m.c.i%palette.length]);attachCursor(m.c,m.v,p,16);
 if(q>=1){clearEditor(m.c);manual=null;nextEdit=clock+interval();$('#motion-status').textContent='拖动字母 / 按住空白处聚集'}
}
function layout(){
 stopEdits();cancelManual();
 W=stage.clientWidth;H=stage.clientHeight;
 const portrait=W/H<.76,rows=portrait?[[0,3],[3,8],[8,12]]:[[0,8],[8,12]];
 const gap=W*(portrait?.015:.0085), advance=(a,b)=>letters.slice(a,b).reduce((sum,v)=>sum+v.ratio,0);
 const unit=Math.min(...rows.map(([a,b])=>(W-(b-a-1)*gap)/advance(a,b)));
 const gh=Math.min(unit*(portrait?2.03:1.46),H*(portrait?.256:.381)),rowGap=gh*(portrait?.089:.074);
 const top=(H-rows.length*gh-(rows.length-1)*rowGap)*.5-Math.min(H*.037,30);
 rows.forEach(([a,b],row)=>{
  let x=0;
  letters.slice(a,b).forEach(v=>{
   if(v.i===9)x-=unit*.21;
   v.w=unit*v.ratio;v.h=gh;v.fx=x;v.fy=top+row*(gh+rowGap);x+=v.w+gap;
   v.el.style.width=v.w+'px';v.el.style.height=gh+'px';paint(v,neutral());
  })
 });
 cursors.forEach(v=>{v.node.hidden=W<680&&v.i>11;v.x=clamp(v.x,0,W-28);v.y=clamp(v.y,5,H-32);v.until=0});
}
function target(v,initial=false){
 const r=28;
 v.tx=rand(8,Math.max(9,W-(v.i<12?70:30)));
 v.ty=rand(8,Math.max(9,H-35));
 if(!initial&&Math.hypot(v.tx-v.x,v.ty-v.y)<Math.min(W,H)*.35){v.tx=v.x<W/2?W*.88:W*.08;v.ty=v.y<H/2?H*.83:H*.15}
 v.until=clock+rand(350,1400);
}
function replay(){
 layout();assembling=!reduced.matches;clock=0;wave=0;nextEdit=3950;paused=false;last=0;held=false;stage.classList.toggle('assembling',assembling);
 $('#pause').lastElementChild.textContent='暂停';$('#pause').firstElementChild.textContent='Ⅱ';$('#pause').setAttribute('aria-pressed','false');
 $('#motion-status').textContent=assembling?'正在拼合封面…':'拖动字母 / 按住空白处聚集';
 letters.forEach((v,i)=>{
  // Scatter each letter into an empty slot, then drag in independent groups.
  let slot=(i*5+3)%12,sx=(slot%6+rand(.36,.64))*W/6;
  v.sx=clamp(sx-v.w*.5,0,Math.max(0,W-v.w));v.sy=clamp((slot<6?rand(.19,.31):rand(.67,.81))*H-v.h*.5,5,Math.max(5,H-v.h-5));
  v.angle=rand(-19,19);v.delay=100+rand(0,320)+i*154;v.duration=rand(820,1290);
  v.el.style.opacity=assembling?'0':'1';v.select.style.opacity=assembling?'1':'0';v.select.style.setProperty('--cursor-color',palette[i%palette.length]);
 });
 cursors.forEach(v=>{clearEditor(v);v.x=rand(0,W*.9);v.y=rand(0,H*.8);v.vx=v.vy=0;v.until=0;target(v,true);v.node.style.opacity=reduced.matches?'0':'1';});
}
function tick(time){
 let elapsed=last?Math.max(1,time-last):16,dt=Math.min(elapsed,38);last=time;updateManual(time);
 if(!dialog.open&&!paused&&!reduced.matches){
  clock+=Math.min(elapsed,120);let scatter=clock<3700;
  if(scatter){
   letters.forEach(v=>{
    let t=clock-v.delay,appear=clamp(t/210,0,1),p=clamp((t-150)/v.duration,0,1),q=ease(p);
    if(t<0){v.el.style.opacity='0';return;}
    let x=v.sx+(v.fx-v.sx)*q,y=v.sy+(v.fy-v.sy)*q,r=v.angle*(1-q);
    v.el.style.opacity=appear;
    v.el.style.transform='translate3d('+x+'px,'+y+'px,0) rotate('+r+'deg)';
    v.select.style.opacity=1-clamp((t-150-v.duration)/280,0,1);
    let c=cursors[v.i],a=r*Math.PI/180,cx=v.w/2,cy=v.h/2;
    let pointX=x+cx+cx*Math.cos(a)+cy*Math.sin(a),pointY=y+cy+cx*Math.sin(a)-cy*Math.cos(a);
    if(p<1||t<150+v.duration+330){
     c.x=clamp(pointX-1,2,W-34);c.y=clamp(pointY-1,3,H-33);c.node.style.transform='translate3d('+c.x+'px,'+c.y+'px,0)';c.until=0;c.dragging=true;c.node.classList.toggle('is-editing',p<.9);c.node.classList.toggle('flip',c.x>W-73);
    }else if(c.dragging){c.dragging=false;clearEditor(c)}
   });
  }else if(assembling){
   assembling=false;stage.classList.remove('assembling');$('#motion-status').textContent='拖动字母 / 按住空白处聚集';
   letters.forEach(v=>{v.el.style.opacity='1';paint(v,neutral());});
   cursors.forEach(c=>{c.dragging=false;clearEditor(c);target(c);});
  }
  const reserved=scatter?new Set():updateEdits(dt);
  for(const c of reserved){
   c.node.classList.toggle('flip',c.x>W-73);c.node.classList.toggle('up',c.y>H-43)
  }
  for(const v of cursors){
   if(v.node.hidden||reserved.has(v))continue;
   if(scatter&&v.i<letters.length&&v.dragging)continue;
   let d=Math.hypot(v.tx-v.x,v.ty-v.y);
   if(clock>v.until||d<24)target(v);
   let tx=v.tx,ty=v.ty;
   const near=Math.hypot(v.x-mx,v.y-my),radius=Math.min(Math.max(W*.23,150),310);
   if(held&&!scatter){
    let a=v.orbit+clock*.0028*(v.i%2?1:-1),r=30+v.i%5*21;
    tx=mx+Math.cos(a)*r;ty=my+Math.sin(a)*r;
   } else if(near<radius&&!scatter){
    const force=Math.pow((radius-near)/radius,1.35);
    let a=Math.atan2(v.y-my,v.x-mx)+Math.sin(clock*.008+v.i)*.28;
    tx=v.x+Math.cos(a)*(180+370*force)-mxVel*.3;ty=v.y+Math.sin(a)*(180+370*force)-myVel*.3;
   }
   let dx=tx-v.x,dy=ty-v.y,dist=Math.hypot(dx,dy)||1;
   let speed=Math.min(held?980:820,Math.max(120,dist*(held?5:3.3)));let f=1-Math.exp(-dt/(held?45:85));
   v.vx+=(dx/dist*speed-v.vx)*f;v.vy+=(dy/dist*speed-v.vy)*f;
   const lx=clamp(v.x+v.vx*dt/1000,3,W-(v.i<12?27:30)),ly=clamp(v.y+v.vy*dt/1000,4,H-36);
   if(lx===v.x&&ly===v.y)v.until=0;
   v.x=lx;v.y=ly;v.node.style.transform='translate3d('+v.x+'px,'+v.y+'px,0)';
  }
  mxVel*=.87;myVel*=.87;
 }
 requestAnimationFrame(tick);
}
stage.addEventListener('pointermove',e=>{let b=stage.getBoundingClientRect(),nx=e.clientX-b.left,ny=e.clientY-b.top;mxVel=clamp(nx-mx,-100,100);myVel=clamp(ny-my,-100,100);mx=nx;my=ny;dragMove(e)});
stage.onpointerleave=()=>{if(!manual){mx=my=-1e4;held=false}};
stage.onpointerdown=e=>{if(e.target.closest('button'))return;let hit=e.target.closest('.glyph');if(hit&&dragStart(e,letters.find(v=>v.el===hit))){held=false;return}let b=stage.getBoundingClientRect();mx=e.clientX-b.left;my=e.clientY-b.top;held=true;stage.setPointerCapture?.(e.pointerId)};
window.addEventListener('pointerup',e=>{const was=held;held=false;dragEnd(e);if(was&&!manual&&!assembling)$('#motion-status').textContent='拖动字母 / 按住空白处聚集'});window.addEventListener('pointercancel',e=>{held=false;dragEnd(e)});stage.addEventListener('lostpointercapture',dragEnd);
$('#reset').onclick=replay;$('#pause').onclick=()=>{paused=!paused;$('#pause').lastElementChild.textContent=paused?'继续':'暂停';$('#pause').firstElementChild.textContent=paused?'▶':'Ⅱ';$('#pause').setAttribute('aria-pressed',String(paused));};
document.addEventListener('visibilitychange',()=>{last=0});window.addEventListener('resize',()=>{if(stage.clientWidth!==W||stage.clientHeight!==H){layout();if(assembling)replay()}});
reduced.addEventListener('change',replay);replay();requestAnimationFrame(tick);
let project=-1,cleanup=()=>{},timer;
function message(s){let el=$('#notice');(dialog.open?dialog:document.body).append(el);el.textContent=s;el.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>el.classList.remove('show'),2100)}
function resetContent(){dialog.classList.remove('index-mode','cinema');cleanup();cleanup=()=>{};all('video').forEach(v=>v.pause());content.innerHTML='';dialog.scrollTop=0;project=-1;held=false;mx=my=-1000}
function display(label){showTools(false);cancelManual();stopEdits();if(!assembling)$('#motion-status').textContent='拖动字母 / 按住空白处聚集';dialog.setAttribute('aria-label',label);if(!dialog.open)dialog.showModal();dialog.scrollTop=0;document.body.style.overflow='hidden'}
function closeViewer(){setHash("");if(dialog.open)dialog.close();document.body.append($('#notice'));resetContent();last=0;document.body.style.overflow=''}
dialog.oncancel=e=>{e.preventDefault();closeViewer()};
function catalog(){setHash("works");
 resetContent();dialog.classList.add('index-mode');
 const descriptions=['从原创手绘 IP 到 AI 动画，探索角色如何动起来。','拼装影偶、设置关节，用自己的手势登台演影。','循着声音穿过灰域，让迷雾中的城市逐渐显形。','检查天气、火箭和发射窗口，再决定是否点火。','以云吞为主角，把日常记录变成互动的网站。'];
 const order=indexOrder;
 content.innerHTML='<section class="interactive-index"><div class="index-list">'+order.map((i,j)=>'<button class="pick project-row" data-preview="'+i+'" aria-pressed="false"><span class="project-number">'+String(j+1).padStart(2,'0')+'</span><strong>'+'<span class="wide-name">'+items[i].name+'</span><span class="short-name">'+title(i)+'</span></strong><em>'+items[i].en+'</em><span class="project-arrow">↘</span></button>').join('')+'</div><div class="index-caption"><p></p><button class="index-enter">播放短片 ↗</button></div><div class="index-hint">点击项目，播放短片</div></section>';
 let selected=0;const rows=all('.project-row'),enter=$('.index-enter');
 function select(i){
  if(selected===i&&rows.some(r=>r.classList.contains('active')))return;
  selected=i;rows.forEach(r=>{let on=+r.dataset.preview===i;r.classList.toggle('active',on);r.setAttribute('aria-pressed',String(on))});
  $('.index-caption p').textContent=descriptions[i];enter.dataset.go=i;
 }
 rows.forEach(r=>{
  r.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')select(+r.dataset.preview)});
  r.addEventListener('focus',()=>select(+r.dataset.preview));
  r.addEventListener('click',e=>{select(+r.dataset.preview);openProject(selected)});
 });
 display('作品索引');select(order[0]);
}
function about(){setHash("");
 resetContent();content.innerHTML='<div class="bio"><img src="'+src('bird')+'" alt="一影知蜀品牌角色"><div><div class="tag">Yunxiang Yang</div><h2>你好，我是杨云翔。</h2><p>四川大学视觉传达设计专业，辅修软件工程，2028 届。</p><p>我喜欢让画里的角色动起来。给手绘的壶铃设计一次起跳，给关羽装上能跟着手指移动的操纵杆，也用声音引导玩家走进一座看不见的城市。</p><p>我还在大凉山戏剧节跟随格鲁吉亚剧组工作，参与现场灯光操作与演出沟通。</p><div class="links"><a href="mailto:2477280593@qq.com">2477280593@qq.com</a><button id="copy">复制邮箱</button></div></div></div>';
 display('关于杨云翔');$('#copy').onclick=async()=>{try{await navigator.clipboard.writeText('2477280593@qq.com');message('邮箱已复制')}catch{let r=document.createRange();r.selectNodeContents($('.links a'));getSelection().removeAllRanges();getSelection().addRange(r);message('邮箱已选中，可直接复制')}}
}
const slugs=['cypark','shadow','city','moon','yuntun'];
const reel=(i,ext)=>srcVideo(slugs[i]+'.'+ext);
function srcVideo(f){return window.films?.[f]||'reels/'+f}
function two(n){return String(n).padStart(2,'0')}
function next(delta){return indexOrder[(indexOrder.indexOf(project)+delta+5)%5]}
function openProject(i){
 resetContent();project=i;const p=items[i],n=next(1),pos=indexOrder.indexOf(i)+1;
 dialog.classList.add('cinema');
 content.innerHTML='<section class="movie"><div class="movie-title"><span>'+two(pos)+'</span><h2>'+p.name+'</h2><i>'+p.en+'</i></div><div class="frame"><video controls playsinline muted preload="metadata" aria-label="'+p.name+'宣传片"></video></div><div class="movie-actions"><button class="next-work" data-go="'+n+'">下一作品 <b>'+title(n)+'</b> ↘</button><div class="watch"><button id="skip">跳过视频 <span>→</span></button></div><div class="destination" hidden><button id="againFilm" aria-label="重播宣传片">↻ 重播</button><a id="visit" '+(p.url?'href="'+p.url+'" target="_blank" rel="noopener noreferrer"':'href="city.html"')+'>'+p.link+' <span>↗</span></a></div></div></section>';
 display(p.name);
 const v=$('video'),skip=$('#skip'),visit=$('#visit'),again=$('#againFilm');
 v.poster=reel(i,'jpg');
 function reveal(){
  $('.watch').hidden=true;$('.destination').hidden=false;
  if(skip===document.activeElement)visit.focus({preventScroll:true})
 }
 function start(){
  $('.watch').hidden=false;$('.destination').hidden=true;
  v.play().catch(()=>{});
 }
 v.addEventListener('ended',reveal);
 v.onerror=()=>{if(v.isConnected){reveal();message('视频未能加载，可以直接体验作品')}};
 v.src=reel(i,'mp4');v.muted=true;start();
 skip.onclick=()=>{v.pause();reveal()};again.onclick=()=>{if(v.error)v.load();v.currentTime=0;start();skip.focus({preventScroll:true})};
 
 cleanup=()=>{v.onerror=null;v.pause();v.removeAttribute('src');v.load()};
 if(location.hash!=='#'+slugs[i])setHash(slugs[i])
}
function setHash(id){try{history.replaceState(null,'',location.href.split('#')[0]+(id?'#'+id:''))}catch{}}
function deepLink(){const id=slugs.indexOf(location.hash.slice(1));if(id>=0)openProject(id);else if(location.hash==='#works')catalog()}
window.addEventListener('hashchange',deepLink);
async function full(){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{message('可使用浏览器菜单进入全屏')}}
document.onfullscreenchange=()=>all('.full').forEach(b=>{b.querySelector('use').setAttribute('href',document.fullscreenElement?'#shrink':'#expand');b.querySelector('span').textContent=document.fullscreenElement?'退出全屏':'全屏演示'});
document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-go'))openProject(+b.dataset.go);else if(b.hasAttribute('data-replay')){closeViewer();replay()}else if(b.hasAttribute('data-home'))closeViewer();else if(b.hasAttribute('data-index'))catalog();else if(b.hasAttribute('data-about'))about();else if(b.matches('.full'))full()});
window.addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey)return;
 if(['1','2','3','4','5'].includes(e.key))openProject(indexOrder[+e.key-1]);
 if(e.key.toLowerCase()==='f')full();if(e.key.toLowerCase()==='i')catalog();
 if(project<0||e.target.matches("video"))return;
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();openProject(next(e.key==='ArrowRight'?1:-1))}
 if(e.code==='Space'&&$('video')&&!e.target.matches('button,video')){e.preventDefault();let v=$('video');v.paused?v.play():v.pause()}
});


deepLink();
