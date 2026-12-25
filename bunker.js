import * as T from './vendor/three.module.min.js'
import {elevation} from './ecology.js'
import {fromSite,gate,groundwork,inflow,outflow,plan,reader,slope,stacks,toSite,vents} from './gate.js'
import {cabin,cage,wicket} from './lift.js'
import {Works,needles,plantMaterial,stuff} from './plant.js'
import {billows,jets,smokeSheet} from './smoke.js'
import {mobile} from './mobile.js'
import {loopAt,prepareClips} from './audio.js'

// The way into K.L.I.D.: a ramp between concrete walls, a door for lorries,
// shafts that smoke day and night and pipes under far too much pressure.
// Everything is measured from the threshold: u along the wall, y up, v out.
const {PI,sin,cos,min,max,abs,hypot,atan2,random,exp,sign}=Math,TAU=2*PI
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const clamp=(v,l,h)=>max(l,min(h,v)),smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const grey=[.47,.468,.455],pale=[.53,.525,.51],dark=[.34,.34,.335],yellow=[.80,.60,.07],red=[.62,.07,.05],blue=[.13,.27,.40],zinc=[.72,.73,.745],black=[.045,.046,.05],soot=[.07,.068,.066]
export const dials=[]

export async function entrance(E){
  const {scene,uniforms}=E,work=groundwork(elevation),map=await smokeSheet()
  const root=new T.Group();root.position.set(gate.x,work.floor,gate.z);root.rotation.y=gate.yaw;root.updateMatrixWorld(true)
  E.root.add(root)
  const world=(u,y,v)=>V(u,y,v).applyMatrix4(root.matrixWorld)
  const soil=(u,v)=>{const p=fromSite(u,v);return E.ground(p.x,p.z)-work.floor}
  const g=new Works(),deep=plan.depth,{half,door,ramp,front,thick}=plan,crown=u=>work.top(u)-work.floor
  const hand=needles(uniforms,16)
  dials.length=0
  // A gauge on a short stand pipe. n is where it looks.
  function gauge(c,n,r,kind,feed){
    const right=V(0,1,0).cross(n).normalize(),up=n.clone().cross(right)
    g.tube([c.clone().addScaledVector(n,-.055*r/.16),c.clone().addScaledVector(n,.012)],r*1.12,26,[.16,.165,.17],stuff.paint,[1,1])
    g.sign(kind,c.clone().addScaledVector(n,.014),right,up,2*r,2*r,[.9,.9,.86])
    g.tube(Array.from({length:27},(_,j)=>c.clone().addScaledVector(n,.016).addScaledVector(right,r*1.08*cos(j/26*TAU)).addScaledVector(up,r*1.08*sin(j/26*TAU))),r*.10,7,[.62,.60,.52],stuff.steel,[1,1],false)
    hand.add(dials.length,c.clone().addScaledVector(n,.012),n,r)
    dials.push({c,n,r,kind,feed,value:0,speed:0})
  }

  // --- Walls ---------------------------------------------------------------
  const strip=(from,to,step)=>{const n=max(1,Math.ceil((to-from)/step));return Array.from({length:n+1},(_,i)=>from+(to-from)*i/n)}
  for(const [a,b,over] of [[-front,-door.half,0],[-door.half,door.half,1],[door.half,front,0]]){
    const us=strip(a,b,.55)
    for(let i=1;i<us.length;i++){
      const [p,q]=[us[i-1],us[i]],low=u=>over?door.high:abs(u)<half+.3?-.25:min(soil(u,.35),crown(u))-.7
      g.face(V(p,low(p),0),V(q,low(q),0),V(q,max(low(q),crown(q)),0),V(p,max(low(p),crown(p)),0),grey,stuff.concrete)
      // Coping with a drip edge.
      const e=(u,y,v)=>V(u,max(low(u),crown(u))+y,v)
      for(const [y0,v0,y1,v1] of [[-.03,.13,.17,.13],[.17,.13,.17,-thick-.12],[-.03,0,-.03,.13],[.17,-thick-.12,-.4,-thick-.12]])
        g.face(e(p,y0,v0),e(q,y0,v0),e(q,y1,v1),e(p,y1,v1),pale,stuff.concrete)
    }
  }
  // Snow on the crown. Above the shafts it is thinner, there the warmth licks it.
  {
    const us=strip(-front+.1,front-.1,.5)
    g.lying(us.map(u=>V(u,crown(u)+.165,-thick/2+.0)),thick/2+.10,.15,{seed:4})
  }
  // Two buttresses frame the door, two more hold the wings.
  for(const u of [-3.45,3.45,-7.7,7.7]){
    const y=crown(u)-.25,low=abs(u)<4?-.3:soil(u,.5)-.6
    if(y-low<.8)continue
    g.box(V(u,(y+low)/2,.19),[.62,y-low,.44],grey,stuff.concrete,.03)
    g.face(V(u-.31,y,.41),V(u+.31,y,.41),V(u+.31,y+.24,.0),V(u-.31,y+.24,.0),pale,stuff.concrete)
  }
  for(const k of [-1,1]){
    g.box(V(k*(door.half+.20),door.high/2-.05,-.42),[.40,door.high+.5,1.16],[.30,.31,.32],stuff.paint,.02)
    g.box(V(k*(door.half+.07),door.high/2,.175),[.15,door.high,.05],yellow,stuff.hazard,.01)
  }
  g.box(V(0,door.high+.21,-.42),[door.half*2+.82,.42,1.16],[.30,.31,.32],stuff.paint,.02)
  g.box(V(0,door.high+.075,.175),[door.half*2,.15,.05],yellow,stuff.hazard,.01)
  // Ramp and the walls beside it.
  const rows=strip(-.95,ramp+1.1,.42),drive=v=>v<0?0:v>ramp-.3?slope(ramp-.3)+(v-ramp+.3)*.13-.02:slope(v)
  g.sheet(rows.length-1,6,(s,t)=>{const v=rows[Math.round(s*(rows.length-1))];return V((t*2-1)*(half+.06),drive(v)+.004,v)},[.40,.40,.395],stuff.floor,{flip:true})
  const rim=deep+.32
  for(const k of [-1,1]){
    const vs=strip(0,ramp,.7),inner=k*half,outer=k*(half+plan.wall)
    for(let i=1;i<vs.length;i++){
      const [p,q]=[vs[i-1],vs[i]]
      g.face(V(inner,drive(p)-.3,p),V(inner,drive(q)-.3,q),V(inner,rim,q),V(inner,rim,p),grey,stuff.concrete)
      g.face(V(outer,soil(outer+k*.2,p)-.6,p),V(outer,soil(outer+k*.2,q)-.6,q),V(outer,rim,q),V(outer,rim,p),grey,stuff.concrete)
    }
    g.box(V(k*(half+.25),rim+.05,ramp/2+.06),[plan.wall+.14,.12,ramp+.14],pale,stuff.concrete,.02)
    g.box(V(k*(half+.25),rim-.9,ramp+.01),[plan.wall,1.9,.10],grey,stuff.concrete,.02)
    g.lying([V(k*(half+.25),rim+.105,.06),V(k*(half+.25),rim+.105,ramp+.05)],plan.wall/2+.05,.12,{seed:k*2+5})
    // Railing.
    const posts=strip(.55,ramp-.25,1.55),at=(v,y)=>V(k*(half+.25),rim+.1+y,v)
    for(const v of posts)g.tube([at(v,0),at(v,1.02)],.026,8,yellow,stuff.paint)
    for(const y of [.52,1.02])g.tube([at(posts[0],y),at(posts.at(-1),y)],.024,8,yellow,stuff.paint)
    // Lamps behind wire, let into the wall.
    for(const v of [2.6,5.6,8.6]){
      const y=drive(v)+1.95,c=V(inner-k*.05,y,v)
      if(y>rim-.25)continue
      g.box(c,[.10,.20,.34],[.24,.25,.26],stuff.paint,.02)
      g.box(V(c.x-k*.05,y,v),[.03,.12,.26],[1.5,1.42,1.22],stuff.lamp,.01)
      for(const d of [-.10,0,.10])g.tube([V(c.x-k*.075,y-.10,v+d),V(c.x-k*.085,y,v+d),V(c.x-k*.075,y+.10,v+d)],.005,5,black,stuff.steel)
    }
    // Two rows of conduits and a downpipe.
    for(const y of [.22,.30])g.tube([V(inner-k*.03,.9+y,.2),V(inner-k*.03,.9+y+slope(5.4)*.9,5.4)],.022,7,[.52,.53,.54],stuff.steel)
  }
  // A drain in front of the threshold, where the meltwater goes.
  g.box(V(0,.012,.62),[half*2-.1,.03,.34],[.30,.31,.32],stuff.grate,.005)

  // --- Signs, lamps and eyes -----------------------------------------------
  const R=V(1,0,0),U=V(0,1,0)
  g.sign('klid',V(0,5.86,.012),R,U,4.5,1.09,grey)
  g.sign('name',V(0,5.12,.012),R,U,4.5,.30,grey)
  g.sign('entry',V(-4.72,2.02+.0,.02),R,U,1.5,.25,grey)
  g.sign('bar',V(4.75,5.92,.02),R,U,1.0,.34,grey)
  g.sign('hush',V(-4.85,5.62,.02),R,U,1.0,.34,grey)
  const plates=[['entry',half-.012,4.1,1.55],['volt',half-.012,2.0,.42],['brain',-half+.012,3.4,1.0]]
  for(const [name,u,v,w] of plates){const k=sign(u);g.sign(name,V(u,drive(v)+1.62,v),V(0,0,k),U,w,undefined,grey)}
  for(const k of [-1,1]){
    // Floodlights look down at the ramp.
    g.tube([V(k*2.70,4.86,0),V(k*2.70,5.02,.34),V(k*2.70,4.96,.46)],.022,7,black,stuff.steel)
    g.within(new T.Matrix4().makeRotationX(.62).setPosition(k*2.70,4.86,.50),w=>{
      w.box(V(0,0,0),[.42,.30,.14],[.20,.21,.22],stuff.paint,.02).box(V(0,0,.075),[.36,.24,.012],[2.3,2.35,2.45],stuff.lamp,.004)
      for(let i=0;i<5;i++)w.box(V(-.16+.08*i,0,-.10),[.014,.26,.07],[.20,.21,.22],stuff.paint,.003)
    })
    g.tube([V(k*3.45,4.55,.30),V(k*3.45,4.60,.52)],.05,10,black,stuff.steel)
    g.tube([V(k*3.45,4.56,.52),V(k*3.45,4.62,.52)],.085,14,black,stuff.steel)
  }
  // Horns that greet everybody by name.
  for(const k of [-1,1])g.within(new T.Matrix4().makeRotationY(-k*.32).multiply(new T.Matrix4().makeRotationX(.26)).setPosition(k*4.12,4.92,.10),w=>{
    const shell=[.60,.60,.56]
    w.tube([V(0,.02,-.16),V(0,.02,.04)],.035,8,black,stuff.steel).box(V(0,0,.09),[.17,.19,.20],shell,stuff.paint,.03)
    w.tube([.18,.24,.31,.39,.47,.53].map(z=>V(0,0,z)),s=>.052+.215*s**1.9,24,shell,stuff.paint,[1,1],false)
    w.tube([.525,.18].map(z=>V(0,0,z)),s=>.262-.215*s**.55,24,soot,stuff.paint,[1,1],false)
    w.tube(Array.from({length:25},(_,j)=>V(.264*cos(j/24*TAU),.264*sin(j/24*TAU),.53)),.011,6,shell,stuff.paint,[1,1],false)
    w.ball(V(0,0,.25),.040,black,stuff.paint,1,8,12)
  })
  for(const k of [-1,1])g.tube([V(k*4.12,5.02,.03),V(k*4.12,5.4,.03),V(k*3.6,5.46,.03),V(k*3.45,5.76,.03)],.012,5,black,stuff.rubber)
  // The reader asks for a card in green letters.
  // slot: where the card goes in, which way, and which side of it looks up.
  const pilots=[],slot={}
  {
    const {u,v}=reader,m=new T.Matrix4().makeRotationY(.16).multiply(new T.Matrix4().makeRotationX(-.44)).setPosition(u,1.14,v)
    g.tube([V(u,-.02,v),V(u,1.04,v)],.052,16,yellow,stuff.paint).collar({p:V(u,.02,v),t:U},.12,.035,[.36,.36,.36],stuff.steel,{bolts:6,inner:.04,sides:20})
    Object.assign(slot,{at:V(0,-.055,.092).applyMatrix4(m),up:V(0,0,-1).transformDirection(m),thumb:V(0,1,0).transformDirection(m)})
    g.within(m,w=>{
      w.box(V(0,0,0),[.36,.44,.12],[.23,.25,.27],stuff.paint,.02).box(V(0,.235,.045),[.42,.025,.24],[.23,.25,.27],stuff.paint,.006)
      w.lying([V(-.20,.246,.045),V(.20,.246,.045)],.115,.055,{seed:3})
      w.box(V(0,.105,.058),[.31,.125,.014],black,stuff.rubber,.004).sign('card',V(0,.105,.0665),R,U,.285,.0865,black,stuff.display)
      w.box(V(0,-.055,.060),[.20,.055,.014],[.56,.57,.58],stuff.steel,.004).box(V(0,-.055,.066),[.125,.010,.008],black,stuff.rubber,.001)
      for(const y of [-.115,-.135,-.155])w.box(V(0,y,.061),[.07,.006,.004],black,stuff.rubber,.001)
      for(const x of [-.155,.155])for(const y of [-.195,.195])w.tube([V(x,y,.058),V(x,y,.066)],.010,6,[.5,.5,.5],stuff.steel)
    })
    for(const [x,tone] of [[-.115,[2.4,.10,.05]],[.115,[.12,2.2,.35]]]){
      const w=new Works();w.within(m,q=>q.ball(V(x,-.055,.064),.013,tone,stuff.lamp,.7,6,10));pilots.push(w)
    }
  }
  const beacon=new Works()
  for(const k of [-1,1])beacon.tube([V(k*3.45,4.62,.52),V(k*3.45,4.74,.52),V(k*3.45,4.80,.52)],u=>.070*(1-max(0,u-.6)*1.6),14,[2.2,.12,.05],stuff.lamp)

  // --- Shafts and chimneys -----------------------------------------------------
  const mouths=vents.map(({u,v,r,h})=>{
    const foot=soil(u,v),top=foot+h
    g.tube([V(u,foot-1.4,v),V(u,foot+.55,v)],r+.30,40,grey,stuff.concrete,[1,1])
    g.tube([V(u,foot+.5,v),V(u,top,v)],r,44,[.42,.44,.45],stuff.paint,[1,h],false)
    g.tube([V(u,top,v),V(u,foot-.9,v)],r-.07,40,soot,stuff.paint,[1,h],false)
    g.disc(V(u,foot-.7,v),U,r-.05,[1.25,.40,.10],stuff.lamp,30)
    for(let y=foot+.95;y<top-.3;y+=.82)g.collar({p:V(u,y,v),t:U},r+.055,.07,[.40,.42,.43],stuff.paint,{inner:r-.01,sides:44})
    g.collar({p:V(u,top-.05,v),t:U},r+.13,.16,yellow,stuff.hazard,{inner:r-.07,sides:44})
    // Ladder on the side one can see from the clearing.
    const a=u<0?-.5:.6,x=u+sin(a)*(r+.10),z=v+cos(a)*(r+.10),q=V(cos(a),0,-sin(a))
    for(const k of [-.19,.19])g.tube([V(x,foot,z).addScaledVector(q,k),V(x,top+.75,z).addScaledVector(q,k)],.02,7,yellow,stuff.paint)
    for(let y=foot+.3;y<top+.5;y+=.30)g.tube([V(x,y,z).addScaledVector(q,-.19),V(x,y,z).addScaledVector(q,.19)],.013,6,yellow,stuff.paint)
    return {u,v,r,y:top}
  })
  const flues=stacks.map(({u,v,r,h},i)=>{
    const foot=soil(u,v),top=foot+h,tone=(s)=>{const k=smooth(s,.62,.98);return [.44,.44,.45].map((c,j)=>c+(soot[j]-c)*k)}
    g.sheet(24,24,(s,t)=>{const a=t*TAU;return V(u+r*cos(a),foot-1+(h+1)*s,v-r*sin(a))},tone,stuff.paint,{closed:true,scale:[1,h]})
    g.tube([V(u,top,v),V(u,top-1.2,v)],r-.04,24,soot,stuff.paint,[1,1],false)
    for(let y=foot+1.4;y<top;y+=2.35)g.collar({p:V(u,y,v),t:U},r+.10,.09,[.36,.36,.37],stuff.paint,{bolts:10,inner:r-.02,sides:24})
    g.tube([V(u,foot-.6,v),V(u,foot+.35,v)],r+.42,26,grey,stuff.concrete)
    const ear=foot+h*.72
    for(let j=0;j<3;j++){const a=j/3*TAU+i,d=4.6,x=u+cos(a)*d,z=v+sin(a)*d;g.tube([V(u+cos(a)*r,ear,v+sin(a)*r),V(x,soil(x,z)-.1,z)],.011,5,black,stuff.steel);g.box(V(x,soil(x,z)+.02,z),[.4,.5,.4],grey,stuff.concrete,.03)}
    beacon.tube([V(u+r+.07,top-.5,v),V(u+r+.07,top-.34,v)],.055,10,[2.4,.10,.05],stuff.lamp)
    return {u,v,r,y:top}
  })

  // --- Pipes ----------------------------------------------------------------------
  const lines=[],leaks=[],blocks=[]
  const highest=(points)=>{let y=-9;for(let i=1;i<points.length;i++)for(let k=0;k<=16;k++){const a=points[i-1],b=points[i],u=a[0]+(b[0]-a[0])*k/16,v=a[1]+(b[1]-a[1])*k/16;if(v>.3)y=max(y,soil(u,v))}return y}
  function pipeline(route,r,group,tint,kind,label,every){
    const y=highest(route)+r+.34,end=route.at(-1),before=route.at(-2)
    const way=V(end[0]-before[0],0,end[1]-before[1]).normalize(),pts=route.map(([u,v])=>V(u,y,v))
    pts.push(pts.at(-1).clone().add(V(0,-y+soil(...end)-1.6,0)))
    const line=g.line(pts,r,tint,kind,{group,sides:mobile?18:28,bend:1.75})
    // The foot of the bend disappears in a concrete collar.
    const foot=soil(...end);g.tube([V(end[0],foot-.7,end[1]),V(end[0],foot+.20,end[1])],r+.30,30,grey,stuff.concrete)
    let run=0;const flanges=[],straight=[]
    for(let i=1;i<route.length;i++){const l=hypot(route[i][0]-route[i-1][0],route[i][1]-route[i-1][1]);straight.push([run,l]);run+=l}
    const usable=line.stations.filter(s=>abs(s.t.y)<.02).map(s=>s.s),last=max(...usable)
    for(let s=1.5;s<last-.5;s+=every){
      const at=line.at(s)
      if(abs(line.at(s-.4).t.dot(line.at(s+.4).t))<.995)continue
      g.collar({...at,p:at.p.clone().addScaledVector(at.t,-.045)},r+.115,.075,[.36,.36,.36],stuff.steel,{bolts:mobile?10:16,group,inner:r-.02,sides:30})
      g.collar({...at,p:at.p.clone().addScaledVector(at.t,.045)},r+.115,.075,[.36,.36,.36],stuff.steel,{group,inner:r-.02,sides:30})
      flanges.push(at)
    }
    for(let s=.8+every*.5;s<last;s+=every*1.15){
      const at=line.at(s),{p,t}=at,f=soil(p.x,p.z),q=V(-t.z,0,t.x),h=p.y-r*.62-f+.5
      if(abs(t.y)>.02||h<.3)continue
      g.within(new T.Matrix4().makeBasis(q,U,t).setPosition(p.x,f-.5+h/2,p.z),w=>w.box(V(),[r*1.9,h,.42],grey,stuff.concrete,.03))
      g.collar(at,r+.022,.16,[.30,.31,.32],stuff.paint,{group,inner:r-.03,sides:30})
      if(group===0)g.lying([p.clone().addScaledVector(q,-r*.93).add(V(0,-r*.62-.0+.25,.12)),p.clone().addScaledVector(q,-r*.55).add(V(0,-r*.62+.25,.12))],.10,.06,{seed:s})
      blocks.push({u:p.x,v:p.z,r:r*.9})
    }
    // Lettering wrapped around the side that faces the visitor.
    for(const [s,look] of label.spots){
      const {p,t}=line.at(s),n0=V(...look),q=V(0,1,0).cross(n0).normalize(),d=sign(q.dot(t)),W=2.1,H=.30,[x,Y,w,h]=label.print
      g.pipe=()=>[s,group]
      g.sheet(6,8,(a,b)=>{
        const f=(a-.5)*H/r+.18,n=n0.clone().multiplyScalar(cos(f)).addScaledVector(U,sin(f))
        return p.clone().addScaledVector(q,(b-.5)*W).addScaledVector(n,r+.006)
      },tint,stuff.print,{scale:[1,1]})
      g.pipe=null
      // Map the patch to its place on the sheet of signs.
      const count=7*9,start=g.uv.length/2-count
      for(let i=0;i<count;i++){const k=2*(start+i);g.uv[k]=(x+g.uv[k]*w)/2048;g.uv[k+1]=1-(Y+h-g.uv[k+1]*h)/2048}
    }
    lines.push({...line,flanges,y,group,last,route})
    return lines.at(-1)
  }
  const cold=inflow.map(({u,r,end},i)=>pipeline([[u,-.4],[u,end]],r,0,blue,stuff.paint,{print:[910,960,620,86],spots:[[i?8.2:5.2,[.94,.0,.34]]]},3.1))
  const hot=outflow.map(({u,v,r,end},i)=>pipeline([[u,-.4],[u,v],[end,v]],r,1,zinc,stuff.clad,{print:[910,1050,620,86],spots:[[i?9.4:12.2,[0,0,1]]]},3.3))
  // Collars where they go through the wall.
  for(const l of lines){const s=l.at(.4);g.collar({p:V(s.p.x,s.p.y,.05),t:V(0,0,1)},l.r+.24,.16,[.34,.35,.36],stuff.steel,{bolts:14,inner:l.r-.02,sides:32})}
  // Valves with wheels nobody dares to touch.
  function valve(l,s,axis,r){
    const {p}=l.at(s);g.pipe=()=>[s,l.group]
    g.ball(p,l.r*1.28,[.24,.25,.26],stuff.paint,1,14,22)
    g.tube([p.clone().addScaledVector(axis,l.r),p.clone().addScaledVector(axis,l.r+.46)],.11,14,[.24,.25,.26],stuff.paint)
    g.wheel(p.clone().addScaledVector(axis,l.r+.62),axis,r,red)
    g.pipe=null
  }
  valve(cold[0],7.0,V(.80,.60,0),.40);valve(cold[1],4.4,V(0,1,0),.36)
  valve(hot[0],3.6,V(.0,1,0),.34);valve(hot[1],8.6,V(0,.55,.83),.36)
  // Gauges on the lines themselves.
  const face=(x,y,z)=>V(x,y,z).normalize()
  function onLine(l,s,n,kind,r=.15){
    const {p}=l.at(s),top=p.clone().add(V(0,l.r+.30,0));g.pipe=()=>[s,l.group]
    g.tube([p.clone().add(V(0,l.r-.02,0)),top.clone()],.028,9,[.60,.50,.26],stuff.steel)
    g.tube([p.clone().add(V(0,l.r+.02,0)),p.clone().add(V(0,l.r+.07,0))],.055,6,[.60,.50,.26],stuff.steel)
    g.pipe=null
    gauge(top.add(V(0,r*.9,0)),n,r,kind,{line:l,s})
  }
  onLine(cold[0],3.1,face(.62,.12,.78),'dial');onLine(cold[0],8.9,face(.40,.10,.92),'dial',.17);onLine(cold[1],6.5,face(.62,.14,.78),'dial')
  onLine(hot[0],2.6,face(-.45,.05,.89),'hot');onLine(hot[1],7.2,face(-.30,.08,.95),'hot',.17);onLine(hot[1],13.6,face(-.25,.08,.96),'dial',.17);onLine(hot[1],20.2,face(-.35,.08,.93),'hot',.17)
  // The board at the head of the ramp: three large dials for whoever comes by.
  const post={u:-3.95,v:ramp+.45,a:.34}
  {
    const f=soil(post.u,post.v)
    g.within(new T.Matrix4().makeRotationY(post.a).setPosition(post.u,f,post.v),w=>{
      for(const k of [-.78,.78])w.tube([V(k,-.5,-.05),V(k,1.86,-.05)],.035,9,[.33,.34,.35],stuff.steel)
      w.box(V(0,1.42,0),[1.74,.80,.06],[.23,.28,.27],stuff.paint,.015).box(V(0,1.86,.06),[1.86,.05,.22],[.33,.34,.35],stuff.paint,.01)
      w.lying([V(-.92,1.885,.06),V(.92,1.885,.06)],.115,.09,{seed:7})
      w.sign('bar',V(0,.90,.034),R,U,.62,.21,[.23,.28,.27])
      for(const k of [-.55,0,.55]){w.tube([V(k,1.12,.03),V(k,1.0,.05),V(k,.35,-.03),V(k,-.3,-.06)],.017,7,[.62,.42,.22],stuff.steel)}
    })
    const m=new T.Matrix4().makeRotationY(post.a).setPosition(post.u,f,post.v),n=V(0,0,1).transformDirection(m)
    ;[['dial',-.55,cold[0],9.2],['hot',0,hot[0],3],['dial',.55,cold[1],9.6]].forEach(([kind,x,l,s])=>gauge(V(x,1.50,.055).applyMatrix4(m),n,.225,kind,{line:l,s}))
  }
  // Icicles under everything that drips.
  let ice=0
  const rnd=(()=>{let s=4711;return()=>(s=s*16807%2147483647)/2147483647})()
  function icicle(p,l){const w=.010+.018*rnd();g.tube([p,p.clone().add(V(.01*rnd(),-l*.45,0)),p.clone().add(V(.012*rnd(),-l,.01*rnd()))],u=>w*(1-u)**.8+.0012,6,[.8,.9,1],stuff.ice,[1,1],false);ice++}
  for(let u=-8;u<8;u+=.16+.30*rnd())if(rnd()<.75)icicle(V(u,crown(u)-.02,.115),.10+.42*rnd()**2)
  for(const l of cold)for(let s=1;s<l.last-.6;s+=.20+.4*rnd()){const {p}=l.at(s);if(rnd()<.6)icicle(p.clone().add(V((rnd()-.5)*.25,-l.r+.015,0)),.07+.30*rnd()**2)}

  // --- The door ---------------------------------------------------------------------
  const leaf=k=>{
    const w=new Works(),W=door.half+.06,H=door.high+.06,steel=[.31,.335,.35],c=k*W/2
    w.box(V(c,H/2,0),[W,H,.30],steel,stuff.paint,.02)
    for(const y of [.55,1.62,2.69,3.76])w.box(V(c,y,.19),[W-.20,.24,.12],[.27,.29,.305],stuff.paint,.03)
    for(const x of [.42,1.28,2.14])w.box(V(k*x,H/2,.165),[.15,H-.2,.06],[.27,.29,.305],stuff.paint,.02)
    for(const y of [.55,1.62,2.69,3.76])for(const x of [.42,1.28,2.14])for(const [a,b] of [[-.05,-.07],[.05,-.07],[-.05,.07],[.05,.07]])w.tube([V(k*x+a,y+b,.24),V(k*x+a,y+b,.268)],.017,6,[.40,.40,.40],stuff.steel)
    // Teeth that bite into the other leaf.
    for(let i=0;i<4;i++)if((i%2===0)===(k>0))w.box(V(-k*.075,H*(i+.5)/4,0),[.17,H/4-.02,.26],yellow,stuff.hazard,.01)
    w.box(V(k*.16,H/2,.156),[.20,H-.06,.02],yellow,stuff.hazard,.004)
    if(k>0)w.sign('one',V(1.70,2.16,.262),R,U,.62,1.02,[.27,.29,.305])
    else w.sign('stop',V(-1.70,2.16,.262),R,U,.62,.62,[.27,.29,.305])
    return w.geometry()
  }
  const outer=plantMaterial(uniforms),glow=plantMaterial(uniforms,{bulb:outer.uniforms.bulb,bulbTone:outer.uniforms.bulbTone})
  const body=new T.Mesh(g.geometry(),outer);body.raycast=()=>{};root.add(body)
  const lights=new T.Mesh(beacon.geometry(),glow);lights.raycast=()=>{};root.add(lights)
  const [refused,granted]=pilots.map(w=>{const m=new T.Mesh(w.geometry(),outer);m.raycast=()=>{};root.add(m);return m})
  granted.visible=false
  // The lift stands right behind the door. Its light does not come from outside.
  const inner=new Works(),shaft={u:2.86,far:-7.05,high:4.46},raw=[.27,.275,.28]
  cabin(inner)
  inner.within(new T.Matrix4().makeTranslation(0,0,cage.back+.02),w=>wicket(w))
  inner.face(V(-shaft.u,-.5,shaft.far),V(shaft.u,-.5,shaft.far),V(shaft.u,shaft.high,shaft.far),V(-shaft.u,shaft.high,shaft.far),raw,stuff.concrete)
  for(const k of [-1,1])inner.face(V(k*shaft.u,-.5,-.9),V(k*shaft.u,-.5,shaft.far),V(k*shaft.u,shaft.high,shaft.far),V(k*shaft.u,shaft.high,-.9),raw,stuff.concrete)
  inner.face(V(-shaft.u,shaft.high,-.9),V(shaft.u,shaft.high,-.9),V(shaft.u,shaft.high,shaft.far),V(-shaft.u,shaft.high,shaft.far),black,stuff.concrete)
  inner.face(V(-shaft.u,-.4,shaft.far),V(shaft.u,-.4,shaft.far),V(shaft.u,-.4,cage.back+.1),V(-shaft.u,-.4,cage.back+.1),[0,0,0],stuff.rubber)
  inner.face(V(-shaft.u,-.012,-.86),V(shaft.u,-.012,-.86),V(shaft.u,-.012,-1.2),V(-shaft.u,-.012,-1.2),[.12,.12,.12],stuff.tread)
  const room=plantMaterial(uniforms,{ajar:{value:0}},{defines:{CHAMBER:1}}),chamber=new T.Mesh(inner.geometry(),room);chamber.raycast=()=>{};root.add(chamber)
  room.uniforms.bulbTone.value.forEach(t=>t.set(1,1.02,1.04))
  // The backs of the door belong to the light of the lift, not to the daylight.
  function sides(g){
    const {array:n}=g.attributes.normal,{array:list}=g.index,parts=[[],[]]
    for(let i=0;i<list.length;i+=3)parts[n[3*list[i]+2]+n[3*list[i+1]+2]+n[3*list[i+2]+2]<-1.2?1:0].push(list[i],list[i+1],list[i+2])
    return parts.map((index,i)=>{
      const half=new T.BufferGeometry();for(const k in g.attributes)half.setAttribute(k,g.attributes[k])
      half.setIndex(index);const m=new T.Mesh(half,i?room:outer);m.raycast=()=>{};return m
    })
  }
  const leaves=[-1,1].map(k=>{const m=new T.Group();m.add(...sides(leaf(k)));m.position.set(0,0,-.58);root.add(m);return m})
  root.add(hand.mesh())
  // Two cameras that never lose sight of a visitor.
  const eyes=[-1,1].map(k=>{
    const w=new Works();w.box(V(0,0,.10),[.15,.14,.40],[.70,.71,.70],stuff.paint,.02).box(V(0,.085,.12),[.19,.02,.46],[.70,.71,.70],stuff.paint,.005)
    w.tube([V(0,0,.29),V(0,0,.335)],.052,16,black,stuff.rubber).tube([V(0,0,.325),V(0,0,.338)],.034,14,[.10,.13,.18],stuff.ice)
    w.ball(V(.05,-.045,.303),.011,[2.6,.12,.06],stuff.lamp,1,5,7)
    const m=new T.Mesh(w.geometry(),outer);m.position.set(k*3.45,5.62,.60);m.rotation.order='YXZ';m.raycast=()=>{};root.add(m)
    return m
  })
  {const w=new Works();for(const k of [-1,1])w.tube([V(k*3.45,5.80,0),V(k*3.45,5.80,.55),V(k*3.45,5.70,.60)],.024,7,[.5,.5,.5],stuff.steel);const m=new T.Mesh(w.geometry(),outer);m.raycast=()=>{};root.add(m)}
  root.traverse(m=>{m.updateMatrix();m.updateMatrixWorld(true)})

  // --- Shadows -----------------------------------------------------------------------
  // The sun only needs to know the rough shape.
  {
    const parts=[],box=(w,h,d,u,y,v)=>parts.push(new T.BoxGeometry(w,h,d).translate(u,y,v)),rod=(r,h,u,y,v)=>parts.push(new T.CylinderGeometry(r,r,h,18).translate(u,y+h/2,v))
    for(let u=-10;u<10;u+=1){const h=crown(u+.5);if(h>2.6&&abs(u+.5)>door.half)box(1,h,thick,u+.5,h/2,-thick/2)}
    box(door.half*2+.2,crown(0)-door.high,thick,0,(crown(0)+door.high)/2,-thick/2)
    for(const k of [-1,1])box(plan.wall,rim+.5,ramp,k*(half+.25),(rim-.5)/2,ramp/2)
    // The mound itself.
    for(let i=0;i<5;i++)box(plan.roof.half*2+2.4-i*.55,.6,-plan.roof.back+2-i*.35,0,4.1+i*.52,plan.roof.back/2-.9+i*.12)
    mouths.forEach((m,i)=>rod(m.r,vents[i].h+1,m.u,m.y-vents[i].h-1,m.v));flues.forEach((m,i)=>rod(m.r,stacks[i].h,m.u,m.y-stacks[i].h,m.v))
    for(const l of lines)for(let i=1;i<l.route.length;i++){
      const [a,b]=[l.route[i-1],l.route[i]],d=hypot(b[0]-a[0],b[1]-a[1])
      parts.push(new T.CylinderGeometry(l.r,l.r,d,14).rotateX(PI/2).rotateY(atan2(b[0]-a[0],b[1]-a[1])).translate((a[0]+b[0])/2,l.y,(a[1]+b[1])/2))
    }
    const tag=new T.MeshBasicMaterial();tag.userData.sunCaster='SOLID'
    for(const p of parts){const m=new T.Mesh(p.applyMatrix4(root.matrixWorld),tag);m.visible=false;m.matrixAutoUpdate=false;m.raycast=()=>{};scene.add(m)}
  }

  // --- What nobody can walk through ---------------------------------------------------
  const walls=[]
  const wall=(au,av,bu,bv,r,when)=>{
    walls.push({au,av,bu,bv,r,when})
    if(when)return
    const d=hypot(bu-au,bv-av),n=max(1,Math.ceil(d/.55))
    for(let i=0;i<=n;i++)solid(au+(bu-au)*i/n,av+(bv-av)*i/n,r)
  }
  function solid(u,v,r){const p=fromSite(u,v),b={...p,r,y:E.ground(p.x,p.z),h:2.6,wall:true};E.barriers.push(b);E.woods.add(b);E.solid.push(b)}
  for(const k of [-1,1]){wall(k*(half+.25),-.2,k*(half+.25),ramp,.27);wall(k*(door.half+.1),-.45,k*front,-.45,.48)}
  for(const l of lines)for(let i=1;i<l.route.length;i++)wall(...l.route[i-1],...l.route[i],l.r+.06)
  for(const p of [...mouths,...flues])wall(p.u,p.v,p.u+.01,p.v,p.r+.34)
  wall(post.u-.75*cos(post.a),post.v+.75*sin(post.a),post.u+.75*cos(post.a),post.v-.75*sin(post.a),.10)
  let open=0,wanted=0,travel=0,lamps=1,flicker=1,slammed=()=>{}
  // Water under pressure, escaping steam: always the nearest of them.
  const rush=loopAt('pipe',.5,8.5,{near:1.8,fall:1.3}),blow=loopAt('steam',.5,6.5,{near:1.5,fall:1.4}),quiet=[rush,blow]
  let listen=0,ready=false,pipeAt=null,steamAt=null
  function hear(player,dt){
    if(hypot(player.x-gate.x,player.z-gate.z)>30){if(pipeAt){pipeAt=null;for(const l of quiet)l.stop()}return}
    if(!ready){ready=true;prepareClips(['pipe','steam','surge','door-open','door-shut','whistle','rumble','boom','horn'])}
    if((listen-=dt)<0||!pipeAt){
      listen=.3;const [u,v]=toSite(player.x,player.z);let best=Infinity
      for(const l of lines)for(let i=1;i<l.route.length;i++){
        const [a,b]=l.route[i-1],[c,d]=l.route[i],x=c-a,z=d-b,t=clamp(((u-a)*x+(v-b)*z)/(x*x+z*z||1),0,1),r=hypot(u-a-x*t,v-b-z*t)
        if(r<best){best=r;pipeAt=world(a+x*t,l.y,b+z*t)}
      }
      best=Infinity
      for(const l of leaks){const r=hypot(l.from.x-player.x,l.from.z-player.z)-.8*l.near;if(r<best){best=r;steamAt=l}}
    }
    if(pipeAt)rush.follow(player,pipeAt,.4*power)
    if(steamAt)blow.follow(player,steamAt.from,.35*power*(.45+min(1.2,steamAt.near)))
  }
  // Somebody inside stands below the mound, not on it.
  const within=(u,v,feet)=>v<-.47&&v>-6.8&&abs(u)<2.75&&feet<2.4
  // The door, and the parapet above it for whoever climbs the mound.
  wall(-door.half,-.5,door.half,-.5,.36,(y)=>y>3||open<.86)
  function confine(p){
    let [u,v]=toSite(p.x,p.z)
    if(abs(u)>30||v<-16||v>22)return
    const feet=p.y-1.32-work.floor
    if(v<-1.13&&within(u,v,feet)){
      const {half,front,back,post}=cage,m=.32,shut=open<.86
      u=clamp(u,-half+m,half-m);v=clamp(v,back+.05+m,shut?front-m:0)
      const du=u-post.u,dv=v-post.v,d=hypot(du,dv);if(d<.24+m&&d>0){u=post.u+du*(.24+m)/d;v=post.v+dv*(.24+m)/d}
      Object.assign(p,fromSite(u,v));return
    }
    let hit=false
    for(let turn=0;turn<2;turn++)for(const w of walls){
      if(w.when&&!w.when(feet))continue
      const du=w.bu-w.au,dv=w.bv-w.av,t=clamp(((u-w.au)*du+(v-w.av)*dv)/(du*du+dv*dv),0,1),x=u-w.au-du*t,z=v-w.av-dv*t,d=hypot(x,z),m=w.r+.27
      if(d<m&&d>1e-6){u+=x*(m-d)/d;v+=z*(m-d)/d;hit=true}
    }
    if(hit){const q=fromSite(u,v);p.x=q.x;p.z=q.z}
  }

  // Is there concrete or steel at this point of the site?
  function solidAt(u,y,v){
    if(v<.02&&v>-thick&&abs(u)<front&&y<crown(u))return !(abs(u)<door.half&&y<door.high&&open>.86)
    if(v>=.02&&v<ramp&&abs(abs(u)-half-.25)<.28&&y<rim+.1)return true
    return lines.some(l=>abs(y-l.y)<l.r&&l.route.some(([a,b],i)=>{
      if(!i)return false
      const [c,d]=l.route[i-1],x=a-c,z=b-d,t=clamp(((u-c)*x+(v-d)*z)/(x*x+z*z),0,1);return hypot(u-c-x*t,v-d-z*t)<l.r
    }))
  }

  // --- Smoke, steam and pressure ---------------------------------------------------------
  const smoke=billows(E.root,uniforms,map,mobile?90:190),thin=mobile?.55:1
  const lift=V(0,1,0)
  const sources=mouths.map(m=>smoke.source('plume',2.1*thin,()=>{
    const a=random()*TAU,d=m.r*.62*Math.sqrt(random())
    return [world(m.u+d*cos(a),m.y-.7,m.v+d*sin(a)),V(.1*cos(a),2.5+.9*random(),.1*sin(a)),{glow:1,scale:.86+m.r*.12}]
  }))
  for(const m of flues)sources.push(smoke.source('soot',3*thin,()=>[world(m.u,m.y-.15,m.v),V(.05,2.2+.8*random(),0),{scale:.8+m.r*.5,glow:.4}]))
  // Seals that have had enough.
  const leak=(l,i,way,rate,kind='steam')=>{
    const at=l.flanges[i];if(!at)return null
    const n=way.clone().normalize(),p=at.p.clone().addScaledVector(n,l.r+.10),q=n.clone().transformDirection(root.matrixWorld)
    const from=world(p.x,p.y,p.z),s=smoke.source(kind,rate*.5*thin,()=>[from.clone().addScaledVector(q,.9+.7*random()),q.clone().multiplyScalar(2.2+1.6*random()*s.on).add(V((random()-.5)*.6,(random()-.5)*.6,(random()-.5)*.6)),{scale:.8+.5*random()}])
    leaks.push({source:s,line:l,s:at.s,p:from,from,way:q,rate:1})
    return s
  }
  leak(cold[0],1,V(.8,.5,.2),13);leak(cold[1],2,V(.3,.9,.2),10);leak(hot[0],0,V(-.7,.6,.3),12);leak(hot[1],2,V(.1,.75,.65),15);leak(hot[0],4,V(0,.5,.86),12);leak(hot[1],5,V(0,.8,.5),12)
  const hiss=jets(E.root,uniforms,leaks)
  // Warm breath of the cellar rolls out when the door moves.
  const breath=smoke.source('fog',3*thin,()=>{const u=(random()-.5)*4;return [world(u,.05+.4*random(),-.75),V(0,.03,0).add(world(0,0,1).sub(world(0,0,0)).multiplyScalar(.9+.8*random())),{scale:1.1+.5*random(),alpha:.24,life:.7}]})
  breath.on=0
  const waves=[{at:-9,k:0,left:3,length:max(...cold.map(l=>l.length)),speed:7.5},{at:-9,k:0,left:6,length:max(...hot.map(l=>l.length)),speed:9.5}]
  outer.uniforms.shiver.value=1
  const pressure=[44,41]
  let time=0,power=1
  // The blow runs down the pipe and one hears where it starts.
  let surge=i=>{const l=lines.find(l=>l.group===i),p=l?.at(l.last*.5)?.p;if(p&&power>.3&&hypot(E.player.x-gate.x,E.player.z-gate.z)<26)E.sound('surge',world(p.x,p.y,p.z),{near:4,fall:1,gain:.45})}
  function press(dt){
    const w=outer.uniforms.surge.value
    waves.forEach((q,i)=>{
      if(q.k>0){q.at+=q.speed*dt;if(q.at>q.length+1.5)q.k=0}
      else if((q.left-=dt*power)<0){q.left=3.5+6*random();q.at=-.6;q.k=.75+.45*random();surge(i,q)}
    })
    w.set(waves[0].at,waves[0].k*power,waves[1].at,waves[1].k*power)
    for(const [i,d] of dials.entries()){
      const top=d.kind==='dial'?60:120,{line,s}=d.feed,q=waves[line.group],near=q.k*exp(-(((s-q.at)/1.4)**2))
      const rest=power<.05?0:(d.kind==='dial'?pressure[line.group]+2.2*sin(time*1.7+i*2)+1.6*sin(time*4.3+i):103+4*sin(time*.9+i*3))*power
      // A spring, a little damping and a shudder of the whole pipe.
      d.speed+=((rest+near*(d.kind==='dial'?21:13)-d.value)*150-d.speed*7)*dt
      d.value=clamp(d.value+d.speed*dt,0,top*1.04);if(d.value===0||d.value===top*1.04)d.speed*=-.4
      hand.angle.value[i]=(-.75+1.5*(d.value/top)+(power>.05?.012*sin(time*(97+i*7)):0))*PI
    }
    leaks.forEach((l,i)=>{
      const q=waves[l.line.group],near=q.k*exp(-(((l.s-q.at)/2.2)**2)),calm=.34+.22*sin(time*.7+l.s)+.08*sin(time*9+l.s)
      l.near=near;l.source.on=power*(calm+1.6*near);hiss.set(i,power*min(1.25,calm+.9*near))
    })
    // The knock shakes the snow off the pipe.
    for(const l of lines){
      const q=waves[l.group];if(q.k<=0||q.at<.5||q.at>l.last)continue
      for(let n=0;n<(mobile?1:3);n++)if(random()<.7){
        const {p,t}=l.at(q.at-random()*.5),a=(random()-.5)*2.6,side=V(-t.z,0,t.x).normalize()
        const o=p.clone().addScaledVector(side,sin(a)*l.r).add(V(0,cos(a)*l.r,0))
        E.puffs?.emit('snow',world(o.x,o.y,o.z),V((random()-.5)*.9,.5+random()*.9,(random()-.5)*.9),{size:.012+.02*random(),life:.9+.5*random(),alpha:.9})
      }
    }
  }

  // --- Lamps ---------------------------------------------------------------------------------
  const bulbs=outer.uniforms.bulb.value,tones=outer.uniforms.bulbTone.value
  const spots=[world(-2.7,4.4,1.1),world(2.7,4.4,1.1),world(3.45,4.7,.75),world(0,3.3,-2.4)]
  ;[-2.35,-5.05].forEach((v,i)=>{const p=world(0,3.8,v);room.uniforms.bulb.value[i].set(p.x,p.y,p.z,0)})
  spots.forEach((p,i)=>bulbs[i].set(p.x,p.y,p.z,0))
  tones[0].set(.92,.97,1.08);tones[1].set(.92,.97,1.08);tones[2].set(1.5,.10,.05);tones[3].set(1,.96,.88)
  function shine(dt){
    const dusk=uniforms.dusk?.value??0,on=power*(.34+.86*dusk),spin=max(0,sin(time*4.2))**3
    bulbs[0].w=1.5*on;bulbs[1].w=1.5*on*(sin(time*31)*sin(time*2.3)>.86?.35:1)
    bulbs[2].w=(.35+1.5*spin)*(.35+.9*dusk)*power
    flicker=sin(time*37)*sin(time*2.9)>.9?.3:1
    const cabinOn=lamps*flicker
    bulbs[3].w=3.2*open*cabinOn
    for(const i of [0,1])room.uniforms.bulb.value[i].w=1.15*cabinOn
    room.uniforms.lampPower.value=.04+.96*cabinOn;room.uniforms.ajar.value=open
    outer.uniforms.lampPower.value=.25+.75*power
    glow.uniforms.lampPower.value=(.30+1.15*spin)*max(.25,power)
    smoke.ember.value.set(1.25,.42,.13).multiplyScalar((.10+.95*dusk)*power)
  }
  const look=V()
  function watch(player,dt){
    for(const m of eyes){
      look.set(player.x,player.y-.1,player.z);root.worldToLocal(look).sub(m.position)
      const yaw=atan2(look.x,look.z),pitch=-atan2(look.y,hypot(look.x,look.z)),ease=1-exp(-dt*3.2)
      let turn=yaw-m.rotation.y;turn=atan2(sin(turn),cos(turn))
      m.rotation.y+=turn*ease;m.rotation.x+=(pitch-m.rotation.x)*ease;m.updateMatrix()
    }
  }
  // Hydraulics take a breath, then two lorries' worth of steel starts to slide.
  function slide(dt){
    if(travel===wanted){breath.on=max(0,breath.on-dt*.5);return}
    const up=wanted>travel;breath.on=up?1:.3
    travel=clamp(travel+(up?dt/4:-dt/2.6),0,1)
    gateway.open=up?smooth(travel,.14,.98):1-(1-travel)**1.7
    if(!up&&!travel)slammed()
  }
  for(let i=0;i<60;i++){smoke.update(.25,E.player,.4,i*.25)}
  const gateway={
    root,work,smoke,sources,leaks,waves,walls,world,solidAt,mouths,flues,lines,confine,eyes,body,outer,
    get open(){return open},
    set open(v){open=clamp(v,0,1);leaves.forEach((m,i)=>{m.position.x=(i?1:-1)*(door.half+.04)*open;m.updateMatrix();m.updateMatrixWorld(true)})},
    get wanted(){return wanted},
    set wanted(v){if(v===wanted)return;wanted=v;E.sound(v?'door-open':'door-shut',world(0,1.8,-.5),{near:7,fall:.9});granted.visible=!!v;refused.visible=!v},
    // At once, for somebody who comes back to a saved evening.
    stand(v){wanted=travel=v;gateway.open=v;granted.visible=!!v;refused.visible=!v},
    onSlam(f){slammed=f},within,
    get lamps(){return lamps},set lamps(v){lamps=v},accept(v){granted.visible=v;refused.visible=!v},
    slot:()=>({at:slot.at.clone().applyMatrix4(root.matrixWorld),up:slot.up.clone().transformDirection(root.matrixWorld),thumb:slot.thumb.clone().transformDirection(root.matrixWorld)}),
    get power(){return power},set power(v){power=v;for(const s of sources)s.on=v},
    onSurge(f){surge=f},hush(){for(const l of quiet)l.stop()},
    step(player,dt,wind){
      time+=dt
      press(dt);slide(dt);shine(dt);watch(player,dt);hear(player,dt)
      smoke.update(dt,player,wind,time)
    },
    dispose(){smoke.dispose();hiss.dispose()}
  }
  return gateway
}
