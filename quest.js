import {gap} from './cast.js'
import {fromSite,plan,reader,toSite} from './gate.js'
import {people as script} from './story.js'
import {mobile} from './mobile.js'

// One thread leads through the whole evening, so nobody ever has to wonder
// what to do next: the smoke, the ranger, a dog with a card, a tree for Božka
// and then the door. Everything on the way is somebody to talk to.
const {PI,abs}=Math
const crowd={kluk:[1.25,3.6],hajny:[2.2,4.7],houbar:[-2.15,4.6],bezec:[1.45,6.0],santa:[-2.1,6.6],tomas:[1.25,8.1],klara:[1.95,8.3],pani:[-1.7,11.9]}
export const order=['smoke','gate','ranger','lady','dog','home','door','tree','crowd','enter','below','dead','tracks','wife','feast','end']

export function quest(E,{begin}){
  const {state,people,gateway,woods}=E
  const at=(u,v)=>fromSite(u,v),yard=at(0,plan.ramp+1),terminal=at(reader.u,reader.v),cage=at(0,-3.4)
  state.step??='smoke'
  const is=(...list)=>list.includes(state.step)
  const once=id=>!state.told.includes(id)&&!!state.told.push(id)
  function go(step){
    if(order.indexOf(step)<0||state.step===step)return
    state.step=step;state.since=state.now;state.nagged=state.now;E.changed()
  }
  const who=(id,name)=>({name,x:people[id].x,z:people[id].z})
  const goals={
    smoke:()=>({text:'Zjisti, co to v lese tak čadí',name:'Kouř',...yard}),
    gate:()=>({text:'Podívej se na ty dveře',name:'Dveře',...terminal}),
    ranger:()=>({text:'Sežeň kartu, zeptej se hajného Tomáše',...who('hajny','Hajný Tomáš')}),
    lady:()=>({text:'Kartu má pes. Najdi paní Ivanu',...who('pani','Paní Ivana')}),
    dog:()=>({text:'Najdi Ferdu. Štěká támhle',name:'Ferda',x:E.beasts.dog.x,z:E.beasts.dog.z}),
    home:()=>({text:'Odveď Ferdu paní Ivaně',...who('pani','Paní Ivana')}),
    door:()=>({text:'Přilož kartu ke dveřím',name:'Čtečka',...terminal}),
    tree:()=>({text:`Bez stromku tě nepustí. Pokácej ho${mobile?'':' (X)'}, nebo vyžebrej`,...who('santa','Karel')}),
    crowd:()=>({text:'Počkej, než se dveře otevřou',name:'Dveře',...terminal}),
    enter:()=>({text:'Schovej se před Božkou dovnitř!',name:'Dovnitř',...cage}),
    ...E.goals
  }
  const goal=()=>goals[state.step]?.()||null

  // --- What people have to say about it ------------------------------------
  const bribe=[{label:'Nabídnout slivovici',talk:['d50','j03',{do:'bribe'}],mood:2},{label:'Zařvat na něj',talk:['j06','d53','j10'],mood:-1}]
  function scene(id){
    const s=state.people[id],first=!s.met
    if(is('ranger')&&id==='hajny'){
      const loud=state.axeOut||state.felled.length>0
      const hello=!first?[]:loud?['j01','d48',...(state.felled.length?['j02','d49']:[])]:['j05','d52']
      return {reach:6.8,steps:[...hello,'f03','j09',...(state.bribed?[]:[{choose:bribe}]),'j11','j12','u01','j16','f40','f04','j13'],then:()=>go('lady')}
    }
    if(is('lady')&&id==='pani')return {reach:7.2,
      steps:[...(first?script.pani.meetings[0]:[]),{do:'collar'},'f05','p09',{do:'whistle'},'g09',{do:'lost'},'p04','d46','p05'],
      then(){if(state.dog!=='lost'&&state.dog!=='found')E.lose();go('dog')}}
    if(is('home')&&id==='pani')return {reach:6,steps:['p06',{do:'reunion'},'d47','p14','f39','p10'],then(){if(state.dog!=='home'){E.wild.dog('home');state.dog='home'}go('door')}}
    if(is('tree')&&id==='santa'&&!state.tree&&!state.presentTaken)
      return {reach:6,steps:first?[...script.santa.meetings[0],'s13','s07',{do:'gift'}]:['s06','d30','s13','s07',{do:'gift'}],then(){if(!state.tree)E.takeGift()}}
    return null
  }

  // --- The door ----------------------------------------------------------------
  // The card goes into the slot, the lamp thinks about it.
  function insert(what,then){
    const {at:q,up,thumb}=gateway.slot()
    E.reach({what,at:()=>q,up,thumb,turn:true,near:.60,far:.95,low:.06,stay:.95,then})
  }
  function door(){insert('pass',()=>{gateway.accept(!!state.tree);E.after(.5,answer)})}
  function answer(){
    const again=!once('g11'),hello=again?[]:['g11','f07']
    if(!state.tree){begin('stroj',[...hello,'g12','f08','g13'],'scene',{place:terminal,then:()=>go('tree')});return}
    begin('stroj',[...hello,'g14'],'scene',{place:terminal,then:()=>go('crowd')})
  }
  const actions={
    points(){insert('points');let t=0;return dt=>(t+=dt)>.4&&!E.reaching||t>6},
    kick(){let t=0,done=false;E.wave?.();return dt=>{t+=dt;if(t>.25&&!done){done=true;E.shakeIt(.7);E.boom(gateway.world(0,1.4,-.4),.55)}return t>.9}},
    pause(){let t=0;return dt=>(t+=dt)>1.1},
    collar(){E.wild.dog('sit');let t=0;return dt=>(t+=dt)>.4},
    whistle(){
      E.wild.dog('listen');E.sound('whistle',gateway.world(4.1,4.9,.3),{near:16,fall:.8,gain:.8})
      let t=0;return dt=>(t+=dt)>1.9
    },
    // Božka comes down the ramp. Nobody dares to stand in her way.
    wife(){
      const p=at(.1,plan.ramp+6),{babka}=people
      babka.hidden=false;babka.guest=true;babka.release();babka.put(p.x,p.z,PI);babka.go(at(-.25,plan.ramp-2.2),{speed:2.3})
      let t=0;return dt=>(t+=dt)>1.1
    },
    near(){
      const {babka}=people;let t=0
      return dt=>{t+=dt;const d=gap(babka,E.player);if(d>2.2)babka.go(E.player,{speed:2.6});else babka.halt().face(E.player);return d<2.4||t>6.5}
    },
    open(){
      state.opened=true;E.shakeIt(.3)
      for(const id in crowd)people[id].figure.look=null
      let t=0;return dt=>(t+=dt)>2.2
    }
  }
  E.whenOpen=()=>state.opened&&is('crowd','enter')

  // --- Everybody comes to look ----------------------------------------------------
  let gathering=null
  function assemble(){
    gathering={time:0,begun:false};let i=0
    E.sound('horn',gateway.world(3.45,4.7,.75),{near:30,fall:.6,gain:.8});E.quake(.5)
    for(const id in crowd){
      const a=people[id],slot=at(...crowd[id]);i++
      if(a.busy)continue
      if(id==='santa'){a.fixed=false;a.seated=false;a.barrier.r=.3}
      a.halt();a.release();a.hush();a.guest=true;a.slot=slot;a.escort=null;a.revenge=0;a.stance=a.female?'idleF':'idle'
      // Whoever is far away has been on the way for a while already.
      const [u,v]=toSite(a.x,a.z)
      if(gap(a,slot)>9||abs(u)>9||v<plan.ramp){const side=slot.x<yard.x?-1:1,q=at(side*(4.6+.7*(i%3)),plan.ramp+1.4+1.1*(i%4)),p=woods.spot(q.x,q.z,.32);a.put(p.x,p.z)}
      a.wait=.5*i
    }
    const {dog}=E.beasts,d=at(-.9,plan.ramp+1.7);dog.put(d.x,d.z);E.wild.dog('stay');state.dog='home'
    if(state.chase)state.chase=0;state.heard=null
  }
  function assembled(dt){
    const g=gathering;g.time+=dt
    let there=0
    for(const id in crowd){
      const a=people[id],slot=at(...crowd[id]);if(a.busy)continue
      if((a.wait-=dt)>0)continue
      if(gap(a,slot)>.5&&!a.moving&&!a.settledIn){
        const [u]=crowd[id],[,v]=toSite(a.x,a.z),way=[at(u*.9,plan.ramp+1.4),at(u*.95,plan.ramp-1.2),slot].slice(v>plan.ramp+1.4?0:v>plan.ramp-1?1:2)
        a.go(way,{speed:id==='bezec'?2.9:2.1,then(){a.settledIn=true;a.face(E.player)}})
      }
      if(gap(a,slot)<1.1)there++
      a.figure.look=E.look
    }
    if(!g.begun&&!E.speaking&&(there>=6||g.time>13)){
      g.begun=true
      const vow=state.engaged?[]:[{do:'kneel'},'t04','k03',{do:'kiss'},'d40','f46']
      const pick=[{label:'Ať tam jde Jarda!',talk:['h13']},{label:'Ať tam běží Jirka!',talk:['r10']}]
      for(const id in crowd)people[id].settledIn=true
      begin('crowd',['h12','r09','s12','m08','f09','m09',...vow,'j14',{choose:pick},'f11',{do:'wife'},'b02','u03',{do:'near'},'b05','d60','b06','b12','f42',{do:'open'},'g15'],'scene',
        {actors:Object.keys(crowd).filter(id=>id!=='pani').map(id=>people[id]),place:terminal,range:30,then(){state.opened=true;state.engaged=true;go('enter')}})
    }
  }
  // She gives him three seconds. Then she comes.
  let fury=0
  function hunted(dt){
    const {babka}=people,p=E.player,d=gap(babka,p),[u,v]=toSite(p.x,p.z)
    if(babka.hidden){babka.hidden=false;const q=at(-.2,8);babka.put(q.x,q.z,PI)}
    babka.guest=true;fury+=dt
    if(v<-1.6||fury<1.6){babka.halt().face(p);return}
    if(d>1.5)babka.go(p,{speed:d>5?2.7:1.9});else babka.halt().face(p)
    if(d<1.9&&(state.swung??0)<state.now-3.2){
      state.swung=state.now;babka.figure.play('rageF',{mask:true,once:true,fade:.2,at:3,rate:1.6})
      E.after(.55,()=>{if(gap(babka,p)<2.4)E.bonk(babka)})
    }
  }

  // --- Every frame ---------------------------------------------------------------------
  let slept=0
  function step(dt){
    const p=E.player,[u,v]=toSite(p.x,p.z)
    if(is('smoke')){
      if(state.now>7&&once('quake')){E.quake(1);E.after(1.9,()=>E.solo('d10'));E.after(4.6,()=>{if(is('smoke'))E.tell('Nad lesem se valí černý kouř. Jdi za šipkou.',5200)})}
      if(!E.speaking&&abs(u)<9&&v<plan.ramp+7.5&&v>-3)begin('stroj',['g01','u04'],'scene',{place:yard,then:()=>go('gate')})
    }else if(is('gate')){
      if(!E.speaking&&abs(u)<2.7&&v>0&&v<4.4)begin('stroj',['g02',
        {choose:[{label:'Přiložit kartičku z Kauflandu',talk:[{do:'points'},'g03']},{label:'Kopnout do dveří',talk:[{do:'kick'},'g04','d11']}]},
        'g05','f02','g06',{do:'pause'},'g07','u01','g08'],'scene',{place:terminal,then:()=>go('ranger')})
    }else if(is('tree')&&state.tree)go('door')
    else if(is('dog')&&state.dog==='found')go('home')
    else if(is('crowd')){if(!gathering)assemble();assembled(dt)}
    else if(is('enter')&&!E.talking){
      hunted(dt)
      if(abs(u)<2.3&&v<-2.3){go('below');E.bunker.begin()}
    }
    // Whoever loses the thread hears about it from the nearest loudspeaker.
    slept=E.talking?0:slept+dt
    if(is('ranger','lady','dog','door','tree')&&slept>55&&state.now-(state.nagged||0)>70&&(state.nags||0)<4){state.nagged=state.now;state.nags=(state.nags||0)+1;E.speaker(state.step==='dog'?'g10':'g42')}
    if(order.indexOf(state.step)<=order.indexOf('enter'))gateway.wanted=state.opened&&is('crowd','enter')?1:0
  }
  function offer(){
    const p=E.player
    if(is('door')&&!E.talking&&!E.reaching&&gap(p,terminal)<1.9)return {d:.2,first:true,symbol:'hand',label:'Přiložit kartu',run:door}
    return null
  }
  // A saved evening goes on where it was left.
  function restore(){if(is('crowd','enter')){state.opened=false;state.step='door';state.told=state.told.filter(x=>x!=='g14')}}
  restore()
  return {goal,scene,step,offer,actions,go,is,crowd,once}
}
