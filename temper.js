import {answers,crossings,retorts} from './retorts.js'

// Nobody in this forest just stands there while Franta does something to him.
// The first half decides, without any body or voice, so that a test can play
// it: how angry somebody gets, what he has said already and what he tries
// next. The second half lets the bodies act it out.
const {min,max,abs,hypot,sin,cos,atan2,floor,PI}=Math
const clamp=(v,a,b)=>max(a,min(b,v))
const gap=(a,b)=>hypot(a.x-b.x,a.z-b.z)

// cool: how fast somebody forgives (per second), heat: how hard he takes it.
export const natures={
  houbar:{cool:.008,heat:1.15},santa:{cool:.030,heat:.6},bezec:{cool:.016,heat:.8},tomas:{cool:.010,heat:1},klara:{cool:.010,heat:1},
  pani:{cool:.005,heat:1.5},hajny:{cool:.006,heat:1.2},kluk:{cool:.2,heat:0},babka:{cool:.02,heat:1.4}
}
export const weight={ball:.30,miss:.08,shoved:.45,bump:.07,yell:.07,pee:.15,peed:.55,axe:.25,stare:.12,lamp:.10,fell:.2,other:.04,leave:.06,steal:.35,snowman:.1,fire:-.15}

// What somebody tries the first time, the second time and so on. The last item
// is a pool for everything later.
export const ladders={
  ball:{
    houbar:['scold','throw','barge','helmet','fetch',['volley','barge','throw','scold']],
    santa:['scold','laughthrow','tumble','truce',['snooze','laughthrow','scold','truce']],
    bezec:['scold','throw','barge','film',['taunt','throw','barge','scold']],
    tomas:['scold','shield','barge',['throw','barge','scold','volley']],
    klara:['scold','throw','police',['film','throw','scold','volley']],
    pani:['police','sic',['police','scold','sic']],
    hajny:['scold','ticket','chase','radio',['ticket','chase','giveup']],
    kluk:['giggle','throw','volley','secret',['throw','giggle','volley']],
    babka:[['bonk']]
  },
  shoved:{
    houbar:['stumble',['topple','barge','stumble']],santa:['tumble','truce',['tumble','scold']],bezec:['stumble',['barge','topple','taunt']],tomas:['stumble',['barge','topple','scold']],
    klara:['stumble','police',['topple','stumble']],pani:['police',['sic','stumble','police']],hajny:['stumble','ticket','barge',['chase','ticket','topple']],kluk:['plop',['plop','volley']],babka:[['bonk']]
  },
  peed:{houbar:['yuck','barge'],tomas:['yuck','barge'],hajny:['yuck','ticket'],klara:['yuck','police'],pani:['yuck','police'],any:[['yuck']]},
  axe:{pani:['cower','police',['cower']],klara:['cower','police',['cower']],any:[['cower']]},
  stare:{klara:['remark','film',['remark','turnaway']],any:['remark',['turnaway','remark']]},
  climb:{babka:[['remark']],any:[['remark']]},
  snowman:{kluk:[['remark']],any:[['remark']]}
}
// Those who are walking somewhere do not stop for a word.
const light=new Set(['scold','remark','throw','taunt'])

export const freshTemper=()=>({anger:0,n:{},at:{},used:{},play:null})

// The next line of a set. The recorded first one opens, nothing comes back
// before everything else has been heard and never twice in a row.
export function draw(count,used,random=Math.random){
  if(count<1)return -1
  const fresh=[]
  for(let i=0;i<count;i++)if(!used.includes(i))fresh.push(i)
  let i
  if(fresh.length)i=used.length?fresh[floor(random()*fresh.length)]:fresh[0]
  else{
    const last=used.at(-1),rest=Array.from({length:count},(_,k)=>k).filter(k=>count<2||k!==last)
    i=rest[floor(random()*rest.length)];used.length=0
  }
  used.push(i)
  return i
}
export function feel(mind,name,kind,power=1){
  const nature=natures[name]
  mind.n[kind]=(mind.n[kind]||0)+1
  mind.anger=clamp(mind.anger+(weight[kind]||0)*nature.heat*power,0,1.6)
  return mind.n[kind]
}
export function cool(mind,name,dt){mind.anger=max(0,mind.anger-natures[name].cool*dt)}
export function decide(name,kind,mind,random=Math.random,ruled=[]){
  const set=ladders[kind],ladder=set?.[name]||set?.any
  if(!ladder)return 'remark'
  const n=(mind.n[kind]||1)-1,step=ladder[min(n,ladder.length-1)]
  let list=[].concat(step).filter(p=>!ruled.includes(p))
  if(!list.length)list=[].concat(ladder.at(-1),'scold').filter(p=>!ruled.includes(p))
  if(list.length>1)list=list.filter(p=>p!==mind.play)
  return mind.play=list[floor(random()*list.length)]||'remark'
}

// --- Bodies ------------------------------------------------------------------
// E is the evening, stage the few things only eve.js can do.
export function tempers(E,stage){
  const {people,state,woods}=E,all=Object.values(people)
  const minds=state.tempers??={}
  const mindOf=name=>minds[name]??={...freshTemper(),...minds[name]}
  const own=mindOf('deda'),runs=new Map(),waiting=[]
  const group=name=>name==='tomas'||name==='klara'?'par':name
  let calling=null,photo=false,wet=0,seen={x:0,z:0,vx:0,vz:0},look=0,struck=null,fidget=4,felled=state.felled.length,sips=state.sips,lit=!!state.fire,up=false,crossAt=0
  const P=()=>E.player
  const home=()=>['walk','home'].includes(state.dog)
  // Somebody without his dog does not send him anywhere.
  const fits=text=>home()||!/Ferd|[Pp]es /.test(text)
  function pick(who,key){
    const set=(who==='deda'?answers:retorts[who])?.[key]
    if(!set)return null
    // A bystander with a single joke does not tell it every minute.
    const told=mindOf(who).told??={}
    if(set.length<3&&(key==='other'||key==='fallen')&&E.now-(told[key]??-1e9)<100)return null
    told[key]=E.now
    const used=mindOf(who).used[key]??=[],line=i=>`${who}.${key}.${i}`
    // Nobody starts a line that has not arrived as sound yet if there is another.
    const good=[...set.keys()].filter(i=>!used.includes(i)&&stage.whole?.(line(i))&&fits([].concat(set[i])[0]))
    if(good.length){const i=good[floor(Math.random()*good.length)];used.push(i);return line(i)}
    for(let tries=0;tries<set.length+1;tries++){
      const i=draw(set.length,used)
      if(fits([].concat(set[i])[0]))return line(i)
    }
    return null
  }

  // --- Gestures -------------------------------------------------------------
  // Until the recorded gestures are loaded the old clips have to stand in.
  const stand={point:'wave',throw:'wave',shield:'rage',laughpoint:'laugh',clap:'laugh',cheer:'laugh',phone:'talk',film:'talk',fist:'rage',finger:'rage',facepalm:'sulk',surrender:'rant',shrug:'talk',hips:'listen',cross:'listen',wipe:'sulk',brush:'sulk',shakeoff:'rage',note:'talk',warm:'talk',shiver:'sulk',cough:'sulk',scratch:'talk',shoo:'rage',beckon:'wave',salute:'wave',bras:'rage',snowpick:'sulk',peek:'listen'}
  function act(a,name,opts={}){
    if(a.act)return a.act(name,opts)
    let clip=stand[name]||'talk'
    if(a.female)clip=clip==='sulk'?'sulkF':clip==='listen'?'listenF':clip==='talk'?'talkF':'rageF'
    a.figure.play(clip,{mask:true,once:true,fade:.2,at:.6,rate:1.2})
  }
  function jolt(a,p,dir,strength){
    if(a.hit)a.hit(p,dir,strength)
    else{a.figure.play(a.female?'rageF':'rage',{mask:true,once:true,fade:.12,at:2+2*Math.random(),rate:1.5});a.figure.moodGoal={glare:1,wide:.4}}
  }
  function drop(a,dir,strength,stay){
    a.down_=true
    const back=()=>{a.down_=false}
    if(a.fall)a.fall(dir,strength,{stay,then:back})
    else a.perform('kneel',{seconds:min(stay,20),then(){a.perform('rise',{seconds:2.4,then:back})}})
  }
  const lies=a=>a.down??a.down_
  const away=(a,b)=>{const d=gap(a,b)||1;return {x:(a.x-b.x)/d,z:(a.z-b.z)/d}}
  const near=(a,d)=>!a.hidden&&!a.dead&&gap(a,P())<d
  // Whether a stands in front of Franta, 1 is dead centre.
  const ahead=a=>{const p=P(),dx=a.x-p.x,dz=a.z-p.z,d=hypot(dx,dz)||1;return (dx*sin(p.yaw)-dz*cos(p.yaw))/d}
  const scene=()=>stage.talk?.kind==='scene'

  // --- Building blocks of a reaction --------------------------------------------
  const wait=s=>dt=>(s-=dt)<=0
  function* say(c,key,who=c.name,limit=6){
    let t=0
    if(who!=='deda'&&!near(people[who],24))return false
    yield dt=>(t+=dt)>limit||stage.quiet()
    if(!stage.quiet())return false
    const id=pick(who,key)
    if(!id)return false
    // The decoder needs a moment for words that have not been heard lately.
    stage.prepare(id);t=0
    yield dt=>stage.ready(id)||(t+=dt)>2
    if(!stage.utter(id))return false
    yield ()=>!stage.uttering(id)
    return true
  }
  function* reply(c,key,chance=1){if(chance>=1||Math.random()<chance){yield .15;yield* say(c,key,'deda')}}
  const free=c=>!c.a.guest&&!c.a.fixed
  function* throws(c,miss=.35){
    if(P().climb&&c.a.name==='santa')return
    c.a.face?.(P());struck=null
    stage.hurl(c.a,miss)
    let t=0
    yield dt=>(t+=dt)>3||struck===c.a
    return struck===c.a
  }
  // Run at him, as fast as one can in this snow, and push.
  function* reach(c,limit=6.5){
    if(!free(c))return false
    let t=0;const {a}=c
    a.figure.look=E.look
    yield dt=>{
      t+=dt;const p=P(),d=gap(a,p)
      if(d<1.12||p.climb&&d<2.6)return true
      if(!a.lost)a.go({x:p.x,z:p.z},{speed:clamp(1.7+d*.3,1.9,3)})
      return t>limit||d>17
    }
    a.halt().face(P())
    return gap(a,P())<1.5&&!P().climb
  }

  // --- The reactions themselves ----------------------------------------------------
  const plays={
    // One remark, a look and on with it.
    *remark(c){yield .1;if(gesture[c.kind])act(c.a,gesture[c.kind]);if(yield* say(c,c.kind))yield* reply(c,c.kind,(c.mind.n[c.kind]||0)<2?1:.45)},
    *scold(c){yield .2;yield* say(c,c.kind);act(c.a,['fist','hips','wipe'][floor(Math.random()*3)]);yield* reply(c,c.kind,.75);yield .6},
    *giggle(c){yield .1;act(c.a,'laughpoint');yield* say(c,'ball');yield* throws(c,.3);yield* reply(c,'kid',.6)},
    *throw(c){
      yield .25;act(c.a,'wipe');yield .5
      const said=yield* say(c,'duel')
      if(yield* throws(c,.3)){yield* say(c,'won');act(c.a,'cheer');yield* reply(c,c.name==='kluk'?'kid':'duel',.7)}
      else if(said)yield* reply(c,'duel',.4)
    },
    *volley(c){
      yield .2;yield* say(c,'duel')
      let hit=0
      for(let i=0;i<3;i++){if(yield* throws(c,.42))hit++;yield .1}
      if(hit)yield* say(c,'won')
      yield* reply(c,c.name==='kluk'?'kid':'duel',.6)
    },
    *laughthrow(c){yield .2;act(c.a,'laughpoint');yield .8;yield* say(c,'duel');if(yield* throws(c,.55))yield* say(c,'won');else yield* say(c,'miss')},
    *barge(c){
      yield .15
      if(P().climb){yield* say(c,'climb');yield* throws(c,.3);return}
      const there=yield* reach(c)
      if(!there){if(near(c.a,16))yield* throws(c,.4);yield* say(c,'leave');return}
      let landed=false
      const push=()=>{landed=true;if(gap(c.a,P())<1.75)stage.knock(1,c.a,pick('deda','shove'))}
      if(c.a.shove)c.a.shove(P(),{onContact:push})
      else{c.a.figure.play(c.a.female?'rageF':'rage',{mask:true,once:true,fade:.12,at:3,rate:1.8});E.after(.32,push)}
      let t=0
      yield dt=>(t+=dt)>(c.a.shove?2.2:1.1)||landed
      if(landed)E.sound('thud',{x:c.a.x,y:c.a.y+1,z:c.a.z},{gain:.7})
      yield* say(c,'shove',c.name,2.6);act(c.a,c.name==='bezec'?'cheer':'hips');yield 1.2
      gloat(c.a)
    },
    // A basket is a helmet for those who have seen worse.
    *helmet(c){
      const {basket,helmet}=c.a.props
      yield .3
      if(helmet){basket.visible=c.a.props.hat.visible=false;helmet.visible=true;c.mind.helmet=E.now+70}
      E.puffs.puff({x:c.a.x,y:c.a.y+1.9,z:c.a.z},{amount:.8,speed:.6})
      yield* say(c,'helmet');act(c.a,'cross');yield 1
    },
    *fetch(c){
      yield .2;act(c.a,'beckon')
      const {hajny}=people
      if(hajny.hidden||hajny.busy||hajny.guest||state.bribed&&Math.random()<.5){yield* plays.volley(c);return}
      yield* say(c,'call');yield* reply(c,'call',.6)
      const p=P();state.heard={x:p.x,z:p.z,left:70};summoned=E.now
    },
    *tumble(c){
      const {a}=c,s=E.bench
      yield .1
      if(!a.fall)a.fixed=a.seated=false
      drop(a,away(a,P()),.8,24)
      yield .8;yield* say(c,'down');c.wasDown=true
      yield* reply(c,'shoved',.8)
      // He lies there quite happily until somebody helps him, or gets cold.
      let t=0;yield dt=>(t+=dt)>22||!lies(a)
      if(a.getUp&&lies(a))a.getUp()
      t=0;yield dt=>(t+=dt)>6||!lies(a)
      if(a.fall)return
      a.go({x:s.x+sin(s.yaw)*.4,z:s.z+cos(s.yaw)*.4},{speed:.8});t=0
      yield dt=>(t+=dt)>7||!a.moving
      a.halt();a.put(s.x,s.z,s.yaw);a.fixed=a.seated=true;a.stance='sit'
    },
    *truce(c){
      yield .3;act(c.a,'surrender');yield* say(c,'truce')
      c.a.sip?.();yield 1.6
      if(near(c.a,3.4)&&!P().climb)E.sip('Karlův rum na usmířenou');c.mind.anger=0;yield 2
    },
    *snooze(c){c.a.figure.asleep=true;let t=0;yield dt=>(t+=dt)>11;c.a.figure.asleep=false;yield* say(c,'yell')},
    *film(c){
      yield .4;act(c.a,'film',{seconds:6.5});yield* say(c,'film');yield* reply(c,'film',.8);yield 2.6
      state.viral=(state.viral||0)+1
    },
    *taunt(c){yield .3;act(c.a,'finger');yield* say(c,state.viral?'views':'won');yield* reply(c,'duel',.5)},
    // Martin steps in front of her. That is what the ring is for.
    *shield(c){
      const k=people.klara,d=away(c.a,P())
      if(free(c)&&!k.hidden&&!k.busy_)k.go({x:c.a.x+d.x*.85,z:c.a.z+d.z*.85},{speed:1.8})
      act(c.a,'shield');yield* say(c,'ball');yield* throws(c,.35);yield* reply(c,'ball',.6)
    },
    // The call takes a while. A snowball in time spares everybody the trouble.
    *police(c){
      if(state.noted||E.police?.active||calling&&calling!==c.name){yield* plays[c.kind==='shoved'?'stumble':'scold'](c);return}
      yield .2;if(c.kind!=='ball'||c.name!=='pani'||(c.mind.n.ball||0)>1)yield* say(c,c.kind)
      else yield* say(c,'ball')
      calling=c.name;act(c.a,'phone',{seconds:16})
      yield 1.1
      for(let i=0;i<min(2,retorts[c.name].call?.length||0);i++){yield* say(c,'call',c.name,3);yield .9}
      yield* reply(c,'call',.8)
      yield* say(c,'sent',c.name,3)
      calling=null;state.noted=true
      E.police?.call?.({by:c.name,reason:c.kind,seconds:24});E.changed()
    },
    // The phone flies into the drift, and with it the whole call.
    *dropped(c){
      yield .1;calling=null
      const s=c.a.figure.yaw+.7,at={x:c.a.x+sin(s)*.7,z:c.a.z+cos(s)*.7}
      E.puffs.puff({x:at.x,y:c.a.y+.2,z:at.z},{amount:.8,speed:.7})
      yield* say(c,'dropped');act(c.a,'snowpick',{seconds:4});if(!c.a.act)c.a.perform('kneel',{seconds:3.4})
      yield 4.4;if(near(c.a,20))yield* plays.police(c)
    },
    *sic(c){
      if(!home()){yield* plays.scold(c);return}
      c.mind.sic=true
      act(c.a,'point');yield* say(c,'sic')
      E.wild.dog('sniff');yield 3.6
      yield* line(c,'d43');yield* line(c,'p03')
    },
    *ticket(c){
      yield .3;act(c.a,'note',{seconds:3.2});yield* say(c,'ticket')
      state.fine=(state.fine||0)+500;E.tell(`Pokuta 500 Kč. Celkem už ${state.fine.toLocaleString('cs-CZ')} Kč.`,3200);E.changed()
      yield* reply(c,'ticket',.8)
    },
    *chase(c){yield .2;yield* say(c,'ball');if(free(c))state.chase=12},
    *radio(c){yield* plays.police(c)},
    *giveup(c){yield .3;act(c.a,'facepalm');yield* line(c,'j07');yield .8},
    *secret(c){
      yield .3;yield* say(c,'secret')
      const a=atan2(c.a.x-P().x,c.a.z-P().z)+.3,p=woods.spot(c.a.x+15*sin(a),c.a.z+15*cos(a),.4)
      c.a.figure.look={x:p.x,y:E.ground(p.x,p.z)+1.4,z:p.z};E.robots?.glimpse?.(p.x,p.z,a+PI,6);yield 3.4
    },
    *bonk(c){
      yield .1;yield* say(c,c.kind)
      if(free(c)||c.a.name==='babka'){
        if(!(yield* reach(c,9)))return
        c.a.figure.play('rageF',{mask:true,fade:.2,at:3,rate:1.6});yield .55
        if(gap(c.a,P())<2.4&&!P().climb)c.kind==='shoved'?stage.knock(1,c.a,pick('deda','shove')):E.bonk(c.a)
        yield 1
      }
    },
    *stumble(c){yield .5;yield* say(c,'shoved');act(c.a,'fist');yield* reply(c,'shoved');yield .4},
    // He lies there. Whoever gets up again wants his revenge.
    *topple(c){
      drop(c.a,away(c.a,P()),1,3.6);yield .9
      yield* say(c,'down',c.name,2.4);yield* reply(c,'shoved',.8)
      let t=0;yield dt=>(t+=dt)>9||!lies(c.a)
      if(!c.helped&&near(c.a,12)&&['houbar','tomas','bezec','hajny'].includes(c.name)){c.kind='shoved';yield* plays.barge(c)}
    },
    *plop(c){drop(c.a,away(c.a,P()),.5,2.6);yield .5;yield* say(c,'shoved');yield 2.4;if(near(c.a,12))yield* throws(c,.3)},
    *yuck(c){
      act(c.a,'shakeoff');const d=away(c.a,P());if(free(c))c.a.go(woods.spot(c.a.x+d.x*2.2,c.a.z+d.z*2.2,.3),{speed:2})
      yield* say(c,'peed',c.name,2.6);yield* reply(c,'peed');c.a.face(P());act(c.a,'brush');yield .8
    },
    *cower(c){
      act(c.a,'surrender',{seconds:2.6});const d=away(c.a,P());if(free(c))c.a.go(woods.spot(c.a.x+d.x*1.6,c.a.z+d.z*1.6,.3),{speed:1.5})
      yield* say(c,'axe');yield* reply(c,'axe');c.a.face(P());yield .6
    },
    *turnaway(c){
      const p=P(),a=c.a.figure.yaw+PI
      c.a.face({x:c.a.x+sin(a)*3,z:c.a.z+cos(a)*3});c.a.figure.look=null
      yield .9;act(c.a,Math.random()<.5?'bras':'cross');let t=0;yield dt=>(t+=dt)>5||gap(c.a,p)>5
    },
    // The fire belongs to whoever is cold.
    *warm(c){
      const f=state.fire,a=atan2(c.a.x-f.x,c.a.z-f.z),q=woods.spot(f.x+sin(a)*1.35,f.z+cos(a)*1.35,.26)
      c.a.go(q,{speed:1.3});let t=0
      yield dt=>(t+=dt)>12||!c.a.moving
      c.a.halt().face(f);act(c.a,'warm',{seconds:6});yield* say(c,'fire',c.name,5);t=0
      yield dt=>(t+=dt)>12||!state.fire
    },
    *sorry(c){
      c.a.halt?.();c.a.face(P());yield* say(c,'sorry','deda');yield .2
      const furious=c.mind.anger
      c.mind.anger*=.2
      if(calling===c.name)calling=null
      if(E.police?.cancel&&!E.police.here&&state.noted){E.police.cancel();state.noted=false}
      yield* say(c,'sorry');act(c.a,furious>.9?'shrug':'brush');yield .6
    },
    *raise(c){
      c.helped=true;const [victim]=[c.a]
      stage.reach?.(c.a);yield* say(c,'up','deda')
      if(victim.getUp)victim.getUp();else{victim.release();victim.perform('rise',{seconds:2.2});victim.down_=false}
      c.mind.anger*=.5;yield 1.6;yield* say(c,'up');yield .5
    },
    *pose(c){yield .5*Math.random();act(c.a,['salute','cheer','finger','hips','clap'][floor(Math.random()*5)],{seconds:3});yield* say(c,'photo',c.name,.8);yield 1.5},
    *crossing(c){for(const id of c.lines){let t=0;stage.prepare(id);yield dt=>(t+=dt)>8||stage.quiet()&&(stage.ready(id)||t>2);if(!stage.quiet()||!stage.utter(id))return;yield ()=>!stage.uttering(id);yield .12}}
  }
  // A recorded line from somewhere else that says it best.
  function* line(c,id){let t=0;stage.prepare(id);yield dt=>(t+=dt)>6||stage.quiet()&&(stage.ready(id)||t>2);if(stage.quiet()&&stage.utter(id))yield ()=>!stage.uttering(id)}
  const gesture={yell:'ears',pee:'facepalm',stare:'shrug',lamp:'shield',fallen:'laughpoint',other:'laughpoint',fell:'shield',climb:'point',drink:'cheer',leave:'shoo',snowman:'facepalm',steal:'fist',bump:'brush',miss:'laughpoint',photo:'salute'}

  let summoned=-1e9
  // Whoever looks on when somebody lies down has a good time.
  function gloat(but){
    let i=0
    for(const a of all)if(a!==but&&!a.busy&&!a.guest&&near(a,14)&&Math.random()<.8)E.after(.5+.5*i++,()=>{if(!a.busy)act(a,['laughpoint','clap','film','facepalm'][floor(Math.random()*4)])})
  }

  // --- Running them ------------------------------------------------------------------
  function start(name,play,more={}){
    const a=people[name],old=runs.get(name)
    if(!a||a.hidden||a.dead)return null
    if(old)finish(old)
    const c={a,name,id:group(name),mind:mindOf(name),play,...more}
    c.heavy=more.heavy??(!light.has(play)||!['bezec'].includes(name))
    if(c.heavy){
      a.busy=true
      if(!a.fixed)a.halt()
      a.release?.();if(!a.fixed)a.face(P());a.figure.look=E.look
      if(!a.seated)a.stance=a.female?'listenF':'listen'
      // The other half of a couple waits.
      const other=name==='tomas'?people.klara:name==='klara'?people.tomas:null
      if(other&&!other.busy&&!other.guest&&!other.hidden){c.other=other;other.busy=true;other.halt().face(P());other.figure.look=E.look}
    }
    c.gen=plays[play](c);c.time=0;c.wait=null;runs.set(name,c)
    return c
  }
  function finish(c){
    if(runs.get(c.name)!==c)return
    runs.delete(c.name);c.gen.return?.()
    if(calling===c.name)calling=null
    const s=state.people[c.id];if(s){s.heard=s.seen=E.now}
    if(!c.heavy)return
    for(const a of [c.a,c.other])if(a&&!runs.has(a.name)){
      a.busy=false
      if(!a.fixed&&!a.guest)a.face(null)
      if(!a.seated)a.stance=a.female?'idleF':'idle'
      if(!a.guest)a.figure.look=null
      if(!a.guest)stage.resume(a.name)
    }
    if(c.a.name==='santa'&&!c.a.fixed&&!c.a.guest&&!lies(c.a)){const s=E.bench;c.a.put(s.x,s.z,s.yaw);c.a.fixed=c.a.seated=true;c.a.stance='sit'}
  }
  function advance(c,dt){
    c.time+=dt
    if(c.time>(calling===c.name?75:38)||c.a.hidden||c.a.dead){finish(c);return}
    if(c.wait&&!c.wait(dt))return
    c.wait=null
    const {value,done}=c.gen.next()
    if(done)finish(c)
    else c.wait=typeof value==='number'?wait(value):value||null
  }

  // --- What Franta does ------------------------------------------------------------------
  // kind says what, who to whom. Returns whether anybody took notice.
  function deed(kind,{who,from,power=1,dir}={}){
    const p=P(),a=people[who]
    if(!a||a.hidden||a.dead||a.guest&&kind!=='ball'&&kind!=='shoved')return false
    const mind=mindOf(who);mind.at[kind]=E.now
    const n=feel(mind,who,kind,power),s=state.people[group(who)]
    if(['ball','shoved','peed'].includes(kind)){
      s.mood--;if(kind==='ball')s.hits++
      const d=dir||away(a,p)
      if(kind!=='peed')jolt(a,from||{x:a.x,y:a.y+1.3,z:a.z},d,kind==='ball'?.45*power:.9)
      if(kind==='ball')a.settled.value=min(1,a.settled.value+.25)
      if(E.police?.active)E.police.hit?.({kind,who})
      // The phone is in the hand, and then it is not.
      // Nobody loses it more than twice. From then on the call goes through.
      const busy=runs.get(who)
      if(kind==='ball'&&(calling===who||busy?.play==='dropped')){
        if((mind.drops=(mind.drops||0)+1)<3&&busy.play==='police')start(who,'dropped',{kind})
        witness(a,kind);return true
      }
      if(mind.helmet>E.now&&kind==='ball'&&(mind.used.helmet?.length||0)<2){start(who,'scold',{kind:'helmet'});return true}
    }
    const story=scene()&&stage.talk
    if(story){
      // The story goes on. What has to be said about this comes afterwards.
      // The body does not wait for its turn though.
      if(weight[kind]>=.25&&!waiting.some(w=>w.who===who))waiting.push({who,kind})
      if(kind==='ball'||kind==='shoved'){
        const times=mind.inside=(mind.inside||0)+1
        E.after(.45,()=>{
          if(a.hidden||a.dead||lies(a))return
          if(times%3===0)stage.hurl(a,.25);else act(a,(times%3===1?['wipe','shakeoff','brush']:['fist','hips','finger'])[floor(Math.random()*3)])
        })
        let i=0
        for(const o of all)if(o!==a&&i<2&&!o.hidden&&!o.dead&&!lies(o)&&gap(o,a)<6&&Math.random()<.7)E.after(.7+.5*i++,()=>act(o,['laughpoint','facepalm','clap','film'][floor(Math.random()*4)]))
      }
      return true
    }
    if(a.guest){start(who,decide(who,kind,mind,Math.random,['barge','fetch','tumble','police','radio','chase','topple','helmet','shield','sic']),{kind});return true}
    const strong=weight[kind]>=.25
    if(stage.talk&&strong)stage.endTalk(true)
    else if(stage.talk)return false
    if(runs.has(who)&&!strong)return false
    if(strong)stage.silence()
    start(who,decide(who,kind,mind,Math.random,ruled(who)),{kind})
    if(strong)witness(a,kind)
    return true
  }
  function ruled(who){
    const no=[]
    if(state.noted||E.police?.active)no.push('police','radio')
    if(who==='hajny'&&state.chase>0)no.push('chase')
    if(mindOf(who).sic)no.push('sic')
    if(state.crowded)no.push('police','radio','fetch')
    return no
  }
  // One of those who saw it says something, the others only show it.
  function witness(victim,kind){
    const list=all.filter(a=>a!==victim&&!a.busy&&!a.guest&&!a.hidden&&!a.dead&&!runs.has(a.name)&&gap(a,victim)<17&&near(a,24)).sort((a,b)=>gap(a,victim)-gap(b,victim))
    list.forEach((a,i)=>E.after(.5+.45*i,()=>{
      if(a.busy||runs.has(a.name))return
      feel(mindOf(a.name),a.name,'other')
      if(!i&&Math.random()<.75)start(a.name,'remark',{kind:'other'});else act(a,['laughpoint','facepalm','film','clap','shoo'][floor(Math.random()*5)])
    }))
  }
  // Something that everybody around can hear or see.
  function event(kind,range,{from,most=1,skip}={}){
    const at=from||P(),list=all.filter(a=>a.name!==skip&&!a.busy&&!a.guest&&!a.hidden&&!a.dead&&!runs.has(a.name)&&gap(a,at)<range&&near(a,30)&&E.now-(mindOf(a.name).at[kind]??-1e9)>16).sort((a,b)=>gap(a,at)-gap(b,at))
    list.forEach((a,i)=>{
      const mind=mindOf(a.name)
      mind.at[kind]=E.now;feel(mind,a.name,kind)
      if(i<most&&!stage.talk)start(a.name,decide(a.name,kind,mind,Math.random,ruled(a.name)),{kind})
      else E.after(.3+.3*i,()=>{if(!a.busy&&gesture[kind])act(a,gesture[kind])})
    })
    return list.length
  }

  // --- What he does without noticing --------------------------------------------------------
  function watch(dt){
    const p=P(),vx=(p.x-seen.x)/max(dt,.001),vz=(p.z-seen.z)/max(dt,.001)
    seen.x=p.x;seen.z=p.z
    if(p.photo!==photo){
      photo=!!p.photo
      if(photo)all.filter(a=>near(a,13)&&ahead(a)>.55&&!a.busy&&!a.guest).slice(0,4).forEach(a=>start(a.name,'pose',{kind:'photo'}))
    }
    if(p.photo)return
    if(state.sips>sips)event('drink',8);sips=state.sips
    if(!!p.climb!==up){up=!!p.climb;if(up)event('climb',9)}
    if(!!state.fire!==lit){lit=!!state.fire;if(lit&&!state.crowded)gather=3}
    if(state.felled.length>felled){felled=state.felled.length;event('fell',15,{most:2})}
    const talk=stage.talk
    for(const a of all){
      const d=gap(a,p)
      if(a.hidden||a.dead||a.guest||d>7)continue
      const mind=mindOf(a.name),since=k=>E.now-(mind.at[k]??-1e9),front=ahead(a)
      if(talk&&!talk.passing)continue
      const to=away(a,p),speed=vx*to.x+vz*to.z
      if(d<.68&&speed>.7&&speed<9&&since('bump')>7&&!a.busy){if(a.hit)a.hit({x:a.x,y:a.y+1.1,z:a.z},to,.3);deed('bump',{who:a.name});continue}
      // Somebody who runs has a right to his track.
      if(a.name==='bezec'&&a.v>1.8&&d<1.5&&hypot(vx,vz)<.4&&!a.busy&&since('block')>14){
        mind.at.block=E.now;const f=a.figure,facing=-(sin(f.yaw)*to.x+cos(f.yaw)*to.z)
        if(facing>.75){if(mind.anger>.2||(mind.n.block=(mind.n.block||0)+1)>1)start('bezec','barge',{kind:'shoved'});else deed('bump',{who:'bezec'});continue}
      }
      const still=hypot(vx,vz)<.35&&!p.climb&&!E.busy?.()
      a.watched=still&&d<2.6&&front>.9&&stage.quiet()&&!a.busy?(a.watched||0)+dt:0
      if(a.watched>9&&since('stare')>25){a.watched=0;deed('stare',{who:a.name});continue}
      a.dazzled=E.lampOn&&E.dark>.45&&d<6&&front>.95?(a.dazzled||0)+dt:0
      if(a.dazzled>1.3&&since('lamp')>40){a.dazzled=0;deed('lamp',{who:a.name});continue}
      if(state.axeOut&&d<3.4&&front>.75&&since('axe')>45&&!(a.name==='hajny'&&!state.people.hajny.met)&&!a.busy&&!E.swinging?.()){deed('axe',{who:a.name});continue}
    }
  }
  let gather=0
  function fires(dt){
    if(!(gather>0)||(gather-=dt)>0||!state.fire||scene())return
    const f=state.fire,cold=['pani','hajny','houbar','tomas','bezec'].map(n=>people[n]).filter(a=>!a.busy&&!a.guest&&!a.hidden&&gap(a,f)<19).sort((a,b)=>gap(a,f)-gap(b,f))[0]
    if(cold&&!(cold.name==='pani'&&state.dog==='lost')){start(cold.name,'warm',{kind:'fire'});gather=26+20*Math.random()}
  }
  // Two people meet on the path. Franta only has to stand close enough.
  const ids=crossings.map((c,i)=>c.talk.map((_,k)=>`cross.${i}.${k}`))
  function meet(dt){
    if((crossAt-=dt)>0)return
    crossAt=.4
    if(!stage.quiet()||state.crowded)return
    crossings.forEach((c,i)=>{
      if((state.crossed??=[]).includes(i)||!stage.quiet())return
      const [a,b]=c.of.map(n=>people[n])
      if([a,b].some(o=>o.busy||o.guest||o.hidden||runs.has(o.name))||gap(a,b)>c.near||!near(a,17))return
      state.crossed.push(i);a.figure.look=E.eyes(b);b.figure.look=E.eyes(a)
      start(a.name,'crossing',{kind:'chat',lines:ids[i],heavy:false})
    })
  }
  // Nobody who stands in the cold stands still.
  const habits={houbar:['scratch','cough','peek'],santa:['cough','shiver','warm','scratch'],tomas:['warm','shiver','scratch'],klara:['warm','shiver','brush'],pani:['warm','shiver','beckon'],hajny:['peek','scratch','cough','listen'],kluk:['snowpick','cheer','warm'],babka:['hips','fist'],bezec:[]}
  function habit(dt){
    if((fidget-=dt)>0)return
    fidget=1.6+2.6*Math.random()
    const list=all.filter(a=>a.act&&!a.busy&&!a.guest&&!a.hidden&&!a.dead&&!a.voice&&!a.pose&&!a.acting&&a.v<.1&&near(a,20)&&habits[a.name]?.length)
    const a=list[floor(Math.random()*list.length)]
    if(a){const h=habits[a.name];a.act(h[floor(Math.random()*h.length)])}
  }

  function step(dt){
    for(const name in minds)if(natures[name])cool(minds[name],name,dt)
    wet=max(0,wet-dt)
    for(const c of [...runs.values()])advance(c,dt)
    const l=people.houbar,m=mindOf('houbar')
    if(m.helmet&&E.now>m.helmet&&!l.busy){m.helmet=0;if(l.props.helmet){l.props.helmet.visible=false;l.props.basket.visible=l.props.hat.visible=true}}
    if(waiting.length&&!stage.talk&&stage.quiet()){const {who,kind}=waiting.shift();if(!people[who].guest||kind==='ball')start(who,decide(who,kind,mindOf(who),Math.random,ruled(who)),{kind})}
    if((look-=dt)<0){watch(.1-look);look=.1}
    fires(dt);meet(dt);habit(dt)
    // Whoever has been sent for Franta by Jarda does not only have a look.
    if(E.now-summoned<60&&!people.hajny.busy&&!people.hajny.guest&&gap(people.hajny,P())<2.7&&stage.quiet()&&!stage.talk){summoned=-1e9;state.heard=null;feel(mindOf('hajny'),'hajny','other',4);start('hajny','ticket',{kind:'ball'})}
  }

  return {
    deed,event,step,pick,start,mindOf,runs,
    // Snow and other things on the way through the air.
    passed(a){if(a&&a.name in people&&!stage.talk&&!runs.has(a.name)&&E.now-(mindOf(a.name).at.miss??-1e9)>6){mindOf(a.name).at.miss=E.now;deed('miss',{who:a.name})}},
    struck(by){struck=by},
    fell(by){event('fallen',13,{skip:by?.name})},
    leaked(p){
      if(wet>0)return
      const a=all.find(a=>!a.hidden&&!a.guest&&gap(a,p)<.55)
      if(a){wet=6;deed('peed',{who:a.name})}
    },
    // The story needs somebody now. He drops whatever he is doing.
    drop(a){const c=runs.get(a.name);if(c)finish(c)},
    // The words of somebody who has nothing new to tell, never the same twice in a row.
    chat(id,barks=[]){
      const name=id==='par'?(minds.turn=minds.turn==='klara'?'tomas':'klara',minds.turn):id,mind=mindOf(name),old=mind.barks??=[]
      const left=barks.filter(b=>!old.includes(b)&&(id!=='par'||b[0]===(name==='klara'?'k':'t')))
      if(left.length){old.push(left[0]);return left[0]}
      return pick(name,name==='tomas'&&state.engaged?'wed':name==='bezec'&&state.viral&&!mind.shown?(mind.shown=true,'views'):'chat')
    },
    // He has not forgotten, and says so before anything else.
    grudge(id){
      const name=id==='par'?(mindOf('tomas').anger>mindOf('klara').anger?'tomas':'klara'):id,mind=mindOf(name)
      if(!natures[name]||mind.anger<.28||E.now-(mind.at.grudge??-1e9)<60)return null
      mind.at.grudge=E.now
      return pick(name,'grudge')
    },
    offer(front){
      const list=[]
      for(const a of all){
        if(a.hidden||a.dead||a.guest)continue
        const d=front(a,2.4)
        if(!(d<2.4))continue
        if(lies(a)&&runs.get(a.name)?.play!=='raise')list.push({d:d-1.2,symbol:'hand',label:'Pomoct na nohy',run(){const run=runs.get(a.name);if(run)run.helped=true;start(a.name,'raise',{kind:'up'})}})
        else if(mindOf(a.name).anger>.42&&!stage.talk&&!a.busy)list.push({d:d-.3,label:'Omluvit se',run:()=>start(a.name,'sorry',{kind:'sorry'})})
        else if(calling===a.name)list.push({d:d-.3,label:'Omluvit se, než to dořekne',run:()=>start(a.name,'sorry',{kind:'sorry'})})
      }
      return list
    },
    get calling(){return calling},
    clear(){for(const c of [...runs.values()])finish(c);waiting.length=0;calling=null}
  }
}
