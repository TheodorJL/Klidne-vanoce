import {dice,limb,join,lumps,sculpt,smooth,mix} from './sculpt.js'
import {bottom as B,hall as plan} from './racks.js'

// What the machine makes out of everything that was said to it. It is black,
// it is warm and it has started to look around.
const {PI,sin,cos,min,max,sqrt,hypot,exp,ceil}=Math,TAU=2*PI
const sum=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=hypot(...a)||1;return a.map(q=>q/l)}
export const slime=27

// A skin of varying thickness over any surface. at(s,t) gives a point, the way
// out, the thickness in metres and how far it has run. Bare places are left out.
function skin(g,n,m,at,phase,from=0,closed=false){
  const cells=[],k=g.pos.length/3,id=new Map()
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){const c=at(i/n,closed&&j===m?0:j/m);c.p=sum(c.o,c.n,c.h>0?c.h:-.014);cells.push(c)}
  const cell=(i,j)=>cells[max(0,min(n,i))*(m+1)+(closed?(j+m)%m:max(0,min(m,j)))]
  let last=k
  const point=(i,j)=>{
    const key=i*(m+1)+j;if(id.has(key))return id.get(key)
    const c=cells[key],a=cell(i+1,j).p,b=cell(i-1,j).p,d=cell(i,j+1).p,e=cell(i,j-1).p;let q=unit(cross(sum(a,b,-1),sum(d,e,-1)))
    if(q[0]*c.n[0]+q[1]*c.n[1]+q[2]*c.n[2]<0)q=q.map(v=>-v)
    g.pos.push(...c.p);g.nor.push(...q);g.uv.push(...c.st);g.tint.push(0,phase,from);g.kind.push(slime);g.run.push(max(0,c.h),-2-phase);id.set(key,last);return last++
  }
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    if(max(cell(i,j).h,cell(i+1,j).h,cell(i,j+1).h,cell(i+1,j+1).h)<=0)continue
    const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1);g.index.push(a,b,c,a,c,d)
  }
}
// Runs that leave a gap, get thin on the way and end in a heavy drop.
function tongues(rand,count,wide,y0,y1,thick){
  const list=Array.from({length:count},(_,i)=>({c:(rand()-.5)*wide*.86,w:thick*(.7+.9*rand()),a:y0+(i?.35*rand()*(y1-y0):0),b:mix(y0,y1,i?.35+.65*rand():1),k:rand()*9}))
  return (x,y)=>{
    let h=0
    for(const {c,w,a,b,k} of list){
      const t=(y-a)/(b-a),ww=w*(mix(1.35,.52,smooth(t,0,.55))+.62*exp(-(((t-.92)/.10)**2))),u=(x-c-.05*sin(y*4+k)*smooth(t,0,.4)-.02*sin(y*11+k*2))/ww
      const e=t>1?(y-b)/ww:t<0?(a-y)/(ww*.6):0,d=u*u+e*e
      if(d<1){const v=ww*.72*sqrt(1-d);h=h?h+v-min(h,v)*.72:v}
    }
    return h&&h*(.80+.5*lumps(x*9+3,y*6,list[0].k))
  }
}
function drape(g,side,v,wide,top,low,{count=5,thick=.075,seed=1,from=0,step=.03}={},lids){
  const rand=dice(seed*977+5),f=tongues(rand,count,wide,0,top-low,thick),phase=rand(),u=side*plan.first,out=[-side,0,0],long=top-low+thick*2
  skin(g,ceil(long/step),ceil((wide+.3)/step),(s,t)=>{const y=s*long-thick*.6,x=(t-.5)*(wide+.3);return {o:[u,B+max(.004,top-y),v+x],n:out,h:top-y<0?0:f(x,y),st:[x,y]}},phase,from)
  for(let i=0,k=0;i<60&&k<(lids||0);i++){const x=(rand()-.5)*wide*.8,y=(.2+.7*rand())*(top-low),h=f(x,y);if(h>.035){lid(g,[u-side*(h-.012),B+top-y,v+x],out,.022+.022*rand(),rand(),from);k++}}
}
function puddle(g,u,v,ru,rv,{high=.034,seed=1,from=0,lids=0,wall=0}={}){
  const rand=dice(seed*331+7),phase=rand(),n=13,m=44,k=rand()*20
  const edge=a=>.74+.26*sin(a*3+k)*.5+.34*(lumps(cos(a)*1.7+k,sin(a)*1.7,k)-.3)
  const f=(s,a)=>high*(1-s**5)**.5*(.7+.6*lumps(s*cos(a)*3+k,s*sin(a)*3,k))
  skin(g,n,m,(s,t)=>{const a=t*TAU,e=edge(a)*s;let x=u+ru*e*cos(a);if(wall)x=wall>0?min(x,wall):max(x,wall);return {o:[x,B+.002,v+rv*e*sin(a)],n:[0,1,0],h:s>.995?0:f(s,a),st:[a*.6,s]}},phase,from,true)
  for(let i=0;i<lids;i++){const a=rand()*TAU,s=.25+.4*rand();lid(g,[u+ru*edge(a)*s*cos(a),B+f(s,a)-.006,v+rv*edge(a)*s*sin(a)],[0,1,0],.024+.02*rand(),rand(),from)}
}
// A bubble that is an eyelid.
function lid(g,o,n,r,phase,from){
  const x=unit(cross(Math.abs(n[1])>.9?[1,0,0]:[0,1,0],n)),y=cross(n,x),k=g.pos.length/3,N=6,M=16
  for(let i=0;i<=N;i++)for(let j=0;j<=M;j++){
    const a=j/M*TAU,q=i/N*PI*.52,c=cos(a)*sin(q),s=sin(a)*sin(q),h=cos(q),d=[0,1,2].map(e=>x[e]*c+y[e]*s*.86+n[e]*h)
    g.pos.push(...sum(o,d,r));g.nor.push(...unit(d));g.uv.push(c,s);g.tint.push(2,phase,from);g.kind.push(slime);g.run.push(r*.35,-2-phase)
    if(i&&j){const e=k+i*(M+1)+j;g.index.push(e-1,e-M-2,e-M-1,e-1,e-M-1,e)}
  }
}
// Threads sag between two points or hang down with a drop at the end.
export function thread(g,a,b,sag,r,seed=1,{from=0,drop=0}={}){
  const rand=dice(seed*71+3),phase=rand(),n=26,m=7,k=g.pos.length/3,at=t=>{const p=[mix(a[0],b[0],t),mix(a[1],b[1],t)-sag*4*t*(1-t),mix(a[2],b[2],t)];return p},long=hypot(...sum(b,a,-1))+sag
  for(let i=0;i<=n;i++){
    const t=i/n,p=at(t),d=unit(sum(at(min(1,t+.02)),at(max(0,t-.02)),-1)),x=unit(cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])),y=cross(x,d)
    const ends=drop?exp(-t*14)*2.6+drop*exp(-(((t-.965)/.022)**2)):(exp(-t*16)+exp(-(1-t)*16))*3.2,q=r*(.55+.45*lumps(t*long*3,phase*9,1)+ends+1.2*exp(-(((t-.3-.4*phase)/.035)**2)))*(drop&&i===n?.02:1),w=drop?t*t:4*t*(1-t)
    for(let j=0;j<=m;j++){const c=j/m*TAU,e=[0,1,2].map(z=>x[z]*cos(c)+y[z]*sin(c));g.pos.push(...sum(p,e,q));g.nor.push(...e);g.uv.push(c*r,t*long);g.tint.push(1,phase,from);g.kind.push(slime);g.run.push(w,-2-phase);if(i&&j){const z=k+i*(m+1)+j;g.index.push(z-m-2,z-m-1,z,z-m-2,z,z-1)}}
  }
}
// Around the foot of a tank it climbs instead of running down.
function sleeve(g,u,v,r,high,seed,from=0){
  const rand=dice(seed*53+9),phase=rand(),around=TAU*r,f=tongues(rand,Math.round(4+r*5),around*.98,0,high,.06+.05*r),low=.34
  const R=y=>r+.14*(1-smooth(y,.76,.88))
  skin(g,ceil(high/.045),ceil(around/.05),(s,t)=>{const y=low+s*high,x=(t-.5)*around,a=t*TAU;let h=f(x,high*(1-s))||0;h=max(h,.05*(1-smooth(s,.0,.16)));return {o:[u+R(y)*cos(a),B+y,v+R(y)*sin(a)],n:[cos(a),0,sin(a)],h,st:[x,high-y]}},phase,from,true)
}
// Over the edge of the altar and out on the floor.
function skirt(g,u,v,seed){
  const k=seed*7.3,r=plan.core.r
  skin(g,24,150,(s,t)=>{
    const a=t*TAU,some=lumps(cos(a)*2.3+k,sin(a)*2.3,k),far=.25+1.15*smooth(some,.30,.80),q=s<.34?0:s<.5?(s-.34)/.16:1,c=cos(a),d=sin(a)
    const x=s<.34?r-.62*(1-s/.34):r+.035+(q===1?far*(s-.5)*2:0),y=s<.34?.34:mix(.34,.0,q),up=q===1?1:q===0?1:.25
    const h=smooth(some,.24,.44)*(.030+.035*lumps(c*9+k,d*9,s*5))*(1-smooth(s,.86,1))*smooth(s,0,.14)-(s>.995||s<.005?.02:0)
    return {o:[u+c*x,B+y,v+d*x],n:unit([c*(1-up),up,d*(1-up)]),h,st:[a*2,s*2]}
  },.13*seed,0,true)
}

export function mass(g,tanks,vacant){
  // First drops near the lift, somebody may still take them for oil.
  drape(g,1,-12.6,.30,.95,.42,{count:2,thick:.030,seed:3,step:.022});puddle(g,2.62,-12.6,.24,.22,{high:.012,seed:3,wall:2.89})
  drape(g,-1,-17.4,.4,1.55,.35,{count:3,thick:.036,seed:4,step:.024})
  drape(g,1,-24.4,.7,2.3,.2,{count:4,thick:.05,seed:5},1);puddle(g,2.55,-24.4,.45,.5,{seed:5,wall:2.89})
  drape(g,1,-29.3,1.5,2.66,.02,{count:8,thick:.075,seed:6},3);puddle(g,2.45,-29.3,.62,1.0,{seed:6,lids:2,wall:2.89})
  drape(g,-1,-31.6,.9,2.66,.02,{count:5,thick:.06,seed:7},2);puddle(g,-2.55,-31.6,.5,.6,{seed:7,wall:-2.89})
  // Past the crossing nobody would.
  const list=[[1,-38.2,1.4],[-1,-39.9,1.7],[1,-43.1,1.8,.5],[-1,-44.6,1.2],[1,-46.6,1.5],[-1,-49.3,2.2],[1,-51.4,2.1],[-1,-53.6,1.6,.55],[1,-54.9,1.5],[-1,-56.9,2.0],[1,-57.4,1.4]]
  list.forEach(([s,v,w,from=0],i)=>{
    drape(g,s,v,w,2.66,.02,{count:Math.round(w*5),thick:.07+.02*(i%3),seed:20+i,from},3);puddle(g,s*2.4,v,.66,w*.62,{seed:20+i,high:.045,lids:1+i%2,from,wall:s*2.89})
    if(i%2)drape(g,s,v+.3,w*.7,5.35,3.3,{count:4,thick:.06,seed:40+i,from})
  })
  const rand=dice(4711)
  for(let i=0;i<16;i++){const v=-37.5-i*1.32,h=2.70+2.75*(i%3),e=(rand()-.5)*1.8;if(Math.abs(v+47.6)>1.1)thread(g,[-2.44,B+h,v],[2.44,B+h+(rand()-.5)*.2,v+e],.35+.75*rand(),.009+.010*rand(),100+i,{from:i%4===3?.55:0})}
  for(let i=0;i<22;i++){const s=i%2?1:-1,v=-13-i*2.05-(i>9?2.8:0),l=.18+(.3+i*.045)*rand();thread(g,[s*2.43,B+2.71,v],[s*2.43,B+2.71-l,v+.03],0,.007+.006*rand(),200+i,{drop:2.6})}
  // From the pipes with the hot water down to the floor before the core.
  for(const [u,v,e] of [[4.4,-34.4,3.4],[-5.9,-34.9,5.2],[4.5,-60.2,0],[5.8,-61.4,0],[-4.4,-60.6,0],[-4.5,-35.4,7]]){thread(g,[u,B+12.95,v],[u+.2,B+e,v+.2],0,.022,300+u*10+v,{drop:e?2.4:0});if(!e)puddle(g,u+.2,v+.2,.7,.6,{seed:60+Math.round(u),high:.05,lids:1})}
  for(const k of [-1,1]){
    skirt(g,k*plan.core.u,plan.core.v,k+2)
    tanks.forEach(([x,z,r],i)=>{if(k>0&&i===vacant)return;sleeve(g,k*plan.core.u+x,plan.core.v+z,r,i?.9+.5*((i*7)%3)/2:2.1,i+10*(k+2))})
    // Threads between the tanks.
    for(let i=1;i<6;i++){if(k>0&&(i===vacant||i+1===vacant))continue;const a=tanks[i],b=tanks[i+1],U=k*plan.core.u,W=plan.core.v;thread(g,[U+a[0]*.84,B+2.3+.4*(i%3),W+a[1]*.84],[U+b[0]*.84,B+2.6,W+b[1]*.84],.45,.014,400+i+k*9)}
  }
}

// --- What it has not digested yet ----------------------------------------------------------------
export function workGlove(step=.55){
  const tips=[[-5.4,7.2],[-2.9,11.4],[-.2,12.4],[2.5,11.2]]
  return sculpt((x,y,z)=>{
    let d=join(limb(x,y,z*1.5,[-2.6,0,0],[2.4,0,0],3.6,3.6)/1.2,limb(x,y,z*1.2,[0,-3,0],[0,-10,.5],3.7,4.4),2.5)
    tips.forEach(([u,v],i)=>{d=join(d,limb(x,y,z,[-3.6+i*2.3,2.5,0],[u,v*.72,1.0+i*.3],1.25,1.1),.7);d=join(d,limb(x,y,z,[u,v*.72,1.0+i*.3],[u*1.05,v,-.6],1.1,.95),.5)})
    d=join(d,limb(x,y,z,[3.4,-1.5,0],[7.2,3.0,1.2],1.5,1.2),1.2)
    return d-.12*sin(y*2.4+x)*smooth(y,-4,-8)
  },[-9,-16,-6],[10,15,6],step,{paint:(x,y,z,n,a)=>{const k=mix(.3,1,a)*(.75+.5*lumps(x*.4,y*.4,z*.4)),c=y>3||x>4.5?[.62,.30,.06]:[.50,.47,.38];return [c[0]*k,c[1]*k,c[2]*k,.1,1]}})
}
export function hardHat(step=.9){
  return sculpt((x,y,z)=>{
    const l=sqrt((x/11.4)**2+(y/11.5)**2+(z/13.6)**2),shell=Math.abs((l-1)*11.5)-.35
    let d=max(shell-.55*exp(-((x/1.6)**2))*smooth(y,2,8),-y);const rim=hypot(x/11.6,z/13.8);d=min(d,max(Math.abs(y+.05)-.35,Math.abs((rim-1.04)*11.6)-.9,-9))
    return min(d,max(Math.abs(y+.15+(z-14)*.10)-.35,hypot(x/8.8,(z-12.2)/4.8)*5-5,-(rim-.98)*11))
  },[-14,-2,-16],[14,13,19],step,{dark:3,paint:(x,y,z,n,a)=>{const k=mix(.35,1,a)*(.9+.15*lumps(x*.2,y*.2,z*.2));return [.74*k,.74*k,.70*k,0,0]}})
}
