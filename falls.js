import {Ragdoll,posture,points} from './ragdoll.js'

const {PI,sin,cos,min,max,abs,hypot,atan2,floor,random}=Math
const clamp=(v,l,h)=>max(l,min(h,v))
const smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const N=19,P=Object.fromEntries(Object.entries(points).map(([k,i])=>[k,3*i]))
export const seeded=s=>()=>(s=Math.imul(s^s>>>15,2246822519)+0x6d2b79f5|0,((s^s>>>13)>>>0)/4294967296)

// Losing one's balance: what the muscles try while the body goes down. In
// metres of a grown man standing upright, the hips carry the whole shape along.
const tries={
  front:{head:[-.35,0,0],hands:[[.24,1.12,.52],[-.24,1.10,.52]],elbows:[[.7,-.5,-.6],[-.7,-.5,-.6]],feet:[[.11,.20,-.22],[-.11,.16,-.12]],toes:[[1.1,.1],[1.1,-.1]]},
  back:{head:[.55,0,0],chest:[.30,0,0],hands:[[.44,.86,-.22],[-.44,.84,-.24]],elbows:[[.5,-.2,-1],[-.5,-.2,-1]],feet:[[.13,.30,.46],[-.13,.24,.42]],toes:[[.4,.1],[.4,-.1]]},
  left:{head:[.1,-.3,0],chest:[.12,-.1,0],hands:[[.58,.98,.14],[-.18,1.12,.36]],elbows:[[.3,-.6,-1],[-.8,-.5,-.4]],feet:[[.06,.24,.10],[-.16,.20,.14]]},
  right:{head:[.1,.3,0],chest:[.12,.1,0],hands:[[.18,1.12,.36],[-.58,.98,.14]],elbows:[[.8,-.5,-.4],[-.3,-.6,-1]],feet:[[.16,.20,.14],[-.06,.24,.10]]}
}
// The way up. Zero is the place where he will stand and z the way he will
// look. The last posture is the one the recorded "rise" begins with.
const lift=1.05
const up={
  sit:[
    [.55,{hips:[0,.10,-.36],pelvis:[-1.10,.10,0],chest:[-.72,.34,-.22],head:[-.12,.1,-.1],hands:[[.24,.40,-.12],[-.48,.05,-.70]],elbows:[[.6,-.3,-.5],[-.7,-.5,-.5]],feet:[[.13,.10,.14],[-.15,.10,.26]],knees:[[.12,1,.3],[-.25,1,.3]]}],
    [.55,{hips:[0,.11,-.36],pelvis:[-.32,.12,-.05],chest:[.08,.24,-.15],head:[.20,.05,0],hands:[[.17,.42,-.02],[-.40,.05,-.44]],elbows:[[.6,-.3,-.6],[-.5,-.1,-1]],feet:[[.13,.10,.16],[-.21,.10,.10]],knees:[[.12,1,.3],[-.6,.8,.3]]}],
    [.55,{hips:[-.08,.29,-.25],pelvis:[.60,.30,-.30],chest:[.90,.45,-.35],head:[.40,.2,-.1],hands:[[.16,.50,.22],[-.46,.05,.03]],elbows:[[.7,-.2,-.6],[-.6,.1,-1]],feet:[[.12,.095,.17],[-.18,.10,-.34]],knees:[[.15,1,.4],[-.5,-.4,1]],toes:[[.75,.05],[1.2,-.1]]}],
    [.45,{hips:[-.01,.415,-.11],pelvis:[.22,.05,-.20],chest:[.58,.05,-.20],head:[.35,0,0],hands:[[.10,.53,.33],[-.24,.42,.16]],elbows:[[.8,-.3,-.4],[-.8,-.2,-.5]],feet:[[.115,.092,.18],[-.16,.13,-.30]],knees:[[.12,1,.5],[-.35,-.3,1]],toes:[[.75,.05],[1.25,-.1]]}]
  ],
  front:[
    [.50,{hips:[0,.12,.08],pelvis:[1.50,0,0],chest:[1.28,0,0],head:[.75,0,0],hands:[[.31,.05,.50],[-.31,.05,.50]],elbows:[[.6,.6,-.8],[-.6,.6,-.8]],feet:[[.12,.10,-.70],[-.12,.10,-.70]],knees:[[.1,-1,.2],[-.1,-1,.2]],toes:[[1.35,.1],[1.35,-.1]]}],
    [.60,{hips:[0,.44,-.24],pelvis:[1.20,0,0],chest:[1.28,0,0],head:[.80,0,0],hands:[[.21,.05,.33],[-.21,.05,.31]],elbows:[[.4,-.1,-1],[-.4,-.1,-1]],feet:[[.13,.10,-.62],[-.13,.10,-.60]],knees:[[.05,-1,.7],[-.05,-1,.7]],toes:[[1.3,.05],[1.3,-.05]]}],
    [.55,{hips:[-.03,.47,-.15],pelvis:[.85,.05,-.10],chest:[.98,.12,-.15],head:[.50,0,0],hands:[[.17,.50,.28],[-.24,.05,.36]],elbows:[[.8,-.2,-.5],[-.4,-.1,-1]],feet:[[.12,.095,.17],[-.15,.12,-.48]],knees:[[.12,1,.5],[-.12,-1,.6]],toes:[[.75,.05],[1.3,-.05]]}],
    [.40,{hips:[-.01,.415,-.11],pelvis:[.22,.05,-.20],chest:[.58,.05,-.20],head:[.35,0,0],hands:[[.10,.53,.33],[-.24,.42,.16]],elbows:[[.8,-.3,-.4],[-.8,-.2,-.5]],feet:[[.115,.092,.18],[-.16,.13,-.30]],knees:[[.12,1,.5],[-.35,-.3,1]],toes:[[.75,.05],[1.25,-.1]]}]
  ]
}
// Down on the bottom and nothing worse. A child, or somebody who only slipped.
const plump=[
  [.36,{hips:[0,.10,-.42],pelvis:[-.35,0,0],chest:[.05,0,0],head:[.30,0,0],hands:[[.36,.06,-.60],[-.36,.06,-.58]],elbows:[[.3,.2,-1],[-.3,.2,-1]],feet:[[.17,.24,.30],[-.16,.20,.32]],knees:[[.2,1,.2],[-.2,1,.2]],toes:[[-.5,.2],[-.5,-.2]]}],
  [.16,{hips:[0,.145,-.43],pelvis:[-.42,0,0],chest:[-.02,0,0],head:[.05,0,0],hands:[[.37,.06,-.62],[-.37,.06,-.60]],elbows:[[.3,.2,-1],[-.3,.2,-1]],feet:[[.18,.17,.34],[-.17,.15,.36]],knees:[[.2,1,.2],[-.2,1,.2]],toes:[[-.4,.3],[-.4,-.3]]}],
  [.24,{hips:[0,.10,-.43],pelvis:[-.30,0,0],chest:[.12,0,0],head:[.18,0,0],hands:[[.35,.06,-.58],[-.35,.06,-.56]],elbows:[[.3,.2,-1],[-.3,.2,-1]],feet:[[.18,.10,.33],[-.17,.10,.36]],knees:[[.2,1,.2],[-.2,1,.2]],toes:[[-.2,.35],[-.2,-.35]]}]
]
// Bodies that nobody will wake: limbs before they are dropped into the snow.
const limbs=u=>{
  const arm=(s,k)=>k<.3?[[.42*s,.92,.10],[.6*s,0,-1]]:k<.5?[[.62*s,1.32,.10],[.2*s,-1,-.3]]:k<.7?[[.12*s,1.12,.24],[.9*s,-.3,-.3]]:k<.86?[[.50*s,1.66,.02],[1*s,-.4,-.2]]:[[.24*s,.86,.12],[.7*s,.1,-1]]
  const leg=(s,k)=>k<.45?[[.15*s,.12,-.03],[.3*s,0,1]]:k<.75?[[.26*s,.22,.10],[.7*s,.1,1]]:[[.12*s,.36,.10],[.9*s,.2,.9]]
  const a=[arm(1,u()),arm(-1,u())],b=[leg(1,u()),leg(-1,u())]
  return {hands:a.map(v=>v[0]),elbows:a.map(v=>v[1]),feet:b.map(v=>v[0]),knees:b.map(v=>v[1]),toes:[[.95,.5],[.95,-.5]]}
}
const huddle=u=>({pelvis:[0,0,0],chest:[.55+.25*u(),0,.1-.2*u()],head:[1.0+.2*u(),0,0],hands:[[.10+.1*u(),1.25,.42],[-.10-.1*u(),1.12+.15*u(),.44]],elbows:[[.7,-1,.1],[-.7,-1,.1]],feet:[[.10,.42+.1*u(),.30],[-.10,.36+.1*u(),.26]],knees:[[.05,.8,1],[-.05,.8,1]],toes:[[.9,0],[.9,0]]})

// Everything a body does on its way to the ground, on it and up again.
export class Tumble{
  constructor(actor){
    const f=actor.figure,model=f.model
    Object.assign(this,{actor,f,body:new Ragdoll(model),state:null,left:0,t:0,seat:null})
    this.before=new Float64Array(3*N);this.keys=Array.from({length:7},()=>new Float64Array(3*N));this.at=new Float64Array(7);this.count=0
    this.shape=new Float64Array(3*N);this.tones=new Float64Array(N)
    this.shapes=Object.fromEntries(Object.entries(tries).map(([k,v])=>[k,posture(model,v)]))
    this.up=Object.fromEntries(Object.entries({...up,plump}).map(([k,list])=>[k,list.map(([t,v])=>[t,posture(model,v)])]))
    // The pose the recorded movement takes over from.
    const layers=f.layers;f.layers=[];f.play('rise',{fade:0,at:lift});f.update(0,null)
    this.body.read(f);this.last=this.body.p.slice()
    for(let i=0;i<3*N;i+=3){const x=this.last[i]-f.x,z=this.last[i+2]-f.z,c=cos(f.yaw),s=sin(f.yaw);this.last[i]=x*c-z*s;this.last[i+1]-=f.y;this.last[i+2]=x*s+z*c}
    f.layers=layers
    this.drive=(dt,ground)=>this.lead(dt,ground)
    this.due=false
  }
  // Off balance. The body keeps the speed it has and gets the push on top.
  fall(dir,strength=.6,stay=1.6){
    const {actor:a,f,body,state}=this,l=dir?hypot(dir.x,dir.z):0
    if(state==='trip'||state==='fall'||state==='lie'){this.left=max(this.left,stay);if(l)this.knock(null,dir.x/l,dir.z/l,strength);return}
    const yaw=l>1e-3?atan2(dir.x,dir.z):f.yaw+PI+.6*(random()-.5)
    Object.assign(this,{state:'trip',dx:sin(yaw),dz:cos(yaw),strength,left:stay,hit:-1,t:0,pace:.92+.22*random(),going:a.v||0})
    // Knocked over again while he was getting up.
    if(state)return this.launch()
    body.read(f);this.before.set(body.p);this.due=true
  }
  // One frame later it is known how fast every part of him moves.
  begin(dt){
    const {f,body}=this
    this.due=false
    if(this.state!=='trip')return
    body.read(f,this.before,dt)
    const c=cos(f.yaw),s=sin(f.yaw)
    for(let i=0;i<3*N;i+=3){body.v[i]+=s*this.going;body.v[i+2]+=c*this.going}
    this.launch()
  }
  launch(){
    const {actor:a,f,body,strength}=this,c=cos(f.yaw),s=sin(f.yaw),side=this.dx*c-this.dz*s,front=this.dx*s+this.dz*c
    f.layers=[];f.easing=0;a.hands[0].u=a.hands[1].u=f.arms[0].weight=f.arms[1].weight=0
    if(a.child||strength<.35&&front<-.5)return this.sitDown(strength)
    // The push is strongest at the shoulders, boots hold in the snow.
    const {p,v}=body,go=.75+1.15*strength
    for(let i=0;i<3*N;i+=3){
      const w=clamp((p[i+1]-f.y)/(1.35*body.s),0,1.1)
      v[i]+=this.dx*go*w+.25*(random()-.5);v[i+2]+=this.dz*go*w+.25*(random()-.5);v[i+1]+=.15*(random()-.3)*w
    }
    // What he tries on the way down depends on where he goes.
    const w=[max(0,front),max(0,-front),max(0,side),max(0,-side)].map(v=>v*v+.001),sum=w.reduce((a,b)=>a+b),shapes=['front','back','left','right']
    this.backward=max(0,-front);this.shape.fill(0)
    shapes.forEach((k,n)=>{for(let i=0;i<3*N;i++)this.shape[i]+=this.shapes[k][i]*w[n]/sum})
    for(const i of [P.wristL,P.wristR,P.elbowL,P.elbowR,P.ankleL,P.ankleR])for(let k=0;k<3;k++)this.shape[i+k]+=.09*(random()-.5)
    body.headGoal=(random()-.5)*.8;body.sense(a.ground);body.begin();body.adopt(f)
    this.go('fall')
  }
  go(state){this.state=state;this.t=0;this.f.led=this.drive;this.f.frozen=false}
  // Something hits him while he is down.
  knock(p,dx,dz,strength){
    const {body:{p:P,v,still},state}=this
    if(state!=='fall'&&state!=='lie'||still)return
    for(let i=0;i<3*N;i+=3){
      const w=strength*(p?1.6*max(0,1-hypot(P[i]-p.x,P[i+1]-p.y,P[i+2]-p.z)/.45):.8);v[i]+=dx*w;v[i+2]+=dz*w
    }
  }
  // Time to get up, whatever he had in mind.
  hurry(){
    if(this.state==='laid'){this.f.asleep=false;this.body.still=true;this.pace=1;this.go('lie')}
    this.left=0
  }
  // Who falls, how he lies and how he gets up, one step.
  lead(dt,ground){
    const {actor:a,f,body,state}=this
    this.t+=dt
    if(state==='fall'){
      const {p,v}=body
      if(this.hit<0&&body.touch>.9){this.hit=0;a.landed?.({x:p[P.waist],y:f.y,z:p[P.waist+2]},body.touch)}
      if(this.hit>=0)this.hit+=dt
      // Muscles hold on until the ground has been felt.
      const awake=this.hit<0?1:max(0,1-this.hit/.7),limp=clamp((this.strength-.85)*4,0,1),k=awake*(1-limp)
      const {tones}=this,leg=(this.t<.3?130-85*this.backward:46)*k+9,arm=85*k*smooth(this.t,.04,.22)+9,head=90*k+14
      tones.fill(0);tones[0]=head
      for(let j=9;j<13;j++)tones[j]=arm
      for(let j=13;j<19;j++)tones[j]=leg
      body.brave(k>.02?this.shape:f.model.slack,tones,3+6*k)
      body.step(dt,ground,a.woods)
      if(this.hit>.35)this.left-=dt
      if(body.still||this.hit>1.5)this.go('lie')
      // Caught himself on his hands and knees. That is as low as he goes.
      else if(this.hit<0&&this.t>.7&&body.speed<.9||this.t>4){
        this.left=min(this.left,.35+.5*random());this.keys[0].set(p);this.keys[1].set(p);this.at[1]=1e9;this.count=2
        this.hush();this.go('prop')
      }
    }else if(state==='lie'||state==='prop'){
      if(state==='prop')this.follow(dt,ground);else body.step(dt,ground,a.woods)
      if((this.left-=dt)<0&&(state==='prop'||body.still||body.speed<.6)){this.rise(ground);return this.lead(1e-4,ground)}
    }else if(state==='sit'||state==='up'){
      this.follow(dt,ground)
      if(this.t>=this.at[this.count-1]){
        if(state==='sit'){this.go('rest');a.landed?.({x:f.x,y:f.y,z:f.z},.8)}
        else return this.stand()
      }
    }else if(state==='rest'){
      this.t=this.at[this.count-1];this.follow(dt,ground)
      if((this.left-=dt)<0){this.rise(ground);return this.lead(1e-4,ground)}
    }
    f.model.at['L Finger0']!==undefined&&body.relax(f.pose,min(1,dt*4))
    body.pose(f)
    a.barrier.x=f.x;a.barrier.z=f.z
  }
  // Postures one after another in the world, x and z around a place on the
  // snow, turned by yaw. Hands and feet find their own ground.
  route(list,x,z,yaw,ground,from=0){
    const {keys,at,body}=this,c=cos(yaw),s=sin(yaw)
    keys[0].set(body.p);at[0]=0;this.count=1
    let t=0
    list.forEach(([seconds,shape],n)=>{
      if(n<from)return
      const k=keys[this.count],base=ground(x,z)
      for(let i=0;i<3*N;i+=3){
        const j=i/3,X=x+shape[i]*c+shape[i+2]*s,Z=z-shape[i]*s+shape[i+2]*c,limb=j>10
        k[i]=X;k[i+1]=shape[i+1]+(limb?ground(X,Z):base);k[i+2]=Z
      }
      at[this.count++]=t+=seconds*this.pace*(.9+.2*random())
    })
    this.t=0
    return this.hush()
  }
  // From falling freely to following a posture.
  hush(){
    const {body}=this,{hold}=body
    for(let j=0;j<N;j++)hold[j]=j<9?24:j<11?9:j<13?22:j<15?12:j<17?26:18
    body.led=true;body.gravity=0;body.still=false;body.headGoal=0
    return this
  }
  follow(dt,ground){
    const {keys,at,count,t,body}=this,{goal}=body
    let n=1
    while(n<count-1&&t>at[n])n++
    const a=keys[n-1],b=keys[n],h=at[n]-at[n-1],u=clamp((t-at[n-1])/h,0,1),before=n>1?keys[n-2]:null,after=n<count-1?keys[n+1]:null
    // Smooth through the postures, slower at each of them.
    const u2=u*u,u3=u2*u,A=2*u3-3*u2+1,B=u3-2*u2+u,C=3*u2-2*u3,D=u3-u2
    const p=before?.6*h/(at[n]-at[n-2]):0,q=after?.6*h/(at[n+1]-at[n-1]):0
    for(let i=0;i<3*N;i++)goal[i]=A*a[i]+C*b[i]+(before?B*p*(b[i]-before[i]):0)+(after?D*q*(after[i]-a[i]):0)
    body.step(dt,ground,this.actor.woods)
  }
  sitDown(strength){
    const {actor:a,f,body}=this,c=cos(f.yaw),s=sin(f.yaw)
    body.sense(a.ground);body.begin();body.adopt(f)
    // The bottom lands behind the heels.
    this.route(this.up.plump,f.x-.02*s,f.z-.02*c,f.yaw,a.ground)
    this.go('sit')
  }
  // Up on one's own: over the elbow and a knee, or over all fours.
  rise(ground){
    const {f,body}=this,{p}=body,C=body.C,up=C[4]
    const mx=.5*(p[P.hipL]+p[P.hipR]),mz=.5*(p[P.hipL+2]+p[P.hipR+2])
    body.time=1;body.drift=0;body.range()
    // From the back one sits up towards the feet, from the belly towards the head.
    const four=.5*(p[P.hipL+1]+p[P.hipR+1])-ground(mx,mz)>.28*body.s&&C[7]<-.2,prone=four||C[7]<-.12&&up<.55||body.B[7]<-.35,yaw=prone?atan2(C[3],C[5]):up>.8?atan2(C[6],C[8]):atan2(-C[3],-C[5])
    // On all fours already: the hips are high and stay where they are.
    const gone=(prone?four?.24:-.08:.36)*body.s
    this.home=[mx+gone*sin(yaw),mz+gone*cos(yaw),yaw]
    this.route(prone?this.up.front:this.up.sit,this.home[0],this.home[1],yaw,ground,four||!prone&&up>.55?1:0)
    // The recorded movement goes on from here.
    const k=this.keys[this.count],x=this.home,c=cos(yaw),s=sin(yaw),base=ground(x[0],x[1])
    for(let i=0;i<3*N;i+=3){
      const X=x[0]+this.last[i]*c+this.last[i+2]*s,Z=x[1]-this.last[i]*s+this.last[i+2]*c
      k[i]=X;k[i+1]=this.last[i+1]+(i>30?ground(X,Z):base);k[i+2]=Z
    }
    this.at[this.count]=this.at[this.count-1]+.42*this.pace;this.count++
    this.go('up')
  }
  // From the crouch into the recorded way up and back to whatever he does.
  stand(){
    const {actor:a,f,body}=this,[x,z,yaw]=this.home
    f.yaw=yaw;body.pose(f)
    // The same shape seen from where the feet will be.
    const c=cos(yaw),s=sin(yaw),dx=(f.x-x)/f.scale,dz=(f.z-z)/f.scale,base=a.ground(x,z),dy=(f.y-base)/f.scale,mx=dx*c-dz*s,mz=dx*s+dz*c
    for(let i=0;i<f.position.length;i+=3){f.position[i]+=mx;f.position[i+1]+=dy;f.position[i+2]+=mz}
    f.x=x;f.z=z;f.y=base;f.lift.fill(0);f.sink=0
    f.ease(.45);this.leave();f.shock.fill(0);f.shockV.fill(0)
    a.recover?.(lift)
    f.led=null
    f.update(1e-4,a.ground)
  }
  leave(){this.state=null;this.due=false;this.f.led=null;this.f.frozen=false;this.f.asleep=false}
  // A limp body in the snow, settled at once and still from then on. Yaw is
  // where the feet point from the hips, for "front" where the head points.
  lay({x=this.f.x,z=this.f.z,yaw=this.f.yaw,pose='back',seed=1+floor(random()*1e6)}={},again=0){
    const {actor:a,f,body}=this,{p,v,s:size}=body,u=seeded(seed*7919+13),ground=a.ground
    for(let i=0;i<4;i++)u()
    const curled=pose==='curled',slump=pose==='slump',spec=curled?huddle(u):slump?{pelvis:[-.42,0,0],chest:[-.34,.16*(u()-.5),0],head:[.5,.5*(u()-.5),0],hands:[[.34+.08*u(),.62+.1*u(),.10+.2*u()],[-.34-.08*u(),.62+.1*u(),.06+.2*u()]],elbows:[[.8,-.3,-.7],[-.8,-.3,-.7]],feet:[[.16+.14*u(),.94,.78],[-.14-.14*u(),.94,.72]],knees:[[.3,1,.2],[-.3,1,.2]],toes:[[-.6,.5],[-.6,-.5]]}
      :{...limbs(u),chest:[.12*(u()-.4),.16*(u()-.5),.3*(u()-.5)],head:[.15*(u()-.4),.3*(u()-.5),0]}
    const shape=posture(f.model,spec),wide=u()<.5?1:-1
    // Tip the standing shape over: on the back, on the face or on one side.
    const tilt=slump?0:pose==='front'?PI/2:-PI/2,turn=curled||pose==='side'?wide*(1.25+.25*u()):.16*(u()-.5),face=yaw
    const c=cos(tilt),s=sin(tilt),ct=cos(turn),st=sin(turn),cy=cos(face),sy=sin(face),mid=.895*size
    let low=0
    for(let i=0;i<3*N;i+=3){
      // Roll about the spine first, then down, then to the wanted heading.
      const X0=shape[i],Y0=shape[i+1]-mid,Z0=shape[i+2],X=X0*ct+Z0*st,Z1=-X0*st+Z0*ct,Y=Y0*c-Z1*s,Z=Y0*s+Z1*c
      p[i]=x+X*cy+Z*sy;p[i+1]=Y;p[i+2]=z-X*sy+Z*cy;low=min(low,Y)
      v[i]=.5*(u()-.5);v[i+1]=0;v[i+2]=.5*(u()-.5)
    }
    // A hand's breadth above the snow, the rest is gravity.
    let need=-9
    for(let i=0;i<3*N;i+=3)need=max(need,ground(p[i],p[i+2])-p[i+1])
    for(let i=0;i<3*N;i+=3)p[i+1]+=need+(slump?.02:.07)*size
    f.yaw=yaw;f.layers=[];f.easing=0;f.look=null
    body.turnHead=0;body.headGoal=(u()-.5)*1.5;body.drift=0;body.sense(ground);body.begin(true)
    if(slump)body.wall={x:x-sin(yaw)*.33*size,z:z-cos(yaw)*.33*size,nx:sin(yaw),nz:cos(yaw)}
    body.brave(shape,slump||curled?34:16,2)
    for(let i=0;i<220&&!body.still;i++){
      if(i===60)body.brave(shape,slump||curled?16:9,3)
      body.step(1/60,ground,a.woods)
    }
    // Who tipped over instead of leaning sits down once more.
    if(slump&&again<4&&p[P.neck+1]-ground(x,z)<.36*size)return this.lay({x,z,yaw,pose,seed:seed+7001},again+1)
    f.pose.set(f.model.local);body.relax(f.pose,1);body.supple=1;body.pose(f);body.pose(f);body.supple=.18
    f.asleep=true;f.jaw=.12*u();f.gaze.fill(0);f.lookWeight=0;f.advance(1e-3);f.express(f.model.at);f.flush();f.place()
    f.jaw=0;f.led=this.drive;f.frozen=true;this.state='laid';this.left=Infinity
    a.barrier.x=f.x;a.barrier.z=f.z
  }
}
