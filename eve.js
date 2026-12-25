import * as T from './vendor/three.module.min.js'
import {approach,lines,memory,people as script,reading} from './story.js'
import {later,lineOf,linesOf,remainder} from './later.js'
import {Sewing,bottle,cloth,sack,wearMaterial} from './wear.js'
import {clamp,company,gap,thickets} from './cast.js'
import {menagerie,wildLife} from './beasts.js'
import {campfire,dust,lob,snowballs} from './dust.js'
import {attention,roles,spokenTo} from './roles.js'
import {tempers} from './temper.js'
import {asides} from './asides.js'
import {deeds} from './deeds.js'
import {entrance} from './bunker.js'
import {descent} from './descent.js'
import {clues} from './clues.js'
import {quest} from './quest.js'
import {aftermath,late} from './aftermath.js'
import {police,policeLines} from './police.js'
import {robots} from './robots.js'
import {clipSeconds,effect,isPlaying,lineReady,loopAt,openPack,prepareClips,soundAt,speak,winterAir} from './audio.js'
import {duskAt} from './winter.js'
import {sign,start as origin} from './ecology.js'
import {fromSite,gate,toSite} from './gate.js'
import {kuba} from './rules.js'

const {PI,sin,cos,min,max,abs,hypot,atan2,random,floor}=Math
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const members={houbar:['houbar'],santa:['santa'],bezec:['bezec'],par:['tomas','klara'],pani:['pani'],hajny:['hajny'],kluk:['kluk'],babka:['babka']}
const earshot={houbar:7.4,santa:6.2,bezec:11,par:6.4,pani:7.2,hajny:6.4,kluk:6.2,babka:3.2}
const loud=/shout|furious|triumph|panick|panicking/

export function freshEve(){
  return {people:memory(),now:0,tree:null,gifts:0,wood:0,sips:0,tipsy:0,axeOut:false,felled:[],cut:[],dog:'walk',nose:false,engaged:false,
    flask:6,bladder:1,over:null,quiet:0,best:0,broken:0,told:[],chase:0,fire:null,step:'smoke'}
}

// Two people who talk to a stranger remember it. This is the whole evening:
// who notices Franta, who answers, what he does and what comes of it.
export async function christmasEve(ctx){
  const {scene,world,uniforms,snow,solid,barriers,saved,log,smallTree,felling,gear,camera}=ctx
  const ground=snow.ground,tracks=snow.tracks,surface=snow.height
  const state=Object.assign(freshEve(),saved);state.people=memory(state.people);state.chase=0;state.heard=null
  if(saved&&!saved.step)state.over=state.party=null
  const woods=thickets(solid),root=new T.Group();root.matrixAutoUpdate=false;scene.add(root)
  const cloths=wearMaterial(uniforms,{settled:{value:.35}}),snowy=wearMaterial(uniforms,{settled:{value:0}})
  winterAir(true)
  Object.assign(lines,policeLines)
  let unpacked=false
  openPack('zima.bin').then(()=>openPack('hlasy.bin')).then(()=>openPack('klid.bin')).then(()=>openPack('policie-zvuk.bin')).then(()=>openPack('reakce.bin')).then(()=>{unpacked=true})
  // People walk around young spruces and do not wade through their boughs.
  for(const c of felling.conifers)if(c.s>.9)woods.add({x:c.x,z:c.z,y:ground(c.x,c.z),r:.10+.09*c.s,h:c.s*.8,get gone(){return c.gone}})
  const cast=await company({parent:root,uniforms,ground,tracks,woods})
  const beasts=await menagerie({parent:root,uniforms,ground,tracks,woods,data:cast.data})
  const {people}=cast,powder=dust(root,uniforms,ground)
  // What is spilled in the cellar must not land in the snow above it.
  let deep=null
  const puffs={...powder,emit(...a){deep?.inside?deep.emit(...a):powder.emit(...a)},puff(...a){deep?.inside||powder.puff(...a)},chips(...a){deep?.inside||powder.chips(...a)}}
  const prints={...tracks,stamp(...a){deep?.inside||tracks.stamp(...a)}}
  const balls=snowballs(root,snowy,{ground,woods,puffs,tracks,wall:p=>{const [u,v]=toSite(p.x,p.z);return gateway.solidAt(u,p.y-gateway.work.floor,v)}})
  // Shadows lie on the snow, not down in the prints.
  const crust=(x,z)=>surface(x,z)+.015
  for(const a of [...cast.list,...beasts.all])a.over=crust
  for(const a of cast.list)a.thud=(p,k)=>{
    puffs.puff(p,{amount:.8+1.4*k,speed:1.1,size:.13});E.sound('snow-load',p,{offset:1.2,duration:.7,gain:.35+.4*k,near:2.5})
  }
  const fire=campfire(root,uniforms,cloths),crackle=loopAt('fire',1,13,{near:1.9,fall:1.25})
  const look={x:0,y:0,z:0},view={turn:0,roll:0,lift:0}
  let hud=null,hooks={},talk=null,single=null,asked=0,player={x:origin.x,z:origin.z,y:2,yaw:0,pitch:0,pace:0},frame=0,quietFor=0,shake=0,fallen=0

  function place(o,r,extra={}){const b={x:o.x,z:o.z,r,...extra};barriers.push(b);woods.add(b);solid.push(b);return b}
  // Karel's log, his sack and the little tree he cannot stand any more.
  const seat=woods.spot(10.6,-12.6,1.25,1.4),facing=atan2(-1-seat.x,-5-seat.z)
  const bench={x:seat.x,z:seat.z,yaw:facing}
  {
    const c=cos(facing),s=sin(facing),y=ground(seat.x,seat.z),back=-.07
    const end=k=>V(seat.x+c*k+s*back,ground(seat.x+c*k,seat.z-s*k)+.22,seat.z-s*k+c*back)
    log(end(-.95),end(.85),.235,.215)
    for(const k of [-.7,0,.7])place({x:seat.x+c*k+s*(back-.05),z:seat.z-s*k+c*(back-.05)},.22)
    const bag=new T.Mesh(sack(),cloths);bag.position.set(seat.x+c*.86+s*.42,ground(seat.x+c*.86,seat.z-s*.86)-.02,seat.z-s*.86+c*.42);bag.rotation.y=facing+.6;bag.scale.setScalar(1.05)
    for(let i=0;i<3;i++){const b=new T.Mesh(bottle({glass:[.22,.10,.04]}),cloths),a=i*2.1;b.position.set(seat.x-c*(.62+.13*i)+s*(.36+.1*i),y+.02,seat.z+s*(.62+.13*i)+c*(.36+.1*i));if(i){b.rotation.set(PI/2-.12,0,a);b.position.y+=.035}root.add(b)}
    root.add(bag)
  }
  // Another log by the signpost, facing a place where a fire would burn well.
  const pit=woods.spot(sign.x+3.4,sign.z+1.6,1.9),rest=woods.spot(pit.x-.3,pit.z-2.2,.62),turned=atan2(pit.x-rest.x,pit.z-rest.z)
  const homeSeat={x:rest.x,z:rest.z,yaw:turned,y:ground(rest.x,rest.z)+.44,pit}
  {
    const c=cos(turned),s=sin(turned),end=k=>V(rest.x+c*k-s*.07,ground(rest.x+c*k,rest.z-s*k)+.215,rest.z-s*k-c*.07)
    log(end(-1.0),end(.72),.225,.205)
    for(const k of [-.75,-.15,.45])place({x:rest.x+c*k-s*.12,z:rest.z-s*k-c*.12},.21)
  }
  const twig=woods.spot(seat.x+cos(facing)*1.9+sin(facing)*.5,seat.z-sin(facing)*1.9+cos(facing)*.5,.4)
  const present=smallTree(1.45,7);present.position.set(twig.x,ground(twig.x,twig.z)-.03,twig.z);present.visible=!state.presentTaken
  scene.add(present)
  const hill=woods.spot(3.4,-4.4,1.2,1.2),snowman=buildSnowman(hill,facing)
  function buildSnowman(p){
    const s=new Sewing(),coal=[.05,.05,.055],y=ground(p.x,p.z)
    // Three rolled balls, none of them round, with snow patted into the joints.
    const parts=[[.33,.45,.86,1],[.885,.315,.90,2.3],[1.325,.218,.97,4.1]]
    const skin=([h,r,q,k],a,b,out=0)=>{
      const c=Math.exp(-(((a-.42)/.30)**2))*(.10+.07*sin(3*b+k)+.05*sin(5*b+2*k))
      const l=1+sin(a)*(.034*sin(2*b+3*a+k)+.026*sin(3*b-2*a+2*k)+.016*sin(5*b+4*a+3*k))+c+out/r
      return V(r*l*sin(a)*cos(b),h-r*q*l*cos(a),-r*l*sin(a)*sin(b))
    }
    const h=new Sewing()
    for(const p of parts)(p===parts[2]?h:s).sheet(30,42,(u,v)=>skin(p,u*PI,v*2*PI),[.3*p[3]%1,.5,.5],cloth.snow,{closed:true,scale:[3,2]})
    // Coal for eyes, mouth and buttons, pressed in from the front.
    const press=(p,up,side,r)=>(p===parts[2]?h:s).ball(skin(p,PI/2+up,-PI/2+side,-r*.25),r,coal,cloth.felt,1,7,9)
    for(const k of [-1,1])press(parts[2],.36,k*.38,.021)
    for(const k of [-2,-1,0,1,2])press(parts[2],-.44+.045*k*k,k*.18,.0115)
    for(const k of [-.34,.02,.38])press(parts[1],k,.02,.021)
    for(const k of [-1,1]){
      s.tube([V(k*.26,.98,0),V(k*.48,1.06,.05),V(k*.70,1.22,.08)],u=>.013-.006*u,6,[.22,.16,.11],cloth.wood,[1,3])
      s.tube([V(k*.60,1.14,.07),V(k*.72,1.13,.15)],.005,5,[.22,.16,.11],cloth.wood,[1,2])
    }
    // An old enamel pot keeps his head warm.
    const enamel=[.34,.12,.11],tilt=u=>V(.015+.045*u,1.475+.205*u,-.015-.045*u)
    h.tube([tilt(0),tilt(1)],u=>.158-.006*u,30,enamel,cloth.glass,[4,1])
    h.sheet(4,30,(u,v)=>{const a=u*PI*2,b=v*2*PI,r=.160+.0065*cos(a);return tilt(0).add(V(r*cos(b),.0065*sin(a),-r*sin(b)))},[.10,.09,.10],cloth.glass,{closed:true})
    for(const k of [-1,1])h.tube([-.045,-.03,.03,.045].map((z,i)=>tilt(.34).add(V(k*(i%3?.195:.150),0,z))),.0075,8,[.10,.09,.10],cloth.glass,[2,1],false)
    const body=new T.Mesh(s.geometry(),snowy);body.position.set(p.x,y-.05,p.z);body.rotation.y=atan2(-p.x,-1-p.z);root.add(body)
    const head=new T.Mesh(h.geometry(),snowy);body.add(head)
    const n=new Sewing();n.tube([V(0,1.335,.19),V(0,1.325,.36)],u=>.032*(1-u*.72)*(1+.10*sin(u*60)),9,[.36,.22,.13],cloth.wicker,[1,1])
    const nose=new T.Mesh(n.geometry(),cloths);nose.position.copy(body.position);nose.rotation.copy(body.rotation);nose.visible=!!state.nose;root.add(nose)
    const post=place(p,.46,{y,h:1.75})
    // Even snow has only so much patience. The head rolls and lies there.
    let blows=0,roll=null
    function behead(from){
      if(roll||head.userData.off)return
      const a=atan2(p.x-from.x,p.z-from.z)-body.rotation.y
      roll={t:0,a};head.userData.off=true;nose.visible=false
    }
    function mend(){roll=null;blows=0;head.userData.off=false;head.position.set(0,0,0);head.rotation.set(0,0,0);post.h=1.75}
    function tumble(dt){
      if(!roll)return
      roll.t+=dt
      const t=min(1,roll.t/1.15),far=.95*(1-(1-t)**2),fall=min(1,(roll.t/.62)**2),turn=-1.9*(1-(1-t)**2),up=1.325-1.13*fall+.09*abs(sin(max(0,roll.t-.62)*9))*max(0,1-t)
      const q=new T.Quaternion().setFromAxisAngle(V(cos(roll.a),0,-sin(roll.a)),-turn),c=V(0,1.325,0).applyQuaternion(q)
      head.quaternion.copy(q);head.position.set(sin(roll.a)*far-c.x,up-c.y,cos(roll.a)*far-c.z)
      if(t===1){roll=null;post.h=1.15;puffs.puff({x:p.x,y:y+.3,z:p.z},{amount:1,speed:.7})}
    }
    // The furrows the balls left as they grew.
    for(const [i,bend] of [.9,-.7,.5].entries()){
      let x=p.x,z=p.z,a=i*2.2+.4
      for(let k=0;k<26+7*i;k++){a+=bend*.07;x+=.13*sin(a);z+=.13*cos(a);if(k>1&&woods.free(x,z,.2))tracks.stamp(x,z,a,'roll',.62-.012*k)}
    }
    return {at:p,nose,body,head,post,mend,behead,tumble,get whole(){return !head.userData.off},hit(from){if(++blows>2&&!head.userData.off){behead(from);return true}}}
  }

  const eyesOf=a=>({get x(){return a.x},get y(){return a.y+(a.name==='kluk'?1.28:1.6)},get z(){return a.z}})
  const eyes=new Map(Object.values(people).map(a=>[a,eyesOf(a)]))
  const E={world,ground:(x,z)=>deep?.inside?deep.below.ground(x,z):ground(x,z),surface,pixels:ctx.pixels,stride:ctx.stride,tracks:prints,woods,solid,barriers,puffs,balls,fire,people,beasts,state,uniforms,scene,root,cloths,snowy,bench,homeSeat,snowman,present,view,camera,place,gear,smallTree,felling,
    get player(){return player},look,get now(){return state.now},get talking(){return !!talk},get speaking(){return !!(talk||single||waiting.busy)},get climbing(){return !!player.climb},get down(){return fallen>0},get lampOn(){return uniforms.lamp.value.w>.2},
    eyes:a=>eyes.get(a),tell:(text,ms)=>hooks.tell?.(text,ms),changed:()=>hooks.changed?.(),
    solo,far,soon,bark,noise,knock,bonk,sip,pour,kidThrows,takeGift,hint,shakeIt,quake,lose,speaker,converseWith:begin,
    kneel:s=>work.kneel(s),halt:()=>work.halt(),mushrooms:()=>(hooks.basket?.()||0)+state.gifts,fade:(on,text,seconds)=>hud?.veil(on,text,seconds),read:paper=>hud?.read(paper),emerge:()=>after.emerge(),
    sound:(name,point,options)=>soundAt(name,point,player,options),
    boom:(point,gain=1)=>{soundAt('boom',point,player,{near:5,gain})||soundAt('tree-fall',point,player,{offset:8.4,duration:1.6,near:5,gain})},
    // Where a torn overall lies in the snow, far from the paths.
    grave:woods.spot(22.5,9.5,1.4,1.8),call:fromSite(0,0)
  }
  const gateway=E.gateway=await entrance(E),bunker=E.bunker=deep=descent(E),after=aftermath(E,{begin,finish:()=>hooks.finish?.()})
  E.goals={...bunker.goals,...after.goals}
  const clue=E.clues=await clues(E);E.posts=clue.posts
  E.wild=wildLife(E,beasts)
  const machines=E.robots=robots(E)
  machines.onEvent((kind,at)=>{
    if(kind==='servo')E.sound('servo',at,{offset:.75*floor(random()*8),duration:.75,near:2.5,gain:.5})
    else if(kind==='step')E.sound('robot-step',at,{offset:.8*floor(random()*5)+.22,duration:.58,near:4,gain:.8})
    else if(kind==='call')E.sound('robot-call',at,{offset:3*floor(random()*4),duration:3,near:9,gain:.55})
    else E.sound('eyes-off',at,{near:5,gain:.5})
  })
  // Bodies are obstacles too, for each other and for Franta.
  for(const a of [...cast.list,...beasts.all])barriers.push(a.barrier)
  const part=roles(E),plot=E.plot=quest(E,{begin})
  const patrol=E.police=police(E,{cut:endTalk,hurl})
  const doing={...part.actions,...plot.actions,...bunker.actions,...after.actions,...patrol.actions}
  const work=deeds(E)
  for(const id in people)part.start[id]?.()
  E.wild.restore();patrol.restore()
  after.restore()
  if(state.fire)fire.at(state.fire.x,ground(state.fire.x,state.fire.z)-.02,state.fire.z),fire.light(state.fire.left),E.hearth=place(state.fire,.42)

  // --- Voices -------------------------------------------------------------
  // Without sound the mouths still move for as long as the words take to read.
  const mime=seconds=>{let t=0;return {seconds,get over(){return t>=seconds},stop(){t=1e9},pass(dt){t+=dt},follow(){},level:()=>t<seconds-.1?max(0,.25+.4*sin(t*17)+.3*sin(t*9.3+1)):0}}
  // The machine can play back anybody (as, radio). Doors make voices dull.
  const bodyOf=who=>people[who]||E.police?.actors?.[who]
  const clipOf=id=>lines[id]?.[4]?.[0]||id
  const load=ids=>prepareClips(ids.map(clipOf))
  // still: only the lips move. through: somebody else's mouth says it.
  function speech(id,point,{as,radio,rate=1,muffled,still,through}={}){
    const [who,text,body,direction='',cut]=lines[id],own=who==='deda'&&!as,shout=loud.test(direction)&&!radio,actor=through?people[through]:as||own?null:bodyOf(who)
    const heard=speak(cut?cut[0]:id,{own,shout,part:cut?.slice(1,3),radio,rate,muffled,gain:who==='stroj'?1.2:1}),long=reading(text)*(own||actor?1:1.12)/rate
    const voice=heard||mime(long)
    if(!own&&!actor)point??=E.mouth()
    hud?.say(as||who,text)
    if(actor&&!actor.hidden&&!point)actor.say(still||through?null:body,voice,voice.seconds)
    if(own&&shout)noise(player.x,player.z,24)
    return {id,who,own,shout,voice,actor,point,body,left:voice.seconds+.6,total:voice.seconds+.6}
  }
  // A line is ready once it can be heard, or once it is clear that it cannot.
  const ready=id=>!isPlaying()||(clipSeconds(clipOf(id))?lineReady(clipOf(id)):unpacked)
  const waiting=later({free:()=>!talk&&!single,ready,load:id=>load([id]),now:()=>state.now,play(item){
    if(item.bark){bark(item.bark,item.id);return}
    single=speech(item.id,typeof item.point==='function'?item.point():item.point,item.options);single.item=item
  }})
  // Whoever is cut short in the first half says it again later.
  function cutShort(again){
    if(!single)return
    const {item,left,total}=single
    single.voice.stop();single.actor?.hush();single=null;E.humming=0;hud?.say(null)
    if(again&&item&&!item.again&&left>total*.5)waiting.add({...item,again:true},true)
  }
  function carry(s,dt){
    s.voice.pass?.(dt);s.left-=dt
    if(!s.own)s.voice.follow(player,s.point||s.actor.figure.bone('Head',V()),s.actor?s.shout?3.6:2.4:7.5)
    if(!s.own&&!s.actor)E.humming=s.voice.level()
    if(!s.voice.over&&s.left>0)return true
    if(s.actor)s.actor.hush();else E.humming=0
    hud?.say(null)
    return false
  }
  // force: true goes before everything else that waits, 'now' also ends a talk.
  function solo(id,force){
    if(!id)return false
    if(force==='now'&&talk)endTalk(true)
    if(force&&!talk)cutShort(true)
    const item={id,keep:force?12:60}
    if(!state.told.includes(id))state.told.push(id)
    if(!talk&&!single&&ready(id)&&(force||!waiting.busy)){single=speech(id);single.item=item;return true}
    return waiting.add(item,!!force)
  }
  function far(id,point,options){
    if(talk||single||waiting.busy)return false
    if(ready(id)){single=speech(id,typeof point==='function'?point():point,options);single.item={id,point,options};return true}
    return waiting.add({id,point,options})
  }
  // The same, but it can wait until the others have finished.
  function soon(id,point,options){return far(id,point,options)||waiting.add({id,point,options})}

  // --- Conversations --------------------------------------------------------
  function attend(a,on){
    a.busy=on
    if(on){a.halt();a.home={x:a.x,z:a.z};if(!a.seated)a.stance=a.female?'listenF':'listen'}
    else{if(!a.seated)a.stance=a.female?'idleF':'idle';a.face(null);a.figure.look=null}
  }
  // The machine speaks from a wall. A place then stands in for the body.
  E.mouth=()=>bunker.inside?bunker.mouth():E.posts?.nearest(player)||gateway.world(4.1,4.9,.3)
  function speaker(id){return soon(id,()=>E.mouth())}
  function begin(id,steps,kind,{place,then,actors:crew,range}={}){
    cutShort(true)
    const actors=crew||(members[id]||[]).map(n=>people[n]),passing=script[id]?.passing&&state.people[id].met<=script[id].passing&&kind!=='act'&&kind!=='scene'
    talk={id,steps:steps.slice(),kind,actors,passing,place,then,range,pause:kind==='meeting'?.05:0,wait:null,line:null,late:0,acted:[],asking:null}
    if(!passing&&kind!=='bark')work.halt()
    load(linesOf(steps).slice(0,8))
    // Whatever he was up to, now he has to listen.
    if(!passing)for(const a of actors){mood.drop(a);attend(a,true)}
    state.broken+=kind==='meeting'?1:0
  }
  function endTalk(cut){
    if(!talk)return
    const {id,actors,line,passing,kind,then}=talk,s=state.people[id]
    if(cut&&kind==='meeting'&&s){const rest=remainder(talk);if(rest)s.rest=rest;else s.met=max(0,s.met-1)}
    if(line){line.voice.stop();line.actor?.hush();hud?.say(null);E.humming=0}
    if(hud?.asking)hud.choose(null)
    talk=null
    if(!passing)for(const a of actors){attend(a,false);if(cut&&a.pose&&a.pose.left===Infinity)a.release()}
    part.settle();part.resume[id==='par'?'tomas':id]?.()
    if(s){s.heard=s.seen=state.now;if(kind!=='bark')s.last=state.now}
    then?.(cut);E.changed()
  }
  function bark(id,line){
    if(talk||!line)return false
    if(single)return waiting.add({id:line,bark:id,keep:9})
    const s=state.people[id];s.heard=state.now;s.barks++
    begin(id,[line],'bark')
    return true
  }
  // Whom everybody looks at during a line: the one who speaks, and the speaker
  // at the one he means.
  function heeds(line,actors){
    const map=new Map(),{actor,id}=line,other=people[spokenTo[id]]
    if(!actor)return map
    if(other)map.set(actor,other)
    for(const a of actors)if(a!==actor&&(a===other||!part.pair.includes(actor)||other))map.set(a,actor)
    return map
  }
  function converse(dt){
    const t=talk,far=min(...t.actors.map(a=>gap(a,player)),t.place?gap(t.place,player):Infinity)
    if(t.line&&t.line!==t.eyesOn){t.eyesOn=t.line;t.heed=heeds(t.line,t.actors)}
    for(const a of t.actors){
      // Two people who promise each other something have no eyes for Franta.
      if(part.vow&&part.pair.includes(a)){part.adore(a);continue}
      const to=t.heed?.get(a)
      a.figure.look=to?eyes.get(to):look
      if(!t.passing&&!a.pose&&!a.seated){
        // Some people do not let you walk away in the middle of a quarrel.
        const chasing=['houbar','hajny','babka'].includes(t.id)&&far>4.4&&gap(a,a.home)<13
        // Whoever is still on the way to the others goes on walking.
        if(a.slot&&gap(a,a.slot)>.6){if(!a.moving)a.go(a.slot,{speed:2});continue}
        if(chasing)a.go({x:player.x,z:player.z},{speed:1.75});else if(a.moving&&far<3)a.halt()
        if(!a.moving)a.face(to&&part.pair.includes(a)&&part.pair.includes(to)?to:player)
      }
    }
    if(far>(t.range||(t.passing?34:t.id==='babka'?26:t.kind==='scene'?21:15.5))){
      const left=!t.passing&&['meeting','bark'].includes(t.kind)&&t.actors[0]
      endTalk(true)
      if(left)mood.deed('leave',{who:left.name})
      return
    }
    if(t.line){if(carry(t.line,dt))return;t.line=null;t.pause=.16+.16*random()}
    if(t.wait){if(!t.wait(dt))return;t.wait=null}
    if((t.pause-=dt)>0)return
    const next=t.steps[0]
    if(next===undefined){endTalk();return}
    const words=lineOf(next)
    if(words){
      // Give the decoder a moment, then go on with subtitles alone.
      if(!ready(words)&&t.late<2.5){t.late+=dt;load([words]);return}
      t.late=0;t.steps.shift();t.line=next.line?speech(words,next.at,next):speech(words)
      load(linesOf(t.steps).slice(0,3))
      return
    }
    t.steps.shift()
    if(next.choose){
      let picked=null,left=next.wait||11
      load(linesOf([next]))
      hud?.choose(next.choose.map(o=>o.label),i=>picked=i);t.asking=next
      t.wait=dt=>{
        left-=dt
        if(picked===null&&left<0){hud?.choose(null);picked=0}
        if(picked===null)return false
        t.asking=null;const o=next.choose[picked];if(state.people[t.id])state.people[t.id].mood+=o.mood||0;t.steps.unshift(...o.talk);hooks.choice?.(t.id,picked)
        return true
      }
    }else if(next.do){const f=doing[next.do];t.acted.push(next.do);t.wait=f?f(t):null}
    else if(next.if)t.steps.unshift(...[].concat(next.if(state.people[t.id],flags())?next.yes:next.no))
  }
  const flags=()=>({axeOut:state.axeOut,felled:state.felled.length,tree:!!state.tree,climbing:!!player.climb,dogFound:state.dog==='found'})
  function notice(){
    let plan=null
    if(talk||single||waiting.busy||player.photo||fallen>0||work.busy)return
    let best=null,close=Infinity
    const near=[]
    for(const id in members){
      const a=members[id].map(n=>people[n]).filter(p=>!p.hidden)
      if(!a.length||a.some(p=>p.busy||p.guest)||!hud)continue
      const d=min(...a.map(p=>gap(p,player)))
      if(d>max(earshot[id],plot.scene(id)?.reach||0)*(id==='hajny'&&state.heard?.7:1))continue
      if(id==='hajny'&&(state.chase>0||state.bribed&&state.people.hajny.met<2&&d>3))continue
      if(id==='babka'&&(state.over||player.climb&&state.now%7>1||people.babka.hidingNear&&(state.sniffed||0)<2))continue
      if(player.climb&&id!=='babka'&&id!=='kluk')continue
      near.push(id)
      // What the story needs comes before everything else.
      const own=plot.scene(id)
      if(own&&d<own.reach){
        const s=state.people[id];s.met++;s.heard=state.now
        begin(id,own.steps,'scene',{then:own.then});return
      }
      // The closest one who has something to say speaks first.
      if(d<close){const p=approach(id,state.people[id],state.now,flags());if(p){best=id;close=d;plan=p}}
    }
    for(const id of near)state.people[id].seen=state.now
    if(!best)return
    const s=state.people[best]
    if(plan.again)s.rest=null;else if(plan.kind==='meeting')s.met++;else s.barks++
    s.heard=state.now
    begin(best,fresh(best,plan),plan.kind)
  }

  // Old grudges come first, and small talk is never the same twice.
  function fresh(id,plan){
    const sore=mood.grudge(id)
    let {steps}=plan
    if(plan.idle){const next=id==='pani'&&state.dog==='lost'?'p04':mood.chat(id,script[id].barks);if(next)steps=[next]}
    return sore?plan.idle?[sore]:[sore,...steps]:steps
  }

  // --- What Franta says to himself ------------------------------------------
  const musings=['d02','f43','d04','d03','d06','d05']
  let muse=30
  function wander(dt){
    const people_=Object.values(people).some(a=>!a.hidden&&gap(a,player)<13)
    quietFor=talk||single||people_?0:quietFor+dt
    state.quiet=quietFor;state.best=max(state.best,quietFor)
    if(state.now>1.2&&!state.told.includes('d01'))solo('d01')
    if(quietFor>9&&(muse-=dt)<0){const next=musings.find(m=>!state.told.includes(m));if(next){solo(next);muse=48+30*random()}}
    if(duskAt(state.now)>.72&&!state.told.includes('d69')&&quietFor>4)solo('d69')
  }

  // --- Snowballs --------------------------------------------------------------
  const targets=Object.values(people)
  for(const a of targets)a.height=a.tall=a.name==='kluk'?1.42:a.name==='santa'?1.36:1.82
  for(const b of beasts.all){b.height=b.kind.leg*1.7+.2;b.wide=b.kind.length*.55}
  const me={get x(){return player.x},get y(){return player.y-1.35},get z(){return player.z},height:1.6,wide:.3,me:true}
  // The machine keeps accounts of everything that is done to its house.
  let bill=0
  function complain(id,seconds){
    if(state.told.includes(id)||late.includes(state.step))return
    setAt(seconds,()=>{if(!state.told.includes(id)&&speaker(id))state.told.push(id)})
  }
  function onHit(target,p,ball,tree,wall){
    if(wall&&!ball.owner&&++bill>2)complain('g63',1.2)
    E.sound('snowball',p,{offset:random()<.5?0:.8,duration:.5,near:2.4})
    if(!target){
      if(tree&&tree===snowman.post){if(snowman.hit(ball.owner||player)){E.solo(mood.pick('deda','snowman'));setAt(1.2,()=>mood.event('snowman',13,{from:snowman.at,most:2}))}return}
      if(tree?.struck)tree.struck(p);else if(tree)shower(tree,p)
      // It went past somebody's ear.
      if(!ball.owner&&!wall)mood.passed(targets.filter(a=>!a.hidden&&gap(a,p)<2.6).sort((a,b)=>gap(a,p)-gap(b,p))[0])
      return
    }
    if(target===me){
      hud?.splat();view.kick=max(view.kick||0,.10);mood.struck(ball.owner)
      if(ball.owner?.name==='kluk'&&!talk&&!single&&!mood.runs.has('kluk'))far(mood.pick('kluk','won'))
      return
    }
    if(!(target.name in people)){if(target.kind.foot==='boar')E.wild.charge();else E.wild.noise(p.x,p.z,9);if(target===beasts.dog)target.wag=2;return}
    // Somebody else's snowball that was meant for Franta.
    if(ball.owner){target.settled.value=min(1,target.settled.value+.25);aside.hit(target,ball.owner);return}
    if(target===people.vrana||target===people.holub){patrol.hit(target);return}
    const l=hypot(ball.v.x,ball.v.z)||1
    mood.deed('ball',{who:target.name,from:{x:p.x,y:p.y,z:p.z},dir:{x:ball.v.x/l,z:ball.v.z/l}})
  }
  function hurl(a,miss,aim=player){
    a.act('throw',{at:aim,onRelease(hand){
      if(a.hidden||a.dead)return
      const to={x:aim.x+(aim.vx||0)*.6+(random()-.5)*miss*2,y:(aim===player?player.y-.05:aim.y+(aim.tall||1.8)*.72)+(random()-.5)*miss,z:aim.z+(aim.vz||0)*.6+(random()-.5)*miss*2}
      const [from,v]=part.throwFrom(a,to,10,V(hand.x,hand.y,hand.z));balls.throw(from,v,a)
      E.sound('snowball',from,{offset:.02,duration:.10,gain:.25})
    }})
  }
  function kidThrows(miss){hurl(people.kluk,miss)}
  // Snow lets go of the boughs above.
  function shower(tree,p,amount=1){
    const h=tree.h||4;if(h<2)return
    for(let i=0;i<4*amount;i++){const a=random()*2*PI,r=.3+random()*min(1.8,h*.12);puffs.puff({x:tree.x+cos(a)*r,y:(tree.y??ground(tree.x,tree.z))+min(h*.8,2.4+random()*3.4),z:tree.z+sin(a)*r},{amount:.8,speed:.35,up:-.4,size:.16,life:1.6})}
    E.sound('snow-load',{x:tree.x,y:(tree.y||0)+2,z:tree.z},{offset:1.2,duration:1.3,gain:.8,near:3})
  }
  E.shower=shower

  // --- Small helpers of the evening ------------------------------------------
  const queue=[]
  const setAt=(seconds,run)=>queue.push({left:seconds,run})
  E.after=setAt
  function shakeIt(k){shake=min(1.4,shake+k)}
  function noise(x,z,range,chop){
    E.wild?.noise(x,z,range)
    if(chop&&!state.bribed&&gap(people.hajny,{x,z})<60&&!state.chase)state.heard={x,z,left:75,looked:gap(state.heard||people.babka,{x,z})<3&&state.heard?.looked}
  }
  let side=1,steadyHead=1
  const still=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  function knock(k,by,words){
    if(fallen>0)return
    fallen=2.6*k;shakeIt(1);effect('thud',{gain:1});if(player.climb)work.drop()
    puffs.puff({x:player.x,y:player.y-1,z:player.z},{amount:2.4,speed:1.5,size:.14})
    const cry=words||mood.pick('deda','shove');load([cry]);setAt(.7,()=>solo(cry,'now'));mood.fell(by);tracks.stamp(player.x,player.z,player.yaw,'sit',1)
    if(by){const d=max(.2,gap(by,player));side=(by.x-player.x)*cos(player.yaw)+(by.z-player.z)*sin(player.yaw)>0?-1:1;player.vx+=(player.x-by.x)/d*3;player.vz+=(player.z-by.z)/d*3}
  }
  function bonk(){effect('bonk',{gain:1});shakeIt(.9);view.kick=.5;hud?.stars()}
  function pour(){effect('bottle',{offset:.1,duration:.8,gain:.8})}
  function sip(what){
    state.sips++;state.tipsy=min(1,state.tipsy+.34);effect('bottle',{gain:.9});E.changed()
    if(what)E.tell(what+' hřeje až do paty.')
  }
  function takeGift(){
    puffs.puff(present.position,{amount:1});state.presentTaken=true
    if(state.tree)present.visible=false;else{state.tree='gift';work.carry(present,1.45)}
    E.changed()
  }
  function hint(text){hooks.guide?.();E.tell(text,4200)}
  // Something very large moves under the forest. Every bough lets go.
  function quake(k){
    shakeIt(.9*k);state.shaken=state.now
    E.sound('rumble',fromSite(0,0),{near:26,fall:.7,gain:k})||E.sound('tree-fall',fromSite(0,0),{offset:7.5,duration:4,near:22,fall:.7,gain:k})
    const list=woods.near(player.x,player.z).filter(t=>t.h>5&&gap(t,player)<13).slice(0,7)
    list.forEach((t,i)=>setAt(.25+.22*i,()=>shower(t,player)))
  }
  function lose(){
    const g=E.grave
    state.dog='lost';state.dogAt=woods.spot(g.x+1.1,g.z+.5,.35);E.wild.dog('bolt');E.changed()
  }

  // --- Everybody at one fire ---------------------------------------------------
  const party={on:false,begun:false,cheered:false,time:0,guests:[]}
  E.feast=()=>{
    const f=homeSeat.pit,{babka}=people
    state.fire={x:f.x,z:f.z,left:900};fire.at(f.x,ground(f.x,f.z)-.02,f.z);fire.light(900);work.hollow(f);fire.lay(2);fire.heat.value=.8;if(E.hearth)E.hearth.gone=true;E.hearth=place(f,.42)
    party.on=true;party.time=0;party.guests=Object.values(people).filter(a=>a!==babka)
    party.guests.forEach((a,i)=>{
      const t=homeSeat.yaw+(i-(party.guests.length-1)/2)*.62,r=1.95+.28*(i%2),p=woods.spot(f.x+sin(t)*r,f.z+cos(t)*r,.24)
      a.put(p.x,p.z,atan2(f.x-p.x,f.z-p.z));a.guest=true
    })
    const c=cos(homeSeat.yaw),s=sin(homeSeat.yaw);babka.put(homeSeat.x+c*.3+s*.55,homeSeat.z-s*.3+c*.55,homeSeat.yaw+PI);babka.guest=true
    const d=woods.spot(f.x+1.3,f.z-1.6,.3);beasts.dog.put(d.x,d.z);E.wild.dog('stay')
  }
  function gather(dt){
    if(!party.on||party.cheered)return
    party.time+=dt
    const f=state.fire,babka=people.babka
    for(const a of party.guests){
      if(!a.moving&&!a.busy){a.face(f);a.figure.look=party.time%9<5?{x:f.x,y:a.y+.7,z:f.z}:look;a.restMood={smile:.6};if(random()<dt*.05&&!a.acting){if(!a.vessel||random()<.4)a.figure.play(a.female?'talkF':['laugh','talk'][floor(random()*2)],{mask:true,once:true,fade:.5,at:.3});else a.sip()}}
    }
    if(!babka.busy)babka.face(player)
    if(party.time>2.4&&!talk&&gap(player,f)<6.5&&!party.begun){
      party.begun=true;state.people.babka.met++
      // Karel speaks up from the other side of the fire.
      begin('babka',['s10','b09','d62'],'act')
    }
    if(party.begun&&!talk&&!party.cheered){
      party.cheered=true;state.over='fire';effect('cheer',{gain:.9});
      // One of them has seen something behind the trees.
      setAt(6.5,()=>{const a=homeSeat.yaw+.5,p=woods.spot(f.x+13*sin(a),f.z+13*cos(a),.4);people.kluk.figure.look={x:p.x,y:ground(p.x,p.z)+1.5,z:p.z};E.robots?.glimpse?.(p.x,p.z,a+PI,9);bark('kluk','m10')})
      for(const a of party.guests){a.figure.play(a.female?'talkF':'laugh',{mask:true,fade:.3});a.figure.moodGoal={smile:1};setAt(4+random()*2,()=>a.hush({smile:.7}))}
      E.changed();setAt(4.5,()=>E.tell('Tak přece jen Vánoce.',5000))
    }
  }
  // Nothing is left to do in the forest. It goes dark and the evening is over.
  const closing={time:state.over==='fire'?7:0,dark:0}
  function close(dt){
    if(state.over!=='fire'||closing.dark<0)return
    if(closing.dark){if((closing.dark+=dt)>5){closing.dark=-1;hooks.finish?.()}return}
    // Whoever is still talking may finish, but not for ever.
    if((closing.time+=dt)>12&&(!talk&&!E.speaking||closing.time>30))goHome()
  }
  function goHome(){if(!closing.dark){closing.dark=.01;E.fade(true,['Veselé Vánoce, Franto.','Konec'],3)}}
  // Church bells from the village, once the first star is out.
  let bells=0,bellAt=0
  function village(dt){
    if(duskAt(state.now)<.78||bells>16)return
    if((bellAt-=dt)<0){bellAt=3.1;bells++;effect('bell',{gain:.5+.3*sin(bells/16*PI)})}
  }
  const owlAt={left:40}
  function night(dt){
    if((owlAt.left-=dt)>0)return
    owlAt.left=38+50*random()
    const a=random()*2*PI,p={x:player.x+cos(a)*24,y:player.y+7,z:player.z+sin(a)*24}
    E.sound(duskAt(state.now)>.45?'owl':'raven',p,{near:8,fall:.8,gain:.9})
  }

  // Everybody has a temper of his own.
  const mood=E.mood=tempers(E,{
    get talk(){return talk},quiet:()=>!talk&&!single&&!waiting.busy,uttering:id=>single?.id===id,prepare:id=>load([id]),
    ready,whole:id=>!!lines[id]&&clipSeconds(clipOf(id))>0,
    utter(id){if(talk||single)return false;single=speech(id);return true},
    silence(){cutShort(true)},
    endTalk,hurl,knock,resume:name=>part.resume[name]?.(),reach:a=>work.reach({at:()=>a.figure.bone('R Hand',grab),turn:true,low:.42,near:.7,stay:.9,pull:.16})
  })
  const aside=E.asides=asides(E,{quiet:()=>!talk&&!single&&!waiting.busy&&!state.over&&!party.on,running:name=>mood.runs.has(name),hurl,resume:name=>part.resume[name]?.()})
  E.busy=()=>work.busy;E.swinging=()=>work.tool.swinging
  // Two hands and all the anger of forty-seven years.
  function shove(){
    if(bunker.inside||player.climb||fallen>0||work.busy||work.seated||state.now-(E.pushed??-9)<.75)return
    E.pushed=state.now;work.shove();effect('thud',{gain:.25})
    const s=sin(player.yaw),c=cos(player.yaw),front=(o,reach,wide=.8)=>{const dx=o.x-player.x,dz=o.z-player.z,d=hypot(dx,dz);return d<reach&&(dx*s-dz*c)>d*wide?d:Infinity}
    player.vx+=s*1.3;player.vz-=c*1.3;view.kick=max(view.kick||0,.12)
    if(late.includes(state.step))return
    setAt(.16,()=>{
      const who=targets.filter(a=>!a.hidden).map(a=>[front(a,1.55),a]).sort((a,b)=>a[0]-b[0])[0]
      if(who[0]<1.55){E.sound('thud',{x:who[1].x,y:who[1].y+1,z:who[1].z},{gain:.6});if(who[1]===people.vrana||who[1]===people.holub){patrol.hit(who[1]);return}mood.deed('shoved',{who:who[1].name,dir:{x:s,z:-c}});return}
      if(front(snowman.at,1.5)<1.5){if(snowman.whole){snowman.behead(player);solo(mood.pick('deda','snowman'));setAt(1.2,()=>mood.event('snowman',13,{from:snowman.at,most:2}))}return}
      const beast=beasts.all.find(b=>!b.hidden&&front(b,1.7)<1.7)
      if(beast){if(beast.kind.foot==='boar')E.wild.charge();else if(beast===beasts.dog)E.tell('Do Ferdy se nestrká. To je tu jediná slušná bytost.',3200);return}
      const tree=woods.near(player.x,player.z).filter(t=>t.h>3&&!t.gone).find(t=>front(t,1.1+(t.r||.14),.7)<9)
      if(!tree)return
      shakeIt(.25);setAt(.35,()=>shower(tree,player,1.6))
      const under=targets.find(a=>!a.hidden&&gap(a,tree)<2.1)
      if(under)setAt(.9,()=>mood.deed('ball',{who:under.name,power:.7,dir:{x:0,z:0}}))
      else if(random()<.5)setAt(.9,()=>solo(mood.pick('deda','tree')))
      else setAt(.9,()=>{hud?.splat()})
    })
  }

  // --- One step of the whole evening --------------------------------------------
  const strikes=E.strikes=[]
  let wasUnder=false
  function step(who,dt){
    player=who;frame++;state.now+=dt;woods.turns=1
    player.vx=(player.vx||0)*Math.exp(-dt*5);player.vz=(player.vz||0)*Math.exp(-dt*5)
    look.x=player.x;look.y=player.y+.02;look.z=player.z
    for(let i=queue.length-1;i>=0;i--)if((queue[i].left-=dt)<0){const [{run}]=queue.splice(i,1);run()}
    // Down in the concrete nobody else exists. Afterwards nobody else moves.
    const under=bunker.inside,alive=!under&&!late.includes(state.step)
    if(hud){
      if(talk)converse(dt)
      else if(single){if(!carry(single,dt))single=null}
      else waiting.step(dt)
      plot.step(dt);if(!under)after.step(dt)
      if(alive&&!talk&&(asked-=dt)<0){asked=.12;notice()}
      if(alive&&!talk)wander(dt)
      if(under!==wasUnder){wasUnder=under;waiting.clear();hud.below(under);if(under){gateway.hush();crackle.stop()}}
    }
    if(alive&&!people.babka.busy&&!people.babka.guest)part.step.babka(dt)
    if(alive)for(const id in people){
      const a=people[id]
      if(a.busy||a.guest||id==='babka'||id==='klara'&&people.tomas.busy)continue
      part.step[id]?.(dt)
      // Franta is worth a look, but nobody stares at him all the time.
      if(id==='hajny'&&(state.heard||state.chase>0))continue
      const mate=part.pair.includes(a)?part.pair.find(b=>b!==a):null,near=mate&&!mate.busy&&gap(a,mate)<3.5,f=a.figure
      const eye=attention(a.heed??={},{d:gap(a,player),reach:a.stance==='crouch'?5.5:10,mate:near,walking:a.moving},dt)
      if(eye==='you')f.look=look
      else if(eye==='mate')f.look=eyes.get(mate)
      else if(f.look===look||mate&&f.look===eyes.get(mate))f.look=null
    }
    if(alive){E.wild.step(dt);gather(dt);close(dt);village(dt);night(dt);E.dark=duskAt(state.now);mood.step(dt);aside.step(dt);snowman.tumble(dt);patrol.step(player,dt)}else if(mood.runs.size)mood.clear()
    for(const a of [...cast.list,...beasts.all])a.barrier.gone=!!a.hidden
    const others=barriers.filter(b=>b.living&&!b.gone);others.push(player.solid??={x:0,z:0,r:.2})
    // Nobody walks under a swinging axe.
    const job=work.tool.act?.job,room=job?.61:0
    player.solid.r=job?1.0:.2;player.solid.x=player.x+(job?(job.at.x-player.x)*room+job.W.x*.35:0);player.solid.z=player.z+(job?(job.at.z-player.z)*room+job.W.z*.35:0)
    const turn={player,others,clock:frame}
    if(!under){
      for(const a of cast.list)a.tick(dt,turn)
      for(const b of beasts.all)b.tick(dt,turn)
      balls.update(dt,[...targets,...beasts.all,me],onHit)
      gateway.step(player,dt,uniforms.windStrength.value)
      fire.update(dt,uniforms.time.value,puffs.emit)
    }
    breathe(dt)
    for(const a of targets){a.height=a.down?.6:a.tall;a.wide=a.down?.6:.29}
    work.step(dt)
    bunker.step(player,dt)
    machines.step(player,dt);if(!under)clue.step(player,dt)
    if(under);
    else if(fire.lit){state.fire.left=fire.left;crackle.follow(player,fire.root.position,min(1,fire.heat.value*1.2))}else crackle.stop()
    puffs.update(dt,ctx.pixels?.()||800)
    // How the world moves around a man who is drunk, hit or on his back.
    state.tipsy=max(0,state.tipsy-dt/95);fallen=max(0,fallen-dt);shake=max(0,shake-dt*2.3)
    // Nobody's words move the view. While people talk even the drink sways less.
    steadyHead+=((talk||single?.35:1)-steadyHead)*min(1,dt*1.5)
    const calm=still?.matches?0:1,t=state.now,k=state.tipsy*steadyHead*calm,jolt=calm*shake*min(1,shake*1.6),down=fallen>0?min(1,fallen*1.8)*min(1,(2.6-fallen)*6):0
    view.kick=(view.kick||0)*Math.exp(-dt*4)
    view.roll=.035*k*sin(t*.93)+.02*k*sin(t*1.7+1)+.55*down*side+jolt*.013*sin(t*33)+view.kick*.35+(view.climb||0)
    view.turn=.045*k*sin(t*.61+2)+jolt*.008*sin(t*29+1)
    view.tilt=.028*k*sin(t*.77)+.42*down+jolt*.013*sin(t*37+2)-view.kick*.4+.30*sin(PI*min(1,view.gulp||0))
    view.lift=-1.02*down+.012*k*sin(t*1.3)+(view.sink||0)
    // Old rails.
    if(view.rattle>.01){const r=view.rattle;view.lift+=r*(.0035*sin(t*61)+.0022*sin(t*97+1));view.roll+=r*.0035*sin(t*23);view.tilt+=r*.002*sin(t*71)}
    if(!player.climb&&(abs(player.vx)+abs(player.vz)>.02)){player.x+=player.vx*dt;player.z+=player.vz*dt}
    errands()
  }
  function breathe(dt){
    for(const a of cast.list){
      const d=gap(a,player)
      if(a.hidden||a.dead||a.breathless||a.figure.asleep||d>9||!a.figure.object.visible)continue
      a.air=(a.air??random()*2)-dt*(a.v>2?3:1)*(a.mouth>.25?3.5:1)
      if(a.air>0)continue
      a.air=1.8+1.1*random()
      const p=a.figure.bone('Head',V()),s=sin(a.figure.yaw+a.figure.gaze[0]),c=cos(a.figure.yaw+a.figure.gaze[0])
      p.x+=s*.16;p.z+=c*.16;p.y+=.02
      for(let i=0;i<3;i++)puffs.emit('breath',p,{x:s*(.35+.25*random()),y:.05,z:c*(.35+.25*random())},{size:.05,life:1.1+.4*random()})
    }
    if((E.air=(E.air??2)-dt*(player.pace>3?2:1))<0){
      E.air=2.6+random();const s=sin(player.yaw),c=cos(player.yaw)
      for(let i=0;i<3;i++)puffs.emit('breath',{x:player.x+s*.34,y:player.y-.13,z:player.z-c*.34},{x:s*.45,y:.03,z:-c*.45},{size:.05,life:1,alpha:.6})
    }
  }
  const grab=new T.Vector3()
  E.reach=options=>work.reach(options)
  // Where Franta's own hand waits for whatever they pass him.
  E.reachable={get x(){return player.x+.12*cos(player.yaw)},get y(){return player.y-.30},get z(){return player.z+.12*sin(player.yaw)}}
  E.pet=()=>{const {dog}=beasts;E.wild.dog('pet');setAt(.5,()=>work.reach({at:()=>{const q=dog.figure.bone('Head',grab),f=dog.figure;q.x+=.05*sin(f.yaw)+.055*cos(player.yaw);q.z+=.05*cos(f.yaw)+.055*sin(player.yaw);q.y+=.065;return q},turn:gap(dog,player)<1.6,low:.5,near:.62,far:.95,stroke:.06}))}
  Object.defineProperty(E,'reaching',{get:()=>work.reaching})
  const under_=()=>bunker.inside
  const clock=s=>floor(s/60)+':'+String(floor(s%60)).padStart(2,'0')
  let errandAt=0
  function errands(){
    if(!hud||state.now-errandAt<.4&&state.now>errandAt)return
    errandAt=state.now
    const count=(hooks.basket?.()||0)+state.gifts,list=[],goal=plot.goal()
    if(goal)list.push({symbol:goal.symbol||'steps',text:goal.text,main:true})
    if(under_()||late.includes(state.step)||plot.is('enter','feast')){hud.errands(list);return}
    if(!plot.is('tree'))list.push({symbol:'tree',text:state.tree?'Stromek mám':'Stromek pro babku',done:!!state.tree})
    if(state.card||plot.is('ranger','lady','dog'))list.push({symbol:'look',text:state.card?'Karta do K.L.I.D.u':'Karta do K.L.I.D.u',done:!!state.card})
    list.push({symbol:'basket',text:`Houby na kubu ${min(count,99)}/${kuba}`,done:count>=kuba})
    list.push({symbol:'hush',text:`Klid ${clock(state.quiet)}${state.best>state.quiet+1?' · nejvíc '+clock(state.best):''}`})
    hud.errands(list)
  }

  // Paper is held before it is read.
  const touching=o=>!['book','hand'].includes(o.symbol)||o.id.startsWith('goo')?o:{...o,run(){const q={x:o.x,y:player.y-.30,z:o.z};work.reach({at:()=>q,quick:true,stay:.15,far:.6,then:()=>o.run()})}}
  // What the E key would do right now. The nearest thing in front wins.
  function offer(){
    if(player.photo||fallen>0)return null
    if(hud?.reading)return {first:true,symbol:'hand',label:'Odložit',run:()=>hud.read(null)}
    if(bunker.inside)return bunker.offer()
    const own=work.offer(),must=plot.offer()||after.offer()
    if(must)return must
    if(own?.first)return own
    const s=sin(player.yaw),c=cos(player.yaw),front=(o,reach)=>{const dx=o.x-player.x,dz=o.z-player.z,d=hypot(dx,dz);return d<reach&&(dx*s-dz*c)>d*.72?d:Infinity}
    const list=[]
    const {dog}=beasts
    if(late.includes(state.step)){const left=!talk&&clue.offer(player);if(own)list.push(own);if(left)list.push(touching(left));return list.sort((a,b)=>a.d-b.d)[0]||null}
    // His card comes off the ring, or he only gets what every dog wants.
    if(['lost','roam','follow'].includes(dog.mode)&&front(dog,1.9)<1.9)list.push({d:front(dog,1.9)-(state.dog==='lost'?3:.6),symbol:'hand',label:state.dog==='lost'?'Vzít Ferdovi kartu':'Podrbat Ferdu',run(){
      if(state.dog!=='lost'){E.pet();solo('d45');return}
      work.reach({what:'pass',take:true,at:()=>dog.ring,turn:true,low:.55,near:.58,far:.95,show:2.2,then(){
        state.dog='found';state.card=true;E.tell('Na kartě stojí: Vendelín Kos, údržba. Je na ní zaschlá krev.',5600);E.changed();E.wild.dog('pet');setAt(2.4,()=>solo('d45'))
      }})
    }})
    if(state.over&&!closing.dark&&!talk&&front(people.babka,3)<3)list.push({d:front(people.babka,3)-1,label:'Jít s Božkou domů',run:goHome})
    if(!talk)for(const id in members){
      if(id==='babka'&&state.over)continue
      const d=min(...members[id].map(n=>people[n].hidden?Infinity:front(people[n],2.3)))
      if(d<2.3&&!members[id].some(n=>people[n].busy))list.push({d,label:'Oslovit',run(){poke(id)}})
    }
    list.push(...mood.offer(front))
    if(own)list.push(own)
    const found=!talk&&clue.offer(player);if(found)list.push(touching(found))
    return list.sort((a,b)=>a.d-b.d)[0]||null
  }
  // An axe against the door for lorries.
  function chopDoor(){
    const [u,v]=toSite(player.x,player.z),a=player.yaw-gate.yaw
    if(!state.axeOut||bunker.inside||abs(u)>2.7||v<0||v>1.9||cos(a)<.5||gateway.open>.1)return false
    work.swing()
    setAt(.42,()=>{
      const p=gateway.world(u+sin(a)*v,1.25,-.38);E.boom(p,.6);shakeIt(.4)
      for(let i=0;i<26;i++)puffs.emit('spark',p,{x:(random()-.5)*2.2,y:.5+2*random(),z:.6+1.4*random()},{size:.012+.012*random(),life:.5+.5*random()})
      complain('g62',1.3)
    })
    return true
  }
  function poke(id){
    const s=state.people[id],plan=approach(id,{...s,last:-1e9,heard:-1e9,seen:-1e9},state.now,flags())
    if(!plan||talk)return
    if(plan.again)s.rest=null;else if(plan.kind==='meeting')s.met++;else s.barks++
    begin(id,fresh(id,plan),plan.kind)
  }
  function shout(){
    if(single?.own||talk?.line?.own)return
    const list=['d08','d09','d10'],id=list[state.yells=(state.yells??-1)+1&&(state.yells+1)%3]
    if(talk?.kind==='scene')return
    if(!solo(id??'d08','now'))return
    if(bunker.inside){bunker.use('shout');return}
    // Later nobody answers any more. Only the loudspeaker has been listening.
    if(late.includes(state.step)){E.sound('crackle',E.mouth(),{near:6,fall:1,gain:.7});setAt(3.4,()=>{if(state.told.includes('g57'))far(id??'d08',E.mouth(),{as:'stroj',radio:true,rate:.8});else if(speaker('g57'))state.told.push('g57')});return}
    noise(player.x,player.z,34)
    const near=E.woods.near(player.x,player.z).find(t=>t.h>5&&gap(t,player)<3.2)
    if(near)setAt(.5,()=>shower(near,player))
    // Somebody always shouts back.
    let near_=false
    setAt(2.7,()=>{near_=!talk&&mood.event('yell',15)>0})
    const back=[['x01',people.tomas],['x02',people.houbar]].filter(([,a])=>gap(a,player)<48).sort((a,b)=>gap(a[1],player)-gap(b[1],player))[state.yells%2?1:0]
    if(back)setAt(2.8,()=>{if(!talk&&!near_){const [line,a]=back;bark(a===people.tomas?'par':'houbar',line)}})
  }
  function hurlOwn(){
    if(bunker.inside){E.tell('Tady dole žádnej sníh není.',2000);return}
    if(state.noSnow>state.now){E.tell('Sníh je zabavenej. Všechen.',2000);return}
    if(balls.flying.length>5||E.state.now-(E.threw||-9)<.55)return
    E.threw=state.now
    const p=player,cp=cos(p.pitch+.06),way=V(sin(p.yaw)*cp,sin(p.pitch+.06),-cos(p.yaw)*cp)
    const from=V(p.x+cos(p.yaw)*.16+way.x*.3,p.y-.10+way.y*.3,p.z+sin(p.yaw)*.16+way.z*.3)
    balls.throw(from,way.multiplyScalar(14.5).add(V(0,1.2,0)),null);work.wave('ball')
    effect('snowball',{offset:.01,duration:.12,gain:.35})
  }
  return {
    state,E,barriers,root,people,beasts,view,tool:work.tool,
    // A saved ride goes on in the lift.
    attach(h,callbacks,who){
      hud=h;hooks=callbacks
      if(who&&plot.is('below')&&!bunker.inside){Object.assign(who,bunker.cage,{yaw:gate.yaw,pitch:0});bunker.begin(true);who.y=bunker.below.ground(who.x,who.z)+1.32}
    },
    again:()=>after.again(),
    step,offer,hands:work.hands,putAway:work.putAway,
    strike(){bunker.inside?bunker.strike()&&work.swing():chopDoor()||work.strike()},
    use(id){
      if(id==='ball')hurlOwn();else if(id==='shove')shove();else if(id==='shout')shout()
      else if(id==='fire'&&bunker.inside)E.tell('Oheň radši ne. Shoří i vaše účty.',2600)
      else{
        work.use(id);if(bunker.inside)bunker.use(id)
        else if(id==='pee'){const [u,v]=toSite(player.x,player.z);if(abs(u)<12&&v>-1&&v<6)complain('g61',4.4)}
      }
    },
    // True while something else than his own feet moves Franta.
    control(input,dt){return fallen>0||(bunker.inside?work.still:work.control(player,input,dt))},
    // Walls are straight, unlike everything that grows.
    confine:bunker.confine,
    get below(){return bunker.below},
    hall:bunker.hall,
    // A mushroom under the snow is worth a shout.
    picked(){
      const l=people.houbar
      if(!l.busy&&!l.guest&&!l.hidden&&!late.includes(state.step)&&gap(l,player)<9&&random()<.8){mood.deed('steal',{who:'houbar'});return}
      if(!state.told.includes('d65'))setAt(.8,()=>solo('d65'))},
    get goal(){return state.over?null:plot.goal()},
    get mark(){return {...gate,name:state.told.includes('g11')?'K.L.I.D.':'Odkud to čadí?'}},
    get talking(){return !!talk},get busy(){return work.busy},get helpless(){return fallen>0},
    stop(){mood.clear();talk&&endTalk(true);if(single){single.voice.stop();single=null}hud?.say(null)},
    pause(){crackle.stop();work.quiet();patrol.pause?.()},
    // Compile every material while the loading screen is still up.
    warm(){puffs.emit('snow',{x:0,y:-50,z:0},{x:0,y:0,z:0});puffs.update(.001,800);const w=work.warm();return {...w,extra:[...w.extra,clue.root]}},
    save(){return {...state,people:state.people}},
    dispose(){winterAir(false);crackle.stop();cast.dispose();beasts.dispose();work.dispose();gateway.dispose();bunker.dispose();machines.dispose();patrol.dispose();clue.dispose()}
  }
}
