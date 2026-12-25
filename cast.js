import * as T from './vendor/three.module.min.js'
import {Figure,figureData,figureMaterial,figureSkin,contactShadow} from './figures.js'
import {axe,basket,beanie,bottle,feltHat,furHat,kerchief,rifle,ringBox,rollingPin,santaHat,scarf,wearMaterial} from './wear.js'
import {pathDist,radius} from './ecology.js'
import {soundAt} from './audio.js'
import {Lively,manners} from './gestures.js'

const {PI,sin,cos,min,max,abs,hypot,floor,ceil,round,atan2,sign,random}=Math
export const clamp=(v,l,h)=>max(l,min(h,v))
export const angle=a=>atan2(sin(a),cos(a))
export const gap=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)

// Who wears what. The gardener lends his body to two people, so their skins,
// beards and hats have to tell them apart.
const wardrobe={
  houbar:{model:'zahradnik',hat:p=>beanie(p,{main:[.16,.26,.13]}),snow:.35,rest:{glare:.35}},
  santa:{model:'zahradnik',bump:'houbar',hat:p=>santaHat(p),snow:.5,rest:{smile:.2,squint:.3}},
  hajny:{model:'hajny',hat:p=>feltHat(p),snow:.3,rest:{glare:.25}},
  bezec:{model:'bezec',hat:p=>santaHat(p,{side:-1}),snow:.05,rest:{smile:.35}},
  tomas:{model:'fousac',skin:'fousac',snow:.25,rest:{smile:.15}},
  klara:{model:'klara',female:true,hat:p=>beanie(p,{main:[.80,.74,.62],ball:[.90,.86,.78]}),snow:.25,rest:{smile:.4}},
  pani:{model:'pejskarka',skin:'pejskarka',female:true,hat:p=>furHat(p),snow:.2,rest:{raise:.3}},
  babka:{model:'babka',female:true,bald:true,hat:p=>kerchief(p),snow:.25,rest:{glare:.55,sneer:.2}},
  kluk:{model:'kluk',child:true,hat:p=>beanie(p,{main:[.66,.06,.07],trim:[.92,.90,.86],ball:[.94,.92,.88],stripes:[.92,.90,.86]}),snow:.3,rest:{smile:.35}},
  // The patrol stays out of sight until somebody calls it.
  vrana:{model:'vrana',guest:true,snow:.16,rest:{glare:.25}},
  holub:{model:'holub',female:true,guest:true,foot:'boot',snow:.14,rest:{glare:.25,raise:.3}}
}
// How a line from story.js moves the body and the face. Nobody says two lines
// with the same movement.
const gestures={
  men:{talk:['talk','talk2','talk3','talk4','talk5'],rage:['rage','rage2'],rant:['rant','rage2','talk4'],sulk:['sulk','grumble','talk3'],laugh:['laugh','guffaw','giggle'],wide:['rant','refuse','talk5']},
  women:{talk:['talkF','talk2F','talk3F','talk4F'],rage:['rageF','rage2F','rage3F'],rant:['rageF','rage3F','talk3F'],sulk:['sulkF','talk2F'],laugh:['laughF','guffawF','talk4F'],wide:['rageF','refuseF','talk3F']}
}
const moods={talk:{smile:.15},rage:{glare:1,sneer:.55},rant:{glare:.8,sneer:.2},sulk:{glare:.15,sad:.7},laugh:{smile:1,squint:.4},wide:{wide:1}}
// What a face does on its own now and then.
const quirks={babka:['sneer','squint','raise','sneer'],hajny:['squint','raise','glare'],santa:['smirk','squint','sad','smile'],klara:['smirk','raise','smile'],tomas:['raise','smile','squint'],kluk:['smirk','wide','raise'],pani:['raise','sneer','sad'],holub:['raise','smirk','squint'],vrana:['smirk','squint','wide'],bezec:['smile','squint','raise'],houbar:['squint','sneer','smirk']}
const gaits={
  men:[['stroll',.693],['walk',1.012],['jog',2.411],['run',2.88],['sprint',5.839]],
  women:[['walkF',1.214],['marchF',1.53],['jogF',2.269],['runF',2.765]]
}

// Trunks and boulders in four-metre cells, so that ten people can look around
// themselves every frame. Every cell also knows what stands just outside it.
const steps=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,Math.SQRT2],[1,-1,Math.SQRT2],[-1,1,Math.SQRT2],[-1,-1,Math.SQRT2]]
export function thickets(solid){
  const cells=new Map(),key=(x,z)=>floor(x/4)+floor(z/4)*4096,none=[]
  function add(o){
    const r=(o.r||.14)+2.4
    for(let i=floor((o.x-r)/4);i<=floor((o.x+r)/4);i++)for(let j=floor((o.z-r)/4);j<=floor((o.z+r)/4);j++){
      const k=i+j*4096
      if(!cells.has(k))cells.set(k,[])
      cells.get(k).push(o)
    }
  }
  solid.forEach(add)
  const near=(x,z)=>cells.get(key(x,z))||none
  // How much room there is around somebody standing here.
  function room(x,z,extra=none){
    let r=hypot(x,z)>radius-.6?-1:2.4
    for(const list of [near(x,z),extra])for(const o of list)if(!o.gone)r=min(r,hypot(o.x-x,o.z-z)-(o.r||.14))
    return r
  }
  // Whether one can walk straight from a to b. Both ends may be tight.
  function clear(a,b,space=.3,extra){
    const d=gap(a,b),n=ceil(d/.3)
    for(let i=1;i<n;i++){
      const t=i/n,r=room(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,extra)
      if(r<(min(t,1-t)*d<.55?min(space,.16):space))return false
    }
    return true
  }
  // The way around whatever stands between two places, as a few corners. The
  // last one is the goal itself, or the nearest place to it (full=false).
  function way(from,to,space=.34,extra){
    const step=.4,at=i=>(i-4096)*step,index=(i,j)=>i*8192+j,seen=new Map(),heap=[]
    const push=n=>{let c=heap.push(n)-1;while(c){const p=(c-1)>>1;if(heap[p].f<=n.f)break;heap[c]=heap[p];c=p}heap[c]=n}
    const pop=()=>{
      const top=heap[0],n=heap.pop()
      if(heap.length){
        let c=0
        for(;;){let k=2*c+1;if(k>=heap.length)break;if(k+1<heap.length&&heap[k+1].f<heap[k].f)k++;if(heap[k].f>=n.f)break;heap[c]=heap[k];c=k}
        heap[c]=n
      }
      return top
    }
    const node=(i,j,g,back,r=room(at(i),at(j),extra))=>{
      const d=hypot(at(i)-to.x,at(j)-to.z),n={i,j,g,d,back,room:r,f:g+1.12*d,done:false}
      seen.set(index(i,j),n);push(n)
      return n
    }
    const tight=min(space,max(.16,room(to.x,to.z,extra)-.04))
    let best=node(round(from.x/step)+4096,round(from.z/step)+4096,0,null),left=2600
    while(heap.length&&left-->0){
      const n=pop()
      if(n.done)continue
      n.done=true
      if(n.d<best.d)best=n
      if(n.d<step*.75)break
      for(const [a,b,l] of steps){
        const i=n.i+a,j=n.j+b,old=seen.get(index(i,j))
        if(old?.done)continue
        const r=old?old.room:room(at(i),at(j),extra)
        // Out of a tight spot, but never into one.
        if(r<(n.d<1.1?tight:space)&&r<=n.room)continue
        const g=n.g+l*step*(1+.8*max(0,space+.3-r))
        if(!old||g<old.g)node(i,j,g,n,r)
      }
    }
    const line=[]
    for(let n=best;n;n=n.back)line.unshift({x:at(n.i),z:at(n.j)})
    line[0]={x:from.x,z:from.z}
    const full=best.d<step*1.5
    if(full)line.push({x:to.x,z:to.z})
    const list=[]
    for(let a=0;a<line.length-1;){
      let b=a+1
      while(b+1<line.length&&clear(line[a],line[b+1],space-.04,extra))b++
      list.push(line[a=b])
    }
    return {list,full}
  }
  return {
    near,room,clear,way,add,
    // Nobody needs a new way every frame: one search per frame is enough.
    turns:1,
    remove(o){for(const list of cells.values()){const i=list.indexOf(o);if(i>=0)list.splice(i,1)}},
    free:(x,z,space)=>hypot(x,z)<radius-1&&!near(x,z).some(o=>!o.gone&&hypot(o.x-x,o.z-z)<(o.r||.14)+space),
    // The nearest open place around a point, off the paths if asked.
    spot(x,z,space=.7,off=0){
      for(let r=0;r<9;r+=.45)for(let i=0;i<max(1,r*9);i++){
        const a=i/max(1,r*9)*2*PI+r,X=x+r*cos(a),Z=z+r*sin(a)
        if(this.free(X,Z,space)&&pathDist(X,Z)>off)return {x:X,z:Z}
      }
      return {x,z}
    }
  }
}

// Someone who walks through the snow, leaves prints and minds the trees.
export class Walker{
  constructor(figure,{ground,tracks,woods,foot='boot',size=.3,gait=gaits.men,stance='idle',step='step-snow'}){
    Object.assign(this,{figure,ground,tracks,woods,foot,stance,step})
    this.barrier={x:0,z:0,r:size,living:true}
    this.v=0;this.speed=1;this.path=null;this.at=0;this.loop=false
    this.target=null;this.legs=[true,true];this.side=1
    // The way around things, the last place he got to and what he gave up on.
    this.space=max(.3,size+.03);this.goal=null;this.route=null;this.scout=0;this.tries=0;this.must=false;this.lost=0;this.mark={x:0,z:0,t:0,made:0}
    this.walks(gait)
    this.feet=['L Foot','R Foot'].map(n=>figure.model.at[n])
  }
  // The recorded walks and how fast they carry somebody of this height.
  walks(gait){
    const {figure}=this
    this.gait=gait;this.reach=gait.map(([clip,v])=>[clip,v*(figure.model.offset[1]/figure.clips[clip].height)*figure.scale])
    return this
  }
  get x(){return this.figure.x}
  get z(){return this.figure.z}
  get y(){return this.figure.y}
  put(x,z,yaw=this.figure.yaw){
    const f=this.figure
    f.x=x;f.z=z;f.yaw=yaw;f.y=this.ground(x,z);this.barrier.x=x;this.barrier.z=z
    return this
  }
  go(path,{speed=1,loop=false,then}={}){
    const list=Array.isArray(path)?path:[path],goal=list[list.length-1]
    // Whoever follows somebody asks again every frame. It is still one walk.
    const same=list.length===1&&this.goal&&gap(this.goal,goal)<1.6
    if(same&&this.lost>0)return this
    if(!same){this.route=null;this.scout=0;this.tries=0;this.must=false;this.lost=0;this.mark.t=0}
    this.goal={x:goal.x,z:goal.z}
    this.path=list;this.at=0;this.speed=speed;this.loop=loop;this.then=then;this.target=null
    return this
  }
  // Join a closed route at its nearest point instead of walking to its start.
  join(path,options){
    this.go(path,options)
    let best=Infinity
    path.forEach((p,i)=>{const d=gap(p,this);if(d<best){best=d;this.at=i}})
    return this
  }
  halt(){this.path=null;this.then=null;return this}
  face(p){this.target=p;return this}
  get moving(){return !!this.path}
  // The next corner on the way to p, or p itself when nothing is in between.
  around(p,d,dt,others){
    const {woods}=this
    this.scout-=dt
    if(this.route){
      const {list,full}=this.route
      while(list.length&&gap(list[0],this)<.42)list.shift()
      if(!list.length){this.route=null;if(!full){this.blocked();if(!this.path)return p}}
    }
    if(this.must||this.scout<0&&(!this.route||gap(this.route.to,p)>max(.7,d*.15))){
      if(!this.must&&woods.clear(this,p,this.space-.04)){this.route=null;this.scout=.35+.25*random()}
      else if(woods.turns>0){
        woods.turns--;this.scout=.45+.25*random()
        const bodies=this.must?others.filter(o=>o!==this.barrier&&o!==this.escort&&gap(o,this)<5&&gap(o,p)>.5):undefined
        const found=woods.way(this,p,this.space,bodies)
        if(found.full)found.list.pop()
        this.route={...found,to:{x:p.x,z:p.z}};this.must=false
      }
    }
    return this.route?.list[0]||p
  }
  // No headway. Look for another way and in the end leave it be, because
  // nobody marches on the spot.
  blocked(){
    this.side=-this.side;this.mark.t=this.mark.made=0
    if(++this.tries<3){this.must=true;return}
    this.tries=0;this.must=false;this.route=null
    if(this.loop||this.at<this.path.length-1){this.at=(this.at+1)%this.path.length;return}
    const {then,goal}=this
    this.lost=2.6;this.halt().face(goal);then?.()
  }
  heading(dt,others){
    if(this.path){
      let p=this.path[this.at],d=gap(p,this)
      while(d<(this.path.length-1>this.at||this.loop?.75:.22)){
        if(++this.at>=this.path.length){
          if(!this.loop){const then=this.then;this.path=null;this.then=null;then?.();return null}
          this.at=0
        }
        p=this.path[this.at]
        const next=gap(p,this)
        if(next>=d&&this.path.length<2)break
        d=next
      }
      const q=this.around(p,d,dt,others)
      if(!this.path)return null
      return {yaw:atan2(q.x-this.x,q.z-this.z),want:q!==p||this.path.length-1>this.at||this.loop?this.speed:min(this.speed,d*2.2+.12)}
    }
    if(this.target){
      const yaw=atan2(this.target.x-this.x,this.target.z-this.z)
      return abs(angle(yaw-this.figure.yaw))>(this.turning?.12:.62)?{yaw,want:0}:null
    }
    return null
  }
  // Look for a way between the trunks a little ahead of the feet.
  steer(yaw,others){
    let dx=sin(yaw),dz=cos(yaw)
    const nx=dz,nz=-dx,ahead=1.1+this.v*.8
    let push=0
    const test=(o,extra)=>{
      const ox=o.x-this.x,oz=o.z-this.z,f=ox*dx+oz*dz,r=(o.r||.14)+extra
      if(f<-.15||f>ahead+r)return
      const s=ox*nx+oz*nz
      if(abs(s)<r)push+=(abs(s)<.05?this.side:-sign(s))*(1.25-abs(s)/r)*(1-clamp((f-r)/ahead,0,1))
    }
    for(const o of this.woods.near(this.x,this.z))if(!o.gone)test(o,.42)
    for(const o of others)if(o!==this.barrier&&abs(o.x-this.x)+abs(o.z-this.z)<4&&o!==this.escort)test(o,.36)
    push=clamp(push,-1.7,1.7)
    return atan2(dx+nx*push,dz+nz*push)
  }
  move(dt,others){
    this.lost=max(0,this.lost-dt)
    const f=this.figure,go=this.heading(dt,others),before={x:f.x,z:f.z},m=this.mark
    let want=0,turn=0
    this.turning=!!go&&!go.want
    if(go){
      const yaw=go.want?this.steer(go.yaw,others):go.yaw
      turn=angle(yaw-f.yaw)
      const rate=go.want?3.4+1.2*this.v:2.7
      f.yaw=angle(f.yaw+clamp(turn,-rate*dt,rate*dt)*min(1,.35+2*abs(turn)))
      want=go.want*max(.12,cos(clamp(turn,-1.4,1.4)))
    }
    this.v+=(want-this.v)*min(1,dt*(want>this.v?2.6:4.8))
    if(this.v<.02)this.v=0
    if(this.v){
      f.x+=sin(f.yaw)*this.v*dt;f.z+=cos(f.yaw)*this.v*dt
      for(const o of this.woods.near(f.x,f.z)){
        if(o.gone)continue
        const d=hypot(f.x-o.x,f.z-o.z),r=(o.r||.14)+.2
        if(d<r&&d>.001){f.x+=(f.x-o.x)*(r-d)/d;f.z+=(f.z-o.z)*(r-d)/d}
      }
      for(const o of others){
        if(o===this.barrier||o===this.escort)continue
        const d=hypot(f.x-o.x,f.z-o.z),r=o.r+.8*this.barrier.r
        if(d<r&&d>.001){f.x+=(f.x-o.x)*(r-d)/d*min(1,dt*9);f.z+=(f.z-o.z)*(r-d)/d*min(1,dt*9)}
      }
      // The legs are as fast as the body really is.
      const made=hypot(f.x-before.x,f.z-before.z)/dt
      if(made<this.v*.6)this.v+=(max(made,.2)-this.v)*min(1,dt*7)
    }
    if(!go?.want||hypot(f.x-m.x,f.z-m.z)>.45){if(go?.want&&(m.made+=.45)>2.5)this.tries=0;m.x=f.x;m.z=f.z;m.t=0}
    else if((m.t+=dt)>1+.6/max(.3,this.speed))this.blocked()
    f.y+=(this.ground(f.x,f.z)-f.y)*min(1,dt*10)
    this.barrier.x=f.x;this.barrier.z=f.z
    this.stride(turn)
  }
  stride(turn){
    const f=this.figure,v=this.v
    if(this.pose)return
    if(v>.1||this.turning&&abs(turn)>.3){
      const speed=max(v,.42)
      let best=this.reach[0]
      for(const g of this.reach)if(abs(g[1]-speed)<abs(best[1]-speed))best=g
      f.play(best[0],{fade:.28,rate:speed/best[1]})
    }else f.play(this.stance,{fade:.45})
  }
  // A sole that comes down presses its print and can be heard close by.
  prints(player){
    const f=this.figure,{position,model}=f
    if(this.v<.12&&!this.turning&&!this.pivot&&!this.treading)return
    for(let i=0;i<2;i++){
      const k=this.feet[i],lift=(position[3*k+1]-model.bindP[3*k+1])*f.scale-f.lift[i]
      const down=lift<.034
      if(down&&!this.legs[i]){
        const s=sin(f.yaw),c=cos(f.yaw),px=position[3*k]*f.scale,pz=position[3*k+2]*f.scale+.055
        const x=f.x+px*c+pz*s,z=f.z-px*s+pz*c
        this.tracks.stamp(x,z,f.yaw+(i?-.1:.1),this.foot,.96,i?-1:1)
        const d=gap(player,this)
        if(d<15&&this.step){
          const n=floor(random()*7)
          soundAt(this.step,{x,y:f.y,z},player,{offset:.42+n*.94/2.56-.03,duration:.34,gain:.75*min(1,.6+this.v*.2),near:1.3,rate:.92+.16*random()})
        }
      }
      this.legs[i]=lift<.052&&(down||this.legs[i])
    }
  }
}

// A grip in the coordinates of the standing figure: the long axis of a held
// thing points where the thumb does.
export function grip(model,side='R',out=.082,palm=.026){
  const at=n=>V().fromArray(model.bindP,3*model.at[side+' '+n])
  const hand=at('Hand'),finger=model.at[side+' Finger2']!==undefined?at('Finger2'):at('Finger0')
  const along=finger.clone().sub(hand);along.z=0;along.normalize()
  const inward=V(-along.y*sign(hand.x),along.x*sign(hand.x),0).multiplyScalar(-1)
  const p=hand.clone().addScaledVector(along,out).addScaledVector(inward,palm)
  const axis=V(0,0,1),depth=along.clone().negate(),width=axis.clone().cross(depth).normalize()
  return new T.Matrix4().makeBasis(width,axis,depth).setPosition(p)
}

// Something that stands on the open palm and faces the way the fingers point.
export function rest(model,side='R',out=.092,above=.040){
  const at=n=>V().fromArray(model.bindP,3*model.at[side+' '+n]),hand=at('Hand'),along=at('Finger2').sub(hand)
  along.z=0;along.normalize()
  const up=V(-along.y*sign(hand.x),along.x*sign(hand.x),0).multiplyScalar(-1)
  return new T.Matrix4().makeBasis(up.clone().cross(along),up,along).setPosition(hand.addScaledVector(along,out).addScaledVector(up,above))
}

const one=V(),two=V(),turning=new T.Quaternion(),turned=new T.Matrix4()
export class Actor extends Lively(Walker){
  constructor(name,figure,options){
    super(figure,options)
    const w=wardrobe[name]
    Object.assign(this,{name,female:!!w.female,child:!!w.child,restMood:w.rest,settled:options.settled,props:{}})
    this.gestures=w.female?gestures.women:gestures.men
    this.voice=null;this.busy=false;this.mouth=0
  }
  hold(name,geometry,{side='R',slide=0,turn=0,material=this.cloth,r=.0125,clasp,joints,mouth}={}){
    // Half of its thickness decides how far from the palm it lies and how
    // much the fingers close around it.
    const i=side==='L'?0:1,{k}=this.body.hands[i],out=.090*k,palm=.022*k+r,b=clamp(.036/(r+.008),.45,1.42)
    const m=new T.Mesh(geometry,material),q=grip(this.figure.model,side,out,palm)
    m.clasp=clasp||[.35+.35*b,b,1.02*b,1.05*b,1.08*b,0];m.joints=joints
    if(mouth){
      // Its foot and its axis as the bone of the hand sees them.
      const {model}=this.figure,h=model.at[side+' Hand'],back=new T.Quaternion().fromArray(model.bindQ,4*h).invert(),q_=back.clone().multiply(new T.Quaternion().setFromRotationMatrix(q)),axis=V(0,1,0).applyQuaternion(q_)
      const foot=V().setFromMatrixPosition(q).sub(V().fromArray(model.bindP,3*h)).applyQuaternion(back).addScaledVector(axis,slide)
      m.vessel={mouth,foot:foot.toArray(),axis:axis.toArray(),turn:q_.invert().toArray()}
    }
    q.multiply(new T.Matrix4().makeRotationY(turn).setPosition(0,slide,0))
    q.decompose(m.position,m.quaternion,m.scale);m.raycast=()=>{};m.frustumCulled=false
    this.figure.attach(side+' Hand',m);this.grips[i].push(m)
    return this.props[name]=m
  }
  // Something small that stands on the open palm.
  serve(name,geometry,above){
    const m=this.hold(name,geometry,{side:'R'}),p=this.figure.props.find(p=>p.node===m)
    p.rest.copy(rest(this.figure.model,'R',.092,above));m.visible=false;m.clasp=null
    return m
  }
  // Baskets hang from the hand and never tip over with the wrist.
  hang(name,geometry,{side='L',drop=.365}={}){
    const m=new T.Mesh(geometry,this.cloth)
    m.matrixAutoUpdate=false;m.raycast=()=>{};m.frustumCulled=false
    this.figure.object.add(m)
    this.hanging={m,bone:this.figure.model.at[side+' Hand'],drop,swing:0,off:0,x:0,z:0,yaw:0,at:V()};this.grips[side==='L'?0:1].push(m)
    m.clasp=[.75,1.3,1.32,1.35,1.38,0];this.keeps('haul',side==='L'?0:1)
    return this.props[name]=m
  }
  wear(name,geometry,bone,place){
    const m=new T.Mesh(geometry,this.cloth)
    place?.(m,this.figure.model);m.raycast=()=>{};m.frustumCulled=false
    this.figure.attach(bone,m)
    return this.props[name]=m
  }
  // One spoken line: the body, the face and the mouth.
  say(kind,voice,seconds){
    this.voice=voice;this.talk=kind;this.until=seconds
    if(!this.quietHands)this.mime()
    this.temper()
  }
  // The hands that go with the words. A gesture of its own goes first.
  mime(){
    const kind=this.talk,list=this.gestures[kind],f=this.figure
    if(!list||this.down||this.doing?.film)return
    let clip;do clip=list[floor(random()*list.length)];while(clip===this.mimed&&list.length>1)
    this.mimed=clip
    const {loop,seconds}=f.clips[clip]
    f.play(clip,{mask:true,fade:.5,once:!loop,at:loop?1+random()*4:.2,rate:(/^rage/.test(clip)?.84:1)*(.92+.12*random())})
  }
  // The face goes back to what he feels.
  temper(){this.figure.moodGoal={...(this.talk?moods[this.talk]:this.restMood)}}
  hush(rest=this.restMood){
    this.voice=null;this.talk=null;this.figure.moodGoal={...rest}
    if(!this.doing?.film)this.figure.rest(true,.7)
  }
  // Move the body with a recorded action. Walking waits until it is over.
  perform(clip,{seconds=this.figure.clips[clip].seconds-.3,hold=false,fade=.4,rate=1,then}={}){
    if(this.down){this.wish=[clip,{seconds,hold,fade,rate,then}];return this}
    this.halt();this.pivot=this.push=null;this.pose={clip,left:hold?Infinity:seconds/rate,then}
    this.figure.play(clip,{fade,rate,at:0})
    return this
  }
  release(){this.pose=null}
  // Another way of walking: 'limp', 'flee', 'drunk', or nothing for his own.
  manner(kind){
    const sex=this.female?'women':'men'
    return this.walks(manners[sex][kind]||gaits[sex])
  }
  tick(dt,{player,others,clock}){
    const f=this.figure
    if(this.pose&&(this.pose.left-=dt)<0){const {then}=this.pose;this.pose=null;then?.()}
    this.live(dt)
    if(this.fixed)this.stride(0);else this.move(dt,others)
    const d=gap(player,this),ahead=(this.x-player.x)*sin(player.yaw)-(this.z-player.z)*cos(player.yaw)
    f.object.visible=!this.hidden&&d<74&&(d<4||ahead>d*.18)
    this.shadow.mesh.visible=f.object.visible&&d<34
    if(this.hidden)return
    // Far figures and those behind one's back need fewer poses per second.
    const every=this.tumble.state&&!f.frozen?1:f.object.visible?d<24?1:d<44?2:3:4
    this.owed=(this.owed||0)+dt
    if(clock%every!==this.phase%every)return
    const step=this.owed;this.owed=0
    if(this.voice){
      const level=this.voice.level()
      this.mouth+=(level-this.mouth)*min(1,step*(level>this.mouth?26:17))
    }else this.mouth+=(0-this.mouth)*min(1,step*14)
    f.jaw=this.mouth
    if(f.frozen&&this.settledDown)return
    f.update(step,this.seated&&!this.tumble.state?null:this.ground)
    if(!this.down)this.prints(player)
    if(this.hanging)this.carry(step)
    this.settledDown=f.frozen&&this.shadow.mesh.visible&&!(this.hanging?.off<1)
    if(!this.shadow.mesh.visible)return
    this.over??=(x,z)=>this.ground(x,z)+.02
    if(this.tumble.state){
      // Lying from head to hips.
      const a=f.bone('Head',one),b=f.bone('Pelvis',two),l=hypot(a.x-b.x,a.z-b.z)
      this.shadow.move((a.x+b.x)/2,(a.z+b.z)/2,l>.1?atan2(a.x-b.x,a.z-b.z):f.yaw,this.over,1+1.1*min(1,l/.55))
    }else this.shadow.move(f.x+.02,f.z,f.yaw,this.over)
  }
  // The basket hangs from the hand. Whoever falls lets go of it.
  carry(dt){
    // The handle lies in the bend of the fingers.
    const f=this.figure,h=this.hanging,{m,bone,drop}=h,p=f.position,s=3*bone,{k:grown}=this.body.hands[0],W=f.rotation,o=4*bone
    h.at.set(.092*grown,.036*grown,0).applyQuaternion(turning.set(W[o],W[o+1],W[o+2],W[o+3]));h.at.x+=p[s];h.at.y+=p[s+1];h.at.z+=p[s+2]
    const c=cos(f.yaw),n=sin(f.yaw),fell=!!this.tumble.state
    if(fell&&!h.off){h.x=f.x+p[s]*c+p[s+2]*n;h.z=f.z-p[s]*n+p[s+2]*c;h.yaw=f.yaw}
    h.off=clamp(h.off+(fell?dt*3:-dt*1.8),0,1)
    const k=h.off*h.off*(3-2*h.off),y=max(h.at.y-drop,(this.ground(f.x+p[s]*c+p[s+2]*n,f.z-p[s]*n+p[s+2]*c)-f.y)/f.scale)
    h.swing+=(-this.v*.10-h.swing)*min(1,dt*4)
    m.matrix.makeRotationX((h.swing+.05*sin(f.time*5)*min(1,this.v))*(1-k))
    let {x,z}=h.at,Y=y
    if(k){
      const dx=(h.x-f.x)/f.scale,dz=(h.z-f.z)/f.scale
      m.matrix.premultiply(turned.makeRotationZ(1.42*k)).premultiply(turned.makeRotationY((h.yaw-f.yaw)*k))
      x+=(dx*c-dz*n-x)*k;z+=(dx*n+dz*c-z)*k;Y+=((this.ground(h.x,h.z)-f.y)/f.scale+.13-y)*k
    }
    m.matrix.setPosition(x,Y,z);m.matrixWorldNeedsUpdate=true;m.updateMatrixWorld(true)
  }
}

// Load everybody during the loading screen. Bodies that share a model share
// its geometry, bodies that share a skin share its material.
export async function company({parent,uniforms,ground,tracks,woods,names=Object.keys(wardrobe)}){
  const data=await figureData(),people={},materials=new Set()
  names=names.filter(n=>data.people[wardrobe[n].model])
  await Promise.all(names.map(async name=>{
    const w=wardrobe[name],model=data.people[w.model],skin=w.skin||name
    const hairy=!w.bald&&model.index>model.solid
    const [map,bump,strands]=await Promise.all([figureSkin(skin),figureSkin(w.bump||skin,'-n'),hairy?figureSkin(skin,'-v'):null])
    const settled={value:w.snow},figure=new Figure(data,w.model)
    figure.mesh(figureMaterial(uniforms,{map,bump,snow:settled}),strands&&figureMaterial(uniforms,{map:strands,hair:true,snow:{value:w.snow*.5}}))
    const cloth=wearMaterial(uniforms,{settled:{value:min(1,w.snow*1.5)}})
    const actor=new Actor(name,figure,{ground,tracks,woods,settled,foot:w.foot?w.foot:w.child?'small':name==='bezec'?'run':w.female?'shoe':'boot',
      gait:w.female?gaits.women:gaits.men,stance:w.female?'idleF':'idle',size:w.child?.24:.3})
    actor.cloth=cloth;actor.phase=names.indexOf(name);actor.hidden=actor.guest=!!w.guest
    actor.equip(cloth)
    if(w.hat)actor.wear('hat',w.hat(model),'Head')
    figure.moodGoal={...w.rest};figure.quirks=quirks[name]||figure.quirks
    actor.shadow=contactShadow(parent,1.25,1.05)
    parent.add(figure.object)
    people[name]=actor
  }))
  dress(people,data)
  return {people,data,list:names.map(n=>people[n]),
    dispose(){for(const a of Object.values(people))a.figure.dispose();for(const m of materials)m.dispose()}}
}

function dress(people,data){
  const {houbar,santa,klara,pani,babka,tomas,kluk,hajny:ranger}=people
  if(houbar){
    houbar.hang('basket',basket())
    // The same basket upside down, for hard times.
    const m=houbar.wear('helmet',basket(),'Head',(m,model)=>{
      const h=3*model.at.Head
      m.position.set(.01,model.bindP[h+1]+.265,model.bindP[h+2]+.015);m.rotation.set(PI+.10,.3,.06);m.scale.set(.82,1,.95)
    })
    m.visible=false
  }
  if(santa){santa.hold('bottle',bottle({glass:[.24,.11,.04],label:[.88,.82,.60],cork:false}),{slide:-.10,r:.036,mouth:.268});santa.seated=true;santa.stance='sit';santa.keeps('nurse',1)}
  if(babka)babka.hold('pin',rollingPin(),{slide:.02})
  if(tomas){
    tomas.serve('ring',ringBox(),.040)
  }
  if(kluk)kluk.wear('scarf',scarf(data.people.kluk,{main:[.90,.66,.16],other:[.20,.34,.62]}),'Neck')
  if(klara)klara.wear('scarf',scarf(data.people.klara,{main:[.58,.12,.14],other:[.88,.83,.74]}),'Neck')
  if(pani)pani.wear('scarf',scarf(data.people.pejskarka,{main:[.36,.12,.30],other:[.72,.58,.66]}),'Neck')
  if(ranger)ranger.wear('rifle',rifle(),'Spine2',(m,model)=>{
    const s=3*model.at.Spine2
    m.position.set(.03,model.bindP[s+1]-.05,model.bindP[s+2]-.175);m.rotation.set(.08,0,-.42)
  })
}
export {axe}
