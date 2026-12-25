import * as T from './vendor/three.module.min.js'
import {clamp} from './cast.js'
import {axeEdge as bit} from './wear.js'

const {PI,sin,cos,min,max,abs,hypot,atan2,exp,random}=Math
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
const mix=(a,b,t)=>a+(b-a)*t
const up=V(0,1,0)

// An axe is known by one point of its handle and by its turn.
const axe=()=>({o:V(),q:new T.Quaternion(),slide:.045})
const basis=new T.Matrix4()
function turned(head,edge){
  const y=head.clone().normalize(),z=edge.clone();z.addScaledVector(y,-z.dot(y)).normalize()
  return new T.Quaternion().setFromRotationMatrix(basis.makeBasis(y.clone().cross(z),y,z))
}
// Seconds of one blow. He swings, the edge sticks, he works it loose.
const beat={wind:.42,hold:.05,strike:.17,stuck:.15,pull:.23}
const cycle=Object.values(beat).reduce((a,b)=>a+b)
const contact=beat.wind+beat.hold+beat.strike

// Felling is played like the cutting of a mushroom. He steps up to the stem,
// lays the edge where it is going to land and swings from there. Both hands
// follow the axe, and the axe follows the wound in the wood.
export function axework(E,{hatchet}){
  const {gear}=E,{root,right,left,rightSleeve,hand}=gear
  // The knife hand once more, mirrored, for the end of the handle.
  const second=new T.Group();second.add(hand.parent.clone(true));second.visible=false
  const secondSleeve=second.children[0].children[0]
  root.add(second,hatchet)
  const now=axe(),carried=axe(),aim=axe(),spare=V(),spin=new T.Quaternion(),turn=new T.Quaternion()
  let act=null,shown=0,k=0,time=0,swing=null

  // --- How the hands hold it ---------------------------------------------------
  // The fist can sit anywhere around the handle. Its forearm decides where.
  const wrist=V(.105,.0249,-.0093),forearm=V(.737,.209,.645),want=V(),D=V(),side=V()
  function clasp(group,sleeve,along,elbow,mirrored){
    D.set(0,1,0).applyQuaternion(now.q)
    const centre=V().copy(now.o).addScaledVector(D,along)
    side.copy(elbow).sub(centre);side.addScaledVector(D,-side.dot(D)).normalize()
    const x=D.clone().multiplyScalar(mirrored?1:-1),y=mirrored?side.clone().cross(D):D.clone().cross(side)
    group.quaternion.setFromRotationMatrix(basis.makeBasis(x,y,x.clone().cross(y)))
    group.position.copy(centre).addScaledVector(D,.057)
    group.scale.set(mirrored?-.001:.001,.001,.001)
    // The sleeve turns around the wrist, towards the elbow.
    want.copy(wrist);if(mirrored)want.x*=-1
    want.applyQuaternion(group.quaternion).add(group.position).sub(elbow).negate().normalize()
    want.applyQuaternion(turn.copy(group.quaternion).invert());if(mirrored)want.x*=-1
    want.applyQuaternion(turn.copy(hand.parent.quaternion).invert())
    sleeve.quaternion.setFromUnitVectors(forearm,want)
  }
  // Everything is worked out in the forest and drawn in the frame of the gear.
  const inverse=new T.Matrix4(),place=new T.Vector3(),unit=new T.Vector3(1,1,1)
  function toGear(object){
    basis.compose(object.position,object.quaternion,unit).premultiply(inverse).decompose(object.position,object.quaternion,place)
  }

  // --- Blows ---------------------------------------------------------------------
  // Two kinds of blows open a notch. One comes down along its roof, the other
  // one is level and lifts the chip out.
  function blow(job,level,depth){
    const {W}=job,slant=level?.03:job.slant??.60,lead=job.lead
    const inward=W.clone().multiplyScalar(-cos(slant)).addScaledVector(up,-sin(slant))
    const head=job.D.clone().multiplyScalar(cos(lead)).addScaledVector(inward,sin(lead))
    const edge=inward.clone().multiplyScalar(cos(lead)).addScaledVector(job.D,-sin(lead))
    const tip=job.at.clone().addScaledVector(W,depth),o=tip.clone().addScaledVector(head,-bit.y).addScaledVector(edge,-bit.z)
    return {q:turned(head,edge),o,head,edge,axis:head.clone().cross(edge),tip,inward,level,grip:o.clone().addScaledVector(head,-.03)}
  }
  // The axe turned back over the shoulder by an angle, hands at a point.
  function swung(b,angle,grip,out){
    spin.setFromAxisAngle(b.axis,-angle);out.q.copy(spin).multiply(b.q)
    out.o.copy(b.head).applyQuaternion(spin).multiplyScalar(.03).add(grip)
    return out
  }
  function shoulder(b){
    const {eye,fore,aside}=act.job
    return eye.clone().addScaledVector(aside,b.level?.27:.21).addScaledVector(up,b.level?-.29:-.19).addScaledVector(fore,b.level?.25:.27)
  }
  const far=b=>b.level?1.95:2.10
  // Where the axe is, t seconds into a blow.
  const path=V(),rest=axe(),back=axe()
  function posture(t,out){
    const {job,from,to}=act,shift=.125,grip=job.helper?.14:.045,top=job.helper?.14:.27
    let lean=0
    out.slide=grip
    if(t<beat.wind+beat.hold){
      const u=ease(t/beat.wind)
      // From where the last blow was pulled out, up over the shoulder.
      rest.q.copy(from.q);rest.o.copy(from.o).addScaledVector(from.edge,-act.clear)
      swung(to,far(to)*u,path.lerpVectors(to.grip,shoulder(to),u).addScaledVector(job.fore,.10*sin(u*PI)),back)
      const w=ease(t/(beat.wind*.55))
      out.o.lerpVectors(rest.o,back.o,w);out.q.slerpQuaternions(rest.q,back.q,w)
      out.slide=mix(grip,top,u);lean=-u
    }else if(t<contact){
      const u=(t-beat.wind-beat.hold)/beat.strike,late=u**2.1,early=1-(1-u)**1.7
      swung(to,far(to)*(1-late),path.lerpVectors(shoulder(to),to.grip,mix(early,u,u)).addScaledVector(job.fore,.07*sin(u*PI)),out)
      out.slide=mix(top,grip,min(1,u*1.25));lean=mix(-1,1,late)
    }else{
      const u=t-contact,pull=ease((u-beat.stuck)/beat.pull),shake=.010*exp(-u*24)*sin(u*120)+.030*sin(clamp((u-beat.stuck*.7)/.13,0,1)*2*PI)*(1-pull)
      spin.setFromAxisAngle(to.axis,shake);out.q.copy(spin).multiply(to.q)
      // Loosen it around the edge, not around the hands.
      out.o.copy(to.o).sub(to.tip).applyQuaternion(spin).add(to.tip).addScaledVector(to.edge,-shift*pull)
      lean=1-ease(u/(beat.stuck+beat.pull))
      act.clear=shift*pull
    }
    return lean
  }

  // --- The whole job ---------------------------------------------------------------
  // job: at, r, W out of the wound, D along its floor, blows left, reach(i)
  // for the depth after i more blows, hit(level) and done().
  function begin(p,job){
    const {at,W,r}=job
    job.D=V(W.z,0,-W.x);job.lead??=.42+.55*max(0,r-.14)
    const wide=E.camera.aspect<1?1.22:1
    job.eye??=at.clone().addScaledVector(W,(job.out??(r+.40))*wide).addScaledVector(job.D,-(job.off??.80)*wide)
    job.eye.y=at.y+(job.high??.66)*wide
    job.fore=V(at.x-job.eye.x,0,at.z-job.eye.z).normalize();job.aside=V(-job.fore.z,0,job.fore.x)
    const a0=atan2(p.z-at.z,p.x-at.x),a1=atan2(job.eye.z-at.z,job.eye.x-at.x)
    act={job,phase:'walk',t:0,count:0,clear:0,free:false,rush:1,kick:0,start:{a:a0,d:hypot(p.x-at.x,p.z-at.z),y:p.y,yaw:p.yaw,pitch:p.pitch},
      turn:atan2(sin(a1-a0),cos(a1-a0)),dist:hypot(job.eye.x-at.x,job.eye.z-at.z)}
    act.span=.62+.62*abs(act.turn)+.30*max(0,abs(act.start.d-act.dist)-.5)
    next();act.from=act.to
    act.first=true
  }
  function next(){
    const {job}=act
    act.from=act.to;act.to=blow(job,job.level?.(act.count)??act.count%2===1,job.reach(1)-.004)
    act.pace=.95+.12*random()
  }
  function gaze(p,target,share,dt){
    const d=V().subVectors(target,V(p.x,p.y,p.z)),yaw=atan2(d.x,-d.z),pitch=atan2(d.y,hypot(d.x,d.z))
    const s=act.start,w=share
    p.yaw=s.yaw+atan2(sin(yaw-s.yaw),cos(yaw-s.yaw))*w;p.pitch=mix(s.pitch,pitch,w)
  }
  function step(p,x,z){
    const moved=hypot(x-p.x,z-p.z);p.x=x;p.z=z
    if(moved>1e-4)E.stride?.(p,moved)
  }
  function leave(p){
    if(!act||act.phase==='leave')return
    act.phase='leave';act.t=0;act.start={y:p.y,yaw:p.yaw,pitch:p.pitch};act.held=k
  }
  // The feet are not free while this runs. True means that it still does.
  function drive(p,input,dt){
    if(!act)return false
    const moving=abs(input.forward)+abs(input.side)>.35,{job}=act
    if(!moving)act.free=true
    act.t+=dt
    if(act.phase==='walk'){
      const u=ease(act.t/act.span),s=act.start,a=s.a+act.turn*u,d=mix(s.d,act.dist,u)+.30*sin(PI*u)*min(1,abs(act.turn)*.8)
      step(p,job.at.x+cos(a)*d,job.at.z+sin(a)*d);p.y=mix(s.y,job.eye.y,u)
      look.copy(job.at).addScaledVector(job.W,job.r*.55);look.y+=.02
      gaze(p,look,ease(act.t/act.span*1.15))
      k=ease((act.t/act.span-.18)/.72)
      // He lays the edge on the bark first, to see that it will land there.
      if(act.first){aim.q.copy(act.to.q);aim.o.copy(act.to.o).addScaledVector(job.W,job.reach(0)-job.reach(1)+.010);aim.slide=job.helper?.14:.045}
      if(moving&&act.free){leave(p);return true}
      if(act.t>=act.span+.13){act.phase='chop';act.t=0;k=1;act.clear=(job.reach(0)-job.reach(1)+.010);act.from={...act.to,edge:job.W.clone().negate()};act.first=false}
      E.view.zoom=mix(1,job.zoom??1.42,ease(act.t/act.span))
      return true
    }
    if(act.phase==='chop'){
      const before=act.t-dt
      act.t+=dt*(act.rush*act.pace-1)
      if(before<contact&&act.t>=contact){
        act.t=min(act.t,contact+.012);act.count++;act.kick=1
        job.hit(act.to.level,act.to);act.rush=max(1,act.rush-.35)
      }
      const lean=posture(act.t,aim)
      act.kick*=exp(-dt*11)
      // His whole body goes with it.
      const e=job.eye
      p.x=e.x+job.fore.x*.040*lean+job.aside.x*.018*min(0,lean);p.z=e.z+job.fore.z*.040*lean+job.aside.z*.018*min(0,lean)
      p.y=e.y-.026*max(0,lean)-.016*min(0,lean)
      look.copy(job.at).addScaledVector(job.W,mix(job.r,job.reach(0),.45)).addScaledVector(job.aside,-.05*min(0,lean));look.y+=.02+.012*act.kick*sin(act.kick*9)
      act.start.yaw=p.yaw;act.start.pitch=p.pitch;gaze(p,look,1)
      E.view.zoom=job.zoom??1.42
      if(moving&&act.free&&act.t>contact){leave(p);return true}
      if(act.t>=cycle){
        if(!job.left()){finish(p);return true}
        act.t-=cycle;next()
      }
      return true
    }
    if(act.phase==='watch'){
      // Step back and follow the crown on its way down.
      const u=ease(act.t/1.15),{goal,start}=act
      step(p,mix(start.x,goal.x,u),mix(start.z,goal.z,u));p.y+=(mix(start.y,E.ground(p.x,p.z)+1.32,u)-p.y)*min(1,dt*14)
      const point=job.crown?.()
      // Whoever looks elsewhere gets his head back at once.
      const own=act.yaw!==undefined&&abs(p.yaw-act.yaw)+abs(p.pitch-act.pitch)>.02
      if(point&&!own){look.lerpVectors(act.last,point,ease(act.t/.95));gaze(p,look,1);act.yaw=p.yaw;act.pitch=p.pitch}
      E.view.zoom=mix(job.zoom??1.42,1,ease(act.t/1.1));k=1-ease(act.t/.55)
      if(!point||own||moving&&act.free)act=null
      return !!act
    }
    // Straighten up again.
    const u=ease(act.t/.38)
    p.y=mix(act.start.y,E.ground(p.x,p.z)+1.32,u);p.pitch=mix(act.start.pitch,max(act.start.pitch,-.30),u)
    k=(act.held??1)*(1-u);E.view.zoom=mix(job.zoom??1.42,1,u)
    if(u>=1){act=null;k=0;E.view.zoom=1}
    return !!act
  }
  function finish(p){
    const {job}=act
    if(!job.crown){leave(p);return}
    const away=job.fore,room=[.95,.6,.3,0].find(d=>E.woods.free(p.x-away.x*d,p.z-away.z*d,.2))??0
    act.phase='watch';act.t=0;act.last=look.clone();act.goal={x:p.x-away.x*room,z:p.z-away.z*room};act.start={x:p.x,z:p.z,y:p.y,yaw:p.yaw,pitch:p.pitch};act.free=false
  }
  const look=V()

  // --- In the hand -------------------------------------------------------------------
  const idle={head:V(-.24,.80,-.54).normalize(),edge:V(-.34,-.42,-.84)}
  const idleTurn=turned(idle.head,idle.edge),low=turned(V(-.1,.35,-.93),V(-.2,-.9,-.35))
  function update(dt,wanted){
    time+=dt
    shown+=clamp((wanted||act?1:0)-shown,-dt*3.4,dt*3.4)
    if(swing&&(swing.t+=dt)>.95)swing=null
    if(!act){k=0;E.view.zoom=1}
  }
  const cam={p:V(),q:new T.Quaternion()},elbows={r:V(),l:V()},hold=V()
  function show(camera){
    if(shown<=0&&!act){second.visible=false;hatchet.visible=false;return false}
    const p=E.player,walk=min(1,(p.pace||0)/2.6),step=time*((p.pace||0)>3?9.6:6.1),narrow=min(1,camera.aspect*.72)
    cam.p.copy(camera.position);cam.q.copy(camera.quaternion)
    // The carried pose lives in front of the eyes.
    const out=ease(shown)
    hold.set(.232*narrow+.0035*walk*sin(step),-.268-.40*(1-out)+.0022*sin(time*1.9)+.0050*walk*abs(sin(step)),-.40)
    carried.q.slerpQuaternions(low,idleTurn,out);carried.slide=.19
    let two=k,wide=0
    if(swing){
      // Nothing within reach: a swing through the air and back.
      const t=swing.t,u=t<.34?ease(t/.34):t<.5?1-((t-.34)/.16)**2:-.55*(1-ease((t-.5)/.45)),b=swing.b
      spin.setFromAxisAngle(b.axis,-1.9*max(0,u)+.75*max(0,-u))
      turn.copy(spin).multiply(b.q);const w=t<.5?ease(t/.24):1-ease((t-.62)/.33)
      carried.q.slerp(turn,w);hold.x=mix(hold.x,mix(.02,.21,max(0,u))*narrow,w);hold.y=mix(hold.y,mix(-.24,-.16,max(0,u)),w);hold.z=mix(hold.z,mix(-.52,-.30,max(0,u)),w)
      two=w;wide=max(0,u)*w;carried.slide=mix(.19,mix(.045,.24,max(0,u)),w)
    }
    D.set(0,1,0).applyQuaternion(carried.q);carried.o.copy(hold).addScaledVector(D,-carried.slide)
    // Into the forest, where it meets the pose of the blow.
    now.o.copy(carried.o).applyQuaternion(cam.q).add(cam.p);now.q.copy(cam.q).multiply(carried.q)
    now.slide=mix(carried.slide,aim.slide,k)
    if(k>0){
      now.o.lerp(aim.o,k);now.q.slerp(aim.q,k)
      if(act?.phase==='chop')wide=clamp((aim.slide-.045)/.225,0,1)
    }
    elbows.r.set(mix(.33,.43,wide)*mix(1,narrow,.5),mix(-.50,-.34,wide),mix(.02,.12,wide)).applyQuaternion(cam.q).add(cam.p)
    elbows.l.set(mix(-.20,.0,wide),mix(-.52,-.44,wide),mix(.0,-.04,wide)).applyQuaternion(cam.q).add(cam.p)
    root.position.copy(cam.p);root.quaternion.copy(cam.q);root.visible=true
    basis.compose(cam.p,cam.q,unit);inverse.copy(basis).invert()
    hand.morphTargetInfluences[0]=0
    hatchet.visible=true;hatchet.position.copy(now.o);hatchet.quaternion.copy(now.q);toGear(hatchet)
    const helper=act?.job.helper
    left.visible=!!helper&&k>.02
    if(left.visible){helper(gear,k);toGear(left)}
    clasp(right,rightSleeve,now.slide,elbows.r,false);toGear(right);right.visible=true
    second.visible=!helper&&two>.01
    if(second.visible){
      clasp(second,secondSleeve,-.108,elbows.l,true)
      // It comes up from below when it is needed.
      second.position.addScaledVector(spare.set(-.10,-.42,.06).applyQuaternion(cam.q),1-ease(two*1.35));toGear(second)
    }
    return true
  }
  return {
    begin,drive,update,show,leave,
    get act(){return act},
    get busy(){return !!act},
    get swinging(){return !!swing},
    // A blow into nothing.
    miss(){
      if(swing||act)return
      const head=V(-.12,.05,-1).normalize(),edge=V(-.86,-.50,.05)
      const q=turned(head,edge),y=V(0,1,0).applyQuaternion(q),z=V(0,0,1).applyQuaternion(q)
      swing={t:0,b:{q,axis:y.cross(z)}}
    },
    hurry(){if(act?.phase==='chop')act.rush=min(1.7,act.rush+.35)},
    halt(p){if(act&&act.phase!=='watch')leave(p);else if(act)act=null},
    hide(){second.visible=false;hatchet.visible=false}
  }
}
