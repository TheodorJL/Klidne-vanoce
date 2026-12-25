import {carve,clamp,egg,join,len,limb,lumps,meet,mix,sculpt,slab,smooth} from './sculpt.js'

// Clean old bones. Everything here is measured in centimetres on a grown man
// of middle height: x to his left, y up, z the way he looks.
const {min,max,abs,sqrt,sin,cos,atan2,PI,exp,hypot,pow}=Math

// --- Skull ------------------------------------------------------------------
// The origin lies between the ears, on the level of the lower rim of the eyes.
const crowns=[.86,.67,.77,.70,.68,1.02,.94]
function arch(wide,deep,from){
  // Teeth stand on a curve. Their middles and edges as angles on it.
  const at=a=>[wide*sin(a),from+deep*cos(a)],list=[];let a=0,left=crowns[0]/2,edge=0
  const go=s=>{let done=0;while(done<s){const p=at(a),q=at(a+=.004);done+=hypot(p[0]-q[0],p[1]-q[1])}return a}
  a=0
  for(const w of crowns){const from=a;go(w/2);const mid=a;go(w/2);list.push({w,from,mid,to:a})}
  return {at,list,wide,deep,from}
}
const upperArch=arch(2.95,4.45,4.35),lowerArch=arch(2.78,4.25,4.25)
// Distance to the nearest tooth of an arch. up is +1 for the lower jaw.
function teeth(x,y,z,{wide,deep,from,list},root,up){
  const s=x<0?-1:1,a=atan2(abs(x)/wide,(z-from)/deep)
  if(a>1.75)return {d:9,wave:0}
  let i=0;while(i<6&&a>list[i].to)i++
  const t=list[i],[u,v]=[wide*sin(t.mid),from+deep*cos(t.mid)],l=hypot(cos(t.mid)*wide,sin(t.mid)*deep),tx=cos(t.mid)*wide/l,tz=-sin(t.mid)*deep/l
  const dx=abs(x)-u,dz=z-v,along=dx*tx+dz*tz,out=dx*-tz+dz*tx
  const big=i>4,tall=i<2?.98:i===2?1.05:i<5?.82:.70,h=(y-root)*up,taper=h/tall
  const thick=big?.50:i>2?.40:.30-.12*clamp(taper,0,1),wide_=t.w*.496*(big?.96:mix(.84,1,smooth(taper,0,.75)))
  const chew=big||i>2?.07*cos(along/t.w*PI*4)*cos(out*5):i===2?-.16*abs(along)/t.w*2:0
  const d=slab(along,h-tall*.45+.1,out-(big?-.05:.02),wide_,tall*.55+.1+chew,thick,.16)
  return {d,wave:cos(along/t.w*2*PI)}
}
export function skullField(x,y,z){
  const s=abs(x)
  // Vault.
  let d=egg(x,y-4.9,z+.7,7.05,7.2,8.6)
  d=join(d,egg(x,y-5.5,z-3.4,5.4,4.9,5.35),2)
  d=join(d,egg(x,y-2.5,z+5.4,4.9,4.1,4.0),2)
  d=join(d,egg(s-3.3,y-6.9,z+1.7,3.85,3.9,4.9),1.6)
  d=join(d,egg(x,y-.6,z+3.7,4.3,2.7,3.7),1.8)
  d=meet(d,-2.2-y-.30*(z+1.5),1.6)
  // The hollow of the temple lets the cheekbone stand free.
  d=carve(d,egg(s-7.15,y-1.5,z-4.1,1.70,3.4,2.5),1.3)
  // Behind the ear, and the ear itself.
  d=join(d,limb(s,y,z*.8,[5.35,.6,-1.25],[4.95,-2.3,-.85],1.05,.42),1.1)
  // Upper jaw.
  const rise=smooth(y,-4.9,-1.5)
  let face=egg(x,y+1.7,z-5.6,3.45-.5*(1-rise),3.4,3.1)
  face=join(face,egg(x,y+3.5,z-5.9,2.85,1.35,2.95),.8)
  face=join(face,limb(s,y,z,[2.3,-1.3,7.5],[4.8,-.8,6.2],.95,1.0),.9)
  // Cheekbone, its arch and the outer rim of the eye.
  face=join(face,egg(s-5.05,y+.55,z-6.05,1.0,1.15,.95),.6)
  face=join(face,limb(s,y,z,[5.15,.1,6.1],[4.95,3.0,6.15],.52,.50),.5)
  d=join(d,face,.9)
  d=join(d,limb(s,(y+.35)*.56,z,[5.4,0,5.4],[6.42,.12,3.4],.40,.31),.6)
  d=join(d,limb(s,(y+.35)*.56,z,[6.42,.12,3.4],[6.40,.22,1.6],.31,.31),.4)
  d=join(d,limb(s,(y+.35)*.56,z,[6.40,.22,1.6],[5.6,.34,.1],.31,.45),.6)
  // Brow.
  d=join(d,limb(s,y,z,[1.1,3.95,8.3],[3.1,4.25,8.0],.62,.60),.7)
  d=join(d,limb(s,y,z,[3.1,4.25,8.0],[5.0,2.9,6.5],.60,.48),.6)
  d=join(d,limb(s,y,z,[.8,4.5,8.45],[3.0,5.0,7.95],.50,.42),1.0)
  // Root of the nose.
  d=join(d,limb(s*.80,y,z,[0,3.0,8.2],[0,.75,9.25],.72,.44),.6)
  d=join(d,limb(s,y,z,[1.0,2.3,7.8],[1.65,-1.8,8.15],.50,.60),.5)
  d=join(d,egg(s-.62,y-1.3,z-8.1,.55,1.9,1.05),.5)
  // Eyes: deep funnels that turn inwards, their outer corners hang a little.
  {
    const u=s-3.22,v=y-1.78,w=z-7.5,k=-(w*.925+u*.38),U=u*.925-w*.38,p=U*.985-v*.174,q=v*.985+U*.174
    const r=mix(1,.22,clamp(k/4.1,0,1)),R=pow(pow(abs(p)/2.02,2.5)+pow(abs(q)/1.80,2.5),.4)
    const hole=max((R-r)*1.62,k-3.9)
    d=carve(d,hole,.38)
  }
  // The nose is gone, its opening looks like an upturned heart.
  d=carve(d,join(egg(s-.42,y+1.55,z-8.6,.82,.92,2.9),egg(x,y+.45,z-9.0,.66,1.10,2.6),.5),.30)
  d=min(d,max(abs(x+.05*sin(y*2))-.07,egg(x,y+.6,z-6.7,.5,2.0,1.75)))
  // Under the palate, and the big hole for the spine.
  d=carve(d,egg(x,y+5.2,z-5.0,1.95,1.75,3.1),.4)
  d=carve(d,egg(x,y+2.8,z+2.0,1.45,1.5,1.75),.4)
  d=carve(d,len(s-6.15,y+.25,z-.05)-.42,.3)
  // Roots press the bone outwards.
  const t=teeth(x,y,z,upperArch,-4.35,-1)
  if(t.d<4)d-=.055*t.wave*smooth(y,-4.6,-3.9)*(1-smooth(y,-2.9,-2.1))*smooth(z,4.5,6)
  return min(d,t.d)
}
export function jawField(x,y,z){
  const s=abs(x)
  // The body follows one curve from the chin to the corner below the ear.
  const a=min(1.62,atan2(s/4.75,(z-1.0)/6.75)),u=a/1.57,cx=4.75*sin(a),cz=1.0+6.75*cos(a),l=hypot(cos(a)*4.75,sin(a)*6.75)
  const tx=cos(a)*4.75/l,tz=-sin(a)*6.75/l,out=(s-cx)*-tz+(z-cz)*tx,along=(s-cx)*tx+(z-cz)*tz
  const mid=-8.62+.55*u*u+1.75*u**5,tall=mix(1.62,1.42,u),thick=mix(.60,.46,u),q=(y-mid)/tall
  let d=(sqrt((out/thick)**2+q*q+(along/.5)**2)-1)*thick*mix(1,1.7,min(1,abs(q)))
  // The branch that climbs to the joint, and its forward horn.
  d=join(d,egg(s-4.86-.05*(y+4),y+4.6,z-1.95,.50,3.0,1.70),.9)
  d=join(d,limb(s,y,z,[4.95,-4.2,1.2],[5.2,-.9,.75],.42,.36),.6)
  d=join(d,limb(s,y,z,[4.85,-3.6,2.7],[4.75,-.9,3.35],.36,.20),.7)
  d=carve(d,egg(s-5,y+.5,z-2.1,1.2,1.35,.85),.4)
  d=join(d,egg(s-5.2,y+.55,z-.72,.95,.42,.46),.3)
  // Chin.
  d=join(d,egg(x,y+9.55,z-7.75,1.0,.75,.70),1.1)
  d=join(d,egg(s-1.15,y+9.85,z-7.35,.85,.45,.65),1.0)
  d=carve(d,egg(x,y+8.25,z-8.95,2.2,.70,.75),1.1)
  const t=teeth(x,y,z,lowerArch,-6.75,1)
  if(t.d<4)d-=.05*t.wave*smooth(y,-8.4,-7.7)*(1-smooth(y,-7.1,-6.6))*smooth(z,4.3,5.8)
  return min(d,t.d)
}
// Old ivory, darker where dust and time have settled, teeth a little lighter.
export const ivory=(seed,tone=[.66,.60,.47])=>(x,y,z,n,shade,tooth)=>{
  const blot=lumps(x*.33+seed,y*.33,z*.33),fine=lumps(x*1.7,y*1.7+seed,z*1.7),k=(.70+.42*blot+.16*(fine-.5))*mix(.30,1,shade**1.15)
  const warm=mix(.86,1,shade)*mix(.9,1.04,blot)
  return tooth?[k*.80,k*.735,k*.57*warm]:[k*tone[0],k*tone[1]*mix(.95,1,warm),k*tone[2]*warm]
}
export function skull(h=.36,seed=1){
  const tone=ivory(seed)
  return {
    head:sculpt(skullField,[-7.6,-6.0,-10.2],[7.6,12.8,10.2],h,{dark:9,paint:(x,y,z,n,a)=>[...tone(x,y,z,n,a,y<-4.35&&z>3.5),x,z]}),
    jaw:sculpt(jawField,[-6.6,-11.8,-.8],[6.6,.8,9.8],h,{dark:9,paint:(x,y,z,n,a)=>[...tone(x,y,z,n,a,y>-6.75&&z>4.6),200,z]})
  }
}

// --- Everything that can be drawn along a line ---------------------------------
// Ribs, fingers, long bones: rings along a smooth curve. up is where the
// broad side looks. girth(t) gives half the height and half the thickness.
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=a=>{const l=len(...a)||1;return [a[0]/l,a[1]/l,a[2]/l]}
export function curve(points){
  const n=points.length-1
  if(n===1)return t=>[0,1,2].map(k=>mix(points[0][k],points[1][k],t))
  return t=>{
    const s=clamp(t,0,1)*n,i=min(n-1,Math.floor(s)),u=s-i,p=points[max(0,i-1)],a=points[i],b=points[i+1],q=points[min(n,i+2)]
    return [0,1,2].map(k=>.5*(2*a[k]+(b[k]-p[k])*u+(2*p[k]-5*a[k]+4*b[k]-q[k])*u*u+(3*a[k]-p[k]-3*b[k]+q[k])*u*u*u))
  }
}
// From afar fewer rings will do.
let spare=1
export const thrift=k=>{spare=k}
export function rod(points,girth,{rows=12,sides=8,up=[0,1,0],tint=()=>[.66,.60,.47],cap=true}={}){
  rows=max(2,Math.round(rows/spare));sides=max(4,Math.round(sides/sqrt(spare)))
  const at=curve(points),pos=[],nor=[],col=[],uv=[],index=[]
  for(let i=0;i<=rows;i++){
    const t=i/rows,c=at(t),d=unit(sub(at(min(1,t+.01)),at(max(0,t-.01)))),h=unit(sub(up,[d[0]*dot(up,d),d[1]*dot(up,d),d[2]*dot(up,d)])),w=cross(d,h)
    const [a,b]=girth(t),[a1,b1]=girth(min(1,t+.02)),lean=(a1-a+b1-b)*.5
    for(let j=0;j<=sides;j++){
      const q=j/sides*2*PI,x=cos(q),y=sin(q),n=unit([0,1,2].map(k=>h[k]*x*b+w[k]*y*a-d[k]*lean*min(a,b)*3))
      pos.push(...[0,1,2].map(k=>c[k]+h[k]*x*a+w[k]*y*b));nor.push(...n);col.push(...tint(t,q,c));uv.push(300+q,t*8)
      if(i&&j){const k=pos.length/3-1,m=k-sides-1;index.push(m-1,k-1,k,m-1,k,m)}
    }
  }
  if(cap)for(const e of [0,rows]){
    const c=at(e/rows),d=unit(sub(at(e?1:.02),at(e?.98:0))),k=pos.length/3,s=e?1:-1
    pos.push(...c);nor.push(d[0]*s,d[1]*s,d[2]*s);col.push(...tint(e/rows,0,c));uv.push(300,0)
    for(let j=0;j<sides;j++)index.push(k,e*(sides+1)+j,e*(sides+1)+j+1)
  }
  return {pos,nor,tint:col,uv,index}
}
// Several parts in one.
export function gather(parts){
  const o={pos:[],nor:[],tint:[],uv:[],index:[]}
  for(const p of parts){
    const k=o.pos.length/3
    for(const name of ['pos','nor','tint','uv'])for(let i=0;i<p[name].length;i++)o[name].push(p[name][i])
    for(let i=0;i<p.index.length;i++)o.index.push(p.index[i]+k)
  }
  return o
}
// m is a matrix in the order of three.js, stretched evenly at most.
export function moved(p,m){
  const pos=new Float32Array(p.pos.length),nor=new Float32Array(p.nor.length)
  for(let i=0;i<pos.length;i+=3){
    const x=p.pos[i],y=p.pos[i+1],z=p.pos[i+2],a=p.nor[i],b=p.nor[i+1],c=p.nor[i+2]
    for(let k=0;k<3;k++){pos[i+k]=m[k]*x+m[4+k]*y+m[8+k]*z+m[12+k];nor[i+k]=m[k]*a+m[4+k]*b+m[8+k]*c}
    const l=len(nor[i],nor[i+1],nor[i+2])||1;nor[i]/=l;nor[i+1]/=l;nor[i+2]/=l
  }
  return {...p,pos,nor}
}

// --- Spine and chest ---------------------------------------------------------------
// One of the breast. The others are the same bone in another size.
const vertebraField=(x,y,z)=>{
  const s=abs(x),waist=.10*(1-(y/.95)**2)
  let d=max(len(x/1.18,z)-1.28+waist,abs(y)-1.02)
  d=join(d,carve(len(x,(z+2.0)*1.1)-1.35,len(x,(z+2.0)*1.1)-.78,.2)+max(0,abs(y)-.9),.35)
  d=join(d,limb(x*1.35,y,z,[0,-.1,-2.9],[0,-1.7,-5.2],.44,.34),.5)
  d=join(d,limb(s,y,z,[.95,.25,-2.0],[2.95,.55,-3.1],.42,.46),.4)
  d=join(d,egg(s-1.05,y-1.05,z+2.15,.42,.62,.34),.35)
  return join(d,egg(s-1.0,y+1.05,z+2.25,.42,.62,.32),.35)
}
export const vertebra=(h=.32,seed=3)=>{
  const tone=ivory(seed)
  return sculpt(vertebraField,[-4,-2.8,-6.2],[4,2.4,2],h,{dark:7,paint:(x,y,z,n,a)=>[...tone(x,y,z,n,a),200,z]})
}
const wide=[5.0,7.6,9.5,10.8,11.8,12.5,12.9,13.0,12.7,11.9,10.4,8.2],droop=[3.2,4.6,6.2,7.4,8.4,9.2,9.8,9.9,9.2,7.8,5.6,3.6]
// Middle of the spine at the height of rib i, in the frame of the chest.
export const back=i=>{const y=15.5-2.62*i;return [0,y,-6.2-2.3*cos((y-1)/16*PI/2)]}
export function chest(seed=5){
  const tone=ivory(seed),bone=(k=1)=>(t,q,c)=>{const v=tone(c[0]*1.4,c[1]*1.4,c[2]*1.4,0,.9);return v.map(a=>a*k)},gristle=(t,q,c)=>{const v=tone(c[0],c[1],c[2],0,.75);return [v[0]*.86,v[1]*.70,v[2]*.50]}
  const parts=[],plate=t=>[0,12.4-16.4*t,3.6+5.2*t-.9*t*t]
  for(let i=0;i<12;i++)for(const s of [-1,1]){
    const [,y,z]=back(i),W=wide[i],D=droop[i],deep=mix(6.2,9.4,smooth(i,0,7))-max(0,i-8)*.9,mid=-.4
    const P=(x,h,f)=>[s*x,h,f]
    let line=[P(1.5,y+.35,z+.2),P(3.4,y+.1,z-2.0),P(W*.60,y-D*.10,z-2.9+.02*i),P(W*.90,y-D*.30,mix(z,mid,.42)),P(W,y-D*.55,mid+deep*.16),P(W*.90,y-D*.80,mid+deep*.62)]
    if(i<10)line.push(P(W*(i<1?.62:.66),y-D*1.0,mid+deep*.93))
    else line.length=i<11?6:5
    const broad=.50+.12*smooth(i,1,5)
    parts.push(rod(line,t=>{const e=1-.45*smooth(t,.10,0);return [broad*e*(i?1:1.15),(.30+.10*smooth(t,.35,0))*(i<10?1:1-.55*smooth(t,.6,1))]},{rows:26,sides:8,tint:bone()}))
    if(i<10){
      // Gristle leads on to the breastbone, the lower ones lean on each other.
      const a=line.at(-1),k=i<7?i/6.4:1.04+.03*(i-7),q=plate(min(1,k)),end=i<7?P(1.5-.5*k,q[1],q[2]):P(2.6+1.9*(i-7),q[1]-3.2-2.9*(i-7),q[2]-.6-.75*(i-7))
      const bend=[mix(a[0],end[0],.5),mix(a[1],end[1],.5)-(i>3?1.3+.35*(i-4):.2),mix(a[2],end[2],.5)+.8]
      parts.push(rod([a,bend,end],()=>[broad*.92,.36],{rows:9,sides:8,tint:gristle}))
    }
  }
  parts.push(rod([plate(0),plate(.33),plate(.66),plate(1)],t=>[mix(2.4,1.55,smooth(t,.05,.3))+.25*sin(t*22)*smooth(t,.3,.4),.55],{rows:22,sides:10,up:[1,0,0],tint:bone(.98)}))
  parts.push(rod([plate(1),[0,-7.0,8.0]],t=>[.8-.4*t,.3],{rows:4,sides:8,up:[1,0,0],tint:gristle}))
  for(const s of [-1,1])parts.push(rod([[s*1.9,12.6,3.9],[s*6,13.6,4.6],[s*11,14.6,1.6],[s*15.8,14.4,-1.4]],t=>[.62+.22*smooth(t,.2,0)+.12*smooth(t,.8,1),.56],{rows:16,sides:9,tint:bone(1.03)}))
  return gather(parts)
}

// --- Hands ----------------------------------------------------------------------------
// y runs to the fingertips, x to the thumb, z out of the back of the hand.
const lengths=[[3.2,0,2.3],[4.1,2.4,1.8],[4.5,2.8,1.9],[4.2,2.7,1.9],[3.3,1.9,1.7]]
const palm=[[[2.0,2.2,-.7],[4.0,5.7,-1.7]],[[1.05,2.8,0],[2.0,9.2,.15]],[[.2,3.0,.1],[.35,9.3,.3]],[[-.6,2.8,.05],[-1.2,8.4,.15]],[[-1.25,2.5,-.1],[-2.55,7.4,-.1]]]
const turnAbout=(v,k,a)=>{const c=cos(a),s=sin(a),d=dot(v,k)*(1-c),x=cross(k,v);return [0,1,2].map(i=>v[i]*c+x[i]*s+k[i]*d)}
export function phalanx(a,b,r,tone,up=[0,0,1]){
  return rod([a,b],t=>{const e=r*(.60+.42*exp(-((t/.17)**2))+.36*exp(-(((1-t)/.15)**2)));return [e*.92,e*1.06]},{rows:10,sides:8,up,tint:tone})
}
// bend: for every finger how far the three joints are closed, and the spread.
export function hand(bend,{seed=9,only,skip}={}){
  const old=ivory(seed),tone=(t,q,c)=>old(c[0]*2,c[1]*2,c[2]*2,0,.55+.45*sin(PI*clamp(t,.04,.96))**.5),parts=[],tips=[]
  const ball=(x,y,z,a,b,c)=>parts.push(rod([[x,y-b,z],[x,y,z],[x,y+b,z]],t=>{const e=sqrt(max(.02,1-(2*t-1)**2));return [c*e,a*e]},{rows:6,sides:8,up:[0,0,1],tint:tone}))
  if(!only)for(const b of [[1.35,.9,0,.72,.62,.62],[.45,.85,.05,.60,.62,.68],[-.5,.95,0,.55,.55,.6],[-1.05,1.0,-.55,.42,.48,.42],[1.95,2.05,-.4,.62,.55,.6],[1.1,2.15,0,.48,.5,.58],[.2,2.1,.1,.62,.85,.72],[-.85,2.1,0,.62,.66,.66]])ball(...b)
  palm.forEach(([a,b],f)=>{
    if(only!==undefined&&only!==f)return
    if(only===undefined)parts.push(phalanx(a,b,f?.62:.68,tone))
    if(skip===f)return
    let way=unit(sub(b,a)),axis=f?[1,0,0]:unit([.55,-.42,.72]),p=b
    const [m,q,d,side=0]=bend[f]
    if(side)way=turnAbout(way,[0,0,1],side)
    ;[m,q,d].forEach((angle,k)=>{
      const l=lengths[f][k];if(!l)return
      way=turnAbout(way,axis,-angle)
      const e=[0,1,2].map(i=>p[i]+way[i]*l),up=cross(axis,way),r=[.56,.46,.37][k]*(f===4?.84:f===0?1.12:1)
      parts.push(phalanx([0,1,2].map(i=>p[i]+way[i]*.10),e,r,tone,up));p=e
    })
    tips[f]=p
  })
  const o=gather(parts);o.tips=tips;o.knuckle=only===undefined?null:palm[only][1];return o
}
// Both bones of the forearm, from the wrist down.
export function forearm(length=24,seed=11){
  const old=ivory(seed),tone=(t,q,c)=>old(c[0]*2,c[1]*.8,c[2]*2,0,.95)
  return gather([
    rod([[1.05,0,0],[1.35,-length*.5,.3],[.7,-length,.2]],t=>{const e=.58+.62*exp(-((t/.10)**2))+.35*exp(-(((1-t)/.10)**2));return [e*.8,e]},{rows:18,sides:9,up:[0,0,1],tint:tone}),
    rod([[-1.0,.1,0],[-1.25,-length*.5,-.2],[-.7,-length-1.5,-.2]],t=>{const e=.50+.28*exp(-((t/.07)**2))+.62*exp(-(((1-t)/.16)**2));return [e*.85,e]},{rows:18,sides:9,up:[0,0,1],tint:tone})
  ])
}

// --- What is left of the clothes --------------------------------------------------
// An overall on somebody who has become very thin: it rests on the bones and
// sinks in between them. Joints in centimetres, the seat is at zero.
const crease=(a,k)=>{const s=.5+.5*sin(a);return s**k}
export function place3(o,yaw=0,pitch=0,roll=0){
  // Columns x, y, z and the origin of a frame turned by roll, pitch, yaw.
  const [cy,sy,cp,sp,cr,sr]=[cos(yaw),sin(yaw),cos(pitch),sin(pitch),cos(roll),sin(roll)]
  return [cy*cr+sy*sp*sr,cp*sr,-sy*cr+cy*sp*sr,0, -cy*sr+sy*sp*cr,cp*cr,sy*sr+cy*sp*cr,0, sy*cp,-sp,cy*cp,0, o[0],o[1],o[2],1]
}
export const apply=(m,p)=>[0,1,2].map(k=>m[k]*p[0]+m[4+k]*p[1]+m[8+k]*p[2]+m[12+k])
export function overall({chest:m,hip,knee,ankle,elbow,wrist,open=1,seed=1}){
  const shoulder=[1,-1].map(s=>apply(m,[s*15.4,13.0,-2.6])),waist=apply(m,[0,-11,-3.2]),seat=[0,8,-6.5]
  const gap=y=>open*(8.4*smooth(y,-25,-2)-1.6*smooth(y,8,18)),part=(x,y,z,a,b)=>{const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2];return clamp(((x-a[0])*u+(y-a[1])*v+(z-a[2])*w)/(u*u+v*v+w*w),0,1)}
  // Folds across a limb. None goes all the way round, none is like the next.
  const rings=(t,angle,length,wave,near,q)=>{
    const l=t*length,side=lumps(q*7+cos(angle)*1.1,sin(angle)*1.1+q,l*.13),run=l/wave+.62*cos(angle+q)+.30*sin(2*angle+q*2.3)+1.5*side
    return near*(crease(run*2*PI,2.1)*smooth(lumps(cos(angle)*1.3+q*3,l*.21,sin(angle)*1.3),.24,.62)*1.35+.35*crease(run*4.3*PI+q,1.5)-.25)
  }
  const about=(x,y,z,a,b)=>{const d=unit(sub(b,a)),h=unit(cross(d,[.13,.31,.94])),w=cross(d,h),v=[x-a[0],y-a[1],z-a[2]];return atan2(dot(v,w),dot(v,h))}
  // Cloth lies on the bone and hangs down from it.
  const draped=(x,y,z,a,b,r,q,drop,wide,wide2)=>join(limb(x,y,z,a,b,r,q),limb(x,y+drop,z,a,b,wide,wide2),r*1.5)
  function limbs(x,y,z,i){
    const [H,K,A,S,E,W]=[hip[i],knee[i],ankle[i],shoulder[i],elbow[i],wrist[i]]
    let d=9e9
    {
      const t=part(x,y,z,H,K),rough=limb(x,y+2,z,H,K,10,8)
      if(rough<4){
        const a=about(x,y,z,H,K),f=rings(t,a,44,8.5,1.25*(1-smooth(t,.0,.45))+1.05*smooth(t,.66,1)+.35,seed+i*2)
        d=join(limb(x,y,z,H,K,3.4,4.1),limb(x*.86+K[0]*.14*t,(y+3.4)*1.32,z,[H[0]*.86,(H[1]-2.4+3.4)*1.32,H[2]],[K[0],(K[1]-2.2+3.4)*1.32,K[2]],8.0,6.0)/1.2,5.5)-f
        // It is pressed flat by the seat.
        if(z<34)d=meet(d,.1-y,2.2)
      }else d=rough
    }
    {
      const t=part(x,y,z,K,A),rough=limb(x,y,z,K,A,8.5,8.5)
      if(rough<4){
        const a=about(x,y,z,K,A),hang=smooth(t,.10,.7)*(.95*sin(a*3+seed+i*2+t*1.6)+.55*sin(a*5+seed*2-t*2.4)),f=rings(t,a,43,9.5,1.0*(1-smooth(t,.0,.26))+1.0*smooth(t,.80,1)+.10,seed*1.7+i)
        let q=join(limb(x,y,z,K,A,4.0,3.4),limb(x,y,z+2.4,K,A,4.9,5.9),6)-f-hang
        q=max(q,A[1]-3.0+.8*sin(a*2+i)-y)
        const inside=limb(x,y,z+1.6,[A[0],A[1]+8,A[2]],[A[0],A[1]-12,A[2]],2.6,4.7)
        d=join(d,carve(q,inside,.8),3)
      }else d=min(d,rough)
    }
    {
      const t=part(x,y,z,S,E),rough=limb(x,y+1,z,S,E,8,7)
      if(rough<4){
        const a=about(x,y,z,S,E),f=rings(t,a,31,6.2,.95*(1-smooth(t,.0,.40))+1.0*smooth(t,.55,1)+.25,seed*2.3+i)
        d=min(d,draped(x,y,z,S,E,3.0,3.2,1.8,4.3,3.9)-f)
      }else d=min(d,rough)
      const v=part(x,y,z,E,W),far=limb(x,y+1,z,E,W,7,6)
      if(far<4){
        const a=about(x,y,z,E,W),f=rings(v,a,25,5.0,.9*(1-smooth(v,.0,.35))+.95*smooth(v,.40,.95)+.2,seed*3.1+i*1.4)
        let q=draped(x,y,z,E,W,3.0,2.8,1.5,3.8,3.7)-f
        const u=unit(sub(W,E)),end=(x-W[0])*u[0]+(y-W[1])*u[1]+(z-W[2])*u[2]
        q=max(q,end+2.6);q=carve(q,limb(x,y+1.1,z,[0,1,2].map(k=>W[k]-u[k]*8),[0,1,2].map(k=>W[k]+u[k]*6),1.7,2.7),.5)
        d=join(d,q,2.2)
      }else d=min(d,far)
    }
    return d
  }
  function field(x,y,z){
    const X=x-m[12],Y=y-m[13],Z=z-m[14],a=m[0]*X+m[1]*Y+m[2]*Z,b=m[4]*X+m[5]*Y+m[6]*Z,c=m[8]*X+m[9]*Y+m[10]*Z
    let d=egg(a,b,c+1.9,15.0,19.5,11.0)
    const near=d<6
    if(near)d-=.9*crease(b*.62+a*a*.010+seed+1.4*lumps(a*.12,b*.12,seed),2)*smooth(b,10,-12)+.5*crease(a*.55+b*.22+2*lumps(a*.1,b*.1,c*.1),1.6)*smooth(b,-6,6)
    d=join(d,limb(a,b*1.2,c,[-14.6,14.6*1.2,-3],[14.6,14.6*1.2,-3],3.1),4)
    // Nothing fills the belly any more.
    const t=clamp((y-seat[1])/(waist[1]-seat[1]),0,1),sag=1.5*crease(y*.98+.040*x*x+1.8*lumps(x*.13,y*.09,seed),1.8)*sin(PI*clamp(t*1.1,0,1))
    d=join(d,limb(x*.60,y,z,seat,waist,8.6,8.0)-sag,4)
    d=join(d,egg(x,y-7.2,z+7,15.6,9.2,11.0),4)
    d=join(d,join(limbs(x,y,z,0),limbs(x,y,z,1),3.5),3.6)
    if(open>0&&b<24&&b>-30&&near){
      // Hollow behind the zip, the back stays whole.
      const w=gap(b),room=egg(a,b+1,c+1.4,12.8,18.5,8.9)
      d=carve(d,join(room,max(abs(a)-w-max(0,5-c)*.25,-2-c),1),.7)
    }
    return d
  }
  // Reflective tape: signed distance from the middle of the nearest band.
  function band(x,y,z){
    const X=x-m[12],Y=y-m[13],Z=z-m[14],b=m[4]*X+m[5]*Y+m[6]*Z
    let best=20
    for(const i of [0,1]){
      if(limb(x,y,z,knee[i],ankle[i],8.5)<0){const t=part(x,y,z,knee[i],ankle[i]);if(t>.05)best=min(best,abs((t-.60)*43))}
      if(limb(x,y,z,shoulder[i],elbow[i],7.4)<0&&abs((x-m[12]))>13){const t=part(x,y,z,shoulder[i],elbow[i]);if(t>.1)return abs((t-.55)*31)}
    }
    return y>18&&best>19?abs(b+7.5):best
  }
  return {field,band,gap,shoulder}
}
export const orange=(seed,tone=[.82,.35,.095])=>(x,y,z,n,shade)=>{
  const dirt=lumps(x*.11+seed,y*.11,z*.11)*.6+lumps(x*.45,y*.45+seed,z*.45)*.4,worn=.70+.42*dirt,k=worn*mix(.22,1,shade)
  const grey=smooth(dirt,.62,.30)*.32
  return [k*mix(tone[0],.40,grey),k*mix(tone[1],.33,grey),k*mix(tone[2],.27,grey)]
}
// Lays a patch of cloth or print on a body: looks for its surface along -out.
export function decal(f,at,right,up,w,h,[u0,v0,u1,v1],{rows=6,cols=8,lift=.12,reach=14}={}){
  const out=cross(right,up),pos=[],nor=[],uv=[],tint=[],index=[]
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
    const a=(j/cols-.5)*w,b=(i/rows-.5)*h,p=[0,1,2].map(k=>at[k]+right[k]*a+up[k]*b)
    let gone=0
    for(let k=0;k<40&&gone<reach;k++){const d=f(p[0],p[1],p[2]);if(d<lift)break;const s=max(.05,(d-lift)*.8);gone+=s;for(let q=0;q<3;q++)p[q]-=out[q]*s}
    pos.push(...p);uv.push(mix(u0,u1,j/cols),mix(v0,v1,i/rows));tint.push(1,1,1)
    if(i&&j){const k=pos.length/3-1,q=k-cols-1;index.push(q-1,q,k,q-1,k,k-1)}
  }
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
    const at=(a,b)=>{const k=3*(clamp(a,0,rows)*(cols+1)+clamp(b,0,cols));return [pos[k],pos[k+1],pos[k+2]]}
    nor.push(...unit(cross(sub(at(i,j+1),at(i,j-1)),sub(at(i+1,j),at(i-1,j)))))
  }
  return {pos,nor,tint,uv,index}
}

// --- Somebody who sits ---------------------------------------------------------------
// y along the fingers or the bone, z out of the back of the hand.
export function grip(o,along,back,left=true){
  const y=unit(along),k=dot(back,y),z=unit(sub(back,[y[0]*k,y[1]*k,y[2]*k])),x=cross(y,z).map(v=>left?v:-v)
  return [...x,0,...y,0,...z,0,...o,1]
}
const times=(a,b)=>{const o=new Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)o[i*4+j]=a[j]*b[i*4]+a[4+j]*b[i*4+1]+a[8+j]*b[i*4+2]+a[12+j]*b[i*4+3];return o}
export {times,unit,sub,cross}
function sock(tone,heel,seed,hole){
  const f=(x,y,z)=>{
    const a=atan2(z+.5,x),ring=crease(y*1.9+1.1*cos(a+seed)+2*lumps(x*.3,y*.4,seed),1.7)*smooth(y,-1.5,2)
    let d=join(limb(x,y,z,[0,-3.9,-4.2],[0,-1.0,-.6],3.0,3.0),limb(x,y*1.25,z,[0,-4.2,-1],[.5,-6.6,9],3.1,2.5)/1.1,2.5)
    d=join(d,egg(x-.5,y+6.0,z-12.4,3.9,1.75,4.9),2.2)
    for(const [u,w,r] of [[2.3,14.6,1.15],[.9,15.4,.95],[-.3,15.1,.9],[-1.5,14.3,.85],[-2.5,13.2,.8]])d=join(d,len(x-u,(y+6.3)*1.1,z-w)-r,1.1)
    d=join(d,limb(x,y,z,[0,-1,-.6],[0,8.4,-.8],2.7,3.0)-.55*ring,2)
    d-=.16*sin(z*.9+x*.7+seed)*smooth(z,2,8)
    d=max(d,-7.7-y,y-7.4-.7*sin(a*2+seed))
    d=carve(d,limb(x,y,z,[0,3.5,-.7],[0,14,-.8],2.2,2.7),.4)
    return hole?carve(d,egg(x-2.3,y+6.1,z-15.6,1.25,1.2,1.6),.35):d
  }
  return h=>sculpt(f,[-5,-8,-8],[5.4,9.4,17.6],h,{dark:7,paint:(x,y,z,n,a)=>{
    const c=y>5.2||z>12.3||z<-3.3&&y<-1.2?heel:tone,k=(.72+.4*lumps(x*1.3+seed,y*1.3,z*1.3))*mix(.25,1,a);return [c[0]*k,c[1]*k,c[2]*k]}})
}
export function sitter({chest:C,head,open=.2,hip,knee,ankle,feet,elbow,wrist,hands,socks,seed=1,gape=1},fine=1){
  const bones=[],h=fine,sk=skull(.37*h,seed),v=vertebra(.42*h,seed+2)
  const along=(m,p)=>apply(m,p),chestPart=chest(seed+4)
  bones.push(moved(chestPart,C))
  const lay=(b,up,ahead,k)=>{const z=unit(sub(ahead,[0,1,2].map(i=>up[i]*dot(ahead,up)))),x=cross(up,z);bones.push(moved(v,[...x.map(q=>q*k),0,...up.map(q=>q*k),0,...z.map(q=>q*k),0,...b,1]))}
  const fore=[C[8],C[9],C[10]]
  for(let i=0;i<12;i++){const u=unit(sub(back(max(0,i-1)),back(min(11,i+1))));lay(along(C,back(i)),unit(sub(along(C,u),[C[12],C[13],C[14]])),fore,.82+.022*i)}
  // Loins, from the last rib down into the trousers.
  const low=along(C,back(12)),seat=[(hip[0][0]+hip[1][0])/2,8,-6.5],loin=curve([along(C,back(10)),low,[mix(low[0],seat[0],.5),mix(low[1],seat[1],.5),mix(low[2],seat[2],.5)+1.6],seat])
  for(let i=0;i<4;i++){const t=.40+i*.15,p=loin(t);lay(p,unit(sub(loin(t-.05),loin(t+.05))),fore,1.12)}
  // Neck.
  const H=place3([0,0,0],head[0],head[1],head[2]),root=along(C,back(-.7)),up=unit([0,1,2].map(i=>C[4+i]*1.1+H[4+i]*.5+fore[i]*.45)),tip=root.map((q,i)=>q+up[i]*11.5),neck=curve([along(C,back(.6)),root,tip.map((q,i)=>mix(root[i],q,.55)+fore[i]*-.4),tip])
  const seatOf=apply(H,[0,-2.4,-2.2]);for(let i=0;i<3;i++)H[12+i]=tip[i]-seatOf[i]
  for(let i=0;i<6;i++){const t=.37+i*.112,p=neck(t);lay(p,unit(sub(neck(t+.05),neck(t-.05))),[0,1,2].map(k=>fore[k]+H[8+k]*i*.2),.74-.012*i)}
  bones.push(moved(sk.head,H),moved(sk.jaw,times(H,times([1,0,0,0,0,1,0,0,0,0,1,0,0,-.45,.75,1],times(place3([0,0,0],0,open,0),[1,0,0,0,0,1,0,0,0,0,1,0,0,.45,-.75,1])))))
  // Hands and what shows of the arms.
  const tips=[]
  hands.forEach((k,i)=>{
    const m=grip(wrist[i],k.along,k.back,!i),part=hand(k.bend,{seed:seed+9+i,skip:k.skip});bones.push(moved(part,m))
    tips.push(part.tips.map(p=>p&&apply(m,p)))
    const arm=unit(sub(wrist[i],elbow[i]));bones.push(moved(forearm(16,seed+3+i),grip(wrist[i],arm,k.back,!i)))
  })
  // Shins and feet.
  const cloth=[],shin=ivory(seed+7),tone=(t,q,c)=>shin(c[0],c[1]*.7,c[2],0,.95)
  ankle.forEach((a,i)=>{
    const s=i?-1:1,u=unit(sub(knee[i],a)),at=(k,x,z)=>[a[0]+u[0]*k+x,a[1]+u[1]*k,a[2]+u[2]*k+z]
    bones.push(rod([at(-1,s*-.7,.1),at(14,s*-.5,.2)],t=>[1.25+.45*(1-smooth(t,0,.3)),1.15+.5*(1-smooth(t,0,.3))],{rows:8,sides:9,tint:tone}),rod([at(-1.5,s*1.7,-.4),at(14,s*1.8,-.5)],t=>[.62+.35*(1-smooth(t,0,.2)),.6+.3*(1-smooth(t,0,.2))],{rows:8,sides:8,tint:tone}))
    const f=place3(a,feet[i][0],feet[i][1]||0,feet[i][2]||0);if(i)for(let k=0;k<3;k++)f[k]*=-1
    if(socks){cloth.push(moved(sock(...socks[i])(.52*h),f));if(socks[i][3])bones.push(moved(gather([phalanx([2.0,-6.2,11.6],[2.35,-6.2,15.0],.62,tone),phalanx([2.35,-6.2,15.1],[2.4,-6.5,17.3],.55,tone)]),f))}
  })
  const suit=overall({chest:C,hip,knee,ankle,elbow,wrist,open:gape,seed})
  return {bones:gather(bones),socks:cloth.length?gather(cloth):null,suit,tips,H,C,cloth:(tone,hh=1.1)=>sculpt(suit.field,[-34,-42,-30],[34,72,54],hh*h,{dark:9,slope:1.5,paint:(x,y,z,n,a)=>{const c=tone(x,y,z,n,a);return [...c,suit.band(x,y,z),y]}})}
}
