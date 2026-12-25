import * as T from './vendor/three.module.min.js'
import {axe,flask,flaskMaterials,flaskMouth,kindling} from './wear.js'
import {clamp,gap} from './cast.js'
import {climbingStem} from './trees.js'
import {stemTaper} from './branches.js'
import {leak,spark} from './dust.js'
import {chipPile,fallCurve,freshWood,notch,restAngle,roof,section,slab,splinters} from './felling.js'
import {axework} from './axework.js'
import {effect} from './audio.js'
import {elevation,sign} from './ecology.js'
import {bolete,cardGeometry,cardMaterial} from './cards.js'

const {PI,sin,cos,min,max,abs,hypot,atan2,random,round,floor}=Math
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
const up=V(0,1,0)

// What a hand does with a thing, as the eyes see it: where the middle of the
// thing is, where its upper end and the thumb point, half its width, how far
// the fingers curl and where in the glove it sits. The last three are in
// millimetres of the open glove.
const seats={body:V(-14,0,0),tip:V(3,-9,0),palm:V(-30,-34,4)}
// Before a wrist bends, the hand turns around the thing (yaw), holds it across
// the palm (slant) and in the end the thing leans with it (lean), in radians.
function grasp(p,axis,thumb,{wide=15,curl=0,seat='body',yaw=seat==='tip'?.45:1.35,slant=seat==='tip'?.25:.38,lean=.65}={}){
  const y=V(...axis).normalize(),z=V(...thumb)
  z.addScaledVector(y,-z.dot(y)).normalize()
  return {p:V(...p),q:new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(y.clone().cross(z),y,z)),wide,curl,seat:seats[seat],free:V(yaw,slant,lean)}
}
const grips={
  low:grasp([.24,-.52,-.26],[-.15,.95,-.1],[0,.1,1]),lowLeft:grasp([-.26,-.50,-.26],[.15,.95,-.1],[0,.1,1]),
  show:grasp([.075,-.175,-.36],[-.14,.97,.16],[.10,.05,1]),
  lips:grasp([.010,-.066,-.150],[-.05,-.12,.98],[.05,-1,-.1]),
  cork:grasp([0,0,0],[-.35,.90,.10],[.25,-.05,1],{wide:9,curl:.3,seat:'tip'}),
  corkOff:grasp([-.20,-.30,-.34],[-.35,.90,.10],[.25,-.05,1],{wide:9,curl:.3,seat:'tip'}),
  pack:grasp([.004,-.150,-.40],[.70,.50,.15],[-.35,.80,.35],{wide:42,seat:'palm'}),packLeft:grasp([-.004,-.150,-.40],[-.70,.50,.15],[.35,.80,.35],{wide:42,seat:'palm'}),
  wind:grasp([.29,.02,-.20],[.35,.2,.9],[-.6,.7,.2],{wide:44,seat:'palm'}),
  fling:grasp([.05,-.02,-.60],[.10,.95,.3],[-.95,.1,.2],{wide:49,seat:'palm'}),
  carry:grasp([.115,-.215,-.45],[-1,.03,.05],[0,-.45,1],{wide:43}),carryLeft:grasp([-.115,-.215,-.45],[1,.03,.05],[0,-.45,1],{wide:43}),
  lay:grasp([.115,-.24,-.80],[-1,.03,.05],[0,-.1,1],{wide:43}),layLeft:grasp([-.115,-.24,-.80],[1,.03,.05],[0,-.1,1],{wide:43}),
  twigs:grasp([.085,-.165,-.42],[-.34,.22,-.90],[.15,1,.1],{wide:17}),poke:grasp([.055,-.235,-.80],[-.10,-.30,-.95],[.15,1,-.3],{wide:17}),
  box:grasp([-.070,-.135,-.37],[-.16,.96,.05],[.30,-.03,1],{wide:8,curl:.3,seat:'tip'}),
  match:grasp([-.012,-.085,-.37],[.22,.95,.05],[-.25,0,1],{wide:3,curl:.3,seat:'tip'}),strike:grasp([-.022,-.185,-.37],[.05,.98,.05],[-.25,0,1],{wide:3,curl:.3,seat:'tip'}),
  bring:grasp([.050,-.165,-.52],[.10,.90,-.30],[.35,.25,.9],{wide:3,curl:.3,seat:'tip'}),touch:grasp([.040,-.215,-.88],[.05,.80,-.55],[.45,.40,.8],{wide:3,curl:.3,seat:'tip'}),
  shield:grasp([-.045,-.180,-.60],[-.15,.95,.1],[.45,.1,.9],{wide:42,seat:'palm'}),shieldFar:grasp([-.055,-.215,-.86],[-.15,.95,.1],[.45,.1,.9],{wide:42,seat:'palm'}),
  log:grasp([.120,-.200,-.45],[-.72,.12,-.66],[-.1,.5,.8],{wide:40}),toss:grasp([.050,-.150,-.85],[-.72,.05,-.66],[-.1,.7,.7],{wide:40}),
  // Something held out at arm's length or up to the eyes.
  card:grasp([.055,-.125,-.33],[-.06,.99,.12],[-.10,-.10,1],{wide:2,curl:.3,seat:'tip'}),
  offer:grasp([.10,-.20,-.52],[-.10,.98,-.10],[.05,.10,1]),
  open:grasp([.10,-.19,-.50],[-.30,.94,0],[0,.10,1],{wide:40,seat:'palm'}),stroke:grasp([.10,-.19,-.46],[-1,.12,0],[.10,-.25,1],{wide:44,seat:'palm'}),
  after:grasp([-.10,-.40,-.44],[.2,.8,.5],[-.8,.2,.2],{wide:18,curl:.5,seat:'palm'})
}

export function deeds(E){
  const {world,ground,tracks,woods,puffs,fire,people,state,uniforms,scene,root,cloths,gear,felling,view}=E
  const conifers=felling.conifers,right=gear.right
  let climb=null,seat=null,drink=null,pee=null,kneel=0,vault=null,carried=null,push=0,clock=0,lamp=0
  const open=new Map(),falls=[],trunks=[]
  const front=(o,reach,wide=.72)=>{
    const p=E.player,dx=o.x-p.x,dz=o.z-p.z,d=hypot(dx,dz)
    return d<reach&&(dx*sin(p.yaw)-dz*cos(p.yaw))>d*wide?d:Infinity
  }

  // --- Things in the hand ---------------------------------------------------
  const hatchet=new T.Mesh(axe(),cloths)
  hatchet.frustumCulled=false;hatchet.raycast=()=>{};hatchet.visible=false
  const tool=axework(E,{hatchet}),chips=chipPile(scene,uniforms,E.surface)
  // The open glove of the left hand, and its mirror image for the right one.
  const cup=gear.left.clone(true);gear.root.add(cup)
  const forearm=V(-.718,.231,.657),want=V(),wrist=V(),turn=new T.Quaternion()
  // Where a forearm lies when the wrist is relaxed, and how far it may be off.
  const relaxed=V(-.86,.21,.47).normalize(),ease_=.28,hand_=V(),hinge=V(),Y_=V(0,1,0)
  function puppet(group,side){
    const [sleeve,glove]=group.children,part=()=>({p:V(),q:new T.Quaternion()}),now=part(),soft=part()
    let wide=15,curl=0
    const seat=V(),at=V(),free=V(),held=new T.Quaternion(),pose=new T.Quaternion()
    let yaw=0,follow=1
    // The wrist and the way to the elbow for the glove as it is posed.
    const reach=()=>{
      group.position.set(side*seat.x,-seat.y,-seat.z).multiplyScalar(.001).applyQuaternion(pose).add(at)
      wrist.set(side*.096,.015,.028).applyQuaternion(pose).add(group.position)
    }
    return {
      now,at,held,goal:null,
      // Twice softened, so that every move starts and ends gently.
      move(goal,speed,dt){
        const k=dt?1-Math.exp(-dt*speed):1
        soft.p.lerp(goal.p,k);soft.q.slerp(goal.q,k);now.p.lerp(soft.p,k);now.q.slerp(soft.q,k)
        wide+=(goal.wide-wide)*k;curl+=(goal.curl-curl)*k;seat.lerp(goal.seat,k);free.lerp(goal.free,k)
        follow=dt?1-Math.exp(-dt*16):1
      },
      show(narrow){
        at.copy(now.p);at.x*=narrow
        group.visible=true;group.scale.set(-side*.001,.001,.001)
        pose.copy(now.q).multiply(turn.setFromAxisAngle(Y_,yaw));reach()
        const elbow=V(side*.40*(.4+.6*narrow),-.50,.10)
        // Around the thing first. That costs nothing.
        want.copy(elbow).sub(wrist).normalize().applyQuaternion(turn.copy(now.q).invert())
        const flat=hypot(want.x,want.z),off=atan2(-want.z,want.x)-atan2(-relaxed.z,-side*relaxed.x),to=clamp(atan2(sin(off),cos(off)),-free.x,free.x)*ease((flat-.12)/.4)
        yaw+=(to-yaw)*follow
        pose.copy(now.q).multiply(turn.setFromAxisAngle(Y_,yaw));reach()
        // Then the rest of the bend that no wrist would like.
        want.copy(elbow).sub(wrist).normalize();hand_.copy(relaxed);hand_.x*=-side;hand_.applyQuaternion(pose)
        const over=max(0,hand_.angleTo(want)-ease_),slant=min(over,free.y),lean=min(over-slant,free.z)
        held.copy(now.q)
        if(over>1e-4){
          hinge.copy(hand_).cross(want).normalize()
          held.premultiply(turn.setFromAxisAngle(hinge,lean));pose.premultiply(turn.setFromAxisAngle(hinge,lean+slant));reach()
        }
        group.quaternion.copy(pose)
        want.copy(elbow).sub(wrist).normalize().applyQuaternion(turn.copy(pose).invert());want.x*=-side
        sleeve.quaternion.setFromUnitVectors(forearm,want)
        const o=clamp(wide-15,-14,34),m=glove.morphTargetInfluences
        m[0]=max(0,-o/14);m[1]=max(0,o/34);m[2]=curl
      },
      hide(){group.visible=false}
    }
  }
  const rightHand=puppet(cup,1),leftHand=puppet(gear.left,-1),both=[rightHand,leftHand]
  // The flask stands on its base, he holds it a third of the way up.
  const hold=.050,shapes=flask(),spirit=flaskMaterials(uniforms),liquor=new T.Mesh(shapes.glass,spirit.liquor),glass=new T.Mesh(shapes.glass,spirit.glass),cork=new T.Mesh(shapes.cork,cloths)
  for(const m of [liquor,glass,cork]){m.frustumCulled=false;m.raycast=()=>{};m.visible=false;gear.root.add(m)}
  liquor.renderOrder=7;glass.renderOrder=7.1
  // Cards and a mushroom that go from hand to hand.
  const goods={pass:new T.Mesh(cardGeometry(0,.017),cardMaterial(uniforms)),bolete:new T.Mesh(bolete(),cloths)}
  goods.points=new T.Mesh(cardGeometry(1,.017),goods.pass.material)
  for(const m of Object.values(goods)){m.frustumCulled=false;m.raycast=()=>{};m.visible=false;gear.root.add(m)}
  let gesture=null
  const start=what=>{if(!gesture)for(const [h,g] of [[rightHand,grips.low],[leftHand,grips.lowLeft]])h.move(g,0,0);gesture=what}
  const toWorld=v=>v.applyQuaternion(E.camera.quaternion).add(E.camera.position)
  function hands(camera){
    if(E.player.photo||climb){putAway();return false}
    const axeUp=tool.show(camera)
    if(!gesture){
      stow()
      if(axeUp){gear.blade.visible=false;return true}
      putAway();return false
    }
    right.visible=axeUp;gear.blade.visible=false;gear.root.visible=true
    gear.root.quaternion.copy(camera.quaternion);gear.root.position.copy(camera.position)
    const narrow=min(1,camera.aspect*.72)
    for(const h of both)h.show(narrow)
    shelve();gesture.draw?.(camera)
    return true
  }
  function shelve(){for(const m of [...Object.values(goods),liquor,glass,cork,logs,twigs,box,match,flicker])m.visible=false}
  function stow(){for(const h of both)h.hide();shelve()}
  function putAway(){gear.blade.visible=true;stow();tool.hide()}

  // --- Reaching for something ------------------------------------------------
  // The hand goes to a place in the forest, does something there and comes
  // back. what: the thing in it. take: it is there only after the touch, give:
  // only until then. at() is the place, up and thumb how the thing is held
  // there, both in the world. turn: he looks there. low: he bends down to it.
  let deed=null
  const goal=grasp([0,0,0],[0,1,0],[0,0,1]),aim=V(),side_=V(),lift_=V(),back=new T.Quaternion(),frame=new T.Matrix4()
  function reach({what=null,at,up=null,thumb=null,take=false,give=false,turn=false,low=0,show=0,stay=.35,stroke=0,far=.78,near=.62,fist=false,pull=0,quick=false,then}){
    if(climb||seat||vault||E.player.photo||drink||hearth||ball||deed){then?.();return false}
    if(tool.act)tool.halt(E.player)
    deed={what,at,up,thumb,take,give,turn,low,show,stay,stroke,far,near,fist,pull,then,t:0,held:0,draw:holding,rise:take||quick?0:.55}
    deed.touch=deed.rise+(quick?.42:.75);deed.leave=deed.touch+stay+(stroke?2:0);deed.end=deed.leave+(take?.55+show:0)+.75
    start(deed)
    return true
  }
  function reaching(dt){
    const d=deed
    if(!d)return
    const real=dt
    const p=E.player,q=d.at?.()
    // The hand waits until he has come close enough.
    const gone=q&&d.turn?hypot(q.x-p.x,q.z-p.z)-d.near:0
    if(d.t>=d.rise&&d.t<d.rise+.1&&gone>.16&&(d.held+=dt)<2)dt=0
    const before=d.t,t=d.t+=dt
    back.copy(E.camera.quaternion).invert()
    const rest=d.stroke?grips.stroke:d.what==='pass'||d.what==='points'?grips.card:d.what||d.fist?grips.offer:grips.open
    // Too far away or behind his back: he only holds it out in front of him.
    let there=false
    if(q){
      aim.copy(q).sub(E.camera.position)
      if(d.turn&&t<d.leave){
        const dx=q.x-p.x,dz=q.z-p.z,l=hypot(dx,dz)||1,off=atan2(dx,-dz)-p.yaw,k=min(1,real*6)
        p.yaw+=atan2(sin(off),cos(off))*k;p.pitch+=(clamp(atan2(q.y-p.y-(view.sink||0)+.06,l),-1.1,.5)-p.pitch)*k
        const step=clamp((l-clamp(l,.46,d.near))*min(1,real*5),-1.9*real,1.9*real);p.x+=dx/l*step;p.z+=dz/l*step
      }
      aim.applyQuaternion(back);there=aim.z<-.12&&abs(aim.x)<-aim.z*1.5
      const l=aim.length();if(l>d.far)aim.multiplyScalar(d.far/l)
      // Any higher or further across and one would see where the sleeve ends.
      aim.y=min(aim.y,.02);aim.x=max(aim.x,-.24)
    }
    const thing=rest
    if(there){
      goal.p.copy(aim);goal.wide=thing.wide;goal.free.copy(thing.free);if(d.up)goal.free.z=.2;goal.curl=thing.curl;goal.seat=thing.seat
      if(d.up){
        lift_.copy(d.up).applyQuaternion(back).normalize();side_.copy(d.thumb).applyQuaternion(back);side_.addScaledVector(lift_,-side_.dot(lift_)).normalize()
        goal.q.setFromRotationMatrix(frame.makeBasis(aim.copy(lift_).cross(side_),lift_,side_))
      }else goal.q.copy(thing.q)
      if(d.stroke&&t>d.touch)goal.p.addScaledVector(lift_.set(.35,.2,1).normalize(),d.stroke*sin((t-d.touch)*5.2))
      if(d.pull)goal.p.z+=d.pull*ease((t-d.touch)/.3)
    }
    const out=there?goal:rest
    rightHand.move(t<d.rise?rest:t<d.leave?out:t<d.end-.75&&d.take?rest:grips.low,t<d.rise?10:t<d.leave?11:9,real)
    leftHand.move(grips.lowLeft,9,real)
    if(before<d.touch&&t>=d.touch){d.touched=true;d.then?.()}
    if(t>=d.end)deed=gesture=null
  }
  // Two flat hands and all his weight behind them.
  let thrust=null
  const palms=[grasp([.115,-.150,-.62],[-.98,.15,0],[.12,-.96,.25],{wide:49,seat:'palm',yaw:.5,slant:.2,lean:0}),grasp([-.115,-.150,-.62],[.98,.15,0],[-.12,-.96,.25],{wide:49,seat:'palm',yaw:.5,slant:.2,lean:0}),
    grasp([.13,-.24,-.32],[-.98,.15,0],[.12,-.96,.25],{wide:49,seat:'palm',yaw:.5,slant:.2,lean:0}),grasp([-.13,-.24,-.32],[.98,.15,0],[-.12,-.96,.25],{wide:49,seat:'palm',yaw:.5,slant:.2,lean:0})]
  function push_(){if(gesture||climb||seat||tool.act)return;thrust={t:0};start(thrust)}
  function thrusting(dt){
    if(!thrust)return
    const t=thrust.t+=dt,k=t<.09?2:0
    rightHand.move(t<.30?palms[k]:grips.low,t<.30?34:12,dt);leftHand.move(t<.30?palms[k+1]:grips.lowLeft,t<.30?34:12,dt)
    if(t>.85)thrust=gesture=null
  }
  function holding(){
    const d=deed
    if(!d)return
    const on=d.take?d.touched:d.give?!d.touched:true,q=rightHand.held
    if(!d.what||!on)return
    for(const m of d.what==='flask'?[liquor,glass,cork]:[goods[d.what]]){m.visible=true;m.quaternion.copy(q);m.position.copy(rightHand.at)}
    if(d.what==='flask'){
      const y=side_.set(0,1,0).applyQuaternion(q)
      for(const m of [liquor,glass])m.position.addScaledVector(y,-hold)
      cork.position.addScaledVector(y,flaskMouth+.001-hold)
      lift_.copy(rightHand.at).addScaledVector(y,.062-hold).applyQuaternion(E.camera.quaternion).add(E.camera.position)
      spirit.level.value.set(0,1,0,lift_.y+.05*(2*(state.flask??6)/6*.92-1));spirit.trickle.value.set(0,0)
    }
  }

  // --- Trees ------------------------------------------------------------------
  function trunkAhead(reach){
    const p=E.player,s=sin(p.yaw),c=cos(p.yaw)
    let best=null,score=Infinity
    for(const t of world.trees){
      if(t.gone)continue
      const dx=t.x-p.x,dz=t.z-p.z,l=hypot(dx,dz),d=l-t.r
      if(d>reach||(dx*s-dz*c)/l<.76)continue
      const k=d+1.6*(1-(dx*s-dz*c)/l)
      if(k<score){score=k;best=t}
    }
    return best&&{tree:best,d:score}
  }
  function sproutAhead(reach){
    let best=null,score=reach
    for(const c of conifers)if(!c.gone&&c.s>.8&&c.s<3.5){const d=front(c,reach);if(d<score){score=d;best=c}}
    return best&&{sprout:best,d:score}
  }
  const freshStump=freshWood(uniforms)
  function add(owner,geometry,material){const m=new T.Mesh(geometry,material);m.matrixAutoUpdate=false;m.frustumCulled=false;m.raycast=()=>{};owner.add(m);return m}
  // Where to stand. The wound opens to his right, so that the axe has room to
  // swing and he sees right into it.
  function stance(t){
    const p=E.player,own=atan2(p.z-t.z,p.x-t.x),lean=atan2(.80,2*t.r+.40),d=hypot(.80,2*t.r+.40)
    let best=null,score=Infinity
    for(const o of [0,.3,-.3,.6,-.6,1,-1,1.5,-1.5,2.1,-2.1]){
      const s=own+o,a=s-lean,W=V(cos(a),0,sin(a))
      const k=abs(o)+(woods.free(t.x+cos(s)*d,t.z+sin(s)*d,.22)?0:3)+(woods.free(t.x+W.x*(t.r+.62),t.z+W.z*(t.r+.62),.16)?0:.9)
      if(k<score){score=k;best=W}
    }
    return best
  }
  // The first blow takes the tree out of its stand. From then on it is a
  // separate thing that can lean, fall and lie in the snow.
  function prepare(t,way){
    if(open.has(t))return open.get(t)
    const stem=climbingStem(t,world.seed),n=30,h=ground(t.x,t.z)-t.y+.46+.35*t.r
    const ring=Array.from({length:n},(_,i)=>stem(h,i/n*2*PI)),centre=V()
    for(const q of ring)centre.addScaledVector(q,1/n)
    let r=0
    for(const q of ring){q.y=centre.y;r+=hypot(q.x-centre.x,q.z-centre.z)/n}
    // How far the bark is from the centre, in every direction around the cut.
    const turns=72,low=-.12,rise=.06,table=[]
    for(let j=0;j<12;j++)for(let i=0;i<turns;i++){const q=stem(h+low+j*rise,i/turns*2*PI);table.push(hypot(q.x-centre.x,q.z-centre.z))}
    const rim=(a,y)=>{
      const u=((a/(2*PI)%1+1)%1)*turns,i=floor(u),f=u-i,v=clamp((y-low)/rise,0,10.99),j=floor(v),g=v-j,at=(i,j)=>table[j*turns+i%turns]
      return (at(i,j)*(1-f)+at(i+1,j)*f)*(1-g)+(at(i,j+1)*(1-f)+at(i+1,j+1)*f)*g
    }
    const whole=felling.extract(t,centre),stump=felling.extract(t,centre,-1,'wood')
    stump.visible=false
    for(const o of [whole,stump]){o.own.heart.value.copy(centre);scene.add(o)}
    felling.hide(t)
    const w={t,h,ring,rim,centre,r,way,whole,stump,hits:0,need:clamp(round(2.6+t.r*24),4,11),paint:freshWood(uniforms,whole.own)}
    w.whole.own.bite.value.set(way.x,way.z,1e4,roof)
    open.set(t,w)
    return w
  }
  const depth=(w,hits=w.hits)=>w.rim(atan2(w.way.z,w.way.x),0)*(1-1.46*min(1,hits/w.need))
  function carve(w){
    const edge=depth(w)
    for(const o of [w.whole,w.stump])o.own.bite.value.set(w.way.x,w.way.z,edge,roof)
    const g=notch(w.centre,w.way,w.rim,edge)
    if(w.wound){w.wound.geometry.dispose();w.wound.geometry=g}else w.wound=add(w.whole,g,w.paint)
  }
  function gate(t){
    if(t.kept)return t.kept
    if(t.signed)return 'Strom s turistickou značkou? Tak to ne ani omylem.'
    if(t.shelved)return 'Tady roste choroš. Shnilej strom by spadl na Frantu.'
    if(gap(t,E.bench)<1.6||gap(t,sign)<3)return 'Tenhle radši ne. Spadl by na někoho.'
    if(t.r>.40)return 'Na tohohle dědka by musel přijet harvestor.'
  }
  function attack(t){
    const no=gate(t)
    if(no){E.tell(no);return}
    const w=open.get(t)||prepare(t,stance(t))
    tool.begin(E.player,{at:w.centre,r:w.rim(atan2(w.way.z,w.way.x),0),W:w.way,left:()=>max(0,w.need-w.hits),reach:i=>depth(w,w.hits+i),
      level:()=>w.hits%2===1,hit:(level,b)=>chop(w,level,b),
      // Follow the middle of the crown until it lies still.
      crown(){
        const f=w.fall
        if(!f||f.t>f.curve.seconds+.55)return null
        return V(0,min(6.5,f.long*.55),0).applyQuaternion(w.whole.quaternion).add(w.whole.position)
      }})
    if(!state.axeSeen){state.axeSeen=true;E.tell(hooksTouch()?'Klepnutím popoženeš, joystickem přestaneš.':'Seká sám. Kliknutím ho popoženeš, krokem přestane.',4200)}
  }
  function chop(w,level,b){
    const {t}=w,p=E.player
    w.hits++;w.loose=.42*w.hits/w.need
    carve(w)
    E.sound('axe',b.tip,{offset:1.15*(w.hits%4),duration:1,near:2.6,rate:clamp(1.13-t.r*.8,.84,1.1)+.04*random()})
    // The level blow lifts the chip which the slanted one has cut.
    const mouth=b.tip.clone().addScaledVector(w.way,.05)
    chips.burst(mouth,w.way,{amount:level?10:5,size:level?1.25:.8,bark:w.hits<3?.7:.12,power:level?1.1:.8})
    puffs.chips(mouth,w.way,{amount:7,bark:w.hits<3?.6:.15})
    E.shakeIt(.17);E.noise(t.x,t.z,30,true);E.puffOut?.()
    w.jolt=1
    if(random()<.55)E.shower(t,p,.5)
    if(w.hits>=w.need)fell(w)
  }
  // A stem falls where the wood is missing, and that is over the wound. Of all
  // the ways past Franta it takes the widest gap between the neighbours.
  function direction(w){
    const {t,centre}=w,back=atan2(w.way.x,w.way.z)
    let best=back,score=Infinity
    for(const o of [0,.2,.42,.64,.86,1.1,1.3]){
      const dx=sin(back+o),dz=cos(back+o)
      let k=abs(o-.35)
      const test=(q,room,cost)=>{
        const ox=q.x-centre.x,oz=q.z-centre.z,f=ox*dx+oz*dz,side=abs(ox*dz-oz*dx)
        if(f>.3&&f<t.h*.95&&side<room)k+=cost*(1-side/room)*(1.25-f/t.h)
      }
      for(const q of world.trees)if(q!==t&&!q.gone)test(q,q.r+.75,1.6)
      for(const a of Object.values(people))if(!a.hidden)test(a,2.4,9)
      test(E.bench,3,9);test(E.snowman.at,1.6,6);test(sign,2.5,9)
      if(k<score){score=k;best=back+o}
    }
    return best
  }
  function fell(w,saved){
    const {t,centre,r}=w,a=saved?.a??direction(w),dir=V(sin(a),0,cos(a)),edge=depth(w)
    // It turns over the last fibres. Then the butt slides off the stump and
    // comes to lie in the snow beside it.
    const hinge=centre.clone().addScaledVector(w.way,edge),long=t.h-w.h,off=1.75*r+.14
    const lie=V(centre.x+dir.x*off,0,centre.z+dir.z*off);lie.y=ground(lie.x,lie.z)+r*.86
    const crown=['smrk','borovice'].includes(t.type)?.62:.42
    const end=restAngle(lie,dir,long,ground,u=>t.r*stemTaper(t,min(1,u))+crown*max(0,u-.35)*min(1,(1-u)*3))
    const f=w.fall={w,dir,hinge,lie,end,long,axis:V(dir.z,0,-dir.x),curve:fallCurve(t.h,end),t:0}
    // Each part keeps its own half of the notch and gets a fresh cut.
    const flat=w.ring.map(q=>{const d=(q.x-centre.x)*w.way.x+(q.z-centre.z)*w.way.z;return d>edge?q.clone().addScaledVector(w.way,edge-d):q})
    if(w.wound){w.whole.remove(w.wound);w.wound.geometry.dispose()}
    add(w.whole,slab(flat,centre,V(0,-1,0),true),w.paint);add(w.whole,notch(centre,w.way,w.rim,edge,[1]),w.paint);add(w.whole,splinters(centre,w.way,r,edge,-1),w.paint)
    add(w.stump,slab(flat,centre,up),freshStump);add(w.stump,notch(centre,w.way,w.rim,edge,[-1]),freshStump);add(w.stump,splinters(centre,w.way,r,edge,1),freshStump)
    f.shed=w.whole.own.shed.value
    w.whole.own.cut.value.w=w.stump.own.cut.value.w=centre.y;w.stump.visible=true
    t.gone=true
    if(saved){lay(f,end);rest(f);w.whole.own.shed.value=.72;return}
    falls.push(f);w.whole.own.calm.value=.5
    state.felled.push({i:t.index,a,w:[w.way.x,w.way.z]})
    f.voice=E.sound('tree-fall',centre,{offset:max(0,6.85-f.curve.seconds),near:8,fall:.75})
    E.solo('d12',true)
    // Whoever stands in the way jumps aside.
    for(const o of [...Object.values(people),...E.beasts.all]){
      if(o.hidden||o.fixed)continue
      const ox=o.x-centre.x,oz=o.z-centre.z,along=ox*dir.x+oz*dir.z,side=ox*dir.z-oz*dir.x
      if(along>-.5&&along<t.h&&abs(side)<2.6){const s=side<0?-1:1;o.go(woods.spot(o.x+dir.z*s*3.4,o.z-dir.x*s*3.4,.4),{speed:2.9})}
    }
  }
  function lay(f,a){
    const {whole,centre}=f.w,part=(a,b)=>ease((a-b[0])/(b[1]-b[0]))
    whole.quaternion.setFromAxisAngle(f.axis,a)
    whole.position.copy(centre).sub(f.hinge).applyQuaternion(whole.quaternion).add(f.hinge)
    // First forward over the edge of the stump, then down.
    const over=part(a,[.62,1.22]),down=part(a,[.98,f.end-.02])
    whole.position.x+=(f.lie.x-whole.position.x)*over;whole.position.z+=(f.lie.z-whole.position.z)*over;whole.position.y+=(f.lie.y-whole.position.y)*down
  }
  function rest(f){
    const {t}=f.w,{lie,dir,end,long}=f,line=[]
    for(let s=.25;s<long*.86;s+=.62){
      const r=t.r*stemTaper(t,min(1,(s+f.w.h)/t.h)),q={x:lie.x+dir.x*s*sin(end),y:lie.y+s*cos(end),z:lie.z+dir.z*s*sin(end),r}
      if(r<.075)break
      line.push(q);E.place(q,r+.02,{low:true,h:.8,y:q.y-.5})
    }
    trunks.push({line,dir})
    f.w.whole.own.calm.value=.12
  }
  function falling(dt){
    for(let i=falls.length-1;i>=0;i--){
      const f=falls[i],p=E.player,{t,centre}=f.w
      f.t+=dt;f.voice?.follow(p,centre)
      const over=f.t-f.curve.seconds
      lay(f,over<0?f.curve.at(f.t):f.end-.028*Math.exp(-over*3.4)*abs(sin(over*8.5)))
      if(over>=0&&!f.landed){
        f.landed=true
        const {dir,lie:hinge,end}=f
        for(let s=.3;s<f.long;s+=.55){
          const x=hinge.x+dir.x*s*sin(end),z=hinge.z+dir.z*s*sin(end),wide=.4+1.1*(s/f.long)*(1-s/f.long)*3
          puffs.puff({x:x+(random()-.5)*wide,y:ground(x,z)+.12,z:z+(random()-.5)*wide},{amount:.9,speed:1.9,up:1.5,size:.26,life:1.7})
          tracks.stamp(x+(random()-.5)*.3,z+(random()-.5)*.3,atan2(dir.x,dir.z),'drag',.9)
        }
        const ox=p.x-hinge.x,oz=p.z-hinge.z,along=ox*dir.x+oz*dir.z,side=abs(ox*dir.z-oz*dir.x),d=hypot(ox,oz)
        E.shakeIt(clamp(1.5-d/19,.15,1.4));E.noise(centre.x,centre.z,80,true)
        // Whoever has not made it far enough is swept off his feet by the crown.
        for(const o of Object.values(people)){
          if(o.hidden||o.dead||o.fixed||o.down)continue
          const u=o.x-hinge.x,v=o.z-hinge.z,far=u*dir.x+v*dir.z,wide=u*dir.z-v*dir.x
          if(far>f.long*.3&&far<f.long+.4&&abs(wide)<1.7)E.mood?.deed('shoved',{who:o.name,power:1,dir:{x:dir.x*.5+dir.z*(wide<0?-1:1),z:dir.z*.5-dir.x*(wide<0?-1:1)}})
        }
        if(along>.3&&along<f.long*.9&&side<.55)E.knock(1,{x:p.x-dir.z,z:p.z+dir.x})
        else E.after(1.5,()=>E.solo('d64'))
        rest(f);state.wood+=2+round(t.r*9)
        E.after(.12,()=>felling.rebake(0));E.after(.30,()=>felling.rebake(1))
        E.tell('Máš dřevo na oheň. Založíš ho klávesou O.',4200);E.changed()
      }
      // The snow comes off with the wind of the fall and with the impact.
      const shed=over<0?f.shed+.22*(f.t/f.curve.seconds)**3:min(.80,f.shed+.22+over*1.5)
      f.w.whole.own.shed.value=max(f.w.whole.own.shed.value,shed)
      if(over<0&&f.t>f.curve.seconds*.45&&random()<dt*26){
        const s=(.45+.5*random())*f.long,a=f.curve.at(f.t),wide=1.3*random()
        puffs.puff({x:f.hinge.x+f.dir.x*s*sin(a)+f.dir.z*wide,y:f.hinge.y+s*cos(a),z:f.hinge.z+f.dir.z*s*sin(a)-f.dir.x*wide},{amount:.45,speed:.7,up:-.2,size:.2,life:1.4})
      }
      if(over>2.2)falls.splice(i,1)
    }
    for(const w of open.values()){
      if(w.whole&&w.loose)w.whole.own.shed.value+=max(0,w.loose-w.whole.own.shed.value)*min(1,dt*4)
      if(!w.t||!(w.jolt>0))continue
      w.jolt=max(0,w.jolt-dt*2.4)
      if(!w.t.gone)w.whole.quaternion.setFromAxisAngle(V(w.way.z,0,-w.way.x),-.0055*w.jolt*sin(w.jolt*22))
    }
  }

  // --- The little tree for Božka -----------------------------------------------
  // One hand holds the thin stem, the other one chops it off just above the snow.
  const gripPose=new T.Quaternion().setFromEuler(new T.Euler(.08,.25,-.16,'YZX'))
  function attackSmall(c){
    const p=E.player
    let w=open.get(c)
    if(!w){
      w={c,hits:0,need:c.s>2.1?4:3};Object.assign(w,uproot(c))
      const a=atan2(p.z-c.z,p.x-c.x)-atan2(.66,.40),y=E.surface(c.x,c.z)+.085,cut=section(w.stump,y)
      w.way=V(cos(a),0,sin(a));w.centre=cut.centre;w.r=cut.r;w.y=y;w.paint=freshWood(uniforms,w.whole.own)
      for(const o of [w.whole,w.stump])o.own.heart.value.copy(cut.centre)
      open.set(c,w)
    }
    const reach=hits=>w.r*(1.04-2*min(1,hits/w.need)),turn=new T.Quaternion(),hold=V()
    tool.begin(p,{at:w.centre,r:w.r,W:w.way,left:()=>max(0,w.need-w.hits),reach:i=>reach(w.hits+i),level:()=>false,slant:.52,lead:.30,out:w.r+.40,off:.66,high:.50,zoom:1.34,
      hit:(level,b)=>nip(w,b,reach),
      helper(gear,k){
        const yaw=atan2(w.centre.x-p.x,p.z-w.centre.z),u=ease(k)
        gear.left.quaternion.copy(gripPose);gear.grip(w.r*1000-.7+(1-u)*18,1-u,0,.12,0)
        turn.setFromAxisAngle(up,-yaw)
        hold.set(-.34*(1-u)+.004,-.16*(1-u),.10*(1-u)).applyQuaternion(turn)
        gear.left.position.copy(w.centre).add(hold);gear.left.position.y+=.235;gear.left.quaternion.premultiply(turn)
      }})
  }
  function nip(w,b,reach){
    const {c}=w,at=b.tip,y=w.y
    w.lean=atan2(w.way.x,w.way.z)
    w.hits++;w.jolt=1;w.loose=.62*w.hits/w.need
    E.sound('axe',at,{offset:1.15*(w.hits%4),duration:.9,near:2.4,rate:1.22})
    chips.burst(at,w.way,{amount:5,size:.55,bark:.4,power:.7})
    puffs.chips(at,w.way,{amount:5,bark:.3});puffs.puff({x:c.x,y:y+c.s*.45,z:c.z},{amount:1.3,speed:.6,up:-.1,size:.10})
    E.shakeIt(.10);E.noise(c.x,c.z,17,true)
    if(w.hits<w.need){
      const edge=reach(w.hits)
      for(const o of [w.whole,w.stump])o.own.bite.value.set(w.way.x,w.way.z,edge,roof)
      const g=notch(w.centre,w.way,()=>w.r*1.02,edge,[-1,1],8)
      if(w.wound){w.wound.geometry.dispose();w.wound.geometry=g}else w.wound=add(w.whole,g,w.paint)
      return
    }
    if(w.wound)w.whole.remove(w.wound)
    for(const o of [w.whole,w.stump])o.own.bite.value.z=1e4
    c.gone=true
    sever(w,y)
    if(!state.tree){
      state.tree='cut';state.cut.push(conifers.indexOf(c))
      E.after(.9,()=>carry(w.whole,c.s));w.tip=.01
      E.after(1.1,()=>E.solo('d13',true));E.changed()
    }else{w.tip=.01;state.wood+=1;E.tell('Jeden stromek už mám. Tenhle bude na podpal.')}
  }
  function uproot(c){
    const foot=V(c.x,elevation(c.x,c.z),c.z),whole=felling.extract(c,foot),stump=felling.extract(c,foot,-1,'wood')
    stump.visible=false;scene.add(whole,stump);felling.hide(c)
    return {foot,whole,stump}
  }
  function sever({whole,stump},y){
    const {centre,ring}=section(stump,y)
    whole.own.cut.value.w=stump.own.cut.value.w=y;stump.visible=true
    add(stump,slab(ring,centre,up),freshStump);add(whole,slab(ring,centre,V(0,-1,0),true),freshWood(uniforms,whole.own))
  }
  function tipping(dt){
    for(const w of open.values()){
      if(!w.c||!w.whole)continue
      if(w.jolt>0){w.jolt=max(0,w.jolt-dt*2.2);if(!w.tip)w.whole.quaternion.setFromAxisAngle(V(cos(w.lean),0,-sin(w.lean)),.05*w.jolt*sin(w.jolt*17))}
      if(w.tip&&w.whole!==carried?.timber&&w.tip<1.5){
        w.tip=min(1.5,w.tip+dt*(.3+w.tip*3.4))
        w.whole.quaternion.setFromAxisAngle(V(cos(w.lean),0,-sin(w.lean)),w.tip)
        w.whole.position.y=w.foot.y+.14*ease(w.tip/1.5)
        if(w.tip===1.5)puffs.puff({x:w.c.x+sin(w.lean)*w.c.s*.6,y:ground(w.c.x,w.c.z)+.1,z:w.c.z+cos(w.lean)*w.c.s*.6},{amount:1.6,speed:1,size:.14})
      }
    }
  }
  // It follows him by the butt, the top draws a groove in the snow.
  function carry(timber,long=1.45){
    const p=E.player
    carried={timber,long,tail:{x:p.x-sin(p.yaw)*long,z:p.z+cos(p.yaw)*long},grab:0,stamp:0}
    timber.visible=true
  }
  function drag(dt){
    if(!carried)return
    const p=E.player,s=sin(p.yaw),c=cos(p.yaw),{timber,long,tail}=carried
    if(climb||vault||seat)return
    carried.grab=min(1,carried.grab+dt*1.6)
    timber.own.shed.value+=max(0,.70-timber.own.shed.value)*min(1,dt*.8)
    const butt=V(p.x-c*.36+s*.10,0,p.z-s*.36-c*.10)
    let dx=tail.x-butt.x,dz=tail.z-butt.z,d=hypot(dx,dz)||1
    const reach=long*.93
    if(d>reach||d<reach*.55){tail.x=butt.x+dx/d*clamp(d,reach*.55,reach);tail.z=butt.z+dz/d*clamp(d,reach*.55,reach);dx=tail.x-butt.x;dz=tail.z-butt.z;d=hypot(dx,dz)||1}
    butt.y=ground(butt.x,butt.z)+(p.low?.34:.60)+.012*sin(clock*6.1)*min(1,p.pace/2)
    const way=V(dx,ground(tail.x,tail.z)+.20-butt.y,dz).normalize(),q=new T.Quaternion().setFromUnitVectors(up,way),k=ease(carried.grab)
    timber.quaternion.slerp(q,k<1?k*.35:1);timber.position.lerp(butt.addScaledVector(way,-.24),k<1?k*.35:1)
    const moved=hypot(tail.x-(carried.sx??1e9),tail.z-(carried.sz??1e9))
    if(moved>.16){tracks.stamp(tail.x-dx/d*.25,tail.z-dz/d*.25,atan2(dx,dz),'drag',.55);carried.sx=tail.x;carried.sz=tail.z}
  }

  // --- The axe itself ------------------------------------------------------------
  function strike(){
    if(tool.act){tool.hurry();return true}
    if(!state.axeOut||tool.swinging||climb||seat||drink||kneel>0||vault)return !!state.axeOut
    for(const a of [...Object.values(people),...E.beasts.all])if(!a.hidden&&front(a,2.3,.8)<2.3){
      E.tell('Franta je protiva, ale sekerou se na nikoho nemíří.');return true
    }
    const big=trunkAhead(1.9),small=sproutAhead(1.9)
    if(big&&(!small||big.d<small.d))attack(big.tree)
    else if(small)attackSmall(small.sprout)
    else tool.miss()
    return true
  }

  // --- Up a tree --------------------------------------------------------------------
  function mount(t){
    const p=E.player
    climb=p.climb={t,stem:climbingStem(t,world.seed),h:p.y-t.y,a:atan2(p.z-t.z,p.x-t.x),v:0,phase:0,
      top:min(t.h*.55,9.5),from:V(p.x,p.y,p.z),in:0,scrape:0}
    if(state.axeOut)state.axeOut=false
    effect('climb',{offset:.3,duration:1.1,gain:.9});E.after(1.6,()=>E.solo('d17'))
    E.tell(hooksTouch()?'Joystickem lezeš, tlačítkem sjedeš dolů.':'W a S lezeš, A a D obcházíš kmen, E sjedeš dolů.',3600)
    puffs.puff({x:t.x,y:p.y+.4,z:t.z},{amount:1,speed:.5,up:-.3})
  }
  const hooksTouch=()=>matchMedia('(pointer:coarse)').matches
  function dismount(){
    const p=E.player
    puffs.puff({x:p.x,y:ground(p.x,p.z)+.1,z:p.z},{amount:1.2,speed:1})
    for(const k of [-1,1])tracks.stamp(p.x+.11*k*cos(p.yaw),p.z+.11*k*sin(p.yaw),PI-p.yaw-.14*k,'gumboot',1,-k);effect('step-snow',{offset:.4,duration:.6,gain:1});climb=p.climb=null
  }
  function climbing(p,input,dt){
    const c=climb,feet=ground(p.x,p.z)
    c.in=min(1,c.in+dt*2.6)
    const want=c.slide?-3.3:clamp(input.forward,-1,1)*(input.forward<0?1.35:.95)
    // Hand over hand: every reach pulls him up a little and lets go.
    c.phase+=dt*abs(c.v)*4.1
    const pull=c.slide?1:.45+.75*max(0,sin(c.phase))
    c.v+=(want*pull-c.v)*min(1,dt*(c.slide?4:9))
    c.h=min(c.top,c.h+c.v*dt)
    if(c.h>=c.top-.01&&input.forward>0&&!c.told){c.told=true;E.tell('Výš už to nejde. Ale ten klid!',2600)}
    const r=c.t.r*stemTaper(c.t,c.h/c.t.h)
    c.a+=clamp(input.side,-1,1)*dt*.72/max(.35,r+.3)
    const q=c.stem(max(.1,c.h-.12),c.a),out=.40
    const at=V(q.x+cos(c.a)*out,c.t.y+c.h,q.z+sin(c.a)*out)
    at.lerpVectors(c.from,at,ease(c.in))
    p.x=at.x;p.y=at.y+.012*sin(c.phase*2)*min(1,abs(c.v)*2);p.z=at.z
    view.climb=.018*sin(c.phase)*min(1,abs(c.v)*1.5)
    c.scrape+=abs(c.v)*dt
    if(c.scrape>.62){
      c.scrape=0;effect('climb',{offset:.4+4*random(),duration:.75,gain:c.slide?1:.75,rate:c.slide?1.25:1})
      const s=c.stem(max(.1,c.h-.9),c.a)
      puffs.chips(s,V(cos(c.a)*.3,0,sin(c.a)*.3),{amount:2,bark:1})
      if(random()<.6)puffs.puff({x:s.x,y:c.t.y+c.h+.6,z:s.z},{amount:.5,speed:.4,up:-.6,size:.09})
      if(c.h>3&&random()<.22)E.shower(c.t,p,.6)
    }
    if(state.tipsy>.72&&c.h>2.4&&random()<dt*.10){E.tell('Slivovice a výšky. To nejde dohromady.');E.knock(1)}
    if(c.v<0&&p.y<feet+1.36)dismount()
  }

  // --- A snowball ----------------------------------------------------------------------
  // The ball that is meant to fly waits until it has been packed and swung.
  const lookOf=p=>new T.Quaternion().setFromEuler(new T.Euler(p.pitch,-p.yaw,0,'YXZ'))
  let ball=null
  function wave(){
    const b=E.balls.flying.at(-1)
    if(!b||b.owner!==null||b.t>0)return
    if(ball)hurl()
    if(drink||kneel>0||deed||thrust)return
    E.balls.flying.pop()
    ball={b,t:0,way:b.v.clone().applyQuaternion(lookOf(E.player).invert()),draw(camera){
      if(!ball?.b)return
      const {mesh}=ball.b,u=ease(ball.t/.30)
      mesh.position.copy(rightHand.at).lerp(leftHand.at,ball.t<.32?.5:0).applyQuaternion(camera.quaternion).add(camera.position)
      mesh.scale.setScalar(.72+.28*u);mesh.rotation.set(ball.t*5,ball.t*3,0)
    }}
    start(ball)
  }
  function hurl(){
    const {b,way}=ball
    if(!b)return
    b.mesh.scale.setScalar(1);b.mesh.position.copy(toWorld(rightHand.at.clone()));b.v.copy(way).applyQuaternion(lookOf(E.player));b.t=0
    E.balls.flying.push(b);ball.b=null
  }
  function throwing(dt){
    if(!ball)return
    const t=ball.t+=dt,press=t<.34?.010*abs(sin(t*18)):0
    grips.pack.p.x=.004+press;grips.packLeft.p.x=-.004-press
    rightHand.move(t<.33?grips.pack:t<.46?grips.wind:t<.60?grips.fling:t<.74?grips.after:grips.low,t<.33?20:t<.46?22:t<.60?40:t<.74?16:10,dt)
    leftHand.move(t<.33?grips.packLeft:grips.lowLeft,t<.33?20:14,dt)
    if(t<.34&&random()<dt*60)puffs.emit('clump',toWorld(V(.05*(random()-.5),-.19,-.40)),V((random()-.5)*.5,-.1,(random()-.5)*.5),{size:.004+.006*random(),life:.7})
    if(t>=.545)hurl()
    if(t>1.0)ball=gesture=null
  }

  // --- A seat, a sip, a leak and a fire ------------------------------------------------
  function places(){
    const p=E.player,list=[]
    if(!E.bench.taken){const b=E.bench,k=.55,q={x:b.x+cos(b.yaw)*k,z:b.z-sin(b.yaw)*k};list.push({...q,y:ground(q.x,q.z)+.44,yaw:PI-b.yaw,label:'Přisednout'})}
    for(const {line,dir} of trunks)for(const q of line){
      const top=q.y+q.r-ground(q.x,q.z)
      if(gap(q,p)<1.25&&top>.22&&top<.95)list.push({x:q.x,z:q.z,y:q.y+q.r,yaw:p.yaw+PI,label:'Sednout si na kmen'})
    }
    return list.map(q=>({...q,d:front(q,1.45,.5)})).filter(q=>q.d<1.45).sort((a,b)=>a.d-b.d)
  }
  function sit(q){
    const p=E.player
    seat={...q,in:0,from:V(p.x,p.y,p.z),yaw0:p.yaw}
    E.after(1.1,()=>E.solo('d18'));puffs.puff({x:q.x,y:q.y,z:q.z},{amount:.8,speed:.6})
    effect('thud',{gain:.35})
  }
  function relieve(){
    if(pee||climb||seat||kneel>0)return
    const p=E.player
    if((state.bladder??1)<1){E.tell('Teď se nechce. Zkus to po slivovici.');return}
    const seen=Object.values(people).some(a=>!a.hidden&&gap(a,p)<10)
    pee={t:0,voice:E.sound('pee',p,{offset:.05,duration:4.2,rate:.92,near:3})};state.bladder=0
    water.begin(p,p.x+sin(p.yaw)*1.25,p.z-cos(p.yaw)*1.25)
    if(seen)E.after(3.2,()=>E.mood?.event('pee',9))
    E.after(seen?1:1.5,()=>E.solo(seen?'d70':'d16',seen))
  }
  // It starts at once, runs dry and comes back in three weaker spurts.
  const water=leak(root,uniforms,{surface:E.surface,ground,tracks,puffs}),spurts=[[3.62,.80,.12],[4.02,.62,.10],[4.38,.42,.08]]
  const from_=V(),jet=V()
  function leaking(dt){
    const p=E.player,t=pee?pee.t+=dt:9
    let flow=min(1,t*3.4)*ease((3.35-t)/.75)*(.94+.06*sin(t*6.1))
    for(const [at,k,w] of spurts)flow=max(flow,k*Math.exp(-(((t-at)/w)**2)))
    if(flow<.03)flow=0
    // The aim wanders a little. Whoever turns his head can write with it.
    const a=p.yaw+.036*sin(t*1.9)+.022*sin(t*4.4+1),v=(1.35+1.05*flow)*(1+.05*sin(t*2.7+.5)),s=sin(a),c=cos(a)
    from_.set(p.x+sin(p.yaw)*.13,ground(p.x,p.z)+.80,p.z-cos(p.yaw)*.13);jet.set(s*v,.20+.55*flow+.05*sin(t*3.3),-c*v)
    water.step(dt,p,from_,jet,flow)
    if(!pee)return
    pee.voice?.follow(p,p,flow)
    if(flow>.5)E.mood?.leaked({x:p.x+s*(.2+1.05*flow),z:p.z-c*(.2+1.05*flow)})
    if(t<1.5)p.pitch+=(-.66-p.pitch)*min(1,dt*2.4)
    if(t>4.7)pee=null
  }
  function toast(){
    if(gesture||climb||kneel>0||pee)return
    if((state.flask??=6)<=0){E.tell('Placatka je prázdná. Karel má v pytli rum.');return}
    drink={t:0,left:state.flask--,off:0,draw:pourOut};state.bladder=1;start(drink)
  }
  // The cork comes out, the neck goes to the lips, the head back. The sound of
  // the bottle pops a quarter of a second after it starts and gulps at 1.9.
  const slosh=V(),speed=V(),last=V(),was=V(),middle=V(),Y=V()
  function drinking(dt){
    if(!drink)return
    const d=drink,before=d.t,t=d.t+=dt,at=s=>before<s&&t>=s
    if(at(.55))E.sip()
    // He breathes out what the slivovice left of him.
    if(t>3.25&&t<3.75&&random()<dt*22){const p=E.player,s=sin(p.yaw),c=cos(p.yaw);puffs.emit('breath',{x:p.x+s*.42,y:p.y-.14,z:p.z-c*.42},{x:s*(1.1+.5*random()),y:.06,z:-c*(1.1+.5*random())},{size:.07,life:1.4,alpha:1.7})}
    if(at(3.05)&&!state.told.includes('d14'))E.after(.4,()=>E.solo('d14'))
    d.head=ease((t-1.35)/.65)*ease((3.02-t)/.55)*(.90+.10*max(0,sin((t-2.3)*7.5)))
    grips.cork.p.copy(rightHand.now.p).addScaledVector(Y.set(0,1,0).applyQuaternion(rightHand.held),flaskMouth+.004-hold)
    rightHand.move(t<1.0?grips.show:t<2.92?grips.lips:t<3.95?grips.show:grips.low,t<1.0?11:t<2.92?9:t<3.95?9:8,dt)
    leftHand.move(t<.18?grips.lowLeft:t<.80?grips.cork:t<1.15?grips.corkOff:t<3.18?grips.lowLeft:t<3.78?grips.cork:grips.lowLeft,t>.80&&t<1.15?17:t<.80?13:9,dt)
    d.off=clamp(d.off+(t>.80&&t<3.70?1:-1)*dt*12,0,1)
    d.fill=(d.left-ease((t-1.9)/.8))/6*.92
    // What is inside lags behind the glass.
    if(dt>0){
      speed.copy(middle).sub(last).divideScalar(dt);last.copy(middle)
      const a=was.sub(speed).divideScalar(-dt);a.y=0;a.clampLength(0,9)
      d.vx=(d.vx||0)+(196*(a.x/9.8-slosh.x)-3.2*(d.vx||0))*dt;d.vz=(d.vz||0)+(196*(a.z/9.8-slosh.z)-3.2*(d.vz||0))*dt
      slosh.x=clamp(slosh.x+d.vx*dt,-.6,.6);slosh.z=clamp(slosh.z+d.vz*dt,-.6,.6);was.copy(speed)
    }
    if(t>4.35)drink=gesture=null
  }
  const axes=[V(),V(),V()],level=V()
  function pourOut(camera){
    const {t,off,fill}=drink,q=rightHand.held,{at}=rightHand
    axes.forEach((v,i)=>v.set(+(i===0),+(i===1),+(i===2)).applyQuaternion(q))
    for(const m of [liquor,glass]){m.visible=true;m.quaternion.copy(q);m.position.copy(at).addScaledVector(axes[1],-hold)}
    cork.visible=true
    cork.quaternion.copy(q).slerp(leftHand.held,off);cork.position.copy(at).addScaledVector(axes[1],flaskMouth+.001-hold).lerp(leftHand.at,off)
    // The surface stays level in the forest, whatever the hand does.
    middle.copy(at).addScaledVector(axes[1],.062-hold).applyQuaternion(camera.quaternion).add(camera.position)
    level.set(slosh.x,1,slosh.z).normalize()
    let reach=0
    for(const [i,r] of [.036,.060,.0135].entries())reach+=r*abs(level.dot(axes[i].applyQuaternion(camera.quaternion)))
    spirit.level.value.set(level.x,level.y,level.z,level.dot(middle)+reach*(2*fill-1)*.94)
    // One drop runs from the lip down to the tape.
    const u=clamp((t-2.95)/1.05,0,1)
    spirit.trickle.value.set(.149-.049*(u+.05*sin(u*19)),t>2.85?1:0)
  }
  // He kneels down to it, lays logs, then twigs, strikes a match and shields
  // it with his palm until they catch.
  const props=kindling(),[logs,twigs,box,match]=['logs','twigs','box','match'].map(k=>{
    const m=new T.Mesh(props[k],cloths);m.frustumCulled=false;m.raycast=()=>{};m.visible=false;gear.root.add(m);return m
  })
  const flicker=spark(uniforms);gear.root.add(flicker)
  let hearth=null
  function kindle(){
    const p=E.player
    if(gesture||climb||seat||kneel>0||pee)return
    const old=state.fire&&gap(state.fire,p)<3.4&&state.fire
    if(!state.wood){old?E.tell('Dřevo došlo. Skácej další strom.'):E.tell('Na oheň potřebuješ dřevo. Vem sekeru klávesou X a skácej strom.',4200);return}
    if(!old){
      let q=null
      for(const d of [1.9,2.3,1.6])for(const a of [0,.2,-.2,.4,-.4,.65,-.65,.9,-.9]){
        const at={x:p.x+sin(p.yaw+a)*d,z:p.z-cos(p.yaw+a)*d}
        if(!q&&woods.free(at.x,at.z,.62)&&!E.barriers.some(b=>b.living&&!b.gone&&gap(b,at)<.9))q=at
      }
      if(!q){E.tell('Tady je na oheň moc těsno.');return}
      state.fire={x:q.x,z:q.z,left:460};hollow(q);fire.at(q.x,ground(q.x,q.z)-.02,q.z);fire.lay(0)
      if(E.hearth){E.hearth.x=q.x;E.hearth.z=q.z;woods.remove(E.hearth);woods.add(E.hearth)}else E.hearth=E.place(q,.42)
    }
    state.wood--;kneel=old&&fire.lit?1.5:5.3
    hearth={t:0,feed:!!old&&fire.lit,from:clamp(gap(state.fire,p),1.75,2.2),draw:lighting_};start(hearth)
    if(hearth.feed)E.tell('Přiložil jsi. Dřeva zbývá '+state.wood+'.')
  }
  // Snow is scraped away down to where a foot would stand.
  function hollow(q){for(const [x,z,a,kind,deep] of [[.13,-.04,.6,'drag',.75],[-.13,.05,-.5,'drag',.75],[0,-.02,PI,'sit',1],[0,.02,0,'sit',1]])tracks.stamp(q.x+x,q.z+z,a,kind,deep)}
  if(state.fire)hollow(state.fire)
  function laying(dt){
    if(!hearth)return
    const d=hearth,p=E.player,q=state.fire,before=d.t,t=d.t+=dt,at=s=>before<s&&t>=s,end=d.feed?1.5:5.3
    const dx=p.x-q.x,dz=p.z-q.z,l=hypot(dx,dz)||1,go=((t<end-.35?1.16:d.from)-l)*min(1,dt*(t<end-.35?3.6:2.6)),y=ground(q.x,q.z)
    p.x+=dx/l*go;p.z+=dz/l*go
    const off=atan2(-dx,dz)-p.yaw,turn=atan2(sin(off),cos(off))
    p.yaw+=turn*min(1,dt*5);p.pitch+=(atan2(y+(t<end-.35?.20:.42)-p.y-(view.sink||0),l)-p.pitch)*min(1,dt*4)
    const crumbs=n=>{for(let i=0;i<n;i++)puffs.emit('snow',{x:q.x+(random()-.5)*.5,y:y+.10,z:q.z+(random()-.5)*.5},{x:(random()-.5)*.9,y:.5*random(),z:(random()-.5)*.9},{size:.05+.05*random(),life:.7})}
    if(d.feed){
      rightHand.move(t<.38?grips.log:t<.80?grips.toss:grips.low,t<.38?11:t<.80?10:9,dt);leftHand.move(grips.lowLeft,9,dt)
      if(at(.74)){
        fire.feed(260)
        for(let i=0;i<34;i++)puffs.emit('spark',{x:q.x+(random()-.5)*.3,y:y+.3,z:q.z+(random()-.5)*.3},{x:(random()-.5)*.9,y:1+1.6*random(),z:(random()-.5)*.9},{size:.010+.012*random(),life:1+random()})
      }
    }else{
      const r=rightHand,h=leftHand,g=grips
      if(at(.35))crumbs(12)
      if(at(.92)){fire.lay(1);crumbs(9)}
      if(at(1.92))fire.lay(2)
      if(at(2.62))effect('match',{gain:.9})
      if(at(3.42)){fire.light(460);if(!state.told.includes('d67'))E.after(2.2,()=>E.solo('d67'));E.changed()}
      r.move(t<.50?g.carry:t<1.0?g.lay:t<1.20?g.low:t<1.58?g.twigs:t<2.02?g.poke:t<2.12?g.low:t<2.66?g.match:t<2.86?g.strike:t<3.08?g.bring:t<3.62?g.touch:g.low,t<1.2?10:t<2.12?12:t<2.66?11:t<2.86?26:t<3.8?8:9,dt)
      h.move(t<.50?g.carryLeft:t<1.0?g.layLeft:t<2.05?g.lowLeft:t<2.94?g.box:t<3.12?g.shield:t<3.70?g.shieldFar:g.lowLeft,t<2.05?10:t<2.94?11:9,dt)
    }
    // A match lights up his hands and the nearest snow.
    d.burn=d.feed||t<2.76||t>3.72?0:ease((t-2.76)/.12)*(1-ease((t-3.52)/.2))*(1+1.2*Math.exp(-(((t-2.86)/.1)**2)))
    if(!d.burn)fire.torch.w=0
    if(t>end){fire.torch.w=0;hearth=gesture=null}
  }
  const way_=V()
  function lighting_(camera){
    const {t,feed,burn}=hearth
    const hold=(m,hand,on,axis=0)=>{
      m.visible=on
      if(!on)return
      m.quaternion.copy(hand.held);m.position.copy(hand.at)
      if(axis)m.quaternion.multiply(tilt.setFromUnitVectors(Y.set(0,1,0),way_.set(axis,.18,0).normalize()))
    }
    if(feed){hold(logs,rightHand,t<.74);return}
    hold(twigs,rightHand,t>1.1&&t<1.94);hold(box,leftHand,t>2.05&&t<3.1);hold(match,rightHand,t>2.05&&t<3.66,-1)
    logs.visible=t<.92
    if(logs.visible){
      way_.copy(rightHand.at).sub(leftHand.at).normalize()
      logs.position.copy(rightHand.at).add(leftHand.at).multiplyScalar(.5);logs.quaternion.setFromUnitVectors(Y.set(0,1,0),way_)
    }
    flicker.visible=burn>0
    if(burn>0){
      flicker.position.copy(way_.set(0,.031,0).applyQuaternion(match.quaternion)).add(match.position);flicker.material.uniforms.size.value=burn
      way_.copy(flicker.position);way_.y+=.02;toWorld(way_);fire.torch.set(way_.x,way_.y,way_.z,.085*(.12+.88*uniforms.dusk.value)*min(1.6,burn)*(.9+.1*sin(clock*31)))
    }
  }
  const tilt=new T.Quaternion()
  const lampOn=()=>{state.lamp=!state.lamp;if(state.lamp&&uniforms.dusk.value<.3)E.tell('Čelovka svítí. Pořádně ji oceníš, až se setmí.',2600)}

  // --- What the rest of the evening asks for ----------------------------------------------
  // Returns true whenever the feet are not free to walk.
  function control(p,input,dt){
    const wants=input.forward||input.side
    if(tool.act)return tool.drive(p,input,dt)
    if(climb){climbing(p,input,dt);return true}
    if(vault){
      vault.t=min(1,vault.t+dt*1.25);const k=ease(vault.t)
      p.x=vault.from.x+(vault.to.x-vault.from.x)*k;p.z=vault.from.z+(vault.to.z-vault.from.z)*k
      p.y+=(ground(p.x,p.z)+1.32+(vault.high)*sin(k*PI)-p.y)*min(1,dt*14)
      if(vault.t>=1){vault=null;effect('step-snow',{offset:.4,duration:.6})}
      return true
    }
    if(seat){
      seat.in=min(1,seat.in+dt*1.6)
      if(wants&&seat.in===1){
        const q={x:seat.x+sin(p.yaw)*.75,z:seat.z-cos(p.yaw)*.75}
        const free=woods.free(q.x,q.z,.2)?q:{x:seat.from.x,z:seat.from.z}
        p.x=free.x;p.z=free.z;seat=null;return true
      }
      const at=V().lerpVectors(seat.from,V(seat.x,seat.y+.74,seat.z),ease(seat.in))
      p.x=at.x;p.y=at.y;p.z=at.z
      return true
    }
    if(kneel>0||pee||deed&&deed.t<deed.leave+.2){return true}
    // Pushing against a lying trunk for a moment means stepping over it.
    if(input.forward>.3){
      const s=sin(p.yaw),c=cos(p.yaw),hit=E.barriers.find(b=>b.low&&front(b,b.r+.42,.55)<Infinity)
      push=hit?push+dt:0
      if(push>.28){
        push=0
        const q={x:hit.x+s*(hit.r+.55),z:hit.z-c*(hit.r+.55)}
        if(woods.free(q.x,q.z,.16)||woods.near(q.x,q.z).every(o=>o.gone||o.low||gap(o,q)>(o.r||.14)+.2)){vault={t:0,from:{x:p.x,z:p.z},to:q,high:min(.6,.25+hit.r)};return true}
      }
    }else push=0
    return false
  }
  function offer(){
    if(tool.act){
      const n=tool.act.phase==='watch'?0:tool.act.job.left()
      return n?{first:true,label:'Ještě '+n+(n===1?' rána':n<5?' rány':' ran'),run:()=>tool.hurry()}:null
    }
    if(climb)return {first:true,label:climb.slide?'Brzdit':'Sjet dolů',run(){climb.slide=!climb.slide}}
    if(seat)return {first:true,label:'Vstát',run(){const p=E.player;p.x=seat.from.x;p.z=seat.from.z;seat=null}}
    if(pee||kneel>0||tool.swinging||drink||deed)return null
    const big=trunkAhead(state.axeOut?1.7:.85),small=sproutAhead(1.8)
    if(state.axeOut){
      if(small&&!(big&&big.d<small.d))return {d:small.d,label:state.tree?'Useknout smrček':'Useknout stromek pro babku',run:strike}
      if(big)return {d:big.d,label:'Kácet strom',run:strike}
    }
    const [place]=places()
    if(place)return {d:place.d,label:place.label,run:()=>sit(place)}
    if(small&&!state.tree)return {d:small.d+.4,label:'Vzít sekeru na stromek',run:()=>use('axe')}
    if(big&&big.tree.r>.085&&big.tree.r<.55&&big.tree.h>6&&!big.tree.growth?.broken)return {d:big.d+.5,label:'Vylézt na strom',run:()=>mount(big.tree)}
    return null
  }
  function use(id){
    if(deed)return
    if(tool.act){if(id==='axe')tool.leave(E.player);return}
    if(id==='axe'){
      if(climb||drink)return
      state.axeOut=!state.axeOut
      if(state.axeOut&&!state.axeTold){state.axeTold=true;E.tell('Sekeru máš. Sekneš levým tlačítkem nebo E.',3600)}
    }else if(id==='drink')toast()
    else if(id==='fire')kindle()
    else if(id==='lamp')lampOn()
    else if(id==='pee')relieve()
    E.changed()
  }
  function step(dt){
    clock+=dt;kneel=max(0,kneel-dt)
    tool.update(dt,state.axeOut&&!climb&&!gesture);chips.update(dt);falling(dt);tipping(dt);drag(dt);drinking(dt);reaching(dt);thrusting(dt);throwing(dt);laying(dt);leaking(dt)
    lamp+=((state.lamp?1:0)-lamp)*min(1,dt*9)
    E.camera.getWorldDirection(look)
    uniforms.lamp.value.set(look.x,look.y,look.z,lamp)
    view.sink=(view.sink||0)+((kneel>0?-.52:deed&&deed.t<deed.leave+.5?-deed.low:0)-(view.sink||0))*min(1,dt*5)
    view.gulp=drink?Math.asin(drink.head)/PI:0
    if(!climb)view.climb=0
  }
  const look=V()
  // Trees cut on an earlier visit are already lying where they fell.
  for(const {i,a,w} of state.felled){
    const t=world.trees.find(t=>t.index===i)
    if(!t)continue
    const c=prepare(t,V(w[0],0,w[1]));c.hits=c.need;fell(c,{a})
  }
  for(const [n,i] of state.cut.entries()){
    const c=conifers[i]
    if(!c)continue
    c.gone=true
    const w=uproot(c)
    sever(w,ground(c.x,c.z)+.10)
    if(state.tree==='cut'&&n===state.cut.length-1)carry(w.whole,c.s);else w.whole.visible=false
  }
  if(state.tree==='gift')carry(E.present,1.45)
  return {
    reach,shove:push_,get reaching(){return !!deed},
    step,use,strike,control,offer,hands,putAway,carry,trunks,hollow,
    tool,chips,
    get busy(){return kneel>0||!!vault||tool.act?.phase==='walk'},
    get still(){return kneel>0||!!pee},kneel(s){kneel=s},swing:()=>tool.miss(),
    get seated(){return !!seat},
    wave,
    drop(){climb=E.player.climb=null;tool.halt(E.player)},
    // Somebody wants to talk to him.
    halt(){tool.halt(E.player)},
    quiet(){},
    // One of everything, so that no program is compiled in the middle of a swing.
    warm(){
      const t=world.trees.find(t=>!t.gone&&felling.has(t)),extra=[]
      if(t){
        const o=felling.extract(t,V(t.x,t.y,t.z)),paint=freshWood(uniforms,o.own)
        add(o,slab([V(1,0,0),V(0,0,1),V(-1,0,0)],V(),up),paint);scene.add(o);extra.push(o)
      }
      const leaf=conifers.find(c=>!c.gone&&felling.has(c))
      if(leaf){const o=felling.extract(leaf,V(leaf.x,0,leaf.z));scene.add(o);extra.push(o)}
      const m=add(root,slab([V(1,0,0),V(0,0,1),V(-1,0,0)],V(0,-40,0),up),freshStump)
      return {extra,done(){for(const o of extra){scene.remove(o);o.visible=false}root.remove(m)}}
    },
    dispose(){}
  }
}
