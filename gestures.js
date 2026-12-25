import * as T from './vendor/three.module.min.js'
import {axisTurn,multiply,turn,lean,roll,twist,dip,aside,ahead,nod,tip,shake} from './figures.js'
import {Sewing,cloth,phone,skull} from './wear.js'
import {Tumble} from './falls.js'
import {mobile} from './mobile.js'

const {PI,sin,cos,min,max,abs,hypot,atan2,acos,exp,floor,sqrt,random,sign}=Math
const clamp=(v,l,h)=>max(l,min(h,v)),mix=(a,b,t)=>a+(b-a)*t
const smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const angle=a=>atan2(sin(a),cos(a)),gap2=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const TAU=2*PI

// Bend of the thumb and the four fingers, and how far they spread.
const flat=[.12,.05,.05,.06,.10,.02],loose=[.2,.3,.35,.42,.5,.01],fist=[.75,1.35,1.42,1.42,1.38,0],open=[-.05,.02,.02,.02,.06,.09],cup=[.35,.38,.38,.40,.42,-.02]
const point=[.65,.02,1.35,1.42,1.4,0],holding=[.45,.46,.50,.54,.60,0],pinch=[.50,.70,.78,1.0,1.1,0],round=[.40,.62,.66,.70,.76,.03],tray=[.55,.30,.30,.32,.36,.02],behind=[.60,.10,.12,.14,.18,.01]

// Places on a body that hands reach for, taken from the real surface of every
// model. Each belongs to a bone and moves with it.
function places(model){
  if(model.places)return model.places
  const {at,bindP,offset,position:P,skin,weight,verts}=model,bone=(n,k)=>bindP[3*at[n]+k],head=skull(model),s=bone('L Thigh',1)/.895
  const trunk=new Set(['Root','Pelvis','Spine','Spine1','Spine2','L Clavicle','R Clavicle'].map(n=>at[n])),list=[]
  for(let i=0;i<verts;i++){
    let k=4*i
    for(let c=1;c<4;c++)if(weight[4*i+c]>weight[k])k=4*i+c
    if(trunk.has(skin[k]))list.push(3*i)
  }
  const out={},put=(name,b,p,n)=>out[name]={bone:at[b],p:Float32Array.from(p),n:Float32Array.from(n),head:b==='Head',low:/Thigh/.test(b),hat:false}
  const onHead=(name,e,a,more=.004)=>{
    const p=head.point(e,a,more)
    put(name,'Head',[p.x,p.y,p.z],[sin(a)*cos(e),sin(e),cos(a)*cos(e)])
  }
  // How far the clothes reach in one direction at one height.
  const onTrunk=(name,b,y,a,x=0)=>{
    let far=.05
    for(const i of list){
      const h=P[i+1]-y,u=P[i]-x,w=P[i+2]
      if(abs(h)>.03*s)continue
      const d=u*sin(a)+w*cos(a),off=abs(u*cos(a)-w*sin(a))
      if(off<.035)far=max(far,d)
    }
    put(name,b,[x+sin(a)*far,y,cos(a)*far],[sin(a),0,cos(a)])
  }
  onHead('brow',.40,0);onHead('chin',-.95,0,-.005);onHead('nose',-.12,0,-.022)
  for(const [n,k] of [['L',1],['R',-1]]){
    onHead('ear'+n,-.22,k*1.62);onHead('temple'+n,.22,k*.92);onHead('front'+n,.36,k*.52);onHead('cheek'+n,-.38,k*.80);onHead('back'+n,.52,k*2.15)
    const eye=n+'Eye';put('eye'+n,'Head',[bone(eye,0)*1.15,bone(eye,1),bone(eye,2)+.018],[k*.12,.05,.99])
    onTrunk('hip'+n,'Pelvis',bone('L Thigh',1)+.135*s,k*1.35);onTrunk('side'+n,'Spine2',bone('L UpperArm',1)-.21*s,k*1.2);onTrunk('breast'+n,'Spine2',bone('L UpperArm',1)-.13*s,0,k*.075*s)
    // Outside of the upper arm, a third of the way down.
    const a=at[n+' UpperArm'],b=at[n+' Forearm'],q=[0,1,2].map(c=>mix(bindP[3*a+c],bindP[3*b+c],.42)),d=[bindP[3*b]-bindP[3*a],bindP[3*b+1]-bindP[3*a+1]],l=hypot(...d)
    const nx=-d[1]/l*k,ny=d[0]/l*k
    put('arm'+n,n+' UpperArm',[q[0]+nx*.052*s,q[1]+ny*.052*s,q[2]+.012],[nx,ny,.25])
    put('sleeve'+n,n+' Forearm',[0,1,2].map(c=>mix(bindP[3*b+c],bindP[3*at[n+' Hand']+c],.5)+(c===1?.045*s:0)),[0,1,0])
    put('knee'+n,n+' Thigh',[bone(n+' Calf',0),bone(n+' Calf',1)+.09*s,bone(n+' Calf',2)+.075*s],[0,.25,.97])
  }
  for(const n of ['brow','templeL','templeR','frontL','frontR','backL','backR'])out[n].hat=true
  onTrunk('belly','Spine1',bone('L Thigh',1)+.20*s,0);onTrunk('chest','Spine2',bone('L UpperArm',1)-.14*s,0)
  const lip=['MUpperLip','MBottomLip'].map(n=>at[n]);put('mouth','Head',[0,(bindP[3*lip[0]+1]+bindP[3*lip[1]+1])/2,(bindP[3*lip[0]+2]+bindP[3*lip[1]+2])/2+.012],[0,0,1])
  // The parts of a hand that touch, in the axes of its own bone.
  const len=n=>hypot(offset[3*at[n]],offset[3*at[n]+1],offset[3*at[n]+2]),hands=['L','R'].map(n=>{
    const f=i=>offset[3*at[n+' Finger1']+i],m=i=>offset[3*at[n+' Finger2']+i],k=len(n+' Finger2')/.096
    const tipOf=j=>len(n+' Finger'+j+'1')+len(n+' Finger'+j+'2')+.022*k
    const thumb=n==='L'?-1:1
    return {thumb,k,wrist:[0,0,0],palm:[.082*k,.024*k,0],ball:[.096*k,.050*k,0],gadget:[.104*k,.044*k,.012*k*thumb],nib:[.153*k,.090*k,.012*k*thumb],tips:[m(0)+tipOf(2)*.96,m(1)+.012*k,m(2)],index:[f(0)+tipOf(1),f(1)+.004*k,f(2)],knuckles:[.112*k,.012*k,0],fingers:[m(0)+.045*k,.018*k,0]}
  })
  const reach=len('L Forearm')+len('L Hand')
  return model.places={list:out,hands,size:reach/.557,middle:[0,bone('L UpperArm',1),bone('L UpperArm',2)],s}
}

const Q=new Float32Array(4),R=new Float32Array(4),K=new Float32Array(4),B=new Float32Array(4),A=new Float32Array(3),U=new Float32Array(3)
// The rotation that points the fingers along f and lets the palm look along n.
function handTurn(o,fx,fy,fz,nx,ny,nz){
  let d=1/(hypot(fx,fy,fz)||1);fx*=d;fy*=d;fz*=d
  const k=fx*nx+fy*ny+fz*nz;nx-=k*fx;ny-=k*fy;nz-=k*fz;d=1/(hypot(nx,ny,nz)||1);nx*=d;ny*=d;nz*=d
  const zx=fy*nz-fz*ny,zy=fz*nx-fx*nz,zz=fx*ny-fy*nx,t=fx+ny+zz
  let x,y,z,w
  if(t>0){const s=.5/sqrt(t+1);w=.25/s;x=(nz-zy)*s;y=(zx-fz)*s;z=(fy-nx)*s}
  else if(fx>ny&&fx>zz){const s=2*sqrt(1+fx-ny-zz);w=(nz-zy)/s;x=.25*s;y=(nx+fy)/s;z=(zx+fz)/s}
  else if(ny>zz){const s=2*sqrt(1+ny-fx-zz);w=(zx-fz)/s;x=(nx+fy)/s;y=.25*s;z=(zy+nz)/s}
  else{const s=2*sqrt(1+zz-fx-ny);w=(fy-nx)/s;x=(zx+fz)/s;y=(zy+nz)/s;z=.25*s}
  d=1/hypot(x,y,z,w);o[0]=x*d;o[1]=y*d;o[2]=z*d;o[3]=w*d
}

// One gesture that is going on. Side 0 is the left hand, 1 the right one.
// Places and directions are "outwards from the middle, up, forward", so the
// same numbers serve either hand, in metres of a grown man.
const middle=[0,1.428,-.025]
const C=new Float32Array([0,0,0,1]),D=new Float32Array(4),F=new Float32Array(3),M=new Float32Array(3),E=new Float32Array(3)
class Gesture{
  constructor(actor,name,play,{at,then,onRelease,onContact,strength=1,seconds}={}){
    Object.assign(this,{actor,f:actor.figure,name,play,at,then,onRelease,onContact,k:clamp(strength,.2,1.6),t:0,over:false,key:0,done:0,nod:0,heed:1,solo:false,main:1})
    this.r=Float32Array.from({length:8},()=>2*random()-1)
    this.pace=play?.exact?1:.90+.20*random();this.quick=play?.quick||9
    this.pacing=(9/this.quick)**.8;this.last=seconds??(play?.last?play.last*(play.exact?1:.88+.24*random()):Infinity)
    this.way=new Float32Array([0,0,1]);this.grip=new Float32Array(6)
  }
  stop(){if(!this.over)this.actor.finish(this,true)}
  once(bit){if(this.done&bit)return false;return !!(this.done|=bit)}
  full(i){return this.actor.full(i)}
  // A basket is not lifted over the head.
  heavy(i){const h=this.actor.hanging;return !!h&&h.bone===this.f.arms[i].hand}
  standing(){const a=this.actor;return !a.seated&&a.v<.1&&!a.pose&&!a.pivot}
  moody(k,v){const m=this.f.moodGoal;if((m[k]||0)<v){m[k]=v;this.moods=true}}
  show(name){this.actor.kit[name].node.visible=true}
  // With another number the hands travel to their new places.
  phase(n){this.key=n}
  clip(name,{at=0,rate=1,fade=.3}={}){
    const a=this.actor;name=a.film(name);this.film=name
    this.f.play(name,{mask:true,once:true,fade,at,rate:rate*this.pace})
  }
  // From the metres of a grown man to this body, moved by the chest.
  body(x,y,z,still){
    const {f}=this,{middle:m,size}=this.actor.body,c=3*f.arms[0].chest,{bindP}=f.model,P=f.position
    A[0]=m[0]+(x-middle[0])*size-bindP[c];A[1]=m[1]+(y-middle[1])*size-bindP[c+1];A[2]=m[2]+(z-middle[2])*size-bindP[c+2]
    if(!still){turn(U,0,C,0,A,0);A.set(U)}
    A[0]+=P[c];A[1]+=P[c+1];A[2]+=P[c+2]
  }
  aim(q,i,fx,fy,fz,nx,ny,nz){
    const s=i?-1:1
    F[0]=s*fx;F[1]=fy;F[2]=fz;turn(F,0,q,0,F,0);M[0]=s*nx;M[1]=ny;M[2]=nz;turn(M,0,q,0,M,0)
    handTurn(B,F[0],F[1],F[2],M[0],M[1],M[2])
  }
  // Part of the hand goes to the point in A, the hand is turned as B says.
  put(i,part,ex,ey,ez,grip){
    const {f}=this,h=this.actor.hands[i],arm=f.arms[i],{goal,turn:shown,pole}=arm
    for(let c=0;c<3;c++)arm.part[c]+=(part[c]-arm.part[c])*(arm.weight<.06?1:.25)
    turn(U,0,B,0,part,0);for(let c=0;c<3;c++)A[c]-=U[c]
    E[0]=i?-ex:ex;E[1]=ey;E[2]=ez;turn(E,0,C,0,E,0)
    if(h.owner!==this||h.key!==this.key){
      if(h.u<=0)h.e=0
      else{
        h.from.set(goal);h.turn.set(shown);h.pole.set(pole);h.far=hypot(A[0]-goal[0],A[1]-goal[1],A[2]-goal[2])
        h.e=1;h.T=clamp(.20+.60*h.far,.22,.80)*this.pacing;h.drift.set(h.speed)
      }
      h.owner=this;h.key=this.key
    }
    h.used=true;h.pacing=this.pacing
    const k=h.e>0?smooth(h.e,0,1):0
    if(k){
      // Around the chest, not through it.
      const out=min(.15,.34*h.far)*4*k*(1-k);U[0]=0;U[1]=0;U[2]=out;turn(U,0,C,0,U,0)
      let dot=0;for(let c=0;c<4;c++)dot+=B[c]*h.turn[c]
      const s=dot<0?-k:k;let l=0
      for(let c=0;c<4;c++){B[c]=B[c]*(1-k)+h.turn[c]*s;l+=B[c]*B[c]}
      l=1/sqrt(l);for(let c=0;c<4;c++)B[c]*=l
      // It does not stop dead before it sets out for the new place.
      const run=.09*(1-exp(-(1-h.e)*h.T/.09))
      for(let c=0;c<3;c++){A[c]+=(h.from[c]+h.drift[c]*run-A[c])*k+U[c];E[c]+=(h.pole[c]-E[c])*k}
    }
    const {dt}=this.actor
    if(dt&&h.u>0)for(let c=0;c<3;c++)h.speed[c]+=(clamp((A[c]-goal[c])/dt,-3,3)-h.speed[c])*.5
    else h.speed.fill(0)
    goal.set(A);shown.set(B);pole.set(E)
    h.held=!grip
    if(grip)for(let c=0;c<6;c++)h.grip[c]=grip[c]
  }
  // The wrist at a place in front of the chest.
  hand(i,x,y,z,fx,fy,fz,nx,ny,nz,ex,ey,ez,grip){
    this.body(i?-x:x,y,z);this.aim(C,i,fx,fy,fz,nx,ny,nz);this.put(i,zero,ex,ey,ez,grip)
  }
  // Any part of it at a point there, x to the left for either hand.
  touch(i,part,x,y,z,fx,fy,fz,nx,ny,nz,ex,ey,ez,grip){
    this.body(x,y,z);this.aim(C,i,fx,fy,fz,nx,ny,nz);this.put(i,this.actor.body.hands[i][part],ex,ey,ez,grip)
  }
  // The same without the lean of the body: left, up and forward of the figure.
  spot(i,x,y,z,fx,fy,fz,nx,ny,nz,ex,ey,ez,grip,part=zero){
    this.body(x,y,z,true);handTurn(B,fx,fy,fz,nx,ny,nz);this.put(i,part,ex,ey,ez,grip)
  }
  // A phone or a pad: its middle, where its top points and where it looks.
  gadget(i,x,y,z,tx,ty,tz,nx,ny,nz,ex,ey,ez,grip,still){
    this.body(x,y,z,still)
    M[0]=tx;M[1]=ty;M[2]=tz;F[0]=nx;F[1]=ny;F[2]=nz
    if(!still){turn(M,0,C,0,M,0);turn(F,0,C,0,F,0)}
    this.lying(i);this.put(i,this.actor.body.hands[i].gadget,ex,ey,ez,grip)
  }
  // Top in M, front in F. Fingers run across the back of the thing.
  lying(i){
    let l=1/hypot(F[0],F[1],F[2]);for(let c=0;c<3;c++)F[c]*=l
    const k=M[0]*F[0]+M[1]*F[1]+M[2]*F[2];for(let c=0;c<3;c++)M[c]-=k*F[c]
    l=1/hypot(M[0],M[1],M[2]);for(let c=0;c<3;c++)M[c]*=l
    const s=i?across[1]:-across[1],c=across[0]
    handTurn(B,c*M[0]+s*(F[1]*M[2]-F[2]*M[1]),c*M[1]+s*(F[2]*M[0]-F[0]*M[2]),c*M[2]+s*(F[0]*M[1]-F[1]*M[0]),F[0],F[1],F[2])
  }
  // A place of the body: where it is now in A, its normal in M, its turn in D.
  place(name,i,dx=0,dy=0,dz=0){
    const {list}=this.actor.body,o=list[name]||list[name+'LR'[i]],b=o.bone,{bindP,bindQ}=this.f.model
    const limb=this.actor.limbs[b],P=limb?this.actor.limbP:this.f.position,W=limb?this.actor.limbQ:this.f.rotation
    Q[0]=-bindQ[4*b];Q[1]=-bindQ[4*b+1];Q[2]=-bindQ[4*b+2];Q[3]=bindQ[4*b+3];multiply(D,0,W,4*b,Q,0)
    A[0]=o.p[0]+dx-bindP[3*b];A[1]=o.p[1]+dy-bindP[3*b+1];A[2]=o.p[2]+dz-bindP[3*b+2]
    turn(A,0,D,0,A,0);turn(M,0,D,0,o.n,0)
    for(let c=0;c<3;c++)A[c]+=P[3*b+c]
    return o
  }
  // A part of the hand touches the body. Without a palm direction it lies on.
  on(i,name,part,gap,fx,fy,fz,ex,ey,ez,grip,nx=0,ny=0,nz=0,dx=0,dy=0,dz=0){
    const o=this.place(name,i,dx,dy,dz),hat=o.hat&&this.actor.props.hat?.visible?.011:0
    this.lay(i,o,part,gap+hat,fx,fy,fz,ex,ey,ez,grip,nx,ny,nz)
  }
  lay(i,o,part,gap,fx,fy,fz,ex,ey,ez,grip,nx,ny,nz){
    for(let c=0;c<3;c++)A[c]+=M[c]*gap
    const q=o.head?D:o.low?still:C
    if(nx||ny||nz)this.aim(q,i,fx,fy,fz,nx,ny,nz)
    else{F[0]=i?-fx:fx;F[1]=fy;F[2]=fz;turn(F,0,q,0,F,0);handTurn(B,F[0],F[1],F[2],-M[0],-M[1],-M[2])}
    this.put(i,this.actor.body.hands[i][part],ex,ey,ez,grip)
  }
  // The hand around a bottle that stands, tilted back towards him by `tilt`,
  // in the turn q. The place on its axis that counts ends up in `part`.
  upright(i,m,y,tilt,q){
    const v=m.vessel,s=i?1:-1,c=cos(tilt),n=sin(tilt)
    F[0]=s*.50;F[1]=.86*n;F[2]=.86*c;M[0]=0;M[1]=c;M[2]=-n
    if(q){turn(F,0,q,0,F,0);turn(M,0,q,0,M,0)}
    handTurn(B,F[1]*M[2]-F[2]*M[1],F[2]*M[0]-F[0]*M[2],F[0]*M[1]-F[1]*M[0],M[0],M[1],M[2])
    multiply(R,0,B,0,v.turn,0);B.set(R)
    for(let k=0;k<3;k++)part[k]=v.foot[k]+v.axis[k]*y
  }
  // Along an arm, or over the clothes.
  slide(i,name,along,part,gap,fx,fy,fz,ex,ey,ez,grip,more=0,nx=0,ny=0,nz=0,ahead=0){
    const {bindQ}=this.f.model,b=this.actor.body.list[name].bone
    U[0]=along*this.actor.body.s;U[1]=U[2]=0;turn(U,0,bindQ,4*b,U,0)
    const o=this.place(name,i,U[0],U[1],U[2]+ahead);this.lay(i,o,part,gap+more,fx,fy,fz,ex,ey,ez,grip,nx,ny,nz)
  }
  shift(i,name,dx,dy,dz,part,gap,fx,fy,fz,ex,ey,ez,grip){this.on(i,name,part,gap,fx,fy,fz,ex,ey,ez,grip,0,0,0,dx,dy,dz)}
  // Over the face, from one place across the second to the third.
  stroke(i,a,b,u,c,v,part,gap,fx,fy,fz,ex,ey,ez,grip){
    this.place(c,i);for(let k=0;k<3;k++){X[k]=A[k]*v;X[3+k]=M[k]*v}
    this.place(b,i);for(let k=0;k<3;k++){X[k]+=A[k]*(1-v)*u;X[3+k]+=M[k]*(1-v)*u}
    const o=this.place(a,i);for(let k=0;k<3;k++){A[k]=X[k]+A[k]*(1-v)*(1-u);M[k]=X[3+k]+M[k]*(1-v)*(1-u)}
    const l=1/hypot(M[0],M[1],M[2]);for(let k=0;k<3;k++)M[k]*=l
    this.lay(i,o,part,gap,fx,fy,fz,ex,ey,ez,grip,0,0,0)
  }
  // The direction from a place on the body to the world point in question.
  toward(x,y,z){
    const {f,at,way}=this
    if(!at){way[0]=0;way[1]=-.02;way[2]=1;return way}
    this.body(x,y,z,true)
    const dx=(at.x-f.x)/f.scale,dz=(at.z-f.z)/f.scale,c=cos(f.yaw),s=sin(f.yaw)
    let px=dx*c-dz*s-A[0],pz=dx*s+dz*c-A[2]
    const py=((at.y??f.y+1.4)-f.y)/f.scale-A[1],flat=hypot(px,pz)
    // Nobody can throw or point behind his own back.
    const a=clamp(atan2(px,pz),-1.35,1.35);px=sin(a)*flat;pz=cos(a)*flat
    const l=1/(hypot(px,py,pz)||1);way[0]=px*l;way[1]=clamp(py*l,-.85,.85);way[2]=pz*l
    return way
  }
  // Arm stretched out in a direction.
  along(i,reach,x,y,z,nx,ny,nz,ex,ey,ez,grip){
    const {f}=this,arm=f.arms[i],k=reach*(arm.upper+arm.fore),s=3*arm.shoulder
    A[0]=f.position[s]+x*k;A[1]=f.position[s+1]+y*k;A[2]=f.position[s+2]+z*k
    handTurn(B,x,y,z,nx,ny,nz);this.put(i,zero,ex,ey,ez,grip)
  }
  // A path through places of the wrist, u from 0 to 1.
  track(i,path,u,grip){
    const n=path.length-1,v=clamp(u,0,1)*n,k=min(n-1,floor(v)),t=v-k,a=path[max(0,k-1)],b=path[k],c=path[k+1],d=path[min(n,k+2)]
    for(let j=0;j<12;j++)X[j]=.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t)
    this.hand(i,X[0],X[1],X[2],X[3],X[4],X[5],X[6],X[7],X[8],X[9],X[10],X[11],grip)
  }
  // The flat hand slaps into the bend of the other elbow.
  crook(i,o){
    const {limbP:P}=this.actor,arm=this.f.arms[o],e=3*arm.elbow,s=3*arm.shoulder,h=3*arm.hand
    for(let c=0;c<3;c++)M[c]=(P[s+c]-P[e+c])/arm.upper+(P[h+c]-P[e+c])/arm.fore
    const l=1/(hypot(M[0],M[1],M[2])||1)
    for(let c=0;c<3;c++){M[c]*=l;A[c]=P[e+c]+M[c]*.055*this.actor.body.size}
    handTurn(B,o?-1:1,.12,-.15,-M[0],-M[1],-M[2]);this.put(i,this.actor.body.hands[i].fingers,.75,-.7,.1,flat)
  }
  // A step into the throw.
  lunge(t,foot){
    if(!this.standing())return
    this.actor.kick[3*foot+2]=.17*smooth(t,.14,.36)*(1-smooth(t,.74,1))
    this.actor.kick[3*foot+1]=.055*(sin(PI*clamp((t-.14)/.22,0,1))+.7*sin(PI*clamp((t-.74)/.26,0,1)))
  }
  // Something leaves the hand or the boot at the end of this frame.
  let(bone){this.from=bone}
  // Height of the snow in front of a hand, in the metres of body().
  snowAt(i,x,z){
    const {f}=this,c=cos(f.yaw),s=sin(f.yaw)
    this.body(i?-x:x,middle[1],z,true)
    const X=f.x+(A[0]*c+A[2]*s)*f.scale,Z=f.z+(A[2]*c-A[0]*s)*f.scale
    return this.level((this.actor.ground(X,Z)-f.y)/f.scale)
  }
  // A height above the ground in the metres of body().
  level(y){const {f}=this,{middle:m,size}=this.actor.body,c=3*f.arms[0].chest;return middle[1]+(y-m[1]-f.position[c+1]+f.model.bindP[c+1])/size}
  // One boot after the other.
  stamp(t,freq,high){
    if(!this.standing())return
    const u=t*freq,n=floor(u),v=u-n,foot=(n+(this.r[7]>0?1:0))%2,k=smooth(t,0,.25)*(1-smooth(t,this.last-.3,this.last))
    this.actor.kick[3*foot+1]=high*k*sin(min(1,v*1.25)*PI);this.f.want[aside]+=(foot?1:-1)*.028*k;this.f.want[dip]+=.012*k
  }
}
const part=new Float32Array(3),X=new Float32Array(12),zero=new Float32Array(3),still=new Float32Array([0,0,0,1]),across=[cos(1.12),sin(1.12)]

const table={
  phone:{hand:'phone',exact:true,start(g){g.actor.wearing('phone',g.main,false)},run(g,t){
    const i=g.main,o=1-i,k=i?-1:1
    if(t<.42){g.phase(1);g.on(i,'hip','palm',.015,-.1,-.75,.45,.6,.1,-1,loose);return}
    g.show('phone')
    if(t<1.45){
      // A look at the screen before it goes to the ear.
      g.phase(2);g.gadget(i,k*.05,1.34,.33,0,.50,.86,0,.86,-.50,.55,-1,-.1,holding);g.nod=.30;g.heed=.1;return
    }
    g.phase(3);g.place('ear',i,0,-.058,.044)
    for(let c=0;c<3;c++)A[c]+=M[c]*.013
    F[0]=-k*.95;F[1]=.14;F[2]=-.22;turn(F,0,D,0,F,0);M[0]=k*.12;M[1]=.62;M[2]=-.78;turn(M,0,D,0,M,0)
    g.lying(i);g.put(i,g.actor.body.hands[i].gadget,.90,-.50,-.10,holding)
    g.f.want[tip]=k*.10;g.nod=.03+.04*sin(t*.7+g.r[0]);g.f.want[aside]=.02*sin(t*.31+g.r[1]);g.f.want[twist]=.10*sin(t*.23+g.r[2])
    if(g.full(o)||g.solo)return
    // The free hand talks along and rests in between.
    const u=(t+3*g.r[3])%6.4
    if(u<2.7){g.phase(4);g.hand(o,.20+.04*sin(t*2.1),1.15+.05*sin(t*3.3+1),.30+.04*sin(t*2.7),-.25,.12+.2*sin(t*3.3),1,-.35,.9,.1,.7,-.8,-.4,loose)}
    else if(g.r[4]>0){g.phase(5);g.on(o,'hip','palm',.010,-.15,-.50,.75,1,.05,-.5,loose)}
    else{g.phase(6);g.on(o,'side','fingers',.030,-.95,.05,.25,.5,-1,0,loose)}
  }},
  text:{hand:'phone',exact:true,start(g){g.actor.wearing('phone',g.main,false)},run(g,t){
    const i=g.main,o=1-i,k=i?-1:1
    if(t<.4){g.phase(1);g.on(i,'hip','palm',.015,-.1,-.75,.45,.6,.1,-1,loose);return}
    g.phase(2);g.show('phone');g.heed=.08;g.nod=.36+.02*sin(t*.9)
    const y=1.265+.006*sin(t*1.3),x=k*.045
    g.gadget(i,x,y,.33,0,.50,.86,0,.86,-.50,.55,-1,-.05,holding)
    if(g.full(o)||g.solo)return
    // A finger pecks at the glass, with pauses for thought.
    const busy=smooth(sin(t*.8+g.r[0]*3),-.6,-.3),peck=busy*max(0,sin(t*(17+2*g.r[1]))),u=.017*sin(t*5.3+g.r[2]),v=.022*sin(t*3.1)-.02
    g.touch(o,'index',x+u,y+v*.5+.012+(1-peck)*.018+(1-busy)*.05,.33+v*.86-.006-(1-busy)*.03,-.55,.10,.72,-.50,-.80,-.10,.55,-1,-.05,point)
  }},
  film:{hand:'phone',exact:true,facing:true,start(g){g.actor.wearing('phone',g.main,false)},run(g,t){
    const i=g.main,o=1-i
    if(t<.35){g.phase(1);g.on(i,'hip','palm',.015,-.1,-.75,.45,.6,.1,-1,loose);return}
    g.phase(2);g.show('phone');g.heed=.85
    // Screen before the eyes, the lens towards what he films.
    const [x,y,z]=g.toward(0,1.66,.08),far=.40+.015*sin(t*.6),l=hypot(x,z)||1,wx=x*far+.008*sin(t*.8+g.r[0]),wy=1.66+y*far-.055+.006*sin(t*1.1),wz=.08+z*far
    const top=clamp(-y*1.2,-.5,.5)
    g.gadget(i,wx,wy,wz,x*top,1,z*top,-x,-y,-z,.55,-1,.05,behind,true)
    if(!g.full(o)&&!g.solo)g.on(o,'side','fingers',.030,-.95,.05,.25,.5,-1,0,loose)
    g.f.want[lean]=-.03;g.f.want[dip]=.015
  }},
  // The open box on his palm, the other hand on his knee, his eyes on her.
  propose:{exact:true,keeps:true,stands:true,run(g,t){
    const i=g.main,o=1-i,[x,y,z]=g.toward(i?-.12:.12,1.36,.05)
    g.phase(1);g.along(i,.80+.01*sin(t*1.7),x,clamp(y,-.25,.30),z,0,1,-.12,.40,-.95,-.05,tray)
    if(!g.full(o))g.on(o,'knee','palm',.012,-.12,-.75,.45,.9,.1,.2,loose)
    g.nod=-.34;g.f.want[lean]=-.16;g.moody('smile',.5);g.moody('sad',.35)
  }},
  take:{exact:true,last:2,run(g,t){
    const i=g.main
    if(t<1.05){const [x,y,z]=g.toward(i?-.15:.15,1.36,.05);g.phase(1);g.along(i,.90,x,y,z,0,-1,.1,.5,-.8,0,t<.85?loose:round);g.f.want[lean]=.10;g.nod=.15}
    else{g.phase(2);g.on(i,'breast','palm',.03,-.75,.55,.2,.6,-1,.1,round)}
    g.moody('smile',1)
  }},
  // An open palm with something on it, held out until it has been taken.
  give:{exact:true,keeps:true,last:2.2,run(g,t){
    const i=g.main,[x,y,z]=g.toward(i?-.14:.14,1.30,.05)
    g.phase(1)
    // A bottle is handed over standing up.
    if(g.actor.grips[i].some(m=>m.visible&&m.clasp))g.along(i,.52+.34*smooth(t,.1,.8),x,clamp(y,-.42,-.08),z,i?1:-1,0,0,.40,-.95,-.05)
    else g.along(i,.52+.34*smooth(t,.1,.8),x,clamp(y,-.42,-.08),z,0,1,-.12,.40,-.95,-.05,tray)
    g.f.want[lean]=.08;g.nod=.12;g.moody('smile',.7)
  }},
  // The neck to the lips, head back, a few gulps and down again.
  drink:{exact:true,keeps:true,last:3.9,start(g){const v=g.actor.vessel;if(v){g.main=v.i;g.m=v.m}else g.last=0},run(g,t){
    if(!g.m)return
    const i=g.main,L=g.last,W=g.f.want,off=smooth(t,L-1.60,L-1.15),burn=smooth(t,L-1.25,L-1)*(1-smooth(t,L-.35,L)),tip_=smooth(t,.60,1.25)*(1-off),gulp=tip_*sin(t*TAU*1.25)
    if(t<L-1.27){
      g.phase(1);g.place('mouth',i);for(let c=0;c<3;c++)A[c]+=M[c]*.002
      g.upright(i,g.m,g.m.vessel.mouth,.72+.72*tip_+.02*gulp,D);g.put(i,part,.80,-.62,.10)
    }else{
      g.phase(2);g.body(i?-.17:.17,1.16,.30);g.upright(i,g.m,.10,.05,C);g.put(i,part,.6,-1,-.2)
    }
    g.heed=1-.9*smooth(t,.15,.5)*(1-off);g.nod=-.30*tip_-.012*gulp+.10*burn;W[lean]=-.05*tip_
    // It burns all the way down.
    if(burn){W[shake]=.13*burn*sin(t*TAU*3.4);W[tip]=.05*burn;g.f.haste=20;g.moody('squint',1);g.moody('sneer',1)}
  }},
  // Both arms around the other one, the taller head to one side.
  hug:{exact:true,stands:true,run(g,t){
    const high=g.actor.female,y=high?1.42:1.22
    g.phase(1)
    for(let i=0;i<2;i++)g.hand(i,.13,y+(i?.05:-.04),.40,-.96,.18,-.10,-.10,.05,-1,1,-.35,.15,loose)
    const W=g.f.want;W[lean]=.05;W[tip]=(high?-1:1)*.16;W[aside]=.012*sin(t*1.1);g.nod=high?.02:.08;g.moody('smile',1);g.moody('squint',.9)
  }},
  point:{last:2.3,facing:true,run(g,t){
    const i=g.main
    const [x,y,z]=g.toward(0,1.43,-.02),jab=.035*max(0,sin(t*TAU*1.9))*smooth(t,.35,.5)*(1-smooth(t,.9,1.6))
    g.phase(1);g.along(i,.93-.02*g.r[0]-jab,x,y,z,(i?1:-1)*.45,-1,0,.45,-.9,-.1,point)
    g.f.want[twist]=clamp(atan2(x,z)*.38+(i?.10:-.10),-.6,.6);g.f.want[lean]=.05*g.k;g.f.want[ahead]=.03
  }},
  shield:{last:1.5,quick:19,run(g,t){
    const i=g.main,o=1-i,k=g.k
    const [x,y,z]=g.toward(0,1.62,.05),w=1+.02*sin(t*31)
    g.phase(1)
    g.spot(i,.27*x+(i?-1:1)*.035*z,1.665+.26*y+.02*g.r[0],.05+.27*z,(i?1:-1)*(.62+.2*g.r[1])*z,.78,-(i?1:-1)*.6*x,x,y*.4,z,.75,-.45,.35,open)
    if(k>.65&&!g.full(o)&&!g.solo)g.spot(o,.30*x+(o?-1:1)*.075*z,1.44+.2*y+.03*g.r[2],.05+.33*z,(o?1:-1)*.35*z,.95,.12,x,y*.3+.1,z,.7,-.7,.2,open)
    const W=g.f.want;W[lean]=-.13*k*w;W[nod]=.26*k;W[shake]=(i?1:-1)*.38*k;W[twist]=(i?1:-1)*.22*k;W[dip]=.05*k;W[ahead]=-.03*k
    g.heed=.45;g.moody('squint',1);g.moody('sneer',.5)
  }},
  surrender:{last:3.2,quick:13,run(g,t){
    g.phase(1)
    for(let i=0;i<2;i++){
      if(g.heavy(i))continue
      const a=t*(TAU*7.3)+i*2,j=.0045*g.k*(sin(a)+sin(a*1.37))
      g.hand(i,.265+.03*g.r[i]+j,1.60+.04*g.r[2+i]+j,.17+.02*g.r[4],.16,1,-.08+.1*sin(t*1.7+i),.05,.08,1,.55,-1,-.15,g.full(i)?null:open)
    }
    const W=g.f.want;W[lean]=-.06;W[nod]=-.03;W[dip]=.02+.004*sin(t*46);g.moody('wide',.8)
  }},
  wipe:{last:2.8,start(g){g.solo=1},run(g,t){
    // Down over the face twice, then the snow goes off the hand.
    const i=g.main,s=max(0,t-.42),u=s/.72,n=floor(u),v=u-n
    g.heed=.3;g.moody('squint',.9);g.moody('sneer',.4)
    if(n<2+(g.r[0]>.2?1:0)){
      const w=smooth(v,.12,.78),off=.055*(1-smooth(v,0,.16)+smooth(v,.80,1))
      g.phase(10+n);g.stroke(i,'brow','nose',min(1,w*2),'chin',max(0,w*2-1),'fingers',.010+off,-.80,.52,.10,.55,-1,.42,flat)
      g.nod=.12-.18*w;g.f.want[lean]=.05
    }else{
      const w=s-(2+(g.r[0]>.2?1:0))*.72
      g.phase(2);g.hand(i,.30+.05*sin(w*34)*(1-smooth(w,.25,.5)),1.02,.24,.1,-1,.35,-.6,0,-.5,.5,-.4,-1,w<.25?open:loose)
    }
  }},
  brush:{last:3,quick:11,run(g,t){
    // The far shoulder, the chest, then the other sleeve with the other hand.
    const i=g.main,o=1-i,part=t/g.last,first=part<.52||g.full(o)||g.solo,a=first?i:o,b=1-a
    const u=max(0,t-.3)*(1.9+.2*g.r[0]),v=u%1,down=smooth(v,.05,.6),off=.045*smooth(v,.62,.78)*(1-smooth(v,.92,1))
    g.heed=.12;g.nod=.32;g.f.want[lean]=.06;g.f.want[twist]=(a?1:-1)*.14;g.f.want[shake]=(a?1:-1)*.30
    const n=10*floor(u)
    if(first&&part<.30){g.phase(1+n);g.slide(a,b?'armR':'armL',down*.13-.05,'fingers',.010+off,-.75,-.15,-.55,.6,-1,.25,flat)}
    else if(first){g.phase(2+n);g.shift(a,a?'breastL':'breastR',0,.03-.13*down,0,'palm',.006+off,-.95,.05,.10,.65,-1,.1,flat);g.f.want[shake]*=.3}
    else{g.phase(3+n);g.slide(a,b?'armR':'armL',down*.16-.03,'fingers',.010+off,-.75,-.25,-.45,.6,-1,.25,flat)}
  }},
  shakeoff:{last:1.7,run(g,t){
    if(g.once(1))g.clip('shake',{at:.2,rate:1.2,fade:.2})
    const e=smooth(t,.1,.3)*(1-smooth(t,1,1.5))*g.k,W=g.f.want
    g.f.haste=30
    W[shake]=.42*e*sin(t*TAU*4.3);W[tip]=.12*e*sin(t*TAU*4.3+1);W[twist]=.16*e*sin(t*TAU*4.3-.9);W[nod]=.22*e;W[dip]=.05*e;W[lean]=.10*e
  }},
  hips:{last:3.2,stands:true,run(g,t){
    g.phase(1)
    for(let i=0;i<2;i++)if(!g.full(i)&&(i===g.main||!g.solo))g.on(i,'hip','palm',.008,-.22,-.38+.1*g.r[i],.80,1,.02,-.42,loose)
    const W=g.f.want;W[lean]=-.05;W[aside]=.025*(g.r[2]>0?1:-1);W[roll]=.03*(g.r[2]>0?-1:1);W[tip]=.05*g.r[3];g.nod=-.03
  }},
  cross:{last:3.8,stands:true,run(g,t){
    if(g.full(0)||g.full(1)||g.solo)return table.hips.run(g,t)
    g.moody('raise',.5)
    const i=g.main,o=1-i,b=.004*sin(t*1.9)
    g.phase(1)
    g.hand(o,-.085,1.165+b,.205,-1,.10,-.28,-.05,.1,-1,.75,-1,.35,loose)
    g.hand(i,-.115,1.262+b,.268,-1,-.12,-.55,-.1,-.3,-1,.80,-1,.55,loose)
    const W=g.f.want;W[lean]=-.055;W[aside]=.02*(g.r[2]>0?1:-1);W[tip]=.05*g.r[3]
  }},
  fist:{last:2.2,quick:14,facing:true,armed:true,run(g,t){
    const i=g.main,a=t*TAU*(3.1+.4*g.r[0]),j=sin(a)*g.k
    g.phase(1);g.hand(i,.20+.02*g.r[1],1.50+.035*j,.33+.035*j,-.05,1,.10+.22*j,-1,0,-.15,.55,-1,-.1,g.full(i)?null:fist)
    const W=g.f.want;W[lean]=.09+.02*j;W[twist]=(i?1:-1)*.12;W[nod]=.05+.03*j;g.moody('glare',1)
  }},
  finger:{last:2.4,facing:true,run(g,t){
    const i=g.main,a=t*TAU*(2.3+.3*g.r[0]),w=sin(a)*smooth(t,.2,.4)
    g.phase(1);g.hand(i,.15+.035*w,1.45,.33,.32*w,1,.12,.1,0,1,.6,-1,-.05,point)
    g.f.want[lean]=.05;g.f.want[tip]=.05*sin(a+.4);g.nod=.05;g.moody('glare',.6)
  }},
  tap:{last:2.5,start(g){g.beat=3+floor(random()*3)},run(g,t){
    // Knock, knock, is anybody home. Finger to the forehead.
    const i=g.main,u=(t-.62)*(3.0+.3*g.r[0]),on=u>0&&u<g.beat?max(0,cos(u*TAU)):0
    g.phase(1);g.on(i,'front','index',.004+.045*(u<0||u>g.beat?.25:on),-.80,.18,-.62,.95,-.70,.35,point,-.15,-.75,-.35)
    g.f.want[tip]=(i?-1:1)*.07;g.nod=.06-.03*(1-on);g.f.want[lean]=.06;g.moody('glare',.5);g.moody('raise',.8)
  }},
  facepalm:{last:2.6,start(g){g.solo=1},run(g,t){
    const i=g.main
    g.phase(1);g.on(i,'eye','palm',.012,-.42,.90,.06,.38,-1,.50,flat,0,0,0,(i?1:-1)*.028,.018)
    const W=g.f.want,e=smooth(t,.25,.7);W[nod]=.42*e;W[lean]=.10*e;W[dip]=.02*e;W[shake]=.09*sin(t*5.2)*smooth(t,.9,1.2)*(1-smooth(t,1.9,2.3));g.heed=.05;g.moody('squint',.8);g.moody('sad',.5)
  }},
  clap:{last:2.5,run(g,t){
    const a=t*TAU*(1.75+.25*g.r[0])*(1+.08*sin(t*1.3)),gap=abs(sin(a))**.8*.11*g.k
    g.phase(1)
    for(let i=0;i<2;i++)g.hand(i,.030+gap,1.235+(i?.018:-.010)+.02*sin(a*2),.285+(i?.012:0),-.06,.66,.72,-1,i?-.18:.18,.05,.7,-1,-.15,flat)
    g.nod=.03*sin(a);g.f.want[dip]=.008*abs(sin(a));g.moody('smile',1)
  }},
  cheer:{last:2.8,run(g,t){
    if(g.once(1)){g.way0=g.actor.hanging?2:floor(random()*3);if(g.way0<2)g.clip(g.way0?'cheer2':'cheer',{at:.2,rate:1.1,fade:.25})}
    const a=t*TAU*(1.7+.2*g.r[0]),W=g.f.want
    if(g.way0===2){
      g.phase(1)
      for(let i=0;i<2;i++)if(!g.heavy(i))g.hand(i,.27+.03*sin(a),1.90+.06*sin(a+i*.4),.10,.10,1,-.05,-.7,0,.7,.6,-.6,.35,g.full(i)?null:fist)
    }
    W[dip]=.045*(1-cos(a*1))*.5*g.k;W[lean]=-.07;W[nod]=-.12;g.moody('smile',1)
  }},
  shrug:{last:1.7,run(g,t){
    if(g.once(1))g.clip('shrug',{at:.25+.1*g.r[0],rate:1.05,fade:.22})
    g.f.want[tip]=.14*g.r[1]*smooth(t,.15,.4);g.moody('raise',.9);g.moody('sad',.3)
  }},
  scratch:{last:2.6,start(g){g.solo=1},run(g,t){
    const i=g.main,on=sin(t*2.1+g.r[0])>-.35,j=on?sin(t*TAU*4.6):0,claw=g.grip
    claw[0]=.25;claw[1]=.42+.12*j;claw[2]=.45+.12*j;claw[3]=.48+.1*j;claw[4]=.5;claw[5]=.03
    g.phase(1);g.shift(i,i?'backR':'backL',0,.013*j,0,'tips',.002,-.62,.42,-.55,.95,-.15,.42,claw)
    g.f.want[tip]=(i?1:-1)*.10;g.nod=.10;g.f.want[shake]=.12*g.r[2];g.moody('raise',.7)
  }},
  cough:{last:2.3,quick:15,start(g){g.solo=1;g.jerk=.38},run(g,t){
    const i=g.main,f=g.f
    g.phase(1);g.on(i,'mouth','wrist',.068,-.72,.66,-.12,.55,-1,.32,fist,-.35,-.45,-1,(i?-1:1)*.052,-.060)
    if(t>g.jerk&&t<1.75){g.jerk=t+.24+.22*random();f.shockV[lean]+=1.3*g.k;f.shockV[nod]+=2.2*g.k;f.shockV[dip]+=.4}
    f.want[lean]=.14;g.nod=.16;g.heed=.3;g.moody('squint',1);g.moody('sad',.4)
  }},
  shiver:{last:3,stands:true,run(g,t){
    const e=smooth(t,.1,.5),j=e*(sin(t*TAU*8.7)+sin(t*TAU*11.3+1)),rub=sin(t*TAU*(1.5+.2*g.r[0]))*(sin(t*1.1+g.r[1])>-.2?1:0),f=g.f,W=f.want
    g.phase(1)
    if(!g.full(0)&&!g.full(1)&&!g.solo){
      const i=g.main
      g.slide(1-i,i?'armR':'armL',.01+.045*rub,'palm',.006,-.88,.40,-.22,.8,-1,.75,flat,.0,.72,.1,-.68,.022)
      g.slide(i,i?'armL':'armR',.02-.045*rub,'palm',.006,-.88,.34,-.22,.8,-1,.85,flat,.035,.72,.1,-.68,.030)
    }else{
      // One hand only: it holds the coat together at the neck.
      const i=g.full(g.main)?1-g.main:g.main
      if(!g.full(i))g.shift(i,i?'breastL':'breastR',0,.05+.012*rub,0,'palm',.012,-.85,.50,.10,.6,-1,.35,round)
    }
    f.haste=30
    W[lean]=.10*e+.004*j;W[nod]=.14*e+.012*j;W[dip]=.035*e+.002*j;W[twist]=.006*j;W[shake]=.010*j
    g.moody('squint',.5);g.moody('sad',.5);g.stamp(t,2.1+.2*g.r[2],.065)
  }},
  cry:{last:3.8,run(g,t){
    const f=g.f,W=f.want,e=smooth(t,.15,.7),sob=e*(sin(t*1.7+g.r[0])>-.3?1:.2)*abs(sin(t*TAU*1.6))
    g.phase(1);f.haste=16
    for(let i=0;i<2;i++)if(!g.full(i)&&(i===g.main||!g.solo))g.on(i,'eye','palm',.010+(i?.006:0),-.30,.93,-.02,.40,-1,.42,flat,0,0,0,(i?-1:1)*.012,.004)
    W[lean]=.15*e+.028*sob;W[nod]=.40*e+.05*sob;W[dip]=.02*e-.014*sob;g.heed=.03;g.moody('sad',1);g.moody('squint',.7)
  }},
  laughpoint:{last:3.6,quick:12,facing:true,run(g,t){
    const i=g.main,o=1-i,f=g.f,W=f.want,ha=abs(sin(t*TAU*2.4)),bent=smooth(t,1.5,1.95)*(1-smooth(t,2.9,3.4))
    if(bent<.35){
      const [x,y,z]=g.toward(0,1.43,-.02)
      g.phase(t<2?1:3);g.along(i,.86-.05*ha,x,y+.03*ha,z,(i?1:-1)*.3,-1,.1,.5,-.9,0,point);W[twist]=clamp(atan2(x,z)*.35,-.5,.5)
    }else{g.phase(2);g.on(i,'knee','palm',.012,-.12,-.75,.45,.9,.1,.2,loose)}
    if(!g.full(o)&&!g.solo)g.on(o,'belly','palm',.012,-1,-.12,.05,.8,-.8,.1,loose,0,0,0,(o?-1:1)*.05,0)
    f.haste=20
    W[lean]=.10+.05*ha+.62*bent;W[nod]=-.10+.10*ha-.15*bent;W[dip]=.012*ha+.09*bent;g.moody('smile',1);g.moody('squint',.6)
  }},
  beckon:{last:2.4,facing:true,run(g,t){
    const i=g.main,a=t*TAU*(1.55+.2*g.r[0]),c=.5-.5*cos(a),e=smooth(t,.2,.4)
    g.grip[0]=.2;for(let n=1;n<5;n++)g.grip[n]=.12+(1.05-.05*n)*c*e
    g.grip[5]=0
    g.phase(1);g.hand(i,.20+.02*g.r[1],1.30+.03*c,.40-.05*c,-.15,.30+.75*c*e,.90-.45*c*e,-.1,.95,-.35,.6,-1,-.15,g.grip)
    g.nod=-.07*c*e;g.f.want[lean]=.03
  }},
  shoo:{last:2.4,quick:15,facing:true,run(g,t){
    const a=t*TAU*(2.1+.2*g.r[0]),W=g.f.want
    g.phase(1)
    for(let i=0;i<2;i++){
      if(i!==g.main&&g.solo)continue
      const c=sin(a+(i?0:.5)),d=.5+.5*c
      g.hand(i,.17+.02*c,1.17+.05*d,.29+.12*d,-.05,-.75+1.15*d,.75,0,-.55,-.65,.75,-1,-.15,g.full(i)?null:flat)
    }
    W[lean]=.10+.03*sin(a);W[ahead]=.03;g.nod=.05*sin(a);g.moody('glare',.5)
  }},
  ears:{last:2.6,quick:12,run(g,t){
    const W=g.f.want,j=sin(t*TAU*6)*.004
    g.phase(1)
    for(let i=0;i<2;i++)if(!g.full(i)&&(i===g.main||!g.solo))g.on(i,'ear','palm',.012,-.05,.82,-.42,.95,-.35,.35,flat)
    W[lean]=.14;W[nod]=.30;W[dip]=.06+j;W[tip]=j*4;g.heed=.35;g.moody('squint',1);g.moody('sneer',.6)
  }},
  warm:{last:5.5,facing:true,stands:true,run(g,t){
    // Palms to the fire, now and then they rub each other.
    const [x,y,z]=g.toward(0,1.15,.1),u=(t+2*g.r[0]+2)%6.5,rub=u>4.9
    g.phase(rub?2:1)
    for(let i=0;i<2;i++){
      if(g.full(i)||i!==g.main&&g.solo)continue
      if(rub&&!g.solo&&!g.full(1-i)){const j=.035*sin(t*TAU*2.4)*(i?1:-1);g.hand(i,.024,1.155+j*.4,.30+j,-.22,.42,.88,-1,0,0,.75,-1,-.1,flat)}
      else g.spot(i,(i?-1:1)*.145+.03*x,1.13+.02*sin(t*1.3+i),.37+.02*sin(t*.9+2*i),(i?-1:1)*.12+x*.45,.62-.2*y,.78*z,x*.55,min(y,-.05)-.55,z*.62,.60,-1,-.2,open)
    }
    g.f.want[lean]=.09;g.nod=.10;g.moody('squint',.4);g.moody('smile',.3)
  }},
  peek:{last:3,stands:true,run(g,t){
    const k=g.main?-1:1,W=g.f.want,e=.75+.25*sin(t*.9+g.r[0])
    g.phase(1);W[aside]=k*.20*e;W[roll]=k*.30*e;W[tip]=-k*.16*e;W[twist]=-k*.12;W[dip]=.05;W[shake]=-k*.06;g.f.haste=5
    // One hand on the trunk he hides behind.
    if(!g.full(g.main?0:1))g.hand(g.main?0:1,-.02,1.32,.30,-.2,.95,.15,0,.1,1,.7,-1,-.1,open)
  }},
  snowpick:{hand:'ball',last:2.7,quick:13,exact:true,stands:true,start(g){g.actor.wearing('ball',g.main,false)},run(g,t){
    const i=g.main,o=1-i,k=i?-1:1,f=g.f,W=f.want,down=smooth(t,0,.50)*(1-smooth(t,1.02,1.5)),low=g.actor.seated?0:1
    // Whoever crouches already has not far to go.
    const tall=g.tall??=low?smooth(f.root[1]/f.model.offset[1],.55,.95):0
    W[dip]=.50*down*tall;W[lean]=(low?mix(.34,1.28,tall):.30)*down;W[nod]=-.28*down*tall;W[ahead]=-.14*down*tall;W[roll]=low?0:k*.30*down;f.haste=16
    g.heed=1-.95*smooth(t,0,.3)*(1-smooth(t,1.9,2.2));if(t>1.2)g.nod=.30*(1-smooth(t,2,2.3))
    if(t<1.02){
      // Down into the snow, forward through it and up with a handful.
      const u=smooth(t,.62,.95),z=low?.24+.10*u:-.10+.12*u,x=low?.17:.36,h=low?g.snowAt(i,x,z+.1):g.level(f.position[3*f.model.at.Pelvis+1]-.09)
      g.phase(1);g.spot(i,k*x,h+.055-.03*sin(u*PI),z,0,-.55+.3*u,.8,0,.35+.6*u,.75-.5*u,.6,.2,-.8,round)
      if(!g.full(o)&&!g.solo)g.on(o,'knee','palm',.012,-.10,-.75,.45,.9,.1,.1,loose)
      if(t>.86)g.show('ball')
    }else{
      g.show('ball')
      const v=t-1.42,press=v>0&&v<.9?max(0,sin(v*TAU*1.7)):0,x=k*.01,y=1.17-.006*press,z=.31
      if(t<2.4){
        g.phase(2);g.touch(i,'ball',x,y,z,-.55,.12,.80,-.10,.98,-.05,.70,-1,-.15,round)
        if(!g.full(o)&&!g.solo)g.touch(o,'palm',x,y+.036+(1-press)*.035+.10*(1-smooth(t,1.3,1.5)),z,-.62,-.05,.75,-.10,-1,0,.75,-.9,0,round)
      }else{g.phase(3);g.hand(i,.27,1.06,.16,.02,-.35,.95,-.55,.8,.1,.55,-.6,-1,round)}
    }
    g.actor.armed=t>.9
  }},
  throw:{hand:'ball',last:1.05,exact:true,facing:true,quick:16,start(g){g.actor.wearing('ball',g.main,true);g.pace=.92+.16*random()},run(g,t){
    const i=g.main,o=1-i,W=g.f.want,f=g.f,k=i?1:-1,loft=g.k
    const [x,y,z]=g.toward(0,1.5,0),turnTo=atan2(x,z)
    f.haste=20
    // Weight back, hip, shoulder, arm. The other arm shows the way.
    const back=smooth(t,0,.26)*(1-smooth(t,.30,.44)),whip=smooth(t,.30,.50),rest=1-smooth(t,.68,.98)
    W[twist]=(-k*.62*back+k*.42*whip*rest)*loft+turnTo*.5*rest;W[lean]=(-.16*back+.34*whip*rest)*loft;W[roll]=(-k*.10*back+k*.12*whip*rest);W[ahead]=(-.07*back+.10*whip*rest);W[dip]=.05*back+.05*whip*rest;W[nod]=-.05*whip*rest
    g.phase(t<.26?1:2)
    if(t<.26)g.hand(i,.36+.03*g.r[0],1.60+.04*g.r[1],-.27,.10,.92,-.30,-.15,.55,-.9,.9,-.1,-.6,round)
    else g.track(i,arc,(t-.26)/.44,round)
    if(!g.full(o)&&!g.solo){if(t<.36){g.phase(1);g.spot(o,.42*x+(o?-1:1)*.10,1.42,.42*z,x,.25,z,0,-1,0,.5,-1,0,open)}else g.hand(o,.27,1.02,.02,.1,-1,.2,-1,0,-.1,.5,-.5,-1,loose)}
    g.lunge(t,o)
    if(t>=.47&&g.once(1))g.let(i?'R Hand':'L Hand')
  }},
  kicksnow:{last:1.15,exact:true,facing:true,run(g,t){
    const i=g.main,f=g.f,W=f.want,{kick}=g.actor,k=i?-1:1,back=smooth(t,0,.24)*(1-smooth(t,.26,.38)),out=smooth(t,.28,.44)*(1-smooth(t,.62,.95))
    f.haste=18
    if(g.standing()){
      kick[3*i+2]=-.26*back+.52*out*g.k;kick[3*i+1]=.12*back+(.06+.22*g.k)*out;kick[3*i]=-k*.03*out
      W[aside]=-k*.05*(back+out);W[lean]=.05*back-.17*out;W[dip]=.05*back+.02*out;W[twist]=k*.14*out;W[roll]=-k*.05*out
    }
    g.phase(1)
    if(!g.full(1-i)&&!g.solo)g.hand(1-i,.34,1.20,.22*(back+out),.5,-.45,.6,0,-1,0,.6,-.4,-.7,loose)
    if(!g.full(i))g.hand(i,.36,1.16,-.12*(back+out),.6,-.6,-.1,0,-.9,-.3,.6,-.3,-.7,loose)
    if(t>=.42&&g.once(1))g.let(i?'R Toe0':'L Toe0')
  }},
  listen:{last:3.2,stands:true,start(g){g.solo=1},run(g,t){
    const i=g.main,W=g.f.want,k=i?-1:1
    g.phase(1);g.on(i,'ear','palm',.021,-.10,.98,.05,.85,-.75,.20,cup,-.25,0,1,0,.018,-.070)
    W[shake]=-k*.42;W[lean]=.12;W[roll]=k*.10;W[tip]=k*.06;W[ahead]=.03;g.heed=.75;g.moody('raise',.9)
  }},
  note:{hand:'pad',exact:true,start(g){const a=g.actor;g.main=a.full(1)&&!a.full(0)?0:1;a.wearing('pad',1-g.main,true);a.wearing('pencil',g.main,true)},run(g,t){
    const i=g.main,o=1-i,k=i?-1:1
    // He writes a line, looks up, writes the next one.
    const u=(t+1.2*g.r[0]+1.5)%5.2,look=smooth(u,3.8,4)*(1-smooth(u,5,5.2)),line=(u/3.9)%1,w=1-look
    const x=-k*.03,y=1.235,z=.31
    g.phase(1);g.gadget(o,x,y,z,k*.10,.42,.90,0,.90,-.42,.62,-1,-.05,tray)
    // The point of the pencil runs over the paper.
    const p=x+mix(.024,-.026,line)+.004*sin(t*TAU*4.7)*w,q=.022-.012*(floor((t+9)/5.2)%4)+.003*sin(t*TAU*3.1)*w
    g.touch(i,'nib',p,y+q*.42+.010+.035*look,z+q*.90-.004-.02*look,-.62,-.30,.60,-.25,-.90,-.20,.80,-1,-.05,pinch)
    g.nod=mix(.36,.02,look);g.heed=mix(.06,1,look)
  }},
  salute:{last:2,quick:12,facing:true,start(g){g.solo=1},run(g,t){
    const i=g.main,W=g.f.want
    g.phase(1);g.on(i,'temple','tips',.004,-.80,.50,.05,1,-.38,.10,flat,-.18,-.80,.45);W[lean]=-.05;W[nod]=-.06;W[dip]=-.012
  }},
  bras:{last:2.1,quick:20,facing:true,run(g,t){
    // The forearm that says it all.
    const i=g.main,o=1-i,W=g.f.want,up=t>.42,k=i?1:-1
    g.phase(up?2:1)
    if(!up)g.hand(i,.16,1.02,.42,-.1,-.25,1,-1,0,0,.6,-.8,-.3,fist)
    else g.hand(i,.135,1.47+.02*sin(min(1,(t-.42)*4)*PI),.33,0,1,-.12,-1,0,-.2,.35,-1,.35,fist)
    if(!g.full(o)&&!g.solo){
      if(!up)g.hand(o,.13,1.30,.30,-.5,.1,.8,0,-1,0,.8,-.8,0,flat)
      else g.crook(o,i)
    }
    g.f.haste=16;W[lean]=up?-.07:.10;W[twist]=k*(up?.16:-.10);W[dip]=up?-.01:.03;W[nod]=up?-.07:.05;g.moody('glare',.7);g.moody('sneer',.8)
  }},
  shove:{exact:true,quick:17,facing:true,last:1.3,run(g,t){
    const a=g.actor,f=g.f,W=f.want,{at}=g,[x,y,z]=g.toward(0,1.25,.05),l=hypot(x,z)||1,sx=z/l,sz=-x/l
    f.haste=17
    if(at&&g.once(2)){
      // Close enough for the hands to reach.
      const dx=at.x-f.x,dz=at.z-f.z,d=hypot(dx,dz)||1,go=clamp(d-.62,0,.85);a.nudge(dx/d*go,dz/d*go,.36);g.gone=go
    }
    if(t<.30){
      g.phase(1);for(let i=0;i<2;i++)if(!g.full(i)||a.grips[i].length&&i===g.main)g.hand(i,.17,1.22,.17,0,.90,.42,-.1,-.35,1,.7,-.8,-.6,g.full(i)?null:open)
      W[lean]=-.06;W[dip]=.04
    }else{
      const out=smooth(t,.30,.43)*(1-smooth(t,.62,.86)),far=at?hypot(at.x-f.x,at.z-f.z)/f.scale-.17:.62
      g.phase(2)
      if(t<.80)for(let i=0;i<2;i++)if(!g.full(i)||i===g.main){
        // Both palms on the chest in front of him.
        const s=(i?-1:1)*.115,reach=min(far,.80),high=at?clamp(((at.y??f.y+1.65)-f.y)/f.scale-.38,.6,1.5):1.28
        A[0]=x/l*reach+sx*s;A[1]=high;A[2]=z/l*reach+sz*s
        handTurn(B,x*.25,.92,z*.25,x,-.12,z);g.put(i,a.body.hands[i].palm,.6,-.9,-.1,g.full(i)?null:open)
      }
      W[lean]=.30*out*g.k;W[ahead]=.05*out;W[dip]=.05*out;W[nod]=-.10*out
      if(t>=.43&&g.once(1)){g.landed=!at||gap2(at,f)<1.25;if(g.landed)g.onContact?.()}
      if(t>.66&&g.once(4)&&at){const dx=f.x-at.x,dz=f.z-at.z,d=hypot(dx,dz)||1,go=min(.42,.2+(g.gone||0)*.6);a.nudge(dx/d*go,dz/d*go,.42)}
    }
    g.moody('glare',.9)
  }},
  // Arms out until the balance is back.
  reel:{last:.85,quick:16,idle:true,run(g,t){
    g.phase(1)
    for(let i=0;i<2;i++)if(!g.full(i))g.hand(i,.47+.05*g.r[i],1.20+.10*g.r[2+i]+.05*sin(t*17+i*2),.10+.12*g.r[4+i],.85,-.15,.25,0,-1,.15,.2,-.6,-.9,open)
    g.moody('wide',1)
  }},
  blow:{last:2.8,run(g,t){
    // Breath into cold hands, then a rub.
    const f=g.f,W=f.want,warm=t<1.6
    g.phase(warm?1:2)
    for(let i=0;i<2;i++){
      if(g.full(i)||i!==g.main&&g.solo)continue
      if(warm)g.on(i,'mouth','fingers',.050,-.55,.80,-.18,.45,-1,.25,cup,-.15,-.1,-1,(i?-1:1)*(i?.030:.042),-.022)
      else{const j=.035*sin(t*TAU*2.8)*(i?1:-1);g.hand(i,.024,1.20+j*.4,.27+j,-.22,.45,.85,-1,0,0,.75,-1,-.1,flat)}
    }
    g.nod=warm?.20:.10;g.heed=.4;W[dip]=.01
  }},
  stamp:{last:2.4,run(g,t){g.stamp(t,2.2+.3*g.r[0],.085);g.f.want[lean]=.03;g.f.want[nod]=.05}},
  // Any recorded movement by its name, over whatever the legs do.
  clip:{exact:true,run(g,t){if(g.once(1))g.clip(g.name)}}
}
// The path of the wrist in a throw: from behind the ear over the shoulder and
// down across the body. Place, fingers, palm, elbow.
const arc=[
  [.36,1.60,-.27, .10,.92,-.30, -.15,.55,-.90, .90,-.10,-.60],
  [.30,1.76,-.06, .05,1,-.10, -.10,.20,.95, .95,.10,-.10],
  [.16,1.76,.36, -.08,.62,.78, 0,-.60,.80, .80,-.30,.10],
  [.02,1.38,.50, -.25,-.35,.90, 0,-.90,-.30, .70,-.60,0],
  [-.14,1.04,.36, -.55,-.70,.45, -.2,-.40,-.85, .60,-.90,.10]
]

// Rest places for a hand that carries something.
const busy=g=>g.f.layers.some(l=>l.mask&&l.goal)
const habitsOfHands={
  // The bottle stands on his knee.
  nurse(g){
    const i=g.main,{m,i:side}=g.actor.vessel||{}
    if(!m||side!==i||g.actor.hands[i].used||busy(g)||!g.actor.seated)return
    g.place('knee',i,0,.13*g.actor.body.s,0);for(let c=0;c<3;c++)A[c]+=M[c]*.012
    g.upright(i,m,0,.10,null);g.put(i,part,.75,-.55,-.35)
  },
  // Nobody waves a full basket about while he talks.
  haul(g){
    const i=g.main,{f}=g,{at,bindP}=f.model
    if(g.actor.hands[i].used||!busy(g)||f.position[3*at.Pelvis+1]<.8*bindP[3*at.Pelvis+1])return
    g.phase(1);g.hand(i,.30,.885,.03,.10,-1,.10,-1,-.08,.15,.35,-.5,-.9)
  }
}

// Small things that come out of a pocket, the same for everybody.
let shelf
function goods(){
  if(shelf)return shelf
  const lump=new Sewing(),pad=new Sewing(),pencil=new Sewing(),fine=mobile?.6:1
  lump.sheet(round_(8*fine),round_(10*fine),(s,t)=>{
    const a=s*PI,b=t*TAU,r=.042*(1+.05*sin(3*b+2*a)*sin(a)+.04*sin(5*a+b)*sin(a))
    return V(r*sin(a)*cos(b),-r*cos(a),-r*sin(a)*sin(b))
  },[.93,.95,.98],cloth.snow,{closed:true})
  const box=(x,y,z,w,h,d,c)=>{
    for(const [o,u,v] of [[V(0,0,d),V(w),V(0,h)],[V(0,0,-d),V(-w),V(0,h)],[V(w),V(0,0,-d),V(0,h)],[V(-w),V(0,0,d),V(0,h)],[V(0,h),V(w),V(0,0,-d)],[V(0,-h),V(w),V(0,0,d)]])
      pad.sheet(1,1,(i,j)=>V(x,y,z).add(o).addScaledVector(u,j*2-1).addScaledVector(v,i*2-1),c,cloth.felt)
  }
  box(0,0,-.004,.043,.064,.0015,[.10,.12,.20]);box(0,-.002,.001,.041,.060,.0035,[.90,.89,.83]);box(0,.061,.0015,.043,.006,.005,[.10,.12,.20])
  for(let i=0;i<6;i++)box(-.004*(i%3),.040-.016*i,.0047,.030-.004*(i%3),.0011,.0002,[.26,.32,.52])
  pencil.tube([V(0,0,0),V(0,.016,0)],s=>.0006+.0030*s,6,[.80,.62,.42],cloth.felt)
  pencil.tube([V(0,.016,0),V(0,.150,0)],.0038,6,[.82,.58,.10],cloth.felt);pencil.tube([V(0,.150,0),V(0,.160,0)],.0040,6,[.70,.30,.28],cloth.felt)
  return shelf={phone:phone(),ball:lump.geometry(),pad:pad.geometry(),pencil:pencil.geometry()}
}
const round_=Math.round

// What people do while they only stand there: how they stand, and what they
// do now and then. Numbers say how common it is.
const habits={
  men:{stand:{idle:3,stand:3,stand2:2,nervous:.8,wait:.9},now:{look:3,look2:3,leg:1,scratch:1,scratch2:1,stretch:.7,yawn:.8,roll:.7,'@blow':2.4,'@stamp':1.6,'@shiver':.8,'@cough':.5,'@hips':1,'@cross':1}},
  women:{stand:{idleF:3,standF:3,nervousF:.8,waitF:.9},now:{lookF:3,look2F:3,legF:.7,scratchF:.8,hairF:1.6,heelF:1,stand2F:1.5,stretchF:.6,yawnF:.7,rollF:.7,'@blow':2.4,'@stamp':1.4,'@shiver':1.2,'@cough':.4,'@cross':1.2,'@hips':.8}},
  child:{stand:{idle:3,stand:2,stand2:2,nervous:2},now:{look:3,look2:3,leg:1.5,scratch:1,'@blow':1.5,'@stamp':3}},
  hark:{men:{nod:2,nod2:2,'@hips':1,'@cross':1.2,'@blow':.8,'@stamp':.5},women:{nodF:3,'@cross':1.4,'@hips':.7,'@blow':.8,hairF:.6}},
  sit:{'@blow':2,'@scratch':1,'@cough':.8,'@shiver':1}
}
// Ways to walk when something is wrong, slowest first, with their speeds.
export const manners={
  men:{limp:[['limp',.713],['hurt',3.452]],flee:[['walk',1.012],['jog',2.411],['flee',3.504],['sprint',5.839]],drunk:[['stagger',.816],['stagger',1.1],['jog',2.411],['run',2.88]]},
  women:{limp:[['limpF',1.305],['hurtF',2.661]],flee:[['walkF',1.214],['fleeF',2.241],['runF',2.765]],drunk:[['walkF',1.214],['jogF',2.269],['runF',2.765]]}
}
// The fastest moment of a turn on the spot, as a share of the turn a second.
const peak=clip=>clip.peak??=(()=>{let m=0;const t=clip.turn,n=t.length-1;for(let i=1;i<=n;i++)m=max(m,abs(t[i]-t[i-1]));return m*clip.rate/abs(t[n])})()
const lumbering=new Set(['stretch','stretchF','yawn','yawnF','roll','rollF','hairF','heelF'])

// Everything a person does with the body besides walking and talking.
export const Lively=Base=>class extends Base{
  constructor(...all){
    super(...all)
    const f=this.figure,{model}=f,n=model.bones.length
    this.body=places(model)
    for(const a of this.figure.arms||[]){const l=this.body.list,z=max(l.breastL.p[2],l.breastR.p[2])-model.bindP[3*a.chest+2];a.front=clamp(z+.03,.13,.24)}
    this.hands=f.arms.map(a=>({bone:a.hand,u:0,e:0,T:.3,far:0,pacing:1,s:0,speed:new Float32Array(3),drift:new Float32Array(3),key:0,owner:null,used:false,held:false,from:new Float32Array(3),turn:new Float32Array([0,0,0,1]),pole:new Float32Array(3),grip:Float32Array.from(loose)}))
    // Things he carries for good, by hand, and those from the pocket.
    this.grips=[[],[]];this.kit={}
    this.doing=null;this.keep=null;this.dt=0;this.pivot=null;this.push=null;this.armed=false;this.handed=random()<.14?0:1
    // Arms as they really ended up a frame ago, for hands that lie on them.
    this.limbs=new Uint8Array(n);this.limbP=new Float32Array(3*n);this.limbQ=new Float32Array(4*n)
    this.limbList=f.arms.flatMap(a=>[a.shoulder,a.elbow,a.hand]);for(const i of this.limbList)this.limbs[i]=1
    this.kick=new Float32Array(6);this.kicked=new Float32Array(6);this.footing=0;this.treading=false
    this.soles=[0,1].map(()=>({x:0,z:0,fromX:0,fromZ:0,wx:0,wz:0,t:-1,T:.3,high:.05,on:false}))
    // Everybody has his own habits.
    this.habit=Object.create(null);this.loaf={mode:'',base:null,clip:null,until:0,change:0,next:4+14*random(),last:''}
    this.tumble=new Tumble(this);this.risen=null;this.wish=null;this.seat=null;this.homing=null
    f.reach=dt=>this.reaching(dt);f.feet=dt=>this.plant(dt);f.after=dt=>this.closing(dt)
  }
  // Things for gestures. Made while the game loads, hidden until used.
  equip(material){
    const f=this.figure,{model}=f
    for(const [name,geometry] of Object.entries(goods())){
      const node=new T.Mesh(geometry,material)
      node.raycast=()=>{};node.frustumCulled=false;node.matrixAutoUpdate=false;node.visible=false
      const rests=['L','R'].map((n,i)=>{
        const h=model.at[n+' Hand'],part=this.body.hands[i],m=new T.Matrix4(),k=part.k,[c,s]=across,t=part.thumb,x=V(),y=V(),z=V()
        if(name==='pencil'){y.set(-.82,-.55,.15*t).normalize();z.set(0,0,1).cross(y).normalize();x.crossVectors(y,z)}
        else if(name==='ball'){x.set(1,0,0);y.set(0,1,0);z.set(0,0,1)}
        else{y.set(c,0,s*t);z.set(0,1,0);x.crossVectors(y,z)}
        m.makeBasis(x,y,z).scale(V(k,k,k)).setPosition(...part[{pencil:'nib',ball:'ball'}[name]||'gadget'])
        return new T.Matrix4().compose(V().fromArray(model.bindP,3*h),new T.Quaternion().fromArray(model.bindQ,4*h),V(1,1,1)).multiply(m)
      })
      const p={i:this.hands[1].bone,node,rest:rests[1],rests,hand:1,left:0}
      f.object.add(node);f.props.push(p);this.kit[name]=p
    }
    return this
  }
  wearing(name,i,visible){
    const p=this.kit[name];p.hand=i;p.i=this.hands[i].bone;p.rest=p.rests[i];p.node.visible=visible;p.left=Infinity
  }
  // Is there something in this hand already?
  full(i){for(const m of this.grips[i])if(m.visible)return true;return false}
  // The recorded movement by this name for a man or a woman.
  film(name){const {clips}=this.figure;return this.female&&clips[name+'F']?name+'F':clips[name]?name:clips[name+'F']?name+'F':null}
  knows(name){return !!(table[name]||this.film(name))}

  // --- Gestures ---------------------------------------------------------------
  act(name,options={}){
    const film=table[name]?null:this.film(name),play=table[name]||(film?table.clip:null),g=new Gesture(this,name,play,options)
    g.idle=!!(options.idle||play?.idle)
    if(!play||this.down){g.over=true;return g}
    const old=this.doing;if(old)this.drop(old)
    let i=options.side==='L'?0:options.side==='R'?1:random()<.22?1-this.handed:this.handed
    // A shaken fist is better with a rolling pin in it.
    if(play.armed&&!options.side){const k=this.grips[1].some(m=>m.visible)?1:this.grips[0].some(m=>m.visible)&&!this.hanging?0:-1;if(k>=0)i=k}
    else if(!play.keeps&&this.full(i)&&!this.full(1-i))i=1-i
    g.main=i
    if(film)g.last=this.figure.clips[film].loop?options.seconds??4:min(options.seconds??Infinity,(this.figure.clips[film].seconds-.35)/g.pace)
    play.start?.(g);this.doing=g
    // Turn to whoever it is meant for before it starts.
    if(play.facing&&options.at&&!this.seated&&!this.fixed&&!this.path&&!this.pose)this.face(options.at)
    return g
  }
  get acting(){const g=this.doing;return g&&!g.over&&!g.idle?g.name:null}
  finish(g,cut){
    if(g.over)return
    g.over=true
    if(this.doing===g){
      // The phone goes back into the pocket first.
      if(g.play.hand==='phone'&&g.t>.6)g.tail=0;else this.drop(g)
    }
    if(!cut)g.then?.(g.landed)
  }
  drop(g){
    const f=this.figure
    g.over=true;this.doing=null;f.want.fill(0);f.haste=7;f.heed=1;this.kick.fill(0);this.armed=false
    for(const k in this.kit)if(this.kit[k].node.visible)this.kit[k].left=min(this.kit[k].left,.35)
    if(g.moods)this.temper()
    if(g.film&&f.playing(g.film)){f.rest(true,.35);if(this.voice&&!this.quietHands)this.mime()}
  }
  quit(){if(this.doing)this.drop(this.doing);this.pivot=null;this.push=null;this.loaf.clip=null}
  // Called by the figure when the torso is where it will be in this frame.
  reaching(dt){
    const f=this.figure,g=this.doing,{hands}=this,b=4*f.arms[0].chest,{bindQ}=f.model
    this.dt=dt;this.squeeze(dt)
    if(!g&&!this.keep&&hands[0].u<=0&&hands[1].u<=0){f.arms[0].weight=f.arms[1].weight=0;return}
    Q[0]=-bindQ[b];Q[1]=-bindQ[b+1];Q[2]=-bindQ[b+2];Q[3]=bindQ[b+3];multiply(C,0,f.rotation,b,Q,0)
    hands[0].used=hands[1].used=false
    if(g){
      // Whoever turns first saves the gesture for later.
      const waits=g.play.facing&&g.at&&this.pivot&&g.t<.05&&(g.held=(g.held||0)+dt)<1.6
      if(!waits)g.t+=dt*g.pace
      f.want.fill(0);f.haste=7;g.nod=0;g.heed=1;this.kick.fill(0)
      if(g.tail>=0){
        g.phase(99);g.on(g.main,'hip','palm',.015,-.1,-.75,.45,.6,.1,-1,holding);f.want[nod]=.12
        if((g.tail+=dt)>.62)this.drop(g)
      }else if(!waits){
        g.play.run(g,g.t);f.want[nod]+=g.nod;f.heed=g.heed
        if(this.doing===g&&g.t>g.last)this.finish(g,false)
      }
    }
    this.keep?.run(this.keep)
    for(let i=0;i<2;i++){
      const h=hands[i],arm=f.arms[i],m=min(1,dt*13),{goal}=arm,p=3*arm.hand,P=f.position
      // A hand that has far to go takes longer, there and back.
      const T_=clamp(.24+.62*hypot(goal[0]-P[p],goal[1]-P[p+1],goal[2]-P[p+2]),.28,.90)*(h.used?h.pacing:1)
      h.s+=((h.used?1:-1)/T_-h.s)*min(1,dt*15);h.u=clamp(h.u+h.s*dt,0,1)
      if(h.u===0&&h.s<0||h.u===1&&h.s>0)h.s=0
      arm.weight=h.u*h.u*(3-2*h.u)
      if(h.e>0)h.e=max(0,h.e-dt/h.T)
      if(h.u<=0)h.owner=null
      for(let c=0;c<6;c++)arm.grip[c]+=(h.grip[c]-arm.grip[c])*m
      arm.gripWeight+=((h.held?0:1)-arm.gripWeight)*m
    }
    for(const k in this.kit){const p=this.kit[k];if(p.left<9&&((p.left-=dt)<0||hands[p.hand].u<.25)){p.node.visible=false;p.left=Infinity}}
  }
  // Fingers close around whatever this hand carries.
  squeeze(dt){
    for(let i=0;i<2;i++){
      const arm=this.figure.arms[i],m=this.grips[i].find(m=>m.visible&&m.clasp),k=min(1,dt*11)
      if(m)arm.joints=m.joints
      if(m)for(let c=0;c<6;c++)arm.clasp[c]+=(m.clasp[c]-arm.clasp[c])*(arm.clasping<.01?1:k)
      arm.clasping+=((m?1:0)-arm.clasping)*k
    }
  }
  // The bottle in one of the hands, if there is any.
  get vessel(){for(let i=0;i<2;i++)for(const m of this.grips[i])if(m.vessel&&m.visible)return {i,m};return null}
  sip(options){return this.vessel&&!this.down?this.act('drink',options):null}
  // What a hand does with its thing as long as nothing else is asked of it.
  keeps(name,i){
    const g=this.keep=new Gesture(this,name,{exact:true});g.main=i;g.run=habitsOfHands[name]
  }
  // The end of a frame: everything is where it will be drawn.
  closing(dt){
    const f=this.figure,g=this.doing
    if(g){
      const {limbP:P,limbQ:W}=this
      for(const i of this.limbList){for(let c=0;c<3;c++)P[3*i+c]=f.position[3*i+c];for(let c=0;c<4;c++)W[4*i+c]=f.rotation[4*i+c]}
      if(g.from){
        const p=f.bone(g.from),out={x:p.x,y:p.y,z:p.z};g.from=null
        if(g.name==='throw'){this.kit.ball.node.visible=false;this.armed=false;out.y+=.05}
        g.onRelease?.(out)
      }
    }
    if(this.tumble.due)this.tumble.begin(dt)
  }

  // --- Feet -------------------------------------------------------------------
  // Boots stay where they stand. When the body gets too far from one of them,
  // that one makes a step.
  plant(dt){
    const f=this.figure,{steps,body,scale,position:P,sink}=f,{kick,kicked,soles,push}=this,near=min(1,dt*24)
    let any=0
    for(let i=0;i<6;i++){kicked[i]+=(kick[i]-kicked[i])*near;if(abs(kicked[i])<1e-4)kicked[i]=0;any+=abs(kicked[i]);steps[i]=kicked[i]}
    f.kicks=any>0;this.treading=false
    const free=this.v<.1&&!this.pivot&&!this.pose&&!this.seated
    this.footing=clamp(this.footing+(free?dt*7:-dt*8),0,1)
    if(!this.footing){soles[0].on=soles[1].on=false;return}
    const c=cos(f.yaw),s=sin(f.yaw),rx=push?push.x*(1-push.u):0,rz=push?push.z*(1-push.u):0,{bindP}=f.model
    let busy=false,worst=null,most=.072
    for(let i=0;i<2;i++){
      const q=soles[i],b=3*this.feet[i],x=(P[b]-body[aside])*scale,z=(P[b+2]-body[ahead])*scale
      q.wx=f.x+x*c+z*s+rx;q.wz=f.z-x*s+z*c+rz
      if(!q.on){q.x=q.wx-rx;q.z=q.wz-rz;q.on=true;q.t=-1}
      // A foot the recorded movement lifts goes where that wants it.
      const up=smooth(P[b+1]-sink+body[dip]-bindP[b+1],.018,.05)
      if(up&&q.t<0){const k=min(1,dt*15*up);q.x+=(q.wx-q.x)*k;q.z+=(q.wz-q.z)*k}
      if(q.t>=0){q.t+=dt/q.T;if(q.t>=1){q.t=-1;q.x=q.wx;q.z=q.wz}else if(q.t<.72)busy=true}
      else{const e=hypot(q.x-q.wx,q.z-q.wz);if(e>most){most=e;worst=q}}
    }
    if(worst&&!busy){worst.fromX=worst.x;worst.fromZ=worst.z;worst.t=0;worst.T=clamp(.40-.35*(push?1:0)*most,.24,.40);worst.high=min(.10,.030+.13*most)}
    for(let i=0;i<2;i++){
      const q=soles[i],k=q.t>=0?smooth(q.t,0,1):0,X=q.t>=0?mix(q.fromX,q.wx,k):q.x,Z=q.t>=0?mix(q.fromZ,q.wz,k):q.z
      const dx=X-q.wx+rx,dz=Z-q.wz+rz,w=this.footing/scale
      steps[3*i]+=(dx*c-dz*s)*w;steps[3*i+2]+=(dx*s+dz*c)*w
      if(q.t>=0){steps[3*i+1]+=q.high*sin(PI*q.t)*w;this.treading=true}
    }
  }
  // The body is moved by a push or a step, not further than the next trunk.
  nudge(x,z,T=.34){
    const f=this.figure,d=hypot(x,z)
    if(d<.02||this.seated||this.fixed||this.down)return
    let far=d
    for(const o of this.woods.near(f.x,f.z)){
      if(o.gone)continue
      const ox=o.x-f.x,oz=o.z-f.z,a=(ox*x+oz*z)/d,e=abs(ox*z-oz*x)/d,r=(o.r||.14)+.24
      if(a>0&&e<r)far=min(far,max(0,a-sqrt(r*r-e*e)))
    }
    this.push={x:x/d*far,z:z/d*far,t:0,u:0,T}
  }
  // What has been waiting until he stands.
  live(dt){
    const f=this.figure,b=this.homing
    if(b){
      b.t=min(1,b.t+dt/.95);const k=smooth(b.t,0,1),q=this.seat
      f.x=mix(b.x,q.x,k);f.y=mix(b.y,q.y,k)+.06*sin(PI*k);f.z=mix(b.z,q.z,k);f.yaw=b.yaw+angle(q.yaw-b.yaw)*k;this.barrier.x=f.x;this.barrier.z=f.z
      if(b.t>=1)this.homing=this.seat=null
    }
    if(this.down)return
    if(this.risen){const then=this.risen;this.risen=null;then()}
    if(this.wish){const wish=this.wish;this.wish=null;this.perform(...wish)}
  }
  move(dt,others){
    if(this.down)return
    super.move(dt,others)
    const f=this.figure,p=this.push
    if(p){
      const u=p.u;p.t=min(1,p.t+dt/p.T);p.u=1-(1-p.t)*(1-p.t)
      f.x+=p.x*(p.u-u);f.z+=p.z*(p.u-u);f.y+=(this.ground(f.x,f.z)-f.y)*min(1,dt*12);this.barrier.x=f.x;this.barrier.z=f.z
      if(p.t>=1)this.push=null
    }
    if(this.pivot)this.spin(dt)
    // Whoever walks away takes his hands with him.
    const g=this.doing;if(g?.play.stands&&g.t>.15&&this.v>.35)this.finish(g,true)
  }
  // Somebody who stands turns with steps, before he walks away as well.
  heading(dt,others){
    const go=super.heading(dt,others),f=this.figure,p=this.pivot
    if(p){
      if(go?.want){p.aim=go.yaw;p.walks=true}else if(this.target)p.aim=atan2(this.target.x-this.x,this.target.z-this.z)
      return null
    }
    if(!go||this.v>.15||this.seated||this.pose||this.push)return go
    const a=angle(go.yaw-f.yaw),A_=abs(a)
    if(A_<(go.want?1.25:.55))return go
    const name=(A_>2.2?'back':A_>1.25?'turn':'step')+(a>0?'L':'R')+(this.female?'F':''),clip=f.clips[name]
    if(!clip?.turn)return go
    const rate=min(go.want?1.45+.22*min(3,this.speed):1.3,(go.want?5:4)/(peak(clip)*A_))*(.94+.12*random())
    this.loaf.clip=null
    this.pivot={clip,layer:f.play(name,{fade:.24,rate,at:.05}),total:clip.turn[clip.turn.length-1],from:f.yaw,by:a,aim:go.yaw,walks:!!go.want}
    return null
  }
  spin(dt){
    const f=this.figure,p=this.pivot,{clip,layer}=p,t=min(clip.seconds,layer.time+dt*layer.rate),k=min(floor(t*clip.rate),clip.frames-2),e=min(1,t*clip.rate-k)
    const u=(clip.turn[k]+(clip.turn[k+1]-clip.turn[k])*e)/p.total
    // He whom one turns to may move meanwhile.
    let a=angle(p.aim-p.from);if(a*p.by<0&&abs(a)>1.8)a+=sign(p.by)*TAU
    if(a*p.by>0)p.by+=(clamp(a,-3.7,3.7)-p.by)*min(1,dt*5)
    f.yaw=angle(p.from+u*p.by)
    if(!layer.goal||t>clip.seconds-(p.walks?.45:.22)||p.walks&&u>.93)this.pivot=null
  }
  stride(way){
    if(this.pose||this.down||this.pivot)return
    if(this.v>.1||this.turning&&abs(way)>.3){this.loaf.clip=null;this.loaf.mode='';return super.stride(way)}
    this.loiter()
  }
  // Nobody stands there like a post.
  loiter(){
    const f=this.figure,{loaf:l,stance}=this,now=f.time,mode=stance==='idle'||stance==='idleF'?'own':stance==='listen'||stance==='listenF'?'hark':stance==='sit'?'sit':'fixed'
    const kind=this.child?'child':this.female?'women':'men'
    if(l.mode!==mode||l.stance!==stance){l.mode=mode;l.stance=stance;l.base=stance;l.clip=null;l.change=now+5+9*random();l.next=max(l.next,now+1.5+3*random())}
    if(l.clip){
      if(now<l.until&&!(this.voice&&now<l.until-1)){f.play(l.clip,{fade:.45});return}
      l.clip=null;l.change=min(l.change,now)
    }
    if(mode==='own'&&now>l.change){l.base=this.fancy(habits[kind].stand,l.base);l.change=now+9+15*random()}
    if(now>l.next){
      l.next=now+(mode==='sit'?14:mode==='hark'?6:8)+13*random()
      if(mode!=='fixed'&&!this.voice&&!this.doing&&!this.push&&!this.quietHands){
        const name=this.fancy(mode==='own'?habits[kind].now:mode==='hark'?habits.hark[this.female?'women':'men']:habits.sit,l.last);l.last=name
        if(name[0]==='@')this.act(name.slice(1),{idle:true,strength:.8})
        else if(f.clips[name]&&!(this.grips[0].length+this.grips[1].length&&lumbering.has(name))){
          const rate=.92+.16*random()
          if(mode==='hark')this.act(name,{idle:true})
          else{l.clip=name;l.until=now+(f.clips[name].seconds-.5)/rate;f.play(name,{fade:.45,rate,at:0});return}
        }
      }
    }
    f.play(l.base,{fade:.7})
  }
  // One of the list but not the last one, by common use and own taste.
  fancy(list,last){
    let sum=0
    for(const k in list)if(k!==last)sum+=list[k]*(this.habit[k]??=.25+2.2*random()**2)
    let x=random()*sum
    for(const k in list)if(k!==last&&(x-=list[k]*this.habit[k])<=0)return k
    return last
  }

  // --- Blows ------------------------------------------------------------------
  // What is hit gives way and swings back. p is the place, v the way it flew,
  // strength .3 for a snowball, .6 for an elbow, 1 for a falling branch.
  hit(p,v,strength=.3){
    const f=this.figure,{position:P,shockV:w}=f,at=f.model.at,c=cos(f.yaw),s=sin(f.yaw),dx=(p.x-f.x)/f.scale,dz=(p.z-f.z)/f.scale
    const side=dx*c-dz*s-P[3*at.Spine2],front=dx*s+dz*c-P[3*at.Spine2+2],high=((p.y??f.y+1.2)-f.y)/f.scale,l=hypot(v.x,v.z)||1,ax=(v.x*c-v.z*s)/l,az=(v.x*s+v.z*c)/l
    const neck=P[3*at.Neck+1],hip=P[3*at['L Thigh']+1],part=high>neck+.03?'head':high<hip-.02?'leg':abs(side)>.19*this.body.size?'arm':az>.2?'back':high<mix(hip,neck,.42)?'belly':'chest'
    const out={part,front:az<0,side:side>0?'L':'R'}
    if(this.down){this.tumble.knock(p,v.x/l,v.z/l,strength);return out}
    const k=strength/.3*(.82+.36*random()),add=(i,x,most)=>{w[i]=clamp(w[i]+x*k,-most,most)}
    if(part==='head'){
      add(nod,az*11,19);add(tip,ax*9.5,17);add(shake,clamp((front*ax-side*az)/.10,-1.2,1.2)*4.6,14);add(lean,az*2,6);add(roll,ax*1.8,6)
    }else if(part==='leg'){
      add(dip,1.5,5);add(lean,-az*1.3,5);add(roll,-ax*1.2,5)
    }else{
      const arm=clamp((high-hip)/(neck-hip),.15,1)
      add(lean,part==='belly'&&az<0?3.6:az*5.4*arm,8.5);add(roll,ax*4.6*arm,7.5);add(twist,clamp((front*ax-side*az)/.16,-1.3,1.3)*3.2,9)
      add(nod,-az*2.1,8);add(tip,-ax*1.6,6);add(dip,part==='belly'?.7:.25,3)
    }
    f.blinkAt=min(f.blinkAt,.13)
    if(strength>=.5){
      if(this.v>.15)this.v*=max(.25,1-.8*strength)
      else{
        const d=(.02+.34*strength)*(.85+.3*random())*f.scale;this.nudge(v.x/l*d,v.z/l*d,.36+.10*random());w[dip]=min(4,w[dip]+5*d)
        if(!this.doing||this.doing.idle)this.act('reel')
      }
    }else if(this.v>.6)this.v*=.86
    return out
  }
  // Up to somebody, both hands on his chest and back again.
  shove(target,{onContact,then,strength}={}){return this.act('shove',{at:target,onContact,then,strength})}

  // --- Down and up ------------------------------------------------------------
  get down(){return !!(this.tumble.state||this.pose?.rising||this.homing)}
  fall(dir,strength=.7,{stay=1.6,then}={}){
    if(this.tumble.state==='laid')return this
    this.quit();this.sat();this.risen=then||this.risen
    if(this.pose)this.pose=null
    this.tumble.fall(dir,strength,stay);this.v=0
    return this
  }
  getUp(){this.tumble.hurry();return this}
  lay(options={}){
    this.quit();this.sat();this.pose=null;this.halt();this.v=0;this.risen=null
    this.figure.want.fill(0);this.hands[0].u=this.hands[1].u=0
    this.tumble.lay(options)
    return this
  }
  // From lying straight to standing, for the dark between two scenes.
  wake(){
    const f=this.figure
    if(this.tumble.state)this.tumble.leave()
    this.quit();this.pose=null;this.risen=this.wish=null;this.v=0
    f.layers=[];f.easing=0;f.shock.fill(0);f.shockV.fill(0);f.muscle.fill(0);f.muscleV.fill(0);f.steps.fill(0);this.kicked.fill(0);this.footing=0;for(const q of this.soles)q.on=false
    if(this.seat){Object.assign(f,this.seat);this.seat=this.homing=null}else f.y=this.ground(f.x,f.z)
    this.barrier.x=f.x;this.barrier.z=f.z;f.lift.fill(0);f.sink=0
    f.play(this.stance,{fade:0});this.loaf.mode='';this.temper()
    return this
  }
  // Where somebody who sits will sit again.
  sat(){if(this.seated&&!this.seat){const {x,y,z,yaw}=this.figure;this.seat={x,y,z,yaw}}}
  // Out of the crouch. Called by the fall when the body is his own again.
  recover(at){
    const f=this.figure
    this.loaf.mode='';this.footing=0
    if(this.seat){
      // Back onto the log.
      const {x,y,z,yaw}=f;this.homing={x,y,z,yaw,t:0};f.play(this.stance,{fade:0});return
    }
    const rate=1.1+.12*random()
    f.play('rise',{fade:0,at,rate});this.pose={clip:'rise',rising:true,left:(f.clips.rise.seconds-at-.85)/rate}
  }
  // The body or a part of it has hit the snow.
  landed(p,strength){
    this.tracks?.stamp(p.x,p.z,this.figure.yaw,strength>.7?'roll':'sit')
    this.thud?.(p,strength)
  }
  put(...all){if(this.down)this.wake();this.pivot=this.push=null;this.footing=0;for(const q of this.soles)q.on=false;return super.put(...all)}
}
export const gestureNames=Object.keys(table).filter(n=>n!=='clip'&&n!=='reel')
