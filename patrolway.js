const {abs,min,max,hypot,ceil,atan2,sin,cos}=Math
const clamp=(v,l,h)=>max(l,min(h,v))
const angle=a=>atan2(sin(a),cos(a))

// The estate car in metres: half its width, its axles and how far the bumpers
// stand out before and behind them.
export const chassis={half:.90,base:2.67,nose:.87,tail:1.06,wheel:.325,track:.77}

// The forest road follows the trail in from the south. A car cannot take the
// bends of a footpath, so it cuts some of them. The front axle runs along it.
const corners=[[4.4,78],[4.3,74],[4.29,70],[4.41,67],[5.1,64],[6.37,61],[7.52,58],[7.71,55],[6.6,52],[4.73,49],[2.93,46],[1.66,43],[.87,40],[.33,37],[.08,34.6]]

export function road(step=.05){
  const line=[],p=corners,at=i=>p[clamp(i,0,p.length-1)]
  for(let i=0;i<p.length-1;i++){
    const [a,b,c,d]=[at(i-1),at(i),at(i+1),at(i+2)],n=ceil(hypot(c[0]-b[0],c[1]-b[1])/step)
    for(let k=0;k<n;k++){
      const t=k/n,f=j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t)
      line.push({x:f(0),z:f(1)})
    }
  }
  line.push({x:p.at(-1)[0],z:p.at(-1)[1]})
  return line
}

// Pull the car along the road by its front axle and note every pose. The same
// table brings it in and, read backwards, takes it out again.
export function drive(line=road(),step=.1){
  const poses=[],rear={x:line[0].x,z:line[0].z+chassis.base}
  let run=0,due=0
  line.forEach((p,i)=>{
    if(i)run+=hypot(p.x-line[i-1].x,p.z-line[i-1].z)
    const dx=p.x-rear.x,dz=p.z-rear.z,l=hypot(dx,dz)
    rear.x=p.x-dx/l*chassis.base;rear.z=p.z-dz/l*chassis.base
    if(run<due&&i<line.length-1)return
    due+=step
    const a=line[max(0,i-4)],b=line[min(line.length-1,i+4)],yaw=atan2(dx,dz)
    poses.push({x:p.x,z:p.z,yaw,steer:clamp(angle(atan2(b.x-a.x,b.z-a.z)-yaw),-.62,.62),s:run})
  })
  return {poses,length:run}
}
export const route=drive()

// Where the car is after s metres.
export function poseAt(s,out={}){
  const {poses}=route,n=poses.length-1
  let lo=0,hi=n
  while(hi-lo>1){const m=lo+hi>>1;if(poses[m].s>s)hi=m;else lo=m}
  const a=poses[lo],b=poses[hi],t=clamp((s-a.s)/(b.s-a.s||1),0,1)
  out.x=a.x+(b.x-a.x)*t;out.z=a.z+(b.z-a.z)*t;out.yaw=angle(a.yaw+angle(b.yaw-a.yaw)*t);out.steer=a.steer+(b.steer-a.steer)*t
  return out
}

// Distance from a point to the outline of the car, below zero inside it.
export function hull(p,x,z,aside=0){
  const s=sin(p.yaw),c=cos(p.yaw),dx=x-p.x,dz=z-p.z,f=dx*s+dz*c,l=abs(dx*c-dz*s)-chassis.half-aside
  const e=max(f-chassis.nose,-chassis.base-chassis.tail-f)
  return e>0||l>0?hypot(max(0,e),max(0,l)):max(e,l)
}

// Whether something of this size would stand in the road. The doors need more
// room where the car stops. Used once, when the December forest is laid out.
export function onRoad(x,z,r=0){
  if(z<31||z>80||x<-4||x>12)return false
  const last=route.poses.at(-1)
  if(hull(last,x,z,.75)<r)return true
  for(let i=0;i<route.poses.length;i+=2)if(hull(route.poses[i],x,z)<r)return true
  return false
}
