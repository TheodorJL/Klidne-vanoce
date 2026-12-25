import * as T from './vendor/three.module.min.js'
import {patrolCar,axle,eyes,seats} from './patrolcar.js'
import {beams,outfit} from './patrolkit.js'
import {chassis,hull,poseAt,route} from './patrolway.js'
import {loopAt} from './audio.js'
import {elevation} from './ecology.js'

const {sin,cos,PI,min,max,abs,hypot,atan2,random,sqrt,floor,round}=Math
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const clamp=(v,l,h)=>max(l,min(h,v)),smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const gap=(a,b)=>hypot(a.x-b.x,a.z-b.z)

export const policeLines={
  v01:['vrana','Policie! Nikdo se ani nehne! Klouže to tu!','rage','[shouting]'],
  v02:['vrana','Tak kdo tu hází ty koule?','talk','[tired]'],
  f30:['deda','Támhleten vousatej! V tom červeným!','talk','[sly]'],
  o01:['holub','Santu dneska řešíme už třetího.','talk','[deadpan]'],
  v03:['vrana','Ten sedí a chlastá. Ten nikoho netrefí.','talk','[tired]'],
  f31:['deda','Tak jo. Byl jsem to já.','talk','[sighs]'],
  f32:['deda','No a co? Koule, ne granát!','rant','[defiant]'],
  o02:['holub','Útok sněhovou koulí. Paragraf tři sta padesát osm.','talk','[strict]'],
  v04:['vrana','Já mám doma kapra ve vaně, a řeším tady kouli.','rant','[tired]'],
  o03:['holub','Dýchněte si.','talk','[strict]'],
  o04:['holub','Dvě celé osm.','talk','[deadpan]'],
  v05:['vrana','Na Štědrej den podprůměr.','sulk','[deadpan]'],
  v20:['vrana','Loni tu jeden umrzl. Ten měl čtyři.','talk','[deadpan]'],
  o05:['holub','Nula.','talk','[surprised]'],
  v06:['vrana','Nula? Na Štědrej den? To je podezřelý.','talk','[suspicious]'],
  v07:['vrana','Bude to pět stovek.','talk','[tired]'],
  v08:['vrana','Já řídím. Holubová ne.','talk','[sly]'],
  o06:['holub','Já jsem ve službě! Tak jo.','talk','[indignant, then giving in]'],
  v09:['vrana','Nic jsme neviděli.','talk','[deadpan]'],
  f34:['deda','Peníze nemám. Mám houby.','talk','[sly]'],
  v10:['vrana','Ukaž. To je na kubu? Beru.','laugh','[pleased]'],
  o07:['holub','A už ani kouli.','talk','[strict]'],
  o11:['holub','Neviděl jste Vendelína Kose? Pohřešuje se od října.','talk','[serious]'],
  v11:['vrana','A k tomu betonu nechoďte. Minulá hlídka tam nechala auto. A sebe.','talk','[low, serious]'],
  o12:['holub','Hlavně neumírejte. Mám to pak na papíře do rána.','talk','[deadpan]'],
  v19:['vrana','Veselý Vánoce. A běžte domů.','talk','[tired]'],
  v12:['vrana','Zase vy? Já ještě nesněd ani polívku!','rage','[angry]'],
  o08:['holub','Recidiva.','talk','[pleased]'],
  v13:['vrana','Zabavujeme vám sníh.','talk','[official]'],
  f35:['deda','Jakej sníh?!','rant','[baffled]'],
  v14:['vrana','Všechen.','talk','[deadpan]'],
  v15:['vrana','A dost. Nasedat!','rage','[furious]'],
  f36:['deda','Já mám doma babku! To je trest dost!','rant','[pleading]'],
  o09:['holub','Au! Kolego, on po mně hodil!','rage','[outraged]'],
  v16:['vrana','Holubová, kryj mě. Jdu do něj.','rage','[determined]'],
  v17:['vrana','Tohle jsem nehrál od základky!','laugh','[laughing, out of breath]'],
  v18:['vrana','Slezte dolů, pane.','talk','[tired]'],
  f37:['deda','Já tady bydlím!','rant','[defiant]'],
  o10:['holub','Počkáme. Zmrzne a spadne.','talk','[deadpan]'],
  v21:['vrana','Běž sama, Holubová. Já tu chcípnu i bez něj.','sulk','[out of breath]'],
  o13:['holub','Poslední, co nám utek, spadl do rybníka. Kapři po něm hezky přibrali.','talk','[deadpan]']
}

// --- What the patrol makes up its mind about --------------------------------
// From the moment the bodies lie there the story needs the forest for itself.
export const late=['crowd','enter','below','dead','tracks','wife','feast','end']
export const freshPolice=()=>({calls:0,visits:0,phase:'none',wait:0,by:null,reason:null,left:0,met:false,fights:0,worse:false,slipped:false})
const visiting=['drive','out','walk','chase','tree','talk','fight','stay']

// Somebody rings the station. One car at a time.
export function summon(p,{by=null,reason=null,seconds=35}={},story){
  p.calls++
  if(p.phase!=='none'||late.includes(story))return false
  Object.assign(p,{phase:'called',wait:seconds,by,reason,left:0,met:false,fights:0,worse:false,slipped:false})
  return true
}
// First a fine, then a second offence, then the back seat of the car.
export const sentence=({visits,fights})=>fights>1||visits&&visits%2===0?'arrest':visits?'again':'first'

export function script(p,{tipsy=0,mushrooms=1}={}){
  const kind=sentence(p),come=p.met?[{do:'near'}]:['v01',{do:'slip'},{do:'near'}],seize=['v13','f35','v14',{do:'seize'}]
  if(kind==='arrest')return [{do:'near'},'v15','f36',{do:'arrest'}]
  if(kind==='again')return [{do:'near'},'v12','o08',...seize,'o12',{do:'done'}]
  return [...come,
    ...(p.met?[]:['v02',{choose:[{label:'Svést to na Karla',talk:['f30','o01','v03','f31'],mood:-1},{label:'Přiznat se',talk:['f32'],mood:0}]}]),
    {do:'write'},'o02','v04','o03',{do:'breath'},...(tipsy>.3?['o04','v05','v20']:['o05','v06']),
    'v07',{choose:[{label:'Nabídnout slivovici',talk:['d50','v08','o06',{do:'drink'},'v09'],mood:2},...(mushrooms>0?[{label:'Zaplatit houbami',talk:['f34','v10',{do:'pay'}],mood:1}]:[])]},
    ...(p.worse?seize:[]),'o07','o11','v11','o12','v19',{do:'done'}]
}

// The next phase. f holds nothing but facts about the forest: whether somebody
// else is talking (held), how far the nearer officer is (near) and so on.
export function next(p,f){
  const {phase}=p
  if(phase==='called')return f.late?'none':p.wait<=0&&!f.seen?'drive':phase
  if(phase==='drive')return f.stopped?'out':phase
  if(phase==='out')return f.ready?f.late?'stay':'walk':phase
  if(phase==='return')return f.ready?'away':phase
  if(phase==='away')return f.gone?'none':phase
  if(!visiting.includes(phase)||phase==='stay')return phase
  if(f.late)return f.talking?phase:'stay'
  if(phase==='talk')return f.ran?'chase':phase
  if(phase==='fight')return p.left<=0?'walk':phase
  if(f.held)return phase
  if(phase==='tree')return f.climbing?p.left<=0?'return':phase:'walk'
  if(p.left<=0||phase==='chase'&&f.near>36)return 'return'
  if(f.climbing)return f.near<4.6?'tree':phase
  if(phase==='chase')return f.near<2.7?'talk':phase
  return f.fleeing?'chase':f.near<(p.met||p.visits?4.5:10)?'talk':phase
}

// --- The visit --------------------------------------------------------------
export function police(E,{cut=()=>{},hurl=()=>{}}={}){
  const {state,uniforms,people:{vrana,holub},woods,puffs}=E,p=state.police=Object.assign(freshPolice(),state.police)
  if(!vrana||!holub)return {root:null,call:()=>false,cancel(){},step(){},hit:()=>false,active:false,here:false,wake(){},state:p,actors:{},car:null,laid:()=>null,warm:()=>[],dispose(){},restore(){},actions:{}}
  outfit(vrana,holub)
  const car=patrolCar({uniforms,parent:E.root,trees:E.world.trees}),light=beams(E.root,uniforms),crew=[vrana,holub]
  const siren=loopAt('siren',.25,8.65,{near:15,fall:.95}),engine=loopAt('engine',.25,4.535,{near:3.6,fall:1.1}),roll=loopAt('car-roll',.25,3.45,{near:3.2,fall:1.15})
  const pose={x:0,z:0,yaw:0,steer:0},ahead={...pose},at=V(),v=V(),spare=V(),palm=V()
  // Behind the last row of trees the snow is a coarse net, five metres wide.
  const corners=new Map(),corner=(x,z)=>{const k=x*512+z;let h=corners.get(k);if(h===undefined)corners.set(k,h=max(abs(x),abs(z))<=60?E.surface(x,z):elevation(x,z)+.17);return h}
  function level(x,z){
    if(z<59.6)return E.ground(x,z)
    const i=floor(x/5)*5,j=floor(z/5)*5,u=(x-i)/5,w=(z-j)/5,b=corner(i+5,j),c=corner(i,j+5)
    if(u+w<=1){const a=corner(i,j);return a+(b-a)*u+(c-a)*w-.06}
    const d=corner(i+5,j+5);return d+(c-d)*(1-u)+(b-d)*(1-w)-.06
  }
  car.on(level)
  // Its outline as a handful of posts, for the player, for others and for balls.
  const posts=[]
  for(const k of [-1,1])for(let i=0;i<8;i++)posts.push({k:k*.44,l:-2.02+i*.55,x:0,z:0,y:0,h:i>1&&i<6?1.5:1.0,r:.47,gone:true,struck:()=>{if(!crew.some(a=>a.fixed))hit(vrana)}})
  const fence=posts.map(o=>({...o}));E.barriers.push(...fence)
  const lay=(list,on)=>{const s=sin(car.yaw),c=cos(car.yaw);for(const o of list){o.x=car.x+o.k*c+o.l*s;o.z=car.z-o.k*s+o.l*c;o.y=car.y;o.gone=!on}}
  let parked=false
  // Only a parked car is worth a detour. The paths of the others know it then.
  function park(on){
    lay(fence,on)
    if(parked){for(const o of posts)woods.remove(o);parked=false}
    lay(posts,on)
    if(on){for(const o of posts)woods.add(o);parked=true}
  }

  let player=E.player,t=0,s=0,speed=0,stuck=0,ran=0,ready=false,arrived=false,dusk=0,due=[0,0,0,0],chatter=9,smoke=0,breath=0,seen=0,tired=0,cues=[],throwAt=[0,0],joy=false
  const ride=[0,0],want=[0,0]                    // 0 sits in the car, 1 stands beside it
  const spots=[{x:0,z:0},{x:0,z:0}],side=[1,-1]  // Vrána drives
  let ours=false

  const lamps=on=>Object.assign(car.lights,on)
  const door=(i,open)=>{
    if(car.want[i]===+open)return
    car.want[i]=+open
    if(open)E.sound('car-door',car.point(side[i]*.95,.9,0,at),{duration:1.25,near:2.6,gain:.9})
  }
  car.onShut=i=>E.sound('car-door',car.point(side[i]*.95,.9,0,at),{offset:1.612,duration:1.2,near:3,gain:1})

  // Between the seat and the snow: out over the sill, up and a step aside.
  const sitting=-.335
  function seat(i){
    const a=crew[i],f=a.figure,k=side[i],u=ride[i],out=smooth(u,.12,.82),up=smooth(u,.30,.95),turn=smooth(u,0,.34)-.62*smooth(u,.66,1)
    car.point(k*(seats.driver[0]+.93*out),sitting,seats.driver[1]-.06-.16*out,at)
    f.x=at.x;f.z=at.z;f.y=at.y+(level(at.x,at.z)-at.y)*up;f.yaw=car.yaw+k*PI/2*turn
    a.barrier.x=at.x;a.barrier.z=at.z;a.v=0
    a.seated=u<.42;a.stance=a.seated?'sit':a.female?'idleF':'idle'
  }
  function aboard(on){for(const [i,a] of crew.entries()){a.hidden=!on;a.guest=true;a.fixed=on;a.halt();a.release();a.quietHands=false;if(on){ride[i]=want[i]=0;seat(i)}}}
  function beside(){for(const [i,a] of crew.entries()){a.hidden=false;a.guest=true;ride[i]=want[i]=1;seat(i);a.fixed=false;a.seated=false;a.stance=a.female?'idleF':'idle';const q=woods.spot(a.x,a.z,.12);a.put(q.x,q.z)}}

  // Something alive in the lane, up to a few metres in front of the bumper.
  function blocked(way){
    for(const d of [.5,1.5,2.7,4.2]){
      poseAt(clamp(s+way*d,0,route.length),ahead)
      if(!player.climb&&hull(ahead,player.x,player.z)<.42)return [d,null]
      for(const a of Object.values(E.people))if(!a.hidden&&!crew.includes(a)&&abs(a.z-car.z)<9&&hull(ahead,a.x,a.z)<.40)return [d,a]
      for(const b of [E.beasts.dog])if(b&&!b.hidden&&hull(ahead,b.x,b.z)<.4)return [d,b]
    }
    return null
  }
  // Drive along the road, or back out of it the way it came.
  function drive(dt,way,top,brake){
    const left=way>0?route.length-s:s,stop=blocked(way)
    let to=min(top,way>0?sqrt(2*brake*max(0,left))+.12:99)
    if(stop){
      to=min(to,stop[0]<2?0:1.4);stuck+=dt
      const a=stop[1]
      if(a?.go&&stuck>1.1&&!a.busy&&!a.fixed){
        // People step aside when a car honks at them with its headlights.
        const c=cos(pose.yaw),n=-sin(pose.yaw),k=(a.x-pose.x)*c+(a.z-pose.z)*n<0?-1:1
        a.go(woods.spot(a.x+k*c*2.6,a.z+k*n*2.6,.4),{speed:1.6});stuck=-2.4
      }
    }else stuck=max(0,stuck-dt*2)
    const before=speed
    speed+=clamp(to-speed,-3.4*dt,1.5*dt);if(speed<.05&&to<.2)speed=0
    s=clamp(s+way*speed*dt,0,route.length)
    car.force=way*(speed-before)/dt;car.lean=pose.steer*speed*speed*.4
    lamps({brake:speed<before-.004||stop&&speed<.3?1:0,back:way<0?1:0,head:stop&&!stop[1]&&stuck>4?(t*3%1<.5?1.7:.25):.85+.15*dusk})
    poseAt(s,pose);car.roll(way*speed*dt);car.put(pose.x,pose.z,pose.yaw,pose.steer);car.bumpy=speed>1.2;lay(fence,true)
    for(let i=0;i<2;i++)if(crew[i].fixed)seat(i)
    if(speed>.2)wheels(dt,way)
    if(way>0&&left<3.5&&speed>2&&!arrived){arrived=true;E.sound('car-stop',car.point(0,.3,1,at),{near:4,gain:1})}
    return stop
  }
  // Tracks behind the wheels and the snow they throw up.
  function wheels(dt,way){
    for(let i=0;i<4;i++){
      const k=i%2?-1:1,l=i<2?axle:-axle,turn=car.yaw+(i<2?car.steer:0)
      car.point(k*chassis.track,.05,l,at)
      if((due[i]-=speed*dt)<=0){due[i]+=.24;if(abs(at.x)<59&&at.z<59)E.tracks.stamp(at.x-sin(turn)*due[i],at.z-cos(turn)*due[i],turn,'tyre',1,1)}
      if(random()<dt*speed*(way>0?5.2:3)){
        const b=-way*speed*.34
        v.set(sin(turn)*b+cos(turn)*k*(.25+.7*random()),.5+.26*speed*random(),cos(turn)*b-sin(turn)*k*(.25+.7*random()))
        at.x-=sin(turn)*.25*way;at.z-=cos(turn)*.25*way
        puffs.emit(random()<.62?'snow':'clump',at,v,random()<.62?{size:.07+.09*random(),life:.8+.7*random(),alpha:.8}:{size:.014+.03*random(),life:1})
      }
    }
  }

  // --- On foot --------------------------------------------------------------
  const near=()=>min(...crew.map(a=>gap(a,player)))
  // Side by side in front of the player, the one who asks a little closer.
  function follow(dist,pace){
    let x=(vrana.x+holub.x)/2-player.x,z=(vrana.z+holub.z)/2-player.z,l=hypot(x,z)||1
    x/=l;z/=l
    crew.forEach((a,i)=>{
      const spot=spots[i],k=(i?-1:1)*.52,d=gap(a,player)
      spot.x=player.x+x*dist-z*k;spot.z=player.z+z*dist+x*k
      const off=gap(a,spot),far=d>dist+(a.moving?.15:.85)||d<dist*.45
      if(far&&off>.34&&!a.pose)a.go(d>7?E.look:woods.free(spot.x,spot.z,.3)?spot:E.look,{speed:pace(d,i)})
      else if(!far){if(a.moving)a.halt();a.face(player)}
      a.figure.look=d<16?E.look:null
    })
  }
  const stroll=(d,i)=>d>15?2.35+.2*i:d>6.5?1.45+.1*i:1.15+.1*i
  const talk=(steps,then,{who=crew,kind='scene'}={})=>{ours=true;E.converseWith('policie',steps,kind,{actors:who,range:30,then(broken){ours=false;then?.(broken)}})}

  // --- What happens inside the talk -----------------------------------------
  const pause=s=>{let k=0;return dt=>(k+=dt)>s}
  const actions={
    // Whoever runs after them waits until both have caught up.
    near(){let k=0;return dt=>(k+=dt)>13||crew.every(a=>gap(a,player)<3.5)},
    slip(){
      if(p.slipped)return null
      p.slipped=true;vrana.halt();vrana.perform('stagger',{rate:1.25,fade:.12});vrana.figure.moodGoal={wide:1}
      E.sound('step-snow',vrana,{offset:.42,duration:.7,gain:1.2,near:2.4});puffs.puff({x:vrana.x,y:vrana.y+.08,z:vrana.z},{amount:.7,speed:1,up:.5})
      holub.figure.look={get x(){return vrana.x},get y(){return vrana.y+1.5},get z(){return vrana.z}}
      return dt=>!vrana.pose
    },
    write(){holub.props.torch.visible=false;holub.act?.('note',{seconds:9});return null},
    breath(){
      let k=0,blown=0
      holub.props.notebook.visible=false;holub.props.breath.visible=true;holub.act?.('give',{side:'R',at:player,seconds:3})
      return dt=>{
        k+=dt
        const lean=smooth(k,.25,.9)*(1-smooth(k,2.1,2.7))
        E.view.sink=-.05*lean
        if(k>1&&k<1.9&&(blown-=dt)<0){
          blown=.045;const x=sin(player.yaw),z=-cos(player.yaw)
          puffs.emit('breath',{x:player.x+x*.3,y:player.y-.16,z:player.z+z*.3},{x:x*1.3,y:.04,z:z*1.3},{size:.06,life:1.2})
        }
        if(k<2.8)return false
        holub.props.breath.visible=false;return true
      }
    },
    drink(){
      let k=0,coughed=false
      let on=false
      holub.act?.('take',{side:'R',at:E.reachable,seconds:2.2})
      E.reach({what:'flask',give:true,at:()=>holub.figure.bone('R Hand',palm),far:.8,then(){on=true;holub.quit?.();holub.props.flask.visible=true;E.pour();holub.sip({seconds:4.1})}})
      return dt=>{
        if(!on)return false
        k+=dt
        if(k>4.2&&!coughed){coughed=true;holub.act?.('cough');holub.figure.moodGoal={wide:.9,glare:.3};holub.mouth=.8;for(let i=0;i<7;i++){const h=holub.figure.bone('Head',v);puffs.emit('breath',{x:h.x+sin(holub.figure.yaw)*.15,y:h.y,z:h.z+cos(holub.figure.yaw)*.15},{x:sin(holub.figure.yaw)*(.8+random()),y:.1*random(),z:cos(holub.figure.yaw)*(.8+random())},{size:.05,life:.9})}}
        if(k<5.4)return false
        holub.restMood={smile:.7}
        E.reach({what:'flask',take:true,quick:true,at:()=>holub.figure.bone('R Hand',palm),far:.8,show:.2,then(){holub.props.flask.visible=false}});return true
      }
    },
    pay(){vrana.act?.('take',{side:'R',at:E.reachable,seconds:1.6});E.reach({what:'bolete',give:true,at:()=>vrana.figure.bone('R Hand',palm),far:.8});state.gifts-=min(p.worse?4:2,max(0,E.mushrooms?.()??0));E.changed();vrana.restMood={smile:.6};return pause(2.2)},
    seize(){
      state.noSnow=state.now+100;holub.halt();if(holub.act)holub.act('snowpick',{seconds:2.4});else holub.perform('kneel',{seconds:2.2})
      puffs.puff({x:holub.x+sin(holub.figure.yaw)*.5,y:holub.y+.1,z:holub.z+cos(holub.figure.yaw)*.5},{amount:.6,speed:.6})
      return pause(1.7)
    },
    done(){p.visits++;p.phase='return';p.left=60;begin('return');return null},
    arrest(){p.visits++;taken=0;p.phase='arrest';E.fade?.(true,['O hodinu později','Protokol má čtyři strany. V kolonce „důvod“ stojí: Vánoce.'],1.3);return dt=>taken<0}
  }
  // They take him away. An hour later he stands on the trail again.
  let taken=-1
  function arrest(dt){
    const before=taken
    taken+=dt
    if(before<1.5&&taken>=1.5){
      vanish();player.x=0;player.z=25;player.yaw=.1;player.pitch=0;player.vx=player.vz=0
      if(!player.climb)player.y=E.ground(0,25)+1.32
      state.now+=240;state.calls=max(state.calls||0,state.now>430?3:2);state.tipsy=max(0,state.tipsy-.5)
    }
    if(before<6.3&&taken>=6.3){E.fade?.(false,null,1.6);taken=-1;p.phase='none';E.changed();E.after?.(2.2,()=>E.far?.('b11',{x:-3,y:player.y+1,z:47}))}
  }
  function vanish(){
    for(const a of crew){a.hidden=true;a.fixed=false;a.halt();a.release();props(a,false)}
    car.show(false);park(false);siren.stop();engine.stop();roll.stop();light.on.fill(0);speed=0
  }
  const props=(a,on)=>{for(const n in a.props)if(!['collar','moustache','hat'].includes(n))a.props[n].visible=on&&n==='torch'}

  // --- Phases ---------------------------------------------------------------
  function begin(phase,from){
    p.phase=phase;t=0;cues=[];ready=false
    if(phase==='drive'){
      s=0;speed=6.4;stuck=0;arrived=false;due=[0,.06,.12,.18];p.left=150
      poseAt(0,pose);car.put(pose.x,pose.z,pose.yaw,pose.steer);car.running=true;car.wiping=true;car.show(true);park(false);aboard(true)
      lamps({head:1,day:1,tail:1,blue:1,brake:0,back:0,cabin:0})
    }
    if(phase==='out'){
      speed=0;car.force=0;car.bumpy=false;car.wiping=false;park(true)
      cues=[[.5,()=>lamps({brake:0})],[.75,()=>{door(0,true);lamps({cabin:1})}],[1.1,()=>door(1,true)],[1.35,()=>want[0]=1],[1.65,()=>want[1]=1],[3.15,()=>door(0,false)],[3.4,()=>door(1,false)],[4.0,()=>{lamps({cabin:0});ready=true}]]
    }
    if(phase==='walk'){p.left=max(p.left,110);for(const a of crew){a.fixed=false;a.seated=false;a.restMood=a.female?{glare:.35}:{glare:.25}}}
    if(phase==='chase'){p.left=min(p.left,38);tired=0;ran=0}
    if(phase==='tree'){p.left=25;talk(['v18','f37','o10'],()=>{})}
    if(phase==='talk'){
      const caught=p.met||tired>0
      talk([...(tired>0&&!p.met?['o13']:[]),...script(p,{tipsy:state.tipsy,mushrooms:E.mushrooms?.()??1})],broken=>{if(p.phase==='talk'&&broken)begin(p.met?'chase':'walk');p.met=true})
      if(caught)p.slipped=true
    }
    if(phase==='fight'){p.left=9;p.worse=true;p.met=true;throwAt=[.4,1.1];for(const a of crew)a.restMood={smile:.9}}
    if(phase==='return'){p.left=60;for(const a of crew){props(a,dusk>.45);a.figure.look=null;a.release()}if(from==='tree')talk(['o12'])}
    if(phase==='away'){speed=0;arrived=true;park(false);car.running=true;lamps({blue:0,cabin:0})}
    if(phase==='none'){vanish();p.wait=0}
  }
  // Each to his own door.
  function home(dt,stay){
    let there=0
    crew.forEach((a,i)=>{
      if(a.fixed){there++;return}
      const q=spots[i];car.point(side[i]*1.30,0,-.32,at);q.x=at.x;q.z=at.z
      const d=gap(a,q)
      if(d<.42||p.left<6&&!sees(a)){
        a.halt();there++
        if(!stay){a.fixed=true;ride[i]=want[i]=1;props(a,false);a.back={x:a.x,z:a.z,yaw:a.figure.yaw,k:0}}else a.face(player)
      }else if(!a.pose)a.go(q,{speed:d>12?2.2:1.45+.1*i})
    })
    return there===2
  }
  const sees=a=>{const dx=a.x-player.x,dz=a.z-player.z,d=hypot(dx,dz);return d<46&&(dx*sin(player.yaw)-dz*cos(player.yaw))>d*.35}

  function step(who,dt){
    player=who
    if(p.phase==='none'){if(car.shown)vanish();return}
    t+=dt;dusk=uniforms.dusk.value;car.glow=.22+.78*smooth(dusk,.15,.8)
    if(taken>=0)arrest(dt)
    const down=E.down,isLate=late.includes(state.step),d=near()
    const away=player.pace>2.2&&(player.x-holub.x)*sin(player.yaw)-(player.z-holub.z)*cos(player.yaw)>0
    for(let i=cues.length-1;i>=0;i--)if(cues[i][0]<=t){const [[,run]]=cues.splice(i,1);run()}
    const {phase}=p
    if(phase==='called'){
      p.wait-=dt
      // First only a wail far in the south, then a blue flicker between trunks.
      if(p.wait<13){spare.set(5,3,78+max(0,p.wait)*13);siren.follow(player,spare,.95*smooth(p.wait,13,9.5))}
      seen=p.wait<=0&&hypot(player.x-4.4,player.z-78)<36&&(4.4-player.x)*sin(player.yaw)-(78-player.z)*cos(player.yaw)>0?seen+dt:0
    }
    if(phase==='drive'){
      const stop=drive(dt,1,6.4,2.2),on=route.length-s>7&&!(stuck>2)
      if(on)siren.follow(player,car.point(0,1.6,0,at),.95);else siren.stop()
      if(s>=route.length-.03||stop&&!stop[1]&&stuck>8&&car.z<58)arrived=2
    }
    if(phase==='walk'||phase==='talk'||phase==='tree')tired=max(0,tired-dt*.2)
    if(phase==='walk')follow(E.talking?4.2:2.3,stroll),p.left-=E.talking||down?0:dt
    if(phase==='talk'){follow(2.15,(q,i)=>q>5?2.4+.5*i:1.2);ran=d>8.5&&away?ran+dt:max(0,ran-dt)}
    if(phase==='tree'){follow(1.9,()=>1.2);if(!E.talking)p.left-=dt}
    if(phase==='chase'){
      p.left-=dt;tired+=dt
      holub.go(E.look,{speed:3.2});holub.figure.look=E.look
      if(tired<6.5)vrana.go(E.look,{speed:2.4})
      else if(vrana.moving&&tired<30){tired=30;vrana.halt();vrana.restMood={wide:.6};if(!E.talking)talk(['v21'],null,{who:[vrana],kind:'bark'})}
      else if(tired>35&&!vrana.pose)gap(vrana,player)>3&&vrana.go(E.look,{speed:1.05})
    }
    if(phase==='fight'){p.left-=down?0:dt;duel(dt)}
    if(phase==='stay'&&!frozen)home(dt,true)
    if(phase==='return'){
      p.left-=dt
      if(!cues.length&&!ready&&home(dt)){
        cues=[[t+.1,()=>{door(0,true);lamps({cabin:1})}],[t+.4,()=>door(1,true)],[t+1.25,()=>want[0]=0],[t+1.55,()=>want[1]=0],[t+3.2,()=>door(0,false)],[t+3.5,()=>door(1,false)],[t+4.6,()=>ready=true]]
      }
    }
    if(phase==='away'){drive(dt,-1,t<1.2?0:3.4,2);if(s<4)lamps({head:.2,day:0})}
    // Getting in and out.
    for(let i=0;i<2;i++)if(crew[i].fixed&&!frozen){
      const a=crew[i],b=a.back
      if(ride[i]!==want[i]){ride[i]=want[i]?min(1,ride[i]+dt/1.3):max(0,ride[i]-dt/1.3)}
      if(phase!=='drive'&&phase!=='away')seat(i)
      if(b&&b.k<1&&want[i]){b.k=min(1,b.k+dt*2.2);const k=smooth(b.k,0,1),f=a.figure;f.x=b.x+(f.x-b.x)*k;f.z=b.z+(f.z-b.z)*k}
      if(want[i]&&ride[i]===1&&phase==='out'){a.fixed=false;a.put(a.x,a.z);a.back=null}
    }
    if(car.shown){
      car.step(dt)
      const run=speed/6.4
      if(!car.running)engine.stop();else engine.follow(player,car.point(0,.6,1.4,at),.62+.30*run,.94+1.05*run+(car.force>0?.12:0))
      if(speed>.3)roll.follow(player,car.point(0,.1,0,at),.75*min(1,.25+run),.85+.35*run);else roll.stop()
      if(car.running&&(smoke-=dt)<0){
        smoke=.10;car.point(...eyes.pipe,at)
        const b=-.45-.3*random(),y=car.yaw
        puffs.emit('smoke',at,v.set(sin(y)*b+.1*(random()-.5),.12+.14*random(),cos(y)*b+.1*(random()-.5)),{size:.055,life:1.7+random(),alpha:.22,tint:exhaust})
      }
      if(phase!=='drive'&&phase!=='away'&&!frozen&&(chatter-=dt)<0){chatter=15+14*random();E.sound('radio',car.point(0,1,.4,at),{near:2.1,gain:.8})}
    }
    torches(dt)
    const facts={late:isLate,held:E.talking||down,talking:E.talking,seen:seen>0&&seen<10,stopped:arrived===2,ready,gone:phase==='away'&&s<.4,near:d,climbing:E.climbing,fleeing:d<13&&d>4&&away&&player.pace>3,ran:ran>.7}
    if(p.phase!==phase)return
    const to=next(p,facts)
    if(to===phase)return
    if(phase==='talk'){p.met=true;p.phase=to;if(ours&&E.talking)cut(true)}
    if(isLate&&phase!=='called'&&ours)cut(true)
    begin(to,phase)
  }
  const exhaust=[.62,.64,.68]

  // Two grown people throw snowballs at a third and are happy for once.
  function duel(dt){
    crew.forEach((a,i)=>{
      const d=gap(a,player)
      a.figure.look=E.look
      if(!a.moving&&(d>7.5||d<3.2||random()<dt*.35)){
        const q=atan2(a.x-player.x,a.z-player.z)+(random()-.5)*1.6,r=4.2+1.8*random();a.go(woods.spot(player.x+sin(q)*r,player.z+cos(q)*r,.4),{speed:2.2+.5*i})
      }else if(!a.moving)a.face(player)
      if((throwAt[i]-=dt)<0&&d<11&&!E.climbing){throwAt[i]=1.25+.9*random();a.figure.moodGoal={smile:1};hurl(a,.42)}
    })
    if(p.left>0&&p.left<=.4&&!joy&&!E.talking){joy=true;for(const a of crew)a.halt();talk(['v17'],()=>{joy=false;p.left=-1});p.left=7}
  }

  // They point where they walk. Close up they shine into his face, politely.
  function torches(dt){
    const on=dusk>.42
    crew.forEach((a,i)=>{
      const lit=on&&!a.hidden&&!a.fixed,m=a.props.torch,busy=a.props.breath?.visible||a.props.flask?.visible||a.doing?.name==='note'
      m.visible=lit&&!busy
      light.on[i]+=((m.visible?smooth(dusk,.42,.62):0)-light.on[i])*min(1,dt*7)
      if(light.on[i]<.01){light.on[i]=0;return}
      const f=a.figure,h=f.bone('R Hand',light.from[i]),d=gap(a,player),yaw=f.yaw+.10*sin(t*.9+i*2),far=a.v>1.8?5.2:3.6
      if(d<5&&!a.moving)v.set(player.x+(i?.35:-.35),player.y-.55,player.z)
      else{v.set(a.x+sin(yaw)*far,0,a.z+cos(yaw)*far);v.y=E.ground(v.x,v.z)}
      h.y+=.03;light.to[i].lerp(v,min(1,dt*6))
      if(light.to[i].distanceToSquared(h)>90)light.to[i].copy(v)
    })
  }

  // A snowball lands on one of them, or on the car while they are watching.
  // Takes the body itself or {kind,who}: what Franta did and to whom. What he
  // does to others in front of them makes it worse for him.
  function hit(what){
    const name=what?.who??what?.name,actor=crew.find(a=>a.name===name)
    if(!actor){if(api.here&&near()<26&&['walk','talk','chase','tree'].includes(p.phase))p.worse=true;return false}
    if(actor.fixed||actor.hidden||taken>=0)return true
    actor.settled.value=min(1,actor.settled.value+.22)
    actor.figure.moodGoal={glare:1,wide:.5}
    if(p.phase==='fight'){actor.act?.('shield',{seconds:.7})||actor.figure.play(actor.female?'talkF':'laugh',{mask:true,once:true,fade:.15,at:1,rate:1.3});actor.figure.moodGoal={smile:1};return true}
    if(!['walk','talk','chase','tree','return'].includes(p.phase)||cues.length||E.climbing&&p.phase!=='tree')return true
    if(E.talking&&!ours)return true
    p.fights++;p.met=true
    const again=p.fights>1
    p.phase='fight';if(E.talking)cut(true)
    begin('fight');p.left=30;throwAt=[99,99]
    talk([...(actor===holub?['o09']:[]),'v16'],()=>{if(p.phase==='fight'){p.left=again?6:9;throwAt=[.2,.9]}})
    return true
  }

  let frozen=false
  const api={
    root:car.root,car,state:p,actors:{vrana,holub},actions,
    get active(){return p.phase!=='none'},
    // On the spot, not only on the way.
    get here(){return !['none','called'].includes(p.phase)},
    call(what){return summon(p,what,state.step)},
    cancel(){
      if(p.phase==='called'){siren.stop();begin('none')}
      else if(['walk','chase','tree','fight','talk','stay'].includes(p.phase)){const mine=ours;p.phase='return';if(mine&&E.talking)cut(true);frozen=false;begin('return')}
    },
    step,hit,
    // The part where everybody lies in the snow: the two stand beside the car,
    // one door is open and the lights keep turning over nobody.
    laid(){
      if(!car.shown)return null
      if(ours&&E.talking)cut(true)
      p.phase='stay';cues=[];frozen=true;speed=0;siren.stop();engine.stop();roll.stop()
      if(s<route.length&&car.z>50){s=route.length;poseAt(s,pose)}
      car.put(pose.x,pose.z,pose.yaw,pose.steer);park(true);beside()
      crew.forEach((a,i)=>{const q=car.point(side[i]*1.42,0,i?1.9:-.55,V()),w=woods.spot(q.x,q.z,.12);a.put(w.x,w.z,car.yaw+side[i]*.5);a.fixed=true;a.guest=true;a.halt();props(a,false)})
      car.want[0]=car.doors[0]=1;car.want[1]=car.doors[1]=0;car.running=false
      lamps({head:1,day:1,tail:1,blue:1,brake:0,back:0,cabin:1});light.on.fill(0)
      return {car,vrana,holub}
    },
    // Everybody lives again. The patrol gets in and goes home, if it ever came.
    wake(){
      if(!car.shown){vanish();return}
      frozen=false;for(const a of crew){a.fixed=a.seated=false;a.hidden=false;a.guest=true}
      car.running=true;p.left=60;begin('return')
    },
    // Everything is a child of E.root and is compiled with it.
    warm:()=>[],
    // After a reload the patrol stands where it parked and starts again.
    restore(){
      if(frozen||['none','called'].includes(p.phase))return
      if(['return','away','arrest'].includes(p.phase)){p.phase='none';return}
      const stay=late.includes(state.step)
      s=route.length;poseAt(s,pose);car.put(pose.x,pose.z,pose.yaw,pose.steer);car.running=true;car.show(true);park(true)
      lamps({head:1,day:1,tail:1,blue:1});beside();arrived=true;begin(stay?'stay':'walk')
    },
    pause(){siren.stop();engine.stop();roll.stop()},
    dispose(){siren.stop();engine.stop();roll.stop();car.dispose();light.dispose()}
  }
  lay(fence,false);lay(posts,false)
  return api
}
