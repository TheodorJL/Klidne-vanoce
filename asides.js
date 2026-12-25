import {gap} from './cast.js'

const {sin,cos,floor,random,max}=Math
const pickOne=list=>list[floor(random()*list.length)]
// What each of them does with snow in his face, once it is wiped off.
const answers={houbar:['fist','shoo'],santa:['laughpoint','throw'],tomas:['throw','throw','shrug'],klara:['throw','laughpoint'],pani:['hips','finger','throw'],hajny:['finger','fist'],bezec:['throw','shrug']}
const passerby={houbar:['shrug','scratch'],santa:['salute','cheer'],tomas:['salute','shrug'],klara:['clap','laughpoint'],pani:['hips','shrug'],hajny:['finger','hips'],kluk:['cheer','laughpoint']}

// Small things people do to each other without a word, whether Franta takes
// part or not. Only where he can see them and never into somebody's speech.
export function asides(E,{quiet,running,hurl,resume}){
  const {people,puffs}=E,all=Object.values(people),looks=new Map(),greeted=new Map()
  let left=7,last='',war=null
  // Those who play with each other leave their own business for a while.
  const held=new Set()
  const hold=a=>{held.add(a);a.halt();a.busy=true}
  const release=()=>{for(const a of held)if(!running(a.name)){a.busy=false;a.face(null);resume(a.name)}held.clear();war=null}
  const able=a=>!!a.act&&!a.hidden&&!a.dead&&(!a.busy||held.has(a))&&!a.guest&&!a.voice&&!a.pose&&!a.down&&!running(a.name),free=a=>able(a)&&!a.acting
  const still=a=>free(a)&&a.v<.1,seen=(a,d=20)=>gap(a,E.player)<d
  const others=(a,d,test=still)=>all.filter(b=>b!==a&&b.name!=='babka'&&test(b)&&gap(a,b)<d)
  // Turn the head, for a while. `at` may move.
  const watch=(a,at,seconds)=>looks.set(a,{at,left:seconds})
  const head=a=>()=>({x:a.x,y:a.y+(a.tall||1.8)-.15,z:a.z})
  const later=(seconds,a,f)=>E.after(seconds,()=>{if(quiet()&&free(a))f(a)})

  const throwAt=(a,b,miss)=>E.after(2.8,()=>{if(war&&able(a)&&able(b)){a.face(b);watch(a,head(b),2);hurl(a,miss,b)}else release()})

  const scenes={
    // It is catching.
    yawn(){
      const a=pickOne(all.filter(a=>still(a)&&!a.seated&&a.name!=='kluk'&&a.name!=='babka'&&seen(a)&&others(a,9).length));if(!a)return false
      a.act(a.female?'yawnF':'yawn')
      others(a,9).slice(0,2).forEach((b,i)=>{later(1.4+i*.9,b,()=>{watch(b,head(a),1.6)});later(2.7+i*1.1,b,()=>b.act(b.seated?'cough':b.female?'yawnF':'yawn'))})
      return true
    },
    sneeze(){
      const a=pickOne(all.filter(a=>still(a)&&a.name!=='babka'&&seen(a,14)));if(!a)return false
      a.act('cough')
      E.after(.55,()=>{
        if(a.hidden||a.dead)return
        const p=a.figure.bone('Head'),y=a.figure.yaw+a.figure.gaze[0],s=sin(y),c=cos(y)
        for(let i=0;i<14;i++)puffs.emit('breath',{x:p.x+s*.14,y:p.y-.03,z:p.z+c*.14},{x:s*(1+random()*1.4)+.5*(random()-.5),y:.25*(random()-.6),z:c*(1+random()*1.4)+.5*(random()-.5)},{size:.05,life:.7+.5*random()})
      })
      others(a,6).slice(0,2).forEach((b,i)=>later(.8+.4*i,b,()=>{watch(b,head(a),2.2);if(random()<.5)later(.9,b,()=>b.act(pickOne(['shrug','wipe']),{at:a}))}))
      return true
    },
    // Snowflakes are worth a look even at fifty.
    flakes(){
      const a=pickOne(['kluk','klara','tomas','santa','pani'].map(n=>people[n]).filter(a=>a&&still(a)&&seen(a,15)));if(!a)return false
      const y=a.figure.yaw,p={x:a.x+1.6*sin(y),y:a.y+4.2,z:a.z+1.6*cos(y)}
      watch(a,()=>p,3.4);a.figure.moodGoal={smile:.8,wide:.3}
      E.after(3.5,()=>{if(free(a))a.hush()})
      const b=others(a,5)[0];if(b)later(1.2,b,()=>watch(b,()=>p,2.4))
      return true
    },
    // The boy starts it, the grown-ups do not know when to stop.
    snowballs(){
      const kid=people.kluk;if(!able(kid)||!seen(kid,20)||gap(kid,E.player)<3)return false
      const target=pickOne(others(kid,14,b=>able(b)&&seen(b,24)&&gap(b,E.player)>3));if(!target)return false
      const mate=target.name==='tomas'?people.klara:target.name==='klara'?people.tomas:null
      hold(kid);hold(target);if(mate&&able(mate)&&gap(mate,target)<5)hold(mate)
      war={rounds:3,left:24};kid.face(target)
      E.after(.7,()=>{if(war&&able(kid)){watch(kid,head(target),4);kid.act('snowpick');throwAt(kid,target,.08)}});return true
    }
  }
  const names=['yawn','sneeze','flakes','snowballs','snowballs']

  function step(dt){
    for(const [a,l] of looks){
      if((l.left-=dt)<0||a.busy||a.dead||a.hidden){looks.delete(a);if(!a.busy)a.figure.look=null;continue}
      a.figure.look=l.at()
    }
    // Franta comes to talk, somebody gets angry or it has been long enough.
    if(war&&((war.left-=dt)<0||!quiet()||[...held].some(a=>running(a.name)||gap(a,E.player)<2.4)))release()
    // Whoever passes gets a look, and those who know each other a sign.
    const r=people.bezec
    if(r&&!r.hidden&&!r.dead&&r.v>1)for(const a of all){
      if(a===r||a.name==='babka'||!still(a)||looks.has(a)||gap(a,r)>5.5||!seen(a,24)||E.now-(greeted.get(a)??-1e9)<45)continue
      greeted.set(a,E.now);watch(a,head(r),2.6)
      if(quiet()&&random()<.65)later(1.1,a,()=>a.act(pickOne(passerby[a.name]||['shrug']),{at:{x:r.x,z:r.z}}))
    }
    if((left-=dt)>0)return
    if(!quiet()||war){left=1.5;return}
    // The first one that somebody around is fit for.
    left=2
    const list=names.filter(n=>n!==last).sort(()=>random()-.5)
    for(const name of list)if(scenes[name]()){last=name;left=8+8*random();break}
  }
  // Somebody has been hit by a snowball that was not Franta's.
  function hit(target,by){
    if(!by||target===by||!able(target))return
    const first=target===people.kluk
    target.act(random()<.5?'wipe':'shakeoff')
    later(.5,by,()=>by.act(first?'cheer':'laughpoint',{at:target}))
    for(const b of others(target,8).filter(b=>b!==by).slice(0,2))watch(b,head(target),2.5)
    if(!war)return
    const back=first?'throw':pickOne(answers[target.name]||['shrug'])
    war.left=max(war.left,8);target.face(by)
    E.after(2.4,()=>{
      if(!war||!able(target))return
      if(back!=='throw'||war.rounds--<1){target.act(back==='throw'?'shrug':back,{at:by});war.left=4;return}
      watch(target,head(by),4);target.act('snowpick');throwAt(target,by,.12)
    })
  }
  return {step,hit,scenes}
}
