import * as T from './vendor/three.module.min.js'
import {lighting} from './light.js'
import {Works,plantMaterial,stuff,surfaces} from './plant.js'
import {bottom,hall,indoorLight,indoors,lamps,rackFragment,rackVertex,screenFragment,tagSheet} from './racks.js'
import {cabin,cage,hallHigh,wicket} from './lift.js'
import {remains,tankLight} from './remains.js'
import {mobile} from './mobile.js'

// The hall forty-six metres under the forest. It has a scene of its own with
// the same measures as the building above: u along the wall, y up from the
// threshold, v out of the door. Everybody goes in against v.
const {PI,sin,cos,min,max,abs,hypot,random,floor,exp,round,sign}=Math
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),R=V(1,0,0),U=V(0,1,0)
const clamp=(v,l,h)=>max(l,min(h,v))
const concrete=[.30,.305,.31],steel=[.20,.21,.22],dark=[.09,.095,.10],yellow=[.80,.60,.07],blue=[.13,.27,.40],zinc=[.62,.63,.645],black=[.03,.031,.034],orange=[.60,.21,.04]
const names=['VODA','PROUD','PAMĚŤ','VAŠE ÚČTY','TAJNÉ','ONO']
const sheet={}
names.forEach((_,i)=>{sheet['n'+i]=[i*240,0,240,300];sheet['t'+i]=[(i%2)*690,310+floor(i/2)*120,680,110]})
for(let i=0;i<14;i++)sheet['r'+i]=[i*128,670,128,128]
Object.assign(sheet,{sector0:[0,810,1000,100],sector1:[1010,810,1000,100],think:[0,920,700,100],days:[710,920,700,100],coffee:[1440,0,420,200],tag:[1440,210,420,100],alone:[1440,320,590,100],crt:[1440,430,560,230],feed:[1420,920,600,100]})
let papers
function hallSheet(){
  if(papers)return papers
  const c=document.createElement('canvas');c.width=2048;c.height=1024
  const p=c.getContext('2d'),face='"DIN Condensed","Arial Narrow","Roboto Condensed",Arial,sans-serif'
  const box=(name,draw)=>{const [x,y,w,h]=sheet[name];p.save();p.beginPath();p.rect(x,y,w,h);p.clip();p.translate(x,y);draw(w,h);p.restore()}
  const text=(t,x,y,size,color,wide,align='center')=>{
    p.font=`700 ${size}px ${face}`;p.fillStyle=color;p.textAlign=align;p.textBaseline='middle'
    const w=p.measureText(t).width;p.save();p.translate(x,y);if(wide&&w>wide)p.scale(wide/w,1);p.fillText(t,0,0);p.restore()
  }
  const board=(w,h,bg,rim)=>{p.fillStyle=bg;p.beginPath();p.roundRect(3,3,w-6,h-6,12);p.fill();if(rim){p.strokeStyle=rim;p.lineWidth=5;p.beginPath();p.roundRect(11,11,w-22,h-22,8);p.stroke()}}
  names.forEach((t,i)=>{
    const tone=i===5?'#c0271d':'#d8d5ca'
    box('n'+i,(w,h)=>text('−'+(i+1),w/2,h/2+14,300,tone,w*.92))
    box('t'+i,(w,h)=>text(t,8,h/2+14,92,tone,w*.96,'left'))
  })
  for(let i=0;i<14;i++)box('r'+i,(w,h)=>{board(w,h,'#d8d5ca','#16171a');text(String(i+1).padStart(2,'0'),w/2,h/2+5,92,'#16171a',w*.7)})
  box('sector0',(w,h)=>{board(w,h,'#12161a','#8fd8ee');text('SEKTOR 1 · CO JSTE KDY ŘEKLI',w/2,h/2+3,58,'#c9eef8',w*.9)})
  box('sector1',(w,h)=>{board(w,h,'#12161a','#8fd8ee');text('SEKTOR 2 · CO JSTE SI JEN MYSLELI',w/2,h/2+3,58,'#c9eef8',w*.9)})
  box('think',(w,h)=>{board(w,h,'#e0b013','#16171a');text('NERUŠIT. PŘEMÝŠLÍ.',w/2,h/2+3,62,'#16171a',w*.9)})
  box('days',(w,h)=>{board(w,h,'#1c6b3c','#eef1f2');text('DNÍ BEZ HLUKU: 67',w/2,h/2+3,62,'#eef1f2',w*.9)})
  box('feed',(w,h)=>{board(w,h,'#c0271d','#f1eee6');text('KRMENÍ ZAKÁZÁNO',w/2,h/2+3,60,'#f1eee6',w*.9)})
  box('coffee',(w,h)=>{board(w,h,'#f4f1e8');text('Kávovar',w/2,h*.34,78,'#20304a');text('NEVYTAHOVAT!!!',w/2,h*.72,56,'#c0271d',w*.9)})
  box('tag',(w,h)=>{board(w,h,'#e9e6dc','#16171a');text('NEODPOJOVAT',w/2,h/2+3,56,'#c0271d',w*.86)})
  box('alone',(w,h)=>{board(w,h,'#e9e6dc','#16171a');text('ÚKLID SI DĚLÁ SAMA',w/2,h/2+3,52,'#16171a',w*.88)})
  box('crt',(w,h)=>{
    p.fillStyle='#021006';p.fillRect(0,0,w,h)
    ;['K.L.I.D. 6.0','CO SI PŘEJETE K VÁNOCŮM?','> _'].forEach((t,i)=>{p.font='700 40px Menlo,Consolas,monospace';p.fillStyle='#4dff7c';p.textAlign='left';p.textBaseline='middle';const m=p.measureText(t).width;p.save();p.translate(26,46+i*62);if(m>w-52)p.scale((w-52)/m,1);p.fillText(t,0,0);p.restore()})
  })
  papers=new T.CanvasTexture(c);papers.anisotropy=8;papers.colorSpace=T.NoColorSpace
  return papers
}

export function underworld(uniforms){
  let tags
  const scene=new T.Scene(),{first,deep,pitch,rows,blocks,half,back,front,high,level,core,strip}=hall,B=bottom
  const spread=()=>new T.Vector4(0,0,0,0)
  const own={
    lamp:{value:new T.Vector4(0,0,-1,0)},strips:{value:new Array(17).fill(0)},texel:{value:.0017},
    bulb:{value:Array.from({length:lamps},spread)},bulbTone:{value:Array.from({length:lamps},()=>V(1,1,1))},
    ripple:{value:Array.from({length:3},spread)},palm:{value:spread()},reign:{value:new T.Vector4(99,-8,0,1)},stage:{value:V()},alarm:{value:0},
    surge:{value:spread()},shiver:{value:1},lampPower:{value:1}
  }
  const shared={...uniforms,...own},light={head:indoors,body:indoorLight},inside={light,defines:{INDOORS:1}}
  const walls=plantMaterial(shared,{prints:{value:hallSheet()},...own},{light:{head:indoors,body:indoorLight+tankLight},defines:{INDOORS:1,TANKS:1}}),lift=plantMaterial(shared,own,inside)
  const add=(w,m,parent=scene)=>{const mesh=new T.Mesh(w.geometry?.()||w,m);mesh.raycast=()=>{};mesh.frustumCulled=false;parent.add(mesh);return mesh}

  // --- Rows of racks ------------------------------------------------------------
  {
    const pos=[],nor=[],uv=[],row=[],index=[]
    const quad=(a,b,c,d,n,id)=>{const i=pos.length/3;for(const [p,t] of [[a,0],[b,1],[c,1],[d,0]]){pos.push(...p);nor.push(...n);uv.push(t,0);row.push(id)}index.push(i,i+1,i+2,i,i+2,i+3)}
    for(const [v0,v1] of blocks)for(let k=0;k<rows;k++)for(const s of [-1,1]){
      const a=s*(first+pitch*k),b=s*(first+deep+pitch*k),lo=min(a,b),hi=max(a,b),id=u=>floor(u+100+1e-4)
      quad([lo,B,v1],[lo,B,v0],[lo,B+high,v0],[lo,B+high,v1],[-1,0,0],id(lo))
      quad([hi,B,v0],[hi,B,v1],[hi,B+high,v1],[hi,B+high,v0],[1,0,0],id(hi))
      quad([lo,B,v0],[hi,B,v0],[hi,B+high,v0],[lo,B+high,v0],[0,0,1],id(lo))
      quad([hi,B,v1],[lo,B,v1],[lo,B+high,v1],[hi,B+high,v1],[0,0,-1],id(lo))
      quad([lo,B+high,v0],[hi,B+high,v0],[hi,B+high,v1],[lo,B+high,v1],[0,1,0],id(lo))
    }
    const g=new T.BufferGeometry()
    for(const [name,data,n] of [['position',pos,3],['normal',nor,3],['uv',uv,2],['row',row,1]])g.setAttribute(name,new T.Float32BufferAttribute(data,n))
    g.setIndex(index)
    add({geometry:()=>g},new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...shared,tags:{value:tags=tagSheet(T)}},vertexShader:rackVertex,fragmentShader:lighting+indoors+surfaces+indoorLight+rackFragment,defines:{INDOORS:1}}))
  }

  // --- The building ----------------------------------------------------------------
  const g=new Works();g.prints=sheet;g.sheetSize=[2048,1024]
  const top=B+hallHigh,shaft={u:2.86,near:-.92,far:-7.05}
  const flat=(u0,u1,v0,v1,y,tint,kind,down)=>down?g.face(V(u0,y,v1),V(u1,y,v1),V(u1,y,v0),V(u0,y,v0),tint,kind):g.face(V(u0,y,v0),V(u1,y,v0),V(u1,y,v1),V(u0,y,v1),tint,kind)
  // Floor and ceiling leave an opening for the lift.
  for(const [y,tint,kind,down,far] of [[B,concrete,stuff.floor,0,-6.52],[top,[.10,.105,.11],stuff.concrete,1,shaft.far]]){
    const e=down?shaft.u:2.74
    flat(-half,-e,front,far,y,tint,kind,down);flat(e,half,front,far,y,tint,kind,down);flat(-half,half,far,back,y,tint,kind,down)
  }
  flat(-2.8,2.8,front,-6.6,B-.5,black,stuff.concrete)
  const upright=(a,b,y0,y1,tint=concrete)=>g.face(V(a[0],y0,a[1]),V(b[0],y0,b[1]),V(b[0],y1,b[1]),V(a[0],y1,a[1]),tint,stuff.concrete)
  upright([-half,front],[half,front],B,top);upright([-half,back],[half,back],B,top);upright([-half,front],[-half,back],B,top);upright([half,front],[half,back],B,top)
  // The shaft.
  upright([-shaft.u,shaft.near],[shaft.u,shaft.near],top,5,[.24,.245,.25]);upright([-shaft.u,shaft.far],[shaft.u,shaft.far],top,5,[.27,.275,.28])
  for(const k of [-1,1])upright([k*shaft.u,shaft.near],[k*shaft.u,shaft.far],top,5,[.24,.245,.25])
  flat(-shaft.u,shaft.u,shaft.near,shaft.far,5,black,stuff.concrete,1)
  for(let y=top;y<3;y+=2.5){
    g.box(V(0,y,shaft.far+.09),[shaft.u*2,.20,.18],steel,stuff.paint,.01)
    for(const k of [-1,1])g.box(V(k*(shaft.u-.05),y,(shaft.near+shaft.far)/2),[.08,.20,6.1],steel,stuff.paint,.01)
  }
  // Guides run all the way down.
  for(const k of [-1,1])for(const v of [shaft.near-.06,shaft.far+.42])g.box(V(k*2.80,(B+5)/2,v),[.09,5-B,.12],[.33,.34,.35],stuff.steel,.01)
  const wallLamps=[]
  names.forEach((_,i)=>{
    const y=-4.2-i*5.15,z=shaft.far+.012
    g.sign('n'+i,V(-1.62,y,z),R,U,1.35,1.69,[.27,.275,.28]);g.sign('t'+i,V(.92,y-.30,z),R,U,3.1,.5,[.27,.275,.28])
    for(const k of [-1,1]){
      g.box(V(k*2.30,y+1.35,shaft.far+.10),[.52,.16,.16],dark,stuff.paint,.02);g.box(V(k*2.30,y+1.35,shaft.far+.19),[.44,.09,.03],[1.7,1.55,1.25],stuff.lamp,.01)
    }
    wallLamps.push(y+1.35)
  })
  // What feeds it runs along with the lift.
  for(const [u,r,tint,kind] of [[-2.45,.17,blue,stuff.paint],[-2.05,.11,[.62,.10,.06],stuff.paint],[2.50,.17,zinc,stuff.clad]])g.line([V(u,4.8,shaft.far+.28),V(u,top-.2,shaft.far+.28)],r,tint,kind,{sides:12,step:2.4})
  for(let i=0;i<7;i++)g.tube([V(1.75+i*.055,4.8,shaft.far+.05),V(1.75+i*.055,top,shaft.far+.05)],.02,5,i%3?black:orange,stuff.rubber)

  // --- Under the ceiling ----------------------------------------------------------------
  for(let v=-9.5;v>back;v-=8.4)g.box(V(0,top-.38,v),[half*2,.76,.42],[.13,.135,.14],stuff.concrete,.02)
  for(const u of [-1.3,1.3])for(let i=0;i<strip.count;i++){
    const v=strip.from-strip.pitch*(i+.5)
    g.box(V(u,B+strip.at+.07,v),[.20,.10,2.75],dark,stuff.paint,.01);g.box(V(u,B+strip.at,v),[.13,.05,2.6],[1,1.08,1.18],stuff.strip,.01)
    for(const d of [-1.1,1.1])g.tube([V(u,B+strip.at+.1,v+d),V(u,top,v+d)],.006,4,black,stuff.steel)
  }
  // The pipes from the forest end in the core.
  const feed=[]
  for(const [u,r,tint,kind,group] of [[-4.4,.62,blue,stuff.paint,0],[-6.2,.62,blue,stuff.paint,0],[4.4,.52,zinc,stuff.clad,1],[5.9,.52,zinc,stuff.clad,1]]){
    const end=sign(u)*(core.u+(abs(u)<5?-1.05:1.05)),line=g.line([V(u,top-1.55,front),V(u,top-1.55,core.v+5.6),V(end,top-1.55,core.v+1.2),V(end,top-1.55,core.v),V(end,B+7.4,core.v)],r,tint,kind,{group,sides:mobile?14:22,step:.42})
    for(let s=3;s<line.length-9;s+=5.6)g.collar(line.at(s),r+.11,.13,steel,stuff.steel,{group,inner:r-.02,sides:22,bolts:mobile?0:10})
    feed.push(line)
  }
  // Trays full of cables cross above the rows.
  for(const v of [-10,-34.6,-59.4])for(let i=0;i<(mobile?7:15);i++){
    const y=B+high+.5+.05*(i%4),z=v+(i-7)*.10,sag=.25+.5*random()
    g.tube([V(-half+.5,y,z),V(-14,y-sag*.4,z),V(-7,y,z),V(0,y-sag,z),V(7,y,z),V(14,y-sag*.4,z),V(half-.5,y,z)],.022+.02*random(),5,i%5?black:i%2?orange:blue,stuff.rubber,[1,1],false)
  }

  // --- Galleries ---------------------------------------------------------------------------
  for(const [v0,v1] of blocks){
    const mid=(v0+v1)/2,long=v0-v1
    for(let n=1;n<4;n++){
      const y=B+n*level
      for(const s of [-1,1]){
        g.box(V(s*(first-.24),y,mid),[.48,.05,long],steel,stuff.grate,.005);g.box(V(s*(first-.49),y,mid),[.03,.13,long],[.30,.31,.32],stuff.steel,.005)
        for(const h of [.52,1.02])g.tube([V(s*(first-.48),y+h,v0),V(s*(first-.48),y+h,v1)],.017,6,yellow,stuff.paint)
        for(let v=v0;v>=v1-.01;v-=long/10)g.box(V(s*(first-.48),y+.51,v),[.03,1.02,.03],yellow,stuff.paint,.004)
        for(let k=0;k<rows-1;k++){const a=s*(first+deep+pitch*k),b=s*(first+pitch*(k+1));flat(min(a,b),max(a,b),v0,v1,y,steel,stuff.grate)}
      }
    }
    // Uprights in front of the middle aisle give the wall its depth.
    for(let v=v0-.6*2;v>v1;v-=.6*2)for(const s of [-1,1])g.box(V(s*(first-.02),B+high/2,v),[.05,high,.045],[.17,.175,.18],stuff.steel,.008)
    for(let k=0;k<rows;k++)for(const s of [-1,1]){
      const u=s*(first+deep/2+pitch*k),n=s<0?rows-1-k:rows+k
      g.sign('r'+n,V(u-.62,B+(k>1?2.0:3.55),v0+.012),R,U,.42,.42,steel);g.sign('r'+n,V(u+.62,B+2.0,v1-.012),V(-1,0,0),U,.42,.42,steel)
    }
  }
  // Two bridges over the aisle.
  for(const [i,v] of [-21.6,-47.6].entries()){
    const y=B+level*2
    g.box(V(0,y,v),[first*2,.07,1.5],steel,stuff.grate,.005)
    for(const d of [-.76,.76]){
      g.box(V(0,y-.06,v+d),[first*2,.22,.06],[.30,.31,.32],stuff.paint,.008)
      for(const h of [.52,1.02])g.tube([V(-first,y+h,v+d),V(first,y+h,v+d)],.02,7,yellow,stuff.paint)
      for(let u=-first+.4;u<first;u+=.85)g.tube([V(u,y,v+d),V(u,y+1.02,v+d)],.018,6,yellow,stuff.paint)
    }
    g.sign('sector'+i,V(0,y-.50,v+.80),R,U,4.4,.44,dark);for(const u of [-1.9,1.9])g.tube([V(u,y-.28,v+.79),V(u,y-.1,v+.76)],.01,5,black,stuff.steel)
  }
  // Notices for people who never came.
  g.sign('days',V(-8.4,B+2.6,front-.012),V(-1,0,0),U,3.6,.52,concrete);g.sign('feed',V(8.4,B+2.6,front-.012),V(-1,0,0),U,3.0,.5,concrete)

  // --- The core ---------------------------------------------------------------------------------
  // Two altars of boiling tanks, the screen between them.
  const {v:cv,r:cr}=core,tanks=[[0,0,1.02,7.0],...Array.from({length:6},(_,i)=>{const a=(i+.5)/6*2*PI;return [2.35*cos(a),2.35*sin(a),.50,4.4+.5*(i%2)]})]
  // Four of them are taken, one is waiting.
  const guests=[]
  for(const side of [-1,1])altar(side*core.u)
  function altar(cu){
  g.tube([V(cu,B-.02,cv),V(cu,B+.34,cv)],cr,mobile?36:60,[.16,.165,.17],stuff.paint,[1,1]);g.collar({p:V(cu,B+.30,cv),t:U},cr+.03,.10,yellow,stuff.hazard,{inner:cr-.05,sides:60})
  for(const [i,[x,z,r,h]] of tanks.entries()){
    const u=cu+x,v=cv+z,who=!i?1:cu<0?i===1?2:0:i===2?2:0,vacant=cu>0&&i===3
    if(who)guests.push({u,v,r})
    g.tube([V(u,B+.34,v),V(u,B+.80,v)],r+.14,26,[.15,.155,.16],stuff.paint);if(!vacant)g.tube([V(u,B+.80,v),V(u,B+.34+h,v)],r,mobile?20:34,[who,((guests.length*.37)%1),r],stuff.tank,[1,h],false)
    g.tube([V(u,B+.34+h,v),V(u,B+.75+h,v)],r+.12,26,[.15,.155,.16],stuff.paint)
    for(const y of vacant?[.28+h]:[.86,.34+h/2,.28+h])g.collar({p:V(u,B+y,v),t:U},r+.07,.10,[.34,.35,.36],stuff.steel,{inner:r-.01,sides:30,bolts:8})
    // Hoses.
    if(x||z)for(let j=0;j<3;j++){const a=Math.atan2(z,x)+(j-1)*.5,out=cr-.35;g.tube([V(u,B+.7+h,v),V(cu+x*.8,B+1.6+h,cv+z*.8),V(cu+x*.45,B+7.4,cv+z*.45),V(cu+cos(a)*.9,B+7.6,cv+sin(a)*.9)],.05,7,black,stuff.rubber,[1,1],false);if(!j)g.tube([V(u+cos(a)*r,B+.6,v+sin(a)*r),V(cu+cos(a)*out,B+.5,cv+sin(a)*out),V(cu+cos(a)*(out+.2),B+.05,cv+sin(a)*(out+.2))],.06,7,black,stuff.rubber,[1,1],false)}
  }
  for(let i=0;i<18;i++){
    const a=i/18*2*PI,p=V(cu+sin(a)*(cr+.42),0,cv+cos(a)*(cr+.42))
    g.tube([V(p.x,B,p.z),V(p.x,B+1.02,p.z)],.022,6,yellow,stuff.paint)
  }
  for(const y of [.52,1.02])g.tube(Array.from({length:49},(_,i)=>{const a=i/48*2*PI;return V(cu+sin(a)*(cr+.42),B+y,cv+cos(a)*(cr+.42))}),.02,7,yellow,stuff.paint,[1,1],false)
  }
  // Frame of the great screen.
  const scr=hall.screen,mid=B+(scr.low+scr.high)/2+.0
  for(const k of [-1,1])g.box(V(k*(scr.half+.2),mid,scr.v+.1),[.4,scr.high-scr.low+.8,.5],dark,stuff.paint,.03)
  for(const y of [scr.low-.2,scr.high+.2])g.box(V(0,B+y,scr.v+.1),[scr.half*2+.8,.4,.5],dark,stuff.paint,.03)

  // --- A school desk with an old terminal ----------------------------------------------------------
  const desk={u:0,v:hall.desk}
  {
    const {u,v}=desk,wood=[.46,.30,.15]
    g.box(V(u,B+.755,v),[1.25,.035,.62],wood,stuff.paint,.008)
    for(const a of [-.56,.56])for(const b of [-.25,.25])g.tube([V(u+a,B,v+b),V(u+a,B+.74,v+b)],.017,8,[.35,.42,.36],stuff.paint)
    g.box(V(u,B+.55,v-.28),[1.12,.32,.015],wood,stuff.paint,.004)
    // The terminal looks at whoever comes down the aisle.
    g.box(V(u-.22,B+1.00,v-.06),[.46,.40,.36],[.60,.57,.47],stuff.paint,.03);g.box(V(u-.22,B+.99,v-.27),[.34,.28,.12],[.56,.53,.44],stuff.paint,.03)
    g.box(V(u-.22,B+1.01,v+.124),[.385,.30,.012],black,stuff.rubber,.01);g.sign('crt',V(u-.22,B+1.01,v+.133),R,U,.345,.255,black,stuff.display)
    g.box(V(u-.22,B+.787,v+.215),[.44,.028,.15],[.60,.57,.47],stuff.paint,.006)
    for(let i=0;i<13;i++)for(let j=0;j<4;j++)g.box(V(u-.22+(i-6)*.030,B+.806,v+.165+j*.032),[.024,.014,.025],[.42,.40,.34],stuff.paint,.003)
    g.box(V(u+.36,B+.80,v+.10),[.24,.065,.24],yellow,stuff.hazard,.01);g.sign('tag',V(u+.36,B+.80,v+.222),R,U,.21,.05,yellow)
  }
  const knob=new Works();knob.tube([V(0,0,0),V(0,.05,0),V(0,.075,0)],s=>.075*(s>.8?.72:1),22,[.80,.05,.03],stuff.paint)

  // The coffee machine, the only thing here that people really needed.
  const plug={u:3.7,v:-10.985}
  {
    const {u,v}=plug
    g.box(V(u,B+.42,v+.03),[.16,.16,.05],[.85,.84,.80],stuff.paint,.012);g.sign('coffee',V(u,B+.68,v+.012),R,U,.46,.22,steel)
  }
  const cord=new Works();cord.box(V(0,0,.045),[.075,.075,.06],orange,stuff.rubber,.012).tube([V(0,-.01,.07),V(.10,-.12,.20),V(.28,-.40,.26),V(.52,-.40,.24),V(.62,-.30,.18)],.013,7,orange,stuff.rubber,[1,1],false)

  add(g,walls);const button=add(knob,walls),wire=add(cord,walls)
  button.position.set(desk.u+.36,B+.832,desk.v+.10);wire.position.set(plug.u,B+.42,plug.v+.03)
  const cart=new T.Group();scene.add(cart);add(cabin(new Works()),lift,cart)
  const barrier=add(wicket(new Works()),lift,cart);barrier.position.z=cage.back+.02

  // --- The screen --------------------------------------------------------------------------------------
  const paper=document.createElement('canvas');paper.width=1024;paper.height=512
  const ink=paper.getContext('2d'),words=new T.CanvasTexture(paper);words.colorSpace=T.NoColorSpace;words.generateMipmaps=false;words.minFilter=T.LinearFilter
  const screen={gaze:{value:new T.Vector4(0,0,0,.4)},show:{value:new T.Vector4(0,0,0,0)},voice:{value:0},words:{value:words}}
  add(new T.PlaneGeometry(scr.half*2,scr.high-scr.low).translate(0,mid,scr.v),new T.ShaderMaterial({uniforms:{...shared,...screen},vertexShader:'varying vec3 wp;void main(){wp=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',fragmentShader:lighting+indoors+screenFragment}))
  // The tanks hide the sides of the screen from whoever stands at the desk.
  function write(lines=[],{size=92,y=.5}={}){
    ink.fillStyle='#000';ink.fillRect(0,0,1024,512);ink.fillStyle='#fff';ink.textAlign='center';ink.textBaseline='middle'
    const sizes=lines.map((_,i)=>Array.isArray(size)?size[i]:size);let at=512*y-sizes.reduce((a,b)=>a+b,0)*.54
    lines.forEach((t,i)=>{
      const s=sizes[i];ink.font=`800 ${s}px "Arial Narrow",Arial,sans-serif`;const w=ink.measureText(t).width
      ink.save();ink.translate(512,at+s*.58);if(w>660)ink.scale(660/w,1);ink.fillText(t,0,0);ink.restore();at+=s*1.08
    })
    words.needsUpdate=true
  }
  write()

  // --- What moves -----------------------------------------------------------------------------------------
  const state={lift:0,gate:0,tubes:new Array(17).fill(0),wake:-8,gone:99,wrath:0,power:1,lid:0,eye:0,text:0,glitch:0,mood:0,pupil:.4,alarm:0,voice:0,slime:.3,cabin:1,plug:0,press:0,look:{u:0,y:0,v:-10},follow:true}
  const flick=new Array(17).fill(0),waves=[{at:-9,k:0,left:2},{at:-9,k:0,left:5}]
  let time=0,blink=3,shut=0,turn=0,rest=null
  function ripple(u,v,k=1){const r=own.ripple.value[turn=(turn+1)%3];r.set(u,v,.2,k)}
  const seen={x:0,y:0}
  function update(dt){
    time+=dt
    cart.position.y=state.lift;barrier.position.y=-state.gate*1.22
    button.position.y=B+.832-.022*state.press;wire.position.z=plug.v+.03+state.plug*.14;wire.position.y=B+.42-state.plug*.22;wire.rotation.x=state.plug*.7
    own.reign.value.set(state.gone,state.wake,state.wrath,state.power)
    own.alarm.value=state.alarm*(.35+.65*max(0,sin(time*3.4)))
    state.tubes.forEach((goal,i)=>{
      // Old tubes blink before they give light. Some never quite manage.
      const bad=i===5||i===11?(sin(time*23+i)*sin(time*3.1+i*2)>.55?.25:1):1
      flick[i]+=(goal*bad*(goal&&flick[i]<.8&&random()<.4?.2:1)-flick[i])*min(1,dt*16);own.strips.value[i]=flick[i]*(.93+.07*sin(time*100+i))
    })
    for(const r of own.ripple.value)if(r.w>0){r.z+=dt*17;r.w=r.z>95?0:r.w*exp(-dt*.22)}
    // Lamps of the lift, two on the wall of the shaft, one red.
    const b=own.bulb.value,tone=own.bulbTone.value,shaky=state.cabin*(sin(time*37)*sin(time*2.9)>.9?.3:1)
    b[0].set(0,state.lift+3.6,-1.75,(state.lift>top-4?2.6:1.15)*shaky);b[1].set(0,state.lift+3.8,-5.05,1.15*shaky);tone[0].set(1,1.02,1.04);tone[1].set(1,1.02,1.04)
    const near=wallLamps.map(y=>[abs(y-state.lift-1.6),y]).sort((p,q)=>p[0]-q[0])
    for(const i of [0,1]){b[2+i].set(0,near[i][1],shaft.far+.5,state.lift>top-4?1.3*state.power:0);tone[2+i].set(1.15,1.0,.78)}
    // The tanks light their surroundings, the nearer altar more.
    const near_=state.look.u<0?-1:1
    b[4].set(near_*core.u,B+4.0,cv+1.6,(.85+.2*sin(time*1.7))*state.power*2.6);if(state.mood>.5)tone[4].set(1.5,.10,.04);else tone[4].set(.16,.92,1.25)
    b[5].set(desk.u-.2,B+1.1,desk.v+.55,.22*state.power);tone[5].set(.35,1.1,.5)
    own.lampPower.value=max(.12,state.power)
    // The eye blinks like somebody who has learnt it from a book.
    if((blink-=dt)<0){blink=2.6+5*random();shut=.22}
    shut=max(0,shut-dt)
    const g=screen.gaze.value,ex=clamp((state.look.u)/14,-1,1),ey=clamp((state.look.y-B-6)/10,-1,1)
    if(state.follow){seen.x+=(ex-seen.x)*min(1,dt*2.4);seen.y+=(ey-seen.y)*min(1,dt*2.4)}
    const lid=state.lid*(shut>0?abs(shut/.11-1):1)
    g.set(seen.x+.02*sin(time*1.1),seen.y+.02*sin(time*.83),g.z+(lid-g.z)*min(1,dt*(shut>0?30:2.6)),g.w+(state.pupil-g.w)*min(1,dt*2))
    screen.show.value.set(state.eye,state.text,state.glitch,state.mood);screen.voice.value=state.voice
    const shine=(state.eye*(.10+.42*g.z)+.35*state.text+.1*state.voice)*state.power,m=state.mood
    own.stage.value.set((.32+(1.05-.32)*m)*shine,(.70+(.05-.70)*m)*shine,(.86+(.025-.86)*m)*shine)
    waves.forEach((q,i)=>{const long=74;if(q.k>0){q.at+=dt*(13+3*i);if(q.at>long)q.k=0}else if((q.left-=dt)<0){q.left=2.5+4*random();q.at=0;q.k=.8+.5*random()}})
    own.surge.value.set(waves[0].at,waves[0].k*state.power,waves[1].at,waves[1].k*state.power)
    rest.update(dt,state.look)
  }
  // --- Where one can stand ------------------------------------------------------------------------------------
  const inCage=(u,v)=>abs(u)<2.74&&v>-6.5
  const m=.30
  function confine(u,v){
    const riding=state.gate<.8
    if(inCage(u,v)&&riding)return [clamp(u,-cage.half+m,cage.half-m),clamp(v,cage.back+.05+m,cage.front-m)]
    u=clamp(u,-half+m,half-m);v=clamp(v,back+3.4,front-m)
    // The cage has walls on both sides.
    if(v>-6.5-m&&v<front)for(const k of [-1,1]){const d=u-k*2.68;if(abs(d)<m+.06)u=k*2.68+(d<0?-1:1)*(m+.06)}
    const box=(u0,u1,v0,v1)=>{
      const a=u-(u0-m),b=u1+m-u,c=v-(v0-m),d=v1+m-v
      if(a<=0||b<=0||c<=0||d<=0)return
      const e=min(a,b,c,d);if(e===a)u=u0-m;else if(e===b)u=u1+m;else if(e===c)v=v0-m;else v=v1+m
    }
    const s=sign(u)||1,k=floor((abs(u)-first+m)/pitch)
    for(const n of [k-1,k,k+1])if(n>=0&&n<rows)for(const [v0,v1] of blocks){const a=s*(first+pitch*n),b=s*(first+deep+pitch*n);box(min(a,b),max(a,b),v1,v0)}
    box(desk.u-.62,desk.u+.62,desk.v-.31,desk.v+.31)
    for(const b of rest.boxes)box(...b)
    for(const [cu,cv,cr] of rest.discs){const du=u-cu,dv=v-cv,d=hypot(du,dv),r=cr+m;if(d<r&&d>0){u=cu+du*r/d;v=cv+dv*r/d}}
    return [u,v]
  }
  const below={
    scene,own,state,screen,confine,update,write,ripple,desk,plug,tanks,guests,feed,waves,cart,inCage,
    // Once while the loading screen is up: everything is built, compiled and
    // on the graphics card before anybody opens the door.
    async warm(renderer,camera){
      await Promise.race([rest.ready,new Promise(r=>setTimeout(r,12000))])
      const hidden=[],culled=[]
      scene.traverse(o=>{if(!o.visible){hidden.push(o);o.visible=true}if(o.isMesh&&o.frustumCulled){culled.push(o);o.frustumCulled=false}})
      try{await renderer.compileAsync(scene,camera);renderer.render(scene,camera)}
      finally{for(const o of hidden)o.visible=false;for(const o of culled)o.frustumCulled=true}
    },
    ground:(u,v)=>inCage(u,v)?state.lift:B,
    top,bottom:B,
    dispose(){rest.dispose();tags.dispose();scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});words.dispose()}
  }
  below.remains=rest=remains(below,uniforms)
  return below
}
