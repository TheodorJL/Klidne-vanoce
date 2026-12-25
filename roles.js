import * as T from './vendor/three.module.min.js'
import {flaskHeld} from './wear.js'
import {clamp,gap} from './cast.js'
import {bolete} from './cards.js'
import {cross,loopRadius,pathDist,sign,trail} from './ecology.js'
import {lob} from './dust.js'

const {PI,sin,cos,min,max,hypot,atan2,random}=Math
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const chance=(a,b)=>a+random()*(b-a)

// The jogger's lap: north along the trail and home on the eastern loop.
export function lapRoute(){
  const line=[]
  for(let z=43;z>=-42;z-=1.6)line.push({x:trail(z)+.32,z})
  const from=atan2(line.at(-1).z,line.at(-1).x),to=atan2(line[0].z,line[0].x)
  for(let a=from+.04;a<to-.03;a+=.036){const r=loopRadius(a);line.push({x:r*cos(a),z:r*sin(a)})}
  return line
}
const along=(f,a,b,step=1.5)=>{const p=[];for(let t=a;a<b?t<=b:t>=b;t+=a<b?step:-step)p.push(f(t));return p}

// Who is meant by a line that is not for Franta.
export const spokenTo={k01:'tomas',t01:'klara',t04:'klara',k03:'tomas',k04:'tomas'}
// Where somebody looks while Franta is about: at him ('you'), at the one he
// loves ('mate') or at whatever he is doing (null). A newcomer gets one good
// look, afterwards only a glance now and then.
export function attention(g,{d,reach,mate=false,walking=false},dt,random=Math.random){
  if(d>reach+(g.met?1.5:0)){g.met=false;g.left=0;return mate&&!walking?'mate':null}
  if(!g.met){g.met=true;g.on='you';g.left=1.2+1.2*random();return g.on}
  if((g.left-=dt)>0)return g.on
  const close=d<2.4,own=()=>mate&&random()<(walking?.55:.92)?'mate':null
  if(g.on==='you'){g.on=own();g.left=(close?2.4:4.5)+4*random()}
  else{g.on=random()<(mate?close?.4:.2:close?.85:.6)?'you':own();g.left=g.on==='you'?.9+1.1*random():2+3*random()}
  return g.on
}

// What everybody is up to before Franta comes by, and again after he leaves.
export function roles(E){
  const {people,woods,ground,state,world}=E
  const {houbar,santa,bezec,tomas,klara,pani,hajny,kluk,babka}=people
  const lap=lapRoute(),flaskGeometry=flaskHeld(),flasks=new Map()
  // The flask of slivovice goes from hand to hand.
  function flask(a,on){
    if(!flasks.has(a)){const m=a.hold('flask',flaskGeometry,{slide:-.05,turn:PI/2,r:.0165,clasp:[.55,1,1,1,1.02,0],joints:[.10,1.30,1.05],mouth:.153});flasks.set(a,m)}
    flasks.get(a).visible=on
  }
  for(const a of [bezec,hajny])flask(a,false)
  houbar.serve('bolete',bolete(),.070)

  // Jarda works through a few trunks beside the trail.
  const stems=world.trees.filter(t=>t.r>.11&&t.x<-1&&gap(t,{x:-7,z:13.5})<9&&pathDist(t.x,t.z)>1.7&&pathDist(t.x,t.z)<8)
    .sort((a,b)=>gap(a,{x:-6,z:14})-gap(b,{x:-6,z:14})).slice(0,5)
  const posts=stems.map(t=>{const a=atan2(trail(t.z)-t.x,.6)+.7,r=(t.r||.2)+.46;return {x:t.x+sin(a)*r,z:t.z+cos(a)*r,trunk:t}}).filter(p=>woods.free(p.x,p.z,.12))
  if(!posts.length)posts.push({...woods.spot(-6,14,.6,1.5),trunk:{x:-7,z:14}})
  let post=0,picking=8
  // The snowman stands in the open, Matýsek is never far from it.
  const mound=E.snowman.at
  const beat=[{x:-11,z:-11},{x:-19,z:-7},{x:-25,z:-13},{x:-20,z:-21},{x:-12,z:-20}].map(p=>woods.spot(p.x,p.z,.7))
  const stroll=[...along(x=>({x,z:cross(x)-.2}),9,-17),...along(x=>({x,z:cross(x)+.2}),-17,9)]
  const walkies=[...along(z=>({x:trail(z)-.25,z}),-13,-39),...along(z=>({x:trail(z)+.25,z}),-39,-13)]
  const timer={pair:14,kid:3,throw:9,gulp:9,ranger:0,hunt:0,call:0,pani:9}

  // What Martin (tomas) and Lenka (klara) do together. Nothing of it may stay in their hands.
  const pair=[tomas,klara],spot=V()
  let vow=null
  const heart=(a,h)=>({get x(){return a.x},get y(){return a.y+h},get z(){return a.z}})
  function settle(){
    if(!vow)return
    vow=null;tomas.props.ring.visible=false
    for(const a of pair){a.quietHands=false;if(['propose','take','hug'].includes(a.doing?.name))a.quit();if(a.pose?.left===Infinity)a.release()}
  }
  function adore(a){
    const b=a===tomas?klara:tomas
    a.figure.look=E.eyes(b)
    if(!a.pose&&!a.moving){a.face(b);a.turning=true}
  }

  const start={
    houbar(){houbar.put(posts[0].x,posts[0].z,atan2(posts[0].trunk.x-posts[0].x,posts[0].trunk.z-posts[0].z));houbar.stance='crouch'},
    santa(){const s=E.bench;santa.put(s.x,s.z,s.yaw);santa.fixed=true;santa.barrier.r=.42},
    bezec(){bezec.put(lap[0].x,lap[0].z,PI);bezec.join(lap,{speed:2.75,loop:true});if(state.people.bezec.met>4)bezec.restMood={smile:1}},
    tomas(){tomas.put(stroll[0].x,stroll[0].z,-PI/2);tomas.join(stroll,{speed:.72,loop:true})},
    klara(){klara.put(tomas.x,tomas.z-.62,-PI/2)},
    pani(){pani.put(walkies[4].x,walkies[4].z,PI);pani.join(walkies,{speed:.95,loop:true})},
    hajny(){hajny.put(beat[2].x,beat[2].z,1);patrol()},
    kluk(){const p=woods.spot(mound.x+.95,mound.z+.7,.2);kluk.put(p.x,p.z,atan2(mound.x-p.x,mound.z-p.z))},
    babka(){babka.put(sign.x+1.4,sign.z+7,PI);babka.hidden=true}
  }

  // Somebody who stops looks up into the trees or between them.
  function gaze(a){
    const t=a.figure.yaw+chance(-1.1,1.1),d=chance(6,14)
    a.figure.look={x:a.x+sin(t)*d,y:a.y+chance(1,7),z:a.z+cos(t)*d}
  }
  // Slivovice shows in the way he walks.
  const sober=hajny.gait,tipsy=[['stagger',.82],...sober.slice(1)]
  function patrol(){
    hajny.figure.look=null
    hajny.walks(state.bribed?tipsy:sober);hajny.join(beat,{speed:state.bribed?.8:1,loop:true})
  }
  // Chopping carries far. The ranger comes, goes right up to whoever is there,
  // or looks at the damage, and then returns to his round.
  function investigate(h,dt){
    const p=E.player,d=gap(hajny,h),near=gap(hajny,p),done=()=>{state.heard=null;timer.ranger=chance(.4,1.2);hajny.restMood={glare:.25}}
    if(hajny.pose)return
    hajny.restMood={glare:.8}
    if((h.left-=dt)<0){done();return}
    if(near<13&&!E.climbing&&(d<9||woods.clear(hajny,p,.02))){
      hajny.figure.look=E.look
      if(near>2.5&&!hajny.lost)hajny.go(p,{speed:near>6?2.2:1.7})
      else{
        hajny.halt().face(p)
        // He has said his piece already. A grumble, and off he goes.
        if((h.stay=(h.stay??5.5)-dt)<0)done()
        else if((h.fuss=(h.fuss??.8)-dt)<0){h.fuss=chance(3,5);hajny.figure.play(random()<.5?'sulk':'rant',{mask:true,once:true,fade:.4,at:chance(0,3)})}
      }
    }else if(d>2.1&&!hajny.lost)hajny.go(h,{speed:2.1})
    else if(!h.looked&&d<4){
      // Nobody here, only a fresh stump.
      h.looked=true;hajny.halt().face(h);hajny.figure.look={x:h.x,y:ground(h.x,h.z)+.4,z:h.z}
      if(state.felled.length&&!state.told.includes('j04')&&E.far('j04',E.eyes(hajny)))state.told.push('j04')
      hajny.perform('kneel',{seconds:4.5,then(){hajny.perform('rise',{seconds:2.6,then:()=>gaze(hajny)})}})
    }else done()
  }

  const step={
    houbar(dt){
      if(houbar.moving||houbar.pose)return
      if((picking-=dt)>0)return
      picking=chance(8,14);post=(post+1)%posts.length
      const p=posts[post]
      houbar.stance='idle'
      houbar.go(p,{speed:.98,then(){houbar.face(p.trunk);houbar.stance='crouch';houbar.figure.look=null}})
    },
    santa(dt){
      if((timer.gulp-=dt)<0){
        timer.gulp=chance(13,26)
        if(!santa.acting&&!santa.voice)santa.sip()
      }
      santa.figure.asleep=gap(santa,E.player)>17&&state.people.santa.met>1&&E.now%90>50
    },
    bezec(dt){if(!bezec.moving&&!bezec.pose)bezec.join(lap,{speed:state.people.bezec.met>4?3.1:2.75,loop:true})},
    tomas(dt){
      if(!tomas.moving&&!tomas.pose&&(timer.pair-=dt)<0){timer.pair=chance(16,30);tomas.join(stroll,{speed:.72,loop:true})}
      else if(tomas.moving&&(timer.pair-=dt)<0){timer.pair=chance(4,8);tomas.halt().face(klara);klara.halt().face(tomas)}
    },
    klara(dt){
      if(tomas.moving){
        const f=tomas.figure,p={x:tomas.x+cos(f.yaw)*.62,z:tomas.z-sin(f.yaw)*.62},d=gap(p,klara)
        klara.escort=tomas.barrier;tomas.escort=klara.barrier
        if(d>.24)klara.go(p,{speed:clamp(tomas.v+d*1.5,.3,2.4)})
      }else if(!klara.moving&&!klara.pose&&!vow)klara.face(tomas)
    },
    pani(dt){
      if(state.dog==='lost'){
        // She wanders about and calls him.
        if(!pani.moving&&(timer.pani-=dt)<0){timer.pani=chance(3,6);const z=clamp(pani.z+chance(-6,6),-40,-8);pani.go(woods.spot(clamp(pani.x+chance(-6,6),trail(z)-9,trail(z)+9),z,.6),{speed:1.25})}
        return
      }
      if(!pani.moving&&!pani.pose&&(timer.pani-=dt)<0){timer.pani=chance(10,20);pani.join(walkies,{speed:.95,loop:true})}
      else if(pani.moving&&(timer.pani-=dt)<0){timer.pani=chance(3,6);pani.halt().face(E.beasts.dog)}
    },
    hajny(dt){
      if(state.chase>0){
        state.chase-=dt
        const d=gap(hajny,E.player)
        hajny.go(E.player,{speed:min(3.1,1.2+d*.6)})
        if(E.climbing&&d<2.6){hajny.halt().face(E.player);state.chase=min(state.chase,2)}
        if(d<1.7&&!E.climbing){state.chase=0;hajny.halt().face(E.player);state.caught?E.mood.start('hajny',random()<.5?'barge':'ticket',{kind:'ball'}):E.bark('hajny','j06');state.caught=true}
        else if(d>17||state.chase<=0){state.chase=0;hajny.halt();E.bark('hajny','j07');timer.ranger=4}
        return
      }
      if(state.heard){investigate(state.heard,dt);return}
      if(!hajny.moving&&!hajny.pose&&(timer.ranger-=dt)<0){hajny.restMood={glare:.25};timer.ranger=chance(3,7);patrol()}
      else if(hajny.moving&&random()<dt*.04){hajny.halt();gaze(hajny);timer.ranger=chance(3,6)}
    },
    kluk(dt){
      const p=E.player,d=gap(kluk,p),met=state.people.kluk.met
      if(kluk.moving||kluk.pose)return
      if(met&&d<13&&d>3&&!E.talking&&(timer.throw-=dt)<0){timer.throw=chance(11,21);E.kidThrows(d>6?.8:.35);return}
      if((timer.kid-=dt)<0){
        timer.kid=chance(5,9)
        const a=random()*2*PI,q=woods.spot(mound.x+sin(a)*1.05,mound.z+cos(a)*1.05,.2)
        kluk.stance='idle'
        kluk.go(q,{speed:1.3,then(){kluk.face(mound);kluk.stance=random()<.55?'crouch':'idle';E.puffs.puff({x:mound.x,y:ground(mound.x,mound.z)+.5,z:mound.z},{amount:.3,speed:.4})}})
      }
    },
    babka(dt){
      const p=E.player
      if(state.over==='babka'||state.over==='fire'){
        if(gap(babka,p)>2.6&&!E.climbing)babka.go(p,{speed:clamp(gap(babka,p)*.5,.8,2.2)})
        else babka.halt().face(p)
        return
      }
      if(babka.hidden){
        // She calls from the edge of the forest. She only comes to the door.
        const calls=[[17,'b01'],[240,'b02'],[430,'b02'],[640,'b02']]
        const due=calls[state.calls||0]
        if(due&&due[1]==='b01'&&state.tree)state.calls=(state.calls||0)+1
        else if(due&&E.now>due[0]&&!E.talking&&E.far(due[1],{x:sign.x,y:p.y+1,z:sign.z+22}))state.calls=(state.calls||0)+1
        return
      }
      const d=gap(babka,p),hiding=E.climbing&&p.y-ground(p.x,p.z)>3.2||p.low&&p.pace<.4&&!E.lampOn
      babka.hidingNear=hiding&&d<7
      if((timer.call-=dt)<0&&!E.talking){
        timer.call=chance(19,31)
        if(hiding&&d<8){E.bark('babka','b04');timer.call=9;state.sniffed=(state.sniffed||0)+1}
        else if(d>6)E.bark('babka',['b03','b02'][state.shouts=(state.shouts||0)+1&1])
      }
      const seen=!hiding&&d<13||state.sniffed>1
      if(d<1.7&&(seen||!hiding))babka.halt().face(p)
      else if(seen)babka.go(p,{speed:d>5?1.9:1.45})
      else if((timer.hunt-=dt)<0||!babka.moving){
        timer.hunt=9
        const r=hiding?4:min(12,d*.4);babka.go(woods.spot(p.x+chance(-r,r),p.z+chance(-r,r),.5),{speed:1.4})
      }
    }
  }
  // After a talk everybody picks up where they were.
  const resume={
    houbar(){picking=chance(1.5,3)},
    bezec(){bezec.join(lap,{speed:state.people.bezec.met>4?3.2:2.75,loop:true})},
    tomas(){timer.pair=chance(3,6);tomas.release();klara.release()},
    pani(){timer.pani=chance(1,3)},hajny(){timer.ranger=chance(.3,1);if(state.heard){state.heard=null;gaze(hajny)}},kluk(){timer.kid=1.5;timer.throw=min(timer.throw,8)},santa(){timer.gulp=chance(4,9)}
  }

  // Everything that happens between two lines. Each returns a function that
  // tells whether the moment is over.
  const wait=s=>dt=>(s-=dt)<0
  // The flask goes over to somebody, he drinks and hands it back.
  function share(a,drinks,then){
    let t=0,step=0,left=0
    const hand=()=>a.figure.bone('R Hand',spot)
    a.act('take',{side:'R',at:E.reachable,seconds:2.2})
    E.reach({what:'flask',give:true,at:hand,far:.8,then(){step=1;flask(a,true);E.pour()}})
    return dt=>{
      t+=dt
      if(step===1){step=2;left=drinks;a.sip({seconds:drinks+.2})}
      else if(step===2&&(left-=dt)<0&&!E.reaching){step=3;a.act('give',{side:'R',at:E.reachable,seconds:2.6});left=.6}
      else if(step===3&&(left-=dt)<0){step=4;E.reach({what:'flask',take:true,at:hand,far:.8,show:.2,then(){flask(a,false);a.quit()}})}
      if(step===4&&!E.reaching||t>14){flask(a,false);then?.();return true}
      return false
    }
  }
  E.share=share
  const actions={
    tip(){houbar.figure.play('wave',{mask:true,fade:.4,once:true,at:.5});E.hint('Jarda ukázal k houbě. Sleduj zlatou šipku.');return wait(1.4)},
    // He holds it out on his palm until Franta takes it.
    mushroom(){
      const m=houbar.props.bolete;m.visible=true;houbar.act('give',{side:'R',at:E.reachable,seconds:3})
      let t=0,asked=false
      return dt=>{
        t+=dt
        if(t>.7&&!asked){asked=true;E.reach({what:'bolete',take:true,at:()=>houbar.figure.bone('R Hand',spot),far:.8,show:.9,then(){m.visible=false;state.gifts++;E.tell('Jarda ti dal hřib. Do kuby se hodí.');E.changed()}})}
        return t>1&&!E.reaching||t>6
      }
    },
    drink(){
      santa.sip()
      let t=0,done=false
      return dt=>{t+=dt;if(t>2.1&&!done){done=true;E.sip('Karlův rum')}return t>4.4}
    },
    gift(){
      if(state.tree)E.tell('Dva stromky. To bude Božka čubrnět.')
      const q=E.present.getWorldPosition(new T.Vector3());q.y+=.5
      E.reach({at:()=>q,fist:true,turn:true,near:.7,low:.3,stay:.3,then:E.takeGift});return wait(2.2)
    },
    collapse(){bezec.halt();let t=0;return dt=>{t+=dt;if(t>.5&&!bezec.pose&&bezec.v<.3){bezec.face(E.player);bezec.perform('kneel',{hold:true})}return t>3.4}},
    treat(){
      return share(bezec,3.1)
    },
    // He goes down on one knee, holds the open box out to her and looks up.
    kneel(){
      settle();vow='kneel';tomas.halt();klara.halt();tomas.quietHands=klara.quietHands=true
      klara.escort=tomas.barrier;tomas.escort=klara.barrier
      let t=0,step=0
      return dt=>{
        t+=dt
        if(t>.7&&!step){step=1;const d=gap(tomas,klara)||1,k=(1.02-d)/d;if(k>0)klara.nudge((klara.x-tomas.x)*k,(klara.z-tomas.z)*k,Math.max(.5,d*-k/1.2))}
        if(t>1.5&&step===1){step=2;tomas.perform('kneel',{hold:true})}
        if(t>2.5&&step===2){step=3;tomas.props.ring.visible=true;tomas.act('propose',{side:'R',at:heart(klara,1.2),seconds:90})}
        return t>4.2
      }
    },
    // She takes the box, he gets up, and then nobody else exists for a while.
    kiss(){
      vow='kneel';state.engaged=true;tomas.restMood=klara.restMood={smile:1}
      klara.act('take',{at:{get x(){return tomas.figure.bone('R Hand',spot).x},get y(){return tomas.figure.bone('R Hand',spot).y+.08},get z(){return tomas.figure.bone('R Hand',spot).z}},seconds:2})
      let t=0,step=0
      return dt=>{
        t+=dt
        if(t>.95&&!step){step=1;tomas.props.ring.visible=false;tomas.quit();tomas.release();tomas.perform('rise',{seconds:2.6})}
        if(t>3.5&&step===1){step=2;const d=gap(tomas,klara)||1,k=(d-.38)/d;if(k>0)for(const [a,b] of [[tomas,klara],[klara,tomas]])a.nudge((b.x-a.x)*k/2,(b.z-a.z)*k/2,Math.max(.5,d*k/2.6))}
        if(t>4&&step===2){step=3;vow='hug';for(const a of [tomas,klara])a.act('hug',{side:'R',seconds:6.5,then:()=>{if(vow==='hug')settle()}})}
        return t>5.4
      }
    },
    sniff(){E.wild.dog('sniff');return wait(3.4)},
    pet(){E.pet();return wait(3.4)},
    lost(){
E.lose();return wait(2.4)
    },
    reunion(){E.wild.dog('home');state.dog='home';E.changed();const late=wait(6);return dt=>late(dt)||gap(E.beasts.dog,pani)<1.3},
    bribe(){
      state.bribed=true;state.heard=null;return share(hajny,4.2,()=>{hajny.restMood={smile:.8}})
    },
    chase(){state.heard=null;state.chase=13;return wait(.2)},
    snowball(){let t=0,thrown=false;return dt=>{t+=dt;if(!thrown){thrown=true;E.kidThrows(.2)}return t>1.9}},
    nose(){E.reach({at:()=>E.snowman.nose.getWorldPosition(spot),far:.8,quick:true});E.snowman.mend();E.snowman.nose.visible=true;state.nose=true;E.puffs.puff({x:mound.x,y:ground(mound.x,mound.z)+1.3,z:mound.z},{amount:.3,speed:.3});return wait(1.1)},
    swing(){
      babka.figure.play('rageF',{mask:true,fade:.2,at:3,rate:1.6});let t=0,hit=false
      return dt=>{t+=dt;if(t>.55&&!hit){hit=true;if(gap(babka,E.player)<3.4&&!E.climbing)E.bonk(babka)}return t>1.7}
    },
    home(){state.over??='babka';babka.restMood={smile:.5};E.changed();E.tell('Božka tě vezme domů. Až budeš chtít, řekni jí.',5200);return wait(.3)}
  }
  const throwFrom=(actor,target,speed,h=actor.figure.bone('R Hand'))=>[h,lob(h,target,speed)]
  return {start,step,resume,actions,flask,throwFrom,lap,pair,adore,settle(){settle();flask(hajny,false)},get vow(){return vow}}
}
