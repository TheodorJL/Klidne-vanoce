import * as T from './vendor/three.module.min.js'
import {Works,surfaces} from './plant.js'
import {lighting} from './light.js'
import {bottom,indoorLight,indoors} from './racks.js'
import {built} from './gate.js'
import {angle,clamp} from './cast.js'
import {pathDist,random} from './ecology.js'
import {mobile} from './mobile.js'

// They were built by something that knows people only from cameras. It has seen
// buttons, a collar, a pocket and a belt, but nobody told it what they are for,
// how many joints an arm has or how many fingers belong to a hand.
const {PI,sin,cos,tan,min,max,abs,hypot,atan,atan2,acos,asin,floor,sign,exp}=Math
const TAU=2*PI,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
// Starts and stops without a jolt.
const glide=t=>{t=clamp(t,0,1);return t*t*t*(t*(6*t-15)+10)}

// --- The body, standing upright and looking along +Z ----------------------------
// Left is +X. Joints from top to bottom, metres.
const PELVIS=0,CHEST=1,NECK=2,HEAD=3,ARM=[4,10],LEG=[16,20],BONES=24
const hip={x:.070,y:[1.325,.900,.485,.085]},shoulder={x:.160,y:[1.882,1.452,1.082,.752,.660,.612]}
const waist=1.40,neck=1.935,skull=2.115,lens={x:.052,y:2.250,z:.066}
const pace=1.9
// What the bits of the last texel switch on.
const SLEEVE=1,SCARF=2,HELMET=4,DRIPS=8,LOAD=16
const made={steel:2,rubber:4,snow:12,lens:20,slime:21,drill:22,knit:23,shell:24,ink:25}
const steel=[.42,.43,.44],pale=[.52,.53,.535],dull=[.23,.235,.24],black=[.040,.042,.046],slime=[.16,.20,.11]

class Body extends Works{
  bone=[];rig=[0,0,0];wear=0
  point(p,...rest){
    const [a,b,w]=typeof this.rig==='function'?this.rig(this.frame?p.clone().applyMatrix4(this.frame):p):this.rig
    this.bone.push(a,b,w,this.wear)
    return super.point(p,...rest)
  }
  on(rig,draw,wear=0){
    const before=[this.rig,this.wear]
    this.rig=typeof rig==='number'?[rig,rig,0]:rig;this.wear=wear;draw(this);[this.rig,this.wear]=before
    return this
  }
  geometry(){
    const g=super.geometry()
    g.deleteAttribute('run');g.setAttribute('bone',new T.Float32BufferAttribute(this.bone,4))
    return g
  }
}
// Cables and cloth bend between the bones that they pass from top to bottom.
const chain=(ids,joints,soft)=>p=>{
  let i=0
  while(i<joints.length&&p.y<joints[i]-soft)i++
  if(i<joints.length&&p.y<joints[i]+soft)return [ids[i],ids[i+1],smooth(joints[i]+soft-p.y,0,2*soft)]
  return [ids[i],ids[i],0]
}
const throat=p=>{const t=clamp((p.y-neck)/(skull-neck),0,1)*2;return t<1?[CHEST,NECK,smooth(t,0,1)]:[NECK,HEAD,smooth(t,1,2)]}
const trunk=p=>[PELVIS,CHEST,smooth(p.y,1.37,1.56)]

// Height over the last joint, half of the width, how far it reaches forward and back.
const egg=[[0,.020,.030,.018],[.016,.037,.050,.034],[.055,.052,.064,.058],[.110,.0625,.0715,.078],[.160,.064,.068,.086],[.200,.053,.051,.074],[.226,.030,.025,.044],[.2355,.0005,.0005,.003]]
const front=new T.CatmullRomCurve3(egg.map(([y,w,f])=>V(y,w,f))),rear=new T.CatmullRomCurve3(egg.map(([y,,,b])=>V(y,b,0)))
const bow=(v,k)=>sign(v)*abs(v)**k
// Turn 0 looks forward, a quarter is its left.
function scalp(u,turn,out=0){
  const p=front.getPoint(u),b=rear.getPoint(u).y,a=turn*TAU,s=sin(a),c=cos(a)
  return V(bow(s,.88)*(p.y+out),skull+p.x+out*smooth(u,.8,1),c>0?bow(c,.74)*(p.z+out):bow(c,.95)*(b+out))
}

function figure(){
  const g=new Body(),n=mobile?8:12,few=mobile?5:7
  const rod=(a,b,r,s=n,tint=steel,cap=true)=>g.tube([a,b],typeof r==='number'?r:t=>r[0]+(r[1]-r[0])*t,s,tint,made.steel,[1,8],cap)
  const wire=(points,r=.0052,tint=black)=>g.tube(points,r,mobile?4:5,tint,made.rubber,[1,8],false)
  const hinge=(x,y,z,r,w)=>{rod(V(x-w/2,y,z),V(x+w/2,y,z),r,n+2);rod(V(x-w/2-.007,y,z),V(x+w/2+.007,y,z),r*.52,few,dull)}

  // Head: two pressed halves, a seam over the crown and nothing in front.
  g.on(HEAD,()=>{
    g.sheet(mobile?16:24,mobile?20:32,(u,v)=>scalp(u,v),pale,made.steel,{closed:true,scale:[4,2]})
    g.tube(Array.from({length:21},(_,i)=>{const t=i/20*2-1;return scalp(.10+.88*(1-abs(t)),t<0?.265:.735,.0006)}),.0024,5,dull,made.steel,[1,8],false)
    for(const k of [-1,1]){
      rod(V(k*lens.x,lens.y,.030),V(k*lens.x,lens.y,lens.z-.002),[.0145,.0125],n,dull,false)
      g.collar({p:V(k*lens.x,lens.y,lens.z-.003),t:V(0,0,1)},.0132,.004,steel,made.steel,{inner:.0072,sides:n})
      g.disc(V(k*lens.x,lens.y,lens.z-.005),V(0,0,1),.0078,[1,1,1],made.lens,n)
      rod(V(k*.058,skull+.10,-.030),V(k*.069,skull+.10,-.030),.012,few,dull)
    }
    rod(V(0,skull+.012,-.018),V(0,skull+.050,-.046),.017,few,dull)
  })
  g.on(HEAD,()=>g.lying([V(-.030,skull+.226,-.022),V(.034,skull+.225,-.012)],.036,.030,{seed:3,step:.012}),-HELMET)
  g.on(throat,()=>{
    g.tube([V(0,neck-.03,-.012),V(0,neck+.06,-.010),V(0,skull-.05,-.006),V(0,skull+.02,-.006)],.0118,few,steel,made.steel,[1,6],false)
    for(let i=0;i<4;i++)g.collar({p:V(0,neck+.018+i*.046,-.010),t:V(0,1,0)},.0205,.0085,dull,made.steel,{sides:n})
    for(let i=0;i<7;i++){
      const a=PI*.5+(i+.5)/7*PI,x=cos(a-PI/2)*.036*(i%2?1:.8),z=-.012-abs(sin(a-PI/2))*.030
      wire([V(x*.9,neck-.05,z-.016),V(x*1.25,neck+.045,z-.014-.010*(i%3)),V(x*1.1,skull-.045,z-.010),V(x*.55,skull+.028,-.040)],.0046+.0012*(i%3))
    }
  })

  // Chest: a shirt front pressed out of sheet steel, with a tail and a collar.
  const shirt=(u,a,out=0)=>{
    const w=.089+.029*smooth(u,0,.62)-.047*smooth(u,.74,1),d=.054+.011*smooth(u,0,.55)-.024*smooth(u,.76,1)
    return V((w+out)*sin(a),1.512+.393*u-.030*(1-u)**3*cos(a*1.1),(d+out)*bow(cos(a),.86)+.004)
  }
  const wide=1.5,plate=(u,v,out)=>shirt(u,(v-.5)*2*wide,out)
  g.on(CHEST,()=>{
    g.sheet(mobile?10:16,mobile?14:22,plate,steel,made.steel,{scale:[3,3]})
    // The edge is folded so that it does not look like paper.
    for(const v of [0,1])g.tube(Array.from({length:8},(_,i)=>plate(i/7,v)),.0032,4,dull,made.steel,[1,8],false)
    g.tube(Array.from({length:13},(_,i)=>plate(0,i/12)),.0036,5,dull,made.steel,[1,8],false)
    g.sheet(8,1,(u,v)=>shirt(u*.94,(v-.5)*.24,.0042),pale,made.steel)
    for(const v of [-.5,.5])g.sheet(8,1,(u,w)=>shirt(u*.94,v*.24,w*.0042),dull,made.steel)
    for(let i=0;i<6;i++){const p=shirt(.05+.165*i,0,.004);g.tube([p,V(p.x,p.y,p.z+.0046)],.0072,few+1,dull,made.steel)}
    // Collar points, though there is no neck to button them around.
    for(const k of [-1,1]){
      const q=[shirt(.965,k*.09,.004),shirt(.775,k*.42,.010),shirt(.875,k*.98,.008),shirt(1,k*1.15,.004)],back=q.map(p=>V(p.x,p.y,p.z-.0045))
      g.face(...q,pale,made.steel).face(...back,dull,made.steel)
      for(let i=0;i<4;i++)g.face(q[i],q[(i+1)%4],back[(i+1)%4],back[i],steel,made.steel)
    }
    // A pocket that does not open.
    const a=.66,turn=new T.Matrix4().makeRotationY(a*.86).setPosition(shirt(.60,a,.003))
    g.within(turn,()=>g.box(V(0,-.008,0),[.050,.056,.006],steel,made.steel,.003).box(V(0,.023,.0015),[.053,.017,.0075],pale,made.steel,.003).tube([V(0,.018,.004),V(0,.018,.009)],.0048,few,dull,made.steel))
    // What it carries inside.
    g.box(V(0,1.705,-.016),[.118,.270,.060],[.060,.062,.066],made.rubber,.010);g.box(V(0,1.735,-.055),[.075,.150,.026],[.12,.125,.13],made.steel,.008)
    rod(V(-shoulder.x,shoulder.y[0]+.004,-.010),V(shoulder.x,shoulder.y[0]+.004,-.010),.0115,n)
    for(const k of [-1,1]){
      rod(V(k*.050,1.790,-.040),V(k*.134,1.880,-.016),.0058,few,dull)
      g.sheet(6,n+2,(u,v)=>{const e=(.10+.90*u)*PI/2,b=v*TAU;return V(k*shoulder.x+.038*cos(e)*cos(b),shoulder.y[0]+.004+.035*sin(e),.036*cos(e)*sin(b))},steel,made.steel,{closed:true})
    }
  })
  g.on(CHEST,()=>{for(const k of [-1,1])g.lying([V(k*.066,1.906,-.006),V(k*.125,1.911,-.004),V(k*.194,1.916,-.002)],.033,.044,{seed:5+k,step:.016})},LOAD)
  g.on(trunk,()=>{
    for(let i=0;i<15;i++)g.box(V(0,1.372+i*.037,-.044-.010*sin(i*.45)),[.032-.0006*i,.023,.030],i%2?steel:dull,made.steel,.005)
    for(const [x,z,r,s] of [[.028,.004,.0080,.016],[-.024,.012,.0068,.012],[.010,.022,.0058,.008],[-.036,-.012,.0058,.018],[.041,-.018,.0050,.014],[-.010,.028,.0048,-.010]])
      wire([V(x*.9,1.345,z*.7),V(x+sign(x)*s*.7,1.410,z+.006),V(x+sign(x)*s,1.470,z+.004),V(x,1.580,z*.6)],r)
  })

  // Hips and a belt that holds nothing.
  g.on(PELVIS,()=>{
    rod(V(-hip.x,hip.y[0],0),V(hip.x,hip.y[0],0),.026,n+2);g.box(V(0,1.352,-.012),[.074,.062,.058],steel,made.steel,.008)
    for(const k of [-1,1])rod(V(k*(hip.x+.010),hip.y[0],0),V(k*(hip.x+.024),hip.y[0],0),.041,n+4,dull)
    const strap=(u,b,o)=>V((.096+o)*sin(b),1.384+(u-.5)*.032+.006*cos(b),(.073+o)*cos(b)-.004)
    for(const o of [0,-.004])g.sheet(1,mobile?18:28,(u,v)=>strap(u,v*TAU,o),black,made.rubber,{closed:true})
    g.box(V(0,1.390,.0730),[.048,.043,.006],pale,made.steel,.004);g.box(V(0,1.390,.0760),[.027,.023,.005],black,made.rubber,.002);rod(V(.001,1.390,.0798),V(.023,1.390,.0798),.0022,4,pale)
    for(const k of [-1,1])rod(V(k*.093,1.384,-.004),V(k*.024,1.366,-.014),.0042,few,dull)
  })

  // Arms: one elbow too many, a second thin bone and a cable with some slack.
  for(const [i,k] of [1,-1].entries()){
    const x=k*shoulder.x,y=shoulder.y,[a0,a1,a2,a3,a4,a5]=Array.from({length:6},(_,j)=>ARM[i]+j)
    const piece=(bone,from,to,r,w)=>g.on(bone,()=>{
      rod(V(x,from-.012,0),V(x,to+.026,0),r,n)
      rod(V(x,from-.040,-.027),V(x,to+.048,-.024),.0052,few,dull);for(const t of [.16,.84])g.box(V(x,from+(to-from)*t,-.014),[.012,.012,.034],dull,made.steel,.003)
      // A fork that holds the next joint.
      for(const e of [-1,1])g.box(V(x+e*(w/2+.0042),to+.014,0),[.0065,.056,.026],steel,made.steel,.003)
      g.box(V(x,to+.036,0),[w+.014,.013,.024],steel,made.steel,.003)
    })
    g.on(a0,()=>g.ball(V(x,y[0],0),.0265,steel,made.steel,1,8,n+2))
    piece(a0,y[0]-.02,y[1],[.0155,.0138],.034);g.on(a1,()=>hinge(x,y[1],0,.0220,.034))
    piece(a1,y[1],y[2],[.0136,.0124],.030);g.on(a2,()=>hinge(x,y[2],0,.0198,.030))
    piece(a2,y[2],y[3]+.012,[.0122,.0092],.022)
    g.on(chain([CHEST,a0,a1,a2,a3],[y[0],y[1],y[2],y[3]],.050),()=>{
      wire([V(k*.090,1.815,-.040),V(x-k*.012,1.872,-.052),V(x+k*.014,1.760,-.044),V(x+k*.018,1.600,-.034),V(x+k*.020,y[1]+.02,-.050),V(x+k*.017,1.320,-.032),V(x+k*.016,1.190,-.030),V(x+k*.018,y[2]+.01,-.043),V(x+k*.013,.950,-.026),V(x+k*.010,.830,-.020),V(x+k*.002,y[3]-.02,-.010)],.0048)
      wire([V(k*.070,1.795,-.044),V(x-k*.020,1.858,-.050),V(x-k*.006,1.700,-.046),V(x-k*.012,y[1]+.03,-.054),V(x-k*.006,1.300,-.038)],.0038)
    })
    // The left hand has a finger more. It had seen enough of both kinds.
    const fingers=k>0?5:4
    g.on(a3,()=>{
      hinge(x,y[3],0,.0120,.022);rod(V(x,y[3]-.004,0),V(x,y[3]-.030,0),.0075,few)
      for(let j=0;j<fingers;j++){const z=(j-(fingers-1)/2);rod(V(x,y[3]-.022,z*.0068),V(x,y[4],z*.0165),[.0046,.0040],few,steel)}
      rod(V(x,y[4],-(fingers/2)*.0165),V(x,y[4],(fingers/2)*.0165),.0046,few,dull)
      g.tube([V(x,y[3]-.026,.010),V(x-k*.008,y[3]-.052,.036),V(x-k*.014,y[3]-.088,.053),V(x-k*.018,y[3]-.118,.057)],t=>.0046-.0018*t,few,steel,made.steel,[1,8])
    })
    for(let j=0;j<fingers;j++){
      const q=j-(fingers-1)/2,z=q*.0165,long=1-.055*q*q,fan=q*.0016
      g.on(a4,()=>{g.ball(V(x,y[4],z),.0063,dull,made.steel,1,5,few);rod(V(x,y[4],z),V(x,y[5],z+fan),[.0043,.0038],few)})
      g.on(a5,()=>{
        const mid=y[5]-.043*long,end=mid-.036*long
        g.ball(V(x,y[5],z+fan),.0053,dull,made.steel,1,5,few);rod(V(x,y[5],z+fan),V(x,mid,z+fan*1.8),[.0038,.0034],few)
        g.ball(V(x,mid,z+fan*1.8),.0046,dull,made.steel,1,5,few);g.tube([V(x,mid,z+fan*1.8),V(x,(mid+end)/2,z+fan*2.2),V(x,end,z+fan*2.6)],t=>.0034-.0017*t*t,few,pale,made.steel,[1,8])
      })
    }
  }

  // Legs and the round feet.
  for(const [i,k] of [1,-1].entries()){
    const x=k*hip.x,y=hip.y,[l0,l1,l2,l3]=Array.from({length:4},(_,j)=>LEG[i]+j)
    const piece=(bone,from,to,r,w)=>g.on(bone,()=>{
      rod(V(x,from-.014,0),V(x,to+.034,0),r,n)
      rod(V(x,from-.050,-.037),V(x,to+.070,-.033),.0068,few,dull);rod(V(x,from-.050,-.037),V(x,from-.190,-.0355),.0105,few,steel)
      for(const t of [.12,.86])g.box(V(x,from+(to-from)*t,-.018),[.015,.016,.046],dull,made.steel,.004)
      for(const e of [-1,1])g.box(V(x+e*(w/2+.005),to+.018,0),[.008,.072,.034],steel,made.steel,.004)
      g.box(V(x,to+.047,0),[w+.018,.017,.032],steel,made.steel,.004)
    })
    piece(l0,y[0]-.012,y[1],[.0195,.0170],.042);g.on(l1,()=>hinge(x,y[1],0,.0270,.042))
    piece(l1,y[1],y[2],[.0168,.0152],.038);g.on(l2,()=>hinge(x,y[2],0,.0245,.038))
    g.on(l2,()=>{rod(V(x,y[2]-.014,0),V(x,y[3]+.010,0),[.0150,.0112],n);rod(V(x,y[2]-.040,-.031),V(x,y[3]+.070,-.018),.0060,few,dull);g.box(V(x,y[3]+.075,-.009),[.012,.014,.030],dull,made.steel,.003)})
    g.on(chain([PELVIS,l0,l1,l2],[y[0],y[1],y[2]],.060),()=>wire([V(k*.040,1.372,-.030),V(x+k*.030,1.345,-.052),V(x+k*.026,1.200,-.040),V(x+k*.024,1.000,-.036),V(x+k*.030,y[1]+.01,-.062),V(x+k*.024,.760,-.036),V(x+k*.022,.600,-.034),V(x+k*.027,y[2]+.01,-.055),V(x+k*.018,.330,-.028),V(x+k*.010,.150,-.018)],.0062))
    g.on(l3,()=>{
      g.ball(V(x,y[3],0),.0190,dull,made.steel,1,7,n)
      g.tube([V(x,0,0),V(x,.017,0)],.118,mobile?20:32,black,made.rubber,[1,1],false);g.disc(V(x,.0172,0),V(0,1,0),.118,black,made.rubber,mobile?20:32,.100);g.disc(V(x,.0165,0),V(0,1,0),.101,steel,made.steel,mobile?20:32)
      for(let j=0;j<3;j++){
        const a=j/3*TAU,s=sin(a),c=cos(a)
        rod(V(x+s*.010,y[3]-.006,c*.010),V(x+s*.098,.022,c*.098),[.0085,.0060],few);rod(V(x,.019,0),V(x+s*.100,.019,c*.100),.0062,4,dull)
      }
    })
  }

  // A sleeve of an orange overall. There is no arm in it, only this.
  {
    const [,k]=[1,-1],x=k*shoulder.x,[a0,a1]=[ARM[1],ARM[1]+1],y=shoulder.y
    const cloth=(u,v,out=0)=>{
      const b=v*TAU,torn=(1-smooth(u,0,.10))*(.013*sin(2*b+1)+.008*sin(5*b)+.005*sin(13*b+2)),h=1.950-.640*u+torn
      const elbow=exp(-(((h-y[1])/.055)**2)),r=.051-.010*u+.0050*sin(2*b+9*u)+.0034*sin(3*b-19*u+1)+(.0016+.0058*elbow)*sin(h*(120+30*sin(b))+2*b)-.005*(1-smooth(u,0,.05))+.003*smooth(u,.93,.97)
      return V(x+k*.006+(r+out)*cos(b),h-.010*sin(b)*smooth(u,.3,1),-.006+(r*.94+out)*sin(b))
    }
    g.on(chain([a0,a1],[y[1]],.085),()=>{
      g.sheet(mobile?22:38,mobile?14:22,(u,v)=>cloth(u,v),[.78,.24,.035],made.drill,{closed:true,scale:[1,1]})
      g.sheet(1,mobile?14:22,(u,v)=>cloth(.952+.046*u,v,.0035),[.70,.20,.03],made.drill,{closed:true,scale:[1,0]})
      // Threads where it was torn off.
      for(let i=0;i<9;i++){const p=cloth(.004,i/9+.03),d=.012+.006*(i%3);g.tube([p,V(p.x+k*.006*(i%2?1:-1),p.y+d*.5,p.z+.004),V(p.x+k*.012*(i%2?1:-1),p.y+(i%2?d:-d*.4),p.z+.007)],.0011,3,[.72,.30,.10],made.drill,[1,1],false)}
    },SLEEVE)
  }
  // Somebody's scarf around cables.
  g.on(CHEST,()=>{
    const main=[.36,.12,.30],other=[.72,.58,.66],stripe=(u,v)=>floor(v*26)%5===0?other:main
    for(const turn of [0,1])g.sheet(8,mobile?24:40,(u,v)=>{
      const a=v*TAU,b=u*TAU,s=sin(a),c=cos(a),r=.074+.013*turn+.004*sin(3*a+turn*2)
      return V((r*1.10+.0165*cos(b))*s,1.944+.026*turn-.034*smooth(c,-.2,1)+.012*abs(s)+.0185*sin(b),-.008+(r+.0165*cos(b))*c)
    },stripe,made.knit,{closed:true,scale:[60,8],flip:true})
    const tail=(x,z,long,lean,k)=>g.sheet(mobile?10:18,5,(u,v)=>V(x+lean*u+(v-.5)*(.084-.018*u)+.006*sin(u*5+k),1.930-long*u,z+k*(.016*sin(min(1,u*5)*PI/2)+.010*sin(v*PI)+.005*sin(u*9+v*3))),u=>floor(u*17)%5===2?other:main,made.knit,{scale:[11,46]})
    tail(.044,.084,.52,-.014,1);tail(-.030,-.092,.40,.02,-1)
  },SCARF)
  // A helmet for a bigger head.
  const tip=new T.Matrix4().makeRotationFromEuler(new T.Euler(-.05,.06,-.115)).setPosition(.004,skull+.147,-.012)
  g.on(HEAD,()=>g.within(tip,()=>{
    const yellow=[.84,.58,.035],dome=(e,a,out=0)=>{
      const c=cos(e)**.72,s=sin(e)**.92,ridge=.0065*(1-smooth(abs(sin(a))*c,.10,.20))*smooth(e,.12,.5)
      return V((.112*c+out)*sin(a),(.112+ridge+out)*s,(.140*c+out)*cos(a))
    }
    g.sheet(mobile?9:14,mobile?24:40,(u,v)=>dome(.02+u*(PI/2-.022),v*TAU),yellow,made.shell,{closed:true})
    g.sheet(3,mobile?24:40,(u,v)=>{const a=v*TAU,c=cos(a),o=u*(.010+.034*smooth(c,.35,1)+.008*smooth(-c,.3,1));return V((.112+o)*sin(a),.003-.10*o-.5*o*smooth(c,.3,1),(.140+o)*c)},yellow,made.shell,{closed:true})
    g.sheet(4,12,(u,v)=>dome(.13+.56*u,(v-.5)*1.36,.0012),yellow,made.ink,{scale:[1,1]})
    g.lying([V(-.05,.116,-.03),V(.05,.117,-.01)],.048,.022,{seed:9,step:.015})
  }),HELMET)

  // It has been standing under something that drips.
  g.on(CHEST,()=>{
    for(const [x,y,z,l,r] of [[.128,1.622,.030,.16,.0052],[.105,1.622,.052,.07,.0045],[-.112,1.622,.046,.11,.0048],[.060,1.497,.046,.13,.0042],[-.05,1.497,.044,.05,.0040]])
      g.tube([V(x,y+.012,z),V(x,y-l*.25,z),V(x+.001,y-l*.8,z),V(x+.001,y-l,z)],t=>r*(t<.12?1.25:t>.86?1.25:.34+.25*abs(t-.5)),5,slime,made.slime,[1,4])
  },DRIPS)
  for(const [bone,list] of [[ARM[0]+1,[[.186,1.436,.012,.15,.0050],[.170,1.430,-.012,.06,.0042]]],[ARM[0]+5,[[.178,.545,.008,.10,.0036]]],[ARM[1]+2,[[-.176,1.066,.012,.12,.0046]]]])g.on(bone,()=>{
    for(const [x,y,z,l,r] of list)g.tube([V(x,y+.006,z),V(x,y-l*.25,z),V(x,y-l*.8,z),V(x,y-l,z)],t=>r*(t<.12?1.25:t>.86?1.3:.34+.25*abs(t-.5)),5,slime,made.slime,[1,4])
  },DRIPS)
  return g.geometry()
}

// From a distance every limb is a soft strip with the shading of a tube. It is
// never thinner than a pixel, it only becomes more transparent.
function outline(){
  const list=[],add=(a,p,b,q,ra,rb,{flat=1,tint=steel,wear=0}={})=>list.push([a,p,b,q,ra,rb,flat,tint,wear])
  add(HEAD,V(0,2.176,.004),HEAD,V(0,2.276,-.004),.061,.068,{flat:1.16,tint:pale})
  add(CHEST,V(0,1.925,-.01),HEAD,V(0,2.120,-.012),.030,.027,{tint:dull})
  add(CHEST,V(-.150,1.886,0),CHEST,V(.150,1.886,0),.024,.024)
  add(CHEST,V(0,1.720,0),CHEST,V(0,1.812,0),.106,.108,{flat:.54})
  add(CHEST,V(0,1.585,0),CHEST,V(0,1.720,0),.088,.106,{flat:.56})
  add(PELVIS,V(0,1.370,-.02),CHEST,V(0,1.520,-.02),.034,.038,{tint:dull})
  add(PELVIS,V(-.070,1.384,0),PELVIS,V(.070,1.384,0),.022,.022,{tint:black})
  add(PELVIS,V(-.070,1.325,0),PELVIS,V(.070,1.325,0),.030,.030)
  for(const [i,k] of [1,-1].entries()){
    const x=k*shoulder.x,y=shoulder.y,a=ARM[i],X=k*hip.x,h=hip.y,l=LEG[i]
    add(a,V(x,y[0],0),a,V(x,y[1],0),.0205,.0170);add(a+1,V(x,y[1],0),a+1,V(x,y[2],0),.0185,.0160);add(a+2,V(x,y[2],0),a+2,V(x,y[3],0),.0168,.0115)
    add(a+3,V(x,y[3],0),a+3,V(x,y[4],0),.0110,.0300,{flat:2.2});add(a+4,V(x,y[4],0),a+5,V(x,y[5]-.05,0),.0250,.0110,{flat:2.2})
    add(l,V(X,h[0],0),l,V(X,h[1],0),.0245,.0215);add(l+1,V(X,h[1],0),l+1,V(X,h[2],0),.0225,.0195);add(l+2,V(X,h[2],0),l+2,V(X,h[3],0),.0195,.0140)
    add(l+3,V(X-.100,.012,0),l+3,V(X+.100,.012,0),.0120,.0120,{tint:black});add(l+3,V(X,.012,-.100),l+3,V(X,.012,.100),.0120,.0120,{tint:black})
    add(CHEST,V(k*.075,1.914,-.004),CHEST,V(k*.172,1.920,-.002),.0200,.0180,{tint:[-1,0,0],wear:LOAD})
  }
  add(HEAD,V(-.012,2.338,-.016),HEAD,V(.018,2.338,-.014),.018,.018,{tint:[-1,0,0],wear:-HELMET})
  const s=-shoulder.x
  add(ARM[1],V(s,1.930,0),ARM[1],V(s,1.460,0),.052,.047,{tint:[.78,.24,.035],wear:SLEEVE});add(ARM[1]+1,V(s,1.460,0),ARM[1]+1,V(s,1.330,0),.047,.042,{tint:[.70,.22,.035],wear:SLEEVE})
  add(CHEST,V(-.040,1.945,.01),CHEST,V(.040,1.945,.01),.052,.052,{tint:[.40,.17,.34],wear:SCARF});add(CHEST,V(.044,1.905,.09),CHEST,V(.034,1.440,.09),.036,.032,{flat:.4,tint:[.40,.17,.34],wear:SCARF})
  add(HEAD,V(-.030,2.300,0),HEAD,V(.022,2.306,0),.088,.088,{tint:[.84,.58,.035],wear:HELMET});add(HEAD,V(-.095,2.262,.02),HEAD,V(.095,2.272,.02),.020,.020,{tint:[.70,.47,.03],wear:HELMET})
  const at={position:[],to:[],tint:[],bone:[],size:[],corner:[]},index=[]
  list.forEach(([a,p,b,q,ra,rb,flat,tint,wear],i)=>{
    for(const [u,v] of [[-1,0],[1,0],[1,1],[-1,1]]){
      at.position.push(p.x,p.y,p.z);at.to.push(q.x,q.y,q.z);at.tint.push(...tint);at.bone.push(a,b,0,wear);at.size.push(ra,rb,flat);at.corner.push(u,v)
    }
    index.push(4*i,4*i+1,4*i+2,4*i,4*i+2,4*i+3)
  })
  const g=new T.BufferGeometry()
  for(const [name,n] of [['position',3],['to',3],['tint',3],['bone',4],['size',3],['corner',2]])g.setAttribute(name,new T.Float32BufferAttribute(at[name],n))
  g.setIndex(index)
  return g
}

// --- How they are drawn ------------------------------------------------------------
const skeleton=`
  uniform highp sampler2D bones;
  // Three rows of a matrix for every bone. The last texel: light, presence, seed, clothes.
  vec4 row(int who,int bone,int k){return texelFetch(bones,ivec2(bone*3+k,who),0);}
  vec4 state(int who){return texelFetch(bones,ivec2(${BONES*3},who),0);}
  bool worn(float gear,float need){int g=int(gear+.5),n=int(need);return n>0?(g&n)!=0:n<0?(g&-n)==0:true;}
  const vec4 nowhere=vec4(2.,2.,2.,1.);`
// Metres that one pixel covers at a distance of one metre.
const unit=inside=>inside?`uniform float texel;float grain(float d){return d*texel*projectionMatrix[1][1]*.5;}`:`uniform float pixel;float grain(float d){return d*pixel;}`
const skin=surfaces.match(/struct Skin\{[^]*?\};/)[0]
const evening=`
  vec3 lightOf(Skin s,vec3 p,vec3 eye,float ao){
    float sun=sunAt(p,s.n),rim=1.-max(0.,dot(s.n,eye));
    vec3 c=lambert(s.base*(1.-.60*s.metal),s.n,sun,ao,0.),r=reflect(-eye,s.n);
    // Metal shows the snow below, the black forest around and the sky above it.
    float stems=noise2(vec2(atan(r.x,r.z)*7.,r.y*2.3+3.));
    vec3 up=mix(mix(dayAir,dayGlow,.8*pow(max(0.,dot(r,sunVector)),3.)),daySky,smoothstep(.3,.9,r.y))*1.12;
    vec3 around=mix(dayAir*mix(.13,.55,smoothstep(.45,.78,stems)),up,smoothstep(.08,.40,r.y+.22*(stems-.5)));
    around=mix(dayGround*1.10,around,smoothstep(-.12,.02,r.y));
    vec3 tint=mix(vec3(1.),s.base*1.7,s.metal);
    c+=s.shine*ao*tint*(around*(mix(.10,.92,s.metal)+.55*rim*rim*rim)+daySun*sun*1.4*pow(max(0.,dot(r,sunVector)),mix(7.,70.,s.rough)));
    if(lamp.w+fire.w>0.){
      // The forest gives back any other light in proportion to the evening.
      // Steel shows it as a highlight instead of turning white.
      float d=distance(cameraPosition,p);
      vec3 gain=byLamp(vec3(1.),p,d),other=(gain-1.)*max(.20,dot(daySky,vec3(.30,.45,.25)));
      c+=other*(s.base*(1.-.72*s.metal)*mix(.55,1.,ao)+s.shine*tint*.62*pow(max(0.,dot(r,eye)),mix(5.,38.,s.rough)));
      c/=gain;
    }
    return c;
  }`
const lightFor=inside=>lighting+(inside?indoors:'')+skin+(inside?indoorLight:evening)
const finish=inside=>`
  c=${inside?'indoorAir':'exposed'}(c,wp);
  c=pow(max(vec3(0.),c),vec3(2.2));`
// Premultiplied, so that a body can also dissolve into the dusk.
const soft={transparent:true,premultipliedAlpha:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor}

const nearMaterial=(uniforms,inside)=>new T.ShaderMaterial({...soft,side:T.DoubleSide,uniforms,defines:inside?{INDOORS:1}:{},
  vertexShader:skeleton+`
    attribute vec3 tint;
    attribute vec4 bone;
    attribute float kind,who;
    varying vec3 wp,N,dye,at;
    varying vec2 st;
    varying vec4 self;
    varying float made;
    void main(){
      int i=int(who+.5),a=int(bone.x+.5);
      self=state(i);
      if(!worn(self.w,bone.w)){gl_Position=nowhere;return;}
      vec4 x=row(i,a,0),y=row(i,a,1),z=row(i,a,2),p=vec4(position,1.);
      if(bone.z>0.){int b=int(bone.y+.5);x=mix(x,row(i,b,0),bone.z);y=mix(y,row(i,b,1),bone.z);z=mix(z,row(i,b,2),bone.z);}
      wp=vec3(dot(x,p),dot(y,p),dot(z,p));N=vec3(dot(x.xyz,normal),dot(y.xyz,normal),dot(z.xyz,normal));
      at=position;dye=tint;st=uv;made=kind;
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }`,
  fragmentShader:lightFor(inside)+`
    uniform sampler2D ink;
    varying vec3 wp,N,dye,at;
    varying vec2 st;
    varying vec4 self;
    varying float made;
    float blot(vec2 p){return .52*noise2(p)+.30*noise2(p*2.3+5.1)+.18*noise2(p*5.9+1.7);}
    void main(){
      vec3 n=normalize(N),eye=normalize(cameraPosition-wp),real=cross(dFdx(wp),dFdy(wp));
      if(dot(real,eye)<0.)real=-real;
      if(dot(n,real)<0.)n=-n;
      int kind=int(made+.5);
      float far=distance(cameraPosition,wp),seed=self.z;
      vec2 q=vec2(at.x+at.z*.7,at.y)+seed*7.3;
      Skin s;s.base=dye;s.n=n;s.shine=.05;s.rough=.4;s.metal=0.;s.glow=vec3(0.);s.wet=0.;
      if(kind==${made.steel}){
        // Never painted. Fingers, rain and heat have been at it.
        float cloud=blot(q*9.),scratch=noise2(vec2(q.x*160.,q.y*11.))*.5+noise2(q*71.)*.5;
        s.base*=.74+.36*cloud+.16*(scratch-.5);
        s.base=mix(s.base,s.base*vec3(.74,.66,.60),.7*smoothstep(.56,.74,noise2(vec2(q.x*31.,q.y*3.1))*.6+cloud*.4));
        s.shine=.62-.22*cloud;s.rough=.62;s.metal=.86;
      }else if(kind==${made.rubber}){
        s.base*=.7+.6*noise2(q*60.);s.shine=.16;s.rough=.5;
      }else if(kind==${made.lens}){
        s.glow=vec3(1.15,.98,.74)*min(self.x,2.2)*1.5;s.base=vec3(.02,.022,.026);s.shine=.9;s.rough=.95;
      }else if(kind==${made.snow}){
        s.base=freshSnow*(.94+.08*noise2(q*90.));s.shine=0.;
      }else if(kind==${made.slime}){
        s.base*=.7+.5*noise2(q*30.);s.shine=1.;s.rough=.9;
      }else if(kind==${made.drill}){
        float weave=noise2(vec2((at.x+at.z)*420.,(at.y+at.x)*300.)),dirt=blot(at.zy*13.+3.);
        s.base*=.74+.30*weave;
        s.base=mix(s.base,vec3(.12,.085,.055),.80*smoothstep(.50,.76,dirt)+.35*smoothstep(.08,.0,st.y));
        if(st.y>.60&&st.y<.69){float glass=.75+.25*noise2(q*130.);s.base=vec3(.50,.52,.52)*glass*(1.-.4*smoothstep(.5,.7,dirt));
          s.glow=vec3(1.,.97,.90)*lamp.w*smoothstep(.93,.99,dot(-eye,lamp.xyz))*.9*glass/(1.+.004*far*far);}
        s.shine=.03;
      }else if(kind==${made.knit}){
        float col=fract(st.x)-.5,line=fract(st.y+abs(col)*.9),loop=smoothstep(.0,.28,line)*smoothstep(1.,.62,line)*smoothstep(.0,.10,abs(col))*smoothstep(.5,.36,abs(col));
        s.base*=mix(.86,.56+.56*loop,1.-smoothstep(4.,9.,far));s.shine=.0;
      }else if(kind==${made.shell}||kind==${made.ink}){
        float worn=blot(at.xz*17.+at.y*9.),mark=smoothstep(.60,.66,noise2(vec2(at.x*38.+at.y*7.,at.z*150.))*.6+noise2(at.xy*80.)*.4);
        if(kind==${made.ink}){float a=texture2D(ink,st).r;if(a<.3)discard;s.base=mix(s.base,vec3(.045,.045,.055),smoothstep(.3,.6,a)*(1.-.75*mark));}
        s.base*=.72+.40*worn;s.base=mix(s.base,vec3(.17,.12,.08),.55*smoothstep(.58,.76,worn)+.35*mark);
        s.shine=.36-.2*worn;s.rough=.7;
      }
      float ao=mix(.62,1.,smoothstep(-.8,.5,s.n.y));
      // Darker between the ribs and under the chin.
      ao*=1.-.45*smoothstep(.10,.0,length(at.xz-vec2(0.,-.01)))*step(at.y,2.1)*step(1.4,at.y);
      if(kind==${made.steel}||kind==${made.shell}||kind==${made.rubber}){
        // Something has run down over the shoulders and has not dried since.
        float high=smoothstep(1.30,1.86,at.y)*(1.-.6*smoothstep(2.0,2.2,at.y));
        float bent=1.7*noise2(q*11.),film=noise2(vec2(q.x*23.+bent,q.y*2.9))*.42+noise2(vec2(q.x*59.-bent,q.y*8.3))*.30+noise2(q*137.)*.12+noise2(q*4.7+9.)*.34;
        film=high*smoothstep(.66-.13*fract(seed*5.3),.84,film+.10*high);
        s.base=mix(s.base,vec3(.085,.110,.060),.80*film);s.metal*=1.-.9*film;s.shine=mix(s.shine,.95,film);s.rough=mix(s.rough,.93,film);
        s.n=normalize(s.n+film*.30*(vec3(noise2(q*83.),noise2(q*83.+40.),noise2(q*83.+80.))-.5));
        float cover=snowCover(at*1.7+seed*3.,n,${inside?'2.':'.70'});
        s.base=mix(s.base,freshSnow*.96,cover);s.shine*=1.-cover;s.metal*=1.-cover;s.n=normalize(mix(s.n,n,cover*.7));
      }
      vec3 c=lightOf(s,wp,eye,ao)+s.glow;
      ${finish(inside)}
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      gl_FragColor*=self.y;
    }`})

const farMaterial=(uniforms,inside)=>new T.ShaderMaterial({...soft,depthWrite:false,side:T.DoubleSide,uniforms,defines:{OWN_FACE:1,...inside?{INDOORS:1}:{}},
  vertexShader:skeleton+unit(inside)+`
    attribute vec3 to,tint,size;
    attribute vec4 bone;
    attribute vec2 corner;
    attribute float who;
    varying vec3 wp,dye;
    varying vec4 strip,axes,self;
    varying vec2 reach;
    vec3 carried(int i,float bone,vec3 p){int b=int(bone+.5);vec4 q=vec4(p,1.);return vec3(dot(row(i,b,0),q),dot(row(i,b,1),q),dot(row(i,b,2),q));}
    void main(){
      int i=int(who+.5),b=int(bone.x+.5);
      self=state(i);
      if(!worn(self.w,bone.w)){gl_Position=nowhere;return;}
      vec3 A=carried(i,bone.x,position),B=carried(i,bone.y,to);
      vec3 side=normalize(vec3(row(i,b,0).x,row(i,b,1).x,row(i,b,2).x));
      vec2 r=size.xy*mix(size.z,1.,length(cross(side,normalize(cameraPosition-A))));
      vec4 a=viewMatrix*vec4(A,1.),e=viewMatrix*vec4(B,1.);
      vec2 way=e.xy/max(.1,-e.z)-a.xy/max(.1,-a.z);
      float l=length(way);way=l>1e-6?way/l:vec2(0.,1.);
      vec2 over=vec2(way.y,-way.x);
      vec4 v=corner.y<.5?a:e;
      float m=grain(-v.z),own=corner.y<.5?r.x:r.y;
      vec2 wide=max(r,vec2(.60*m));
      float w=corner.y<.5?wide.x:wide.y,o=corner.y*2.-1.,span=l*max(.1,-v.z);
      v.xy+=(over*corner.x+way*o)*(w+m);
      strip=vec4(corner.x*(w+m),corner.y*span+o*(w+m),span,m);
      reach=wide;axes=vec4(over,way);
      dye=tint;self.z=own/w;
      wp=cameraPosition+transpose(mat3(viewMatrix))*v.xyz;
      gl_Position=projectionMatrix*v;
    }`,
  fragmentShader:'vec3 ownFace=vec3(0.,1.,0.);\n'+lightFor(inside)+`
    varying vec3 wp,dye;
    varying vec4 strip,axes,self;
    varying vec2 reach;
    void main(){
      float t=clamp(strip.y,0.,strip.z),r=mix(reach.x,reach.y,t/max(1e-4,strip.z));
      vec2 d=vec2(strip.x,strip.y-t);
      float a=clamp(.5+(r-length(d))/strip.w,0.,1.)*min(1.,self.z)*self.y;
      if(a<.004)discard;
      d/=r;
      vec3 n=normalize(transpose(mat3(viewMatrix))*vec3(axes.xy*d.x+axes.zw*d.y,sqrt(max(.04,1.-dot(d,d))))),eye=normalize(cameraPosition-wp);
      ownFace=n;
      bool snow=dye.r<0.;
      Skin s;s.base=snow?freshSnow*.95:dye*.94;s.n=n;s.shine=snow?0.:.5;s.rough=.55;s.metal=snow||dye.r>dye.b*1.5?0.:.8;s.glow=vec3(0.);s.wet=0.;
      vec3 c=lightOf(s,wp,eye,mix(.66,1.,smoothstep(-.8,.5,n.y)));
      ${finish(inside)}
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      gl_FragColor*=a;
    }`})

// Half of the distance between the lights. From afar they are farther apart.
const apart=d=>max(lens.x,.0048*d)
// Two lights. Their distance never shrinks below a few pixels, otherwise the
// pair would melt into one star. The film pass softens lonely bright pixels and
// smears them as he walks, except where alpha says 254, like on mushrooms.
const eyeMaterial=(uniforms,inside)=>new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ConstantAlphaFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor,blendAlpha:254/255,
  vertexShader:skeleton+unit(inside)+`
    uniform float time;
    varying vec2 q;
    varying vec3 glow;
    varying float m;
    void main(){
      int i=gl_InstanceID/2;float k=float(gl_InstanceID%2)*2.-1.;
      vec4 self=state(i),x=row(i,${HEAD},0),y=row(i,${HEAD},1),z=row(i,${HEAD},2),p=vec4(0.,${lens.y.toFixed(3)},${lens.z.toFixed(3)},1.);
      vec3 mid=vec3(dot(x,p),dot(y,p),dot(z,p)),side=vec3(x.x,y.x,z.x)*${lens.x.toFixed(3)}*k,ahead=normalize(vec3(x.z,y.z,z.z)),eye=cameraPosition-mid;
      float d=length(eye),seed=self.z,lit=self.x;eye/=d;
      m=max(grain(d),d*.0016);
      // Every now and then it blinks. It has seen that people do.
      float lid=smoothstep(.006,.014,abs(fract(time*(.11+.05*fract(seed*7.7))+seed*13.)-.5));
      float unrest=.92+.08*sin(time*(9.+4.*seed)+seed*40.)*sin(time*2.3+seed*9.);
      lit*=lid*unrest*smoothstep(.02,.45,dot(ahead,eye));
      if(lit<.004){gl_Position=nowhere;return;}
      float apart=max(1.,3.*m/${lens.x.toFixed(3)});
      vec3 at=mid+side*apart+eye*.10;
      float wide=max(.085,11.*m);
      q=position.xy*wide;
      vec4 v=viewMatrix*vec4(at,1.);v.xy+=q;
      float veil=${inside?'d*.012+d*d*.00016':'mix(.00016,.00118,smoothstep(5.,44.,d))*d*d'};
      glow=vec3(lit,lit*exp(-veil*.24),wide);
      gl_Position=projectionMatrix*v;
    }`,
  fragmentShader:`
    varying vec2 q;
    varying vec3 glow;
    varying float m;
    void main(){
      float r=length(q),core=max(.0058,.94*m),halo=max(.015,2.6*m);
      float edge=1.-smoothstep(.62,1.,r/glow.z);
      vec3 c=vec3(1.,.87,.64)*2.9*exp(-r*r/(core*core*1.6))+vec3(1.,.66,.33)*(.62*exp(-r/halo)+.034/(1.+r*r/(halo*halo)));
      gl_FragColor=vec4(c*glow.y*edge,1.);
      #include <colorspace_fragment>
      gl_FragColor.a=step(r,max(.012,2.6*m));
    }`})

// VENCA, written with a marker by somebody in gloves.
function label(){
  const c=document.createElement('canvas');c.width=256;c.height=96
  const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,256,96);g.strokeStyle='#fff';g.lineWidth=9.5;g.lineCap=g.lineJoin='round'
  const letters=[[[[.05,.04],[.47,.96],[.93,.0]]],[[[.88,.05],[.13,.10],[.16,.94],[.92,.89]],[[.15,.50],[.74,.46]]],[[[.10,.97],[.13,.04],[.84,.95],[.89,.02]]],[[[.92,.20],[.62,.03],[.25,.13],[.08,.48],[.20,.85],[.56,.98],[.93,.80]]],[[[.02,.98],[.46,.02],[.96,.96]],[[.20,.64],[.80,.61]]]]
  letters.forEach((strokes,i)=>{for(const line of strokes){g.beginPath();line.forEach(([x,y],j)=>g[j?'lineTo':'moveTo'](14+i*47+x*36,18+y*58+i*1.3));g.stroke()}})
  const map=new T.CanvasTexture(c);map.colorSpace=T.NoColorSpace;map.anisotropy=4
  return map
}

// --- The skeleton at work ------------------------------------------------------------
// A bone is three rows of a matrix in the texture. Nothing here makes objects.
// Bone k hangs on bone p and turns about a point of the upright body.
function joint(m,k,p,x,y,z,ry,rx,rz){
  const cy=cos(ry),sy=sin(ry),cx=cos(rx),sx=sin(rx),cz=cos(rz),sz=sin(rz)
  const a=cy*cz+sy*sx*sz,b=sy*sx*cz-cy*sz,c=sy*cx,d=cx*sz,e=cx*cz,f=-sx,g=cy*sx*sz-sy*cz,h=sy*sz+cy*sx*cz,i=cy*cx
  const tx=x-a*x-b*y-c*z,ty=y-d*x-e*y-f*z,tz=z-g*x-h*y-i*z
  for(let r=0;r<3;r++){
    const q=p*12+r*4,o=k*12+r*4,A=m[q],B=m[q+1],C=m[q+2],D=m[q+3]
    m[o]=A*a+B*d+C*g;m[o+1]=A*b+B*e+C*h;m[o+2]=A*c+B*f+C*i;m[o+3]=A*tx+B*ty+C*tz+D
  }
}
// Bone k with its point (x,y,z) at a place in the world, turned like the world.
function plant(m,k,x,y,z,X,Y,Z,ry,rx,rz,s){
  const cy=cos(ry),sy=sin(ry),cx=cos(rx),sx=sin(rx),cz=cos(rz),sz=sin(rz),o=k*12
  m[o]=s*(cy*cz+sy*sx*sz);m[o+1]=s*(sy*sx*cz-cy*sz);m[o+2]=s*sy*cx
  m[o+4]=s*cx*sz;m[o+5]=s*cx*cz;m[o+6]=-s*sx
  m[o+8]=s*(cy*sx*sz-sy*cz);m[o+9]=s*(sy*sz+cy*sx*cz);m[o+10]=s*cy*cx
  m[o+3]=X-m[o]*x-m[o+1]*y-m[o+2]*z;m[o+7]=Y-m[o+4]*x-m[o+5]*y-m[o+6]*z;m[o+11]=Z-m[o+8]*x-m[o+9]*y-m[o+10]*z
}
// A hand that turns from hanging to the palm of a greeting, about the axis
// between its back and its thumb.
function palm(m,k,x,y,X,Y,Z,yaw,t,s){
  const c=cos(t),n=sin(t)*Math.SQRT1_2,h=(1-c)/2,cy=cos(yaw),sy=sin(yaw),o=k*12
  // Rodrigues for (1,0,1)/sqrt 2, then the heading.
  const a=c+h,b=-n,d=h,e=n,f=c,g=-n,i=h,j=n,l=c+h
  m[o]=s*(cy*a+sy*i);m[o+1]=s*(cy*b+sy*j);m[o+2]=s*(cy*d+sy*l)
  m[o+4]=s*e;m[o+5]=s*f;m[o+6]=s*g
  m[o+8]=s*(cy*i-sy*a);m[o+9]=s*(cy*j-sy*b);m[o+10]=s*(cy*l-sy*d)
  m[o+3]=X-m[o]*x-m[o+1]*y;m[o+7]=Y-m[o+4]*x-m[o+5]*y;m[o+11]=Z-m[o+8]*x-m[o+9]*y
}
const px=(m,k,x,y,z)=>m[k*12]*x+m[k*12+1]*y+m[k*12+2]*z+m[k*12+3],py=(m,k,x,y,z)=>m[k*12+4]*x+m[k*12+5]*y+m[k*12+6]*z+m[k*12+7],pz=(m,k,x,y,z)=>m[k*12+8]*x+m[k*12+9]*y+m[k*12+10]*z+m[k*12+11]
// Three pieces between two points. The outer two stay parallel and the middle
// one folds against them, which no knee of ours can do.
function limb(m,k,x,y,hx,hy,hz,ax,ay,az,fx,fy,fz,bend,s){
  let ux=hx-ax,uy=hy-ay,uz=hz-az,l=hypot(ux,uy,uz)||1e-6
  ux/=l;uy/=l;uz/=l
  const P=(y[0]-y[1]+y[2]-y[3])*s,b=(y[1]-y[2])*s,L=clamp(l,P-b+.004,P+b-.0004)
  let sx=uy*fz-uz*fy,sy=uz*fx-ux*fz,sz=ux*fy-uy*fx;l=hypot(sx,sy,sz)||1
  sx/=l;sy/=l;sz/=l
  const wx=sy*uz-sz*uy,wy=sz*ux-sx*uz,wz=sx*uy-sy*ux
  const fold=acos(clamp((L*L-P*P-b*b)/(2*P*b),-1,1)),a=asin(clamp(b*sin(fold)/L,-1,1))
  for(let j=0;j<3;j++){
    const t=(j===1?fold-a:-a)*bend,c=cos(t),n=sin(t),o=(k+j)*12,Y=y[j],long=(Y-y[j+1])*s
    const Yx=ux*c+wx*n,Yy=uy*c+wy*n,Yz=uz*c+wz*n
    m[o]=sx*s;m[o+1]=Yx*s;m[o+2]=(wx*c-ux*n)*s;m[o+3]=hx-(sx*x+Yx*Y)*s
    m[o+4]=sy*s;m[o+5]=Yy*s;m[o+6]=(wy*c-uy*n)*s;m[o+7]=hy-(sy*x+Yy*Y)*s
    m[o+8]=sz*s;m[o+9]=Yz*s;m[o+10]=(wz*c-uz*n)*s;m[o+11]=hz-(sz*x+Yz*Y)*s
    hx-=Yx*long;hy-=Yy*long;hz-=Yz*long
  }
}

// A drive goes from one position to another in one soft move, and then holds it.
class Drive{
  v=0;a=0;b=0;t=1;T=1
  at(v){this.v=this.a=this.b=v;this.t=1}
  to(b,T){this.a=this.v;this.b=b;this.t=0;this.T=T}
  run(dt){
    if(this.t>=1)return false
    this.t=min(1,this.t+dt/this.T);this.v=this.a+(this.b-this.a)*glide(this.t)
    return true
  }
}
// Half of the way for which a foot stays on the ground, and how much lower the
// hips go to reach that far.
const hold=.60,crouch=.27
class Machine{
  x=0;y=0;z=0;stoop=0;light=0;shown=0;moved=true
  body=new Drive();lean=new Drive();arm=new Drive()
  // The head: around, down and to the side. All three axes move together.
  turn=0;nod=0;tilt=0;cock=0;from=[0,0,0];goal=[0,0,0];t=1;T=1
  // Every foot: where it stands, where it goes, between which points of the way.
  feet=[1,-1].map(side=>({side,x:0,y:0,z:0,yaw:0,tip:0,ax:0,ay:0,az:0,bx:0,by:0,bz:0,b:0,lift:0,land:0,walking:false,last:false}))
  way={on:false,x:0,z:0,dx:0,dz:0,long:0,s:0,speed:0,top:0}
  point={x:0,y:0,z:0}
  constructor(i,m,seed,gear,size){Object.assign(this,{i,m,seed,gear,size})}
  get yaw(){return this.body.v}
  // Stand somewhere at once, with both feet together.
  put(x,z,yaw,ground){
    this.x=x;this.z=z;this.y=ground(x,z);this.stoop=this.nod=this.tilt=this.cock=0;this.turn=yaw;this.t=1;this.moved=true
    this.body.at(yaw);this.lean.at(0);this.arm.at(0);this.way.on=false
    for(const f of this.feet){this.stand(f,x,z,ground);f.x=f.bx;f.y=f.by;f.z=f.bz;f.yaw=yaw;f.tip=0;f.walking=false}
    return this
  }
  // The place of a foot beside the other one.
  stand(f,x,z,ground){
    const w=f.side*.128*this.size;f.bx=x+cos(this.yaw)*w;f.bz=z-sin(this.yaw)*w;f.by=ground(f.bx,f.bz)
  }
  // Go somewhere in a straight line. The prints end exactly there.
  walk(x,z,speed,ground){
    const w=this.way,dx=x-this.x,dz=z-this.z,l=hypot(dx,dz)
    if(l<.05)return this
    w.on=true;w.x=this.x;w.z=this.z;w.dx=dx/l;w.dz=dz/l;w.long=l;w.s=w.speed=0;w.top=speed
    const first=l-pace*floor((l-.5)/pace)
    for(let j=0;j<2;j++){
      const f=this.feet[j]
      f.ax=f.x;f.ay=f.y;f.az=f.z;this.next(f,j?first+pace:first,ground);f.lift=j?min(hold,f.b*.5):0
    }
    return this
  }
  next(f,b,ground){
    const w=this.way
    f.b=min(b,w.long);f.last=b>w.long-pace*.5
    if(f.last)this.stand(f,w.x+w.dx*w.long,w.z+w.dz*w.long,ground)
    else{f.bx=w.x+w.dx*f.b;f.bz=w.z+w.dz*f.b;f.by=ground(f.bx,f.bz)}
    f.land=f.last?w.long-.04:max(f.b-hold,.22);f.walking=true
  }
  // One frame of walking, at its own speed or to a given point of the way.
  stride(dt,ground,step,s=-1){
    const w=this.way,left=w.long-w.s
    if(s>=0)w.s=max(w.s,min(w.long,s))
    else{w.speed+=(w.top*min(1,.10+left/(.75+w.top*.22))-w.speed)*min(1,dt*7);w.s=min(w.long,w.s+max(.12,w.speed)*dt)}
    this.x=w.x+w.dx*w.s;this.z=w.z+w.dz*w.s;this.y+=(ground(this.x,this.z)-this.y)*min(1,dt*7);this.moved=true
    this.stoop=min(smooth(w.s,0,.62),smooth(w.long-w.s,0,.80))
    const ahead=w.dx*sin(this.yaw)+w.dz*cos(this.yaw)
    for(const f of this.feet){
      if(!f.walking)continue
      const k=glide((w.s-f.lift)/max(.05,f.land-f.lift)),up=sin(PI*k)
      f.x=f.ax+(f.bx-f.ax)*k;f.z=f.az+(f.bz-f.az)*k;f.y=f.ay+(f.by-f.ay)*k+.17*up*min(1,f.b);f.tip=.42*up*ahead*(1-2*k);f.yaw+=(this.yaw-f.yaw)*k
      if(w.s<f.land-1e-4)continue
      f.x=f.ax=f.bx;f.y=f.ay=f.by;f.z=f.az=f.bz;f.tip=0;f.walking=false
      step(this,f)
      if(!f.last){f.lift=f.b+hold;this.next(f,f.b+2*pace,ground)}
    }
    if(w.s>=w.long){w.on=false;this.stoop=0;this.y=ground(this.x,this.z)}
  }
  // The head finds a point in one short move, waits, and corrects itself again.
  // It never looks away in between and it can turn almost all the way back.
  watch(x,y,z,dt,dead=.05){
    let begun=false
    if(this.t>=1){
      const dx=x-this.x,dz=z-this.z,h=this.y+(lens.y-this.stoop*crouch)*this.size
      const a=clamp(angle(atan2(dx,dz)-this.yaw),-2.7,2.7)-(this.turn-this.yaw),b=clamp(-atan2(y-h,max(.5,hypot(dx,dz))),-.5,.8)-this.nod,c=this.cock-this.tilt
      if(abs(a)<dead&&abs(b)<dead&&abs(c)<.01)return false
      this.from[0]=this.turn;this.from[1]=this.nod;this.from[2]=this.tilt
      this.goal[0]=this.turn+a;this.goal[1]=this.nod+b;this.goal[2]=this.cock
      this.t=0;this.T=clamp(.16+.42*max(abs(a),abs(b),abs(c)*1.6),.18,.85);begun=abs(a)+abs(c)>.10
    }
    this.t=min(1,this.t+dt/this.T)
    const k=glide(this.t),p=this.from,q=this.goal
    this.turn=p[0]+(q[0]-p[0])*k;this.nod=p[1]+(q[1]-p[1])*k;this.tilt=p[2]+(q[2]-p[2])*k;this.moved=true
    return begun
  }
  // Everything above becomes matrices.
  pose(){
    const {m,size:s,x,y,z,yaw}=this,lean=this.lean.v,c=cos(yaw),n=sin(yaw),drop=.042+this.stoop*crouch,bow=.20*this.stoop
    m[0]=s*c;m[1]=0;m[2]=s*n;m[3]=x;m[4]=0;m[5]=s;m[6]=0;m[7]=y-s*drop;m[8]=-s*n;m[9]=0;m[10]=s*c;m[11]=z
    joint(m,CHEST,PELVIS,0,waist,-.03,0,bow,lean);joint(m,NECK,CHEST,0,neck,-.01,(this.turn-yaw)*.45,-.5*bow,-lean*.6)
    plant(m,HEAD,0,skull,-.006,px(m,NECK,0,skull,-.006),py(m,NECK,0,skull,-.006),pz(m,NECK,0,skull,-.006),this.turn,this.nod,this.tilt,s)
    for(let i=0;i<2;i++){
      // Arms hang from the shoulders whatever the chest does, elbows to the back.
      const k=ARM[i],e=i?-1:1,X=e*shoulder.x,Y=shoulder.y,up=i?this.arm.v:0,o=e*(.035+.115*up)*s,d=1.085-1.215*up,h=.045+.345*sin(up*PI*.62)
      const hx=px(m,CHEST,X,Y[0],0),hy=py(m,CHEST,X,Y[0],0),hz=pz(m,CHEST,X,Y[0],0),l=hypot(d,h),w=yaw-e*.6*(1-up)
      const ax=hx+c*o+n*h*s,ay=hy-d*s,az=hz-n*o+c*h*s
      limb(m,k,X,Y,hx,hy,hz,ax,ay,az,sin(w)*d/l,h/l,cos(w)*d/l,-1,s)
      if(up>0)palm(m,k+3,X,Y[3],px(m,k+2,X,Y[3],0),py(m,k+2,X,Y[3],0),pz(m,k+2,X,Y[3],0),yaw+.35*e*(1-up),-PI*up,s)
      else joint(m,k+3,k+2,X,Y[3],0,.35*e,0,0)
      joint(m,k+4,k+3,X,Y[4],0,0,0,-e*.30*(1-up));joint(m,k+5,k+4,X,Y[5],0,0,0,-e*(.42-.36*up))
    }
    for(let i=0;i<2;i++){
      const f=this.feet[i],k=LEG[i],X=f.side*hip.x,Y=hip.y,ay=f.y+Y[3]*s,w=yaw+f.side*.5*(1-this.stoop)
      limb(m,k,X,Y,px(m,PELVIS,X,Y[0],0),py(m,PELVIS,X,Y[0],0),pz(m,PELVIS,X,Y[0],0),f.x,ay,f.z,sin(w),0,cos(w),1,s)
      plant(m,k+3,X,Y[3],0,f.x,ay,f.z,f.yaw,f.tip,0,s)
    }
    this.light>0||(this.light=0)
    const o=BONES*12
    m[o]=this.light;m[o+1]=this.shown;m[o+2]=this.seed;m[o+3]=this.gear
    this.moved=false
  }
  // Where the lights are, for sounds.
  get spot(){const p=this.point;p.x=this.x;p.y=this.y+lens.y;p.z=this.z;return p}
}

// A number of them in one scene: three draws, however many there are.
let shapes
function company(uniforms,gears,rnd,inside=false){
  shapes??={near:figure(),far:outline(),users:0};shapes.users++
  const count=gears.length,wide=BONES*3+1,data=new Float32Array(wide*4*count),map=new T.DataTexture(data,wide,count,T.RGBAFormat,T.FloatType)
  const ink=label(),own={...uniforms,bones:{value:map},ink:{value:ink},pixel:{value:1/600}}
  const root=new T.Group(),list=gears.map((gear,i)=>new Machine(i,data.subarray(i*wide*4,(i+1)*wide*4),rnd(),gear,.965+.07*rnd()))
  function crowd(shape,material,order){
    const g=new T.InstancedBufferGeometry(),who=new T.InstancedBufferAttribute(new Float32Array(count),1)
    g.index=shape.index;for(const name in shape.attributes)g.setAttribute(name,shape.attributes[name])
    who.setUsage(T.DynamicDrawUsage);g.setAttribute('who',who);g.instanceCount=1
    const mesh=new T.Mesh(g,material)
    mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.raycast=()=>{};mesh.renderOrder=order;root.add(mesh)
    return {mesh,who,g,n:0}
  }
  const near=crowd(shapes.near,nearMaterial(own,inside),1),far=crowd(shapes.far,farMaterial(own,inside),1)
  const square=new T.BufferGeometry();square.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));square.setIndex([0,1,2,0,2,3])
  const lights=crowd(square,eyeMaterial(own,inside),2);lights.g.instanceCount=2*count
  const add=(set,i)=>{if(set.who.array[set.n]!==i){set.who.array[set.n]=i;set.who.needsUpdate=true}set.n++}
  return {
    root,list,
    // Choose the detail and send the bones that have changed.
    draw(x,z,pixel){
      near.n=far.n=0
      let lit=false,fresh=false
      for(const r of list){
        const alive=r.light>0||r.shown>0
        if(r.moved&&(alive||r.alive)){r.pose();fresh=true}
        r.alive=alive;lit||=r.light>0
        if(r.shown<=0)continue
        const size=hypot(r.x-x,r.z-z)*pixel;r.close=size<(r.close?.0235:.0215);add(r.close?near:far,r.i)
      }
      near.mesh.visible=near.n>0;near.g.instanceCount=near.n;far.mesh.visible=far.n>0;far.g.instanceCount=far.n
      lights.mesh.visible=lit;root.visible=lit||near.n+far.n>0;own.pixel.value=pixel
      if(fresh)map.needsUpdate=true
    },
    dispose(){
      for(const {g,mesh} of [near,far,lights]){g.dispose();mesh.material.dispose()}
      map.dispose();ink.dispose();root.removeFromParent()
      if(!--shapes.users)shapes=null
    }
  }
}

// Whether both lights of a robot can really be seen from here. Twigs and ridges
// are in no list of obstacles, so two points of a few pixels are drawn without
// a colour. The graphics card says some frames later if anything was left.
function witness(parent){
  const g=new T.PlaneGeometry(2,2),list=[0,1].map(()=>{
    const mesh=new T.Mesh(g,new T.ShaderMaterial({colorWrite:false,depthWrite:false,transparent:true,
      vertexShader:'void main(){vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.);v.xy-=position.xy*v.z*.0016;gl_Position=projectionMatrix*v;}',fragmentShader:'void main(){gl_FragColor=vec4(0.);}'}))
    const q={mesh,query:null,asked:false,open:false,seen:false,done:false}
    mesh.onBeforeRender=renderer=>{
      gl??=renderer.getContext()
      if(!q.asked||q.open)return
      q.query??=gl.createQuery();gl.beginQuery(gl.ANY_SAMPLES_PASSED,q.query);q.open=true
    }
    mesh.onAfterRender=()=>{if(q.open){gl.endQuery(gl.ANY_SAMPLES_PASSED);q.open=q.asked=false;q.sent=true}}
    mesh.frustumCulled=false;mesh.raycast=()=>{};mesh.renderOrder=3;mesh.visible=false;parent.add(mesh)
    return q
  })
  let gl=null,who=null,age=0
  return {
    get who(){return who},
    ask(r,eye){
      who=r;age=0
      list.forEach((q,i)=>{
        const {m}=r,e=i*2-1,x=px(m,HEAD,0,lens.y,lens.z),y=py(m,HEAD,0,lens.y,lens.z),z=pz(m,HEAD,0,lens.y,lens.z),d=hypot(eye.x-x,eye.y-y,eye.z-z)
        const w=e*apart(d),k=.12/d
        q.mesh.position.set(x+m[HEAD*12]*w+(eye.x-x)*k,y+m[HEAD*12+4]*w+(eye.y-y)*k,z+m[HEAD*12+8]*w+(eye.z-z)*k)
        q.mesh.visible=q.asked=true;q.sent=q.done=false
      })
    },
    // 1 when both are visible, 0 when not, -1 as long as nobody knows.
    answer(){
      if(++age>20){this.stop();return 1}
      for(const q of list)if(!q.done){
        if(!q.sent||!gl.getQueryParameter(q.query,gl.QUERY_RESULT_AVAILABLE))return -1
        q.done=true;q.seen=!!gl.getQueryParameter(q.query,gl.QUERY_RESULT)
      }
      this.stop()
      return list[0].seen&&list[1].seen?1:0
    },
    stop(){who=null;for(const q of list)q.mesh.visible=q.asked=false},
    dispose(){for(const q of list){q.mesh.removeFromParent();q.mesh.material.dispose();if(q.query)gl.deleteQuery(q.query)}g.dispose()}
  }
}

// --- What they do in the forest ---------------------------------------------------------
// Nobody ever reaches one. Every robot is in one of these states:
//   away   nowhere, waiting for a place
//   test   placed, but nobody knows yet if he could see it
//   here   behind a trunk with its lights on
//   near   beside a trunk just behind his back, until he turns around
//   pass   from one trunk to another without lights
//   dark   the lights are out and it withdraws
//   show, come, ring   for the story
export function robots(E){
  const {uniforms,ground,woods,world,barriers}=E,rnd=random(world.seed+9177),{trees}=world
  const troupe=company(uniforms,[HELMET|LOAD,SLEEVE|LOAD|DRIPS,SCARF|LOAD,DRIPS|LOAD,LOAD,0,DRIPS,LOAD,LOAD|DRIPS,0,LOAD,DRIPS|LOAD],rnd),{root,list}=troupe,COUNT=list.length
  E.root.add(root);root.visible=false
  const eyes=[0,1,2].map(()=>witness(E.root)),posts=trees.filter(t=>t.r>=.12&&hypot(t.x,t.z)<60),ears=[]
  for(const r of list)Object.assign(r,{mode:'away',wait:0,age:0,glow:0,seen:0,rise:3,fall:9,tree:null,side:1,clear:false,stared:0,shy:17,mood:3+9*rnd(),steady:0,lamp:0,shock:false,asked:false,heed:0,grow:5,barrier:{x:0,z:0,r:.80,gone:true}})
  for(const r of list)barriers.push(r.barrier)
  let on=false,busy=false,p=E.player,half=.86,time=0,still=0,lastX=0,lastZ=0,turn=0,round_=0,crowd=9,scene=null
  const waits={near:40,pass:16,call:9,answer:0,crowd:30,servo:0,front:3},spot={x:0,z:0,d:0}
  const tell=(kind,r)=>{for(const fn of ears)fn(kind,r.spot)}
  // How far from the middle of his view something is.
  const aside=(x,z)=>abs(angle(atan2(x-p.x,p.z-z)-p.yaw))
  const gap=r=>hypot(r.x-p.x,r.z-p.z)
  const mark=(r,f)=>E.tracks.stamp(f.x,f.z,r.yaw,'star',1,f.side)
  const landed=(r,f)=>{mark(r,f);if(r.mode!=='come'||r.i%3===0)tell('step',r)}

  function open(x,z,space){
    for(const o of woods.near(x,z))if(!o.gone&&hypot(o.x-x,o.z-z)<(o.r||.14)+space)return false
    return true
  }
  const allowed=(x,z,space=.28)=>hypot(x,z)<59&&!built(x,z,1.2)&&open(x,z,space)
  function lane(x,z,dx,dz,l){
    for(let s=.4;s<l;s+=.4)if(!open(x+dx*s,z+dz*s,s<1.3?.16:.26)||built(x+dx*s,z+dz*s,.8))return false
    return hypot(x+dx*l,z+dz*l)<59.5&&open(x+dx*l,z+dz*l,.24)
  }
  // Whether no trunk stands between his eyes and a point.
  function sight(X,Z,skip){
    const dx=X-p.x,dz=Z-p.z,l=dx*dx+dz*dz
    for(const t of trees){
      if(t===skip||t.gone)continue
      const k=((t.x-p.x)*dx+(t.z-p.z)*dz)/l
      if(k<.01||k>.99)continue
      const a=p.x+dx*k-t.x,b=p.z+dz*k-t.z
      if(a*a+b*b<(t.r+.06)*(t.r+.06))return false
    }
    return true
  }
  // Behind a trunk as he sees it, a little to one side.
  function hideout(t,side){
    const dx=t.x-p.x,dz=t.z-p.z,d=hypot(dx,dz),x=dx/d,z=dz/d,a=t.r+.36,b=side*(t.r*.55+.03)
    spot.x=t.x+x*a+z*b;spot.z=t.z+z*a-x*b;spot.d=d+a
    return allowed(spot.x,spot.z)&&pathDist(spot.x,spot.z)>1.6
  }
  // How far the head has to go sideways so that both lights look past the trunk.
  function peek(r){
    const t=r.tree,dx=t.x-p.x,dz=t.z-p.z,d=hypot(dx,dz)||1
    return t.r+.05+apart(d)-((r.x-p.x)*dz-(r.z-p.z)*dx)/d*r.side
  }
  function bend(r,more){
    const dx=r.tree.x-p.x,dz=r.tree.z-p.z,d=hypot(dx,dz)||1,face=(dz*cos(r.yaw)+dx*sin(r.yaw))/d*r.side
    return -asin(clamp(more,0,.36)/(.85*r.size*max(.5,abs(face))))*sign(face||1)
  }
  const lonely=(r,x,z,wide)=>{
    const a=atan2(x-p.x,p.z-z)
    for(const q of list)if(q!==r&&q.mode!=='away'&&(hypot(q.x-x,q.z-z)<5||abs(angle(atan2(q.x-p.x,p.z-q.z)-a))<wide))return false
    return true
  }
  function settle(r,x,z,mode){
    r.put(x,z,atan2(p.x-x,p.z-z),ground);r.mode=mode;r.age=r.stared=r.steady=r.shown=r.light=0;r.clear=true;r.glow=r.seen=mode==='test'?0:1
    if(mode!=='test')for(const f of r.feet)mark(r,f)
  }
  // A few trunks are tried every frame until one is right. In front of him only
  // far away, never in the middle, and the lights open slowly.
  function seek(r,lo,hi,ahead){
    for(let n=0;n<(ahead?26:9);n++){
      const t=posts[floor(rnd()*posts.length)],d=hypot(t.x-p.x,t.z-p.z)
      if(t.gone||d<lo||d>hi)continue
      const off=aside(t.x,t.z)
      if(ahead?off>half-.05||off<min(.28,half*.45):off<half+.10)continue
      if(!lonely(r,t.x,t.z,ahead?.13:.30))continue
      const side=rnd()<.5?1:-1
      if(!hideout(t,side)||!sight(spot.x,spot.z,t))continue
      settle(r,spot.x,spot.z,ahead?'test':'here');r.tree=t;r.side=side;r.lean.at(bend(r,peek(r)));r.turn=r.yaw;r.nod=-atan2(p.y-r.y-lens.y*r.size,d);r.pose()
      r.shy=16.6+2.4*rnd();r.rise=ahead?still>8?.28:.45:1.6
      return true
    }
    return false
  }
  // The lights go out and something dark steps back in a straight line.
  function dark(r,flash=false){
    if(r.mode==='dark')return
    r.mode='dark';r.age=flash?-.17:0;r.glow=flash?3.4:0;r.rise=60;r.fall=flash?28:14;r.wait=.4+1.8*rnd()
    if(!flash)tell('off',r)
  }
  function withdraw(r,steps=3,speed=3.3){
    const a=atan2(r.x-p.x,r.z-p.z)
    for(let n=steps;n>0;n--)for(const turn of [0,.35,-.35,.7,-.7,1.05,-1.05]){
      const x=sin(a+turn),z=cos(a+turn),l=n*pace
      if(lane(r.x,r.z,x,z,l)){r.walk(r.x+x*l,r.z+z*l,speed,ground);return true}
    }
    return false
  }
  const vanish=(r,wait=1)=>{r.mode='away';r.light=r.glow=r.shown=r.seen=r.lamp=r.heed=0;r.grow=5;r.wait=wait;r.moved=true;r.way.on=false;r.barrier.gone=true}

  // Everything that moves softly, for every robot that is somewhere.
  function live(r,dt){
    r.age+=dt
    const light=r.light,shown=r.shown
    r.light+=clamp(r.glow-light,-r.fall*dt,r.rise*dt);r.shown+=clamp(r.seen-shown,-2.2*dt,r.grow*dt)
    if(light!==r.light||shown!==r.shown)r.moved=true
    if(r.body.run(dt))r.moved=true
    if(r.lean.run(dt))r.moved=true
    if(r.arm.run(dt))r.moved=true
    if(r.way.on&&r.mode!=='come')r.stride(dt,ground,landed)
    if(light<=0&&shown<=0||(r.heed-=dt)>0)return
    // Now and then it holds its head like a dog that listens.
    if(r.mode!=='ring'&&(r.mood-=dt)<0){r.cock=r.cock?0:(rnd()<.5?-1:1)*(.30+.12*rnd());r.mood=r.cock?1.6+3*rnd():9+16*rnd()}
    if(r.watch(p.x,p.y,p.z,dt,r.mode==='ring'?.03:.05)&&r.light>.3&&(waits.servo<0||r.mode==='ring')){waits.servo=r.mode==='ring'?1.5:4+3*rnd();tell('servo',r)}
  }

  function dusk(dt){
    if((waits.crowd-=dt)<0){waits.crowd=25+30*rnd();crowd=8+floor(rnd()*4)}
    const want=still>22?COUNT:still>9?max(11,crowd):crowd,company=still>22?6:still>9?4:3
    let there=0,seen=0,spare=null
    for(const r of list){
      const off=aside(r.x,r.z)
      if(r.mode==='away'){if(r.wait<0&&!r.shock)spare=r;continue}
      if(r.mode!=='dark')there++
      if(r.mode==='test')seen++
      if(r.mode==='here'){if(off<half-.04)seen+=r.clear;else if(!spare&&off>half+.35&&r.age>4)spare=r}
    }
    // He is never without company: if nobody is in front of him, somebody comes.
    if((waits.front-=dt)<0&&seen<company&&spare)seek(spare,22,37,true)
    for(const w of eyes){
      const q=w.who
      if(q){
        const yes=w.answer()
        if(yes<0)continue
        q.asked=false
        if(q.mode==='test'){if(yes){q.mode='here';q.age=0;q.glow=q.seen=1;for(const f of q.feet)mark(q,f);waits.front=.5+1.7*rnd()}else vanish(q,0)}
        else if(q.mode==='here')q.clear=!!yes
      }
      // Those who wait for an answer first, then everybody in his view in turn.
      let next=null
      for(const r of list)if(r.mode==='test'&&!r.asked)next=r
      for(let i=0;i<COUNT&&!next;i++){const r=list[round_=(round_+1)%COUNT];if(r.mode==='here'&&!r.asked&&r.age>.5&&r.lean.t>=1&&aside(r.x,r.z)<half-.06)next=r}
      if(next){next.asked=true;w.ask(next,p)}
    }
    // One of them looks for a place, another one makes sure that he can see it.
    turn=(turn+1)%COUNT
    const r=list[turn]
    if(r.mode==='away'&&r.wait<0&&there<want)seek(r,r.shock?27:22,42,false)&&(r.shock=false)
    else if(r.mode==='here'&&aside(r.x,r.z)>half)r.clear=sight(r.x,r.z,r.tree)
    for(const r of list){
      const d=gap(r),off=aside(r.x,r.z)
      if(r.mode==='away')r.wait-=dt
      else if(r.mode==='here'){
        r.steady=r.clear?0:r.steady+dt
        r.stared=max(0,r.stared+(off<.085&&r.clear&&r.light>.35?dt:-.6*dt))
        if(d<r.shy||r.stared>2.1){r.shock=true;dark(r)}
        else if((r.lamp=E.lampOn&&off<.25&&r.clear?r.lamp+dt:0)>.05+.4*r.seed&&r.light>.2){r.shock=true;dark(r,true)}
        else if(d>46||r.steady>2.5){r.glow=0;r.fall=2.5;if(r.light<=0)vanish(r,.4+rnd())}
        else if(r.age>1.2&&r.lean.t>=1){
          // He has moved, so it needs another way to look past its trunk.
          const more=peek(r),lean=bend(r,more)
          if(more>.36||more<-.30){if(off<half&&r.glow>0)tell('off',r);r.glow=0;r.fall=6;if(r.light<=0)vanish(r,.5+rnd())}
          else if(abs(lean-r.lean.v)>.07){r.lean.to(lean,.55);r.age=0}
          else if(abs(r.turn-r.yaw)>1&&r.t>=1)r.body.to(r.turn,1.1)
        }
      }else if(r.mode==='near')beside(r,d,off,dt)
      else if(r.mode==='pass'){
        if(r.age>.25&&!r.way.on&&!r.steady){r.steady=1;r.walk(r.toX,r.toZ,2.3,ground)}
        else if(r.steady&&!r.way.on){r.mode='here';r.age=-1-rnd();r.steady=0;r.body.to(r.yaw+angle(atan2(p.x-r.x,p.z-r.z)-r.yaw),.8);r.lean.to(bend(r,peek(r)),.8);r.glow=1;r.rise=.8}
        if(d<r.shy-1)r.shock=true,r.way.on=false,dark(r)
      }else if(r.mode==='dark')fade(r)
    }
    if((waits.near-=dt)<0)lurk()
    if((waits.pass-=dt)<0)cross()
    if((waits.call-=dt)<0){waits.call=14+13*rnd();waits.answer=1.4+1.8*rnd();voice()}
    if(waits.answer>0&&(waits.answer-=dt)<=0)voice()
  }
  function fade(r){
    if(r.age>0&&r.glow>0){r.glow=0;tell('off',r)}
    if(r.age>.14&&r.seen){r.seen=0;withdraw(r)}
    if(r.shown<=0&&!r.way.on)vanish(r,r.wait)
  }
  function voice(){
    const r=list[floor(rnd()*COUNT)]
    if(r.mode==='here'&&r.light>.5)tell('call',r)
  }
  // Behind his back, beside a trunk, as close as a conversation in a big room.
  function lurk(){
    let r=null
    for(const q of list)if(q.mode==='away'||q.mode==='here'&&aside(q.x,q.z)>half+.2){r=q;if(q.mode==='away')break}
    waits.near=.1
    if(!r)return
    for(let n=0;n<9;n++){
      const t=posts[floor(rnd()*posts.length)],dx=t.x-p.x,dz=t.z-p.z,d=hypot(dx,dz)
      if(t.gone||d<8||d>11.5||aside(t.x,t.z)<max(1.8,half+.5))continue
      const side=rnd()<.5?1:-1,o=side*(t.r+.36),x=t.x+dz/d*o+dx/d*.12,z=t.z-dx/d*o+dz/d*.12
      if(!allowed(x,z)||!sight(x,z,t))continue
      settle(r,x,z,'near');r.tree=t;r.glow=1;r.rise=9;r.shown=1;waits.near=1e9
      return
    }
  }
  function beside(r,d,off,dt){
    if(off<half-.06){r.stared+=dt;if(r.stared>.85||d<6.5||E.lampOn&&off<.25&&r.stared>.25){r.shock=true;dark(r,E.lampOn&&off<.25);waits.near=35+25*rnd()}}
    else if(off>half+.25){
      if(r.steady===0&&r.age>1.3){r.steady=1;tell('servo',r)}
      if(r.age>19||d>13.5||d<6){vanish(r);waits.near=r.age>19?8+6*rnd():.6}
    }
  }
  // A silhouette for a second: from one trunk to the next.
  function cross(){
    waits.pass=2
    for(const r of list){
      const off=aside(r.x,r.z),d=gap(r)
      if(r.mode!=='here'||r.age<2||!r.clear||off<.14||off>half-.08||d<20||d>36)continue
      for(const t of posts){
        const l=hypot(t.x-r.x,t.z-r.z),side=rnd()<.5?1:-1
        if(t===r.tree||t.gone||l<2.6||l>8||!hideout(t,side))continue
        const dx=spot.x-r.x,dz=spot.z-r.z,m=hypot(dx,dz)
        if(abs(dx*(r.x-p.x)+dz*(r.z-p.z))/(m*d)>.6||abs(spot.d-d)>5||spot.d<20||!lane(r.x,r.z,dx/m,dz/m,m)||!sight((r.x+spot.x)/2,(r.z+spot.z)/2,t))continue
        r.mode='pass';r.age=r.steady=0;r.toX=spot.x;r.toZ=spot.z;r.tree=t;r.side=side
        r.glow=0;r.fall=9;r.lean.to(0,.4);r.body.to(r.yaw+angle(atan2(dx,dz)-r.yaw),.45);tell('off',r);waits.pass=18+12*rnd()
        return
      }
    }
  }

  // --- For the story
  // All of them walk to the same beat and set down their feet together, one
  // step in .95 s, and the last step of everybody is the same one.
  const beat=.95,pull=1.3,speed=pace/beat,left=t=>t<=0?0:t<pull?speed*t*t/(2*pull):speed*(t-pull/2)
  function plan(r){
    const {x,z,yaw,t,T}=scene,a=yaw+r.i*TAU/COUNT,most=min(8,floor(left(T-t-1.4)/pace))
    vanish(r)
    for(const [da,R] of [[0,3.4],[.09,3.4],[-.09,3.4],[0,3.75],[0,3.1],[.14,3.7],[-.14,3.7],[.17,3.2],[-.17,3.2]]){
      const X=x+sin(a+da)*R,Z=z-cos(a+da)*R
      if(!open(X,Z,.20))continue
      for(let n=most;n>1;n--)for(const turn of [0,.18,-.18,.36,-.36,.54,-.54,.75,-.75]){
        const dx=sin(a+da+turn),dz=-cos(a+da+turn),l=n*pace
        if(!lane(X,Z,dx,dz,l))continue
        r.put(X+dx*l,Z+dz*l,atan2(-dx,-dz),ground);r.walk(X,Z,speed,ground)
        r.mode='come';r.age=0;r.steps=n;r.wait=.5+.9*rnd();r.rise=2.5;r.grow=.75;r.shy=0
        for(const f of r.feet)mark(r,f)
        return
      }
    }
  }
  function march(r,dt){
    const w=r.way,rest=scene.T-scene.t,from=r.steps*beat+pull/2+.35,to=(r.steps-1)*beat+pull/2
    if((r.wait-=dt)<0&&r.glow<1)r.glow=1
    if(rest>from||!w.on)return
    const u=(from-rest)/(from-to),s=u<1?pace*u*u*(3-2*u)+speed*(from-to)*u*u*(u-1):w.long-left(rest)
    r.seen=1
    r.stride(dt,ground,landed,rest<=0?w.long:s)
    const b=r.barrier;b.x=r.x;b.z=r.z;b.gone=false
  }
  function act(dt){
    const t=scene.t+=dt
    if(scene.leave){
      // One pair after the other, the helmet at the very end.
      while(scene.next<scene.order.length&&t>=scene.T*(scene.next+.3)/scene.order.length){
        const r=scene.order[scene.next++]
        r.barrier.gone=true;r.arm.to(0,.7);r.cock=0;r.mode='dark';r.age=.2;r.glow=r.seen=0;r.fall=14;r.wait=1e9;tell('off',r);withdraw(r,5,2.4)
      }
      for(const r of list)if(r.mode==='dark'&&r.shown<=0&&r.light<=0&&!r.way.on)vanish(r)
      if(scene.next>=scene.order.length&&list.every(r=>r.mode==='away')){on=!!scene.stay;scene=null}
      return
    }
    // First every light in the forest goes out, then they are all around him.
    if(t>1&&scene.next<COUNT)plan(list[scene.next++])
    let here=0
    for(const r of list){
      if(r.mode==='come'){march(r,dt);if(!r.way.on&&scene.t>=scene.T)r.mode='ring'}
      if(r.mode==='ring')here++
    }
    if(!here)return
    // One of them has seen how people greet each other.
    const after=t-scene.T,wave=list[0]
    if(after>1.6&&!scene.waved&&wave.mode==='ring'){scene.waved=true;wave.arm.to(1,2.6);tell('servo',wave)}
    // One tilts its head. A moment later the others do the same.
    const k=after<6?-1:(after-6)%12,lead=5
    for(const r of list)if(r.mode==='ring')r.cock=k>(r.i===lead?0:1.1)&&k<(r.i===lead?6:4.6+.25*r.i)?.34:0
  }
  const hide=()=>{for(const r of list){vanish(r,1.5+7*rnd());r.alive=r.asked=false}for(const w of eyes)w.stop();root.visible=busy=false}

  return {
    root,
    get on(){return on},
    set on(v){
      if(scene?.leave)scene.stay=v
      if(v===on)return
      on=v
      if(v){for(const r of list)if(r.mode==='away')r.wait=1.5+8*rnd();waits.near=38;waits.pass=14;waits.call=8;waits.front=2.5;still=0}
      else if(!scene)hide()
    },
    step(player,dt){
      if(!on&&!busy)return
      p=player
      if(E.bunker?.inside){if(root.visible)hide();return}
      const {fov,aspect}=E.camera
      half=atan(tan(fov*PI/360)*aspect);waits.servo-=dt
      still=hypot(p.x-lastX,p.z-lastZ)<.25*dt?still+dt:0;lastX=p.x;lastZ=p.z
      if(scene)act(dt)
      else if(on)dusk(dt)
      busy=!!scene
      for(const r of list){
        if(r.mode==='away')continue
        if(r.mode==='show'){
          if(aside(r.x,r.z)<.12&&sight(r.x,r.z))r.stared+=dt
          if(r.age>r.wait||r.stared>1.3||gap(r)<8){r.shock=true;dark(r)}
        }
        else if(r.mode==='dark'&&!on&&!scene)fade(r)
        busy=true;live(r,dt)
      }
      troupe.draw(p.x,p.z,1/(E.pixels?.()||600))
    },
    // They come out of the dark from all sides and stand around a point.
    gather(point=p,seconds=12){
      scene={x:point.x,z:point.z,yaw:p.yaw,t:0,T:max(5,seconds),next:0};busy=true
      for(const r of list)if(r.mode!=='away'){r.mode='dark';r.glow=r.seen=0;r.fall=14;r.way.on=false;tell('off',r)}
    },
    leave(seconds=6){
      const order=list.filter(r=>r.mode!=='away').sort((a,b)=>(a.i===0)-(b.i===0)||a.seed-b.seed)
      scene={leave:true,order,t:0,T:seconds,next:0};busy=true
    },
    // One of them for a moment. It notices that it has been seen.
    glimpse(x,z,yaw,seconds=1.8,who=-1){
      const r=list[who]||list.find(q=>q.i>2&&q.mode==='away')||list[5]
      r.put(x,z,yaw,ground);for(const f of r.feet)mark(r,f)
      Object.assign(r,{mode:'show',age:0,stared:0,wait:seconds,heed:seconds*.4,glow:1,rise:4,seen:1,grow:5,shown:0,light:0});busy=true
    },
    onEvent(fn){ears.push(fn)},
    // The meshes hang in the scene all the time, so the loading compiles them.
    warm(){return [root]},
    dispose(){for(const r of list){const i=barriers.indexOf(r.barrier);if(i>=0)barriers.splice(i,1)}for(const w of eyes)w.dispose();troupe.dispose()}
  }
}

// --- One of them under the ground ---------------------------------------------------------
// Everything in the axes of the hall: u across, v along, heights like there.
export function hallRobot(hall){
  let uniforms
  hall.scene.traverse(o=>{if(o.material?.uniforms?.strips)uniforms??=o.material.uniforms})
  const {root,list:[r],draw,dispose}=company(uniforms,[DRIPS],random(77),true),ears=[]
  hall.scene.add(root);root.visible=false
  let level=null,glow=1,here=false
  const ground=(u,v)=>level??hall.ground(u,v),tell=(kind)=>{for(const fn of ears)fn(kind,r.spot)}
  return {
    root,
    get at(){return r},get walking(){return r.way.on},
    show(u,v,yaw=0,y=null){level=y;r.put(u,v,yaw,ground);r.shown=1;r.light=0;glow=1;here=true;return this},
    walk(u,v,speed=1.6){r.body.to(r.yaw+angle(atan2(u-r.x,v-r.z)-r.yaw),.5);r.walk(u,v,speed,ground);return this},
    // Lights out first, the figure follows.
    hide(){glow=0;tell('off')},
    update(dt,look){
      if(!here)return
      const light=r.light
      r.light+=clamp(glow-light,-12*dt,3*dt)
      if(!glow&&r.light<=0){r.shown-=1.6*dt;r.moved=true;if(r.shown<=0){r.shown=0;here=root.visible=r.way.on=false;return}}
      if(light!==r.light||r.body.run(dt))r.moved=true
      if(r.way.on)r.stride(dt,ground,()=>tell('step'))
      if(look&&r.watch(look.u,look.y,look.v,dt))tell('servo')
      draw(look?.u||0,look?.v||0,uniforms.texel.value*.75)
    },
    onEvent(fn){ears.push(fn)},dispose
  }
}
