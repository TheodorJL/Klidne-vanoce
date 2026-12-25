import * as T from './vendor/three.module.min.js'
import {lighting} from './light.js'
import {Works} from './plant.js'
import {chassis} from './patrolway.js'
import {mobile} from './mobile.js'

const {sin,cos,PI,max,min,abs,hypot,floor,round,sqrt,exp,atan2}=Math
const TAU=2*PI,clamp=(v,l,h)=>max(l,min(h,v)),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const wave=(x,z)=>.5*sin(x*7.1+z*3.3+1)+.3*sin(x*13.7-z*9.1)+.2*sin(z*23+x*17+2)

// The car looks along +z, its left side is +x. The origin lies on the ground
// in the middle between the axles.
export const axle=chassis.base/2
const front=axle+chassis.nose,back=-axle-chassis.tail,archR=.372,archY=.335
export const skin={paint:0,plastic:1,rubber:2,alloy:3,lamp:4,cloth:5,snow:6,print:7,chrome:8,mesh:9,bonnet:10,house:11,gloss:12,tail:13,bar:14,screen:15}
export const joint={body:0,left:1,right:2,wheels:3,steering:7,wipers:8}
const count=10

// --- Curves -----------------------------------------------------------------
// The smoothest curve through given points with any number of coordinates.
function curve(knots,points){
  const n=knots.length,dim=points[0].length,bend=points.map(()=>new Float64Array(dim)),u=points.map(()=>new Float64Array(dim))
  for(let i=1;i<n-1;i++){
    const h=knots[i]-knots[i-1],k=knots[i+1]-knots[i],s=h/(h+k)
    for(let d=0;d<dim;d++){
      const p=s*bend[i-1][d]+2
      bend[i][d]=(s-1)/p
      u[i][d]=(6*((points[i+1][d]-points[i][d])/k-(points[i][d]-points[i-1][d])/h)/(h+k)-s*u[i-1][d])/p
    }
  }
  for(let i=n-2;i>=0;i--)for(let d=0;d<dim;d++)bend[i][d]=bend[i][d]*bend[i+1][d]+u[i][d]
  return t=>{
    let i=1
    while(i<n-1&&knots[i]<t)i++
    const h=knots[i]-knots[i-1],a=(knots[i]-t)/h,b=1-a,A=(a*a*a-a)*h*h/6,B=(b*b*b-b)*h*h/6
    return points[i].map((v,d)=>a*points[i-1][d]+b*v+A*bend[i-1][d]+B*bend[i][d])
  }
}
const profile=points=>{const f=curve(points.map(p=>p[0]),points.map(p=>[p[1]]));return t=>f(clamp(t,points[0][0],points.at(-1)[0]))[0]}

// Outline of the left half seen from above, from the middle of the front
// bumper to the middle of the rear one.
const outline=[[0,front],[.30,front-.010],[.55,front-.062],[.735,front-.190],[.835,front-.41],[.882,front-.75],[.900,1.05],[.902,.5],[.902,-.4],[.900,-1.2],[.892,-1.66],[.866,-2.0],[.785,-2.235],[.62,-2.348],[.34,back+.008],[0,back]]
const rim=[[-.55,outline[2][1]],[-.30,outline[1][1]],...outline,[-.34,outline.at(-2)[1]],[-.62,outline.at(-3)[1]]]
const knots=[0];for(let i=1;i<rim.length;i++)knots.push(knots[i-1]+hypot(rim[i][0]-rim[i-1][0],rim[i][1]-rim[i-1][1]))
const shift=knots[2],plan=curve(knots.map(k=>k-shift),rim)
export const half=knots.at(-3)-shift
// Lower and upper edge of that belt of sheet metal.
const edges=curve(knots.slice(2,-2).map(k=>k-shift),[[.195,.738],[.195,.741],[.200,.750],[.215,.770],[.230,.808],[.230,.870],[.210,.921],[.200,.944],[.200,.962],[.220,.982],[.240,.992],[.262,.998],[.272,.998],[.276,.993],[.280,.987],[.280,.985]])
const top=a=>edges(clamp(a,0,half))[1],bottom=a=>edges(clamp(a,0,half))[0]
// How far the metal stands back from the outline at every height.
const flank=profile([[.19,.085],[.225,.040],[.28,.024],[.38,.021],[.50,.008],[.62,.001],[.72,0],[.775,.0015],[.796,.006],[.83,.020],[.90,.030],[.96,.036],[1.01,.042]])
const face=profile([[.19,.125],[.225,.058],[.28,.022],[.36,.004],[.44,0],[.50,.012],[.56,.030],[.62,.042],[.68,.058],[.735,.090],[.80,.16]])
const stern=profile([[.24,.11],[.28,.050],[.34,.014],[.42,0],[.52,0],[.572,.010],[.600,.040],[.64,.052],[.72,.050],[.82,.055],[.92,.066],[1,.088]])

function lower(a,y){
  const s=a<0?-1:1,A=min(abs(a),half),p=plan(A),q=plan(A+.004),tx=q[0]-p[0],tz=q[1]-p[1],l=hypot(tx,tz)
  const nx=-tz/l,nz=tx/l,wide=nx*nx,along=nz*nz
  let deep=wide*flank(y)+along*(nz>0?face(y):stern(y))
  const t=1-(top(A)-y)/.075
  if(t>0)deep+=.040*t*t   // rolled in at the shoulder
  return V(s*(p[0]-nx*deep),y,p[1]-nz*deep)
}
// Where along the outline the side of the car reaches z.
const reach=z=>{let l=.45,h=half-.45;for(let i=0;i<30;i++){const m=(l+h)/2;if(plan(m)[1]>z)l=m;else h=m}return (l+h)/2}
const shoulder=a=>lower(a,top(abs(a)))
const flankAt=(z,y,s=1)=>lower(s*reach(z),y)

// Bonnet and greenhouse are nets of points, one row across per station: the
// edge on the shoulder, then towards the middle of the car.
function net(rows,across,along){
  const columns=across.map((_,j)=>curve(along,rows.map(r=>r[j]))),memo=new Map()
  const full=[...across.slice(0,-1).map(w=>w),1,...across.slice(0,-1).map(w=>2-w).reverse()]
  return (s,w)=>{
    const key=round(s*1e5)
    if(!memo.has(key)){
      const row=columns.map(c=>c(s))
      memo.set(key,curve(full,[...row,...row.slice(0,-1).map(p=>[-p[0],p[1],p[2]]).reverse()]))
    }
    return V().fromArray(memo.get(key)(w))
  }
}
// Outwards from the edge, seen from above.
const outward=a=>{const p=plan(max(0,abs(a)-.004)),q=plan(min(half,abs(a)+.004)),l=hypot(q[0]-p[0],q[1]-p[1]);return V(-(q[1]-p[1])/l*(a<0?-1:1),0,(q[0]-p[0])/l)}
const rowOf=a=>{const p=shoulder(a);return [p.x,p.y,p.z]}
const corner=.72,cowl=reach(.90)
const hood=net([
  [1,.84,.68,.50,.34,.17,0].map(k=>rowOf(corner*k)),
  [rowOf(reach(1.78)),[.62,.818,1.835],[.52,.826,1.862],[.40,.832,1.885],[.28,.835,1.898],[.14,.837,1.905],[0,.8375,1.908]],
  [rowOf(reach(1.50)),[.70,.882,1.50],[.58,.893,1.505],[.44,.901,1.512],[.30,.906,1.518],[.15,.909,1.522],[0,.910,1.524]],
  [rowOf(reach(1.20)),[.745,.921,1.20],[.62,.933,1.212],[.47,.943,1.228],[.32,.949,1.238],[.16,.952,1.244],[0,.953,1.246]],
  [rowOf(cowl),[.775,.944,.915],[.66,.956,.955],[.50,.967,.998],[.34,.975,1.026],[.17,.980,1.043],[0,.981,1.048]]
],[0,.11,.25,.42,.60,.80,1],[0,.22,.50,.77,1])
const lid=(s,w)=>{
  const p=hood(s,w)
  return w<.12&&s>.02?p.lerp(shoulder(reach(p.z)),(1-max(0,w)/.12)**2):p
}
const stations=[0,.11,.235,.36,.475,.60,.725,.84,.895,.95,1],hatch=reach(-2.17)
const cabin=net([
  [rowOf(reach(.86)),[.795,.948,.865],[.79,.950,.868],[.782,.952,.872],[.765,.955,.880],[.45,.980,1.005],[0,.992,1.056]],
  [rowOf(reach(.66)),[.838,.955,.665],[.805,1.008,.662],[.760,1.060,.660],[.727,1.076,.668],[.43,1.122,.808],[0,1.137,.856]],
  [rowOf(reach(.38)),[.848,.958,.385],[.782,1.105,.372],[.690,1.243,.362],[.660,1.264,.366],[.39,1.322,.482],[0,1.341,.526]],
  [rowOf(reach(.06)),[.852,.961,.060],[.766,1.170,.050],[.640,1.362,.036],[.603,1.394,.030],[.36,1.434,.118],[0,1.449,.150]],
  [rowOf(reach(-.38)),[.854,.967,-.38],[.760,1.186,-.38],[.624,1.392,-.38],[.578,1.431,-.38],[.34,1.463,-.36],[0,1.472,-.35]],
  [rowOf(reach(-.95)),[.853,.977,-.95],[.758,1.186,-.95],[.622,1.386,-.95],[.576,1.426,-.95],[.34,1.458,-.95],[0,1.467,-.95]],
  [rowOf(reach(-1.48)),[.845,.990,-1.48],[.752,1.178,-1.48],[.628,1.358,-1.48],[.582,1.400,-1.48],[.34,1.434,-1.50],[0,1.443,-1.51]],
  [rowOf(reach(-1.90)),[.832,1.000,-1.90],[.744,1.166,-1.89],[.640,1.332,-1.87],[.590,1.376,-1.885],[.34,1.413,-1.955],[0,1.423,-1.975]],
  [rowOf(reach(-2.06)),[.812,1.002,-2.06],[.748,1.142,-2.045],[.662,1.288,-2.010],[.612,1.334,-2.030],[.35,1.376,-2.115],[0,1.386,-2.140]],
  [rowOf(reach(-2.13)),[.798,1.002,-2.130],[.762,1.088,-2.110],[.712,1.180,-2.085],[.676,1.190,-2.115],[.39,1.200,-2.222],[0,1.204,-2.250]],
  [0,.03,.07,.12,.20,.58,1].map(k=>rowOf(hatch+(half-hatch)*k))
],[0,.05,.20,.36,.43,.70,1],stations)
const roof=(s,w)=>{
  const p=cabin(s,w)
  // The seam lies exactly on the shoulder.
  return w<.05&&s<.95?p.lerp(shoulder(reach(p.z)),1-w/.05):p
}
// The station whose edge of the roof stands at z.
const stationAt=z=>{let l=0,h=1;for(let i=0;i<26;i++){const m=(l+h)/2;if(cabin(m,.43).z>z)l=m;else h=m}return (l+h)/2}

// Shapes in the side view (z, y): windows and doors. They cut holes in the
// sheet metal with the accuracy of a pixel.
const panes=[
  [[.605,.988],[.36,1.200],[.04,1.328],[-.355,1.356],[-.382,.985]],
  [[-.470,.990],[-.452,1.356],[-.95,1.352],[-1.285,1.334],[-1.405,1.012]],
  [[-1.505,1.018],[-1.385,1.327],[-1.655,1.303],[-1.890,1.150],[-1.965,1.030]]
]
const doors=[
  [[.690,.262],[.758,.93],[.385,1.262],[.050,1.384],[-.400,1.406],[-.428,.95],[-.408,.262]],
  [[-.418,.262],[-.438,.95],[-.410,1.406],[-.95,1.399],[-1.31,1.374],[-1.485,1.0],[-1.43,.262]]
]
// Shapes on the unrolled belt (metres along the outline, y): the grille, the
// lower intake and a headlight; the tail light counts from the rear.
const fronts=[
  [[-1,.505],[.395,.505],[.455,.648],[-1,.664]],
  [[-1,.230],[.60,.230],[.66,.262],[.60,.348],[-1,.348]],
  [[.485,.628],[.470,.655],[.500,.737],[1.02,.798],[1.150,.782],[1.10,.742],[.80,.668]]
]
const rears=[[[.400,.752],[.392,.895],[.70,.945],[1.06,.962],[1.02,.815],[.72,.742]]]
const glsl=v=>v.toFixed(4),list=p=>p.map(([x,y])=>`vec2(${glsl(x)},${glsl(y)})`).join(',')

// --- Writing ----------------------------------------------------------------
const sheet={w:2048,h:1024}
const prints={word:[0,0,1500,300],motto:[0,310,1500,110],number:[1510,0,520,300],plate:[0,430,1040,220],dials:[1050,430,620,240],radio:[0,660,512,300],code:[1050,690,900,240]}
function lettering(){
  const c=document.createElement('canvas');c.width=sheet.w;c.height=sheet.h
  const p=c.getContext('2d'),face='"DIN Condensed","Arial Narrow","Roboto Condensed",Arial,sans-serif',bold='"Helvetica Neue",Arial,sans-serif'
  const box=(name,draw)=>{const [x,y,w,h]=prints[name];p.save();p.beginPath();p.rect(x,y,w,h);p.clip();p.translate(x,y);draw(w,h);p.restore()}
  const text=(t,x,y,size,color,{font=face,weight=700,align='center',wide=0}={})=>{
    p.font=`${weight} ${size}px ${font}`;p.fillStyle=color;p.textAlign=align;p.textBaseline='middle'
    const w=p.measureText(t).width;p.save();p.translate(x,y);if(wide)p.scale(wide/w,1);p.fillText(t,0,0);p.restore()
  }
  // Letters are masks, the car decides about their colour.
  box('word',(w,h)=>text('POLICIE',w/2,h/2+10,300,'#fff',{font:bold,weight:800,wide:w-30}))
  box('motto',(w,h)=>text('POMÁHAT A CHRÁNIT',w/2,h/2+8,92,'#fff',{font:bold,weight:700,wide:w-24}))
  box('number',(w,h)=>text('158',w/2,h/2+10,300,'#fff',{font:bold,weight:800,wide:w-30}))
  box('code',(w,h)=>text('K 24',w/2,h/2+8,250,'#fff',{font:bold,weight:800,wide:w-40}))
  box('plate',(w,h)=>{
    p.fillStyle='#e9eaea';p.beginPath();p.roundRect(3,3,w-6,h-6,16);p.fill();p.strokeStyle='#17181b';p.lineWidth=6;p.beginPath();p.roundRect(10,10,w-20,h-20,12);p.stroke()
    p.fillStyle='#1c49a5';p.beginPath();p.roundRect(14,14,92,h-28,10);p.fill();text('CZ',60,h-52,58,'#f2f4f4')
    p.fillStyle='#e8c21c';for(let i=0;i<12;i++){const a=i/12*TAU;p.beginPath();p.arc(60+25*cos(a),70+25*sin(a),4.4,0,7);p.fill()}
    text('1K2',300,h/2+10,190,'#14161a',{wide:300});text('2412',760,h/2+10,190,'#14161a',{wide:400})
    p.fillStyle='#b9bcbf';p.beginPath();p.arc(500,h/2-34,24,0,7);p.fill();p.beginPath();p.arc(500,h/2+36,24,0,7);p.fill()
  })
  box('dials',(w,h)=>{
    p.fillStyle='#030406';p.fillRect(0,0,w,h)
    for(const [x,t,from] of [[140,'km/h',1.9],[480,'×1000',1.25]]){
      p.save();p.translate(x,h/2);p.strokeStyle='#dfe8ef';p.lineWidth=5
      for(let i=0;i<=20;i++){const a=(.75+1.5*i/20)*PI;p.beginPath();p.moveTo(104*cos(a),104*sin(a));p.lineTo((i%5?92:80)*cos(a),(i%5?92:80)*sin(a));p.stroke()}
      p.strokeStyle='#ff4a30';p.lineWidth=7;p.beginPath();p.moveTo(0,0);p.lineTo(84*cos(from*PI*.5+.6),84*sin(from*PI*.5+.6));p.stroke();p.restore();text(t,x,h/2+66,30,'#dfe8ef')
    }
    text('−6 °C',w/2,h*.30,42,'#8fd0ff');text('23:12',w/2,h*.62,46,'#dfe8ef')
  })
  box('radio',(w,h)=>{
    p.fillStyle='#04080d';p.fillRect(0,0,w,h);p.strokeStyle='#234a3a';p.lineWidth=3
    for(let i=0;i<9;i++){p.beginPath();for(let k=0;k<=16;k++)p.lineTo(k*32,30+i*34+16*sin(k*.6+i*1.3)+9*sin(k*1.7+i));p.stroke()}
    p.strokeStyle='#e6c95a';p.lineWidth=6;p.beginPath();p.moveTo(60,h);p.bezierCurveTo(140,200,250,220,300,120);p.lineTo(420,60);p.stroke()
    p.fillStyle='#ff4a30';p.beginPath();p.arc(300,120,13,0,7);p.fill();text('LES',392,150,44,'#dfe8ef');text('bez signálu',150,40,34,'#8fd0ff')
  })
  const map=new T.CanvasTexture(c);map.anisotropy=8;map.colorSpace=T.NoColorSpace
  return map
}

// --- Geometry ---------------------------------------------------------------
class Coach extends Works{
  part=[];now=0;prints=prints;sheetSize=[sheet.w,sheet.h]
  point(p,n,u,v,tint,kind){this.part.push(this.now);return super.point(p,n,u,v,tint,kind)}
  as(part,draw){const before=this.now;this.now=part;draw();this.now=before;return this}
  // Lamps carry the number of their switch.
  lit(i,draw){let k=this.pos.length/3;draw();for(;k<this.pos.length/3;k++)this.uv[2*k]=i;return this}
  // A patch of a function. Its normals come from the function itself, so that
  // neighbouring patches meet without a seam.
  panel(at,[u0,u1,nu],[v0,v1,nv],tint,kind,{uv=(u,v)=>[u,v],flip=false,e=.004}={}){
    const first=this.pos.length/3,a=V(),b=V()
    for(let i=0;i<=nv;i++)for(let j=0;j<=nu;j++){
      const u=u0+(u1-u0)*j/nu,v=v0+(v1-v0)*i/nv,p=at(u,v)
      a.subVectors(at(u+e,v),at(u-e,v));b.subVectors(at(u,v+e),at(u,v-e))
      const n=V().crossVectors(a,b)
      if(n.lengthSq()<1e-14)n.crossVectors(at(u+9*e,v+9*e).sub(at(u-9*e,v+9*e)),b.subVectors(at(u,v+18*e),at(u,v)))
      n.normalize();if(flip)n.negate()
      this.point(p,n,...uv(u,v),typeof tint==='function'?tint(u,v):tint,kind)
    }
    for(let i=0;i<nv;i++)for(let j=0;j<nu;j++){
      const k=first+i*(nu+1)+j,q=[k,k+1,k+nu+2,k,k+nu+2,k+nu+1]
      if(flip)q.reverse()
      this.index.push(...q)
    }
    return this
  }
  // A round cord through exactly these points.
  cord(points,r,sides,tint,kind,{closed=false,uv=0}={}){
    const n=points.length,first=this.pos.length/3,rows=closed?n:n-1
    let u=null
    for(let i=0;i<=rows;i++){
      const p=points[i%n],t=points[closed?(i+1)%n:min(n-1,i+1)].clone().sub(points[closed?(i+n-1)%n:max(0,i-1)]).normalize()
      if(!u)u=abs(t.y)<.9?V(0,1,0):V(1,0,0)
      u=u.clone().addScaledVector(t,-u.dot(t)).normalize()
      const v=t.clone().cross(u),R=typeof r==='function'?r(i/rows):r
      for(let j=0;j<=sides;j++){const a=j/sides*TAU,m=u.clone().multiplyScalar(cos(a)).addScaledVector(v,sin(a));this.point(p.clone().addScaledVector(m,R),m,uv,i/rows,tint,kind)}
      if(i)for(let j=0;j<sides;j++){const k=first+(i-1)*(sides+1)+j;this.tri(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1)}
    }
    return this
  }
  // A cushion: something between a box and an egg.
  pillow(c,[a,b,d],tint,kind,{hard=5,rows=6,cols=12,turn=0,uv=0}={}){
    const m=new T.Matrix4().makeRotationX(turn).setPosition(c),e=2/hard,pw=v=>Math.sign(v)*abs(v)**e
    return this.within(m,()=>this.panel((u,v)=>{const x=cos(v)*1;return V(a*pw(cos(u))*pw(x),b*pw(sin(v)),d*pw(sin(u))*pw(x))},[0,TAU,seg(cols)],[-PI/2+.03,PI/2-.03,seg(rows)],tint,kind,{uv:()=>[uv,0],flip:true,e:.02}))
  }
  geometry(){
    const g=super.geometry()
    g.deleteAttribute('run');g.setAttribute('part',new T.Float32BufferAttribute(this.part,1))
    return g
  }
}
const silver=[.775,.795,.820],black=[.030,.032,.036],grey=[.105,.110,.118],white=[1,1,1]
const q=mobile?.6:1,seg=n=>max(2,round(n*q))

export const seats={driver:[.37,-.10],mate:[-.37,-.10]}
export const eyes={head:[.655,.690,1.97],tail:[.72,.86,-2.20],bar:[.36,1.545,-.13],pipe:[-.55,.275,back+.02]}

function bodywork(s){
  const {paint,plastic,rubber,alloy,lamp,cloth,snow,print,chrome,mesh,bonnet,house,gloss,tail,bar,screen}=skin
  // The belt of doors, wings and bumpers.
  for(const side of [1,-1]){
    const own=f=>(...k)=>{const p=f(...k);p.x*=side;return p}
    s.panel((u,v)=>{const A=clamp(u,0,half),lo=bottom(A),hi=top(A);return lower(side*u,lo+(hi-lo)*v)},[0,half,seg(92)],[0,1,seg(17)],silver,paint,
      {flip:side<0,uv:(u,v)=>[side*u,bottom(u)+(top(u)-bottom(u))*v]})
    // A flange under its upper edge. Nobody sees between the panels.
    s.sheet(1,seg(64),own((v,u)=>{const a=u*half;return shoulder(a).addScaledVector(outward(a),-.05*v).add(V(0,-.004-.02*v,0))}),black,plastic,{flip:side<0})
    s.panel(own((u,v)=>lid(clamp(v,-.01,1.01),clamp(u,0,2))),[0,1,seg(15)],[0,1,seg(18)],silver,bonnet,{flip:side>0})
    s.panel(own((u,v)=>roof(clamp(v,-.01,1.01),clamp(u,0,2))),[0,1,seg(27)],[0,1,seg(54)],silver,house,{flip:side>0})
    // The trough between bonnet and windscreen, where the wipers live.
    const trough=(from,to,cols,deep,tint,kind)=>s.sheet(4,cols,own((v,t)=>{
      const u=from+(to-from)*t,p=lid(1,u);let l=0,h=1
      for(let i=0;i<18;i++){const m=(l+h)/2;if(cabin(0,m).x>p.x)l=m;else h=m}
      const e=cabin(0,(l+h)/2);e.x=p.x
      return p.lerp(e,v).add(V(0,-deep*sin(v*PI)*smooth(u,0,.24)-.001-.6*deep*(kind===plastic?.1:0),0))
    }),tint,kind,{flip:side>0,scale:[8,1]})
    trough(0,.13,3,.004,silver,gloss);trough(.13,1,seg(18),.030,black,plastic)
    // Wheel arches: a lip that swells out of the metal, and the dark housing.
    for(const z0 of [axle,-axle]){
      const on=(t,r)=>{const z=z0+r*cos(t),y=archY+r*sin(t),a=reach(z),p=lower(a,max(y,bottom(a)));p.y=y;return p.addScaledVector(outward(a),.015*exp(-(((r-archR)/.034)**2))-.003*smooth(r,archR+.045,archR+.075))}
      s.panel(own(on),[-.27,PI+.27,seg(34)],[archR-.002,archR+.078,seg(6)],silver,gloss,{flip:side<0})
      s.sheet(1,seg(26),own((v,u)=>{const t=-.27+(PI+.54)*u,p=on(t,archR-.001);p.x-=.022*v;return p}),black,plastic,{flip:side<0})
      s.sheet(1,seg(22),own((v,u)=>{const t=-.45+(PI+.9)*u,p=on(clamp(t,-.27,PI+.27),archR-.001);return V(p.x-.02-(p.x-.55)*v,archY+(archR+.004)*sin(t),z0+(archR+.004)*cos(t))}),black,plastic,{flip:side<0})
      s.sheet(1,seg(22),own((v,u)=>{const t=-.45+(PI+.9)*u;return V(.55,archY+(archR+.004)*sin(t)*(1-v),z0+(archR+.004)*cos(t)*(1-v))}),black,plastic,{flip:side>0})
    }
    mirrors(s,side);trim(s,side)
    s.as(side>0?joint.left:joint.right,()=>door(s,side))
    opening(s,side)
  }
  nose(s);rear(s);inside(s);bluebar(s);load(s)
  for(const [i,z,side] of [[0,axle,1],[1,axle,-1],[2,-axle,1],[3,-axle,-1]])s.as(joint.wheels+i,()=>wheel(s,z,side))
  s.as(joint.steering,()=>steering(s))
}

// The point on the outside of the car at z, y, below or above the belt.
function outside(z,y,s=1){
  const a=reach(z)
  if(y<=top(a))return lower(s*a,y)
  let k=stationAt(z),p
  for(let i=0;i<9;i++){
    let l=0,h=.43
    for(let n=0;n<16;n++){const m=(l+h)/2;if(cabin(k,m).y<y)l=m;else h=m}
    p=cabin(k,(l+h)/2);k=clamp(k+(p.z-z)/3.4,0,1)
  }
  p.x*=s
  return p
}
const around=(shape,step=.07)=>{
  const list=[]
  shape.forEach((a,i)=>{const b=shape[(i+1)%shape.length],n=max(1,round(hypot(b[0]-a[0],b[1]-a[1])/step));for(let k=0;k<n;k++)list.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n])})
  return list
}

function strip(s,shape,side,from,to,tint,kind,flip){
  const path=around(shape),n=path.length,on=path.map(([z,y])=>outside(z,y,side))
  s.sheet(1,n,(v,u)=>{const p=on[round(u*n)%n].clone(),d=from+(to-from)*v;p.x-=side*d;return p},tint,kind,{flip,closed:true})
}
function door(s,side){
  const {paint,plastic,cloth,house,gloss,chrome,alloy}=skin,own=f=>(...k)=>{const p=f(...k);p.x*=side;return p}
  s.panel((u,v)=>{const A=clamp(u,0,half);return lower(side*u,.25+(top(A)-.25)*v)},[reach(.80),reach(-.47),seg(16)],[0,1,seg(16)],silver,paint,{flip:side<0,uv:(u,v)=>[side*u,.25+(top(u)-.25)*v]})
  const last=stationAt(-.52)
  s.panel(own((u,v)=>roof(clamp(v,-.01,1.01),max(0,u))),[0,.46,seg(12)],[0,last,seg(22)],silver,house,{flip:side>0})
  strip(s,doors[0],side,.001,.045,[.06,.063,.07],plastic,side>0)
  // Trim on the inner side: a padded panel, its armrest, a pocket and a grip.
  s.sheet(6,8,own((v,u)=>{const z=.70-1.08*u,y=.29+.665*v,p=outside(z,y);return V(p.x-.052-.028*sin(PI*v)-.05*exp(-(((v-.52)/.10)**2))*smooth(u,.10,.3)*(1-smooth(u,.86,1)),y,z)}),grey,cloth,{flip:side<0,scale:[3,2]})
  s.sheet(2,8,own((v,u)=>{const z=.70-1.08*u,p=outside(z,.955);return V(p.x-.004-.050*v,.955+.004*sin(v*PI),z)}),black,plastic,{flip:side<0})
  s.cord([[.12,.70],[.10,.735],[-.02,.745],[-.14,.735],[-.16,.70]].map(([z,y])=>V(side*(outside(z,y).x-.115),y,z)),.010,6,[.5,.51,.53],alloy)
  handle(s,-.265,.800,side)
}
function handle(s,z,y,side){
  const p=outside(z,y,side)
  s.pillow(V(p.x+side*.019,y,z),[.0085,.0125,.092],silver,skin.gloss,{hard:4,rows:6,cols:12})
  s.pillow(V(p.x+side*.004,y-.002,z),[.0065,.021,.072],black,skin.plastic,{hard:4,rows:5,cols:12})
}
function opening(s,side){
  strip(s,doors[0],side,.0015,.060,black,skin.rubber,side<0)
  handle(s,-1.325,.822,side)
}
function mirrors(s,side){
  const {gloss,plastic,chrome,lamp}=skin
  s.as(side>0?joint.left:joint.right,()=>{
    s.pillow(V(side*.992,.992,.600),[.098,.066,.052],silver,gloss,{hard:3.2,rows:9,cols:18})
    s.pillow(V(side*.990,.966,.602),[.099,.030,.053],black,plastic,{hard:3.4,rows:6,cols:16})
    s.pillow(V(side*.992,.991,.556),[.084,.053,.012],[.55,.60,.66],chrome,{hard:4,rows:6,cols:14})
    s.cord([V(side*.850,.962,.655),V(side*.905,.958,.640),V(side*.945,.965,.612)],k=>.026-.006*k,8,black,plastic)
    s.cord([V(side*1.030,1.000,.648),V(side*1.070,.999,.633),V(side*1.089,.998,.606)],.0055,5,[1,.45,.05],lamp,{uv:7})
  })
  // The small triangle in front of the window.
  s.as(side>0?joint.left:joint.right,()=>s.sheet(3,5,(v,u)=>{const z=.755-.17*u,y=.958+v*max(.004,(.755-z)*.86),p=outside(z,y,side);p.x+=side*.002;return p},black,plastic,{flip:side<0}))
}
function trim(s,side){
  const {plastic,gloss,rubber,alloy}=skin
  // Rails on the roof, sills, flaps behind the wheels.
  const rail=[];for(let i=0;i<=14;i++){const z=.0-1.82*i/14,k=stationAt(z),p=cabin(k,.47);rail.push(V(side*p.x,p.y+.026*(i%14?1:.1)*(i%13===0||i===1?.75:1),p.z))}
  s.cord(rail,.0125,7,black,gloss)
  for(const z of [-.12,-.92,-1.70]){const p=cabin(stationAt(z),.47);s.pillow(V(side*p.x,p.y+.010,p.z),[.013,.020,.05],black,plastic,{rows:4,cols:8})}
  for(const z of [axle,-axle])s.box(V(side*.795,.215,z-archR-.018),[.17,.17,.008],black,rubber,.003)
  s.sheet(3,8,(v,u)=>{const z=.93-1.88*u,p=lower(side*reach(z),.196+.052*v);p.x+=side*(.010*sin(PI*v)+.002);return p},black,plastic,{flip:side<0,scale:[4,1]})
}

function nose(s){
  const {plastic,chrome,lamp,print,alloy,mesh,gloss,tail}=skin,on=(a,y,d=0)=>{const n=outward(a||.0001);n.x*=1;return lower(a,y).addScaledVector(n,d)}
  // Behind the openings: a dark plate, upright bars, a net further down.
  s.sheet(5,seg(20),(v,u)=>on(-.48+.96*u,.49+.185*v,-.036),black,plastic,{flip:true})
  s.sheet(3,seg(22),(v,u)=>on(-.69+1.38*u,.222+.135*v,-.045),black,mesh,{flip:true,scale:[30,3]})
  for(let i=-10;i<=10;i++){
    const a=i*.0395,lo=.506,hi=.660-abs(a)*.03
    if(abs(a)>.30+.6*(.65-.55))continue
    s.sheet(4,4,(v,u)=>{const k=[-1,-.7,0,.7,1][round(u*4)];return on(a+k*.0062,lo+(hi-lo)*v,-.034+.030*(abs(k)<.9?1:0))},[.16,.165,.175],gloss,{flip:true})
  }
  for(const y of [.268,.308])s.cord(Array.from({length:11},(_,i)=>on(-.63+1.26*i/10,y,-.012)),.0085,6,black,plastic)
  const ring=(shape,d,r,tint,kind,mirror,uv)=>{for(const k of mirror?[1,-1]:[1])s.cord(around(shape,.055).map(([a,y])=>on(k*a,y,d)),r,6,tint,kind,{closed:true,uv})}
  ring([[-.395,.505],[.395,.505],[.455,.648],[.30,.655],[0,.661],[-.30,.655],[-.455,.648]],.001,.0075,[.72,.74,.77],chrome)
  for(const k of [1,-1]){
    // A headlight: dark bowl, two lenses in rings, a line of daylight.
    s.sheet(5,seg(14),(v,u)=>on(k*(.45+.73*u),.615+.20*v,-.018-.060*sin(PI*min(1,u*1.05))**.6*sin(PI*v)**.5),[.055,.058,.064],gloss,{flip:k>0})
    for(const [a,y,r] of [[.615,.688,.036],[.800,.716,.034]]){
      const c=on(k*a,y,-.034),n=outward(k*a)
      s.cord(Array.from({length:seg(18)},(_,i)=>{const t=i/seg(18)*TAU,u=V(0,1,0),v=n.clone().cross(u);return c.clone().addScaledVector(u,(r+.006)*sin(t)).addScaledVector(v,(r+.006)*cos(t)).addScaledVector(n,.012)}),.0052,6,[.70,.72,.75],chrome,{closed:true})
      s.lit(0,()=>s.ball(c.clone().addScaledVector(n,-.008),r,[1,.97,.90],lamp,1,seg(8),seg(12)))
    }
    s.cord([[.505,.650],[.62,.655],[.80,.682],[.98,.722],[1.09,.752],[1.128,.778]].map(([a,y])=>on(k*a,y,-.010)),.0062,6,[1,1,1],lamp,{uv:1})
    s.cord([[.70,.755],[.86,.776],[1.02,.788],[1.10,.786]].map(([a,y])=>on(k*a,y,-.014)),.005,5,[1,.45,.05],lamp,{uv:7})
    const f=on(k*.735,.292,.002),n=outward(k*.735)
    s.disc(f,n,.040,black,plastic,seg(16)).lit(0,()=>s.disc(f.clone().addScaledVector(n,.004),n,.030,[1,.98,.92],lamp,seg(14)))
  }
  s.box(V(0,.418,front+.006),[.535,.125,.012],black,plastic,.004).sign('plate',V(0,.418,front+.0135),V(1,0,0),V(0,1,0),.520,.110,[1,1,1],print)
  // Water jets on the bonnet and two wipers at rest.
  for(const x of [-.34,.34]){const p=lid(.93,1-abs(x)/.78);s.pillow(V(x,p.y+.004,p.z),[.013,.006,.010],black,plastic,{rows:4,cols:8})}
}
// A point of the windscreen by its x and the row s.
function onGlass(x,s){
  let l=.2,h=1
  for(let i=0;i<20;i++){const m=(l+h)/2;if(cabin(s,m).x>abs(x))l=m;else h=m}
  const p=cabin(s,(l+h)/2);p.x=x
  return p
}
// Two wipers turn round their pivots. At rest they lie at the foot of the glass
// and point to the right side of the car.
export const wipers=[{x:.585,len:.62},{x:.02,len:.54}].map(w=>({...w,base:onGlass(w.x,.004)}))

function rear(s){
  const {plastic,chrome,lamp,print,gloss,tail,rubber}=skin,on=(b,y,d=0)=>{const a=(half-abs(b))*(b<0?-1:1);return lower(a,y).addScaledVector(outward(a),d)}
  for(const k of [1,-1]){
    s.panel((u,v)=>on(k*u,v,.008),[.375,1.085,seg(16)],[.735,.970,seg(9)],[.42,.012,.018],tail,{flip:k<0})
    s.box(on(k*.62,.418,.002),[.13,.028,.012],[.55,.02,.02],tail,.004)
  }
  const z=on(.0001,.665,0).z
  s.box(V(0,.672,z-.004),[.60,.150,.020],black,plastic,.006).sign('plate',V(0,.668,z-.0155),V(-1,0,0),V(0,1,0),.520,.110,[1,1,1],print)
  s.box(V(0,.752,z-.012),[.62,.018,.030],[.70,.72,.75],chrome,.005)
  s.lit(2,()=>{for(const x of [-.16,.16])s.box(V(x,.741,z-.012),[.05,.006,.018],[1,.96,.86],lamp,.002)})
  // Lower apron, tail pipes and the lip over the rear window.
  s.sheet(4,seg(20),(v,u)=>on(-.86+1.72*u===0?.0001:-.86+1.72*u,.262+.100*v,.006+.004*sin(PI*v)),black,plastic,{scale:[8,1],flip:true})
  for(const x of [.50,.585]){const p=V(x,.268,back+.075);s.cord([p.clone().add(V(0,0,.14)),p,p.clone().add(V(0,-.002,-.085))],.031,seg(12),[.62,.63,.65],chrome).disc(p.clone().add(V(0,-.002,-.060)),V(0,0,-1),.030,[.012,.012,.013],rubber,seg(12))}
  s.sheet(8,seg(24),(v,u)=>{
    const x=-1+2*u,w=1-abs(x)*.54,p=cabin(.842+.030*0,w);p.x*=x<0?-1:1
    const t=v*TAU,out=.050*(1-.55*x*x*x*x)
    return V(p.x*.985,p.y+.012+.013*sin(t)-.008*(.5-.5*cos(t)),p.z-.045+out*-cos(t)*1.25-.025)
  },silver,gloss,{closed:true,flip:false})
  s.cord([V(-.10,1.400,-2.205),V(0,1.402,-2.210),V(.10,1.400,-2.205)],.0065,5,[1,.05,.03],lamp,{uv:3})
  // Antennas: a fin and the whip of the radio.
  const f=cabin(.70,1)
  s.pillow(V(0,f.y+.020,f.z),[.022,.040,.075],silver,gloss,{hard:2.2,rows:7,cols:12})
  s.cord([V(.18,f.y-.01,f.z+.30),V(.18,f.y+.05,f.z+.295),V(.182,f.y+.24,f.z+.24),V(.184,f.y+.44,f.z+.15)],k=>.0085-.0062*smooth(k,.1,.5),6,black,plastic)
  // Its wiper sleeps across the rear window.
  const at=(k,w)=>{const p=cabin(k,1-abs(w));p.x*=w<0?-1:1;return p}
  s.cord([at(.985,.02),at(.968,.25),at(.955,.46)].map(p=>p.add(V(0,.004,-.014))),.007,5,black,plastic)
}

function wheel(s,z0,side){
  const {rubber,alloy,chrome,plastic}=skin,x0=side*chassis.track,c=V(x0,chassis.wheel,z0)
  // Profile of the tyre from the inner bead to the outer one.
  const p=[[-.084,.226],[-.099,.256],[-.1035,.284],[-.096,.308],[-.076,.3215],[-.04,.3245],[0,.3250],[.04,.3245],[.076,.3215],[.096,.308],[.1035,.284],[.099,.256],[.084,.226]],f=curve(p.map((_,i)=>i),p)
  s.panel((t,k)=>{const [x,r]=f(clamp(k,0,12));return V(x0+side*x,c.y+r*sin(t),z0+r*cos(t))},[0,TAU,seg(38)],[0,12,seg(12)],[.045,.046,.049],rubber,{flip:side>0,uv:(t,k)=>[t/TAU,k/12]})
  const dish=r=>side*(.070-.034*(1-(r/.215)**2)-.012*(1-smooth(r,.0,.07)))
  const ring=(list,tint,kind)=>s.sheet(list.length-1,seg(36),(v,u)=>{const [x,r]=list[round(v*(list.length-1))],t=u*TAU;return V(x0+side*x,c.y+r*sin(t),z0+r*cos(t))},tint,kind,{closed:true,flip:side<0})
  ring([[.082,.231],[.088,.226],[.086,.219],[.070,.212],[-.07,.205]],[.60,.62,.65],alloy)
  // Brake disc behind the spokes.
  s.disc(V(x0-side*.005,c.y,z0),V(side,0,0),.146,[.40,.39,.38],alloy,seg(28)).disc(V(x0-side*.012,c.y,z0),V(side,0,0),.206,[.030,.031,.034],plastic,seg(24))
  for(let i=0;i<5;i++)for(const k of [-1,1]){
    const mid=i/5*TAU+PI/2
    s.sheet(5,5,(v,u)=>{
      const w=-1+2*u,r=.030+.186*v,half=.0135+.004*v,edge=abs(w)>.99,t=mid+k*(.17+.085*v)*min(1,.35+v*1.4),flat=w*half
      const cy=r*sin(t)+flat*cos(t),cz=r*cos(t)-flat*sin(t)
      return V(x0+dish(hypot(cy,cz))+side*(edge?-.034:-.004*w*w),c.y+cy,z0+cz)
    },[.56,.58,.61],alloy,{flip:side<0})
  }
  s.disc(V(x0+side*.030,c.y,z0),V(side,0,0),.052,[.52,.54,.57],alloy,seg(20)).disc(V(x0+side*.0345,c.y,z0),V(side,0,0),.026,[.10,.105,.115],plastic,seg(14))
  for(let i=0;i<5;i++){const t=(i+.5)/5*TAU+PI/2;s.cord([V(x0+side*.020,c.y+.040*sin(t),z0+.040*cos(t)),V(x0+side*.0365,c.y+.040*sin(t),z0+.040*cos(t))],.0068,6,[.20,.205,.215],alloy)}
}

const helm={c:V(seats.driver[0],.900,.365),tilt:.46}
function steering(s){
  const {plastic,gloss}=skin,m=new T.Matrix4().makeRotationX(-helm.tilt).setPosition(helm.c)
  s.within(m,()=>{
    s.cord(Array.from({length:seg(26)},(_,i)=>{const t=i/seg(26)*TAU;return V(.182*cos(t),.176*sin(t),0)}),.0145,7,black,plastic,{closed:true})
    s.pillow(V(0,-.012,.006),[.074,.058,.022],black,plastic,{hard:3,rows:6,cols:14})
    for(const [x,y] of [[-.172,.01],[.172,.01],[0,-.17]])s.cord([V(x*.3,y*.3-.008,.006),V(x,y,0)],.013,6,black,gloss)
  })
}
function inside(s){
  const {cloth,plastic,print,screen,alloy,gloss,lamp}=skin,dark=[.052,.055,.062],felt=[.085,.088,.096]
  // Floor, firewall and dashboard.
  s.box(V(0,.262,-.45),[1.50,.035,2.75],dark,cloth,.01)
  s.sheet(7,seg(12),(v,u)=>{const k=[[.985,.925],[.80,.952],[.62,.955],[.555,.930],[.545,.80],[.60,.66],[.70,.52],[.86,.30]][round(v*7)],x=-.755+1.51*u;return V(x*(1-.03*v),k[1]-.012*(2*u-1)**2,k[0]-.075*(2*u-1)**2)},felt,plastic,{flip:true,scale:[6,4]})
  s.pillow(V(helm.c.x,.965,.585),[.155,.040,.070],felt,plastic,{hard:3,rows:6,cols:14})
  s.sign('dials',V(helm.c.x,.957,.512),V(-1,0,0),V(0,.94,.34),.25,.085,[1,1,1],screen)
  s.pillow(V(0,.930,.535),[.135,.078,.012],black,gloss,{hard:7,rows:5,cols:14}).sign('radio',V(0,.930,.5215),V(-1,0,0),V(0,1,0),.235,.128,[1,1,1],screen)
  s.cord([V(helm.c.x,.862,.40),V(helm.c.x,.80,.56)],.030,8,black,plastic)
  s.box(V(0,.42,.17),[.20,.24,.72],felt,plastic,.03).cord([V(0,.53,.30),V(0,.62,.27)],.011,6,black,plastic).ball(V(0,.632,.267),.024,black,gloss,1,7,10)
  // The microphone of the radio hangs on its curly cord.
  s.pillow(V(-.085,.80,.520),[.022,.036,.014],black,plastic,{rows:5,cols:9}).cord(Array.from({length:15},(_,i)=>V(-.085+.012*sin(i*2.1),.765-.016*i+.0006*i*i,.515+.012*cos(i*2.1))),.0032,4,black,plastic)
  for(const x of [seats.driver[0],seats.mate[0]]){
    s.pillow(V(x,.455,-.055),[.245,.078,.265],dark,cloth,{hard:4,turn:-.10}).pillow(V(x,.790,-.375),[.235,.315,.070],dark,cloth,{hard:4,turn:-.30,rows:10})
    for(const k of [-1,1])s.pillow(V(x+k*.205,.760,-.350),[.040,.240,.080],felt,cloth,{hard:3,turn:-.30,cols:10}).cord([V(x+k*.055,1.075,-.462),V(x+k*.055,1.170,-.490)],.0055,5,[.5,.5,.52],alloy)
    s.pillow(V(x,1.195,-.498),[.130,.082,.046],dark,cloth,{hard:3.4,turn:-.18})
  }
  s.pillow(V(0,.470,-.960),[.660,.085,.250],dark,cloth,{hard:5,cols:20}).pillow(V(0,.775,-1.265),[.660,.300,.065],dark,cloth,{hard:5,turn:-.28,cols:20})
  for(const x of [-.40,0,.40])s.pillow(V(x,1.110,-1.360),[.115,.062,.038],dark,cloth,{hard:3.4,turn:-.18,cols:12})
  // A cover over the boot, a warning vest thrown on it.
  s.box(V(0,.930,-1.760),[1.36,.014,.82],dark,cloth,.004)
  s.sheet(6,8,(v,u)=>V(-.38+.46*u+.02*sin(v*9),.945+.016*sin(u*11+v*5)+.012*sin(v*13),-1.52-.40*v+.03*sin(u*6)),[.80,.88,.10],cloth,{flip:true})
  // Rear mirror and its reading lamp.
  s.cord([V(0,1.415,.250),V(0,1.360,.262)],.007,5,black,plastic).pillow(V(0,1.335,.262),[.115,.034,.014],black,plastic,{hard:4,cols:14}).pillow(V(0,1.335,.251),[.106,.027,.006],[.5,.55,.6],skin.chrome,{hard:5,cols:14})
  s.lit(6,()=>s.box(V(0,1.440,.105),[.15,.012,.07],[1,.86,.62],lamp,.004))
}

function bluebar(s){
  const {bar,gloss,plastic,lamp,alloy}=skin,y=1.486,z=eyes.bar[2]
  s.pillow(V(0,y,z),[.585,.017,.140],black,plastic,{hard:9,rows:6,cols:28})
  for(const k of [1,-1]){
    s.pillow(V(k*.355,y+.052,z),[.226,.040,.122],[.02,.10,.62],bar,{hard:5.5,rows:9,cols:26})
    s.cord([V(k*.50,y-.012,z+.06),V(k*.52,y-.040,z+.06)],.018,7,black,plastic)
    s.cord([V(k*.50,y-.012,z-.06),V(k*.52,y-.040,z-.06)],.018,7,black,plastic)
    s.lit(4,()=>s.box(V(k*.10,y+.045,z+.108),[.055,.040,.012],[1,.97,.92],lamp,.003))
  }
  s.pillow(V(0,y+.046,z),[.128,.034,.112],black,gloss,{hard:8,rows:7,cols:20})
}

// Snow that has been on the car since the morning. The heater and the wind
// have eaten its edges.
function load(s){
  const {snow}=skin
  const heap=(rows,cols,at,high,seed,edge=.10)=>s.sheet(seg(rows),seg(cols),(v,u)=>{
    const p=at(v,u),rim=min(u,1-u)*2,far=min(v,1-v)*2,n=wave(p.x*1.7+seed,p.z*1.7),fine=wave(p.x*6+seed,p.z*6)
    const k=smooth(min(rim*1.3,far*1.9)+.16*n*(1-min(rim,far)),.0,edge*2.6)
    p.y+=-.006+(high*(.80+.42*n+.10*fine)+.006)*sqrt(k)
    return p
  },white,snow)
  heap(26,20,(v,u)=>{const x=-1+2*u,w=1-abs(x)*(.505+.02*sin(v*9+x)),p=cabin(stationAt(-.36-1.50*v+.05*sin(x*5+1)),w);p.x*=x<0?-1:1;return p},.052,1)
  heap(6,14,(v,u)=>{const x=-.93+1.86*u;return V(x*.56,1.487+.092*(1-.0*x),eyes.bar[2]+.085-.17*v)},.013,5,.16)
  for(const k of [1,-1])heap(5,7,(v,u)=>V(k*.992-.080+.16*u,1.0555-.010*(2*u-1)**2*1.8,.640-.080*v),.020,7,.20)
  heap(5,20,(v,u)=>{const x=-1+2*u,p=cabin(.842,1-abs(x)*.50);p.x*=x<0?-1:1;return V(p.x*.97,p.y+.026,p.z-.030-.085*v)},.020,3,.16)
}

function blades(s){
  const {plastic,rubber}=skin
  wipers.forEach((w,i)=>s.as(joint.wipers+i,()=>{
    const at=k=>onGlass(w.x-w.len*k,.004+.040*k).add(V(0,.011,.009))
    s.cord([0,.25,.5,.7].map(k=>at(k).add(V(0,.010,.004))),k=>.0085-.003*k,6,black,plastic)
    s.cord([.30,.45,.6,.75,.9,1.05].map(at),.0058,5,black,rubber)
    s.pillow(at(0),[.016,.013,.016],black,plastic,{hard:3,rows:5,cols:9})
  }))
}

// Panes lie a finger's breadth inside the metal.
function glazing(g){
  for(const side of [1,-1]){
    const own=f=>(...k)=>{const p=f(...k);p.x*=side;return p}
    const inset=(k,w)=>{const p=cabin(clamp(k,0,1),clamp(w,0,1)),a=cabin(clamp(k+.004,0,1),clamp(w,0,1)),b=cabin(clamp(k,0,1),clamp(w+.004,0,1)),c=cabin(clamp(k-.004,0,1),clamp(w,0,1)),d=cabin(clamp(k,0,1),clamp(w-.004,0,1));return p.addScaledVector(a.sub(c).cross(b.sub(d)).normalize(),.004)}
    panes.forEach((shape,i)=>{
      const z=shape.map(p=>p[0]),from=stationAt(max(...z)+.09),to=stationAt(min(...z)-.07)
      g.as(i?0:side>0?joint.left:joint.right,()=>g.panel(own((u,v)=>inset(v,u)),[.03,.385,seg(9)],[max(0,from),to,seg(i===2?12:14)],[i,side,0],0,{flip:side>0}))
    })
    g.panel(own((u,v)=>inset(v,u)),[.43,1,seg(11)],[.0,.365,seg(15)],[0,side,0],1,{flip:side>0})
    g.panel(own((u,v)=>inset(v,u)),[.20,1,seg(14)],[.86,1,seg(10)],[0,side,0],2,{flip:side>0})
    // Clear covers of the headlights.
    g.panel((u,v)=>lower(side*u,v).addScaledVector(outward(side*u),.001),[.45,1.17,seg(16)],[.61,.812,seg(8)],[0,side,0],3,{flip:side<0})
  }
}

export function patrolGeometry(){
  const s=new Coach(),g=new Coach()
  bodywork(s);blades(s);glazing(g)
  return {solid:s.geometry(),glass:g.geometry(),count:[s.index.length/3,g.index.length/3]}
}

// --- Material ---------------------------------------------------------------
// Signed distance to a convex shape with rounded corners, written out edge by
// edge. The corners may be given in either direction.
function shapeCode(name,shape,r=.02){
  let turn=0
  shape.forEach((a,i)=>{const b=shape[(i+1)%shape.length];turn+=a[0]*b[1]-b[0]*a[1]})
  const s=Math.sign(turn),lines=shape.map((a,i)=>{
    const b=shape[(i+1)%shape.length],x=b[0]-a[0],y=b[1]-a[1],l=hypot(x,y)
    return `e=dot(p-vec2(${glsl(a[0])},${glsl(a[1])}),vec2(${glsl(s*y/l)},${glsl(-s*x/l)}));if(e>a){b=a;a=e;}else b=max(b,e);`
  })
  return `float ${name}(vec2 p){float a=-9.,b=-9.,e;${lines.join('')}vec2 q=vec2(a,b)+${glsl(r)};return length(max(q,0.))-${glsl(r)}+min(max(q.x,q.y),0.);}\n`
}
const rect=name=>prints[name].map((v,i)=>glsl(v/(i%2?sheet.h:sheet.w))).join(',')
const common=lighting+`
  uniform sampler2D prints;
  uniform float power[8];
  uniform float frost,heat;
  varying vec3 wp,N,dye,at;
  varying vec2 st;
  varying float made,piece;
  ${doors.map((d,i)=>shapeCode('leaf'+i,d,i?.05:.045)).join('')}
  ${panes.map((d,i)=>shapeCode('pane'+i,d,.035)).join('')}
  ${fronts.map((d,i)=>shapeCode(['grille','intake','headlamp'][i],d,.014)).join('')}
  ${shapeCode('taillamp',rears[0],.03)}
  float windscreen(vec2 q){vec2 a=vec2((.462-q.x)*1.33,max(q.y-.338,.008-q.y)*2.6)+.03;return length(max(a,0.))-.03+min(max(a.x,a.y),0.);}
  float hatch(vec2 q){vec2 a=vec2((.285-q.x)*1.1,max(.866-q.y,q.y-.984)*3.1)+.05;return length(max(a,0.))-.05+min(max(a.x,a.y),0.);}
  // The winter forest as polished metal and glass show it.
  vec3 mirrored(vec3 r){
    vec2 way=r.xz*inversesqrt(dot(r.xz,r.xz)+1e-4);
    float trunks=smoothstep(.50,.66,noise2(way*17.+vec2(r.y*.7,3.))*.62+noise2(way*43.+vec2(7.,r.y))*.38);
    float crowns=smoothstep(.36,.62,noise2(way*8.+vec2(r.y*9.,r.y*5.))*.6+noise2(way*23.+vec2(r.y*21.,r.y*13.))*.4);
    vec3 sky=mix(dayAir*1.10,daySky*1.32,smoothstep(.10,.85,r.y));
    vec3 wood=mix(dayGround*.26,dayAir,.30);
    vec3 view=mix(sky,wood,max(.86*trunks*smoothstep(.70,.10,r.y),.62*crowns*smoothstep(.98,.42,r.y)));
    return mix(dayGround*1.16,view,smoothstep(-.05,.03,r.y+.03*(noise2(way*11.)-.5)));
  }`
const surface=`
  float dice(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float haze(vec2 q){return .55*noise2(q)+.29*noise2(q*2.3+4.1)+.16*noise2(q*5.1+1.7);}
  uniform float texel;
  float soft;
  // The gap between two panels, never thinner than what the eye can hold.
  float seam(float d){float w=.0021;return (1.-smoothstep(w,w+soft,abs(d)))*min(1.,1.5*w/soft);}
  float edge(float d){return 1.-smoothstep(-soft,soft,d);}
  // A word from the sheet, u to the right and v up, both in metres.
  float word(vec4 on,vec2 q,vec2 size){
    vec2 t=q/size+.5,a=dFdx(t),b=dFdy(t);
    if(t.x<0.||t.x>1.||t.y<0.||t.y>1.)return 0.;
    vec2 s=vec2(on.x+t.x*on.z,1.-on.y-(1.-t.y)*on.w);
    return textureGrad(prints,s,a*on.zw,b*on.zw).a;
  }`
export const role=skin
function solidMaterial(uniforms,own){
  const k=skin
  return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...uniforms,...own},
    vertexShader:`
      attribute vec3 tint;
      attribute float kind,part;
      uniform mat4 joints[${count}];
      varying vec3 wp,N,dye,at;
      varying vec2 st;
      varying float made,piece;
      void main(){
        mat4 j=joints[int(part+.5)];
        vec4 p=modelMatrix*(j*vec4(position,1.));
        wp=p.xyz;at=position;dye=tint;st=uv;made=kind;piece=part;
        N=mat3(modelMatrix)*(mat3(j)*normal);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:common+surface+`
      void main(){
        int kind=int(made+.5);
        vec3 eye=cameraPosition-wp,n=normalize(N);
        float far=length(eye);
        eye/=far;soft=max(.0007,far*texel);
        vec3 real=cross(dFdx(wp),dFdy(wp));
        if(dot(real,eye)<0.)real=-real;
        bool sheetMetal=kind==${k.paint}||kind==${k.house}||kind==${k.bonnet};
        bool behind=sheetMetal&&dot(n,real)<0.;
        if(dot(n,real)<0.)n=-n;
        vec2 q=at.zy;
        float flank=abs(at.x),gap=0.,rubber=0.;
        if(kind==${k.paint}){
          if(flank>.6&&length(vec2(abs(q.x)-${glsl(axle)},q.y-${glsl(archY)}))<${glsl(archR)})discard;
          vec2 b=vec2(abs(st.x),st.y);
          if(b.x<1.4&&min(min(grille(b),intake(b)),headlamp(b))<0.)discard;
        }
        if(kind==${k.house}){
          if(st.x<.40){
            float pane=min(min(pane0(q),pane1(q)),pane2(q));
            if(pane<0.)discard;
            rubber=max(edge(pane-.013),edge(max(abs(q.x+.425)-.058,.96-q.y))*step(q.y,1.36));
          }
          float pane=min(windscreen(st),hatch(st));
          if(pane<0.)discard;
          rubber=max(rubber,edge(pane-.006));
        }
        if((kind==${k.paint}&&flank>.55)||(kind==${k.house}&&st.x<.46)){
          float d=leaf0(q);
          if(piece<.5){if(d<0.)discard;}else if(d>-.0042)discard;
          gap=seam(max(leaf1(q),${glsl(archR+.045)}-length(q-vec2(${glsl(-axle)},${glsl(archY)}))));
        }
        vec3 base=dye,glow=vec3(0.);
        float shine=.5,rough=.9,metal=0.,snow=0.,dirt=0.,foil=0.,ao=1.;
        float near=1.-smoothstep(4.,14.,far);
        if(behind){
          // The lining of the roof and the back of the sheets.
          base=vec3(.085,.088,.095);shine=.03;
        }else if(sheetMetal||kind==${k.gloss}){
          bool ours=dye.b>.6;
          rough=.96;
          if(ours){
            float flake=noise2(at.xy*900.+at.z*700.);
            base*=.95+.07*max(0.,dot(n,eye))+.035*(flake-.5)*near;
          }else shine=.7;
          if(kind==${k.paint}){
            float b=${glsl(half)}-abs(st.x);
            // Livery: a broad blue band, a narrow one that glows in the dark.
            float along=edge(q.x-1.90-.75*(q.y-.58))*edge(.60+.5*(q.y-.5)-b);
            float blue=along*edge(abs(q.y-.580)-.104),lime=along*edge(abs(q.y-.424)-.030);
            vec3 cobalt=vec3(.030,.120,.440),signal=vec3(.86,.93,.10);
            float s=sign(at.x);
            float script=word(vec4(${rect('word')}),vec2(-s*(q.x-.115),q.y-.580),vec2(.880,.150))+word(vec4(${rect('number')}),vec2(-s*(q.x+.790),q.y-.580),vec2(.270,.150));
            float small=word(vec4(${rect('motto')}),vec2(-s*(q.x+.812),q.y-.757),vec2(.640,.050));
            base=mix(base,cobalt,max(blue,small*step(flank,2.)));base=mix(base,signal,lime);
            base=mix(base,vec3(.93,.95,.97),script*blue);
            float name=0.;
            if(b<.42)name=word(vec4(${rect('word')}),vec2(at.x*-1.,q.y-.852),vec2(.560,.088));
            base=mix(base,cobalt,name);
            foil=max(max(blue,lime),max(small,name));
            // Bare plastic along the lower edges.
            float bare=max(edge(q.y-.262)*step(.6,flank),0.);
            base=mix(base,vec3(.040,.042,.046),bare);shine=mix(shine,.12,bare);
            // Bumpers, tailgate, filler flap.
            gap=max(gap,seam(max(abs(q.y-.602)-.0,b-1.28)*step(b,1.28)+step(1.28,b)));
            gap=max(gap,seam(max(abs(b-.665-.10*(q.y-.6))-.0,.602-q.y)+0.));
            if(b>3.9)gap=max(gap,seam((q.y-.742+.30*(abs(st.x)-1.10))*step(1.08,abs(st.x))+step(abs(st.x),1.08)));
            if(at.x<0.){vec2 f=abs(q-vec2(-1.600,.815))-.062;gap=max(gap,seam(length(max(f,0.))+min(max(f.x,f.y),0.)-.024));}
          }else if(kind==${k.bonnet}){
            base=mix(base,vec3(.030,.120,.440),word(vec4(${rect('word')}),vec2(at.x,1.52-at.z),vec2(.820,.180)));
            foil=step(base.r,.4);
            gap=max(seam((st.x-.016)*.8),seam((st.y-.020)*1.1));
            // Two soft creases run towards the lamps.
            float crease=at.x*at.x-.0;
            ao*=1.;
          }
          base=mix(base,vec3(.022,.023,.026),rubber);foil*=1.-rubber;
          base*=1.-.93*gap;shine*=1.-gap;
          // Salt and slush of a December road, thickest behind the wheels.
          float fans=exp(-pow((abs(q.x+.62)-1.26)/.30,2.));
          float muck=haze(q*vec2(3.1,5.3)+3.)*.62+noise2(q*vec2(41.,17.))*.24+noise2(q*150.)*.14;
          if(flank>.55||kind==${k.paint})dirt=smoothstep(.30,.86,muck*.72+1.02*smoothstep(.76,.17,at.y)-.18+.34*fans*smoothstep(.95,.35,at.y));
          float crust=smoothstep(.60,.72,muck*.8+.55*smoothstep(.42,.20,at.y));
          base=mix(base,vec3(.47,.455,.435),dirt*.62);base=mix(base,vec3(.80,.83,.87),crust*.85*step(at.y,.6));
          shine*=1.-.85*max(dirt,crust);rough=mix(rough,.2,dirt);
          // Fresh snow. The engine keeps the middle of the bonnet free.
          float warm=kind==${k.bonnet}?heat*exp(-dot(vec2(at.x/.62,(at.z-1.42)/.46),vec2(at.x/.62,(at.z-1.42)/.46))):0.;
          float lie=haze(at.xz*4.3+at.y*3.)*.62+noise2(at.xz*37.+at.y*21.)*.38;
          snow=smoothstep(.56,.74,n.y*.52+.44*lie+(kind==${k.bonnet}?.05+.30*smoothstep(1.10,.92,at.z)+.12*smoothstep(.45,.72,flank):-.10)-.55*warm)*smoothstep(.35,.8,n.y);
          float drops=smoothstep(.72,.80,noise2(at.xz*230.+at.y*90.))*warm*near;
          base*=1.-.10*drops;
        }else if(kind==${k.plastic}){
          base*=.80+.42*noise2(at.xy*310.+at.z*270.);shine=.10;rough=.4;
          float slush=smoothstep(.55,.80,haze(at.zy*vec2(6.,9.))+.5*smoothstep(.45,.16,at.y)-.25)*step(at.y,.75)*step(.45,max(flank,abs(at.z)-1.5));
          base=mix(base,vec3(.55,.56,.58),.75*slush);
          snow=.85*smoothstep(.62,.80,.62*n.y+.42*haze(at.xz*9.+3.))*step(.955,at.y)*step(.80,at.z);
        }else if(kind==${k.rubber}){
          shine=.06;rough=.3;
          if(piece>2.5&&piece<6.5){
            // Winter tyres: blocks with sipes, snow pressed into the gaps.
            float k=st.y*12.,turn=st.x*72.,tread=smoothstep(3.15,3.45,k)*(1.-smoothstep(8.55,8.85,k));
            float mid=abs(k-6.),groove=max(1.-smoothstep(.10,.16,abs(mid-.95)),1.-smoothstep(.08,.14,mid));
            float slant=turn+1.4*abs(k-6.)*(k>6.?1.:-1.),block=abs(fract(slant)-.5);
            groove=max(groove,smoothstep(.36,.42,block));
            float sipe=1.-smoothstep(.05,.11,abs(fract(slant*4.+.6*sin(k*9.))-.5));
            base*=1.-tread*(.62*groove+.35*sipe*near);
            float pack=tread*groove*smoothstep(.30,.55,noise2(vec2(turn*.7,k*2.3)));
            float wall=(1.-tread)*smoothstep(.62,.80,haze(vec2(turn*.55,k*1.7)));
            base=mix(base,vec3(.80,.83,.87),max(.92*pack,.55*wall));
            base*=1.+.35*(1.-tread)*(1.-smoothstep(.02,.05,abs(fract(k*1.6)-.5)))*near;
          }
        }else if(kind==${k.alloy}){
          float dust=haze(at.zy*21.);
          base*=.86+.20*noise2(at.zy*vec2(160.,23.));shine=.62;rough=.7;metal=.75;
          if(piece>2.5&&piece<6.5){dirt=smoothstep(.40,.86,dust);base=mix(base,vec3(.36,.35,.335),dirt*.70);snow=0.;base=mix(base,vec3(.82,.85,.89),smoothstep(.66,.76,haze(at.zy*13.+7.)));shine*=1.-.7*dirt;}
        }else if(kind==${k.chrome}){shine=.95;metal=.92;rough=.97;}
        else if(kind==${k.lamp}){
          int i=int(st.x+.5);
          float p=power[i];
          glow=dye*p;base=i==7?dye*.45:mix(vec3(.62,.65,.69),dye*.5,.35);shine=.8;metal=.3;
        }else if(kind==${k.cloth}){
          base*=.72+.55*noise2(at.xy*430.+at.z*390.);shine=0.;
          float stitch=1.-smoothstep(.0012,.0024,abs(abs(at.x)-.135-.20*step(.25,flank))-.0);
          base*=1.-.3*stitch*near;
        }else if(kind==${k.snow}){base=freshSnow;shine=0.;snow=1.;}
        else if(kind==${k.print}||kind==${k.screen}){
          vec4 ink=textureGrad(prints,st,dFdx(st),dFdy(st));
          if(kind==${k.screen}){base=vec3(.012);glow=ink.rgb*(.28+.75*power[6]);shine=.35;}
          else{base=ink.rgb*.90;foil=1.;dirt=smoothstep(.52,.84,haze(at.xy*vec2(9.,13.)));base=mix(base,vec3(.44,.43,.41),dirt*.45);shine=.25;}
        }else if(kind==${k.mesh}){
          vec2 g=abs(fract(vec2(st.x,st.y)+vec2(.5*mod(floor(st.y),2.),0.))-.5);
          base=mix(vec3(.010),vec3(.060,.062,.068),step(.36,max(g.x,g.y)));shine=.1;
        }else if(kind==${k.tail}){
          vec2 b=vec2(abs(st.x),st.y);
          float d=at.y<.5?-.02:taillamp(b);
          if(d>.001)discard;
          // Red glass over a grid of prisms, a bent line of light inside.
          vec2 g=abs(fract(vec2(b.x,b.y)/.0075)-.5);
          float grid=max(g.x,g.y);
          base*=.62+.75*smoothstep(.30,.48,grid)*near+.25*(1.-near);
          float bow=max(edge(abs(d+.022)-.006)*step(b.y,.905),0.);
          float back=edge(max(abs(b.x-.500)-.070,abs(b.y-.800)-.017));
          base=mix(base,vec3(.70,.72,.75)*(.55+.5*smoothstep(.2,.45,grid)),back);
          base=mix(base,vec3(.55,.05,.05),bow);
          glow=vec3(1.45,.055,.035)*(bow*power[2]*1.3+(1.-back)*(power[2]*.10+power[3]*(.55+.5*smoothstep(.2,.45,grid))))+vec3(1.3,1.32,1.4)*back*power[4];
          if(at.y<.5)glow=vec3(0.);
          base*=edge(d+.004)*.6+.4;shine=.9;foil=.7;
        }else if(kind==${k.bar}){
          int i=at.x>0.?0:1;
          vec2 beam=i==0?beams.xy:beams.zw,to=normalize(eye.xz),out_=normalize(n.xz+1e-4);
          float ribs=smoothstep(.30,.44,abs(fract(at.x/.047)-.5)),turn=max(0.,dot(out_,beam)),seen=max(0.,dot(to,beam));
          base=dye*(.75+.5*ribs);
          float on=power[5];
          glow=vec3(.05,.28,1.55)*on*(.16+.10*ribs+1.5*pow(turn,5.)*(.4+.6*ribs)+3.6*pow(seen,26.)*smoothstep(-.35,.5,dot(n.xz,to)));
          glow+=vec3(.6,.9,1.3)*on*pow(seen,60.)*.9*smoothstep(-.2,.6,dot(n.xz,to));
          shine=.9;snow=smoothstep(.66,.82,n.y*.7+.35*haze(at.xz*11.))*.0;
        }
        if(kind!=${k.snow})base=mix(base,freshSnow,snow);
        else{
          vec3 way=vec3(noise2(at.xz*29.+vec2(.2,0.))-noise2(at.xz*29.-vec2(.2,0.)),0.,noise2(at.xz*29.+vec2(0.,.2))-noise2(at.xz*29.-vec2(0.,.2)));
          n=normalize(n-way*.55-.35*(vec3(noise2(at.xz*140.),.5,noise2(at.zx*140.+9.))-.5));
        }
        shine*=1.-snow;metal*=1.-snow;
        // Little light under the car, inside it and between the wheels.
        bool cabin=(kind==${k.cloth}||kind==${k.plastic}||kind==${k.screen}||kind==${k.alloy}||kind==${k.gloss})&&flank<.80&&at.y>.28&&at.y<1.43&&at.z<1.02&&at.z>-2.05&&piece!=${glsl(joint.wipers)}&&piece!=${glsl(joint.wipers+1)};
        ao=mix(.68,1.,smoothstep(-.7,.4,n.y));
        ao*=mix(.42,1.,smoothstep(.10,.55,at.y+.10*step(.80,flank)));
        if(behind)ao*=.5;
        if(cabin)ao*=mix(.22,.62,smoothstep(.45,1.15,at.y));
        if(kind==${k.plastic}&&length(vec2(abs(q.x)-${glsl(axle)},q.y-${glsl(archY)}))<${glsl(archR+.01)}&&flank<.895&&at.y<.72)ao*=.22;
        float sun=cabin||behind?0.:sunAt(wp,n);
        vec3 c=lambert(base*(1.-.55*metal),n,sun,ao,kind==${k.snow}?.16:0.);
        vec3 r=reflect(-eye,n);
        float f=.045+.955*pow(1.-max(0.,dot(n,eye)),5.);
        f=mix(f,1.,metal*.75)*shine;
        vec3 shown=mirrored(r)*mix(vec3(1.),base*1.35,metal);
        if(cabin)shown*=.12;
        c=mix(c,shown*mix(.55,1.,ao),clamp(f*(rough>.8?1.:.7),0.,1.));
        c+=daySun*sun*shine*mix(vec3(1.),base,metal)*(pow(max(0.,dot(r,sunVector)),mix(12.,220.,rough))*mix(.15,1.25,rough)+.10*pow(max(0.,dot(r,sunVector)),9.));
        // Foil throws the light of a head torch straight back.
        if(lamp.w>0.)c+=foil*(1.-dirt*.6)*base*lamp.w*1.5*smoothstep(.86,.985,-dot(eye,lamp.xyz))/(1.+.02*far*far);
        if(cabin)c+=base*vec3(1.,.82,.58)*power[6]*2.1*(.35+.65*max(0.,n.y))/(1.+1.6*dot(at-vec3(0.,1.42,.1),at-vec3(0.,1.42,.1)));
        c=exposed(c+glow,wp);
        gl_FragColor=vec4(pow(max(vec3(0.),c),vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`})
}

function glassMaterial(uniforms,own){
  return new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{...uniforms,...own},
    blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    vertexShader:`
      attribute vec3 tint;
      attribute float kind,part;
      uniform mat4 joints[${count}];
      varying vec3 wp,N,dye,at;
      varying vec2 st;
      varying float made,piece;
      void main(){
        mat4 j=joints[int(part+.5)];
        vec4 p=modelMatrix*(j*vec4(position,1.));
        wp=p.xyz;at=position;dye=tint;st=uv;made=kind;piece=part;
        N=mat3(modelMatrix)*(mat3(j)*normal);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:common+surface+`
      uniform vec4 pivots;
      void main(){
        int kind=int(made+.5);
        vec3 eye=cameraPosition-wp,n=normalize(N);
        float far=length(eye);
        eye/=far;soft=max(.0007,far*texel);
        float outer=dot(n,eye)<0.?0.:1.;
        if(outer<.5)n=-n;
        vec2 q=at.zy;
        float d,dark=.42,black=0.,ice=0.;
        vec3 tone=vec3(.030,.040,.044);
        vec2 sheet=kind==0?at.zy:vec2(at.x,at.y*1.25);
        float crystal=.5*noise2(sheet*27.+3.)+.3*noise2(sheet*76.)+.2*noise2(sheet*230.);
        if(kind==0){
          int i=int(dye.r+.5);
          d=i==0?pane0(q):i==1?pane1(q):pane2(q);
          if(d>.012)discard;
          dark=i==0?.46:.80;black=edge(-.004-d);
          ice=smoothstep(.40,.95,crystal+.75*smoothstep(-.17,.0,d)-.34)*.62;
        }else if(kind==1){
          d=windscreen(st);
          if(d>.012)discard;
          dark=.34;black=edge(-.030-d);
          vec2 g=vec2(at.x,(at.y-.958)/.494);
          float a=length(g-pivots.xy),b=length(g-pivots.zw);
          float wiped=max(edge(abs(a-.35)-.262)*step(g.x,pivots.x+.05),edge(abs(b-.32)-.222)*step(g.x,pivots.z+.05));
          float rim=smoothstep(.10,.0,min(abs(abs(a-.35)-.262),abs(abs(b-.32)-.222)))*(1.-wiped);
          ice=(1.-wiped)*smoothstep(.10,.46,crystal+.30*rim+.42*smoothstep(-.20,.0,d)-.06)*.93+wiped*.05*crystal;
          ice=max(ice,smoothstep(.50,.62,crystal*.5+1.3*smoothstep(.985,.955,at.y)));
        }else if(kind==2){
          d=hatch(st);
          if(d>.012)discard;
          dark=.80;black=max(edge(-.026-d),.55*(1.-smoothstep(.0008,.0008+soft,abs(fract(at.y/.031)-.5)*.031))*step(d,-.06));
          ice=smoothstep(.44,.86,crystal+.72*smoothstep(-.17,.02,d)-.20)*.85;
        }else{
          vec2 b=vec2(abs(st.x),st.y);
          d=headlamp(b);
          if(d>.0008)discard;
          dark=.05;black=.7*edge(-.004-d);ice=.40*smoothstep(.50,.80,crystal+.30*smoothstep(-.05,.0,d));tone=vec3(.4,.42,.45);
        }
        ice*=frost;
        float sun=sunAt(wp,n),f=.055+.945*pow(1.-max(0.,dot(n,eye)),5.);
        if(outer<.5)f*=.35;
        vec3 r=reflect(-eye,n);
        vec3 shown=mirrored(r)+daySun*sun*1.4*pow(max(0.,dot(r,sunVector)),420.);
        vec3 body=mix(mix(tone*(daySky+.2),vec3(.012,.013,.015),black),lambert(vec3(.86,.90,.95),n,sun,.9,.25),ice);
        float a=max(max(dark,black),ice);
        f*=1.-ice;
        float all_=a+f*(1.-a);
        vec3 c=exposed((body*a*(1.-f)+shown*f)/max(.001,all_),wp);
        gl_FragColor=vec4(pow(max(vec3(0.),c),vec3(2.2))*all_,all_);
        #include <colorspace_fragment>
      }`})
}

// --- Glare ------------------------------------------------------------------
// Halos around the lamps, headlight beams and the two blue beams in the frosty
// air. All of it adds light and is one draw call.
function glareGeometry(){
  const pos=[],nor=[],uv=[],tint=[],spec=[],index=[]
  const point=(p,n,u,v,c,s)=>{pos.push(...p);nor.push(...n);uv.push(u,v);tint.push(...c);spec.push(...s);return pos.length/3-1}
  // spec: what it is, its switch, its size.
  const halo=(p,n,c,power,size)=>{const k=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>point(p,n,u,v,c,[0,power,size]));index.push(k[0],k[1],k[2],k[0],k[2],k[3])}
  const beam=(p,c,power,kind,{len,wide,high,rows=5,sides=mobile?10:18})=>{
    const first=pos.length/3
    for(let i=0;i<=rows;i++){
      const t=(i/rows)**1.6,l=t*len
      for(let j=0;j<=sides;j++){
        const a=j/sides*TAU,x=(.045+wide*l)*cos(a),y=(.045+high*l)*sin(a)
        point([p[0]+(kind===2?x:x),p[1]+y-(kind===1?.045*l:0),p[2]+l],[cos(a)*high,sin(a)*wide,-wide*high],t,l,c,[kind,power,p[0]])
        if(i&&j){const k=first+i*(sides+1)+j;index.push(k-sides-2,k-sides-1,k-1,k-sides-1,k,k-1)}
      }
    }
  }
  const on=(a,y)=>lower(a,y).addScaledVector(outward(a),.02).toArray()
  for(const k of [1,-1]){
    halo(on(k*.615,.688),[k*.05,0,1],[1,.94,.82],0,1.15);halo(on(k*.800,.716),[k*.14,0,1],[1,.95,.86],0,.70)
    halo(on(k*.86,.700),[k*.30,0,1],[.86,.93,1],1,.20)
    halo(on(k*(half-.74),.85),[k*.25,0,-1],[1,.10,.05],2,.34)
    halo(on(k*(half-.66),.86),[k*.2,0,-1],[1,.08,.04],3,.62)
    halo([k*.355,1.545,eyes.bar[2]],[0,0,0],[.07,.33,1.5],5,1.25)
    beam([k*.63,.700,2.10],[1,.95,.86],0,1,{len:11,wide:.17,high:.085})
    beam([k*.355,1.545,eyes.bar[2]],[.06,.30,1.45],5,2,{len:6,wide:.13,high:.10,rows:4})
  }
  halo([0,1.402,-2.24],[0,0,-1],[1,.08,.04],3,.30)
  const g=new T.BufferGeometry()
  for(const [name,list,n] of [['position',pos,3],['normal',nor,3],['uv',uv,2],['tint',tint,3],['spec',spec,3]])g.setAttribute(name,new T.Float32BufferAttribute(list,n))
  g.setIndex(index)
  return g
}
function glareMaterial(uniforms,power){
  const {beams,dusk}=uniforms
  return new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{beams,dusk,power},
    blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,
    vertexShader:`
      attribute vec3 tint,spec;
      uniform float power[8];
      uniform vec4 beams;
      varying vec3 dye,wp,N;
      varying vec2 st;
      varying float made,on;
      void main(){
        made=spec.x;st=uv;dye=tint;N=vec3(0.);
        on=power[int(spec.y+.5)];
        vec3 p=(modelMatrix*vec4(position,1.)).xyz;
        if(made<.5){
          vec3 eye=cameraPosition-p,way=mat3(modelMatrix)*normal;
          float far=length(eye),seen;
          eye/=far;
          if(spec.y>4.5){
            vec2 to=normalize(eye.xz);
            seen=.20+1.9*pow(max(0.,dot(to,position.x>0.?beams.xy:beams.zw)),22.);
          }else{
            seen=max(0.,dot(way,eye)/length(way));
            seen=spec.y<.5?.12*seen+1.5*pow(seen,7.)+1.3*pow(seen,60.):smoothstep(0.,.5,seen);
          }
          on*=seen*exp(-.012*far);
          vec3 side=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
          p+=eye*min(.22,.3*far)+(side*uv.x+up*uv.y)*spec.z*(.55+.045*far)*(spec.y>4.5?.6+.4*min(1.5,seen):1.);
        }else if(made>1.5){
          // The blue ones turn on their own, whichever way the car looks.
          vec3 c=(modelMatrix*vec4(spec.z,${glsl(eyes.bar[1])},${glsl(eyes.bar[2])},1.)).xyz;
          vec2 d=spec.z>0.?beams.xy:beams.zw;
          vec3 q=position-vec3(spec.z,${glsl(eyes.bar[1])},${glsl(eyes.bar[2])});
          p=c+vec3(d.x,0.,d.y)*q.z+vec3(d.y,0.,-d.x)*q.x+vec3(0.,q.y,0.);
          N=vec3(d.x,0.,d.y)*normal.z+vec3(d.y,0.,-d.x)*normal.x+vec3(0.,normal.y,0.);
        }else N=mat3(modelMatrix)*normal;
        wp=p;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        if(on<.004)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`
      uniform float dusk;
      varying vec3 dye,wp,N;
      varying vec2 st;
      varying float made,on;
      void main(){
        float a;
        if(made<.5){
          float r=dot(st,st);
          if(r>1.)discard;
          a=(.80*exp(-r*26.)+.26*exp(-r*5.5)+.10*exp(-abs(st.y)*34.)*(1.-abs(st.x)))*(1.-r)*mix(.42,1.,dusk);
        }else{
          vec3 eye=normalize(cameraPosition-wp);
          a=pow(abs(dot(normalize(N),eye)),1.7);
          a*=made<1.5?.115*exp(-.27*st.y)*(1.-st.x)*smoothstep(0.,.25,st.y):.17*exp(-.38*st.y)*(1.-st.x);
          a*=mix(.10,1.,dusk);
        }
        gl_FragColor=vec4(pow(max(vec3(0.),dye*a*on),vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`})
}

// --- The car ----------------------------------------------------------------
const still=o=>{o.raycast=()=>{};o.frustumCulled=false;o.matrixAutoUpdate=false;return o}
// The dark place under the car: a soft rectangle laid on the snow.
function underside(){
  const g=new T.PlaneGeometry(1,1,mobile?6:10,mobile?10:18).rotateX(-PI/2),p=g.attributes.position,rest=p.array.slice(),strength={value:1}
  const wide=1.25,long=2.75,mid=-.095
  const m=still(new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-6,uniforms:{strength},
    vertexShader:`varying vec2 q;void main(){q=(uv-.5)*vec2(${glsl(2*wide)},${glsl(2*long)});gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 q;uniform float strength;void main(){vec2 d=abs(q)-vec2(.62,2.02);float r=length(max(d,0.))+min(max(d.x,d.y),0.);float a=1.-smoothstep(-.42,.62,r);gl_FragColor=vec4(.010,.013,.021,strength*.86*a);}`})))
  m.renderOrder=1
  return {mesh:m,strength,lay(x,z,yaw,level){
    const s=sin(yaw),c=cos(yaw)
    for(let i=0;i<p.count;i++){const a=2*wide*rest[3*i],b=2*long*rest[3*i+2]+mid,X=x+a*c+b*s,Z=z-a*s+b*c;p.setXYZ(i,X,level(X,Z)+.014,Z)}
    p.needsUpdate=true
  }}
}

// What the light of the car can be switched to. The names follow the numbers
// that the lamps carry in their uv.
const switches=['head','day','tail','brake','back','blue','cabin','hazard']
const ease=(v,to,dt,speed)=>v+(to-v)*(1-exp(-speed*dt))

export function patrolCar({uniforms,parent,trees=[]}){
  const {solid,glass,count:size}=patrolGeometry(),root=new T.Group(),joints=Array.from({length:count},()=>new T.Matrix4()),power=new Float32Array(8)
  const own={prints:{value:lettering()},joints:{value:joints},power:{value:power},frost:{value:1},heat:{value:1},texel:{value:.00085},
    pivots:{value:new T.Vector4(wipers[0].x,(wipers[0].base.y-.958)/.494,wipers[1].x,(wipers[1].base.y-.958)/.494)}}
  const body=still(new T.Mesh(solid,solidMaterial(uniforms,own))),panes=still(new T.Mesh(glass,glassMaterial(uniforms,own)))
  const glare=still(new T.Mesh(glareGeometry(),glareMaterial(uniforms,own.power))),shade=underside()
  panes.renderOrder=3;glare.renderOrder=6
  root.add(body,panes,glare);root.matrixAutoUpdate=false
  parent.add(root,shade.mesh)
  const f=V(),l=V(),u=V(),o=V(),m=new T.Matrix4(),k=new T.Matrix4(),sway=joints[0],one=V(1,1,1),zero=V()
  const normals=wipers.map(p=>onGlass(p.x-.05,.03).sub(onGlass(p.x+.05,.03)).cross(onGlass(p.x,.09).sub(onGlass(p.x,.01))).normalize()).map(n=>n.z<0?n.negate():n)
  const hinges=[1,-1].map(side=>({side,c:V(side*.872,0,.702),axis:V(-side*.035,1,-.02).normalize()}))
  const column=V(0,sin(helm.tilt),-cos(helm.tilt)),up=V(0,1,0),left=V(1,0,0)
  const near=uniforms.posts.value,far=new Float32Array(near.length),wheelAt=[[1,axle],[-1,axle],[1,-axle],[-1,-axle]].map(([a,z])=>V(a*chassis.track,chassis.wheel,z)),under=[0,0,0,0]
  let sorted=1e9,sortedZ=1e9,level=()=>0
  // Turn round an axis through a point.
  const about=(out,c,axis,a)=>out.makeRotationAxis(axis,a).setPosition(o.copy(c).sub(u.copy(c).applyMatrix4(out)))
  const car={
    root,size,x:0,z:0,y:0,yaw:0,steer:0,rolled:0,force:0,lean:0,wiping:false,running:false,
    // Doors: where they should be and where they are, 0 shut and 1 open.
    want:[0,0],doors:[0,0],pace:[0,0],lights:{head:0,day:0,tail:0,brake:0,back:0,blue:0,cabin:0,hazard:0},time:0,sweep:0,dive:0,tilt:0,sag:0,shake:0,
    get shown(){return root.visible},
    show(on){
      root.visible=shade.mesh.visible=on
      if(!on){uniforms.beacon.value.w=0;uniforms.headlight.value.z=0;sorted=1e9}
    },
    on(height){level=height},
    // From car coordinates to the world, without the springs.
    point(x,y,z,out=V()){return out.set(x,y,z).applyMatrix4(root.matrix)},
    // The front axle stands at x, z.
    put(x,z,yaw,steer=0){
      const s=sin(yaw),c=cos(yaw)
      car.x=x-s*axle;car.z=z-c*axle;car.yaw=yaw;car.steer=steer
      wheelAt.forEach((w,i)=>under[i]=level(car.x+w.z*s+w.x*c,car.z+w.z*c-w.x*s))
      const [a,b,d,e]=under
      f.set(s*chassis.base,(a+b-d-e)/2,c*chassis.base).normalize()
      l.set(c*2*chassis.track,(a-b+d-e)/2,-s*2*chassis.track);l.addScaledVector(f,-l.dot(f)).normalize()
      u.crossVectors(f,l)
      car.y=(a+b+d+e)/4-.028
      root.matrix.makeBasis(l,u,f).setPosition(car.x,car.y,car.z);root.matrixWorldNeedsUpdate=true
      shade.lay(car.x,car.z,yaw,level)
    },
    // Metres rolled since the last frame, forwards or back.
    roll(d){car.rolled+=d/chassis.wheel},
    step(dt){
      const t=car.time+=dt,{lights}=car
      // Springs: the nose dips under the brakes and lifts when it pulls away.
      car.dive=ease(car.dive,clamp(-car.force*.0075,-.026,.034),dt,5.5)
      car.tilt=ease(car.tilt,clamp(car.lean*.010,-.03,.03),dt,4)
      const busy=abs(car.pace[0])+abs(car.pace[1]),idle=car.running?1:0
      car.shake=ease(car.shake,car.bumpy?1:0,dt,3)
      const bump=car.shake*(.011*sin(car.rolled*2.3)+.007*sin(car.rolled*5.1+1)),buzz=idle*.0007*sin(t*77)
      k.makeRotationX(car.dive+car.shake*.006*sin(car.rolled*3.1+2)).setPosition(0,.35,0)
      m.makeRotationZ(car.tilt+car.shake*.008*sin(car.rolled*1.7)+buzz*.6).setPosition(0,-.35+bump+buzz-car.sag,0)
      sway.multiplyMatrices(k,m)
      hinges.forEach(({side,c,axis},i)=>{
        // A shove, a swing and a stop. Shut doors do not creep.
        const to=car.want[i],v=car.doors[i]
        if(to!==v||car.pace[i]){
          const pull=(to-v)*(to>v?22:34)-car.pace[i]*(to>v?6.4:4.2)
          car.pace[i]+=pull*dt;car.doors[i]=v+car.pace[i]*dt
          if(car.doors[i]<=0&&to===0){car.doors[i]=0;car.pace[i]=0;car.onShut?.(i)}
          else if(abs(car.pace[i])<.004&&abs(to-car.doors[i])<.003){car.doors[i]=to;car.pace[i]=0}
        }
        joints[1+i].multiplyMatrices(sway,about(k,c,axis,-side*1.13*car.doors[i]))
      })
      wheelAt.forEach((c,i)=>{
        k.makeRotationX(car.rolled%TAU)
        if(i<2)k.premultiply(m.makeRotationY(car.steer))
        joints[3+i].copy(k.setPosition(o.copy(c).sub(u.copy(c).applyMatrix4(k))))
      })
      joints[7].multiplyMatrices(sway,about(k,helm.c,column,-car.steer*11))
      if(car.wiping||car.sweep%1){const next=car.sweep+dt*.92;car.sweep=!car.wiping&&floor(next)>floor(car.sweep)?0:next}
      const swing=(.5-.5*cos(car.sweep*TAU))
      wipers.forEach((w,i)=>joints[8+i].multiplyMatrices(sway,about(k,w.base,normals[i],-swing*(i?1.42:1.50))))
      const blink=car.time*1.45%1<.5?1:0
      switches.forEach((name,i)=>{const to=lights[name]*(i===7?blink:1);power[i]=ease(power[i],to,dt,i===5?4:i===7?30:14);if(power[i]<.002)power[i]=0})
      // The beacons and the headlights light up the forest.
      const {beacon,beams,headlight}=uniforms,a=t*11.4,b=-t*10.3+1.4
      if(root.visible&&(power[5]>0||power[0]>0)){
        car.point(0,1.62,eyes.bar[2],o)
        beacon.value.set(o.x,o.y,o.z,max(.0001,power[5]*car.glow))
        beams.value.set(sin(a),cos(a),sin(b),cos(b))
        headlight.value.set(sin(car.yaw),cos(car.yaw),power[0]*car.glow,0)
        if(hypot(car.x-sorted,car.z-sortedZ)>.6)shadows()
      }else{beacon.value.w=0;headlight.value.z=0}
    },
    // By day both drown in the daylight.
    glow:1,
    dispose(){for(const o of [body,panes,glare,shade.mesh]){o.geometry.dispose();o.material.dispose();o.removeFromParent()}own.prints.value.dispose();root.removeFromParent()}
  }
  // The nearest trunks in front of the car or beside it.
  function shadows(){
    sorted=car.x;sortedZ=car.z
    let n=0
    far.fill(1e9)
    for(const p of trees){
      if(p.gone)continue
      const d=hypot(p.x-car.x,p.z-car.z)-p.r*3
      if(d>26||d>far[near.length-1])continue
      let i=min(n,near.length-1)
      while(i>0&&far[i-1]>d){far[i]=far[i-1];near[i].copy(near[i-1]);i--}
      far[i]=d;near[i].set(p.x,p.z,p.r);n=min(n+1,near.length)
    }
    for(;n<near.length;n++)near[n].set(1e3,1e3,0)
  }
  car.put(0,0,0);car.step(.016);car.show(false)
  return car
}
