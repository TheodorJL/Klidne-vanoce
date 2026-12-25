import {carve,clamp,egg,join,len,limb,lumps,meet,mix,sculpt,smooth} from './sculpt.js'
import {gather,rod} from './bones.js'

// Shoes that people have taken off. Centimetres, the left one: heel at the
// origin, toes along z, the other shoe stands on the side of -x.
const {abs,max,min,sin,cos,PI}=Math
const cut=(y,z,H,lean)=>y-H-lean*(z-6)
function upperOf({H,toe=1,low,clog}){
  return (x,y,z)=>{
    const c=-.8*smooth(z,10,25)
    let d=join(egg(x-c,y-3.3,z-23.0,4.75,3.45*toe,6.9),limb(x-c*.6,y,z,[0,4.5,19],[0,low?6.6:8.4,8.5],4.1,low?3.7:3.9),3.4)
    d=join(d,egg(x,y-4.6,z-4.3,3.75,5.6,4.4),3.2)
    if(!low){
      const Z=(z-6)/1.17,t=clamp((y-8)/(H-8),0,1)
      d=join(d,limb(x,y,Z,[0,7,0],[0,H+2,-.3],4.0,H>24?5.6:4.7)-.18*sin(y*1.5+z*.35)*smooth(y,9,13)*(H<30?1:.5)*(1-.4*t),3)
    }
    // Leather breaks where the toes used to bend.
    d+=.24*Math.exp(-(((y-5.6+.42*(z-17.5))/.30)**2))*smooth(z,13,16)*(1-smooth(z,19.5,21.5))*smooth(y,3,5)
    if(low){
      d=max(d,y-(clog?8.2:8.6)-.18*(z-6)*(z>6?1:.35))
      d=carve(d,egg(x-c*.3,y-9.2,z-7.6,3.1,4.8,6.6),.5)
      if(clog)d=meet(d,min(3.4-z*.0+(9.5-z)*.9,99)*-1+(y>3.4?(9.5-z)*.8:-9),.8)
    }else{
      d=meet(d,cut(y,z,H,.06),.5)
      d=carve(d,limb(x,y,(z-6)/1.17,[0,6.5,0],[0,H+8,-.3],3.2,H>24?5.0:4.0),.4)
    }
    return d
  }
}
const tread=(x,y,z,thick)=>{
  const c=-.75*smooth(z,10,25),flat=min(limb(x-c*.5,0,z,[0,0,4.5],[-.25,0,14],3.9,3.75),limb(x-c,0,z,[0,0,14],[0,0,21.5],3.9,5.15),egg(x-c,0,z-23.0,5.15,5,7.4))
  let d=max(flat-.12,abs(y-thick/2)-thick/2)
  if(thick>1.4)d=max(d,-(max(abs(z-11.2)-1.9,y-.9)))
  return d
}
export function shoe({H=14,size=43,wide=1,toe=1,sole=1.7,low,clog,laces=0,sock,step=.62,tone,rubber=[.05,.05,.052],cap,gloss=.35,seed=1,mark,lace=[.10,.09,.08]}){
  const k=(size*.667+1.6)/30.2,body=upperOf({H:H/k,toe,low,clog}),f0=(x,y,z)=>min(body(x,y,z),tread(x,y,z,sole)),f=(x,y,z)=>f0(x/(k*wide),y/k,z/k)*k*min(1,wide)
  const S=k,skin=sculpt(f,[-6.6*k*wide,-.4,-1.6*k],[6.2*k*wide,(low?10.6:H/k+1.4)*k,31.2*k],step,{dark:7,slope:1.5,paint:(x,y,z,n,a)=>{
    const X=x/(k*wide),Y=y/k,Z=z/k,m=mix(.20,1,a)
    if(Y<sole+.06&&tread(X,Y,Z,sole)<body(X,Y,Z)+.12){const q=(.7+.5*lumps(x*.9,y*3,z*.9))*m;return [...rubber.map(v=>v*q),.12,0]}
    let c=tone,g=gloss
    const inside=!clog&&n[1]>-.6&&(low?egg(X,Y-9.2,Z-7.6,3.2,5.0,6.8):limb(X,Y,(Z-6)/1.17,[0,6.5,0],[0,H/k+9,-.3],3.32,H>24?5.12:4.12))<.12&&Y>3.5
    if(inside){c=[.17,.15,.12];g=0}
    else if(cap&&Z>21.6+.5*cos(X*.8))c=cap
    else if(mark)c=mark(X,Y,Z)||c
    const worn=.72+.5*lumps(x*.5+seed,y*.5,z*.5),scuff=smooth(lumps(x*1.6,y*1.6+seed,z*1.6),.60,.80)*smooth(Z,18,26)*.45*gloss
    return [...c.map(v=>mix(v,.30,scuff)*worn*m),g*(1-scuff),1]
  }})
  const parts=[skin],up=[0,0,1]
  const hit=(x,y)=>{let z=17*k;for(let i=0;i<60;i++){const d=f(x,y,z);if(d<.10)break;z-=max(.05,d*.6)}return [x,y,z+.12]}
  const string=(t)=>{const q=.8+.3*sin(t*40);return lace.map(v=>v*q)}
  if(laces){
    const top=low?8.0*k:H-1.2,from=low?5.6*k:7.4*k
    for(let i=0;i<laces;i++){
      const a=mix(from,top,i/laces),b=mix(from,top,(i+.8)/laces),w=(low?1.7:1.6)*k
      for(const s of [-1,1])parts.push(rod([hit(-s*w,a),hit(0,(a+b)/2).map((v,q)=>q===2?v+.18+.1*s:v),hit(s*w,b)],()=>[.20,.17],{rows:7,sides:5,up,tint:string}))
    }
    const c=hit(0,top);for(const s of [-1,1]){
      parts.push(rod([c,[s*1.7,c[1]+.9,c[2]+.6],[s*2.6,c[1]-.2,c[2]+.7],[s*1.3,c[1]-.5,c[2]+.4],c],()=>[.19,.16],{rows:14,sides:5,up,tint:string}))
      parts.push(rod([c,[s*.9,c[1]-1.2,c[2]+1.2],[s*1.5,c[1]-3.6,c[2]+1.0+.6*s]],()=>[.17,.15],{rows:8,sides:5,up,tint:string}))
    }
  }
  let inner=null
  if(sock){
    // The top has folded over, it stands out of the shaft like an empty bag.
    const g=(x,y,z)=>{const a=Math.atan2(z-5.6*k,x),t=clamp((y-H)/6,0,1),d=limb(x-.5*t,y,z+1.3*t,[0,H-7,5.8*k],[0,H+6.5,5.8*k],3.65,3.55)-.34*sin(y*2.3+a)*smooth(y,H-1,H+2)-.35*sin(a*3+y*.5);return carve(max(d,y-H-5.0-.8*sin(a*2)),limb(x-.5*t,y,z+1.3*t,[0,H-3,5.8*k],[0,H+9,5.8*k],2.5,2.75),.5)}
    inner=sculpt(g,[-5.6,H-7,-1.2],[5.8,H+7,12],.6,{dark:6,slope:1.4,paint:(x,y,z,n,a)=>[...(y>H+3?[.50,.07,.06]:[.42,.42,.40]).map(v=>v*mix(.25,1,a)*(.75+.4*lumps(x*2,y*2,z*2))),x,y]})
  }
  return {skin:gather(parts),sock:inner,long:31*k}
}
// A pointed shoe on a thin high heel.
export function pump({size=38,tone=[.36,.03,.045],step=.42}={}){
  const k=(size*.667+1)/26.4,lift=z=>7.4*(1-smooth(z,3.5,15.5))
  const foot=(x,y,z)=>{
    const c=-.5*smooth(z,12,23)
    let d=join(limb(x,y,z,[0,10.6,3.6],[0,4.2,14.5],2.55,3.1),egg(x-c,y-2.0,z-18.2,3.55,1.95,5.2),2.4)
    d=join(d,egg(x-c,y-1.3,z-22.4,1.7,1.25,3.8),1.8)
    return join(d,egg(x,y-10.5,z-2.9,2.6,3.6,2.8),1.6)
  }
  const f=(X,Y,Z)=>{
    const x=X/k,y=Y/k,z=Z/k,q=foot(x,y,z),rim=z>16.4?3.9:mix(lift(z)+4.5-2.2*smooth(z,1,8),3.3,smooth(z,12,17))
    let d=max(max(q-.18,-(q+.42)),y-rim-.0)
    // The sole is thicker than the sides, it carries.
    d=min(d,max(q-.24,max(y-lift(z)-.55,-(y-lift(z)+.9))))
    d=min(d,max(limb(x,y,z,[0,8.4,1.9],[0,0,1.2],1.35,.42),-y))
    return max(d,-y)*k
  }
  return {skin:sculpt(f,[-4.4*k,-.4,-1.4*k],[4.2*k,14.8*k,27*k],step,{dark:7,slope:1.6,paint:(x,y,z,n,a)=>{
    const q=foot(x/k,y/k,z/k),m=mix(.22,1,a)*(.85+.25*lumps(x,y,z))
    return q<-.12?[.46*m,.36*m,.25*m,.05,0]:[tone[0]*m,tone[1]*m,tone[2]*m,.95,1]
  }}),long:26.4*k}
}
