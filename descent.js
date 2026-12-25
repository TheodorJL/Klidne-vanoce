import * as T from './vendor/three.module.min.js'
import {fromSite,gate,toSite} from './gate.js'
import {underworld} from './hall.js'
import {cage,depth} from './lift.js'
import {hall as plan} from './racks.js'
import {dust} from './dust.js'
import {effect,loopAt,prepareClips,quietForest} from './audio.js'
import {hallRobot} from './robots.js'

const {PI,sin,min,max,abs,hypot,random,floor,ceil}=Math
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const clamp=(v,l,h)=>max(l,min(h,v)),smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
// What the racks remember of the people above. Nobody gave it permission.
const memories=['h01','s08','k01','r03','p01','m06','j04','t01','b02','h05','s02','r01']
// What the house tells those who walk too slowly.
const notices=['g49','g44','g47','g45','g46']
const strides={spacing:.94,period:.94/2.56,lead:.105}

// The way down, what waits there and the way back. The lift is part of both
// worlds: the change happens in the dark behind the closed door.
export function descent(E){
  const {state,gateway,view}=E,hall=underworld(E.uniforms),H=hall.state,base=gateway.work.floor
  const turn=new T.Quaternion().setFromAxisAngle(V(0,1,0),-gate.yaw)
  const at=(u,v)=>fromSite(u,v),spot=(u,y,v)=>gateway.world(u,y,v)
  const loops={hum:loopAt('hall-hum',.5,12.5,{near:20,fall:.6}),near:loopAt('hall-near',.5,8.5,{near:2,fall:1.2}),lift:loopAt('lift-run',.5,8.5,{near:4,fall:1}),gurgle:loopAt('gurgle',.5,8.5,{near:2.6,fall:1.2})}
  // One relay out of the dozen that wake the hall.
  const relay=n=>({offset:.03+n*.372,duration:.33,near:4,gain:.8})
  let inside=false,phase='up',time=0,since=0,calm=0,told=0,speed=0,said=0,recall=4,riding=0,travelled=0,foot=0
  const once=new Set()

  // Gloves are ordinary materials and need ordinary lamps.
  const lamp=new T.DirectionalLight(0xffffff,0),glow=new T.HemisphereLight(0x9fc4d8,0x16181c,0)
  lamp.position.set(.2,1,.35);hall.scene.add(lamp,glow)
  const guest=hallRobot(hall)
  guest.onEvent(kind=>{
    const {x,z}=guest.at,p=spot(x,hall.bottom+(kind==='step'?0:2),z)
    if(kind==='servo')E.sound('servo',p,{offset:.75*floor(random()*8),duration:.75,near:3,gain:.6})
    else if(kind==='step')E.sound('robot-step',p,{offset:.8*floor(random()*5)+.22,duration:.58,near:7,gain:.9})
    else E.sound('eyes-off',p,{near:5,gain:.6})
  })
  const crumbs=dust(hall.scene,E.uniforms,(u,v)=>hall.ground(u,v),260)
  // Lamps of the forest reach nobody down here.
  function dim(){
    const {uniforms}=E,[u,v]=[H.look.u,H.look.v],i=clamp((plan.strip.from-v)/plan.strip.pitch-.5,0,16)
    const strip=(hall.own.strips.value[floor(i)]||0)*(1-smooth(abs(u),2,9)*.7),cabin=hall.inCage(u,v)?H.cabin:0,red=H.mood
    const k=(.05+.62*strip+.62*cabin+.10*H.eye)*H.power+.03
    uniforms.daySun.value.set(0,0,0)
    uniforms.daySky.value.set(k*(.9+.5*red),k*(1-.6*red),k*(1.06-.7*red))
    uniforms.dayGround.value.copy(uniforms.daySky.value).multiplyScalar(.45)
    glow.color.setRGB(.8+.4*red,.95-.7*red,1-.8*red);glow.intensity=2.2*k;lamp.intensity=1.5*max(strip,cabin)*H.power
  }
  const hallward={
    scene:hall.scene,hall,
    // The camera changes from the axes of the forest to those of the hall.
    enter(camera){
      const [u,v]=toSite(camera.position.x,camera.position.z)
      camera.position.set(u,camera.position.y-base,v);camera.quaternion.premultiply(turn);camera.updateMatrixWorld()
      hall.own.texel.value=2*Math.tan(camera.fov*Math.PI/360)/max(1,E.pixels?.()||800)
      const l=E.uniforms.lamp.value,w=V(l.x,l.y,l.z).applyQuaternion(turn);hall.own.lamp.value.set(w.x,w.y,w.z,l.w)
      l.set(w.x,w.y,w.z,l.w);dim()
    },
    ground(x,z){return base+hall.ground(...toSite(x,z))},
    walk(player,dx,dz){step_(hypot(dx,dz),hall.inCage(...toSite(player.x,player.z))?'step-metal':'step-concrete')},
    // Down the middle of the aisle, there is nothing in the way.
    route(from,to){
      const [u,v]=toSite(from.x,from.z),[a,b]=toSite(to.x,to.z),list=[]
      if(abs(u)>1.2)list.push(at(0,v))
      if(abs(a)>1.2)list.push(at(0,b))
      return [...list,{x:to.x,z:to.z}]
    }
  }
  // At the top one still stands in the forest, but no longer in the snow.
  const porch={ground:()=>base,walk(player,dx,dz){step_(hypot(dx,dz),'step-metal')}}
  function step_(moved,name){
    if((travelled+=moved)<strides.spacing)return
    travelled%=strides.spacing;foot=(foot+1)%7
    effect(name,{offset:.42+foot*strides.period-strides.lead,duration:strides.period})
  }
  function confine(p){
    if(!inside)return gateway.confine(p)
    const q=fromSite(...hall.confine(...toSite(p.x,p.z)));p.x=q.x;p.z=q.z
  }
  const go=name=>{phase=name;since=0;E.changed()}
  // Where the voice comes from: the box in the lift or the ceiling ahead.
  function mouth(){
    const {u,v}=H.look
    return hall.inCage(u,v)?spot(-2.2,H.lift+3.7,cage.back+.12):spot(clamp(-u,-2,2),hall.bottom+7,max(plan.screen.v+4,v-7))
  }

  // --- Down ----------------------------------------------------------------
  function begin(quick){
    go('shut');gateway.wanted=0
    prepareClips(['bang','lights','lift-start','lift-run','lift-stop','hall-hum','hall-near','gurgle','step-concrete','step-metal','surge','power-down','power-up','count','deep','boom','slime','drip','servo','robot-step','robot-call','eyes-off'])
    if(quick){gateway.stand(0);dive();return}
    // Božka does not give up at a door.
    E.after(3.2,()=>E.sound('bang',spot(0,1.7,-.2),{near:5,gain:.9,fall:1}))
    E.after(3.9,()=>E.soon('b03',spot(0,1.6,1),{muffled:true}))
    E.after(7.2,()=>E.solo('d16'))
    E.after(9.9,()=>E.soon('g43',spot(-2.2,3.7,cage.back+.12)))
    E.after(14.6,()=>{gateway.lamps=0;E.sound('lights',spot(0,3.8,-3),relay(3))})
    E.after(15.1,dive)
  }
  gateway.onSlam(()=>{
    E.shakeIt(.5)
    for(let i=0;i<14;i++)E.puffs.emit('snow',spot((random()-.5)*5,4.1,-.7),{x:(random()-.5)*.5,y:-.4,z:(random()-.5)*.5},{size:.10+.10*random(),life:1.6,alpha:.6})
  })
  function dive(){
    inside=true;hall.scene.add(E.gear.root);quietForest()
    Object.assign(H,{lift:0,gate:0,cabin:0,wake:-6,gone:99,wrath:0,mood:0,eye:0,lid:0,text:0,alarm:0,power:1,pupil:.4,voice:0,plug:0});H.tubes.fill(0)
    speed=.2;said=told=calm=0;once.clear();go('down')
    E.sound('lift-start',spot(0,0,-3),{near:4,gain:.8})
    E.after(.5,()=>{H.cabin=1})
  }
  function sink(player,dt){
    const left=H.lift+depth
    speed+=(min(H.lift>-31?2.75:1.75,.20+1.1*left)-speed)*min(1,dt*1.4)
    const y=max(-depth,H.lift-speed*dt);player.y+=y-H.lift;H.lift=y;riding=min(1,speed/2.2)
    if(said<6&&H.lift<-4.5-5.15*said)E.speaker('g'+(16+said++))
    // The ceiling of the hall passes and thousands of lamps wake up.
    if(H.lift<-31.5)H.wake=max(-90,H.wake-dt*(3+10*smooth(-H.lift,31,40)))
    if(left<1.6&&!once.has('brake')){once.add('brake');E.sound('lift-stop',spot(0,H.lift,-3),{near:4,gain:.8})}
    if(left<.01){H.lift=-depth;riding=0;E.shakeIt(.22);go('land')}
  }
  function land(dt){
    H.wake=max(-90,H.wake-dt*13)
    if(since>.7)H.gate=min(1,H.gate+dt*1.1)
    if(since>1.3&&!once.has('strips')){once.add('strips');E.sound('lights',spot(0,hall.bottom+plan.strip.at,-9),{near:12,fall:.7,gain:.9})}
    // One row of tubes after another, away from him.
    for(let i=0;i<17;i++)if(since>1.4+.30*i)H.tubes[i]=1
    if(since>6.4)go('walk')
  }
  const me={get x(){return E.player.x},get z(){return E.player.z}}
  const scene=(steps,then)=>E.converseWith('stroj',steps,'scene',{place:me,then})
  function walk(v,dt){
    if(E.speaking){calm=0;return}
    calm+=dt
    if(!once.has('hello')){once.add('hello');scene(['g22','f13']);return}
    if(v<-19&&!once.has('mug')){once.add('mug');scene(['g23','f14','g24']);return}
    if(v<-37&&!once.has('eye')){once.add('eye');E.sound('surge',spot(0,hall.bottom+5,plan.screen.v),{near:16});return}
    if(v<-44&&!once.has('peace')){once.add('peace');scene(['g25']);return}
    if(v<plan.desk+4.2&&abs(H.look.u)<4){
      go('ask');hall.write(['CO SI PŘEJETE','K VÁNOCŮM?'],{size:120});H.text=0
      scene(['g26',{choose:[{label:'Ať mi dá každej svatej pokoj!',talk:['d08']},{label:'Nic. Jenom klid.',talk:['u07']}],wait:60},
        {do:'grant'},'g27','f15','g28',{do:'count'},'g29','u02'],()=>go('back'))
      return
    }
    if(calm>(told?5.5:3)&&told<notices.length&&E.far(notices[told],mouth()))told++
  }

  // --- The wish --------------------------------------------------------------
  const spoken=['HOUBAŘ','JELEN','SÝKORKA','PES','KANEC','BĚŽEC','SRNA','ŽENICH','NEVĚSTA','JEŽÍŠEK Z PARDUBIC','HAJNÝ','ZAJÍC','VEVERKA','ČERVENKA','PANÍ SE PSEM','KLUK']
  const actions={
    grant(){
      hall.write(['PŘÁNÍ','PŘIJATO'],{size:170});H.text=1;hall.ripple(0,plan.screen.v,1.4);H.glitch=.6;E.after(.8,()=>{H.glitch=0})
      let t=0;return dt=>(t+=dt)>1
    },
    // It counts them. Slowly at first, so that one understands what it means.
    count(){
      let t=0,shown=0,ended=0
      E.sound('power-down',spot(0,hall.bottom+6,-40),{near:20,fall:.6,gain:.9})
      return dt=>{
        t+=dt
        const k=clamp(t/8.2,0,1),n=max(1,ceil(412*(1-k)**1.8))
        if(n!==shown&&(n<14||t-ended>.07)){
          ended=t;shown=n;effect('count',{gain:.7});hall.ripple(0,plan.core.v,.35)
          hall.write([n>1?spoken[n%spoken.length]:'FRANTIŠEK',String(n),'ŽIVÝCH V OKRUHU 1 KM'],{size:[64,250,58]})
        }
        for(let i=0;i<17;i++)if(k>.12+.86*(16-i)/16)H.tubes[i]=0
        H.pupil=.4-.28*k
        if(k<1)return false
        if(!once.has('red')){once.add('red');ended=t;H.mood=1;H.alarm=1;H.wrath=.5;H.slime=1;E.sound('deep',spot(0,hall.bottom,-40),{near:40,fall:.5});E.shakeIt(.8)}
        return t-ended>2.6
      }
    }
  }
  function back(player,dt,v){
    H.alarm=1
    if(since>1&&!once.has('merry')){once.add('merry');hall.write(['VESELÉ VÁNOCE,','FRANTIŠKU'],{size:120})}
    if(v>-40&&!once.has('party')&&!E.speaking){once.add('party');E.far('g48',mouth());recall=6}
    // Something in the racks still quarrels.
    if((recall-=dt)<0&&!E.speaking){
      recall=3.2+2.4*random()
      const id=memories[said++%memories.length],side=random()<.5?-1:1
      hall.ripple(side*4,v-5,.8)
      E.far(id,spot(side*(3.4+3*random()),hall.bottom+1.6,v-3+6*random()),{as:'regal',radio:true,rate:.80+.10*random()})
    }
    if(hall.inCage(H.look.u,v)&&v>cage.back+1.3&&v<-2){
      go('close');E.halt?.();scene(['g30'])
    }
  }
  // What Franta has to say about the things that lie around here.
  const finds={boots:['u11',2.6],coffee:['u12',2.3],venca:['u13',2.6],vacancy:['u14',2.6],chair:['u15',2.4],slime:['u16',2.2]}
  let heed=0
  function notice(){
    const spots=hall.remains?.points,{u,v}=H.look
    if(!spots||E.talking||E.speaking||!['walk','ask','back'].includes(phase)||time<heed)return
    const yaw=E.player.yaw-gate.yaw,s=sin(yaw),c=Math.cos(yaw)
    for(const name in finds){
      const [line,near]=finds[name],q=spots[name],x=q.u-u,z=q.v-v,d=hypot(x,z)
      if(once.has('saw '+name)||d>near||x*s-z*c<d*.72)continue
      if(E.solo(line)!==false){once.add('saw '+name);heed=time+4}
      return
    }
  }
  // One of them crosses the bridge ahead. On the way back it stands in the gap
  // between the blocks, and in the end in the middle, where he has just been.
  function haunt(v){
    notice()
    if(phase==='walk'&&v<-25&&!once.has('bridge')){once.add('bridge');guest.show(-9,-47.6,PI/2,hall.bottom+5.535).walk(9,-47.6,1.9)}
    if(once.has('bridge')&&!once.has('over')&&!guest.walking){once.add('over');guest.hide()}
    if(phase==='back'&&v>-50&&!once.has('gap')){once.add('gap');guest.show(4.1,-34.6,-PI/2)}
    if(once.has('gap')&&v>-32.5&&!once.has('past')){once.add('past');guest.hide()}
    if(phase==='close'&&!once.has('last')){once.add('last');guest.show(0,-17,0)}
    if(H.lift>-37&&once.has('last')&&!once.has('end')){once.add('end');guest.hide()}
  }
  // The stuff between the racks is never quite still, and it has grown lately.
  let ooze=2,drip=1
  function oozing(v,dt){
    if(H.power<.5||v>-6)return
    const q=hall.remains?.points.slime;if(!q)return
    if((ooze-=dt*(.4+H.slime))<0){ooze=1.6+4*random();E.sound('slime',spot(q.u+random()*.8,hall.bottom+.6,q.v+(random()-.5)*5),{offset:.8*Math.floor(random()*5),duration:.8,near:1.6,fall:1.3,gain:.5+.4*H.slime})}
    if((drip-=dt)<0){drip=.7+2.6*random();const side=random()<.5?-1:1;E.sound('drip',spot(side*(2.4+random()),hall.bottom+.05,v-6+12*random()),{offset:.5*Math.floor(random()*12),duration:.5,near:1.4,fall:1.2,gain:.45})}
  }
  function rise(player,dt){
    if(phase==='close'){
      H.gate=max(0,H.gate-dt*1.1)
      if(since>1.5&&H.gate===0){go('rise');speed=0;H.gone=2;E.sound('lift-start',spot(0,H.lift,-3),{near:4,gain:.8})}
      return
    }
    speed+=(min(4.3,.25+1.3*-H.lift)-speed)*min(1,dt*.9)
    const y=min(0,H.lift+speed*dt);player.y+=y-H.lift;H.lift=y;riding=min(1,speed/2.6)
    // Row by row it goes dark. The eye closes last.
    H.gone=max(-95,H.gone-dt*17);H.alarm=max(0,H.alarm-dt*.25)
    if(H.lift>-31)H.lid=0
    if(H.lift>-36&&!once.has('coffin')&&!E.speaking){once.add('coffin');E.far('g64',mouth())}
    if(H.lift>-15&&!once.has('faint')){once.add('faint');H.cabin=.5}
    if(H.lift>-3.4&&!once.has('brake2')){once.add('brake2');E.sound('lift-stop',spot(0,H.lift,-3),{near:4,gain:.8})}
    if(H.lift>-1.2)H.cabin=0
    if(y>=-.004){H.lift=0;riding=0;go('top')}
  }
  function surface(){
    inside=false;E.scene.add(E.gear.root);quietForest()
    gateway.lamps=0;gateway.stand(0);H.power=0;go('up')
    E.emerge()
    E.after(1.0,()=>{gateway.lamps=1});E.after(2.4,()=>{gateway.wanted=1})
  }

  // --- What one should not touch ------------------------------------------------
  const {plug}=hall
  function unplug(){
    H.plug=1;H.power=0;E.sound('power-down',spot(plug.u,hall.bottom+1,plug.v),{near:9,gain:.9});hall.ripple(plug.u,plug.v,0)
    E.after(2.8,()=>{H.power=1;E.sound('power-up',spot(0,hall.bottom+4,plan.core.v),{near:20,fall:.6,gain:.9});H.alarm=1;hall.ripple(0,plan.core.v,1.6);scene(['g31'],()=>{if(phase!=='back')H.alarm=0})})
  }
  function offer(){
    if(!inside)return null
    const {u,v}=H.look
    if(!H.plug&&!E.talking&&!E.reaching&&hypot(u-plug.u,v-plug.v-.5)<1.25)return {d:.4,symbol:'hand',label:'Vytáhnout ze zásuvky',run(){const q=spot(plug.u,hall.bottom+.42,plug.v+.06);E.reach({at:()=>q,fist:true,turn:true,low:.5,near:.62,far:.95,stay:.5,pull:.30,then:unplug})}}
    return null
  }
  // Franta does things anyway.
  function use(id){
    if(id==='pee'&&!once.has('pee'))E.after(2.2,()=>{if(inside&&!E.talking){once.add('pee');scene(['g32'])}})
    if(id==='shout')E.after(1.7,()=>{hall.ripple(H.look.u,H.look.v,1.2);if(inside&&!E.talking)E.soon('d08',spot(4,hall.bottom+2,H.look.v-6),{as:'regal',radio:true,rate:.78})})
  }
  function strike(){
    const {u,v}=H.look,yaw=E.player.yaw-gate.yaw,p=E.player,front=V(u+.9*sin(yaw),p.y-base-.25,v-.9*Math.cos(yaw))
    if(abs(front.x)<plan.first-.25||v>-10)return false
    E.after(.42,()=>{
      effect('boom',{gain:.4});E.shakeIt(.35);hall.ripple(front.x,front.z,2)
      for(let i=0;i<34;i++)crumbs.emit('spark',front,{x:(random()-.5)*2.6-Math.sign(front.x)*1.6,y:.6+2.2*random(),z:(random()-.5)*2.6},{size:.012+.012*random(),life:.5+.6*random()})
      if(!once.has('axe')&&!E.talking){once.add('axe');E.after(.9,()=>scene(['g33']))}
    })
    return true
  }

  const goals={below(){
    const lift={name:'Výtah',...at(0,-3.6)}
    if(phase==='walk')return {text:'Dojdi na konec sálu',name:'Konec sálu',...at(0,plan.desk+2.6)}
    if(phase==='ask')return {text:'Řekni, co si přeješ'}
    if(phase==='back')return {text:'Vrať se k výtahu',...lift}
    if(['close','rise','top'].includes(phase))return {text:'Jeď nahoru'}
    return {text:'Sjeď dolů'}
  }}
  function step(player,dt){
    since+=dt
    if(!inside)return
    time+=dt
    const [u,v]=toSite(player.x,player.z);H.look.u=u;H.look.v=v;H.look.y=player.y-base
    H.voice=E.humming||0
    if(phase==='down')sink(player,dt)
    else if(phase==='land')land(dt)
    else if(phase==='walk')walk(v,dt)
    else if(phase==='back')back(player,dt,v)
    else if(phase==='close'||phase==='rise')rise(player,dt)
    else if(phase==='top'&&since>.7){surface();return}
    // Where words appear the eye steps back, and afterwards it looks again.
    if(once.has('eye')){H.eye+=clamp((H.text>.4?.16:1)-H.eye,-dt*1.4,dt*.5);if(phase!=='rise'&&H.eye>.55)H.lid=1}
    if((phase==='back'||phase==='close')&&since>7)H.text=max(0,H.text-dt*.5)
    if((phase==='ask')&&since>1.5&&!once.has('red'))H.text=min(1,H.text+dt)
    if(once.has('red'))H.wrath=min(130,H.wrath+dt*(6+H.wrath*.8))
    view.rattle=riding
    const deep=smooth(-H.lift,16,44)*(phase==='rise'?.7:1),p=V()
    loops.hum.follow(player,spot(0,hall.bottom+6,min(-14,v-8)),.5*deep*H.power*(.75+.35*H.mood))
    p.copy(spot(u<0?-3.2:3.2,hall.bottom+1.5,v));loops.near.follow(player,p,.35*deep*H.power*(v<-10&&v>-59?1:0))
    loops.gurgle.follow(player,spot(u<0?-plan.core.u:plan.core.u,hall.bottom+2.6,plan.core.v),.5*deep*H.power)
    loops.lift.follow(player,spot(0,H.lift+4.4,-3.6),.7*riding)
    oozing(v,dt);haunt(v);guest.update(dt,H.look)
    hall.update(dt);crumbs.update(dt,E.pixels?.()||800)
  }
  return {
    hall,confine,step,begin,goals,actions,offer,use,strike,mouth,
    get below(){
      if(inside)return hallward
      const p=E.player;return gateway.within(...toSite(p.x,p.z),p.y-1.32-base)?porch:null
    },
    get inside(){return inside},set inside(v){inside=v},get phase(){return phase},
    emit(kind,p,v,o){const [a,b]=toSite(p.x,p.z),w=V(v.x,v.y,v.z).applyQuaternion(turn);crumbs.emit(kind,{x:a,y:p.y-base,z:b},w,o)},
    cage:at(0,-3.4),
    dispose(){for(const l of Object.values(loops))l.stop();guest.dispose();hall.dispose()}
  }
}
