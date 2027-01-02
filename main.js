const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)];
const src=n=>'art/'+n.split('.')[0]+'.webp';
const items=[
 {name:'脆皮青年的宝藏地图',short:'脆皮青年',tag:'角色动画',en:'Character Animation',img:'poster0',url:'https://yunxiangyang80-dotcom.github.io/cypark/',link:'进入七站寻宝'},
 {name:'一影知蜀',tag:'数字皮影',en:'Digital Shadow Play',img:'scene.jpg',url:'https://yunxiangyang80-dotcom.github.io/yiyingzhishu/',link:'进入皮影手作台'},
 {name:'看不见的城市',tag:'声音与空间',en:'Invisible Cities',img:'city16',link:'体验网页片段'},
 {name:'问月计划',tag:'航天科普游戏',en:'Moon Mission',img:'moon',url:'https://ask-the-moon-yklc883u8v2.qoder.website/play/index.html',link:'进入登月游戏'},
 {name:'云小吞',tag:'个人互动网站',en:'Yuntun',img:'dog',url:'https://my-dog-lyfup8l7wos.qoder.zone/',link:'进入云小吞网站'}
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
const palette=['#ffe467','#83d9ff','#ffaccd','#b394ff','#c4b0ff','#ff4058','#85eab9','#ffca82'];
const cursors=names.map((label,i)=>{
 let node=document.createElement('div');node.className='pointer '+(i%3===0?'outline':'solid');node.style.setProperty('--cursor-color',palette[i%palette.length]);node.innerHTML='<svg viewBox="0 0 32 34"><use href="#point"/></svg>'+(i<12?'<label>'+label+'</label>':'');$('#pointers').append(node);
 return {node,i,label,caption:node.querySelector('label'),x:0,y:0,dx:0,dy:0,vx:0,vy:0,tx:0,ty:0,until:0,t:Math.random()*9,orbit:rand(0,Math.PI*2)};
});
// Collaborative editing is a repeating sequence: approach, edit, hold, restore.
const neutral=()=>({dx:0,dy:0,sx:1,sy:1,r:0,k:0,red:18,green:18,blue:18,outline:0});
const mixed=(a,b,t)=>Object.fromEntries(Object.keys(a).map(k=>[k,a[k]+(b[k]-a[k])*t]));
// The personalized pose is independent of every transient cursor animation.
let editing=false,selected=0,historyStack=[],tapTimes=[],wasPaused=false;
const layoutKey='yx:cover:studio:v1';
function readCover(){
 try{
  const a=JSON.parse(localStorage.getItem(layoutKey));
  if(Array.isArray(a)&&a.length===letters.length&&a.every((v,i)=>v&&v.ch===letters[i].ch&&
   ['x','y','s','r','red','green','blue'].every(k=>Number.isFinite(v[k]))&&Math.abs(v.x)<=1&&Math.abs(v.y)<=1&&v.s>=.34&&v.s<=1.81&&Math.abs(v.r)<=360&&[v.red,v.green,v.blue].every(c=>c>=0&&c<=255)))return a
 }catch{}
 return null
}
let cover=readCover();
function storeCover(data){
 cover=data;
 try{
  if(data)localStorage.setItem(layoutKey,JSON.stringify(data));
  else localStorage.removeItem(layoutKey);
  return true
 }catch{return false}
}
function snapshot(){
 return letters.map(({ch,pose:p})=>({ch,x:p.dx/W,y:p.dy/H,s:p.sx,r:p.r,red:p.red,green:p.green,blue:p.blue}))
}
function homePose(v){
 const a=cover?.[v.i];if(!a)return neutral();
 const dx=clamp(a.x*W,-v.fx,W-v.w-v.fx),dy=clamp(a.y*H,-v.fy,H-v.h-v.fy);
 return {...neutral(),dx,dy,sx:a.s,sy:a.s,r:a.r,red:a.red,green:a.green,blue:a.blue}
}
function animatedPose(v,p,colorWeight=0){
 if(!cover)return p;
 const a=homePose(v);
 for(const key of ['red','green','blue'])p[key]=a[key]+(p[key]-a[key])*colorWeight;
 p.dx+=a.dx;p.dy+=a.dy;p.r+=a.r;p.sx*=a.sx;p.sy*=a.sy;
 return p
}
function originalCover(){
 if(editing){savePose();letters.forEach(v=>paint(v,neutral()));selectLetter(selected);return}
 showTools(false);stopEdits();cancelManual();
 const ok=storeCover(null);
 assembling=false;stage.classList.remove('assembling');clock=Math.max(clock,4000);
 cursors.forEach(c=>{clearEditor(c);c.dragging=false});
 letters.forEach(v=>{v.el.style.opacity=1;paint(v,homePose(v))});nextEdit=clock+2300;
 message(ok?'已复原默认排版':'已复原，本次页面有效')
}
$('#restoreCover').onclick=originalCover;


function paint(v,p,selected=false,color='#121212'){
 if(v.bent){v.shape.setAttribute('d',paths[v.ch]);v.bent=false}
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
const guides=document.createElement('div');
guides.id='guides';guides.innerHTML='<i></i><i></i><b></b>';stage.append(guides);
const crewRoles=['Type','Grid','Intern','Motion','Shape','Chaos','Undo','Scale','Frame','Layout','Ink','Focus'];
const workBtn=$('.works-toggle');
let beckon=false,still=0,prevX=0,prevY=0;
workBtn.onpointerenter=()=>beckon=true;
workBtn.onpointerleave=()=>beckon=false;
function alignTool(v,p){
 guides.style.display='block';
 const x=v.fx+p.dx+v.w/2,y=v.fy+p.dy+v.h/2;
 const w=v.w*p.sx,h=v.h*p.sy;
 guides.children[0].style.left=x-w/2+'px';guides.children[1].style.top=y+h/2+'px';
 const label=guides.lastElementChild;
 label.style.left=clamp(x,58,W-58)+'px';label.style.top=clamp(y+h/2+9,2,H-21)+'px';
 label.textContent=Math.round(w)+' × '+Math.round(h);
}
function studio(dt){
 guides.style.display='none';
 const moving=manual||edits.find(e=>e.v.el.classList.contains('editing')&&['Scale','Stretch','Move','Shape'].includes(e.type))||duel;
 if(!assembling&&moving&&moving.v.pose)alignTool(moving.v,moving.v.pose);
 if(Math.abs(mx-prevX)+Math.abs(my-prevY)>2)still=0;else still+=dt;
 prevX=mx;prevY=my;
}
function gather(v,tx,ty){
 if(beckon&&v.i>=12)return [W-25-(v.i-12)*30,8+(v.i%2)*9];
 if(mx>0&&mx<W&&my>0&&my<H&&!held&&!manual){
  if(still>2600&&v.i>=10)return [mx+Math.cos(v.i*1.04+clock*.00045)*64,my+Math.sin(v.i*1.04+clock*.00045)*64];
  if(v.i===2)return [mx+34,my+33];
 }
 return [tx,ty]
}
const effects=document.createElement('div');effects.id='effects';stage.append(effects);
const roles={Move:5,Stretch:3,Scale:7,Rotate:0,Color:10,Shape:4,Outline:1};
let story=null,breakTime=0;
function dropStory(){
 if(story){paint(story.v,homePose(story.v));story.team.forEach(clearEditor);story=null}
 effects.replaceChildren();guides.style.display='none'
}
function storyFrame(dt){
 if(!story)return;
 const {v,kind,team,start}=story,t=clock-start;
 const phase=(a,b)=>ease(clamp((t-a)/(b-a),0,1)),a=phase(260,1050)-phase(1840,2540);
 let pose=neutral(),extra='';
 if(kind===0){
  pose.dx=-W*.08*a;pose.dy=-v.h*.24*a;pose.r=-13*a;pose.red+=209*a;
  for(let i=1;i<=3;i++)extra+='<div class="echo" style="opacity:'+a+';width:'+v.w+'px;height:'+v.h+'px;left:'+(v.fx+v.w*i*.48*a)+'px;top:'+(v.fy-v.h*.11*i*a)+'px">'+v.el.firstChild.outerHTML+'</div>';
  if(t>1120&&t<2350)extra+='<span class="marquee" style="left:'+(v.fx-W*.08)+'px;top:'+(v.fy-v.h*.35)+'px;width:'+(v.w*2.52+W*.08)+'px;height:'+v.h*1.35+'px"></span>';
 }else if(kind===1){
  pose.dx=(W-v.w-v.fx)*.78*a;pose.dy=-v.h*.31*Math.sin(a*Math.PI);pose.r=17*a;pose.red+=210*a
 }else if(kind===2){
  pose.k=14*(phase(0,420)-phase(680,980));pose.red+=198*(phase(0,450)-phase(640,960))
 }else{
  extra='<svg width="112" height="76" style="position:absolute;left:71%;top:70%"><path fill="none" stroke="#fc1747" stroke-width="2" pathLength="1" stroke-dasharray="'+a+' 1" d="M47 36C-5 -12 108 1 47 36C122 -9 119 81 47 36C93 92 1 80 47 36C-2 82 -18 -6 47 36"/></svg>'
 }
 animatedPose(v,pose,Math.min(1,Math.max(0,(pose.red-18)/175)));
 effects.innerHTML=extra;paint(v,pose,a>.04,palette[5]);
 team.forEach((c,j)=>{
  let x=v.fx+pose.dx+v.w*(j?.28:.94),y=v.fy+pose.dy;
  if(kind===0&&j)x+=v.w*1.4*a;
  if(kind===2){x=W*(c.i===15?.78:.1+.046*j);y=H*(c.i===15?.65:.91)}
  if(kind===3){let pt=effects.querySelector('path');let z=pt.getPointAtLength(pt.getTotalLength()*a);x=W*.71+z.x;y=H*.7+z.y}
  const blend=1-Math.exp(-dt/(j?99:55));c.x+=(clamp(x,4,W-31)-c.x)*blend;c.y+=(clamp(y,2,H-35)-c.y)*blend;
  c.node.style.transform='translate3d('+c.x+'px,'+c.y+'px,0)';c.node.classList.toggle('flip',c.x>W-75)
 });
 if(t>2620){dropStory();nextEdit=clock+interval()}
 return new Set(team)
}
function scene(){
 const kind=still>12000&&breakTime!==1?3:(wave%12===11?2:Math.floor(Math.random()*2));
 if(kind===3)breakTime=1;
 const team=(kind===2?[15,...Array.from({length:12},(_,i)=>i)]:kind===3?[2]:[5,6]).map(i=>cursors[i]);
 team.forEach((c,i)=>setEditor(c,kind===2?(i?'':'Boss'):kind===3?'Sketch':i?'Undo':kind===1?'Steal':'Copy'));
 story={v:letters[11],kind,team,start:clock}
}
function tooling(){
 if(story||assembling)return;
 let e=edits.find(e=>e.type==='Shape'&&e.v.el.classList.contains('editing'));
 if(!e){if(effects.firstChild)effects.replaceChildren();return}
 let {v}=e;
 const bend=clamp(v.pose.k*.85,-22,22);
 if('YXNA'.includes(v.ch)){
  const path=paths[v.ch].replace(/^M([0-9]+) 0H([0-9]+)/,(_,x,y)=>'M'+x+' 0C'+(+x+7)+' '+bend+' '+(+y-7)+' '+bend+' '+y+' 0');
  v.shape.setAttribute('d',path);v.bent=true
 }
 effects.innerHTML='<svg style="position:absolute;overflow:visible;transform:'+v.el.style.transform+';width:'+v.w+'px;height:'+v.h+'px" viewBox="0 0 100 170" preserveAspectRatio="none"><path fill="none" stroke="#6383ff" stroke-width="1.2" d="M0 0L42 15M100 170L56 150M0 0C42 15 56 150 100 170"/><circle cx="42" cy="15" r="3" fill="#6383ff"/><circle cx="56" cy="150" r="3" fill="#6383ff"/></svg>'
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
 if(duel.v!==except)paint(duel.v,homePose(duel.v));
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
 animatedPose(v,p,tint);paint(v,p,t>340&&t<4790,palette[crew[0].i%8]);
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

function stopEdits(except=null){dropStory();endDuel(except);
 edits.forEach(e=>{if(e.v!==except)paint(e.v,homePose(e.v));clearEditor(e.c)});
 edits=[];nextEdit=clock+interval();
}
function cancelManual(){
 if(!manual)return;paint(manual.v,homePose(manual.v));clearEditor(manual.c);manual=null;stage.classList.remove('letter-drag');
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
  const v=pick(available),type=pick(v.ch==='I'?types.filter(t=>!['Shape','Rotate'].includes(t)):types),c=agents.find(q=>q.i===roles[type])||pick(agents);
  used.push(v);agents.splice(agents.indexOf(c),1);types.splice(types.indexOf(type),1);
  if(j===0)lastPick=v.i;
  const rate=[1.3,1.08,1][speed],delay=j*rand(130,275),approach=rand(300,440)*rate,change=rand(400,600)*rate,hold=rand(240,465)*rate,restore=rand(460,625)*rate;
  edits.push({v,c,type,p:prepareEdit(v,type),start:clock+delay,approach,change,hold,restore});
  setEditor(c,type==='Color'?'Pick':type==='Shape'?'Pen':type);
 }
}
function updateEdits(dt){
 if(manual){let c=cursors[6];attachCursor(c,manual.v,{...manual.p,dx:manual.p.dx-manual.v.w,dy:manual.p.dy+manual.v.h},dt,true);return new Set([manual.c,c])}
 if(story&&!held)return storyFrame(dt);
 if(held){if(story)dropStory();if(duel||edits.length)stopEdits();return new Set()}
 if(!duel&&!edits.length&&clock>=nextEdit){
  if(wave%4===3){scene();wave++;return storyFrame(dt)}
  if(mode==='duel'&&wave%3===1)startDuel();
  if(!duel||speed>0)startEdits();
  wave++;
 }
 const reserved=duel?pull(dt):new Set();
 edits=edits.filter(e=>{
  let t=clock-e.start,begin=e.approach,end=begin+e.change,rest=end+e.hold,done=rest+e.restore;
  if(t>=done){paint(e.v,homePose(e.v));clearEditor(e.c);return false}
  reserved.add(e.c);
  if(t<0)return true;
  if(e.type==='Color'){const rgb=palette[(e.v.i+3)%8];[e.p.red,e.p.green,e.p.blue]=[1,3,5].map(i=>parseInt(rgb.slice(i,i+2),16));if(t<begin*.5){const other=cursors[(e.v.i+3)%8];e.c.x=other.x;e.c.y=other.y;e.c.node.style.transform='translate('+other.x+'px,'+other.y+'px)';return true}}
  const amount=t<begin?0:t<end?ease((t-begin)/e.change):t<rest?1:1-ease((t-rest)/e.restore);
  const p=animatedPose(e.v,mixed(neutral(),e.p,amount),['Color','Outline'].includes(e.type)?amount:0);paint(e.v,p,t>begin*.72&&t<done-70,palette[e.c.i%palette.length]);attachCursor(e.c,e.v,p,dt,t<begin);
  return true;
 });
 if(!edits.length&&duel&&speed===2&&(clock-duel.start)<2350)startEdits();
 if(!edits.length&&!duel&&clock>=nextEdit)nextEdit=clock+interval();
 return reserved;
}
function dragStart(e,v){
 if(editing){
  if(e.button!==0)return false;savePose();selectLetter(v.i);
  const c=cursors[v.i];manual={v,c,id:e.pointerId,x:e.clientX,y:e.clientY,from:{...v.pose},p:v.pose};stage.setPointerCapture(e.pointerId);stage.classList.add('letter-drag');return true
 }
 if(assembling||e.button!==0)return false;
 const pose={...(v.pose||neutral())};if(manual)cancelManual();stopEdits(v);
 const c=cursors[1];setEditor(c,'Align');manual={v,c,id:e.pointerId,x:e.clientX,y:e.clientY,from:pose,p:pose,returning:false};
 paint(v,pose,true,palette[c.i%palette.length]);stage.classList.add('letter-drag');stage.setPointerCapture?.(e.pointerId);
 $('#motion-status').textContent='松手，让光标把字母送回去';return true;
}
function dragMove(e){
 if(!manual||manual.returning||e.pointerId!==manual.id)return;
 let m=manual,v=m.v,p={...m.from};
 p.dx=clamp(m.from.dx+e.clientX-m.x,-v.fx+2,W-v.fx-v.w-2);
 p.dy=clamp(m.from.dy+e.clientY-m.y,-v.fy+2,H-v.fy-v.h-2);
 if(Math.abs(p.dx)<8)p.dx=0;if(Math.abs(p.dy)<8)p.dy=0;
 m.p=p;paint(v,p,true,palette[m.c.i%palette.length]);attachCursor(m.c,v,p,16);
}
function dragEnd(e){
 if(editing&&manual&&manual.id===e.pointerId){manual=null;stage.classList.remove('letter-drag');return}
 if(!manual||manual.returning||e.pointerId!==manual.id)return;
 manual.returning=true;manual.release=performance.now();manual.from={...manual.p};stage.classList.remove('letter-drag');
 if(reduced.matches){cancelManual();$('#motion-status').textContent='拖动字母';}
 else $('#motion-status').textContent='正在对齐…';
}
function updateManual(time){
 if(!manual||!manual.returning)return;
 let m=manual,q=ease(clamp((time-m.release)/680,0,1)),p=mixed(m.from,homePose(m.v),q);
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
   v.el.style.width=v.w+'px';v.el.style.height=gh+'px';paint(v,homePose(v));
  })
 });
 cursors.forEach(v=>{v.node.hidden=W<680&&v.i>11&&v.i!==15;v.x=clamp(v.x,0,W-28);v.y=clamp(v.y,5,H-32);v.until=0});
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
    let base=homePose(v),x=v.sx+(v.fx+base.dx-v.sx)*q,y=v.sy+(v.fy+base.dy-v.sy)*q,r=v.angle*(1-q)+base.r*q,scale=1+(base.sx-1)*q;
    v.el.style.opacity=appear;
    v.el.style.transform='translate3d('+x+'px,'+y+'px,0) rotate('+r+'deg) scale('+scale+')';
    v.select.style.opacity=1-clamp((t-150-v.duration)/280,0,1);
    let c=cursors[v.i],a=r*Math.PI/180,cx=v.w/2,cy=v.h/2;
    let pointX=x+cx+(cx*Math.cos(a)+cy*Math.sin(a))*scale,pointY=y+cy+(cx*Math.sin(a)-cy*Math.cos(a))*scale;
    if(p<1||t<150+v.duration+330){
     c.x=clamp(pointX-1,2,W-34);c.y=clamp(pointY-1,3,H-33);c.node.style.transform='translate3d('+c.x+'px,'+c.y+'px,0)';c.until=0;c.dragging=true;c.node.classList.toggle('is-editing',p<.9);c.node.classList.toggle('flip',c.x>W-73);
    }else if(c.dragging){c.dragging=false;clearEditor(c)}
   });
  }else if(assembling){
   assembling=false;stage.classList.remove('assembling');$('#motion-status').textContent='拖动字母 / 按住空白处聚集';
   letters.forEach(v=>{v.el.style.opacity='1';paint(v,homePose(v));});
   cursors.forEach(c=>{c.dragging=false;clearEditor(c);target(c);});
  }
  const reserved=scatter?new Set():updateEdits(dt);
  studio(dt);tooling();if(still<500)breakTime=0;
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
   if(!scatter)[tx,ty]=gather(v,tx,ty);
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
document.addEventListener('visibilitychange',()=>{last=0});window.addEventListener('resize',()=>{if(stage.clientWidth!==W||stage.clientHeight!==H){const active=editing,idx=selected;
 if(active)changeMode(false);layout();if(assembling)replay();
 if(active){changeMode(true);selectLetter(idx)}}});
reduced.addEventListener('change',()=>{if(editing)changeMode(false);replay()});replay();requestAnimationFrame(tick);
let project=-1,cleanup=()=>{},timer;
function message(s){let el=$('#notice');(dialog.open?dialog:document.body).append(el);el.textContent=s;el.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>el.classList.remove('show'),2100)}
function resetContent(){dialog.classList.remove('index-mode','cinema','notebook');cleanup();cleanup=()=>{};all('video').forEach(v=>v.pause());content.innerHTML='';dialog.scrollTop=0;project=-1;held=false;mx=my=-1000}
function display(label){if(editing)changeMode(false);showTools(false);cancelManual();stopEdits();if(!assembling)$('#motion-status').textContent='拖动字母 / 按住空白处聚集';dialog.setAttribute('aria-label',label);if(!dialog.open)dialog.showModal();dialog.scrollTop=0;document.body.style.overflow='hidden'}
function closeViewer(){dialog.querySelector('.dissolve')?.remove();beckon=false;replay();setHash("");if(dialog.open)dialog.close();document.body.append($('#notice'));resetContent();last=0;document.body.style.overflow=''}
dialog.oncancel=e=>{e.preventDefault();closeViewer()};
function leaveStudio(){if(editing)changeMode(false);
 if(stage.classList.contains('leaving'))return;
 if(reduced.matches||dialog.open)return catalog();
 stopEdits();cancelManual();
 cursors.slice(0,12).forEach((c,i)=>{
 const v=letters[i];c.node.animate([{transform:'translate('+c.x+'px,'+c.y+'px)'},{offset:.24,transform:'translate('+(v.fx+v.w-12)+'px,'+v.fy+'px)'},{transform:'translate('+(v.fx+v.w)+'px,'+(v.fy+(i%2?-1:1)*H)+'px)'}],{duration:415,delay:i*8})});
 stage.classList.add('leaving');guides.style.display='none';
 letters.forEach((v,i)=>v.el.animate([{opacity:1},{translate:'0 '+(i%2?'-':'')+'90vh',rotate:(i%2?-13:13)+'deg',opacity:0}],{duration:360,delay:i*13,fill:'forwards',easing:'cubic-bezier(.68,0,.94,.66)'}));
 setTimeout(()=>{stage.classList.remove('leaving');letters.forEach(v=>v.el.getAnimations().forEach(a=>a.cancel()));if(!dialog.open)catalog()},505)
}

function animatedIndexPointer(rows){
 const glyphs=["<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\"><g class=\"cursor-spin\"><path d=\"M16 3V29M3 16H29M7 7L25 25M25 7L7 25\" stroke=\"#ffd756\" stroke-width=\"4\" stroke-linecap=\"round\"/></g></svg>","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\"><g stroke=\"#e5ad6c\" stroke-width=\"2.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"><path class=\"rod-left\" d=\"M6 3L13 16 4 28\"/><path class=\"rod-right\" d=\"M26 3L19 16 28 28\"/><path d=\"M16 6V12M16 20V28\"/></g><circle cx=\"16\" cy=\"16\" r=\"3.1\" fill=\"#e5ad6c\"/></svg>","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\"><g class=\"cursor-wave\"><circle cx=\"16\" cy=\"16\" r=\"13\" stroke=\"#dededc\" stroke-opacity=\".65\" fill=\"none\" stroke-width=\"1.25\"/><circle cx=\"16\" cy=\"16\" r=\"7\" stroke=\"#dededc\" stroke-width=\"1.5\" fill=\"none\"/><circle cx=\"16\" cy=\"16\" r=\"3\" fill=\"#dededc\"/></g></svg>","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\"><circle cx=\"16\" cy=\"16\" r=\"13\" stroke=\"#bce3ff\" stroke-width=\"1.3\" fill=\"none\" stroke-opacity=\".8\"/><circle cx=\"16\" cy=\"16\" r=\"5.4\" fill=\"#91c8ff\"/><g class=\"orbit-spin\"><circle cx=\"24.8\" cy=\"6.4\" r=\"2.7\" fill=\"#f2faff\"/></g></svg>","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"76\" height=\"40\" viewBox=\"0 0 76 40\"><g transform=\"translate(0 8)\"><g class=\"cursor-paw paw-0\"><g fill=\"#ffcd34\"><path d=\"M7.5 22.1C7.5 16.8 11.6 14 16 14s8.5 2.8 8.5 8.1c0 3.3-3.1 4.9-8.5 4.9s-8.5-1.6-8.5-4.9Z\"/><ellipse cx=\"7.5\" cy=\"12.2\" rx=\"3.1\" ry=\"3.9\" transform=\"rotate(-23 7.5 12.2)\"/><ellipse cx=\"16\" cy=\"7.9\" rx=\"3.1\" ry=\"3.8\"/><ellipse cx=\"24.5\" cy=\"12.2\" rx=\"3.1\" ry=\"3.9\" transform=\"rotate(23 24.5 12.2)\"/></g></g></g><g transform=\"translate(22 0)\"><g class=\"cursor-paw paw-1\"><g fill=\"#ffcd34\"><path d=\"M7.5 22.1C7.5 16.8 11.6 14 16 14s8.5 2.8 8.5 8.1c0 3.3-3.1 4.9-8.5 4.9s-8.5-1.6-8.5-4.9Z\"/><ellipse cx=\"7.5\" cy=\"12.2\" rx=\"3.1\" ry=\"3.9\" transform=\"rotate(-23 7.5 12.2)\"/><ellipse cx=\"16\" cy=\"7.9\" rx=\"3.1\" ry=\"3.8\"/><ellipse cx=\"24.5\" cy=\"12.2\" rx=\"3.1\" ry=\"3.9\" transform=\"rotate(23 24.5 12.2)\"/></g></g></g><g transform=\"translate(44 8)\"><g class=\"cursor-paw paw-2\"><g fill=\"#ffcd34\"><path d=\"M7.5 22.1C7.5 16.8 11.6 14 16 14s8.5 2.8 8.5 8.1c0 3.3-3.1 4.9-8.5 4.9s-8.5-1.6-8.5-4.9Z\"/><ellipse cx=\"7.5\" cy=\"12.2\" rx=\"3.1\" ry=\"3.9\" transform=\"rotate(-23 7.5 12.2)\"/><ellipse cx=\"16\" cy=\"7.9\" rx=\"3.1\" ry=\"3.8\"/><ellipse cx=\"24.5\" cy=\"12.2\" rx=\"3.1\" ry=\"3.9\" transform=\"rotate(23 24.5 12.2)\"/></g></g></g></svg>"];
 const pointer=document.createElement('span');pointer.className='index-pointer';pointer.hidden=true;pointer.setAttribute('aria-hidden','true');dialog.append(pointer);
 const ctrl=new AbortController(),on=(el,name,fn,opts={})=>el.addEventListener(name,fn,{...opts,signal:ctrl.signal});
 let active=null,kind=-1;
 function hide(){if(active)active.classList.remove('has-project-pointer');active=null;pointer.hidden=true;kind=-1}
 function move(e,row){
  if(e.pointerType!=='mouse'||reduced.matches||!dialog.classList.contains('index-mode')){hide();return}
  const i=+row.dataset.preview;
  if(active!==row){hide();active=row;row.classList.add('has-project-pointer')}
  if(kind!==i){kind=i;pointer.innerHTML=glyphs[i];pointer.dataset.kind=i}
  pointer.hidden=false;
  pointer.style.transform='translate3d('+(e.clientX-(i===4?38:16))+'px,'+(e.clientY-16)+'px,0)';
 }
 rows.forEach(row=>{on(row,'pointerenter',e=>move(e,row));on(row,'pointermove',e=>move(e,row));on(row,'pointerleave',hide);on(row,'pointercancel',hide)});
 on(window,'blur',hide);on(window,'scroll',hide,{capture:true,passive:true});on(window,'keydown',hide);on(reduced,'change',hide);on(document,'visibilitychange',hide);
 const previous=cleanup;cleanup=()=>{ctrl.abort();hide();pointer.remove();previous()};
}

function indexMotion(rows){
 animatedIndexPointer(rows);
 if(reduced.matches)return;
 rows.forEach((r,j)=>{
 const id=Number(r.dataset.preview);
 r.classList.add('line'+id);
 r.style.setProperty('--lag',j*55+'ms');
 let c=document.createElement('span');c.className='penCursor';c.innerHTML='<svg viewBox="0 0 32 34"><use href="#point"/></svg>';c.style.color=palette[j];r.appendChild(c);

 })
}


function catalog(){setHash("works");
 resetContent();dialog.classList.add('index-mode');
 const descriptions=['进入互动地图，探索原创手绘 IP、打卡站点与奖牌收集。','拼装影偶、设置关节，用自己的手势登台演影。','循着声音穿过灰域，让迷雾中的城市逐渐显形。','检查天气、火箭和发射窗口，再决定是否点火。','以云小吞为主角，把日常记录变成互动的网站。'];
 const order=indexOrder;
 content.innerHTML='<section class="interactive-index"><div class="index-list">'+order.map((i,j)=>'<button class="pick project-row" data-preview="'+i+'" aria-pressed="false"><span class="project-number">'+String(j+1).padStart(2,'0')+'</span><strong>'+'<span class="wide-name">'+items[i].name+'</span><span class="short-name">'+title(i)+'</span></strong><em>'+items[i].en+'</em><span class="project-arrow">↘</span></button>').join('')+'</div><div class="index-caption"><p></p><button class="index-enter">播放短片 ↗</button></div><div class="index-hint">点击项目，查看作品</div></section>';
 let selected=0;const rows=all('.project-row'),enter=$('.index-enter');
 function select(i){
  if(selected===i&&rows.some(r=>r.classList.contains('active')))return;
  selected=i;rows.forEach(r=>{let on=+r.dataset.preview===i;r.classList.toggle('active',on);r.setAttribute('aria-pressed',String(on))});
  $('.index-caption p').textContent=descriptions[i];enter.dataset.go=i;enter.textContent=i===0?'进入项目网站 ↗':'播放短片 ↗';
 }
 rows.forEach(r=>{
  r.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')select(+r.dataset.preview)});
  r.addEventListener('focus',()=>select(+r.dataset.preview));
  r.addEventListener('click',e=>{select(+r.dataset.preview);openProject(selected)});
 });
 indexMotion(rows);display('作品索引');select(order[0]);
}
function about(){
 const origin=project;
 resetContent();setHash('about');dialog.classList.add('notebook');
 const stories=[
 ['01','脆皮青年的宝藏地图','手绘 IP · AI 动画','把七种年轻人的日常状态画成七个角色。香蕉被一张张催促消息包围，动作要让人一眼看出它在挣扎。','拖动分界线，对比手绘原稿与动态版本。'],
 ['02','一影知蜀','品牌设计 · 数字皮影','把关羽拆成躯干、上下臂、手掌和兵器等部件，用关节连接。手掌移动时，前臂和上臂一起转动，刀跟着手走。','选中片尾的红色杆头，拖动关羽的双臂。'],
 ['03','问月计划','四人团队负责人 · Godot','发射前，玩家依次核对天气、火箭状态和发射窗口，再决定立即发射或暂缓。三项检查共同决定发射按钮何时可用。','画面节选自发射准备关卡。'],
 ['04','云小吞','网页交互 · 角色反馈','从狗狗的表情出发，把拖拽、松手和快门变成三种回应。访客可以和云小吞互动，也可以把瞬间留在拍立得里。','画面节选自网站的拉伸与拍照互动。'],
 ['05','看不见的城市','多媒体出版物 · 声音交互','从卡尔维诺的文字出发，让读者先听到城市，再看见它。穿过灰域找到声源，城市显形，在回声塔阅读记忆。','作品集提供网页片段，展示循声显形的过程。']
 ];
 content.innerHTML='<article class="journal"><div class="self"><div><small>Chengdu　/　Visual Design + Code</small><h1>杨云翔<br><em>Yunxiang Yang</em></h1></div><div><h2>四川大学 · 视觉传达设计</h2><p>2024 — 2028　辅修软件工程<br>校级综合三等奖学金</p><p>我喜欢让画里的角色动起来。用手指操纵关羽，跟着声音在雾中寻找一座城，也用 AI 探索手绘角色的动作。</p><p>Procreate　Illustrator　可灵　小云雀<br>After Effects　Godot　JavaScript</p><div class="contact"><a id="cv" download="杨云翔_交互设计实习简历_含作品集.pdf">交互设计简历 ↓</a><a href="mailto:2477280593@qq.com">2477280593@qq.com ↗</a></div></div></div><div class="backstage">Behind the scenes <span>制作笔记</span></div>'+stories.map(([num,name,role,copy,note],j)=>'<section><div class="still">'+(j===0?'<img alt="动态香蕉" src="'+asset('art/banana.webp')+'"><img alt="手绘香蕉" class="source" src="'+asset('art/ip1.webp')+'"><span></span><input aria-label="手绘与动态对比" type="range" min="0" max="100" value="50">':'<img alt="'+name+'片段" src="'+asset('art/'+slugs[indexOrder[j]]+'-strip.jpg')+'">')+'</div><div><small>'+num+'　/　'+role+'</small><h2>'+name+'</h2><p>'+copy+'</p><p>'+note+'</p><button data-go="'+indexOrder[j]+'">'+(indexOrder[j]===0?'进入项目网站 ↗':'播放短片 ↗')+'</button></div></section>').join('')+'<button data-index>↖　返回作品索引</button></article>';
 $('#cv').href=asset('art/interaction-cv.pdf');
 if(location.protocol==='file:'&&!window.embedded){
 const script=document.createElement('script');script.src='art/local-cv.js?v=11';document.head.append(script);
 script.onload=()=>{if($('#cv'))$('#cv').href=window.localCV}
 }
 $('.still input').oninput=e=>e.target.parentElement.style.setProperty('--divide',e.target.value+'%');
 display('关于杨云翔与制作笔记');dialog.scrollTop=0;dialog.querySelector('.panel').scrollTop=0
}


const slugs=['cypark','shadow','city','moon','yuntun'];
const reel=(i,ext)=>srcVideo(slugs[i]+'.'+ext);
function srcVideo(f){return window.films?.[f]||'reels/'+f+(f==='city.mp4'?'?v=20261230-literary':'')}
function two(n){return String(n).padStart(2,'0')}
function next(delta){return indexOrder[(indexOrder.indexOf(project)+delta+5)%5]}
const asset=f=>window.embedded?.[f]||f;
const stamp=t=>two(Math.floor((t||0)/60))+':'+two(Math.floor((t||0)%60));
let lastVol=.65;
function openProject(i){
 // CyPARK already includes its introduction film; enter the live project directly.
 if(i===0){
  if(location.hash==='#cypark')setHash('works');
  location.assign(items[0].url);
  return;
 }
 const from=project;
 resetContent();project=i;
 const p=items[i],pos=indexOrder.indexOf(i)+1,slug=slugs[i];
 dialog.classList.add('cinema');
 content.innerHTML='<section tabindex="-1" class="screen '+slug+'"><video playsinline muted preload="metadata" aria-label="'+p.name+'宣传片"></video>'+
 '<div class="topHud"><button data-index>↖　INDEX</button><button data-about>关于我</button><span>'+two(pos)+' / 05</span></div>'+
 '<div class="bottomHud"><div class="bigTitle"><div><small>'+p.en+'</small><h2>'+p.name+'</h2></div><div class="jump"><button id="skip">跳过视频 ⇥</button><a id="visit" '+(p.url?'target="_blank" rel="noopener noreferrer" href="'+p.url+'"':'href="city.html"')+'>直接体验 ↗</a></div></div>'+
 '<div id="seek"><b></b><output></output><input aria-label="播放进度" id="progress" type="range" min="0" max="1000" value="0"></div>'+
 '<div class="deck"><button id="toggle" aria-label="播放或暂停">Ⅱ</button><time></time><button id="sound">开启声音</button><input id="volume" type="range" min="0" max="1" step=".05" aria-label="音量"><button data-go="'+next(-1)+'" aria-label="上一项目">←</button><button data-go="'+next(1)+'" aria-label="下一项目">→</button><button class="full" aria-label="全屏演示"><svg><use href="#expand"/></svg><span hidden>全屏演示</span></button></div></div>'+
 '<span class="cineCursor"></span><div class="opening"><i></i><strong>'+p.name+'</strong></div></section>';
 display(p.name);
 const box=$('.screen'),v=$('.screen video'),visit=$('#visit'),progress=$('#progress'),bar=$('#seek'),thumb=$('#seek output'),toggle=$('#toggle'),sound=$('#sound'),volume=$('#volume'),cursor=$('.cineCursor');
 box.focus({preventScroll:true});
 let sleep,clickTimer,ended=false,disposed=false,disposeEnd=()=>{};
 function wake(){
  box.classList.remove('clean');clearTimeout(sleep);
  if(wanted===null&&!v.paused&&!ended)sleep=setTimeout(()=>{if(!box.matches(':focus-within')||document.activeElement===box||!document.activeElement.matches(':focus-visible'))box.classList.add('clean')},2200)
 }
 const seekEvents=new AbortController(),listen=(el,name,fn)=>el.addEventListener(name,fn,{signal:seekEvents.signal});
 let wanted=null,drag=null,requested=false,resume=false,seekingSince=0,stalledSince=0,retried=false,attaching=false,blobURL='',pull=null,watch=0,attempts=0;
 const source=reel(i,'mp4'),readout=box.querySelector('time'),hint=document.createElement('span');
 hint.className='seekHint';hint.setAttribute('role','status');bar.append(hint);
 const validTime=()=>Number.isFinite(v.duration)&&v.duration>0;
 function clockline(){
  if(disposed||ended)return;
  const seconds=validTime()?v.duration:0;
  const q=clamp(wanted??(seconds?v.currentTime/seconds:0),0,1);
  progress.value=Math.round(q*1000);bar.style.setProperty('--pos',q*100+'%');
  const current=seconds?stamp(q*seconds):wanted===null?'00:00':Math.round(q*100)+'%';
  readout.textContent=current+' / '+(seconds?stamp(seconds):'--:--');
  progress.setAttribute('aria-valuetext',readout.textContent);
  const buffer=v.buffered;
  const loaded=buffer.length&&seconds?buffer.end(buffer.length-1)/seconds:0;
  bar.style.setProperty('--loaded',Math.min(1,loaded)*100+'%')
 }
 function finishSeek(error){
  if(wanted===null)return;
  const playAgain=resume;wanted=null;drag=null;requested=false;resume=false;
  clearInterval(watch);watch=0;pull?.abort();pull=null;
  box.classList.remove('scrubbing');hint.textContent='';clockline();wake();
  if(error)message(error);
  if(playAgain&&!disposed&&!ended)play()
 }
 function stopSeek(){
  clearInterval(watch);watch=0;pull?.abort();pull=null;seekEvents.abort();
  if(blobURL){URL.revokeObjectURL(blobURL);blobURL=''}
 }
 // Only use a local blob if sequential delivery has stopped making progress.
 async function rescue(){
  if(retried||!/^https?:$/.test(location.protocol))return;
  retried=true;pull=new AbortController();const ticket=pull;
  try{
   const r=await fetch(source,{signal:ticket.signal});if(!r.ok)throw Error('fetch');
   const blob=await r.blob();if(!blob.size||pull!==ticket||wanted===null||disposed||ended)return;
   blobURL=URL.createObjectURL(blob);requested=false;attaching=true;attempts=0;
   v.src=blobURL;v.preload='auto';v.load()
  }catch(err){if(!ticket.signal.aborted&&wanted!==null)hint.textContent='等待视频缓冲…'}
 }
 function trySeek(){
  if(disposed||ended||wanted===null||drag!==null)return;
  const now=performance.now();
  if(now-seekingSince>30000){finishSeek('暂时无法跳到这里，请稍后再试');return}
  if(!validTime()||v.readyState===0||attaching){hint.textContent='正在读取视频…';return}
  const target=wanted*v.duration,ready=v.seekable;
  const atTarget=Math.abs(v.currentTime-target)<.14;
  if(!v.seeking&&atTarget&&(v.readyState>=2||wanted===1)){
   const tail=wanted===1;finishSeek();if(tail)end();return
  }
  let canSeek=false;
  for(let j=0;j<ready.length;j++)if(ready.start(j)<=target+.002&&ready.end(j)>=target-.002){canSeek=true;break}
  if(requested&&v.seeking){if(now-stalledSince>2700)rescue();hint.textContent='正在定位…';return}
  if(requested&&atTarget){hint.textContent='正在缓冲…';return}
  if(!canSeek||attempts>=2){
   hint.textContent='正在缓冲至 '+stamp(target)+'…';
   if(((!ready.length||ready.end(ready.length-1)===0)&&now-seekingSince>180)||now-stalledSince>2200)rescue();
   return
  }
  try{
   requested=true;attempts++;hint.textContent='正在定位…';v.currentTime=target
  }catch{requested=false}
 }
 function aimAt(q){
  if(wanted===null){
   resume=!v.paused||v.readyState===0&&!v.error;
   v.preload='auto';v.pause();clearTimeout(clickTimer);clearTimeout(sleep);box.classList.remove('clean');box.classList.add('scrubbing')
  }
  wanted=clamp(q,0,1);mediaState();requested=false;attempts=0;seekingSince=stalledSince=performance.now();clockline();
  if(!watch)watch=setInterval(trySeek,150);
  if(drag===null)trySeek()
 }
 function ratio(ev){const b=bar.getBoundingClientRect();return clamp((ev.clientX-b.left)/b.width,0,1)}
 listen(progress,'pointerdown',ev=>{
  if(ev.button!==0||drag!==null)return;
  ev.preventDefault();progress.focus({preventScroll:true});drag=ev.pointerId;progress.setPointerCapture(ev.pointerId);
  aimAt(ratio(ev))
 });
 listen(progress,'pointermove',ev=>{if(drag===ev.pointerId)aimAt(ratio(ev))});
 const release=ev=>{if(ev.pointerId!==drag)return;
  if(ev.type==='pointerup')aimAt(ratio(ev));drag=null;trySeek()
 };
 for(const name of ['pointerup','pointercancel','lostpointercapture'])listen(progress,name,release);
 listen(progress,'input',()=>{if(drag===null)aimAt(+progress.value/1000)});
 listen(v,'progress',()=>{stalledSince=performance.now();clockline();trySeek()});
 listen(v,'loadedmetadata',()=>{attaching=false;trySeek()});
 for(const name of ['durationchange','canplay','seeked','loadeddata'])listen(v,name,trySeek);
 listen(v,'play',()=>{if(wanted!==null)v.pause()});


 function mediaState(){wake();toggle.textContent=(wanted!==null?!resume:v.paused)?'▶':'Ⅱ';cursor.textContent=toggle.textContent;sound.textContent=v.muted||!v.volume?'开启声音':'静音';volume.value=v.muted?0:v.volume}
 function play(){if(!disposed&&!ended)v.play().catch(()=>{if(!disposed&&!ended)mediaState()})}
 const flip=()=>{if(wanted!==null){resume=!resume;mediaState();return}v.paused?play():v.pause()};
 box.onpointermove=e=>{wake();cursor.style.left=e.clientX+'px';cursor.style.top=e.clientY+'px';cursor.hidden=e.target!==v};
 const indexBtn=box.querySelector('.topHud [data-index]');
 let indexTap=0;
 indexBtn.onpointerup=e=>{
   if(e.pointerType!=='touch'||!indexBtn.contains(document.elementFromPoint(e.clientX,e.clientY)))return;
   clearTimeout(indexTap);indexTap=setTimeout(()=>{if(!disposed&&indexBtn.isConnected)catalog()},190)
 };
 indexBtn.onclick=()=>clearTimeout(indexTap);
 box.onfocusin=wake;box.onpointerdown=wake;box.onkeydown=wake;
 v.onclick=e=>{if(e.pointerType==='touch'){if(v.paused)play();wake();return}clearTimeout(clickTimer);clickTimer=setTimeout(flip,200)};
 v.ondblclick=()=>{clearTimeout(clickTimer);full()};
 toggle.onclick=flip;v.onplay=v.onpause=v.onvolumechange=mediaState;
 sound.onclick=()=>{if(v.muted||!v.volume){v.volume=lastVol||.65;v.muted=false}else v.muted=true;mediaState()};
 volume.oninput=()=>{v.volume=lastVol=+volume.value;v.muted=!lastVol};

 bar.onpointermove=e=>{
 const b=bar.getBoundingClientRect(),q=clamp((e.clientX-b.left)/b.width,0,.999),j=Math.floor(12*q);
 thumb.style.backgroundImage='url("'+asset('art/'+slug+'-strip.jpg')+'")';thumb.style.backgroundPosition=(j%4)*100/3+'% '+Math.floor(j/4)*50+'%';
 thumb.textContent=stamp(q*v.duration);thumb.style.left=clamp(q*b.width,78,b.width-78)+'px'
 };
 v.ontimeupdate=v.onloadedmetadata=clockline;v.onplaying=()=>{wake();if(!navigator.connection?.saveData)warm(i)};
 function end(){
  if(ended||disposed)return;ended=true;stopSeek();clearTimeout(clickTimer);v.pause();wake();box.classList.add('done');
  const end=document.createElement('section');end.className='finale';box.append(end);
  end.innerHTML='<div class="scene"></div><div class="endCopy"><small>'+p.en+'</small><h2>'+p.name+'</h2><p></p><div class="actions"></div></div><div class="footNav"><button id="againFilm">↻ 重播</button><button data-go="'+next(1)+'">下一件　'+title(next(1))+' ↘</button></div>';
  if(i===2){const back=end.querySelector('.footNav button:last-child');back.removeAttribute('data-go');back.textContent='回到封面 ↖';back.onclick=endRoll}
  visit.textContent=p.link+' ↗';$('.actions').append(visit);$('#againFilm').onclick=()=>openProject(i);
  disposeEnd=finale(i,end)||(()=>{});box.focus({preventScroll:true});
 }
 $('#skip').onclick=end;v.onended=()=>{if(wanted===null||wanted===1)end()};v.onerror=()=>{if(!disposed){end();message('未能播放，仍可直接体验作品')}};
 if(!p.url&&window.cityHTML)visit.onclick=ev=>{ev.preventDefault();v.pause();openCity()};
 v.muted=true;v.volume=lastVol;v.poster=reel(i,'jpg');v.src=reel(i,'mp4');mediaState();clockline();play();
 transitions(from,i,box);
 setHash(slug);
 cleanup=()=>{disposed=true;stopSeek();clearTimeout(clickTimer);clearTimeout(sleep);disposeEnd();v.onpause=v.onplay=v.onvolumechange=v.ontimeupdate=v.onloadedmetadata=v.onerror=v.onplaying=v.onended=null;v.pause();v.removeAttribute('src');v.load()}
}
function openCity(){
 const frame=document.createElement('iframe');frame.title='看不见的城市';frame.srcdoc=window.cityHTML;frame.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;z-index:500';dialog.append(frame);
 const receive=e=>{if(e.source===frame.contentWindow&&e.data===10717)catalog()};
 window.addEventListener('message',receive);let prev=cleanup;cleanup=()=>{window.removeEventListener('message',receive);frame.remove();prev()}
}
function transitions(from,i,box){
 if(reduced.matches||from<0||indexOrder.indexOf(i)!==indexOrder.indexOf(from)+1)return;
 let layer=box.querySelector('.opening');
 layer.classList.add('bridge','bridge'+from);
 let prop=document.createElement('div');prop.className='prop';
 if(from===0||from===4){let img=document.createElement('img');img.src=asset('art/'+(from===0?'ip1.webp':'face0.jpg'));prop.append(img)}
 layer.prepend(prop)
}
function endRoll(){
 if(reduced.matches||!dialog.open)return closeViewer();
 const layer=document.createElement('div');layer.className='dissolve';dialog.append(layer);
 layer.addEventListener('animationend',()=>{layer.remove();if(dialog.open&&project===2)closeViewer()},{once:true})
}
const prewarmed=new Map();
function warm(i){
 const files=[['art/banana.webp',...Array.from({length:7},(_,k)=>'art/ip'+(k+1)+'.webp')],[],['reels/sky.webp'],[],[0,1,2,3].map(k=>'art/face'+k+'.jpg')][i];
 for(const f of files){if(!prewarmed.has(f)){const img=new Image();img.src=asset(f);prewarmed.set(f,img)}}
}
const themes=[
 ['今天，你想<br>怎么重启？','拖动角色，或点它去寻宝。'],
 ['一灯，一幕<br>一方天地。','拖动左右两根操纵杆，试试关羽的身段。'],
 ['你能听见<br>一座城市吗？','移动指针，让声波照亮城市。'],
 ['距离月球<br>384,400 km','按住发射，或直接进入登月游戏。'],
 ['你好，<br>我是云小吞。','拖一拖，点点鼻子，再拍张照。']
];
function finale(i,end){
 const scene=end.querySelector('.scene'),actions=end.querySelector('.actions'),go=actions.querySelector('a');
 end.querySelector('h2').innerHTML=themes[i][0];end.querySelector('p').textContent=themes[i][1];
 let frame=0,timer,closing=false,lastTime=0;
 const ctrl=new AbortController(),on=(el,event,cb)=>el.addEventListener(event,cb,{signal:ctrl.signal});
 function loop(f){function step(t){if(closing)return;f(t,Math.min(32,t-lastTime||16));lastTime=t;frame=requestAnimationFrame(step)}frame=requestAnimationFrame(step)}
 function button(text,cb){let b=document.createElement('button');b.textContent=text;b.className='special';actions.prepend(b);if(cb)b.onclick=cb;return b}
 function xy(ev,el){const b=el.getBoundingClientRect();return [(ev.clientX-b.left)/b.width,(ev.clientY-b.top)/b.height]}
 function drag(el,move,release){
 let origin=null;
 el.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();el.setPointerCapture(e.pointerId);origin={x:e.clientX,y:e.clientY,id:e.pointerId};el.classList.add('gripped');move(0,0,e,true)};
 el.onpointermove=e=>{if(origin?.id===e.pointerId)move(e.clientX-origin.x,e.clientY-origin.y,e,false)};
 el.onlostpointercapture=el.onpointercancel=el.onpointerup=e=>{if(origin?.id===e.pointerId){const moved=Math.hypot(e.clientX-origin.x,e.clientY-origin.y);origin=null;el.classList.remove('gripped');release?.(moved,e)}};
 }
 let extra;
 if(i===0){
 const slots=[[.52,.52,.39],[.17,.23,.26],[.84,.72,.26],[.56,.16,.24],[.14,.68,.26],[.47,.85,.23],[.85,.29,.26]];
 scene.innerHTML='<div class="pit"></div>';const pit=scene.firstChild;
 const cast=slots.map(([x,y,r],j)=>{
 const el=document.createElement('button');el.className='actor';el.setAttribute('aria-label',['蕉个自己','不卷了','一起划水','碎碎平安','菜场铁人','砰烦恼','滚筒二重奏'][j]+'，进入项目');
 el.innerHTML='<img draggable="false" alt="" src="'+asset('art/ip'+(j+1)+'.webp')+'">';el.style.width=r*100+'%';el.style.setProperty('--tilt',(j%2?7:-6)+'deg');pit.append(el);
 if(!j&&!reduced.matches){let a=new Image();el.classList.add('waiting');a.onload=()=>{if(!closing){el.firstChild.src=a.src;el.classList.remove('waiting')}};a.src=asset('art/banana.webp')}
 let q={el,x,y,r,vx:0,vy:0,ox:x,oy:y},sx,sy;
 drag(el,(dx,dy,e,start)=>{if(start){sx=q.x;sy=q.y;q.held=true}let nx=sx+dx/pit.clientWidth,ny=sy+dy/pit.clientHeight;q.vx=clamp(nx-q.x,-.045,.045);q.vy=clamp(ny-q.y,-.045,.045);q.x=nx;q.y=ny},(len,e)=>{q.held=false;if(len<5&&e.type==='pointerup')go.click()});
 el.onclick=e=>{if(!e.detail)go.click()};el.onpointerenter=()=>{if(!q.held&&!reduced.matches)q.vy=-.006};return q
 });
 loop((t,dt)=>{
 const step=dt/16;
 cast.forEach((v,j)=>{
 if(!v.held){v.vx+=(v.ox-v.x)*.006*step;v.vy+=(v.oy-v.y)*.006*step;
 for(const u of cast){if(v===u)continue;const d=Math.hypot(u.x-v.x,u.y-v.y)||.001,force=Math.max(0,(v.r+u.r)*.46-d)*.09*step;
 v.vx+=(v.x-u.x)*force/d;v.vy+=(v.y-u.y)*force/d}
 v.vx*=.93**step;v.vy*=.93**step;v.x+=v.vx*step;v.y+=v.vy*step}
 v.x=clamp(v.x,v.r*.4,1-v.r*.4);v.y=clamp(v.y,v.r*.4,1-v.r*.4);
 v.el.style.left=v.x*100+'%';v.el.style.top=v.y*100+'%'
 })
 })
 }else if(i===1){
 scene.innerHTML='<svg class="puppet" viewBox="0 0 440 480"><g class="sticks"><path d="M192 253L192 555"/><path id="poleL"/><path id="poleR"/></g><g class="figure"><image data-joint="weapon" x="241" y="27" width="180" height="432" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxODAiIGhlaWdodD0iNDMyIiB2aWV3Qm94PSIyNDEgMjcgMTgwIDQzMiI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJibGFkZSIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiM4MEI4QTEiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMyNjdENjgiLz48L2xpbmVhckdyYWRpZW50PjxsaW5lYXJHcmFkaWVudCBpZD0idGhpZ2hMZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idGhpZ2hMY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMDAuNjMsMzE5Ljg5IDE2NC4xOSwzMDkuMSAxMzcuNzIsMzgwLjg1IDE4My43NCwzOTQuNDkiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InNoaW5MZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0ic2hpbkxjbGlwIj48cG9seWdvbiBwb2ludHM9IjE4Ni42NCwzODUuODMgMTQ4LjA4LDM2MC43NiAxMDkuNjcsNDA3IDE1OS45Nyw0MzkuNyIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0idGhpZ2hSZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idGhpZ2hSY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMjQuMTgsMzA2LjUgMTkwLjU5LDMyNC4yOCAyMjIuNTMsMzk1LjMgMjY0Ljk1LDM3Mi44NCIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2hpblJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJzaGluUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjYxLjkyLDM2Ni40IDIxNi4yMywzNzEuNzEgMjE1LjY2LDQyNy40NCAyNzUuMjYsNDIwLjUxIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0b3Jzb2ciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InRvcnNvY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxNzUsMTU3IDIxMywxNjAgMjExLDE5NCAyMjYsMjcxIDIzNywzMzAgMTUzLDMzMCAxNjcsMjY3IDE3MiwxOTMiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9ImFybUxnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJhcm1MY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxODguOTcsMTkyLjA1IDE3Ny4zNCwxNjguNzkgODEuMDMsMjE2Ljk1IDkyLjY2LDI0MC4yMSIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2xlZXZlTGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNsZWV2ZUxjbGlwIj48cG9seWdvbiBwb2ludHM9Ijk4LjU4LDIxMC4wNyA3OC40OSwyMjMuMTkgMTE5LjQ1LDMxNy4wNCAxNjguMDIsMjg1LjMzIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJhcm1SZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0iYXJtUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjEwLjg5LDE3MC4yNCAxOTIuMDcsMTg4LjE4IDI2NC4xMSwyNjMuNzYgMjgyLjkzLDI0NS44MiIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2xlZXZlUmciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNsZWV2ZVJjbGlwIj48cG9seWdvbiBwb2ludHM9IjI1Mi44MiwyNDUuMzMgMjY3LjEzLDI2NC42IDM1OS4zMSwyMTcuMyAzMjQuNzIsMTcwLjc0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJoYXRnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJoYXRjbGlwIj48cG9seWdvbiBwb2ludHM9IjEyNCwzMiAxNTUsMTMgMTg1LDI0IDE5Miw1NiAxNjIsNzUgMTMwLDY0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0YXNzZWwiIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjODBCOEExIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PC9saW5lYXJHcmFkaWVudD48L2RlZnM+PHBvbHlnb24gcG9pbnRzPSIyNDQuMDEsNDUyLjY4IDM3Mi44Miw4NS43MiAzODAuMzcsODguMzcgMjUxLjU2LDQ1NS4zMiIgZmlsbD0iIzI2N0Q2OCIgb3BhY2l0eT0iMSIvPjxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDI0Ny43ODI5MDk5MzA3MTU5NiA0NTQpIHJvdGF0ZSgxOS4zNDMwNzYwMjg3NzA1MykiPjxwYXRoIGQ9Ik0wIC00NDguOTA0MTI5NDIxMzg1OCBRMzUgLTQzOC45MDQxMjk0MjEzODU4IDM1IC00MDIuOTA0MTI5NDIxMzg1OCBRMzQgLTM3MS45MDQxMjk0MjEzODU4IDkgLTM0NC45MDQxMjk0MjEzODU4IEwtMTAgLTM1MC45MDQxMjk0MjEzODU4IFExMCAtMzgzLjkwNDEyOTQyMTM4NTggMCAtNDAwLjkwNDEyOTQyMTM4NTggUTEzIC00MjMuOTA0MTI5NDIxMzg1OCAwIC00NDguOTA0MTI5NDIxMzg1OCBaIiBmaWxsPSJ1cmwoI2JsYWRlKSIgb3BhY2l0eT0iMSIvPjxwb2x5Z29uIHBvaW50cz0iMCwtNDQ4LjkgOCwtNDAxLjkgOSwtMzQ0LjkgMjMsLTM4MC45IiBmaWxsPSIjMUU2QTUzIiBvcGFjaXR5PSIwLjI0Ii8+PHJlY3QgeD0iLTE0IiB5PSItMzU0LjkwNDEyOTQyMTM4NTgiIHdpZHRoPSIzMyIgaGVpZ2h0PSIxMSIgcng9IjAiIGZpbGw9IiNFNkFFNDYiIG9wYWNpdHk9IjEiLz48cmVjdCB4PSItOCIgeT0iLTM0MS45MDQxMjk0MjEzODU4IiB3aWR0aD0iMjIiIGhlaWdodD0iNyIgcng9IjAiIGZpbGw9IiNFNkFFNDYiIG9wYWNpdHk9IjEiLz48L2c+PC9zdmc+"/><image data-joint="thigh_L" x="134" y="306" width="70" height="92" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI3MCIgaGVpZ2h0PSI5MiIgdmlld0JveD0iMTM0IDMwNiA3MCA5MiI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJibGFkZSIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiM4MEI4QTEiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMyNjdENjgiLz48L2xpbmVhckdyYWRpZW50PjxsaW5lYXJHcmFkaWVudCBpZD0idGhpZ2hMZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idGhpZ2hMY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMDAuNjMsMzE5Ljg5IDE2NC4xOSwzMDkuMSAxMzcuNzIsMzgwLjg1IDE4My43NCwzOTQuNDkiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InNoaW5MZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0ic2hpbkxjbGlwIj48cG9seWdvbiBwb2ludHM9IjE4Ni42NCwzODUuODMgMTQ4LjA4LDM2MC43NiAxMDkuNjcsNDA3IDE1OS45Nyw0MzkuNyIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0idGhpZ2hSZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idGhpZ2hSY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMjQuMTgsMzA2LjUgMTkwLjU5LDMyNC4yOCAyMjIuNTMsMzk1LjMgMjY0Ljk1LDM3Mi44NCIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2hpblJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJzaGluUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjYxLjkyLDM2Ni40IDIxNi4yMywzNzEuNzEgMjE1LjY2LDQyNy40NCAyNzUuMjYsNDIwLjUxIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0b3Jzb2ciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InRvcnNvY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxNzUsMTU3IDIxMywxNjAgMjExLDE5NCAyMjYsMjcxIDIzNywzMzAgMTUzLDMzMCAxNjcsMjY3IDE3MiwxOTMiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9ImFybUxnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJhcm1MY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxODguOTcsMTkyLjA1IDE3Ny4zNCwxNjguNzkgODEuMDMsMjE2Ljk1IDkyLjY2LDI0MC4yMSIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2xlZXZlTGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNsZWV2ZUxjbGlwIj48cG9seWdvbiBwb2ludHM9Ijk4LjU4LDIxMC4wNyA3OC40OSwyMjMuMTkgMTE5LjQ1LDMxNy4wNCAxNjguMDIsMjg1LjMzIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJhcm1SZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0iYXJtUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjEwLjg5LDE3MC4yNCAxOTIuMDcsMTg4LjE4IDI2NC4xMSwyNjMuNzYgMjgyLjkzLDI0NS44MiIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2xlZXZlUmciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNsZWV2ZVJjbGlwIj48cG9seWdvbiBwb2ludHM9IjI1Mi44MiwyNDUuMzMgMjY3LjEzLDI2NC42IDM1OS4zMSwyMTcuMyAzMjQuNzIsMTcwLjc0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJoYXRnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJoYXRjbGlwIj48cG9seWdvbiBwb2ludHM9IjEyNCwzMiAxNTUsMTMgMTg1LDI0IDE5Miw1NiAxNjIsNzUgMTMwLDY0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0YXNzZWwiIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjODBCOEExIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PC9saW5lYXJHcmFkaWVudD48L2RlZnM+PHBvbHlnb24gcG9pbnRzPSIyMDAuNjMsMzE5Ljg5IDE2NC4xOSwzMDkuMSAxMzcuNzIsMzgwLjg1IDE4My43NCwzOTQuNDkiIGZpbGw9InVybCgjdGhpZ2hMZykiIG9wYWNpdHk9IjEiLz48ZyBjbGlwLXBhdGg9InVybCgjdGhpZ2hMY2xpcCkiPjxwb2x5Z29uIHBvaW50cz0iMTM3LjcyLDMwOS4xIDE4MS43NSwzMDkuMSAxNTUuMzMsMzY0LjYgMTM3LjcyLDM4MS42OCIgZmlsbD0iIzgwQjhBMSIgb3BhY2l0eT0iMC4yNCIvPjxwb2x5Z29uIHBvaW50cz0iMTgxLjc1LDMwOS4xIDIwMC42MywzNTEuNzkgMTYyLjg4LDM5NC40OSIgZmlsbD0iI0ZGRjJEMCIgb3BhY2l0eT0iMC4xMSIvPjxwb2x5Z29uIHBvaW50cz0iMTM3LjcyLDM2NC42IDE3NS40NiwzMzguOTggMjAwLjYzLDM5NC40OSAxMzcuNzIsMzk0LjQ5IiBmaWxsPSIjMUU2QTUzIiBvcGFjaXR5PSIwLjE0Ii8+PC9nPjxlbGxpcHNlIGN4PSIxNjMiIGN5PSIzODAiIHJ4PSIxMiIgcnk9IjEyIiBmaWxsPSIjMUU2QTUzIiBvcGFjaXR5PSIwLjE4Ii8+PC9zdmc+"/><image data-joint="shin_L" x="106" y="357" width="84" height="86" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI4NCIgaGVpZ2h0PSI4NiIgdmlld0JveD0iMTA2IDM1NyA4NCA4NiI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJibGFkZSIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiM4MEI4QTEiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMyNjdENjgiLz48L2xpbmVhckdyYWRpZW50PjxsaW5lYXJHcmFkaWVudCBpZD0idGhpZ2hMZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idGhpZ2hMY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMDAuNjMsMzE5Ljg5IDE2NC4xOSwzMDkuMSAxMzcuNzIsMzgwLjg1IDE4My43NCwzOTQuNDkiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InNoaW5MZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0ic2hpbkxjbGlwIj48cG9seWdvbiBwb2ludHM9IjE4Ni42NCwzODUuODMgMTQ4LjA4LDM2MC43NiAxMDkuNjcsNDA3IDE1OS45Nyw0MzkuNyIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0idGhpZ2hSZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idGhpZ2hSY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMjQuMTgsMzA2LjUgMTkwLjU5LDMyNC4yOCAyMjIuNTMsMzk1LjMgMjY0Ljk1LDM3Mi44NCIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2hpblJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJzaGluUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjYxLjkyLDM2Ni40IDIxNi4yMywzNzEuNzEgMjE1LjY2LDQyNy40NCAyNzUuMjYsNDIwLjUxIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0b3Jzb2ciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InRvcnNvY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxNzUsMTU3IDIxMywxNjAgMjExLDE5NCAyMjYsMjcxIDIzNywzMzAgMTUzLDMzMCAxNjcsMjY3IDE3MiwxOTMiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9ImFybUxnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJhcm1MY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxODguOTcsMTkyLjA1IDE3Ny4zNCwxNjguNzkgODEuMDMsMjE2Ljk1IDkyLjY2LDI0MC4yMSIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2xlZXZlTGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNsZWV2ZUxjbGlwIj48cG9seWdvbiBwb2ludHM9Ijk4LjU4LDIxMC4wNyA3OC40OSwyMjMuMTkgMTE5LjQ1LDMxNy4wNCAxNjguMDIsMjg1LjMzIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJhcm1SZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0iYXJtUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjEwLjg5LDE3MC4yNCAxOTIuMDcsMTg4LjE4IDI2NC4xMSwyNjMuNzYgMjgyLjkzLDI0NS44MiIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2xlZXZlUmciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNsZWV2ZVJjbGlwIj48cG9seWdvbiBwb2ludHM9IjI1Mi44MiwyNDUuMzMgMjY3LjEzLDI2NC42IDM1OS4zMSwyMTcuMyAzMjQuNzIsMTcwLjc0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJoYXRnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJoYXRjbGlwIj48cG9seWdvbiBwb2ludHM9IjEyNCwzMiAxNTUsMTMgMTg1LDI0IDE5Miw1NiAxNjIsNzUgMTMwLDY0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0YXNzZWwiIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjODBCOEExIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PC9saW5lYXJHcmFkaWVudD48L2RlZnM+PHBvbHlnb24gcG9pbnRzPSIxODYuNjQsMzg1LjgzIDE0OC4wOCwzNjAuNzYgMTA5LjY3LDQwNyAxNTkuOTcsNDM5LjciIGZpbGw9InVybCgjc2hpbkxnKSIgb3BhY2l0eT0iMSIvPjxnIGNsaXAtcGF0aD0idXJsKCNzaGluTGNsaXApIj48cG9seWdvbiBwb2ludHM9IjEwOS42NywzNjAuNzYgMTYzLjU1LDM2MC43NiAxMzEuMjIsNDEyLjA3IDEwOS42Nyw0MjcuODYiIGZpbGw9IiM4MEI4QTEiIG9wYWNpdHk9IjAuMjQiLz48cG9seWdvbiBwb2ludHM9IjE2My41NSwzNjAuNzYgMTg2LjY0LDQwMC4yMyAxNDAuNDYsNDM5LjciIGZpbGw9IiNGRkYyRDAiIG9wYWNpdHk9IjAuMTEiLz48cG9seWdvbiBwb2ludHM9IjEwOS42Nyw0MTIuMDcgMTU1Ljg1LDM4OC4zOSAxODYuNjQsNDM5LjcgMTA5LjY3LDQzOS43IiBmaWxsPSIjMUU2QTUzIiBvcGFjaXR5PSIwLjE0Ii8+PC9nPjxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDUyLjc3Mjk5OTk5OTk5OTk5NiAxMzUuMzgpIHNjYWxlKDAuNjUpIj48cGF0aCBkPSJNMTM5Ljc4LDM4Ni44IFExNTAuNzgsNDAwLjggMTYxLjc4LDM4Ni44IFExNTAuNzgsMzkzLjggMTM5Ljc4LDM4Ni44IFoiIGZpbGw9IiNGRkYyRDAiIG9wYWNpdHk9IjEiLz48cGF0aCBkPSJNMTM5Ljc4LDM5OS44IFExNTAuNzgsNDEzLjggMTYxLjc4LDM5OS44IFExNTAuNzgsNDA2LjggMTM5Ljc4LDM5OS44IFoiIGZpbGw9IiNGRkYyRDAiIG9wYWNpdHk9IjEiLz48cGF0aCBkPSJNMTM5Ljc4LDQxMi44IFExNTAuNzgsNDI2LjggMTYxLjc4LDQxMi44IFExNTAuNzgsNDE5LjggMTM5Ljc4LDQxMi44IFoiIGZpbGw9IiNGRkYyRDAiIG9wYWNpdHk9IjEiLz48cGF0aCBkPSJNMTM5Ljc4LDQyNS44IFExNTAuNzgsNDM5LjggMTYxLjc4LDQyNS44IFExNTAuNzgsNDMyLjggMTM5Ljc4LDQyNS44IFoiIGZpbGw9IiNGRkYyRDAiIG9wYWNpdHk9IjEiLz48L2c+PC9zdmc+"/><image data-joint="shoe_L" x="105" y="420" width="56" height="30" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI1NiIgaGVpZ2h0PSIzMCIgdmlld0JveD0iMTA1IDQyMCA1NiAzMCI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJibGFkZSIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiM4MEI4QTEiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMyNjdENjgiLz48L2xpbmVhckdyYWRpZW50PjxsaW5lYXJHcmFkaWVudCBpZD0idGhpZ2hMZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idGhpZ2hMY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMDAuNjMsMzE5Ljg5IDE2NC4xOSwzMDkuMSAxMzcuNzIsMzgwLjg1IDE4My43NCwzOTQuNDkiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InNoaW5MZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0ic2hpbkxjbGlwIj48cG9seWdvbiBwb2ludHM9IjE4Ni42NCwzODUuODMgMTQ4LjA4LDM2MC43NiAxMDkuNjcsNDA3IDE1OS45Nyw0MzkuNyIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0idGhpZ2hSZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idGhpZ2hSY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMjQuMTgsMzA2LjUgMTkwLjU5LDMyNC4yOCAyMjIuNTMsMzk1LjMgMjY0Ljk1LDM3Mi44NCIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2hpblJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJzaGluUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjYxLjkyLDM2Ni40IDIxNi4yMywzNzEuNzEgMjE1LjY2LDQyNy40NCAyNzUuMjYsNDIwLjUxIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0b3Jzb2ciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InRvcnNvY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxNzUsMTU3IDIxMywxNjAgMjExLDE5NCAyMjYsMjcxIDIzNywzMzAgMTUzLDMzMCAxNjcsMjY3IDE3MiwxOTMiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9ImFybUxnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJhcm1MY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxODguOTcsMTkyLjA1IDE3Ny4zNCwxNjguNzkgODEuMDMsMjE2Ljk1IDkyLjY2LDI0MC4yMSIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2xlZXZlTGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNsZWV2ZUxjbGlwIj48cG9seWdvbiBwb2ludHM9Ijk4LjU4LDIxMC4wNyA3OC40OSwyMjMuMTkgMTE5LjQ1LDMxNy4wNCAxNjguMDIsMjg1LjMzIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJhcm1SZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0iYXJtUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjEwLjg5LDE3MC4yNCAxOTIuMDcsMTg4LjE4IDI2NC4xMSwyNjMuNzYgMjgyLjkzLDI0NS44MiIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2xlZXZlUmciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNsZWV2ZVJjbGlwIj48cG9seWdvbiBwb2ludHM9IjI1Mi44MiwyNDUuMzMgMjY3LjEzLDI2NC42IDM1OS4zMSwyMTcuMyAzMjQuNzIsMTcwLjc0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJoYXRnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJoYXRjbGlwIj48cG9seWdvbiBwb2ludHM9IjEyNCwzMiAxNTUsMTMgMTg1LDI0IDE5Miw1NiAxNjIsNzUgMTMwLDY0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0YXNzZWwiIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjODBCOEExIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PC9saW5lYXJHcmFkaWVudD48L2RlZnM+PHBhdGggZD0iTTExMSw0MjMgTDE1Niw0MjMgTDE1OCw0NDAgUTE1MCw0NDcgMTA4LDQ0NiBaIiBmaWxsPSIjMjY3RDY4IiBvcGFjaXR5PSIxIi8+PC9zdmc+"/><image data-joint="thigh_R" x="187" y="303" width="81" height="96" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI4MSIgaGVpZ2h0PSI5NiIgdmlld0JveD0iMTg3IDMwMyA4MSA5NiI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJibGFkZSIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiM4MEI4QTEiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMyNjdENjgiLz48L2xpbmVhckdyYWRpZW50PjxsaW5lYXJHcmFkaWVudCBpZD0idGhpZ2hMZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idGhpZ2hMY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMDAuNjMsMzE5Ljg5IDE2NC4xOSwzMDkuMSAxMzcuNzIsMzgwLjg1IDE4My43NCwzOTQuNDkiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InNoaW5MZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0ic2hpbkxjbGlwIj48cG9seWdvbiBwb2ludHM9IjE4Ni42NCwzODUuODMgMTQ4LjA4LDM2MC43NiAxMDkuNjcsNDA3IDE1OS45Nyw0MzkuNyIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0idGhpZ2hSZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idGhpZ2hSY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMjQuMTgsMzA2LjUgMTkwLjU5LDMyNC4yOCAyMjIuNTMsMzk1LjMgMjY0Ljk1LDM3Mi44NCIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2hpblJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJzaGluUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjYxLjkyLDM2Ni40IDIxNi4yMywzNzEuNzEgMjE1LjY2LDQyNy40NCAyNzUuMjYsNDIwLjUxIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0b3Jzb2ciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InRvcnNvY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxNzUsMTU3IDIxMywxNjAgMjExLDE5NCAyMjYsMjcxIDIzNywzMzAgMTUzLDMzMCAxNjcsMjY3IDE3MiwxOTMiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9ImFybUxnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJhcm1MY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxODguOTcsMTkyLjA1IDE3Ny4zNCwxNjguNzkgODEuMDMsMjE2Ljk1IDkyLjY2LDI0MC4yMSIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2xlZXZlTGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNsZWV2ZUxjbGlwIj48cG9seWdvbiBwb2ludHM9Ijk4LjU4LDIxMC4wNyA3OC40OSwyMjMuMTkgMTE5LjQ1LDMxNy4wNCAxNjguMDIsMjg1LjMzIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJhcm1SZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0iYXJtUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjEwLjg5LDE3MC4yNCAxOTIuMDcsMTg4LjE4IDI2NC4xMSwyNjMuNzYgMjgyLjkzLDI0NS44MiIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2xlZXZlUmciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNsZWV2ZVJjbGlwIj48cG9seWdvbiBwb2ludHM9IjI1Mi44MiwyNDUuMzMgMjY3LjEzLDI2NC42IDM1OS4zMSwyMTcuMyAzMjQuNzIsMTcwLjc0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJoYXRnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJoYXRjbGlwIj48cG9seWdvbiBwb2ludHM9IjEyNCwzMiAxNTUsMTMgMTg1LDI0IDE5Miw1NiAxNjIsNzUgMTMwLDY0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0YXNzZWwiIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjODBCOEExIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PC9saW5lYXJHcmFkaWVudD48L2RlZnM+PHBvbHlnb24gcG9pbnRzPSIyMjQuMTgsMzA2LjUgMTkwLjU5LDMyNC4yOCAyMjIuNTMsMzk1LjMgMjY0Ljk1LDM3Mi44NCIgZmlsbD0idXJsKCN0aGlnaFJnKSIgb3BhY2l0eT0iMSIvPjxnIGNsaXAtcGF0aD0idXJsKCN0aGlnaFJjbGlwKSI+PHBvbHlnb24gcG9pbnRzPSIxOTAuNTksMzA2LjUgMjQyLjY1LDMwNi41IDIxMS40MSwzNjQuMjIgMTkwLjU5LDM4MS45OCIgZmlsbD0iIzgwQjhBMSIgb3BhY2l0eT0iMC4yNCIvPjxwb2x5Z29uIHBvaW50cz0iMjQyLjY1LDMwNi41IDI2NC45NSwzNTAuOSAyMjAuMzQsMzk1LjMiIGZpbGw9IiNGRkYyRDAiIG9wYWNpdHk9IjAuMTEiLz48cG9seWdvbiBwb2ludHM9IjE5MC41OSwzNjQuMjIgMjM1LjIxLDMzNy41OCAyNjQuOTUsMzk1LjMgMTkwLjU5LDM5NS4zIiBmaWxsPSIjMUU2QTUzIiBvcGFjaXR5PSIwLjE0Ii8+PC9nPjxlbGxpcHNlIGN4PSIyNDAiIGN5PSIzNzciIHJ4PSIxMiIgcnk9IjEyIiBmaWxsPSIjMUU2QTUzIiBvcGFjaXR5PSIwLjE4Ii8+PC9zdmc+"/><image data-joint="shin_R" x="212" y="363" width="67" height="68" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI2NyIgaGVpZ2h0PSI2OCIgdmlld0JveD0iMjEyIDM2MyA2NyA2OCI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJibGFkZSIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiM4MEI4QTEiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMyNjdENjgiLz48L2xpbmVhckdyYWRpZW50PjxsaW5lYXJHcmFkaWVudCBpZD0idGhpZ2hMZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idGhpZ2hMY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMDAuNjMsMzE5Ljg5IDE2NC4xOSwzMDkuMSAxMzcuNzIsMzgwLjg1IDE4My43NCwzOTQuNDkiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InNoaW5MZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0ic2hpbkxjbGlwIj48cG9seWdvbiBwb2ludHM9IjE4Ni42NCwzODUuODMgMTQ4LjA4LDM2MC43NiAxMDkuNjcsNDA3IDE1OS45Nyw0MzkuNyIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0idGhpZ2hSZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idGhpZ2hSY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMjQuMTgsMzA2LjUgMTkwLjU5LDMyNC4yOCAyMjIuNTMsMzk1LjMgMjY0Ljk1LDM3Mi44NCIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2hpblJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJzaGluUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjYxLjkyLDM2Ni40IDIxNi4yMywzNzEuNzEgMjE1LjY2LDQyNy40NCAyNzUuMjYsNDIwLjUxIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0b3Jzb2ciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InRvcnNvY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxNzUsMTU3IDIxMywxNjAgMjExLDE5NCAyMjYsMjcxIDIzNywzMzAgMTUzLDMzMCAxNjcsMjY3IDE3MiwxOTMiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9ImFybUxnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJhcm1MY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxODguOTcsMTkyLjA1IDE3Ny4zNCwxNjguNzkgODEuMDMsMjE2Ljk1IDkyLjY2LDI0MC4yMSIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2xlZXZlTGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNsZWV2ZUxjbGlwIj48cG9seWdvbiBwb2ludHM9Ijk4LjU4LDIxMC4wNyA3OC40OSwyMjMuMTkgMTE5LjQ1LDMxNy4wNCAxNjguMDIsMjg1LjMzIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJhcm1SZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0iYXJtUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjEwLjg5LDE3MC4yNCAxOTIuMDcsMTg4LjE4IDI2NC4xMSwyNjMuNzYgMjgyLjkzLDI0NS44MiIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2xlZXZlUmciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNsZWV2ZVJjbGlwIj48cG9seWdvbiBwb2ludHM9IjI1Mi44MiwyNDUuMzMgMjY3LjEzLDI2NC42IDM1OS4zMSwyMTcuMyAzMjQuNzIsMTcwLjc0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJoYXRnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJoYXRjbGlwIj48cG9seWdvbiBwb2ludHM9IjEyNCwzMiAxNTUsMTMgMTg1LDI0IDE5Miw1NiAxNjIsNzUgMTMwLDY0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0YXNzZWwiIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjODBCOEExIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PC9saW5lYXJHcmFkaWVudD48L2RlZnM+PHBvbHlnb24gcG9pbnRzPSIyNjEuOTIsMzY2LjQgMjE2LjIzLDM3MS43MSAyMTUuNjYsNDI3LjQ0IDI3NS4yNiw0MjAuNTEiIGZpbGw9InVybCgjc2hpblJnKSIgb3BhY2l0eT0iMSIvPjxnIGNsaXAtcGF0aD0idXJsKCNzaGluUmNsaXApIj48cG9seWdvbiBwb2ludHM9IjIxNS42NiwzNjYuNCAyNTcuMzgsMzY2LjQgMjMyLjM1LDQwNi4wNyAyMTUuNjYsNDE4LjI4IiBmaWxsPSIjODBCOEExIiBvcGFjaXR5PSIwLjI0Ii8+PHBvbHlnb24gcG9pbnRzPSIyNTcuMzgsMzY2LjQgMjc1LjI2LDM5Ni45MiAyMzkuNSw0MjcuNDQiIGZpbGw9IiNGRkYyRDAiIG9wYWNpdHk9IjAuMTEiLz48cG9seWdvbiBwb2ludHM9IjIxNS42Niw0MDYuMDcgMjUxLjQyLDM4Ny43NiAyNzUuMjYsNDI3LjQ0IDIxNS42Niw0MjcuNDQiIGZpbGw9IiMxRTZBNTMiIG9wYWNpdHk9IjAuMTQiLz48L2c+PC9zdmc+"/><image data-joint="shoe_R" x="220" y="420" width="56" height="30" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI1NiIgaGVpZ2h0PSIzMCIgdmlld0JveD0iMjIwIDQyMCA1NiAzMCI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJibGFkZSIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiM4MEI4QTEiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMyNjdENjgiLz48L2xpbmVhckdyYWRpZW50PjxsaW5lYXJHcmFkaWVudCBpZD0idGhpZ2hMZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idGhpZ2hMY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMDAuNjMsMzE5Ljg5IDE2NC4xOSwzMDkuMSAxMzcuNzIsMzgwLjg1IDE4My43NCwzOTQuNDkiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InNoaW5MZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0ic2hpbkxjbGlwIj48cG9seWdvbiBwb2ludHM9IjE4Ni42NCwzODUuODMgMTQ4LjA4LDM2MC43NiAxMDkuNjcsNDA3IDE1OS45Nyw0MzkuNyIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0idGhpZ2hSZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idGhpZ2hSY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMjQuMTgsMzA2LjUgMTkwLjU5LDMyNC4yOCAyMjIuNTMsMzk1LjMgMjY0Ljk1LDM3Mi44NCIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2hpblJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJzaGluUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjYxLjkyLDM2Ni40IDIxNi4yMywzNzEuNzEgMjE1LjY2LDQyNy40NCAyNzUuMjYsNDIwLjUxIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0b3Jzb2ciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InRvcnNvY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxNzUsMTU3IDIxMywxNjAgMjExLDE5NCAyMjYsMjcxIDIzNywzMzAgMTUzLDMzMCAxNjcsMjY3IDE3MiwxOTMiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9ImFybUxnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJhcm1MY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxODguOTcsMTkyLjA1IDE3Ny4zNCwxNjguNzkgODEuMDMsMjE2Ljk1IDkyLjY2LDI0MC4yMSIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2xlZXZlTGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNsZWV2ZUxjbGlwIj48cG9seWdvbiBwb2ludHM9Ijk4LjU4LDIxMC4wNyA3OC40OSwyMjMuMTkgMTE5LjQ1LDMxNy4wNCAxNjguMDIsMjg1LjMzIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJhcm1SZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0iYXJtUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjEwLjg5LDE3MC4yNCAxOTIuMDcsMTg4LjE4IDI2NC4xMSwyNjMuNzYgMjgyLjkzLDI0NS44MiIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2xlZXZlUmciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNsZWV2ZVJjbGlwIj48cG9seWdvbiBwb2ludHM9IjI1Mi44MiwyNDUuMzMgMjY3LjEzLDI2NC42IDM1OS4zMSwyMTcuMyAzMjQuNzIsMTcwLjc0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJoYXRnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJoYXRjbGlwIj48cG9seWdvbiBwb2ludHM9IjEyNCwzMiAxNTUsMTMgMTg1LDI0IDE5Miw1NiAxNjIsNzUgMTMwLDY0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0YXNzZWwiIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjODBCOEExIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PC9saW5lYXJHcmFkaWVudD48L2RlZnM+PHBhdGggZD0iTTIyNiw0MjMgTDI3MSw0MjMgTDI3Myw0NDAgUTI2NSw0NDcgMjIzLDQ0NiBaIiBmaWxsPSIjMjY3RDY4IiBvcGFjaXR5PSIxIi8+PC9zdmc+"/><image data-joint="trunk" x="150" y="145" width="90" height="188" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5MCIgaGVpZ2h0PSIxODgiIHZpZXdCb3g9IjE1MCAxNDUgOTAgMTg4Ij48ZGVmcz48bGluZWFyR3JhZGllbnQgaWQ9ImJsYWRlIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzgwQjhBMSIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjwvbGluZWFyR3JhZGllbnQ+PGxpbmVhckdyYWRpZW50IGlkPSJ0aGlnaExnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJ0aGlnaExjbGlwIj48cG9seWdvbiBwb2ludHM9IjIwMC42MywzMTkuODkgMTY0LjE5LDMwOS4xIDEzNy43MiwzODAuODUgMTgzLjc0LDM5NC40OSIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2hpbkxnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJzaGluTGNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMTg2LjY0LDM4NS44MyAxNDguMDgsMzYwLjc2IDEwOS42Nyw0MDcgMTU5Ljk3LDQzOS43IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0aGlnaFJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJ0aGlnaFJjbGlwIj48cG9seWdvbiBwb2ludHM9IjIyNC4xOCwzMDYuNSAxOTAuNTksMzI0LjI4IDIyMi41MywzOTUuMyAyNjQuOTUsMzcyLjg0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJzaGluUmciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNoaW5SY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyNjEuOTIsMzY2LjQgMjE2LjIzLDM3MS43MSAyMTUuNjYsNDI3LjQ0IDI3NS4yNiw0MjAuNTEiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InRvcnNvZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idG9yc29jbGlwIj48cG9seWdvbiBwb2ludHM9IjE3NSwxNTcgMjEzLDE2MCAyMTEsMTk0IDIyNiwyNzEgMjM3LDMzMCAxNTMsMzMwIDE2NywyNjcgMTcyLDE5MyIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0iYXJtTGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9ImFybUxjbGlwIj48cG9seWdvbiBwb2ludHM9IjE4OC45NywxOTIuMDUgMTc3LjM0LDE2OC43OSA4MS4wMywyMTYuOTUgOTIuNjYsMjQwLjIxIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJzbGVldmVMZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0ic2xlZXZlTGNsaXAiPjxwb2x5Z29uIHBvaW50cz0iOTguNTgsMjEwLjA3IDc4LjQ5LDIyMy4xOSAxMTkuNDUsMzE3LjA0IDE2OC4wMiwyODUuMzMiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9ImFybVJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJhcm1SY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMTAuODksMTcwLjI0IDE5Mi4wNywxODguMTggMjY0LjExLDI2My43NiAyODIuOTMsMjQ1LjgyIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJzbGVldmVSZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0ic2xlZXZlUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjUyLjgyLDI0NS4zMyAyNjcuMTMsMjY0LjYgMzU5LjMxLDIxNy4zIDMyNC43MiwxNzAuNzQiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9ImhhdGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9ImhhdGNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMTI0LDMyIDE1NSwxMyAxODUsMjQgMTkyLDU2IDE2Miw3NSAxMzAsNjQiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InRhc3NlbCIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiM4MEI4QTEiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMyNjdENjgiLz48L2xpbmVhckdyYWRpZW50PjwvZGVmcz48cG9seWdvbiBwb2ludHM9IjE3NSwxNTcgMjEzLDE2MCAyMTEsMTk0IDIyNiwyNzEgMjM3LDMzMCAxNTMsMzMwIDE2NywyNjcgMTcyLDE5MyIgZmlsbD0idXJsKCN0b3Jzb2cpIiBvcGFjaXR5PSIxIi8+PGcgY2xpcC1wYXRoPSJ1cmwoI3RvcnNvY2xpcCkiPjxwb2x5Z29uIHBvaW50cz0iMTUzLDE1NyAyMTEuOCwxNTcgMTc2LjUyLDI2OS40NSAxNTMsMzA0LjA1IiBmaWxsPSIjODBCOEExIiBvcGFjaXR5PSIwLjI0Ii8+PHBvbHlnb24gcG9pbnRzPSIyMTEuOCwxNTcgMjM3LDI0My41IDE4Ni42LDMzMCIgZmlsbD0iI0ZGRjJEMCIgb3BhY2l0eT0iMC4xMSIvPjxwb2x5Z29uIHBvaW50cz0iMTUzLDI2OS40NSAyMDMuNCwyMTcuNTUgMjM3LDMzMCAxNTMsMzMwIiBmaWxsPSIjMUU2QTUzIiBvcGFjaXR5PSIwLjE0Ii8+PC9nPjxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDE5LjA5OTk5OTk5OTk5OTk5NCAyMS45OTk5OTk5OTk5OTk5OTYpIHNjYWxlKDAuOSkiPjxwYXRoIGQ9Ik0xODAuMCwyMjUgUTE4NS4wLDIxNCAxOTAuMCwyMjUgTDE4Ny4wLDIyNSBRMTg1LjAsMjE5IDE4My4wLDIyNSBaIiBmaWxsPSIjRkZGMkQwIiBvcGFjaXR5PSIxIi8+PHBhdGggZD0iTTE5Mi4wLDIyNSBRMTk3LjAsMjE0IDIwMi4wLDIyNSBMMTk5LjAsMjI1IFExOTcuMCwyMTkgMTk1LjAsMjI1IFoiIGZpbGw9IiNGRkYyRDAiIG9wYWNpdHk9IjEiLz48cGF0aCBkPSJNMTc0LjAsMjM4IFExNzkuMCwyMjcgMTg0LjAsMjM4IEwxODEuMCwyMzggUTE3OS4wLDIzMiAxNzcuMCwyMzggWiIgZmlsbD0iI0ZGRjJEMCIgb3BhY2l0eT0iMSIvPjxwYXRoIGQ9Ik0xODYuMCwyMzggUTE5MS4wLDIyNyAxOTYuMCwyMzggTDE5My4wLDIzOCBRMTkxLjAsMjMyIDE4OS4wLDIzOCBaIiBmaWxsPSIjRkZGMkQwIiBvcGFjaXR5PSIxIi8+PHBhdGggZD0iTTE5OC4wLDIzOCBRMjAzLjAsMjI3IDIwOC4wLDIzOCBMMjA1LjAsMjM4IFEyMDMuMCwyMzIgMjAxLjAsMjM4IFoiIGZpbGw9IiNGRkYyRDAiIG9wYWNpdHk9IjEiLz48cGF0aCBkPSJNMTgwLjAsMjUxIFExODUuMCwyNDAgMTkwLjAsMjUxIEwxODcuMCwyNTEgUTE4NS4wLDI0NSAxODMuMCwyNTEgWiIgZmlsbD0iI0ZGRjJEMCIgb3BhY2l0eT0iMSIvPjxwYXRoIGQ9Ik0xOTIuMCwyNTEgUTE5Ny4wLDI0MCAyMDIuMCwyNTEgTDE5OS4wLDI1MSBRMTk3LjAsMjQ1IDE5NS4wLDI1MSBaIiBmaWxsPSIjRkZGMkQwIiBvcGFjaXR5PSIxIi8+PC9nPjxyZWN0IHg9IjE1MyIgeT0iMjkyIiB3aWR0aD0iODQiIGhlaWdodD0iMTciIHJ4PSIwIiBmaWxsPSIjRTZBRTQ2IiBvcGFjaXR5PSIxIi8+PHJlY3QgeD0iMTUzIiB5PSIyOTIiIHdpZHRoPSI4NCIgaGVpZ2h0PSI0IiByeD0iMCIgZmlsbD0iI0ZGRjJEMCIgb3BhY2l0eT0iMC4yMyIvPjxyZWN0IHg9IjE4MiIgeT0iMTQ4IiB3aWR0aD0iMjUiIGhlaWdodD0iMjAiIHJ4PSIyIiBmaWxsPSIjMjY3RDY4IiBvcGFjaXR5PSIxIi8+PC9zdmc+"/><image data-joint="upperarm_L" x="78" y="165" width="114" height="79" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMTQiIGhlaWdodD0iNzkiIHZpZXdCb3g9Ijc4IDE2NSAxMTQgNzkiPjxkZWZzPjxsaW5lYXJHcmFkaWVudCBpZD0iYmxhZGUiIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjODBCOEExIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PC9saW5lYXJHcmFkaWVudD48bGluZWFyR3JhZGllbnQgaWQ9InRoaWdoTGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InRoaWdoTGNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjAwLjYzLDMxOS44OSAxNjQuMTksMzA5LjEgMTM3LjcyLDM4MC44NSAxODMuNzQsMzk0LjQ5IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJzaGluTGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNoaW5MY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxODYuNjQsMzg1LjgzIDE0OC4wOCwzNjAuNzYgMTA5LjY3LDQwNyAxNTkuOTcsNDM5LjciIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InRoaWdoUmciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InRoaWdoUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjI0LjE4LDMwNi41IDE5MC41OSwzMjQuMjggMjIyLjUzLDM5NS4zIDI2NC45NSwzNzIuODQiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InNoaW5SZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0ic2hpblJjbGlwIj48cG9seWdvbiBwb2ludHM9IjI2MS45MiwzNjYuNCAyMTYuMjMsMzcxLjcxIDIxNS42Niw0MjcuNDQgMjc1LjI2LDQyMC41MSIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0idG9yc29nIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJ0b3Jzb2NsaXAiPjxwb2x5Z29uIHBvaW50cz0iMTc1LDE1NyAyMTMsMTYwIDIxMSwxOTQgMjI2LDI3MSAyMzcsMzMwIDE1MywzMzAgMTY3LDI2NyAxNzIsMTkzIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJhcm1MZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0iYXJtTGNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMTg4Ljk3LDE5Mi4wNSAxNzcuMzQsMTY4Ljc5IDgxLjAzLDIxNi45NSA5Mi42NiwyNDAuMjEiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InNsZWV2ZUxnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJzbGVldmVMY2xpcCI+PHBvbHlnb24gcG9pbnRzPSI5OC41OCwyMTAuMDcgNzguNDksMjIzLjE5IDExOS40NSwzMTcuMDQgMTY4LjAyLDI4NS4zMyIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0iYXJtUmciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9ImFybVJjbGlwIj48cG9seWdvbiBwb2ludHM9IjIxMC44OSwxNzAuMjQgMTkyLjA3LDE4OC4xOCAyNjQuMTEsMjYzLjc2IDI4Mi45MywyNDUuODIiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InNsZWV2ZVJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJzbGVldmVSY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyNTIuODIsMjQ1LjMzIDI2Ny4xMywyNjQuNiAzNTkuMzEsMjE3LjMgMzI0LjcyLDE3MC43NCIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0iaGF0ZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0iaGF0Y2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxMjQsMzIgMTU1LDEzIDE4NSwyNCAxOTIsNTYgMTYyLDc1IDEzMCw2NCIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0idGFzc2VsIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzgwQjhBMSIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjxwb2x5Z29uIHBvaW50cz0iMTg4Ljk3LDE5Mi4wNSAxNzcuMzQsMTY4Ljc5IDgxLjAzLDIxNi45NSA5Mi42NiwyNDAuMjEiIGZpbGw9InVybCgjYXJtTGcpIiBvcGFjaXR5PSIxIi8+PGcgY2xpcC1wYXRoPSJ1cmwoI2FybUxjbGlwKSI+PHBvbHlnb24gcG9pbnRzPSI4MS4wMywxNjguNzkgMTU2LjU5LDE2OC43OSAxMTEuMjUsMjE1LjIxIDgxLjAzLDIyOS40OSIgZmlsbD0iIzgwQjhBMSIgb3BhY2l0eT0iMC4yNCIvPjxwb2x5Z29uIHBvaW50cz0iMTU2LjU5LDE2OC43OSAxODguOTcsMjA0LjUgMTI0LjIxLDI0MC4yMSIgZmlsbD0iI0ZGRjJEMCIgb3BhY2l0eT0iMC4xMSIvPjxwb2x5Z29uIHBvaW50cz0iODEuMDMsMjE1LjIxIDE0NS43OSwxOTMuNzkgMTg4Ljk3LDI0MC4yMSA4MS4wMywyNDAuMjEiIGZpbGw9IiMxRTZBNTMiIG9wYWNpdHk9IjAuMTQiLz48L2c+PGVsbGlwc2UgY3g9IjE3NiIgY3k9IjE4NCIgcng9IjExIiByeT0iMTEiIGZpbGw9IiNFNkFFNDYiIG9wYWNpdHk9IjAuODUiLz48ZWxsaXBzZSBjeD0iMTc2IiBjeT0iMTg0IiByeD0iNiIgcnk9IjYiIGZpbGw9IiMxRTZBNTMiIG9wYWNpdHk9IjAuNyIvPjwvc3ZnPg=="/><image data-joint="forearm_L" x="75" y="207" width="96" height="114" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSIxMTQiIHZpZXdCb3g9Ijc1IDIwNyA5NiAxMTQiPjxkZWZzPjxsaW5lYXJHcmFkaWVudCBpZD0iYmxhZGUiIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjODBCOEExIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PC9saW5lYXJHcmFkaWVudD48bGluZWFyR3JhZGllbnQgaWQ9InRoaWdoTGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InRoaWdoTGNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjAwLjYzLDMxOS44OSAxNjQuMTksMzA5LjEgMTM3LjcyLDM4MC44NSAxODMuNzQsMzk0LjQ5IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJzaGluTGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNoaW5MY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxODYuNjQsMzg1LjgzIDE0OC4wOCwzNjAuNzYgMTA5LjY3LDQwNyAxNTkuOTcsNDM5LjciIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InRoaWdoUmciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InRoaWdoUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjI0LjE4LDMwNi41IDE5MC41OSwzMjQuMjggMjIyLjUzLDM5NS4zIDI2NC45NSwzNzIuODQiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InNoaW5SZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0ic2hpblJjbGlwIj48cG9seWdvbiBwb2ludHM9IjI2MS45MiwzNjYuNCAyMTYuMjMsMzcxLjcxIDIxNS42Niw0MjcuNDQgMjc1LjI2LDQyMC41MSIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0idG9yc29nIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJ0b3Jzb2NsaXAiPjxwb2x5Z29uIHBvaW50cz0iMTc1LDE1NyAyMTMsMTYwIDIxMSwxOTQgMjI2LDI3MSAyMzcsMzMwIDE1MywzMzAgMTY3LDI2NyAxNzIsMTkzIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJhcm1MZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0iYXJtTGNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMTg4Ljk3LDE5Mi4wNSAxNzcuMzQsMTY4Ljc5IDgxLjAzLDIxNi45NSA5Mi42NiwyNDAuMjEiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InNsZWV2ZUxnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJzbGVldmVMY2xpcCI+PHBvbHlnb24gcG9pbnRzPSI5OC41OCwyMTAuMDcgNzguNDksMjIzLjE5IDExOS40NSwzMTcuMDQgMTY4LjAyLDI4NS4zMyIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0iYXJtUmciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9ImFybVJjbGlwIj48cG9seWdvbiBwb2ludHM9IjIxMC44OSwxNzAuMjQgMTkyLjA3LDE4OC4xOCAyNjQuMTEsMjYzLjc2IDI4Mi45MywyNDUuODIiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InNsZWV2ZVJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJzbGVldmVSY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyNTIuODIsMjQ1LjMzIDI2Ny4xMywyNjQuNiAzNTkuMzEsMjE3LjMgMzI0LjcyLDE3MC43NCIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0iaGF0ZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0iaGF0Y2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxMjQsMzIgMTU1LDEzIDE4NSwyNCAxOTIsNTYgMTYyLDc1IDEzMCw2NCIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0idGFzc2VsIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzgwQjhBMSIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjxwb2x5Z29uIHBvaW50cz0iOTguNTgsMjEwLjA3IDc4LjQ5LDIyMy4xOSAxMTkuNDUsMzE3LjA0IDE2OC4wMiwyODUuMzMiIGZpbGw9InVybCgjc2xlZXZlTGcpIiBvcGFjaXR5PSIxIi8+PGcgY2xpcC1wYXRoPSJ1cmwoI3NsZWV2ZUxjbGlwKSI+PHBvbHlnb24gcG9pbnRzPSI3OC40OSwyMTAuMDcgMTQxLjE2LDIxMC4wNyAxMDMuNTUsMjc5LjYgNzguNDksMzAwLjk5IiBmaWxsPSIjODBCOEExIiBvcGFjaXR5PSIwLjI0Ii8+PHBvbHlnb24gcG9pbnRzPSIxNDEuMTYsMjEwLjA3IDE2OC4wMiwyNjMuNTUgMTE0LjMsMzE3LjA0IiBmaWxsPSIjRkZGMkQwIiBvcGFjaXR5PSIwLjExIi8+PHBvbHlnb24gcG9pbnRzPSI3OC40OSwyNzkuNiAxMzIuMiwyNDcuNTEgMTY4LjAyLDMxNy4wNCA3OC40OSwzMTcuMDQiIGZpbGw9IiMxRTZBNTMiIG9wYWNpdHk9IjAuMTQiLz48L2c+PGVsbGlwc2UgY3g9Ijk0IiBjeT0iMjI1IiByeD0iMTEiIHJ5PSIxMSIgZmlsbD0iI0U2QUU0NiIgb3BhY2l0eT0iMC44OCIvPjwvc3ZnPg=="/><image data-joint="hand_L" x="131" y="285" width="24" height="30" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNCIgaGVpZ2h0PSIzMCIgdmlld0JveD0iMTMxIDI4NSAyNCAzMCI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJibGFkZSIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiM4MEI4QTEiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMyNjdENjgiLz48L2xpbmVhckdyYWRpZW50PjxsaW5lYXJHcmFkaWVudCBpZD0idGhpZ2hMZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idGhpZ2hMY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMDAuNjMsMzE5Ljg5IDE2NC4xOSwzMDkuMSAxMzcuNzIsMzgwLjg1IDE4My43NCwzOTQuNDkiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InNoaW5MZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0ic2hpbkxjbGlwIj48cG9seWdvbiBwb2ludHM9IjE4Ni42NCwzODUuODMgMTQ4LjA4LDM2MC43NiAxMDkuNjcsNDA3IDE1OS45Nyw0MzkuNyIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0idGhpZ2hSZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idGhpZ2hSY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMjQuMTgsMzA2LjUgMTkwLjU5LDMyNC4yOCAyMjIuNTMsMzk1LjMgMjY0Ljk1LDM3Mi44NCIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2hpblJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJzaGluUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjYxLjkyLDM2Ni40IDIxNi4yMywzNzEuNzEgMjE1LjY2LDQyNy40NCAyNzUuMjYsNDIwLjUxIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0b3Jzb2ciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InRvcnNvY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxNzUsMTU3IDIxMywxNjAgMjExLDE5NCAyMjYsMjcxIDIzNywzMzAgMTUzLDMzMCAxNjcsMjY3IDE3MiwxOTMiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9ImFybUxnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJhcm1MY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxODguOTcsMTkyLjA1IDE3Ny4zNCwxNjguNzkgODEuMDMsMjE2Ljk1IDkyLjY2LDI0MC4yMSIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2xlZXZlTGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNsZWV2ZUxjbGlwIj48cG9seWdvbiBwb2ludHM9Ijk4LjU4LDIxMC4wNyA3OC40OSwyMjMuMTkgMTE5LjQ1LDMxNy4wNCAxNjguMDIsMjg1LjMzIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJhcm1SZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0iYXJtUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjEwLjg5LDE3MC4yNCAxOTIuMDcsMTg4LjE4IDI2NC4xMSwyNjMuNzYgMjgyLjkzLDI0NS44MiIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2xlZXZlUmciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNsZWV2ZVJjbGlwIj48cG9seWdvbiBwb2ludHM9IjI1Mi44MiwyNDUuMzMgMjY3LjEzLDI2NC42IDM1OS4zMSwyMTcuMyAzMjQuNzIsMTcwLjc0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJoYXRnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJoYXRjbGlwIj48cG9seWdvbiBwb2ludHM9IjEyNCwzMiAxNTUsMTMgMTg1LDI0IDE5Miw1NiAxNjIsNzUgMTMwLDY0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0YXNzZWwiIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjODBCOEExIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PC9saW5lYXJHcmFkaWVudD48L2RlZnM+PGVsbGlwc2UgY3g9IjE0My4xODY0OTAwMDM3Mzk2NCIgY3k9IjMwMC4zNDk1MTY2MDE0NzM1IiByeD0iOCIgcnk9IjExIiBmaWxsPSIjRDk1RDNCIiBvcGFjaXR5PSIwLjk2IiBzdHJva2U9IiM4MTNEMjYiIHN0cm9rZS13aWR0aD0iMSIvPjwvc3ZnPg=="/><image data-joint="upperarm_R" x="189" y="167" width="97" height="100" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NyIgaGVpZ2h0PSIxMDAiIHZpZXdCb3g9IjE4OSAxNjcgOTcgMTAwIj48ZGVmcz48bGluZWFyR3JhZGllbnQgaWQ9ImJsYWRlIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzgwQjhBMSIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjwvbGluZWFyR3JhZGllbnQ+PGxpbmVhckdyYWRpZW50IGlkPSJ0aGlnaExnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJ0aGlnaExjbGlwIj48cG9seWdvbiBwb2ludHM9IjIwMC42MywzMTkuODkgMTY0LjE5LDMwOS4xIDEzNy43MiwzODAuODUgMTgzLjc0LDM5NC40OSIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2hpbkxnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJzaGluTGNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMTg2LjY0LDM4NS44MyAxNDguMDgsMzYwLjc2IDEwOS42Nyw0MDcgMTU5Ljk3LDQzOS43IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0aGlnaFJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJ0aGlnaFJjbGlwIj48cG9seWdvbiBwb2ludHM9IjIyNC4xOCwzMDYuNSAxOTAuNTksMzI0LjI4IDIyMi41MywzOTUuMyAyNjQuOTUsMzcyLjg0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJzaGluUmciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNoaW5SY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyNjEuOTIsMzY2LjQgMjE2LjIzLDM3MS43MSAyMTUuNjYsNDI3LjQ0IDI3NS4yNiw0MjAuNTEiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InRvcnNvZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idG9yc29jbGlwIj48cG9seWdvbiBwb2ludHM9IjE3NSwxNTcgMjEzLDE2MCAyMTEsMTk0IDIyNiwyNzEgMjM3LDMzMCAxNTMsMzMwIDE2NywyNjcgMTcyLDE5MyIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0iYXJtTGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9ImFybUxjbGlwIj48cG9seWdvbiBwb2ludHM9IjE4OC45NywxOTIuMDUgMTc3LjM0LDE2OC43OSA4MS4wMywyMTYuOTUgOTIuNjYsMjQwLjIxIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJzbGVldmVMZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0ic2xlZXZlTGNsaXAiPjxwb2x5Z29uIHBvaW50cz0iOTguNTgsMjEwLjA3IDc4LjQ5LDIyMy4xOSAxMTkuNDUsMzE3LjA0IDE2OC4wMiwyODUuMzMiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9ImFybVJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJhcm1SY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMTAuODksMTcwLjI0IDE5Mi4wNywxODguMTggMjY0LjExLDI2My43NiAyODIuOTMsMjQ1LjgyIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJzbGVldmVSZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0ic2xlZXZlUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjUyLjgyLDI0NS4zMyAyNjcuMTMsMjY0LjYgMzU5LjMxLDIxNy4zIDMyNC43MiwxNzAuNzQiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9ImhhdGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9ImhhdGNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMTI0LDMyIDE1NSwxMyAxODUsMjQgMTkyLDU2IDE2Miw3NSAxMzAsNjQiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InRhc3NlbCIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiM4MEI4QTEiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMyNjdENjgiLz48L2xpbmVhckdyYWRpZW50PjwvZGVmcz48cG9seWdvbiBwb2ludHM9IjIxMC44OSwxNzAuMjQgMTkyLjA3LDE4OC4xOCAyNjQuMTEsMjYzLjc2IDI4Mi45MywyNDUuODIiIGZpbGw9InVybCgjYXJtUmcpIiBvcGFjaXR5PSIxIi8+PGcgY2xpcC1wYXRoPSJ1cmwoI2FybVJjbGlwKSI+PHBvbHlnb24gcG9pbnRzPSIxOTIuMDcsMTcwLjI0IDI1NS42NywxNzAuMjQgMjE3LjUxLDIzMS4wMyAxOTIuMDcsMjQ5LjczIiBmaWxsPSIjODBCOEExIiBvcGFjaXR5PSIwLjI0Ii8+PHBvbHlnb24gcG9pbnRzPSIyNTUuNjcsMTcwLjI0IDI4Mi45MywyMTcgMjI4LjQxLDI2My43NiIgZmlsbD0iI0ZGRjJEMCIgb3BhY2l0eT0iMC4xMSIvPjxwb2x5Z29uIHBvaW50cz0iMTkyLjA3LDIzMS4wMyAyNDYuNTksMjAyLjk3IDI4Mi45MywyNjMuNzYgMTkyLjA3LDI2My43NiIgZmlsbD0iIzFFNkE1MyIgb3BhY2l0eT0iMC4xNCIvPjwvZz48ZWxsaXBzZSBjeD0iMjA3IiBjeT0iMTg1IiByeD0iMTEiIHJ5PSIxMSIgZmlsbD0iI0U2QUU0NiIgb3BhY2l0eT0iMC44NSIvPjxlbGxpcHNlIGN4PSIyMDciIGN5PSIxODUiIHJ4PSI2IiByeT0iNiIgZmlsbD0iIzFFNkE1MyIgb3BhY2l0eT0iMC43Ii8+PC9zdmc+"/><image data-joint="forearm_R" x="249" y="167" width="114" height="101" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMTQiIGhlaWdodD0iMTAxIiB2aWV3Qm94PSIyNDkgMTY3IDExNCAxMDEiPjxkZWZzPjxsaW5lYXJHcmFkaWVudCBpZD0iYmxhZGUiIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjODBCOEExIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PC9saW5lYXJHcmFkaWVudD48bGluZWFyR3JhZGllbnQgaWQ9InRoaWdoTGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InRoaWdoTGNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjAwLjYzLDMxOS44OSAxNjQuMTksMzA5LjEgMTM3LjcyLDM4MC44NSAxODMuNzQsMzk0LjQ5IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJzaGluTGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNoaW5MY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxODYuNjQsMzg1LjgzIDE0OC4wOCwzNjAuNzYgMTA5LjY3LDQwNyAxNTkuOTcsNDM5LjciIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InRoaWdoUmciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InRoaWdoUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjI0LjE4LDMwNi41IDE5MC41OSwzMjQuMjggMjIyLjUzLDM5NS4zIDI2NC45NSwzNzIuODQiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InNoaW5SZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0ic2hpblJjbGlwIj48cG9seWdvbiBwb2ludHM9IjI2MS45MiwzNjYuNCAyMTYuMjMsMzcxLjcxIDIxNS42Niw0MjcuNDQgMjc1LjI2LDQyMC41MSIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0idG9yc29nIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJ0b3Jzb2NsaXAiPjxwb2x5Z29uIHBvaW50cz0iMTc1LDE1NyAyMTMsMTYwIDIxMSwxOTQgMjI2LDI3MSAyMzcsMzMwIDE1MywzMzAgMTY3LDI2NyAxNzIsMTkzIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJhcm1MZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0iYXJtTGNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMTg4Ljk3LDE5Mi4wNSAxNzcuMzQsMTY4Ljc5IDgxLjAzLDIxNi45NSA5Mi42NiwyNDAuMjEiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InNsZWV2ZUxnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJzbGVldmVMY2xpcCI+PHBvbHlnb24gcG9pbnRzPSI5OC41OCwyMTAuMDcgNzguNDksMjIzLjE5IDExOS40NSwzMTcuMDQgMTY4LjAyLDI4NS4zMyIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0iYXJtUmciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9ImFybVJjbGlwIj48cG9seWdvbiBwb2ludHM9IjIxMC44OSwxNzAuMjQgMTkyLjA3LDE4OC4xOCAyNjQuMTEsMjYzLjc2IDI4Mi45MywyNDUuODIiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InNsZWV2ZVJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJzbGVldmVSY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyNTIuODIsMjQ1LjMzIDI2Ny4xMywyNjQuNiAzNTkuMzEsMjE3LjMgMzI0LjcyLDE3MC43NCIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0iaGF0ZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0iaGF0Y2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxMjQsMzIgMTU1LDEzIDE4NSwyNCAxOTIsNTYgMTYyLDc1IDEzMCw2NCIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0idGFzc2VsIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzgwQjhBMSIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjxwb2x5Z29uIHBvaW50cz0iMjUyLjgyLDI0NS4zMyAyNjcuMTMsMjY0LjYgMzU5LjMxLDIxNy4zIDMyNC43MiwxNzAuNzQiIGZpbGw9InVybCgjc2xlZXZlUmcpIiBvcGFjaXR5PSIxIi8+PGcgY2xpcC1wYXRoPSJ1cmwoI3NsZWV2ZVJjbGlwKSI+PHBvbHlnb24gcG9pbnRzPSIyNTIuODIsMTcwLjc0IDMyNy4zNiwxNzAuNzQgMjgyLjYzLDIzMS43NSAyNTIuODIsMjUwLjUyIiBmaWxsPSIjODBCOEExIiBvcGFjaXR5PSIwLjI0Ii8+PHBvbHlnb24gcG9pbnRzPSIzMjcuMzYsMTcwLjc0IDM1OS4zMSwyMTcuNjcgMjk1LjQxLDI2NC42IiBmaWxsPSIjRkZGMkQwIiBvcGFjaXR5PSIwLjExIi8+PHBvbHlnb24gcG9pbnRzPSIyNTIuODIsMjMxLjc1IDMxNi43MSwyMDMuNTkgMzU5LjMxLDI2NC42IDI1Mi44MiwyNjQuNiIgZmlsbD0iIzFFNkE1MyIgb3BhY2l0eT0iMC4xNCIvPjwvZz48ZWxsaXBzZSBjeD0iMjY4IiBjeT0iMjQ5IiByeD0iMTEiIHJ5PSIxMSIgZmlsbD0iI0U2QUU0NiIgb3BhY2l0eT0iMC44OCIvPjwvc3ZnPg=="/><image data-joint="hand_R" x="324" y="181" width="28" height="32" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyOCIgaGVpZ2h0PSIzMiIgdmlld0JveD0iMzI0IDE4MSAyOCAzMiI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJibGFkZSIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiM4MEI4QTEiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMyNjdENjgiLz48L2xpbmVhckdyYWRpZW50PjxsaW5lYXJHcmFkaWVudCBpZD0idGhpZ2hMZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idGhpZ2hMY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMDAuNjMsMzE5Ljg5IDE2NC4xOSwzMDkuMSAxMzcuNzIsMzgwLjg1IDE4My43NCwzOTQuNDkiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InNoaW5MZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0ic2hpbkxjbGlwIj48cG9seWdvbiBwb2ludHM9IjE4Ni42NCwzODUuODMgMTQ4LjA4LDM2MC43NiAxMDkuNjcsNDA3IDE1OS45Nyw0MzkuNyIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0idGhpZ2hSZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idGhpZ2hSY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMjQuMTgsMzA2LjUgMTkwLjU5LDMyNC4yOCAyMjIuNTMsMzk1LjMgMjY0Ljk1LDM3Mi44NCIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2hpblJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJzaGluUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjYxLjkyLDM2Ni40IDIxNi4yMywzNzEuNzEgMjE1LjY2LDQyNy40NCAyNzUuMjYsNDIwLjUxIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0b3Jzb2ciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InRvcnNvY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxNzUsMTU3IDIxMywxNjAgMjExLDE5NCAyMjYsMjcxIDIzNywzMzAgMTUzLDMzMCAxNjcsMjY3IDE3MiwxOTMiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9ImFybUxnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJhcm1MY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxODguOTcsMTkyLjA1IDE3Ny4zNCwxNjguNzkgODEuMDMsMjE2Ljk1IDkyLjY2LDI0MC4yMSIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2xlZXZlTGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNsZWV2ZUxjbGlwIj48cG9seWdvbiBwb2ludHM9Ijk4LjU4LDIxMC4wNyA3OC40OSwyMjMuMTkgMTE5LjQ1LDMxNy4wNCAxNjguMDIsMjg1LjMzIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJhcm1SZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0iYXJtUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjEwLjg5LDE3MC4yNCAxOTIuMDcsMTg4LjE4IDI2NC4xMSwyNjMuNzYgMjgyLjkzLDI0NS44MiIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2xlZXZlUmciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNsZWV2ZVJjbGlwIj48cG9seWdvbiBwb2ludHM9IjI1Mi44MiwyNDUuMzMgMjY3LjEzLDI2NC42IDM1OS4zMSwyMTcuMyAzMjQuNzIsMTcwLjc0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJoYXRnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJoYXRjbGlwIj48cG9seWdvbiBwb2ludHM9IjEyNCwzMiAxNTUsMTMgMTg1LDI0IDE5Miw1NiAxNjIsNzUgMTMwLDY0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0YXNzZWwiIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjODBCOEExIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PC9saW5lYXJHcmFkaWVudD48L2RlZnM+PGVsbGlwc2UgY3g9IjMzOCIgY3k9IjE5NyIgcng9IjExIiByeT0iMTMiIGZpbGw9IiNGRkYyRDAiIG9wYWNpdHk9IjAuOTYiLz48cGF0aCBkPSJNMzMzLDE4OCBRMzQ1LDE5MyAzNDIsMjAxIiBmaWxsPSJub25lIiBzdHJva2U9IiNFNkFFNDYiIHN0cm9rZS13aWR0aD0iMS4zIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIG9wYWNpdHk9IjEiLz48L3N2Zz4="/><image data-joint="head" x="148" y="76" width="104" height="80" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDQiIGhlaWdodD0iODAiIHZpZXdCb3g9IjE0OCA3NiAxMDQgODAiPjxkZWZzPjxsaW5lYXJHcmFkaWVudCBpZD0iYmxhZGUiIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjODBCOEExIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PC9saW5lYXJHcmFkaWVudD48bGluZWFyR3JhZGllbnQgaWQ9InRoaWdoTGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InRoaWdoTGNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjAwLjYzLDMxOS44OSAxNjQuMTksMzA5LjEgMTM3LjcyLDM4MC44NSAxODMuNzQsMzk0LjQ5IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJzaGluTGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNoaW5MY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxODYuNjQsMzg1LjgzIDE0OC4wOCwzNjAuNzYgMTA5LjY3LDQwNyAxNTkuOTcsNDM5LjciIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InRoaWdoUmciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InRoaWdoUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjI0LjE4LDMwNi41IDE5MC41OSwzMjQuMjggMjIyLjUzLDM5NS4zIDI2NC45NSwzNzIuODQiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InNoaW5SZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0ic2hpblJjbGlwIj48cG9seWdvbiBwb2ludHM9IjI2MS45MiwzNjYuNCAyMTYuMjMsMzcxLjcxIDIxNS42Niw0MjcuNDQgMjc1LjI2LDQyMC41MSIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0idG9yc29nIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJ0b3Jzb2NsaXAiPjxwb2x5Z29uIHBvaW50cz0iMTc1LDE1NyAyMTMsMTYwIDIxMSwxOTQgMjI2LDI3MSAyMzcsMzMwIDE1MywzMzAgMTY3LDI2NyAxNzIsMTkzIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJhcm1MZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0iYXJtTGNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMTg4Ljk3LDE5Mi4wNSAxNzcuMzQsMTY4Ljc5IDgxLjAzLDIxNi45NSA5Mi42NiwyNDAuMjEiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InNsZWV2ZUxnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJzbGVldmVMY2xpcCI+PHBvbHlnb24gcG9pbnRzPSI5OC41OCwyMTAuMDcgNzguNDksMjIzLjE5IDExOS40NSwzMTcuMDQgMTY4LjAyLDI4NS4zMyIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0iYXJtUmciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9ImFybVJjbGlwIj48cG9seWdvbiBwb2ludHM9IjIxMC44OSwxNzAuMjQgMTkyLjA3LDE4OC4xOCAyNjQuMTEsMjYzLjc2IDI4Mi45MywyNDUuODIiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InNsZWV2ZVJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJzbGVldmVSY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyNTIuODIsMjQ1LjMzIDI2Ny4xMywyNjQuNiAzNTkuMzEsMjE3LjMgMzI0LjcyLDE3MC43NCIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0iaGF0ZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0iaGF0Y2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxMjQsMzIgMTU1LDEzIDE4NSwyNCAxOTIsNTYgMTYyLDc1IDEzMCw2NCIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0idGFzc2VsIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzgwQjhBMSIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjxlbGxpcHNlIGN4PSIyMDAiIGN5PSIxMTYiIHJ4PSI0OCIgcnk9IjM2IiBmaWxsPSIjRDk1RDNCIiBvcGFjaXR5PSIxIiBzdHJva2U9IiM4MTNEMjYiIHN0cm9rZS13aWR0aD0iMC41Ii8+PHBhdGggZD0iTTE4NSw4MiBRMTQxLDk4IDE1NywxMzQgUTE2NCwxNDkgMTc5LDE1MCBRMTU4LDEyMyAxNzEsMTAxIFoiIGZpbGw9IiM4MTNEMjYiIG9wYWNpdHk9IjAuODQiLz48cGF0aCBkPSJNMTg2LDk1IFEyMTIsOTUgMjM5LDExMCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjODEzRDI2IiBzdHJva2Utd2lkdGg9IjMiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIgb3BhY2l0eT0iMSIvPjxwYXRoIGQ9Ik0xOTQsMTA1IFEyMTcsMTAxIDIzOSwxMTkgUTIxMSwxMjUgMTk0LDEwNSBaIiBmaWxsPSIjRkZGMkQwIiBzdHJva2U9IiM4MTNEMjYiIHN0cm9rZS13aWR0aD0iMS43IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIG9wYWNpdHk9IjEiLz48ZWxsaXBzZSBjeD0iMjIwIiBjeT0iMTE0IiByeD0iNiIgcnk9IjYiIGZpbGw9IiM4MTNEMjYiIG9wYWNpdHk9IjEiLz48cGF0aCBkPSJNMjMxLDEyNiBRMjQwLDEzMSAyMzIsMTM0IiBmaWxsPSJub25lIiBzdHJva2U9IiM4MTNEMjYiIHN0cm9rZS13aWR0aD0iMS4yIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIG9wYWNpdHk9IjEiLz48L3N2Zz4="/><image data-joint="beard" x="215" y="129" width="99" height="150" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5OSIgaGVpZ2h0PSIxNTAiIHZpZXdCb3g9IjIxNSAxMjkgOTkgMTUwIj48ZGVmcz48bGluZWFyR3JhZGllbnQgaWQ9ImJsYWRlIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzgwQjhBMSIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjwvbGluZWFyR3JhZGllbnQ+PGxpbmVhckdyYWRpZW50IGlkPSJ0aGlnaExnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJ0aGlnaExjbGlwIj48cG9seWdvbiBwb2ludHM9IjIwMC42MywzMTkuODkgMTY0LjE5LDMwOS4xIDEzNy43MiwzODAuODUgMTgzLjc0LDM5NC40OSIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2hpbkxnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJzaGluTGNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMTg2LjY0LDM4NS44MyAxNDguMDgsMzYwLjc2IDEwOS42Nyw0MDcgMTU5Ljk3LDQzOS43IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0aGlnaFJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJ0aGlnaFJjbGlwIj48cG9seWdvbiBwb2ludHM9IjIyNC4xOCwzMDYuNSAxOTAuNTksMzI0LjI4IDIyMi41MywzOTUuMyAyNjQuOTUsMzcyLjg0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJzaGluUmciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNoaW5SY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyNjEuOTIsMzY2LjQgMjE2LjIzLDM3MS43MSAyMTUuNjYsNDI3LjQ0IDI3NS4yNiw0MjAuNTEiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InRvcnNvZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idG9yc29jbGlwIj48cG9seWdvbiBwb2ludHM9IjE3NSwxNTcgMjEzLDE2MCAyMTEsMTk0IDIyNiwyNzEgMjM3LDMzMCAxNTMsMzMwIDE2NywyNjcgMTcyLDE5MyIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0iYXJtTGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9ImFybUxjbGlwIj48cG9seWdvbiBwb2ludHM9IjE4OC45NywxOTIuMDUgMTc3LjM0LDE2OC43OSA4MS4wMywyMTYuOTUgOTIuNjYsMjQwLjIxIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJzbGVldmVMZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0ic2xlZXZlTGNsaXAiPjxwb2x5Z29uIHBvaW50cz0iOTguNTgsMjEwLjA3IDc4LjQ5LDIyMy4xOSAxMTkuNDUsMzE3LjA0IDE2OC4wMiwyODUuMzMiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9ImFybVJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJhcm1SY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMTAuODksMTcwLjI0IDE5Mi4wNywxODguMTggMjY0LjExLDI2My43NiAyODIuOTMsMjQ1LjgyIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJzbGVldmVSZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0ic2xlZXZlUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjUyLjgyLDI0NS4zMyAyNjcuMTMsMjY0LjYgMzU5LjMxLDIxNy4zIDMyNC43MiwxNzAuNzQiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9ImhhdGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9ImhhdGNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMTI0LDMyIDE1NSwxMyAxODUsMjQgMTkyLDU2IDE2Miw3NSAxMzAsNjQiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InRhc3NlbCIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiM4MEI4QTEiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMyNjdENjgiLz48L2xpbmVhckdyYWRpZW50PjwvZGVmcz48cGF0aCBkPSJNMjIwLDE0MiBDMjMyLDE4MSAzMDAsMTg2IDI4OSwyNzQiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI0Q5NUQzQiIgc3Ryb2tlLXdpZHRoPSIzLjMiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIgb3BhY2l0eT0iMC45Ii8+PHBhdGggZD0iTTIyNSwxNDAgQzIzNiwxODEgMzAyLDE4NiAyOTQsMjc0IiBmaWxsPSJub25lIiBzdHJva2U9IiNEOTdENTgiIHN0cm9rZS13aWR0aD0iMy4zIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIG9wYWNpdHk9IjAuOSIvPjxwYXRoIGQ9Ik0yMzAsMTM4IEMyNDAsMTgxIDMwNCwxODYgMjk5LDI3NCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjRDk1RDNCIiBzdHJva2Utd2lkdGg9IjMuMyIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBvcGFjaXR5PSIwLjkiLz48cGF0aCBkPSJNMjM1LDEzNiBDMjQ0LDE4MSAzMDYsMTg2IDMwNCwyNzQiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI0Q5N0Q1OCIgc3Ryb2tlLXdpZHRoPSIzLjMiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIgb3BhY2l0eT0iMC45Ii8+PHBhdGggZD0iTTI0MCwxMzQgQzI0OCwxODEgMzA4LDE4NiAzMDksMjc0IiBmaWxsPSJub25lIiBzdHJva2U9IiNEOTVEM0IiIHN0cm9rZS13aWR0aD0iMy4zIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIG9wYWNpdHk9IjAuOSIvPjwvc3ZnPg=="/><image data-joint="hat" x="121" y="10" width="84" height="90" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI4NCIgaGVpZ2h0PSI5MCIgdmlld0JveD0iMTIxIDEwIDg0IDkwIj48ZGVmcz48bGluZWFyR3JhZGllbnQgaWQ9ImJsYWRlIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzgwQjhBMSIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjwvbGluZWFyR3JhZGllbnQ+PGxpbmVhckdyYWRpZW50IGlkPSJ0aGlnaExnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJ0aGlnaExjbGlwIj48cG9seWdvbiBwb2ludHM9IjIwMC42MywzMTkuODkgMTY0LjE5LDMwOS4xIDEzNy43MiwzODAuODUgMTgzLjc0LDM5NC40OSIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2hpbkxnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJzaGluTGNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMTg2LjY0LDM4NS44MyAxNDguMDgsMzYwLjc2IDEwOS42Nyw0MDcgMTU5Ljk3LDQzOS43IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0aGlnaFJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJ0aGlnaFJjbGlwIj48cG9seWdvbiBwb2ludHM9IjIyNC4xOCwzMDYuNSAxOTAuNTksMzI0LjI4IDIyMi41MywzOTUuMyAyNjQuOTUsMzcyLjg0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJzaGluUmciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNoaW5SY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyNjEuOTIsMzY2LjQgMjE2LjIzLDM3MS43MSAyMTUuNjYsNDI3LjQ0IDI3NS4yNiw0MjAuNTEiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InRvcnNvZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idG9yc29jbGlwIj48cG9seWdvbiBwb2ludHM9IjE3NSwxNTcgMjEzLDE2MCAyMTEsMTk0IDIyNiwyNzEgMjM3LDMzMCAxNTMsMzMwIDE2NywyNjcgMTcyLDE5MyIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0iYXJtTGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9ImFybUxjbGlwIj48cG9seWdvbiBwb2ludHM9IjE4OC45NywxOTIuMDUgMTc3LjM0LDE2OC43OSA4MS4wMywyMTYuOTUgOTIuNjYsMjQwLjIxIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJzbGVldmVMZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0ic2xlZXZlTGNsaXAiPjxwb2x5Z29uIHBvaW50cz0iOTguNTgsMjEwLjA3IDc4LjQ5LDIyMy4xOSAxMTkuNDUsMzE3LjA0IDE2OC4wMiwyODUuMzMiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9ImFybVJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJhcm1SY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMTAuODksMTcwLjI0IDE5Mi4wNywxODguMTggMjY0LjExLDI2My43NiAyODIuOTMsMjQ1LjgyIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJzbGVldmVSZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0ic2xlZXZlUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjUyLjgyLDI0NS4zMyAyNjcuMTMsMjY0LjYgMzU5LjMxLDIxNy4zIDMyNC43MiwxNzAuNzQiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9ImhhdGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9ImhhdGNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMTI0LDMyIDE1NSwxMyAxODUsMjQgMTkyLDU2IDE2Miw3NSAxMzAsNjQiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InRhc3NlbCIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiM4MEI4QTEiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMyNjdENjgiLz48L2xpbmVhckdyYWRpZW50PjwvZGVmcz48cG9seWdvbiBwb2ludHM9IjEyNCwzMiAxNTUsMTMgMTg1LDI0IDE5Miw1NiAxNjIsNzUgMTMwLDY0IiBmaWxsPSJ1cmwoI2hhdGcpIiBvcGFjaXR5PSIxIi8+PGcgY2xpcC1wYXRoPSJ1cmwoI2hhdGNsaXApIj48cG9seWdvbiBwb2ludHM9IjEyNCwxMyAxNzEuNiwxMyAxNDMuMDQsNTMuMyAxMjQsNjUuNyIgZmlsbD0iIzgwQjhBMSIgb3BhY2l0eT0iMC4yNCIvPjxwb2x5Z29uIHBvaW50cz0iMTcxLjYsMTMgMTkyLDQ0IDE1MS4yLDc1IiBmaWxsPSIjRkZGMkQwIiBvcGFjaXR5PSIwLjExIi8+PHBvbHlnb24gcG9pbnRzPSIxMjQsNTMuMyAxNjQuOCwzNC43IDE5Miw3NSAxMjQsNzUiIGZpbGw9IiMxRTZBNTMiIG9wYWNpdHk9IjAuMTQiLz48L2c+PGcgdHJhbnNmb3JtPSJyb3RhdGUoLTMwIDE2NyA2NikiPjxyZWN0IHg9IjE0MyIgeT0iNjEiIHdpZHRoPSI1OCIgaGVpZ2h0PSIxMiIgcng9IjAiIGZpbGw9IiNFNkFFNDYiIG9wYWNpdHk9IjEiLz48cmVjdCB4PSIxNDUiIHk9IjczIiB3aWR0aD0iNDkiIGhlaWdodD0iMTYiIHJ4PSIwIiBmaWxsPSIjMUU2QTUzIiBvcGFjaXR5PSIxIi8+PC9nPjwvc3ZnPg=="/><image data-joint="hat_tassel" x="118" y="111" width="42" height="62" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MiIgaGVpZ2h0PSI2MiIgdmlld0JveD0iMTE4IDExMSA0MiA2MiI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJibGFkZSIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiM4MEI4QTEiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMyNjdENjgiLz48L2xpbmVhckdyYWRpZW50PjxsaW5lYXJHcmFkaWVudCBpZD0idGhpZ2hMZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idGhpZ2hMY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMDAuNjMsMzE5Ljg5IDE2NC4xOSwzMDkuMSAxMzcuNzIsMzgwLjg1IDE4My43NCwzOTQuNDkiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9InNoaW5MZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0ic2hpbkxjbGlwIj48cG9seWdvbiBwb2ludHM9IjE4Ni42NCwzODUuODMgMTQ4LjA4LDM2MC43NiAxMDkuNjcsNDA3IDE1OS45Nyw0MzkuNyIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0idGhpZ2hSZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0idGhpZ2hSY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIyMjQuMTgsMzA2LjUgMTkwLjU5LDMyNC4yOCAyMjIuNTMsMzk1LjMgMjY0Ljk1LDM3Mi44NCIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2hpblJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJzaGluUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjYxLjkyLDM2Ni40IDIxNi4yMywzNzEuNzEgMjE1LjY2LDQyNy40NCAyNzUuMjYsNDIwLjUxIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0b3Jzb2ciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InRvcnNvY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxNzUsMTU3IDIxMywxNjAgMjExLDE5NCAyMjYsMjcxIDIzNywzMzAgMTUzLDMzMCAxNjcsMjY3IDE3MiwxOTMiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIxIi8+PC9jbGlwUGF0aD48bGluZWFyR3JhZGllbnQgaWQ9ImFybUxnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJhcm1MY2xpcCI+PHBvbHlnb24gcG9pbnRzPSIxODguOTcsMTkyLjA1IDE3Ny4zNCwxNjguNzkgODEuMDMsMjE2Ljk1IDkyLjY2LDI0MC4yMSIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2xlZXZlTGciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNsZWV2ZUxjbGlwIj48cG9seWdvbiBwb2ludHM9Ijk4LjU4LDIxMC4wNyA3OC40OSwyMjMuMTkgMTE5LjQ1LDMxNy4wNCAxNjguMDIsMjg1LjMzIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJhcm1SZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIHN0b3AtY29sb3I9IiMyNjdENjgiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxRTZBNTMiLz48L2xpbmVhckdyYWRpZW50PjxjbGlwUGF0aCBpZD0iYXJtUmNsaXAiPjxwb2x5Z29uIHBvaW50cz0iMjEwLjg5LDE3MC4yNCAxOTIuMDcsMTg4LjE4IDI2NC4xMSwyNjMuNzYgMjgyLjkzLDI0NS44MiIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjEiLz48L2NsaXBQYXRoPjxsaW5lYXJHcmFkaWVudCBpZD0ic2xlZXZlUmciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUU2QTUzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9InNsZWV2ZVJjbGlwIj48cG9seWdvbiBwb2ludHM9IjI1Mi44MiwyNDUuMzMgMjY3LjEzLDI2NC42IDM1OS4zMSwyMTcuMyAzMjQuNzIsMTcwLjc0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJoYXRnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI2N0Q2OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFFNkE1MyIvPjwvbGluZWFyR3JhZGllbnQ+PGNsaXBQYXRoIGlkPSJoYXRjbGlwIj48cG9seWdvbiBwb2ludHM9IjEyNCwzMiAxNTUsMTMgMTg1LDI0IDE5Miw1NiAxNjIsNzUgMTMwLDY0IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMSIvPjwvY2xpcFBhdGg+PGxpbmVhckdyYWRpZW50IGlkPSJ0YXNzZWwiIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBzdG9wLWNvbG9yPSIjODBCOEExIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMjY3RDY4Ii8+PC9saW5lYXJHcmFkaWVudD48L2RlZnM+PGcgdHJhbnNmb3JtPSJyb3RhdGUoMzAgMTM5IDE0MikiPjxlbGxpcHNlIGN4PSIxMzkiIGN5PSIxNDIiIHJ4PSIxMCIgcnk9IjMxIiBmaWxsPSJ1cmwoI3Rhc3NlbCkiIG9wYWNpdHk9IjEiLz48L2c+PC9zdmc+"/></g><g id="knobs"></g></svg>';
 const svg=scene.firstChild;let rad=180/Math.PI;
 for(let side of ['L','R']){
 const left=side==='L',[x,y,ex,ey,hx,hy]=left?[176,184,94,225,141,297]:[207,185,268,249,338,197];
 const A=Math.hypot(ex-x,ey-y),B=Math.hypot(hx-ex,hy-ey),a0=Math.atan2(ey-y,ex-x),b0=Math.atan2(hy-ey,hx-ex);
 const knob=document.createElementNS(svg.namespaceURI,'g');knob.innerHTML='<circle r="26" fill="transparent"/><circle r="12" fill="#84281a" stroke="#ffe8aa" stroke-width="2"/><circle r="4" fill="#ffc756"/>';knob.setAttribute('tabindex','0');knob.setAttribute('role','button');knob.setAttribute('aria-label',left?'左杆，方向键控制':'右杆，方向键控制');svg.querySelector('#knobs').append(knob);
 let X=hx,Y=hy;
 function aim(dx,dy){
 const d=clamp(Math.hypot(dx-x,dy-y),Math.abs(A-B)+1,A+B-.1),phi=Math.atan2(dy-y,dx-x);
 const a=phi+Math.acos(clamp((d*d+A*A-B*B)/(2*d*A),-1,1)),nx=x+A*Math.cos(a),ny=y+A*Math.sin(a);
 X=x+Math.cos(phi)*d;Y=y+Math.sin(phi)*d;const b=Math.atan2(Y-ny,X-nx);
 const turn=(id,t)=>svg.querySelector('[data-joint="'+id+'"]').setAttribute('transform',t);
 turn('upperarm_'+side,'rotate('+(a-a0)*rad+' '+x+' '+y+')');
 turn('forearm_'+side,'translate('+nx+' '+ny+') rotate('+(b-b0)*rad+') translate('+(-ex)+' '+(-ey)+')');
 let shift='translate('+(X-hx)+' '+(Y-hy)+')';turn('hand_'+side,shift);
 if(!left)turn('weapon',shift+' rotate('+clamp((X-hx)*.21,-25,28)+' 338 197)');
 const bottom=left?65:384;
 svg.querySelector('#pole'+side).setAttribute('d','M'+X+' '+Y+'L'+bottom+' 540');
 knob.setAttribute('transform','translate('+(X+(bottom-X)*.26)+' '+(Y+(540-Y)*.26)+')')
 }
 aim(hx,hy);let ox,oy;
 drag(knob,(dx,dy,e,start)=>{if(start){ox=X;oy=Y}let m=svg.getScreenCTM();aim(ox+dx/m.a/.74,oy+dy/m.d/.74)});
 knob.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.stopPropagation();e.preventDefault();aim(X+10*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),Y+10*((e.key==='ArrowDown')-(e.key==='ArrowUp')))}}
 }
 on(end,'pointermove',ev=>{let [x,y]=xy(ev,end);scene.style.setProperty('--x',x*100+'%');scene.style.setProperty('--y',y*100+'%');svg.style.filter='drop-shadow('+(12-22*x)+'px '+(8-13*y)+'px 5px #5918066b)'});
  }else if(i===3){
 scene.innerHTML='<div class="space"><div class="orbit"><i></i></div><canvas width="640" height="640"></canvas><span class="probe">＋</span><output>00° N　00° E</output><svg class="rocket" viewBox="0 0 42 100"><path d="M12 63L2 84V57L12 44Q10 19 21 4Q32 19 30 44L40 57V84L30 63Z" fill="white"/><circle fill="#244889" cx="21" cy="33" r="6"/><path d="M15 66H27L21 99Z" fill="#6ed6ff"/></svg></div>';
 const planet=scene.querySelector('canvas'),ctx=planet.getContext('2d'),sp=scene.firstChild,out=sp.querySelector('output');
 const tex=ctx.createImageData(640,640);let seed=911;function noise(){seed=(seed*16807)%2147483647;return seed/2147483647}
 for(let k=0;k<640*640;k++){
 let x=(k%640-320)/320,y=((k/640|0)-320)/320,z=Math.sqrt(Math.max(0,1-x*x-y*y)),light=clamp(-x*.81-y*.36+z*.44,0,1),haze=1-z;
 let a=light*(.77+.20*noise()+.052*Math.sin(16*x+Math.sin(7*y)*3)*Math.cos(22*y+Math.sin(9*x)))+.03;
 tex.data.set([a*225+haze*19,a*237+haze*37,a*250+29+haze*62,255],k*4)
 }
 ctx.putImageData(tex,0,0);
 for(let j=0;j<620;j++){let x=noise()*640,y=noise()*640,r=1+noise()**5*33;ctx.fillStyle='rgba(0,14,39,'+noise()*.23+')';ctx.beginPath();ctx.ellipse(x,y,r*(1-Math.abs(x-320)/700),r,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#c3eaff2b';ctx.beginPath();ctx.arc(x,y,r,.2,1.8);ctx.stroke()}
 on(sp,'pointermove',ev=>{let [x,y]=xy(ev,sp);planet.style.translate=(x-.5)*17+'px '+(y-.5)*17+'px';sp.style.setProperty('--u',x*100+'%');sp.style.setProperty('--v',y*100+'%');out.textContent=Math.abs(Math.round((.5-y)*180))+'° '+(y<.5?'N':'S')+'　'+Math.abs(Math.round((x-.5)*360))+'° '+(x>.5?'E':'W')});
 const launch=button('按住发射'),holdMs=1200;
 let started=null,pointer=null,flight=false,raf=0,flightTimer=0;
 const prompt=end.querySelector('.endCopy p'),original=prompt.textContent;
 launch.setAttribute('aria-label','按住一秒多发射，或用空格键长按');
 function resetLaunch(){
  cancelAnimationFrame(raf);clearTimeout(flightTimer);clearTimeout(timer);
  started=null;flight=false;pointer=null;sp.classList.remove('flight');
  launch.textContent='按住发射';launch.style.setProperty('--fuel','0%');
  launch.setAttribute('aria-pressed','false');prompt.textContent=original
 }
 function ignite(){
  if(flight||closing||started===null)return;
  flight=true;cancelAnimationFrame(raf);
  launch.style.setProperty('--fuel','100%');launch.textContent='已点火 ↑';sp.classList.add('flight');
  prompt.textContent='发射成功，正在进入登月游戏…';
  // A delayed synthetic click targeting _blank may lose browser user activation.
  // Navigate this browsing context once, keeping the direct link as an alternative.
  flightTimer=setTimeout(()=>{
   if(closing||!flight)return;
   try{window.location.assign(go.href)}catch{prompt.textContent='请点右侧链接进入游戏。'}
   timer=setTimeout(()=>{if(!closing)resetLaunch()},2200)
  },reduced.matches?70:570)
 }
 function updateFuel(){
  if(started===null||flight||closing)return;
  const q=clamp((performance.now()-started)/holdMs,0,1);
  launch.style.setProperty('--fuel',100*q+'%');
  launch.textContent='T − '+Math.ceil(3*(1-q));
  if(q>=1)ignite();else raf=requestAnimationFrame(updateFuel)
 }
 function hold(id){
  if(started!==null||flight||closing)return;
  pointer=id;started=performance.now();launch.setAttribute('aria-pressed','true');prompt.textContent='保持按住，松开取消。';updateFuel()
 }
 function release(id){
  if(flight||pointer!==id||started===null)return;
  if(performance.now()-started>=holdMs)ignite();else resetLaunch()
 }
 launch.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary||started!==null)return;
  e.preventDefault();launch.focus({preventScroll:true});hold(e.pointerId);
  try{launch.setPointerCapture(e.pointerId)}catch{}
 };
 launch.oncontextmenu=e=>e.preventDefault();
 on(window,'pointerup',e=>release(e.pointerId));
 on(window,'pointercancel',e=>{if(pointer===e.pointerId&&!flight)resetLaunch()});
 launch.onlostpointercapture=e=>{if(pointer===e.pointerId&&!flight)resetLaunch()};
 launch.onkeydown=e=>{if(['Space','Enter'].includes(e.code)){e.preventDefault();if(!e.repeat)hold('key')}};
 launch.onkeyup=e=>{if(['Space','Enter'].includes(e.code)){e.preventDefault();release('key')}};
 launch.onblur=()=>{if(!flight&&pointer==='key')resetLaunch()};
 on(window,'blur',()=>{if(!flight)resetLaunch()});
 on(window,'pageshow',resetLaunch);on(document,'visibilitychange',()=>{if(document.hidden)resetLaunch()});
 extra=resetLaunch;


 }else if(i===4){
 scene.innerHTML='<div class="portrait"><div class="snap"><button class="nose" aria-label="摸摸云小吞"><img draggable="false" alt="云小吞"></button><span>Yuntun  /  01</span></div></div>';
 let face=scene.querySelector('img'),card=scene.querySelector('.snap'),nose=scene.querySelector('.nose'),num=0;
 const set=k=>face.src=asset('art/face'+k+'.jpg');set(0);
 function pet(){const heart=document.createElement('i');heart.textContent='♥';nose.append(heart);heart.onanimationend=()=>heart.remove();clearTimeout(timer);set(1);timer=setTimeout(()=>set(num%4),830)}
 drag(nose,(x,y,e,newDrag)=>{if(newDrag)clearTimeout(timer);nose.style.transform='translate('+clamp(x,-85,85)+'px,'+clamp(y,-60,60)+'px) rotate('+clamp(x/9,-13,13)+'deg)';if(Math.hypot(x,y)>12)set(x<0?2:3)},d=>{nose.style.transform='';if(d<7)pet();else set(num%4)});
 nose.onclick=e=>{if(!e.detail)pet()};
 on(end,'pointermove',ev=>{if(!nose.classList.contains('gripped'))face.style.translate=(ev.clientX/innerWidth-.5)*14+'px '+(ev.clientY/innerHeight-.5)*12+'px'});
 button('拍一张 ＋',()=>{clearTimeout(timer);num++;set(num%4);card.querySelector('span').textContent='Yuntun  /  '+two(num+1);if(!reduced.matches){card.animate([{transform:'translateY(-13%) rotate(-12deg)'},{transform:'rotate(5deg)'}],{duration:480});end.animate([{opacity:.3},{opacity:1}],{duration:240})}})
 }else{
 scene.innerHTML='<div class="fog"></div><canvas></canvas><button class="tower" aria-label="进入回声塔"><i></i><span>回声塔 ↗</span></button>';
 const fog=scene.firstChild,canvas=scene.querySelector('canvas'),ctx=canvas.getContext('2d'),tower=scene.lastChild;
 fog.style.backgroundImage='url("'+asset('reels/sky.webp')+'")';tower.onclick=()=>go.click();
 let audio,gain,filter,lastWave=-200,points=[],x=.68,y=.51;
 const audioBtn=button('开启环境声',async()=>{
 if(!audio){audio=new AudioContext();let buf=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate),samples=buf.getChannelData(0);for(let n=0;n<samples.length;n++)samples[n]=Math.random()*2-1;
 const wind=audio.createBufferSource();wind.buffer=buf;wind.loop=true;filter=audio.createBiquadFilter();filter.type='bandpass';filter.frequency.value=390;filter.Q.value=2;gain=audio.createGain();gain.gain.value=.09;wind.connect(filter).connect(gain).connect(audio.destination);wind.start();await audio.resume()}
 else if(audio.state==='running')await audio.suspend();else await audio.resume();audioBtn.textContent=audio.state==='running'?'静音':'开启环境声'
 });extra=()=>audio?.close();
 on(end,'pointermove',ev=>{[x,y]=xy(ev,end);if(filter){filter.frequency.setTargetAtTime(130+x*x*1250,audio.currentTime,.12);filter.Q.setTargetAtTime(1+7*y,audio.currentTime,.15)}});
 loop(t=>{
 if(canvas.width!==scene.clientWidth||canvas.height!==scene.clientHeight){canvas.width=scene.clientWidth;canvas.height=scene.clientHeight}
 let w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);
 fog.style.maskImage='radial-gradient(circle at '+x*100+'% '+y*100+'%,black,transparent 42%)';
 if(t-lastWave>420){points.push({x,y,t});lastWave=t}
 points=points.filter(a=>t-a.t<2200);
 for(let p of points){let q=(t-p.t)/2200;ctx.strokeStyle='rgba(181,229,255,'+.52*(1-q)+')';ctx.beginPath();ctx.arc(p.x*w,p.y*h,(reduced.matches?.24:q)*Math.min(w,h)*.54,0,Math.PI*2);ctx.stroke()}
 })
 }
 return ()=>{closing=true;cancelAnimationFrame(frame);clearTimeout(timer);ctrl.abort();extra?.()}
}


function setHash(id){try{history.replaceState(null,'',location.href.split('#')[0]+(id?'#'+id:''))}catch{}}
function deepLink(){const id=slugs.indexOf(location.hash.slice(1));if(id>=0)openProject(id);else if(location.hash==='#works')catalog();else if(location.hash==='#about')about();else if(dialog.open)closeViewer()}
window.addEventListener('hashchange',deepLink);
async function full(){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{message('可使用浏览器菜单进入全屏')}}
document.onfullscreenchange=()=>all('.full').forEach(b=>{b.querySelector('use').setAttribute('href',document.fullscreenElement?'#shrink':'#expand');b.querySelector('span').textContent=document.fullscreenElement?'退出全屏':'全屏演示'});
document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-go'))openProject(+b.dataset.go);else if(b.hasAttribute('data-replay')){closeViewer();replay()}else if(b.hasAttribute('data-home'))closeViewer();else if(b.hasAttribute('data-index')){if(dialog.open)catalog();else leaveStudio()}else if(b.hasAttribute('data-about'))about();else if(b.matches('.full'))full()});
window.addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey||e.target.matches('input,textarea'))return;
 if(['1','2','3','4','5'].includes(e.key))openProject(indexOrder[+e.key-1]);
 if(e.key.toLowerCase()==='f')full();if(e.key.toLowerCase()==='i')catalog();
 if(project<0||e.target.matches("video"))return;
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();openProject(next(e.key==='ArrowRight'?1:-1))}
 if(e.key==='Escape'&&$('.dissolve'))$('.dissolve').remove();if(e.code==='Space'&&!$('.done')&&$('video')&&!e.target.matches('button,video')){e.preventDefault();$('#toggle')?.click()}
});



const editBar=document.createElement('div');editBar.id='editBar';editBar.hidden=true;stage.after(editBar);
editBar.innerHTML='<button data-act="back">撤销</button><button data-act="less" aria-label="缩小">−</button><button data-act="more" aria-label="放大">＋</button><button data-act="turn" aria-label="旋转">↻</button><input id="ink" aria-label="字母颜色" type="color" value="#121212"><button data-act="export">PNG ↓</button><button data-act="restore">复原</button><button data-act="exit">保存</button>';
function savePose(){historyStack.push(letters.map(v=>({...v.pose})));if(historyStack.length>60)historyStack.shift()}
function selectLetter(i){
 selected=i;
 letters.forEach(v=>paint(v,v.pose||neutral(),v.i===i,'#ff3159'));
 const p=letters[i].pose;
 $('#ink').value='#'+[p.red,p.green,p.blue].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('')
}
function changeMode(open,commit=true){
 showTools(false);
 if(open===editing)return;
 if(open){
 wasPaused=paused;stopEdits();cancelManual();cursors.forEach(c=>{clearEditor(c);c.dragging=false});assembling=false;stage.classList.remove('assembling');clock=Math.max(clock,4000);held=false;paused=true;
 letters.forEach(v=>{v.el.style.opacity=1;paint(v,homePose(v))});historyStack=[];selectLetter(0)
 }else{
 manual=null;stage.classList.remove('letter-drag');
 if(commit){
  const next=snapshot();
  const custom=next.some(a=>a.x||a.y||a.s!==1||a.r||a.red!==18||a.green!==18||a.blue!==18);
  const durable=storeCover(custom?next:null);
  message(durable?(custom?'已保存当前排版':'已复原默认排版'):'浏览器无法保存，仅本页保留')
 }
 letters.forEach(v=>paint(v,homePose(v)));paused=wasPaused;last=0;nextEdit=clock+2400;
 }
 editing=open;editBar.hidden=!open;stage.classList.toggle('editingMode',open);guides.style.display='none'
}
function exportArt(){
 const c=document.createElement('canvas'),s=2400/(W+W*.08);c.width=2400;c.height=Math.round((H+W*.08)*s);
 const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.scale(s,s);ctx.translate(W*.04,W*.04);
 for(const v of letters){let p=v.pose;ctx.save();ctx.translate(v.fx+p.dx+v.w/2,v.fy+p.dy+v.h/2);ctx.rotate(p.r*Math.PI/180);ctx.scale(p.sx,p.sy);ctx.translate(-v.w/2,-v.h/2);ctx.scale(v.w/(v.ch==='I'?30:100),v.h/170);ctx.fillStyle=v.shape.style.fill;ctx.fill(new Path2D(paths[v.ch]),'evenodd');ctx.restore()}
 const a=document.createElement('a');a.download='Yunxiang-Edition.png';a.href=c.toDataURL();a.click()
}
function adjust(action){
 if(action==='exit')return changeMode(false);
 if(action==='restore')return originalCover();
 if(action==='export')return exportArt();
 if(action==='back'){let prior=historyStack.pop();if(prior){letters.forEach((v,j)=>paint(v,prior[j]));selectLetter(selected)}return}
 savePose();const v=letters[selected],p={...v.pose};if(action==='turn')p.r=(p.r+15)%360;else p.sx=p.sy=clamp(p.sx+(action==='more'?.1:-.1),.35,1.8);
 paint(v,p,true,'#ff3159')
}
editBar.onclick=e=>{if(e.target.dataset.act)adjust(e.target.dataset.act)};
$('#ink').oninput=e=>{const v=letters[selected],p={...v.pose};if(!e.target.dataset.busy){savePose();e.target.dataset.busy=1}
 ;[p.red,p.green,p.blue]=[1,3,5].map(k=>parseInt(e.target.value.slice(k,k+2),16));paint(v,p,true,'#ff3159')};
$('#ink').onchange=e=>delete e.target.dataset.busy;
$('#edit').onclick=()=>changeMode(true);
document.addEventListener('keydown',e=>{if(editing&&!dialog.open){
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();adjust('back')}
 if(e.key==='Escape')changeMode(false,false)
}});
toolsButton.addEventListener('click',()=>{
 if(editing){changeMode(false);return}
 let t=performance.now();tapTimes=tapTimes.filter(a=>t-a<2600);tapTimes.push(t);
 if(tapTimes.length<5||$('.dogEgg'))return;
 showTools(false);tapTimes=[];const dog=document.createElement('img');dog.alt='云小吞';dog.src=asset('art/face0.jpg');dog.className='dogEgg';stage.append(dog);
 let g=letters[11],animation;
 if(!reduced.matches){const x=g.fx+g.w/2,y=g.fy+g.h/2;dog.style.left=x+'px';dog.style.top=y+'px';
 const frames=[{translate:'0 0'},{offset:.24,translate:'0 0'},{offset:.5,translate:W*.28+'px -16px'},{translate:'0 0'}];
 animation=g.el.animate(frames,{duration:2200});dog.animate(frames,{duration:2200})}
 setTimeout(()=>dog.remove(),2300)
});


deepLink();
