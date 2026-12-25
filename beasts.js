import * as T from './vendor/three.module.min.js'
import {Figure,figureMaterial,figureSkin,contactShadow} from './figures.js'
import {Walker,angle,clamp,gap} from './cast.js'
import {soundAt} from './audio.js'
import {cardGeometry,cardMaterial,collar} from './cards.js'
import {wearMaterial} from './wear.js'

const {PI,sin,cos,min,max,abs,hypot,floor,atan2,random}=Math,TAU=2*PI
const smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}

// Four legs move by rule instead of a recording: walk, trot and gallop only
// differ in when each leg starts and how far it reaches.
const kinds={
  pes:{model:'pes',skin:'pes',foot:'paw',size:.2,length:.36,leg:.30,snow:.10,shadow:[.36,.62],back:-.137,front:.2,trot:.85,gallop:2.6},
  prase:{model:'prase',skin:'prase',foot:'boar',size:.3,length:.72,leg:.42,snow:.35,shadow:[.62,1.15],back:-.5,front:.285,trot:1.1,gallop:3},
  zlate:{model:'prase',skin:'zlate',bump:'prase',foot:'boar',size:.2,length:.72,leg:.42,snow:0,shadow:[.5,.9],back:-.5,front:.285,trot:1,gallop:3.2},
  srna:{model:'srna',skin:'srna',foot:'hoof',size:.28,length:.66,leg:.66,snow:.25,shadow:[.42,1],back:-.35,front:.31,trot:1.5,gallop:3.4}
}
const limbs=[
  // name, side, front, phase in a walk, a trot and a gallop
  ['L',true,.25,0,.52],['R',true,.75,.5,.64],['L',false,0,.5,0],['R',false,.5,0,.10]
]
const axis=(q,x,y,z,a)=>{const s=sin(a/2);q[0]=x*s;q[1]=y*s;q[2]=z*s;q[3]=cos(a/2);return q}

export class Beast extends Walker{
  constructor(kind,figure,options){
    const k=kinds[kind]
    super(figure,{...options,foot:k.foot,size:k.size,gait:[],step:null})
    this.kind=k;this.phase=random();this.drive=0;this.bend={};this.lower=0;this.wag=0;this.sit=0;this.leg=0;this.down=0;this.up=0;this.float=0
    figure.bend=this.bend
    const names=['Spine1','Neck','Neck1','Head','Tail','Tail1','Tail2',...['L','R'].flatMap(s=>['UpperArm','Forearm','Hand','Thigh','Calf','Foot'].map(n=>s+' '+n))]
    for(const n of names)if(figure.model.at[n]!==undefined)this.bend[n]=new Float32Array([0,0,0,1])
    this.stamped=[0,0,0,0];this.height=figure.model.bones.length>33?.5:.8
  }
  stride(){}
  set(name,a,x=1,y=0,z=0){const q=this.bend[name];if(q)axis(q,x,y,z,a)}
  // Swing the legs, nod and lean with the slope.
  pace(dt){
    const f=this.figure,k=this.kind,v=this.v,trot=smooth(v,k.trot*.8,k.trot*1.25),run=smooth(v,k.gallop*.85,k.gallop*1.15)
    const swing=(v>.05?1:0)*(.26+.20*trot+.30*run),duty=.62-.14*trot-.16*run
    this.drive+=(swing-this.drive)*min(1,dt*7)
    const A=this.drive,travel=2*k.leg*f.scale*sin(max(.05,A)),turning=this.turning?.8:0
    this.phase=(this.phase+dt*max(turning,v*duty/max(.05,travel)))%1
    // Nobody sits down in one frame.
    this.down+=clamp(this.sit-this.down,-dt*2.8,dt*2.4);this.up+=clamp(this.leg-this.up,-dt*4,dt*4)
    const sit=smooth(this.down,0,1),lift=this.up
    for(const [i,[side,front,w,t,g]] of limbs.entries()){
      const own=w+(t-w)*trot+(((g-t+1.5)%1)-.5)*run,p=((this.phase+own)%1+1)%1
      const stance=p<duty,u=stance?p/duty:(p-duty)/(1-duty)
      const reach=stance?1-2*u:-cos(u*PI)
      const fold=stance?0:sin(u*PI),a=-A*reach
      if(front){
        this.set(side+' UpperArm',a-.25*fold*A*2+.48*sit)
        this.set(side+' Forearm',.95*fold*A*2+.12*sit)
        this.set(side+' Hand',.9*fold*A*2+.03*sit)
      }else{
        const raise=side==='L'?lift:0
        this.set(side+' Thigh',a*.85-.32*fold*A*2-1.56*sit-.3*raise,1,0,0)
        this.set(side+' Calf',.55*fold*A*2+1.71*sit+.2*raise)
        this.set(side+' Foot',-.62*fold*A*2-1.06*sit-.3*raise)
        if(raise)axis(this.bend[side+' Thigh'],.35,0,-.94,-1.15*raise)
      }
      // A hoof print where the leg takes the weight.
      if(v>.12&&stance&&this.stamped[i]!==floor(this.phase+own)){
        this.stamped[i]=floor(this.phase+own)
        const z=(front?k.front:k.back)*f.scale+travel*.5,x=(side==='L'?1:-1)*k.size*.32*f.scale,s=sin(f.yaw),c=cos(f.yaw)
        this.tracks.stamp(f.x+x*c+z*s,f.z-x*s+z*c,f.yaw,k.foot,.85)
      }
    }
    const nod=.05*sin(this.phase*TAU*2)*(A>.1?1:0)
    this.neck=(this.neck??0)+(this.lower-(this.neck??0))*min(1,dt*2.6)
    this.set('Neck',this.neck*.55+nod+.2*sit);this.set('Neck1',this.neck*.35);this.set('Head',-this.neck*(k.foot==='boar'?.10:.05)+(this.snuffle||0)*.09*sin(f.time*23)+.25*sit)
    this.set('Spine1',run*.16*sin(this.phase*TAU))
    const wag=this.wag*sin(f.time*(9+8*this.wag))
    this.set('Tail',.75*wag,0,1,0);this.set('Tail1',.4*wag,0,1,0)
    const s=sin(f.yaw),c=cos(f.yaw),L=k.length*.5*f.scale
    const slope=atan2(this.ground(f.x-s*L,f.z-c*L)-this.ground(f.x+s*L,f.z+c*L),2*L)
    this.slope=(this.slope||0)+(slope-(this.slope||0))*min(1,dt*8)
    f.tilt=this.slope+run*.13*sin(this.phase*TAU+.6)-.69*sit
    this.hop=run*.09*f.scale*max(0,sin(this.phase*TAU))+.018*trot*(1-run)*abs(sin(this.phase*TAU))
    // He sits on the snow, not at the bottom of his footprints.
    this.squat=sit*(this.float-.063*f.scale*(k.leg/.3))
  }
  tick(dt,{player,others,clock}){
    const f=this.figure
    if(this.hidden){f.object.visible=this.shadow.mesh.visible=false;return}
    if(!this.fixed)this.move(dt,others)
    const d=gap(player,this),ahead=(this.x-player.x)*sin(player.yaw)-(this.z-player.z)*cos(player.yaw)
    f.object.visible=d<70&&(d<3||ahead>d*.18)
    this.shadow.mesh.visible=f.object.visible&&d<30
    if(this.dead)return
    const every=f.object.visible&&d<30?1:3
    this.owed=(this.owed||0)+dt
    if(clock%every!==this.number%every)return
    const step=min(.12,this.owed);this.owed=0
    this.pace(step)
    const y=f.y;f.y+=this.hop+this.squat
    f.update(step,null)
    f.y=y;this.tag?.(step)
    if(this.shadow.mesh.visible)this.shadow.move(f.x,f.z,f.yaw,this.over||((x,z)=>this.ground(x,z)+.02))
  }
  sound(name,player,options){return soundAt(name,{x:this.x,y:this.y+.4,z:this.z},player,options)}
}

// A strap with a card on a ring. The card always hangs straight down and
// swings a little when he runs, sits down or shakes himself.
function dress(dog,uniforms){
  const f=dog.figure,{geometry,ring}=collar(f.model),strap=new T.Mesh(geometry,wearMaterial(uniforms,{settled:{value:.12}}))
  strap.frustumCulled=false;strap.raycast=()=>{};f.attach('Neck1',strap)
  const card=new T.Mesh(cardGeometry(0,-.036),cardMaterial(uniforms)),bone=f.model.at.Neck1
  card.matrixAutoUpdate=false;card.frustumCulled=false;card.raycast=()=>{};f.object.add(card)
  const at=new T.Vector3(),last=new T.Vector3(),m=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),one=new T.Vector3(1,1,1)
  let sway=0,speed=0,roll=0,turn=0
  dog.card=card;dog.ring=at
  dog.tag=dt=>{
    m.fromArray(f.matrices,16*bone);at.copy(ring).applyMatrix4(m).applyMatrix4(f.object.matrix)
    if(!card.visible)return
    if(dt>0){
      const s=sin(f.yaw),c=cos(f.yaw),vx=clamp((at.x-last.x)/dt,-4,4),vz=clamp((at.z-last.z)/dt,-4,4),along=vx*s+vz*c,across=vx*c-vz*s
      speed+=(-60*(sway-clamp(.16*along,-.6,.6))-5*speed)*min(.05,dt);sway=clamp(sway+speed*min(.05,dt),-.9,.9)
      turn+=(-60*(roll-clamp(.16*across,-.5,.5))-5*turn)*min(.05,dt);roll=clamp(roll+turn*min(.05,dt),-.7,.7)
    }
    last.copy(at)
    m.copy(f.object.matrix).invert()
    // It leans on his chest, so it never hangs quite flat.
    card.matrix.compose(at,q.setFromEuler(e.set(-.16+sway,f.yaw+.10,roll,'YXZ')),one).premultiply(m)
    card.matrixWorldNeedsUpdate=true;card.updateMatrixWorld(true)
  }
}

export async function menagerie({parent,uniforms,ground,tracks,woods,data,clearance}){
  const all=[]
  async function born(kind,scale=1,snow){
    const k=kinds[kind],[map,bump]=await Promise.all([figureSkin(k.skin),figureSkin(k.bump||k.skin,'-n')])
    const figure=new Figure(data,k.model)
    figure.scale=scale;figure.mesh(figureMaterial(uniforms,{map,bump,snow:{value:snow??k.snow}}))
    const b=new Beast(kind,figure,{ground,tracks,woods})
    b.number=all.length;b.shadow=contactShadow(parent,k.shadow[0]*scale,k.shadow[1]*scale)
    parent.add(figure.object);all.push(b)
    return b
  }
  const dog=await born('pes',1.05)
  dress(dog,uniforms)
  const boars=[await born('prase',1.12),await born('prase',.92),await born('prase',.62)]
  const deer=[await born('srna',1),await born('srna',.9)]
  const piglet=await born('zlate',.46);piglet.hidden=true
  return {all,dog,boars,deer,piglet,dispose(){for(const b of all)b.figure.dispose()}}
}

// What the animals want. Everything they do is a reaction to the player, the
// noise he makes or the people they belong to.
export function wildLife(E,{dog,boars,deer,piglet}){
  const {woods,state}=E
  const owner=()=>E.people.pani
  let sniffing=0,idle=2,bark=0,next=0
  dog.mode='roam'
  const herd={mode:'feed',home:woods.spot(-31,-19,1.1,2),timer:0,warned:-1e9,grunt:3}
  boars.forEach((b,i)=>{const p=woods.spot(herd.home.x+i*1.6-1.6,herd.home.z+(i%2)*1.7,.8);b.put(p.x,p.z,i*2.1);b.lower=.85;b.wait=i*1.7})
  const glade=woods.spot(27,3,1,2)
  deer.forEach((b,i)=>{const p=woods.spot(glade.x+i*2.1,glade.z-i*1.6,.8);b.put(p.x,p.z,1+i*1.9);b.lower=.9;b.wait=2+i*3;b.mode='feed'})
  piglet.put(0,0,0)

  function startle(b,from,distance,speed){
    let best=null,score=-Infinity
    const away=atan2(b.x-from.x,b.z-from.z)
    for(let i=0;i<9;i++){
      const a=away+(i-4)*.32,x=b.x+sin(a)*distance,z=b.z+cos(a)*distance
      const s=-abs(i-4)*.3-max(0,hypot(x,z)-50)*2-(woods.free(x,z,.6)?0:1)
      if(s>score){score=s;best={x,z}}
    }
    b.lower=-.12;b.go(best,{speed})
  }
  // Loud things in the forest: a shout, an axe, a falling tree.
  function noise(x,z,loud){
    for(const b of deer)if(b.mode==='feed'&&hypot(b.x-x,b.z-z)<loud){b.mode='flee';b.wait=0;startle(b,{x,z},26,6.2)}
    // Only a racket right beside them makes the boars attack.
    const d=hypot(boars[0].x-x,boars[0].z-z)
    if(herd.mode==='feed'&&d<loud*.8){if(d<21&&gap(boars[0],E.player)<24)charge();else flee()}
  }
  function charge(){
    if(herd.mode!=='feed')return
    herd.mode='charge';herd.timer=0
    E.solo('d68',true)
  }
  const near=(b,d)=>gap(b,E.player)<d

  function dogStep(dt){
    const p=E.player,pani=owner()
    dog.float=(E.surface(dog.x,dog.z)-E.ground(dog.x,dog.z))*.85;dog.lower=dog.leg=dog.sit=0;dog.snuffle=0;dog.wag=.35
    if(dog.mode==='roam'){
      if(!dog.moving&&(idle-=dt)<0){
        idle=.8+2.6*random()
        const a=random()*TAU,r=1.6+3.4*random()
        dog.go({x:pani.x+sin(a)*r+sin(pani.figure.yaw)*pani.v*2.5,z:pani.z+cos(a)*r+cos(pani.figure.yaw)*pani.v*2.5},{speed:1.1+1.3*random()})
      }
      if(!dog.moving){dog.lower=.95;dog.snuffle=1}
      if(gap(dog,pani)>8)dog.go({x:pani.x,z:pani.z},{speed:3.2})
    }else if(dog.mode==='sniff'){
      const s=sin(p.yaw+.5),c=cos(p.yaw+.5),spot={x:p.x+s*.62,z:p.z-c*.62}
      if(gap(dog,spot)>.42)dog.go(spot,{speed:2.4})
      else{
        dog.halt().face(p);sniffing+=dt
        if(sniffing<2.2){dog.lower=.9;dog.snuffle=1;dog.wag=1}
        else{dog.leg=smooth(sniffing,2.2,2.6);if(sniffing>2.6&&sniffing<5.4&&random()<dt*46){
          const f=dog.figure;E.puffs.emit('pee',{x:f.x+cos(f.yaw)*.10,y:f.y+.20,z:f.z-sin(f.yaw)*.10},{x:cos(f.yaw)*.75+(random()-.5)*.1,y:.35,z:-sin(f.yaw)*.75+(random()-.5)*.1},{size:.012,life:.6})}}
      }
      if(sniffing>6)dog.mode='roam'
    }else if(dog.mode==='pet'){
      const s=sin(p.yaw),c=cos(p.yaw),spot={x:p.x+s*.85,z:p.z-c*.85}
      if(gap(dog,spot)>.4)dog.go(spot,{speed:2.6});else dog.halt().face(p)
      dog.wag=1.5;dog.sit=dog.moving?0:1;dog.lower=-.35
      if((dog.glad-=dt)<0)dog.mode=state.dog==='lost'?'follow':state.dog==='found'?'follow':'roam'
    }else if(dog.mode==='sit'||dog.mode==='listen'){
      // Somebody whistles whom only he knows.
      const spot={x:pani.x+sin(pani.figure.yaw-.7)*1.15,z:pani.z+cos(pani.figure.yaw-.7)*1.15}
      if(dog.mode==='sit'&&gap(dog,spot)>.5)dog.go(spot,{speed:2.6})
      else{dog.halt().face(dog.mode==='listen'?E.call:p);dog.sit=dog.mode==='sit'?1:0;dog.wag=dog.mode==='sit'?1:0;dog.lower=dog.mode==='listen'?-.35:0}
    }else if(dog.mode==='bolt'){
      // Straight through the snow, so his trail can be followed.
      dog.lower=.1;dog.wag=0;const q=state.dogAt
      if((dog.glad-=dt)<-9||gap(dog,q)<.7){if(gap(dog,q)>1.2)dog.put(q.x,q.z);dog.mode='lost'}
      else dog.go(q,{speed:6.4})
    }else if(dog.mode==='stay'){
      dog.halt().face(E.call);dog.lower=-.1;dog.wag=0
      if((bark-=dt)<0){bark=2.6+3*random();dog.sound('dog',p,{offset:[.92,1.30,2.05][floor(random()*3)],duration:.33,near:5,fall:.9,gain:.7})}
    }else if(dog.mode==='lost'){
      dog.halt();dog.sit=1;dog.wag=near(dog,10)?1:0
      if(near(dog,10))dog.face(p)
      // His bark is the way to find him.
      if((bark-=dt)<0){
        bark=3.2+4*random()
        const [at,length]=[[0,.72],[.92,.32],[1.30,.32],[2.05,.36],[2.92,.45]][floor(random()*5)]
        dog.sound('dog',p,{offset:at,duration:length,near:7,fall:.8})
      }
    }else if(dog.mode==='follow'){
      const d=gap(dog,p)
      if(d>2.3||dog.moving){const s=sin(p.yaw-.9),c=cos(p.yaw-.9);dog.go({x:p.x+s*1.15,z:p.z-c*1.15},{speed:clamp(d*1.5,1.1,4.8)});if(dog.path&&gap(dog,dog.path[0])<.4)dog.halt()}
      else{dog.face(p);dog.sit=1}
      dog.wag=1
    }else if(dog.mode==='home'){
      if(gap(dog,pani)>1.1)dog.go({x:pani.x+sin(pani.figure.yaw)*.8,z:pani.z+cos(pani.figure.yaw)*.8},{speed:4.4})
      else{dog.halt().face(pani);dog.wag=1.6;dog.sit=.6;if((dog.glad-=dt)<0)dog.mode='roam'}
    }
    if(!dog.moving&&dog.mode!=='sniff'&&dog.lower>.5&&random()<dt*.5)dog.sound('dog-sniff',p,{offset:.2+random()*2,duration:.9,gain:.8,near:1.4})
  }
  function boarStep(dt){
    const p=E.player,lead=boars[0],d=gap(lead,p)
    herd.timer+=dt
    if(herd.mode==='feed'){
      for(const b of boars){
        if(!b.moving&&(b.wait-=dt)<0){b.wait=3+6*random();b.go(woods.spot(herd.home.x+(random()-.5)*7,herd.home.z+(random()-.5)*7,.6),{speed:.5+.3*random()})}
        b.lower=b.moving?.5:.95;b.snuffle=b.moving?0:.6
      }
      if((herd.grunt-=dt)<0&&d<26){herd.grunt=4+5*random();lead.sound('boar',p,{offset:random()<.5?.25:3,duration:1.05,near:3.2})}
      if(d<13&&E.now-herd.warned>60&&!E.climbing){herd.warned=E.now;for(const b of boars){b.halt().face(p);b.lower=-.1}boars.forEach(b=>b.wait=2.5);E.solo('d68',true);herd.mode='alert';herd.timer=0}
    }else if(herd.mode==='alert'){
      for(const b of boars){b.halt().face(p);b.lower=.15}
      if(E.climbing||d>19){herd.mode='feed'}
      else if(herd.timer>2.6||d<6.5){herd.mode='charge';herd.timer=0}
    }else if(herd.mode==='charge'){
      if(!herd.run||herd.run.over){lead.sound('boar',p,{offset:4,duration:5,near:3});herd.run={over:false}}
      boars.forEach((b,i)=>{b.lower=.12;if(!E.climbing)b.go({x:p.x+i*.8,z:p.z+i*.5},{speed:5.3-i*.35})
        else if(!b.moving||gap(b,p)<2){const a=E.now*.7+i*2;b.go({x:p.x+sin(a)*3,z:p.z+cos(a)*3},{speed:2.2})}})
      if(!E.climbing&&d<1.15){E.knock(1,lead);flee()}
      else if(herd.timer>(E.climbing?11:7))flee()
    }else if(herd.mode==='flee'){
      for(const b of boars)b.lower=.05
      if(herd.timer>12){herd.mode='feed';herd.home={x:lead.x,z:lead.z};herd.run=null}
    }
  }
  function flee(){herd.mode='flee';herd.timer=0;herd.run=null;boars.forEach((b,i)=>startle(b,E.player,24+i*2,4.9-i*.3));E.puffs.puff({x:boars[0].x,y:boars[0].y+.2,z:boars[0].z},{amount:2,speed:1.6})}
  function deerStep(dt){
    const p=E.player
    for(const b of deer){
      const d=gap(b,p)
      if(b.mode==='feed'){
        if(!b.moving&&(b.wait-=dt)<0){b.wait=4+8*random();if(b.lower>.5){b.lower=-.15;b.wait=2+2*random();b.face(random()<.6&&d<30?p:null)}else{b.lower=.95;if(random()<.6)b.go(woods.spot(b.x+(random()-.5)*7,b.z+(random()-.5)*7,.6,1),{speed:.6})}}
        if(b.moving)b.lower=.25
        if(d<17&&d>8&&p.pace<2&&E.now-(state.deerSeen??-1e9)>120){state.deerSeen=E.now;E.solo('d66')}
        if(d<(p.low?4.5:p.pace>3?14:7.5)){b.mode='flee';startle(b,p,28,6.4);E.puffs.puff({x:b.x,y:b.y+.1,z:b.z},{amount:1.2})}
      }else if(!b.moving){b.mode='feed';b.lower=-.1;b.wait=5}
    }
  }
  function pigletStep(dt){
    const p=E.player
    if(piglet.hidden){
      if(state.sips>=3&&!state.piglet&&(next+=dt)>9&&!E.talking){
        const a=p.yaw+.5,q=woods.spot(p.x+sin(a)*8.5,p.z-cos(a)*8.5,.5)
        piglet.hidden=false;piglet.put(q.x,q.z,p.yaw-PI/2);state.piglet=true;piglet.time=0;piglet.wag=1
        E.solo('d15',true)
      }
      return
    }
    piglet.time+=dt;piglet.lower=.05
    if(!piglet.moving||gap(piglet,p)<3){const a=atan2(piglet.x-p.x,piglet.z-p.z)+.9*sin(piglet.time*.9);piglet.go(woods.spot(piglet.x+sin(a)*4,piglet.z+cos(a)*4,.5),{speed:gap(piglet,p)<4?3.7:1.7})}
    if(random()<dt*26)E.puffs.emit('gold',{x:piglet.x+(random()-.5)*.4,y:piglet.y+.1+random()*.35,z:piglet.z+(random()-.5)*.4},{x:(random()-.5)*.3,y:.3+random()*.4,z:(random()-.5)*.3},{size:.012+.014*random(),life:1+random()})
    if((piglet.squeal=(piglet.squeal??.4)-dt)<0){piglet.squeal=2.6+3*random();piglet.sound('piglet',p,{offset:random()*1.6,duration:1.1,near:3})}
    if(piglet.time>38||gap(piglet,p)<.95){
      for(let i=0;i<46;i++)E.puffs.emit('gold',{x:piglet.x,y:piglet.y+.25,z:piglet.z},{x:(random()-.5)*2.4,y:random()*2.2,z:(random()-.5)*2.4},{size:.014+.02*random(),life:1.1+random()})
      if(gap(piglet,p)<.95)E.tell('Prasátko se rozplynulo. Slivovice taky dochází.')
      piglet.hidden=true
    }
  }
  return {
    noise,charge,herd,
    dog:mode=>{dog.mode=mode;sniffing=0;dog.glad=4},
    restore(){
      if(state.dog==='lost'){const q=state.dogAt||E.grave;dog.put(q.x,q.z);dog.mode='lost'}
      else if(state.dog==='found'){const p=E.player;dog.put(p.x+1,p.z+1);dog.mode='follow'}
      else{const o=owner();dog.put(o.x+1.2,o.z+.8);dog.mode='roam'}
    },
    step(dt){dog.card.visible=!state.card;dogStep(dt);boarStep(dt);deerStep(dt);pigletStep(dt)}
  }
}
