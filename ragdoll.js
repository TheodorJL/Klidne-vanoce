import {multiply,turn,between,axisTurn} from './figures.js'

const {PI,sin,cos,min,max,abs,hypot,sqrt,ceil,atan2,asin,exp}=Math
const clamp=(v,l,h)=>max(l,min(h,v))
const smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}

// A body without will: nineteen points, sticks between them and joints that
// bend only the way real ones do. World metres, no allocation while it runs.
// Many small steps with one pass each stay calm where a few big ones tremble.
const N=19,index=i=>3*i
export const points={head:0,neck:1,chest:2,shoulderL:3,shoulderR:4,waist:5,belly:6,hipL:7,hipR:8,elbowL:9,elbowR:10,wristL:11,wristR:12,kneeL:13,kneeR:14,ankleL:15,ankleR:16,toeL:17,toeR:18}
const [HEAD,NECK,CHEST,SL,SR,WAIST,BELLY,HL,HR,EL,ER,WL,WR,KL,KR,AL,AR,TL,TR]=Object.values(points).map(index)
const arms=[[SL,EL,WL,1],[SR,ER,WR,-1]],legs=[[HL,KL,AL,TL,1],[HR,KR,AR,TR,-1]]
// How easily a point gives way. Heads and hips are heavy, hands are not.
const ease=[.24,.25,.2,.22,.22,.13,.14,.13,.13,.45,.45,.75,.75,.21,.21,.36,.36,.9,.9]
const chestBody=[NECK,CHEST,SL,SR,WAIST],hipBody=[WAIST,BELLY,HL,HR]

// Where the points sit in the standing figure and how thick the body is there.
function measure(model){
  if(model.limp)return model.limp
  const {at,bindP:P,position:V,skin,weight,verts}=model,bone=(n,k)=>P[3*at[n]+k]
  const shoulder=bone('L UpperArm',1),hip=bone('L Thigh',1),s=hip/.895
  const trunk=new Set(['Root','Pelvis','Spine','Spine1','Spine2','L Clavicle','R Clavicle'].map(n=>at[n]))
  let top=0,front=0,back=0,belly=0,seat=0,side=0
  for(let i=0;i<verts;i++){
    let k=4*i
    for(let c=1;c<4;c++)if(weight[4*i+c]>weight[k])k=4*i+c
    const b=skin[k],x=abs(V[3*i]),y=V[3*i+1],z=V[3*i+2]
    if(b===at.Head)top=max(top,y)
    if(!trunk.has(b))continue
    if(abs(y-shoulder+.11*s)<.05*s&&x<.1*s){front=max(front,z);back=min(back,z)}
    if(abs(y-hip-.06*s)<.05*s){side=max(side,x);if(x<.1*s){belly=max(belly,z);seat=min(seat,z)}}
  }
  const rest=new Float32Array(3*N),set=(i,x,y,z)=>{rest[i]=x;rest[i+1]=y;rest[i+2]=z},copy=(i,n)=>set(i,bone(n,0),bone(n,1),bone(n,2))
  set(HEAD,0,bone('Head',1)+.53*(top-bone('Head',1)),bone('Head',2)+.006)
  copy(NECK,'Neck');copy(WAIST,'Spine1')
  set(CHEST,0,shoulder-.1*s,front-.06*s);set(BELLY,0,hip+.07*s,belly-.06*s)
  ;[['L UpperArm','L Forearm','L Hand'],['R UpperArm','R Forearm','R Hand']].forEach((n,i)=>n.forEach((b,j)=>copy(arms[i][j],b)))
  ;[['L Thigh','L Calf','L Foot','L Toe0'],['R Thigh','R Calf','R Foot','R Toe0']].forEach((n,i)=>n.forEach((b,j)=>copy(legs[i][j],b)))
  return model.limp={s,rest,front,back,belly,seat,side,middle:.5*(front+back),depth:.5*(front-back)}
}
const span=(p,a,b)=>hypot(p[b]-p[a],p[b+1]-p[a+1],p[b+2]-p[a+2])

// Axes of the chest or the hips: left, up, forward. c and s undo the lean the
// line between the two middle points has in the standing figure.
function axes(o,p,l,r,tx,ty,tz,c,s){
  let ax=p[l]-p[r],ay=p[l+1]-p[r+1],az=p[l+2]-p[r+2],d=1/(sqrt(ax*ax+ay*ay+az*az)||1);ax*=d;ay*=d;az*=d
  let zx=ay*tz-az*ty,zy=az*tx-ax*tz,zz=ax*ty-ay*tx;d=1/(sqrt(zx*zx+zy*zy+zz*zz)||1);zx*=d;zy*=d;zz*=d
  const yx=zy*az-zz*ay,yy=zz*ax-zx*az,yz=zx*ay-zy*ax
  o[0]=ax;o[1]=ay;o[2]=az
  o[3]=c*yx+s*zx;o[4]=c*yy+s*zy;o[5]=c*yz+s*zz
  o[6]=c*zx-s*yx;o[7]=c*zy-s*yy;o[8]=c*zz-s*yz
  return o
}
// The same as a rotation. Columns are x, y and z.
function toTurn(o,k,ax,ay,az,bx,by,bz,cx,cy,cz){
  const t=ax+by+cz
  let x,y,z,w
  if(t>0){const s=.5/sqrt(t+1);w=.25/s;x=(bz-cy)*s;y=(cx-az)*s;z=(ay-bx)*s}
  else if(ax>by&&ax>cz){const s=2*sqrt(1+ax-by-cz);w=(bz-cy)/s;x=.25*s;y=(bx+ay)/s;z=(cx+az)/s}
  else if(by>cz){const s=2*sqrt(1+by-ax-cz);w=(cx-az)/s;x=(bx+ay)/s;y=.25*s;z=(cy+bz)/s}
  else{const s=2*sqrt(1+cz-ax-by);w=(ay-bx)/s;x=(cx+az)/s;y=(cy+bz)/s;z=.25*s}
  const d=1/hypot(x,y,z,w)
  o[k]=x*d;o[k+1]=y*d;o[k+2]=z*d;o[k+3]=w*d
}
function mix(o,k,a,i,b,j,t){
  let dot=0,l=0
  for(let c=0;c<4;c++)dot+=a[i+c]*b[j+c]
  const s=dot<0?-t:t
  for(let c=0;c<4;c++){Q[c]=a[i+c]*(1-t)+b[j+c]*s;l+=Q[c]*Q[c]}
  l=1/sqrt(l)
  for(let c=0;c<4;c++)o[k+c]=Q[c]*l
}
const Q=new Float32Array(4),R=new Float32Array(4),H=new Float32Array(4),V=new Float32Array(3),U=new Float32Array(3)
// The parts whose rotation follows from the points. Everything else hangs on.
const parts={Root:0,Pelvis:0,Spine:0,Spine1:1,Spine2:2,'L Clavicle':2,'R Clavicle':2,Neck:3,Head:4,'L UpperArm':5,'R UpperArm':6,'L Forearm':7,'R Forearm':8,
  'L Thigh':9,'R Thigh':10,'L Calf':11,'R Calf':12,'L Foot':13,'R Foot':14}
// Bones placed by the hips (1) or by the chest (2) instead of their parent.
const placed={Root:1,Pelvis:1,Spine:1,'L Thigh':1,'R Thigh':1,Spine1:2,Spine2:2,Neck:2,'L Clavicle':2,'R Clavicle':2,'L UpperArm':2,'R UpperArm':2}
const identity=new Float32Array([0,0,0,1])

// How a sleeper lies: arms off the body, everything a little bent.
const slack={head:[.1,0,0],hands:[[.42,.90,.16],[-.42,.90,.16]],elbows:[[.6,0,-1],[-.6,0,-1]],feet:[[.17,.13,-.06],[-.17,.13,-.06]],knees:[[.35,0,1],[-.35,0,1]],toes:[[1,.45],[1,-.45]]}

export class Ragdoll{
  constructor(model){
    const m=measure(model),{rest,s}=m
    Object.assign(this,{model,m,s})
    this.p=new Float64Array(3*N);this.q=new Float64Array(3*N);this.v=new Float64Array(3*N)
    this.floor=new Float64Array(N).fill(-1e3);this.clear=new Float64Array(N)
    this.C=new Float64Array(9);this.B=new Float64Array(9)
    // Pairs of points and the shortest and longest distance between them.
    const list=[],stick=(a,b,lo=1,hi=1,size=span(rest,a,b))=>list.push([a,b,lo*size,hi*size])
    for(const body of [chestBody,hipBody])body.forEach((a,i)=>body.slice(i+1).forEach(b=>stick(a,b)))
    stick(NECK,HEAD)
    for(const [a,b,c] of arms){stick(a,b);stick(b,c)}
    for(const [a,b,c,d] of legs){stick(a,b);stick(b,c);stick(c,d)}
    this.rigid=list.length
    stick(CHEST,BELLY,.5,1.13)
    stick(SL,HL,.74,1.07);stick(SR,HR,.74,1.07);stick(SL,HR,.76,1.06);stick(SR,HL,.76,1.06)
    stick(HEAD,SL,.70,1.3);stick(HEAD,SR,.70,1.3);stick(HEAD,CHEST,.74,1.2)
    for(const [a,b,c,d] of legs){
      const l=span(rest,a,b)+span(rest,b,c)
      stick(a,c,.33,9,l);stick(b,d,.87,1.09);stick(WAIST,b,.92,9,span(rest,a,b));stick(CHEST,b,.22,9,s)
    }
    for(const [a,b,c] of arms){stick(a,c,.37,9,span(rest,a,b)+span(rest,b,c));stick(HEAD,c,.135,9,s)}
    stick(KL,KR,.115,9,s);stick(AL,AR,.10,9,s);stick(WL,WR,.07,9,s)
    const count=this.count=list.length
    this.a=Uint8Array.from(list,l=>l[0]);this.b=Uint8Array.from(list,l=>l[1])
    this.lo=Float64Array.from(list,l=>l[2]);this.hi=Float64Array.from(list,l=>l[3])
    this.loNow=new Float64Array(count);this.hiNow=new Float64Array(count);this.first=new Float64Array(count)
    this.wa=Float64Array.from(list,([a,b])=>ease[a/3]/(ease[a/3]+ease[b/3]));this.wb=this.wa.map(w=>1-w)
    const lean=(tx,ty,tz)=>{const d=hypot(ty,tz);return [ty/d,-tz/d]}
    this.chestLean=lean(0,rest[NECK+1]-rest[WAIST+1],rest[NECK+2]-rest[WAIST+2])
    this.hipLean=lean(0,rest[WAIST+1]-rest[HL+1],rest[WAIST+2]-rest[HL+2])
    this.neck=span(rest,NECK,HEAD);this.length=[span(rest,SL,EL),span(rest,EL,WL),span(rest,HL,KL),span(rest,KL,AL),span(rest,AL,TL)]
    // Trunks close by, filled once per frame.
    this.trunks=new Float64Array(24);this.near=0
    this.wall=null
    this.goal=new Float64Array(3*N);this.hold=new Float64Array(N);this.shape=new Float64Array(3*N);this.tone=new Float64Array(N)
    this.gravity=1;this.led=false;this.brace=0;this.turnHead=0;this.headGoal=0;this.wrist=[0,0];this.supple=.18
    this.time=0;this.calm=0;this.still=false;this.touch=0;this.lain=0;this.lies=false;this.speed=9
    // The bones of this skeleton in terms of the points.
    const n=model.bones.length
    this.part=Int8Array.from(model.bones,b=>parts[b]??-1);this.home=Uint8Array.from(model.bones,b=>placed[b]||0)
    this.hand=Int8Array.from(model.bones,b=>b==='L Hand'?0:b==='R Hand'?1:-1)
    this.G=new Float32Array(4*15);this.L=new Float64Array(3*N)
    this.fit=new Float32Array(4*n);this.keep=new Float32Array(4*n);this.gapP=new Float32Array(3*n);this.drift=0
    this.L.set(rest);this.frames()
    for(let i=0;i<n;i++){
      const k=this.part[i]
      if(k<0)continue
      R[0]=-this.G[4*k];R[1]=-this.G[4*k+1];R[2]=-this.G[4*k+2];R[3]=this.G[4*k+3]
      multiply(this.fit,4*i,R,0,model.bindQ,4*i)
    }
    this.midHip=[0,rest[HL+1],rest[HL+2]]
    this.midChest=[0,1,2].map(c=>(rest[NECK+c]+rest[SL+c]+rest[SR+c]+rest[WAIST+c])/4)
    // Fingers of a hand that holds nothing.
    this.loose=[]
    model.bones.forEach((b,i)=>{
      const f=/^([LR]) Finger(\d)(\d?)$/.exec(b)
      if(!f)return
      const thumb=f[2]==='0',a=thumb?.12:(f[3]===''?.30:.52)+.05*f[2],q=new Float32Array(4)
      axisTurn(Q,0,0,1,a);multiply(q,0,model.local,4*i,Q,0)
      this.loose.push([i,q])
    })
  }
  // Take over the shape a figure has now. Its speed follows from the shape it
  // had a moment ago, if there is one.
  read(f,before,dt){
    const {model:{at,bindP,bindQ},m:{rest},p,v}=this,{position:P,rotation:W}=f
    const e=f.object.matrix.elements
    const put=(i,bone)=>{
      const b=at[bone]
      R[0]=-bindQ[4*b];R[1]=-bindQ[4*b+1];R[2]=-bindQ[4*b+2];R[3]=bindQ[4*b+3];multiply(H,0,W,4*b,R,0)
      for(let c=0;c<3;c++)V[c]=rest[i+c]-bindP[3*b+c]
      turn(U,0,H,0,V,0)
      const x=P[3*b]+U[0],y=P[3*b+1]+U[1],z=P[3*b+2]+U[2]
      for(let c=0;c<3;c++)p[i+c]=e[c]*x+e[4+c]*y+e[8+c]*z+e[12+c]
    }
    put(HEAD,'Head');put(NECK,'Neck');put(CHEST,'Spine2');put(WAIST,'Spine1');put(BELLY,'Pelvis')
    put(SL,'L UpperArm');put(SR,'R UpperArm');put(EL,'L Forearm');put(ER,'R Forearm');put(WL,'L Hand');put(WR,'R Hand')
    put(HL,'L Thigh');put(HR,'R Thigh');put(KL,'L Calf');put(KR,'R Calf');put(AL,'L Foot');put(AR,'R Foot');put(TL,'L Toe0');put(TR,'R Toe0')
    if(before)for(let i=0;i<3*N;i++)v[i]=clamp((p[i]-before[i])/max(dt,.004),-3.5,3.5)
    return this
  }
  // Start from the points as they are. Joints that are out of their range or
  // sticks the pose has bent get a moment to come home.
  begin(settled=false){
    const {p,a,b,first}=this
    for(let c=0;c<this.count;c++)first[c]=settled?this.lo[c]:span(p,a[c],b[c])
    this.time=settled?1:0;this.calm=0;this.still=false;this.led=false;this.gravity=1;this.touch=0;this.lain=0;this.speed=9;this.wall=null
    this.hold.fill(0);this.limp()
    return this.range()
  }
  sense(ground,ahead=0){
    const {p,v,floor}=this
    for(let j=0;j<N;j++)floor[j]=ground(p[3*j]+v[3*j]*ahead,p[3*j+2]+v[3*j+2]*ahead)
    return this
  }
  // No will of its own, only what tendons do.
  limp(){
    this.model.slack??=posture(this.model,slack)
    return this.brave(this.model.slack,9,0)
  }
  // Pull towards a posture: one stiffness or one per point.
  brave(shape,tone,brace=2){
    const {shape:o,tone:t}=this
    for(let j=0;j<N;j++){
      for(let c=0;c<3;c++)o[3*j+c]=shape[3*j+c]-shape[WAIST+c]
      t[j]=j>=1&&j<=8?0:tone.length?tone[j]:tone
    }
    this.brace=brace
    return this
  }
  range(){
    const {first,lo,hi,loNow,hiNow,rigid}=this,t=1-smooth(this.time,0,.32)
    for(let c=0;c<this.count;c++){
      const d=first[c]
      if(c<rigid)loNow[c]=hiNow[c]=lo[c]+(d-lo[c])*t
      else{loNow[c]=lo[c]+(min(d,lo[c])-lo[c])*t;hiNow[c]=hi[c]+(max(d,hi[c])-hi[c])*t}
    }
    return this
  }
  // Remember how the bones lie beside the points and let it fade.
  adopt(f){
    const {keep,gapP,part,home}=this,W=f.rotation.slice(),P=f.position.slice(),{x,y,z}=f,c=cos(f.yaw),s=sin(f.yaw)
    this.drift=0;this.pose(f)
    const mx=((x-f.x)*c-(z-f.z)*s)/f.scale,my=(y-f.y)/f.scale,mz=((x-f.x)*s+(z-f.z)*c)/f.scale
    for(let i=0;i<P.length;i+=3){P[i]+=mx;P[i+1]+=my;P[i+2]+=mz}
    for(let i=0;i<part.length;i++){
      for(let c=0;c<3;c++)gapP[3*i+c]=home[i]?P[3*i+c]-f.position[3*i+c]:0
      const o=4*i
      R[0]=-f.rotation[o];R[1]=-f.rotation[o+1];R[2]=-f.rotation[o+2];R[3]=f.rotation[o+3];multiply(keep,o,R,0,W,o)
      if(keep[o+3]<0)for(let c=0;c<4;c++)keep[o+c]*=-1
    }
    this.drift=1
    return this
  }
  step(dt,ground,woods){
    if(this.still||!(dt>0))return
    const {p,v,trunks}=this
    dt=min(dt,.06)
    this.sense(ground,dt*.5);this.near=0
    if(woods)for(const o of woods.near(p[WAIST],p[WAIST+2])){
      const r=o.r||.14
      if(o.gone||this.near>=24||hypot(o.x-p[WAIST],o.z-p[WAIST+2])>r+1.25)continue
      trunks[this.near++]=o.x;trunks[this.near++]=o.z;trunks[this.near++]=r
    }
    const n=clamp(ceil(dt*480-.01),1,24),h=dt/n
    this.touch=0;this.lies=false
    for(let i=0;i<n;i++)this.substep(h)
    // Snow takes the swing out of whoever lies in it.
    if(this.lies)this.lain+=dt*(this.lain<.12?.5:.85)
    this.time+=dt;this.drift=max(0,this.drift-dt/.6)
    if(this.time<.4)this.range()
    this.faces(dt)
    // A body that has come to rest costs nothing any more.
    let fast=0
    for(let i=0;i<3*N;i++)fast=max(fast,abs(v[i]))
    this.speed=fast
    this.calm=fast<.09&&!this.led?this.calm+dt:0
    if((this.calm>.35||(this.lain>1.5&&fast<.3||this.lain>1.95||this.lies&&this.time>3.8)&&!this.led)&&!this.drift)this.still=true
  }
  substep(h){
    const {p,q,v,led,floor,clear}=this,g=9.81*h*this.gravity,snow=1-min(120,.45+9*this.lain+26*this.lain**4)*h,free=1-(.45+2.5*min(1,this.lain))*h
    for(let i=0;i<3*N;i+=3){
      // What still hangs in the air goes on falling.
      const air=p[i+1]-floor[i/3]-clear[i/3]<.05?snow:free
      v[i]*=air;v[i+1]=v[i+1]*air-g;v[i+2]*=air
      for(let c=i;c<i+3;c++){q[c]=p[c];p[c]+=(led?0:v[c])*h}
    }
    const {chestLean:a,hipLean:b,C,B}=this
    axes(C,p,SL,SR,p[NECK]-p[WAIST],p[NECK+1]-p[WAIST+1],p[NECK+2]-p[WAIST+2],a[0],a[1])
    axes(B,p,HL,HR,p[WAIST]-.5*(p[HL]+p[HR]),p[WAIST+1]-.5*(p[HL+1]+p[HR+1]),p[WAIST+2]-.5*(p[HL+2]+p[HR+2]),b[0],b[1])
    if(led)this.lead(h);else this.strain(h)
    this.sticks();this.contacts(h)
    const k=1/h
    for(let i=0;i<3*N;i++)v[i]=clamp((p[i]-q[i])*k,-9,9)
    // What is still out of place moves without gaining speed.
    this.joints();this.rub(h);this.sticks()
  }
  // Joints rub. The slower a lying body gets, the more they do.
  rub(h){
    const {v}=this,k=min(.25,h*(3.5+22*min(1,this.lain)+this.brace))
    for(const [a,b,w] of soft)for(let c=0;c<3;c++){
      const d=(v[b+c]-v[a+c])*k
      v[a+c]+=d*w;v[b+c]-=d*(1-w)
    }
  }
  // Follow the points of a posture in the world: getting up on one's own.
  lead(h){
    const {p,goal,hold}=this
    for(let j=0;j<N;j++){
      const k=1-exp(-hold[j]*h),i=3*j
      p[i]+=(goal[i]-p[i])*k;p[i+1]+=(goal[i+1]-p[i+1])*k;p[i+2]+=(goal[i+2]-p[i+2])*k
    }
  }
  // Muscles pull towards a shape that turns with the hips, tone is their
  // stiffness. The pull is balanced over the whole body, nobody flies by his
  // own strength. Even a limp body has a little of it.
  strain(h){
    const {p,shape,tone,B}=this
    let mx=0,my=0,mz=0,mass=0,any=false
    for(let j=0;j<N;j++){
      const w=1/ease[j];mass+=w
      if(!tone[j]){D[3*j]=D[3*j+1]=D[3*j+2]=0;continue}
      any=true
      const i=3*j,k=min(.3,tone[j]*h*h),x=shape[i],y=shape[i+1],z=shape[i+2]
      const dx=(p[WAIST]+B[0]*x+B[3]*y+B[6]*z-p[i])*k,dy=(p[WAIST+1]+B[1]*x+B[4]*y+B[7]*z-p[i+1])*k,dz=(p[WAIST+2]+B[2]*x+B[5]*y+B[8]*z-p[i+2])*k
      D[i]=dx;D[i+1]=dy;D[i+2]=dz;mx+=w*dx;my+=w*dy;mz+=w*dz
    }
    if(!any)return
    mx/=mass;my/=mass;mz/=mass
    // Nor does he turn by it: take out the spin this would give the whole.
    let cx=0,cy=0,cz=0,lx=0,ly=0,lz=0,ix=0,iy=0,iz=0
    for(let j=0;j<N;j++){const w=1/ease[j],i=3*j;cx+=w*p[i];cy+=w*p[i+1];cz+=w*p[i+2]}
    cx/=mass;cy/=mass;cz/=mass
    for(let j=0;j<N;j++){
      const w=1/ease[j],i=3*j,x=p[i]-cx,y=p[i+1]-cy,z=p[i+2]-cz,dx=D[i]-=mx,dy=D[i+1]-=my,dz=D[i+2]-=mz
      lx+=w*(y*dz-z*dy);ly+=w*(z*dx-x*dz);lz+=w*(x*dy-y*dx);ix+=w*(y*y+z*z);iy+=w*(x*x+z*z);iz+=w*(x*x+y*y)
    }
    lx/=ix;ly/=iy;lz/=iz
    for(let i=0;i<3*N;i+=3){
      const x=p[i]-cx,y=p[i+1]-cy,z=p[i+2]-cz
      p[i]+=D[i]-(ly*z-lz*y);p[i+1]+=D[i+1]-(lz*x-lx*z);p[i+2]+=D[i+2]-(lx*y-ly*x)
    }
  }
  sticks(){
    const {p,a,b,wa,wb,loNow,hiNow,count}=this
    for(let c=0;c<count;c++){
      const i=a[c],j=b[c],dx=p[j]-p[i],dy=p[j+1]-p[i+1],dz=p[j+2]-p[i+2],l=dx*dx+dy*dy+dz*dz,lo=loNow[c],hi=hiNow[c]
      if(l>=lo*lo&&l<=hi*hi)continue
      const d=sqrt(l)||1e-6,k=(d-(d<lo?lo:hi))/d,x=dx*k,y=dy*k,z=dz*k,s=wa[c],t=wb[c]
      p[i]+=x*s;p[i+1]+=y*s;p[i+2]+=z*s;p[j]-=x*t;p[j+1]-=y*t;p[j+2]-=z*t
    }
  }
  joints(){
    const {p,v,C,B,s,length:[la,lf,lt,lc,ls],m}=this
    // The chest turns some fifty degrees against the hips, not more.
    const across=C[0]*B[6]+C[1]*B[7]+C[2]*B[8],along=C[0]*B[0]+C[1]*B[1]+C[2]*B[2],twist=atan2(across,along)
    if(abs(twist)>.8){
      const o=twist>0?1:-1,wide=m.rest[SL],narrow=m.rest[HL]
      const spin=o*(((v[SL]-v[SR])*C[6]+(v[SL+1]-v[SR+1])*C[7]+(v[SL+2]-v[SR+2])*C[8])/(2*wide)-((v[HL]-v[HR])*B[6]+(v[HL+1]-v[HR+1])*B[7]+(v[HL+2]-v[HR+2])*B[8])/(2*narrow))
      const stop=max(0,spin)*.5,back=(abs(twist)-.8)*.06
      for(let c=0;c<3;c++){
        const f=C[6+c]*o*wide,g=B[6+c]*o*narrow
        v[SL+c]-=f*stop;v[SR+c]+=f*stop;v[HL+c]+=g*stop;v[HR+c]-=g*stop
        p[SL+c]-=f*back;p[SR+c]+=f*back;p[HL+c]+=g*back;p[HR+c]-=g*back
      }
    }
    // The neck: more to the front than to the back, never upside down.
    {
      const l=this.neck,x=p[HEAD]-p[NECK],y=p[HEAD+1]-p[NECK+1],z=p[HEAD+2]-p[NECK+2]
      const X=(x*C[0]+y*C[1]+z*C[2])/l,Y=(x*C[3]+y*C[4]+z*C[5])/l,Z=(x*C[6]+y*C[7]+z*C[8])/l
      if(Z<-.34)push(p,v,HEAD,NECK,C[6],C[7],C[8],(-.34-Z)*l,.6)
      if(Z>.74)push(p,v,NECK,HEAD,C[6],C[7],C[8],(Z-.74)*l,.4)
      if(abs(X)>.48){const o=X>0?-1:1;push(p,v,HEAD,NECK,C[0]*o,C[1]*o,C[2]*o,(abs(X)-.48)*l,.6)}
      if(Y<.42)push(p,v,HEAD,NECK,C[3],C[4],C[5],(.42-Y)*l,.6)
    }
    for(let n=0;n<2;n++){
      const side=n?-1:1
      let [S,E,W]=arms[n]
      // The upper arm does not go far behind the back or through the chest.
      let x=p[E]-p[S],y=p[E+1]-p[S+1],z=p[E+2]-p[S+2]
      let X=(x*C[0]+y*C[1]+z*C[2])*side/la,Y=(x*C[3]+y*C[4]+z*C[5])/la,Z=(x*C[6]+y*C[7]+z*C[8])/la
      let k=-(.36+.36*max(0,-Y))-Z
      if(k>0)push(p,v,E,S,C[6],C[7],C[8],k*la,.7)
      k=-(.22+.5*max(0,Z))-X
      if(k>0)push(p,v,E,S,C[0]*side,C[1]*side,C[2]*side,k*la,.7)
      // An elbow opens to a straight arm and no further. Which way is further
      // depends on where the upper arm points.
      let dx=Z+max(0,Y),dy=0,dz=-X-max(0,-Y),o=dx*X+dz*Z
      dx-=o*X;dy-=o*Y;dz-=o*Z
      let l=hypot(dx,dy,dz)
      if(l>.05){
        l=1/l;dx*=l*side;dy*=l;dz*=l
        const nx=dx*C[0]+dy*C[3]+dz*C[6],ny=dx*C[1]+dy*C[4]+dz*C[7],nz=dx*C[2]+dy*C[5]+dz*C[8]
        k=(p[W]-p[E])*nx+(p[W+1]-p[E+1])*ny+(p[W+2]-p[E+2])*nz-.03*lf
        if(k>0)push(p,v,E,W,nx,ny,nz,k,.4)
      }
      const [T,K,A,F]=legs[n]
      x=p[K]-p[T];y=p[K+1]-p[T+1];z=p[K+2]-p[T+2]
      X=(x*B[0]+y*B[1]+z*B[2])*side/lt;Y=(x*B[3]+y*B[4]+z*B[5])/lt;Z=(x*B[6]+y*B[7]+z*B[8])/lt
      const bent=max(0,Z)
      k=-.32-Z
      if(k>0)push(p,v,K,T,B[6],B[7],B[8],k*lt,.6)
      k=X-(.66+.25*bent)
      if(k>0)push(p,v,T,K,B[0]*side,B[1]*side,B[2]*side,k*lt,.4)
      k=-(.27+.25*bent)-X
      if(k>0)push(p,v,K,T,B[0]*side,B[1]*side,B[2]*side,k*lt,.6)
      // The knee: its front and side carried from the hips along the thigh.
      const r=max(.12,1-Y),fz=Z/r,fx=X/r
      // x' and z' of the hips after the shortest turn of "down" onto the thigh.
      let gx=-fz*X*side,gy=-fz*(Y-1),gz=1-fz*Z,hx=side-fx*X*side,hy=-fx*(Y-1),hz=-fx*Z
      const wx=gx*B[0]+gy*B[3]+gz*B[6],wy=gx*B[1]+gy*B[4]+gz*B[7],wz=gx*B[2]+gy*B[5]+gz*B[8]
      const ox=hx*B[0]+hy*B[3]+hz*B[6],oy=hx*B[1]+hy*B[4]+hz*B[7],oz=hx*B[2]+hy*B[5]+hz*B[8]
      let cx=p[A]-p[K],cy=p[A+1]-p[K+1],cz=p[A+2]-p[K+2]
      const ahead=cx*wx+cy*wy+cz*wz
      if(ahead>.02*lc)push(p,v,K,A,wx,wy,wz,ahead-.02*lc,.4)
      const out=cx*ox+cy*oy+cz*oz,room=.07*lc+max(0,-ahead)
      if(abs(out)>room){const o=Math.sign(out);push(p,v,K,A,ox*o,oy*o,oz*o,abs(out)-room,.35)}
      // Toes point the way the knee does, a little outwards at most.
      cx=p[A]-p[K];cy=p[A+1]-p[K+1];cz=p[A+2]-p[K+2]
      const c2=1/(cx*cx+cy*cy+cz*cz||1),e=(wx*cx+wy*cy+wz*cz)*c2
      let qx=wx-e*cx,qy=wy-e*cy,qz=wz-e*cz;l=1/(hypot(qx,qy,qz)||1);qx*=l;qy*=l;qz*=l
      const ux=p[F]-p[A],uy=p[F+1]-p[A+1],uz=p[F+2]-p[A+2],on=ux*qx+uy*qy+uz*qz
      if(on<.12*ls)push(p,v,F,A,qx,qy,qz,.12*ls-on,.85)
      x=qy*cz-qz*cy;y=qz*cx-qx*cz;z=qx*cy-qy*cx;l=1/(hypot(x,y,z)||1);x*=l;y*=l;z*=l
      const off=ux*x+uy*y+uz*z,free=.15*ls+1.6*max(0,on)
      if(abs(off)>free){const o=off>0?-1:1;push(p,v,F,A,x*o,y*o,z*o,abs(off)-free,.85)}
      // Arms lie on the body, not in it.
      for(const i of [E,W]){
        const t=i===E?.045*s:.032*s
        aside(p,v,i,C,-.02*s,.36*s,.155*s+t,m.depth+t,m.middle-m.rest[WAIST+2])
        aside(p,v,i,B,-.40*s,-.02*s,m.side*.92+t,.5*(m.belly-m.seat)+t,.5*(m.belly+m.seat)-m.rest[WAIST+2])
      }
      for(const i of [K,A]){
        const t=i===K?.055*s:.03*s
        aside(p,v,i,C,-.02*s,.36*s,.155*s+t,m.depth+t,m.middle-m.rest[WAIST+2])
        aside(p,v,i,B,-.33*s,-.02*s,m.side*.92+t,.5*(m.belly-m.seat)+t,.5*(m.belly+m.seat)-m.rest[WAIST+2])
      }
    }
    apart(p,v,HL,KL,HR,KR,.125*s);apart(p,v,KL,AL,KR,AR,.10*s);apart(p,v,HL,KL,KR,AR,.115*s);apart(p,v,KL,AL,HR,KR,.115*s)
  }
  contacts(h){
    const {p,q,floor,clear,C,B,s,m,near,trunks,wall,led}=this
    // A chest is wide and flat, so its height above the snow depends on how it
    // lies. It sinks about five centimetres in either way.
    const cz=C[7]*C[7],bz=B[7]*B[7],sink=.05
    clear[0]=.056*s;clear[1]=.03*s;clear[2]=.06*s-sink+.012
    clear[3]=clear[4]=.02*s+(m.rest[SL+2]-m.back-sink-.02*s)*(C[7]>0?cz:.6*cz)
    clear[5]=.075*s+.02*bz;clear[6]=.06*s-sink+.012
    clear[7]=clear[8]=m.side-m.rest[HL]-sink+(-m.seat-m.side+m.rest[HL])*bz
    clear[9]=clear[10]=.022*s;clear[11]=clear[12]=.016*s;clear[13]=clear[14]=.045*s;clear[15]=clear[16]=.042*s;clear[17]=clear[18]=.022*s
    if(near)for(let j=0;j<N;j++)for(let t=0;t<near;t+=3){
      const i=3*j,x=p[i]-trunks[t],z=p[i+2]-trunks[t+1],r=trunks[t+2]+(j<9?.10:.05)*s,d=x*x+z*z
      if(d>=r*r||d<1e-8)continue
      const l=sqrt(d),nx=x/l,nz=z/l,k=r-l,go=k+(p[i]-q[i])*nx+(p[i+2]-q[i+2])*nz
      p[i]+=nx*k;p[i+2]+=nz*k;q[i]+=nx*go;q[i+2]+=nz*go
      // Bark holds a coat.
      q[i+1]+=(p[i+1]-q[i+1])*min(1,.4*k/max(1e-6,abs(p[i+1]-q[i+1])))
    }
    if(near)for(const l of long)for(let t=0;t<near;t+=3){
      // The middle of a thigh or a forearm, so that thin trunks do not pass.
      const [a,b]=l,x=.5*(p[a]+p[b])-trunks[t],z=.5*(p[a+2]+p[b+2])-trunks[t+1],r=trunks[t+2]+.06*s,d=x*x+z*z
      if(d>=r*r||d<1e-8)continue
      const e=sqrt(d),nx=x/e,nz=z/e,k=r-e
      for(let c=0;c<2;c++){
        const i=l[c],go=k+min(0,(p[i]-q[i])*nx+(p[i+2]-q[i+2])*nz)
        p[i]+=nx*k;p[i+2]+=nz*k;q[i]+=nx*go;q[i+2]+=nz*go
      }
    }
    if(wall)for(let j=0;j<9;j++){
      const i=3*j,d=(p[i]-wall.x)*wall.nx+(p[i+2]-wall.z)*wall.nz,k=(j===0?.10:j===5?.13:.12)*s-d
      if(k>0){p[i]+=wall.nx*k;p[i+2]+=wall.nz*k;q[i]=p[i];q[i+2]=p[i+2]}
    }
    for(let j=0;j<N;j++){
      const i=3*j,base=floor[j]+clear[j],deep=base-p[i+1]
      if(deep<=0)continue
      if(j<9&&j!==6){this.lies=true;this.touch=max(this.touch,(q[i+1]-p[i+1])/h)}
      // Nothing bounces off the snow. Whoever starts below comes out slowly.
      p[i+1]=q[i+1]=min(base,max(p[i+1],q[i+1]+.7*h))
      if(led)continue
      // Snow holds what does not push hard enough and drags the rest.
      const dx=p[i]-q[i],dz=p[i+2]-q[i+2],d=sqrt(dx*dx+dz*dz),grip=1.1*deep+.02*h
      const k=d>grip?(1-grip/d)*(1-7*h):0
      p[i]=q[i]+dx*k;p[i+2]=q[i+2]+dz*k
    }
  }
  // Which way the face lies and how the hands settle.
  faces(dt){
    const {p,floor,C,s}=this,low=p[HEAD+1]-floor[0]<.26*s
    const down=-C[7]
    const goal=low?down>.25?(this.turnHead<0||!this.turnHead&&this.headGoal<0?-1:1)*1.3*smooth(down,.2,.75):this.headGoal*smooth(-down,.2,.8):0
    this.turnHead+=(goal-this.turnHead)*min(1,dt*(low?7:3))
  }
  // Rotations of the limbs in the space of L.
  frames(){
    const {L,G,chestLean:a,hipLean:b}=this,C=X1,B=X2
    axes(C,L,SL,SR,L[NECK]-L[WAIST],L[NECK+1]-L[WAIST+1],L[NECK+2]-L[WAIST+2],a[0],a[1])
    axes(B,L,HL,HR,L[WAIST]-.5*(L[HL]+L[HR]),L[WAIST+1]-.5*(L[HL+1]+L[HR+1]),L[WAIST+2]-.5*(L[HL+2]+L[HR+2]),b[0],b[1])
    toTurn(G,0,...B);toTurn(G,8,...C);mix(G,4,G,0,G,8,.5)
    // The head tips with its point and turns about its own axis.
    const {rest}=this.m
    V[0]=0;V[1]=rest[HEAD+1]-rest[NECK+1];V[2]=rest[HEAD+2]-rest[NECK+2];turn(U,0,G,8,V,0)
    let x=L[HEAD]-L[NECK],y=L[HEAD+1]-L[NECK+1],z=L[HEAD+2]-L[NECK+2]
    between(H,U[0],U[1],U[2],x,y,z);multiply(R,0,H,0,G,8)
    const l=1/(hypot(x,y,z)||1)
    axisTurn(H,x*l,y*l,z*l,this.turnHead);multiply(G,16,H,0,R,0);mix(G,12,G,8,G,16,.5)
    for(let n=0;n<2;n++){
      const side=n?-1:1,[S,E,W]=arms[n],[T,K,A,F]=legs[n]
      // A straight arm still knows which way it would bend.
      x=L[E]-L[S];y=L[E+1]-L[S+1];z=L[E+2]-L[S+2];let d=1/(hypot(x,y,z)||1);x*=d;y*=d;z*=d
      const X=(x*C[0]+y*C[1]+z*C[2])*side,Y=x*C[3]+y*C[4]+z*C[5],Z=x*C[6]+y*C[7]+z*C[8],ex=-(Z+max(0,Y))*side,ez=X+max(0,-Y)
      limb(G,20+4*n,28+4*n,L,S,E,W,ex*C[0]+ez*C[6],ex*C[1]+ez*C[7],ex*C[2]+ez*C[8],.3)
      // The front of the knee: from the hips along the thigh, and the toes.
      x=L[K]-L[T];y=L[K+1]-L[T+1];z=L[K+2]-L[T+2];d=1/(hypot(x,y,z)||1);x*=d;y*=d;z*=d
      const v=x*B[3]+y*B[4]+z*B[5],w=(x*B[6]+y*B[7]+z*B[8])/max(.12,1-v)
      const fx=B[6]-w*(x-B[3]),fy=B[7]-w*(y-B[4]),fz=B[8]-w*(z-B[5])
      let tx=L[F]-L[A],ty=L[F+1]-L[A+1],tz=L[F+2]-L[A+2];const o=tx*x+ty*y+tz*z;tx-=o*x;ty-=o*y;tz-=o*z;d=1/(hypot(tx,ty,tz)||1)
      limb(G,36+4*n,44+4*n,L,T,K,A,-(fx*.6+tx*d),-(fy*.6+ty*d),-(fz*.6+tz*d),.3)
      // The foot points at its toes and keeps its sides level with the knee's.
      x=L[F]-L[A];y=L[F+1]-L[A+1];z=L[F+2]-L[A+2];d=1/(hypot(x,y,z)||1);x*=d;y*=d;z*=d
      let cx=hinge[0],cy=hinge[1],cz=hinge[2];const e=cx*x+cy*y+cz*z;cx-=e*x;cy-=e*y;cz-=e*z;d=1/(hypot(cx,cy,cz)||1);cx*=d;cy*=d;cz*=d
      toTurn(G,52+4*n,x,y,z,cy*z-cz*y,cz*x-cx*z,cx*y-cy*x,cx,cy,cz)
    }
  }
  // Give the bones of a figure the shape of the points. Its place is under the
  // hips, its heading stays what it is.
  pose(f){
    const {model,p,L,G,part,home,hand,fit,keep,gapP,midHip,midChest,floor}=this,{parents,bindP}=model,{rotation:W,position:P,pose,offset}=f
    f.x=.5*(p[HL]+p[HR]);f.z=.5*(p[HL+2]+p[HR+2]);f.y=.5*(floor[7]+floor[8]);f.tilt=f.roll=0
    const c=cos(f.yaw),s=sin(f.yaw),k=1/f.scale,fade=smooth(this.drift,0,1)
    for(let i=0;i<3*N;i+=3){
      const x=p[i]-f.x,z=p[i+2]-f.z
      L[i]=(x*c-z*s)*k;L[i+1]=(p[i+1]-f.y)*k;L[i+2]=(x*s+z*c)*k
    }
    this.frames()
    const hx=.5*(L[HL]+L[HR]),hy=.5*(L[HL+1]+L[HR+1]),hz=.5*(L[HL+2]+L[HR+2])
    const mx=.25*(L[NECK]+L[SL]+L[SR]+L[WAIST]),my=.25*(L[NECK+1]+L[SL+1]+L[SR+1]+L[WAIST+1]),mz=.25*(L[NECK+2]+L[SL+2]+L[SR+2]+L[WAIST+2])
    for(let i=0;i<part.length;i++){
      const o=4*i,v=3*i,a=parents[i],g=part[i],h=home[i]
      if(h){
        const m=h===1?midHip:midChest
        V[0]=bindP[v]-m[0];V[1]=bindP[v+1]-m[1];V[2]=bindP[v+2]-m[2];turn(P,v,G,h===1?0:8,V,0)
        P[v]+=h===1?hx:mx;P[v+1]+=h===1?hy:my;P[v+2]+=h===1?hz:mz
        if(fade)for(let c=0;c<3;c++)P[v+c]+=gapP[v+c]*fade
      }else{turn(P,v,W,4*a,offset,v);for(let c=0;c<3;c++)P[v+c]+=P[3*a+c]}
      if(g>=0)multiply(W,o,G,4*g,fit,o)
      else{multiply(W,o,W,4*a,pose,o);if(hand[i]>=0)this.wristTurn(W,P,i,hand[i],k,f)}
      if(fade&&(g>=0||hand[i]>=0)){mix(H,0,identity,0,keep,o,fade);multiply(R,0,W,o,H,0);W.set(R,o)}
    }
  }
  // A limp hand lies flat on what is under it, or it hangs.
  wristTurn(W,P,i,n,k,f){
    const {model,floor,s}=this,o=4*i,a=model.parents[i],limp=1-min(1,max(this.tone[11+n],this.hold[11+n])/8)
    multiply(W,o,W,4*a,model.local,o)
    const j=11+n,over=P[3*i+1]-(floor[j]-f.y)*k,close=(1-smooth(over,.05,.16))
    V[0]=0;V[1]=1;V[2]=0;turn(U,0,W,o,V,0);const up=U[1]
    V[1]=0;V[2]=1;turn(U,0,W,o,V,0)
    let t=atan2(U[1],up);if(abs(t)>PI/2)t-=PI*Math.sign(t)
    this.wrist[n]+=(t*close-this.wrist[n])*this.supple
    axisTurn(H,1,0,0,this.wrist[n]);multiply(R,0,W,o,H,0);W.set(R,o)
    V[0]=1;V[2]=0;turn(U,0,W,o,V,0)
    const want=clamp((.012*s-over)/(.15*s),-.92,.8),d=hypot(U[0],U[2])
    if(d<.05)return
    let r=clamp(asin(want)-asin(clamp(U[1],-1,1)),-.95,1)
    if(r<0)r*=limp
    axisTurn(H,-U[2]/d,0,U[0]/d,r);multiply(R,0,H,0,W,o);W.set(R,o)
  }
  // Fingers let go of whatever they were doing.
  relax(pose,rate){for(const [i,q] of this.loose)mix(pose,4*i,pose,4*i,q,0,rate)}
}
const soft=[[NECK,HEAD],[SL,EL],[SR,ER],[EL,WL],[ER,WR],[HL,KL],[HR,KR],[KL,AL],[KR,AR],[AL,TL],[AR,TR],[NECK,HL],[NECK,HR]].map(([a,b])=>[a,b,ease[a/3]/(ease[a/3]+ease[b/3])])
const D=new Float64Array(3*N),X1=new Float64Array(9),X2=new Float64Array(9),hinge=new Float64Array(3)
const long=[[HL,KL],[HR,KR],[KL,AL],[KR,AR],[SL,EL],[SR,ER],[EL,WL],[ER,WR]]
// A joint at its limit stops the motion that goes on and gives way back.
function push(p,v,a,b,x,y,z,k,w){
  const go=(v[a]-v[b])*x+(v[a+1]-v[b+1])*y+(v[a+2]-v[b+2])*z,u=1-w
  if(go<0){
    v[a]-=x*go*w;v[a+1]-=y*go*w;v[a+2]-=z*go*w;v[b]+=x*go*u;v[b+1]+=y*go*u;v[b+2]+=z*go*u
  }
  k*=.3
  p[a]+=x*k*w;p[a+1]+=y*k*w;p[a+2]+=z*k*w;p[b]-=x*k*u;p[b+1]-=y*k*u;p[b+2]-=z*k*u
}
// Out of an ellipse across the trunk, measured from the waist.
function aside(p,v,i,F,from,to,a,b,middle){
  const x=p[i]-p[WAIST],y=p[i+1]-p[WAIST+1],z=p[i+2]-p[WAIST+2],rise=x*F[3]+y*F[4]+z*F[5]
  if(rise<from||rise>to)return
  const u=x*F[0]+y*F[1]+z*F[2],w=x*F[6]+y*F[7]+z*F[8]-middle,e=u*u/(a*a)+w*w/(b*b)
  if(e>=1||e<1e-4)return
  const k=1/sqrt(e)-1,s=u*k,t=w*k,d=hypot(s,t),nx=(F[0]*s+F[6]*t)/d,ny=(F[1]*s+F[7]*t)/d,nz=(F[2]*s+F[8]*t)/d
  push(p,v,i,WAIST,nx,ny,nz,d,.85)
}
// Two legs at least d apart where they come closest.
function apart(p,v,a,b,c,e,d){
  const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[e]-p[c],vy=p[e+1]-p[c+1],vz=p[e+2]-p[c+2],wx=p[a]-p[c],wy=p[a+1]-p[c+1],wz=p[a+2]-p[c+2]
  const A=ux*ux+uy*uy+uz*uz,B=ux*vx+uy*vy+uz*vz,E=vx*vx+vy*vy+vz*vz,F=ux*wx+uy*wy+uz*wz,G=vx*wx+vy*wy+vz*wz,n=A*E-B*B
  let s=n>1e-7?clamp((B*G-E*F)/n,0,1):.5,t=(B*s+G)/E
  if(t<0||t>1){t=clamp(t,0,1);s=clamp((B*t-F)/A,0,1)}
  let x=wx+ux*s-vx*t,y=wy+uy*s-vy*t,z=wz+uz*s-vz*t,l=x*x+y*y+z*z
  if(l>=d*d||l<1e-9)return
  l=sqrt(l);x/=l;y/=l;z/=l
  // Shared among the four ends by where along the bones they touch.
  const go=(v[a]*(1-s)+v[b]*s-v[c]*(1-t)-v[e]*t)*x+(v[a+1]*(1-s)+v[b+1]*s-v[c+1]*(1-t)-v[e+1]*t)*y+(v[a+2]*(1-s)+v[b+2]*s-v[c+2]*(1-t)-v[e+2]*t)*z
  const k=(d-l)*.15,m=go<0?-go*.5:0
  for(let i=0;i<4;i++){
    const j=i===0?a:i===1?b:i===2?c:e,w=(i===0?1-s:i===1?s:i===2?t-1:-t)
    p[j]+=x*k*w;p[j+1]+=y*k*w;p[j+2]+=z*k*w;v[j]+=x*m*w;v[j+1]+=y*m*w;v[j+2]+=z*m*w
  }
}
// Two bones of a limb: x along the bone, z the axis of the hinge, the same for
// both. The hint says where a straight limb would bend.
function limb(o,i,j,p,a,b,c,hx,hy,hz,much){
  let x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],d=1/(hypot(x,y,z)||1);x*=d;y*=d;z*=d
  let u=p[c]-p[b],v=p[c+1]-p[b+1],w=p[c+2]-p[b+2];d=1/(hypot(u,v,w)||1);u*=d;v*=d;w*=d
  let e=u*x+v*y+w*z,bx=u-e*x,by=v-e*y,bz=w-e*z
  const g=max(0,much-hypot(bx,by,bz))
  if(g){e=hx*x+hy*y+hz*z;hx-=e*x;hy-=e*y;hz-=e*z;d=g/(hypot(hx,hy,hz)||1);bx+=hx*d;by+=hy*d;bz+=hz*d}
  // z = bend × bone, y points away from the bend.
  let zx=by*z-bz*y,zy=bz*x-bx*z,zz=bx*y-by*x;d=1/(hypot(zx,zy,zz)||1);zx*=d;zy*=d;zz*=d
  toTurn(o,i,x,y,z,zy*z-zz*y,zz*x-zx*z,zx*y-zy*x,zx,zy,zz)
  e=zx*u+zy*v+zz*w;zx-=e*u;zy-=e*v;zz-=e*w;d=1/(hypot(zx,zy,zz)||1);zx*=d;zy*=d;zz*=d
  toTurn(o,j,u,v,w,zy*w-zz*v,zz*u-zx*w,zx*v-zy*u,zx,zy,zz)
  hinge[0]=zx;hinge[1]=zy;hinge[2]=zz
}

// A posture as nineteen points, built from a few numbers in metres of a grown
// man: hips and chest (place and lean), where hands and feet are and which way
// elbows and knees look. Angles: forward lean, lean to the left, turn left.
export function posture(model,{hips=[0,.895,0],pelvis=[0,0,0],chest=pelvis,head=chest,hands,elbows,feet,knees,toes},out=new Float64Array(3*N)){
  const {rest,s}=measure(model),q=[0,0,0].map(()=>new Float32Array(4))
  const rotation=(o,[x,z,y])=>{axisTurn(o,0,1,0,y);axisTurn(Q,1,0,0,x);multiply(R,0,o,0,Q,0);axisTurn(Q,0,0,1,-z);multiply(o,0,R,0,Q,0)}
  rotation(q[0],pelvis);rotation(q[1],chest);rotation(q[2],head)
  const mid=[0,rest[HL+1],rest[HL+2]]
  const hang=(i,o,turnBy,from,x=0,y=0,z=0)=>{
    for(let c=0;c<3;c++)V[c]=rest[i+c]-from[c]
    turn(U,0,turnBy,0,V,0);out[i]=o[0]+U[0];out[i+1]=o[1]+U[1];out[i+2]=o[2]+U[2]
  }
  const at=i=>[out[i],out[i+1],out[i+2]],first=i=>[rest[i],rest[i+1],rest[i+2]],base=hips.map(v=>v*s)
  for(const i of hipBody)hang(i,base,q[0],mid)
  const w=at(WAIST)
  for(const i of [NECK,CHEST,SL,SR])hang(i,w,q[1],first(WAIST))
  hang(HEAD,at(NECK),q[2],first(NECK))
  // Two bones reach a place. Out of reach means a straight limb towards it.
  const reach=(a,b,c,goal,pole)=>{
    const l=span(rest,a,b),m=span(rest,b,c);let g=goal.map((v,i)=>v*s-out[a+i]),d=hypot(...g)
    const e=clamp(d,abs(l-m)+.02,.998*(l+m));g=g.map(v=>v/(d||1));d=e
    const f=(l*l+d*d-m*m)/(2*d),h=sqrt(max(0,l*l-f*f)),o=pole[0]*g[0]+pole[1]*g[1]+pole[2]*g[2]
    let k=pole.map((v,i)=>v-o*g[i]);const n=hypot(...k)||1;k=k.map(v=>v/n)
    for(let i=0;i<3;i++){out[b+i]=out[a+i]+g[i]*f+k[i]*h;out[c+i]=out[a+i]+g[i]*d}
  }
  arms.forEach(([a,b,c],i)=>reach(a,b,c,hands[i],elbows?.[i]||[i?-.3:.3,-.2,-1]))
  legs.forEach(([a,b,c,d],i)=>{
    reach(a,b,c,feet[i],knees?.[i]||[0,0,1])
    const [down=.75,yaw=0]=toes?.[i]||[],l=span(rest,c,d)
    out[d]=out[c]+sin(yaw)*cos(down)*l;out[d+1]=out[c+1]-sin(down)*l;out[d+2]=out[c+2]+cos(yaw)*cos(down)*l
  })
  return out
}
