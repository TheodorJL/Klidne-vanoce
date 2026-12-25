import * as T from './vendor/three.module.min.js'
import {fromSite,gate,plan,toSite} from './gate.js'
import {clamp,gap} from './cast.js'
import {sign,trail} from './ecology.js'
import {beanie,rollingPin} from './wear.js'

const {PI,sin,cos,min,max,abs,hypot,atan2,random,ceil}=Math
const dusk=1285
export const late=['dead','tracks','wife','end']

// Where everybody was when it became quiet: site coordinates of the bunker,
// heading, pose. They had come to look at the door.
const fallen={
  hajny:[.95,2.3,PI,'front'],houbar:[-1.35,6.3,.5,'side'],santa:[-2.7,13.7,2.5,'back'],
  tomas:[2.5,14.7,.35,'back'],klara:[3.22,14.75,.30,'back'],pani:[-4.7,16.9,2.2,'curled'],bezec:[.7,25,.15,'front']
}
const herd=[[-6.4,20.2,.4],[-5.0,20.9,.5],[-4.1,21.3,.3]]
const words={santa:'f17',houbar:'f18',par:'f19',bezec:'f20',hajny:'f21',pani:'f22',kluk:'f24'}
// The machine has a kind word for everybody.
const obituaries={santa:'g50',houbar:'g51',par:'g52',bezec:'g53',hajny:'g54',pani:'g55',kluk:'g56'}
const labels={santa:'Zatřást Karlem',houbar:'Zatřást Jardou',par:'Podívat se na Martina a Lenku',bezec:'Nahmatat Jirkovi tep',hajny:'Zatřást hajným Tomášem',pani:'Sáhnout na Ferdu',kluk:'Zvednout čepici'}

// The machine has granted the wish. What Franta finds upstairs, who is
// missing and how it all ends.
export function aftermath(E,{begin,finish}){
  const {state,people,beasts,gateway,woods,tracks,snowman}=E
  const at=(u,v)=>fromSite(u,v),face=a=>gate.yaw+a
  const is=(...list)=>list.includes(state.step),once=id=>!state.told.includes(id)&&!!state.told.push(id)
  // Something waits on a log by the signpost and looks the way home.
  const bench=E.homeSeat,trace=[],spots=new Map()
  let left=0,ended=false
  // Announcements wait until it is quiet.
  const notices=[];let rest=0
  function announce(dt){
    if(!notices.length||E.speaking){rest=0;return}
    if((rest+=dt)<(notices[0].wait||.7))return
    const {id,then}=notices.shift();rest=0
    E.speaker(id);if(then)E.after(3.2,then)
  }

  // --- What is left lying in the snow ---------------------------------------
  const things=new T.Group();things.matrixAutoUpdate=false;things.visible=false;E.root.add(things)
  const own=k=>{const m=people[k].cloth.clone();m.uniforms={...people[k].cloth.uniforms,settled:{value:.35}};return m}
  const pin=new T.Mesh(rollingPin(),own('babka')),cap=new T.Mesh(beanie(people.kluk.figure.model,{main:[.66,.06,.07],trim:[.92,.90,.86],ball:[.94,.92,.88],stripes:[.92,.90,.86]}),own('kluk'))
  for(const m of [pin,cap]){m.geometry.center();m.raycast=()=>{};things.add(m)}
  const drop=(m,p,y,...turn)=>{m.position.set(p.x,E.surface(p.x,p.z)+y,p.z);m.rotation.set(...turn);m.updateMatrixWorld(true)}
  const pinAt=at(-.55,13.1),capAt=at(1.9,18.4)
  drop(pin,pinAt,.022,0,.7,PI/2);drop(cap,capAt,.045,.35,2.1,.2)

  // Somebody walked away from the door. Every step can be followed.
  function route(){
    const s=snowman.at,stops=[at(-.4,14.2),{x:s.x-1.5,z:s.z-1.3},{x:s.x-2.2,z:s.z+1.4}],list=[]
    for(let z=2;z<sign.z-3;z+=2.2)stops.push({x:trail(z)+.35*sin(z*1.7),z})
    stops.push({x:bench.x-.3,z:bench.z-1.5})
    for(let i=1;i<stops.length;i++){
      const a=stops[i-1],b=stops[i],n=ceil(gap(a,b)/.58)
      for(let k=0;k<n;k++)list.push({x:a.x+(b.x-a.x)*k/n,z:a.z+(b.z-a.z)*k/n,a:atan2(b.x-a.x,b.z-a.z)})
    }
    return list
  }
  function print(list,kind,wide){
    list.forEach((p,i)=>{const k=i%2?-1:1;tracks.stamp(p.x+k*wide*cos(p.a),p.z-k*wide*sin(p.a),p.a-.08*k,kind,.98,k)})
  }

  // --- Everybody lies down ------------------------------------------------------
  const ground=(x,z)=>E.ground(x,z)
  function lay(a,x,z,yaw,pose,seed){
    a.halt();a.release();a.hush({});a.figure.look=null;a.revenge=0
    Object.assign(a,{guest:true,fixed:true,dead:true,seated:false,busy:false,hidden:false});a.barrier.r=.24
    a.settled.value=.82;if(a.cloth)a.cloth.uniforms.settled.value=.95
    if(a.lay)a.lay({x,z,yaw,pose,seed})
    else{
      const f=a.figure,down=pose==='front'
      a.put(x,z,yaw);f.asleep=true;f.moodGoal={};f.layers=[];f.play('idle',{fade:0});f.update(0,null)
      f.tilt=down?PI/2:-PI/2;f.roll=pose==='side'||pose==='curled'?.9:0;f.y=ground(x,z)+(down?.10:.09);f.place()
    }
    spots.set(a.name,{x,z})
  }
  function fell(b,x,z,yaw,side){
    b.halt?.();b.dead=true;b.fixed=true;b.hidden=false;b.mode='dead';b.put(x,z,yaw)
    const f=b.figure
    b.lower=.2;b.sit=0;b.wag=0;b.pace(.016);f.tilt=0;f.roll=side*1.46;f.y=ground(x,z)+.07*f.scale;f.asleep=true
    b.shadow.move(x,z,yaw,b.over||((x,z)=>ground(x,z)+.02));f.update(.016,null)
  }
  function dress(){
    let n=1
    for(const [id,[u,v,turn,pose]] of Object.entries(fallen)){
      const q=at(u,v),p=v>12&&!['klara','tomas'].includes(id)?woods.spot(q.x,q.z,.45):q;lay(people[id],p.x,p.z,face(turn),pose,n++*17)
    }
    people.kluk.hidden=true;people.kluk.guest=true
    const d=spots.get('pani');fell(beasts.dog,d.x+.42,d.z+.30,face(1.2),1)
    beasts.boars.forEach((b,i)=>{const q=at(...herd[i]),p=woods.spot(q.x,q.z,.5);fell(b,p.x,p.z,face(herd[i][2]),1)})
    beasts.deer.forEach((b,i)=>{const p=woods.spot(-7+3.4*i,3-5*i,.7);fell(b,p.x,p.z,1.1+i*2,i?1:-1)})
    beasts.piglet.hidden=true
    seat()
    things.visible=true
    trace.length=0;trace.push(...route());print(trace,'shoe',.085)
    // Small feet that stop in the middle of the clearing.
    const from=at(1.1,13.4),n_=ceil(gap(from,capAt)/.42),small=Array.from({length:n_},(_,i)=>({x:from.x+(capAt.x-from.x)*i/n_,z:from.z+(capAt.z-from.z)*i/n_,a:atan2(capAt.x-from.x,capAt.z-from.z)}));print(small.slice(0,-1),'small',.065)
    E.police?.laid?.()
    const crew=E.police?.active?Object.values(E.police.actors):[]
    crew.forEach((a,i)=>{const p=woods.spot(a.x,a.z,.4);lay(a,p.x,p.z,a.figure.yaw+i,i?'side':'back',90+i)})
  }
  // --- It looks like Božka -----------------------------------------------------------
  // It sits straight, it does not blink away the snow and it has no breath.
  const {babka}=people,temperOf=babka.restMood
  function become(seated){
    babka.halt();babka.release();babka.restMood={};babka.hush({})
    Object.assign(babka,{hidden:false,guest:true,fixed:true,seated,busy:false,breathless:true,stance:seated?'sit':'idleF'})
    babka.props.pin.visible=false;babka.settled.value=.8;babka.figure.look=null;babka.figure.asleep=false
  }
  function seat(){
    become(true);babka.put(bench.x,bench.z,bench.yaw);babka.figure.y=bench.y-.44;babka.barrier.r=.35;vision.on=false
  }
  // On the way there it stands ahead of him with its back turned. A blink later
  // it is gone, calls from behind and has been walking after him.
  const vision={on:false,seen:0,rest:2,at:0}
  const sees=q=>{const p=E.player,dx=q.x-p.x,dz=q.z-p.z;return dx*sin(p.yaw)-dz*cos(p.yaw)>hypot(dx,dz)*.62}
  const wink=f=>{E.fade(true,[],.07);E.after(.14,()=>{f();E.fade(false,[],.35)})}
  function haunt(dt){
    const p=E.player,k=state.sights||0,last=trace.length-1
    if(!vision.on){
      if(k>1||(vision.rest-=dt)>0||E.talking)return
      let i=-1
      if(k===0){
        // As far ahead as the trail goes, but well before the log.
        for(let j=min(last-26,nearest+44);j>nearest+15&&i<0;j--){const d=gap(trace[j],p);if(d>10.5&&d<24)i=j}
        if(i<0){if(nearest>last-34)state.sights=1;return}
      }else{
        for(let j=nearest-9;j>=0&&i<0;j--){const d=gap(trace[j],p);if(d>7.5&&d<14&&!sees(trace[j]))i=j}
        if(i<0)return
      }
      const q=trace[i],stand=()=>{become(false);babka.put(q.x,q.z,k?atan2(p.x-q.x,p.z-q.z):q.a);babka.barrier.r=.01}
      Object.assign(vision,{on:true,seen:0,at:i,age:0})
      if(sees(q))wink(stand);else stand()
      // The same shout as in the afternoon.
      if(k)E.after(.9,()=>vision.on&&E.far('b03',{x:q.x,y:babka.y+1.5,z:q.z},{as:'babka',radio:true,rate:.84}))
      return
    }
    vision.age+=dt;if(vision.age<.3)return
    const d=gap(babka,p),open=sees(babka)
    if(k)babka.figure.yaw=atan2(p.x-babka.x,p.z-babka.z)
    if(open&&d<25)vision.seen+=dt
    if(k?vision.seen>1.7||vision.seen>.5&&!open||d<5.5||d>21:vision.at<nearest+3||d<6.5||vision.seen>1.1&&!open)vanish(open,k)
  }
  function vanish(open,k){
    const from={x:babka.x,y:babka.y+1.4,z:babka.z};state.sights=k+1;vision.on=false;vision.rest=1.6
    const gone=()=>{seat();E.puffs.puff({x:from.x,y:from.y-1.1,z:from.z},{amount:.8,speed:.5});E.sound('servo',from,{offset:1.5,duration:.75,near:3,gain:.6})}
    if(open)wink(gone);else gone()
    if(!k)E.after(.9,()=>is('tracks')&&E.solo('u06',true))
    else if(vision.seen>.5&&once('g57'))notices.push({id:'g57',wait:1.2})
  }

  // Back into the evening from the lift.
  function emerge(){
    state.now=max(state.now,dusk);state.step='dead';state.since=state.now;state.looked=[];state.sights=0;left=0
    if(state.fire){state.fire=null;E.fire.light(0)}
    dress();E.changed()
  }

  // --- Looking for somebody who is alive -------------------------------------------
  const bodies=()=>['hajny','houbar','par','santa','pani','kluk','bezec'].filter(id=>!state.looked.includes(id))
  const spot=id=>id==='par'?{x:(people.tomas.x+people.klara.x)/2,z:(people.tomas.z+people.klara.z)/2}:id==='kluk'?capAt:people[id]
  function look(id){
    const {x,z}=spot(id),q={x,y:ground(x,z)+.24,z}
    state.looked.push(id);E.reach({at:()=>q,turn:true,low:.55,near:.72,far:.95,stay:.9});E.kneel(1.9)
    E.after(.7,()=>E.solo(words[id],true));notices.push({id:obituaries[id],wait:1.2})
    if(id==='kluk')E.after(1.2,()=>{cap.visible=false;E.puffs.puff({x:capAt.x,y:ground(capAt.x,capAt.z)+.1,z:capAt.z},{amount:.4,speed:.5})})
    else E.after(.4,()=>{const p=spot(id);E.puffs.puff({x:p.x,y:ground(p.x,p.z)+.2,z:p.z},{amount:.7,speed:.6,size:.07})})
    E.changed()
  }
  function offer(){
    if(!is('dead','tracks')||E.talking)return null
    const p=E.player,s=sin(p.yaw),c=cos(p.yaw)
    for(const id of bodies()){
      const q=spot(id),dx=q.x-p.x,dz=q.z-p.z,d=hypot(dx,dz)
      if(d<1.95&&dx*s-dz*c>d*.35)return {d:.3,first:true,symbol:'hand',label:labels[id],run:()=>look(id)}
    }
    return null
  }

  // --- By the signpost ----------------------------------------------------------------
  const her=(line,rate=.92)=>({line,rate,still:true}),through=line=>({line,through:'babka'})
  const choice={choose:[
    {label:'Jo. Konečně klid.',talk:['d18',{do:'rest'},through('g40'),through('g59'),{do:'ring'}]},
    {label:'Vrať mi je, ty krávo plechová!',talk:['f25',through('g39'),through('g58'),'d24',{do:'undo'},'g41',{do:'dark'},'b05']}
  ],wait:90}
  const pause=s=>()=>{let t=0;return dt=>(t+=dt)>s}
  const actions={
    silence:pause(3.2),breath:pause(1.6),
    // The head comes round, a notch at a time, further than a neck allows.
    turn(){
      const f=babka.figure,p=E.player;let t=0,n=0
      const way=()=>{let a=atan2(p.x-babka.x,p.z-babka.z)-f.yaw;a-=2*PI*Math.round(a/(2*PI));return clamp(a,-1.95,1.95)}
      f.neck=1.95
      return dt=>{
        t+=dt
        if(n<5&&t>.3+n*.5){
          n++;const a=f.yaw+way()*n/5;f.look={x:babka.x+4*sin(a),y:babka.y+1.05+.45*n/5,z:babka.z+4*cos(a)}
          E.sound('servo',{x:babka.x,y:babka.y+1.2,z:babka.z},{offset:.75*n,duration:.4,near:2.5,gain:.55})
        }
        if(t>3.2){f.look=E.look;return true}
        return false
      }
    },
    // He sits down next to her and looks the same way.
    rest(){
      const p=E.player,from={x:p.x,z:p.z,yaw:p.yaw,pitch:p.pitch},c=cos(bench.yaw),s=sin(bench.yaw),x=bench.x-c*.66,z=bench.z+s*.66
      const way=PI-bench.yaw,yaw=way+2*PI*Math.round((p.yaw-way)/(2*PI))
      E.kneel(120);E.robots?.gather?.({x,z},11);let t=0
      return dt=>{
        t+=dt;const k=min(1,t/2.6),e=k*k*(3-2*k)
        p.x=from.x+(x-from.x)*e;p.z=from.z+(z-from.z)*e;p.yaw=from.yaw+(yaw-from.yaw)*e;p.pitch=from.pitch+(-.02-from.pitch)*e
        return t>5.2
      }
    },
    ring(){let t=0;return dt=>{t+=dt;if(t>2.4&&!ended){ended=true;E.fade(true,['Klid: sto procent.'],4)}return t>8.5}},
    // The order goes back up through forty-six metres of concrete.
    undo(){
      // Whatever it was, somebody has pulled the plug.
      const f=babka.figure;f.look={x:babka.x+sin(f.yaw),y:babka.y-.2,z:babka.z+cos(f.yaw)};f.asleep=true
      E.sound('eyes-off',{x:babka.x,y:babka.y+1.2,z:babka.z},{near:5,gain:.6})
      E.robots?.leave?.(3);E.quake(1);gateway.power=0;let t=0,done=false
      return dt=>{t+=dt;if(t>1.4&&!done){done=true;E.shakeIt(.9)}return t>3}
    },
    dark(){
      E.fade(true,[],.5);let t=0,n=0
      return dt=>{t+=dt;if(t>.8&&!n){n=1;rise()}if(t>2.3&&n===1){n=2;E.fade(false,[],1.7)}return t>3.1}
    }
  }
  function meet(){
    const again=!once('wife')
    begin('stroj',again?[{do:'turn'},through('g38'),choice]:[state.tree?'d59':'u06',{do:'breath'},her('b13'),her('b14'),{do:'breath'},her('b08',.88),'d61',{do:'silence'},'f62',{do:'turn'},her('b15'),'f63',{do:'breath'},through('g38'),choice],'scene',
      {place:babka,range:24,then(cut){
        if(cut){state.step='wife';return}
        if(ended){state.over='klid';state.step='end';E.changed();E.after(1,finish)}
        else E.changed()
      }})
  }
  // Everybody stands around one fire and remembers nothing.
  function rise(){
    things.visible=false;state.step='feast';state.since=state.now
    for(const a of Object.values(people)){
      a.dead=a.hidden=a.fixed=a.seated=false;a.figure.asleep=false;a.figure.tilt=a.figure.roll=0;a.wake?.();a.settled.value=.5
      a.barrier.r=a.name==='kluk'?.24:.3;a.stance=a.female?'idleF':'idle';if(a.cloth)a.cloth.uniforms.settled.value=.5
      // It is dark. They are on their feet before anybody can see them.
      a.release();a.loaf.clip=null;a.loaf.mode='';a.figure.layers=[];a.figure.play(a.stance,{fade:0})
    }
    babka.props.pin.visible=true;babka.breathless=false;babka.figure.neck=1.22;babka.figure.look=null;babka.restMood=temperOf
    for(const b of beasts.all){b.dead=b.fixed=false;b.figure.roll=0;b.figure.asleep=false;b.mode='feed'}
    beasts.piglet.hidden=true;state.dog='home'
    E.police?.wake?.();E.feast()
  }
  // He would like to have it back after all.
  function again(){
    if(state.over!=='klid')return
    babka.figure.look=null
    state.over=null;state.step='wife';ended=false;E.kneel(0);E.fade(false,[],1.2);E.robots?.leave?.(4);if(E.robots)E.robots.on=true;E.changed()
  }

  // --- Every frame --------------------------------------------------------------------------
  let nearest=0
  function step(dt){
    const p=E.player,[u,v]=toSite(p.x,p.z)
    left+=dt
    announce(dt)
    if(is('dead','tracks')&&!state.told.includes('g60')&&[...beasts.boars,...beasts.deer].some(b=>gap(b,p)<2.7)&&once('g60'))notices.push({id:'g60'})
    if(is('dead')){
      if(v>.6&&once('f16'))E.after(1.6,()=>E.solo('f16',true))
      // Whoever has left does not get in again.
      if(v>6.5&&gateway.wanted&&state.now-state.since>3)gateway.wanted=0
      if(!E.speaking&&!notices.length&&(state.looked.length>=4||state.looked.length>=2&&left>70||left>120)&&once('g36')){
        notices.push({id:'g36',then(){if(is('dead')){state.step='tracks';E.robots&&(E.robots.on=true);E.changed()}}})
      }
    }else if(is('tracks')){
      if(E.robots&&!E.robots.on)E.robots.on=true
      if(gap(p,pinAt)<3.4&&once('f26'))E.solo('f26',true)
      while(nearest<trace.length-1&&gap(trace[nearest],p)<5.5)nearest++
      if(state.told.includes('f26'))haunt(dt)
      if(gap(p,bench)<(vision.on&&state.sights===1?6.5:10)){if(vision.on)seat();state.step='wife';E.changed()}
    }else if(is('wife')&&!E.talking&&!ended&&gap(p,bench)<4.4)meet()
    // It only turns when nobody looks.
    if(late.includes(state.step)){
      const {body,nose}=snowman,dx=body.position.x-p.x,dz=body.position.z-p.z,d=hypot(dx,dz)
      if(d<26&&(dx*sin(p.yaw)-dz*cos(p.yaw))<d*.35){body.rotation.y=nose.rotation.y=atan2(-dx,-dz);body.updateMatrixWorld(true);nose.updateMatrixWorld(true)}
    }
  }
  const goals={
    dead(){
      const id=bodies()[0],q=id&&spot(id)
      return state.looked.length||left>6?{text:'Zjisti, kdo ještě žije',name:id==='kluk'?'Matýsek?':'Někdo tam leží',...(q?{x:q.x,z:q.z}:{})}:{text:'Vylez ven',name:'Ven',...at(0,plan.ramp)}
    },
    tracks(){
      if(!state.told.includes('f26'))return {text:'Kde je Božka?',name:'Váleček',x:pinAt.x,z:pinAt.z}
      const q=trace[min(trace.length-1,nearest+8)]||bench;return {text:'Jdi po Božčiných stopách',name:'Stopy',x:q.x,z:q.z,near:.6}
    },
    wife:()=>({text:'Dojdi za Božkou',name:'Božka',x:bench.x,z:bench.z,near:3}),
    feast:()=>state.over?{text:'Veselé Vánoce, Franto'}:({text:'Sedni si k ohni mezi lidi',name:'Oheň',x:state.fire?.x??babka.x,z:state.fire?.z??babka.z,near:4})
  }
  return {
    goals,actions,offer,step,emerge,rise,again,
    // A saved evening goes on where it was left.
    restore(){
      state.looked??=[]
      if(is('feast'))state.step=state.over?'free':'wife'
      else if(is('end')){state.step='wife';state.over=null}
      if(late.includes(state.step)){state.now=max(state.now,dusk);dress();if(E.robots&&is('tracks','wife'))E.robots.on=true;cap.visible=!state.looked.includes('kluk')}
    }
  }
}
