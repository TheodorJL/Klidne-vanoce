import * as T from './vendor/three.module.min.js'
import {prints,sheetSize,stuff} from './plant.js'

// The freight lift behind the door. The forest and the hall both show it, so
// it is described once. Its floor is at zero.
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),R=V(1,0,0),U=V(0,1,0)
export const cage={half:2.55,front:-1.05,back:-6.42,high:4.1,post:{u:2.02,v:-4.95}}
export const depth=46,hallHigh=15
const frame=[.25,.265,.275],wall=[.40,.425,.41],yellow=[.80,.60,.07],black=[.045,.046,.05]

export function cabin(w){
  const mid=(cage.front+cage.back)/2-.02,long=cage.front-cage.back+.16
  w.box(V(0,-.10,mid),[5.44,.20,long],[.33,.335,.34],stuff.tread,.01)
  for(const v of [cage.front-.12,cage.back+.12])w.box(V(0,.004,v),[5.2,.012,.26],yellow,stuff.hazard,.003)
  for(const k of [-1,1]){
    for(const v of [cage.front-.05,mid,cage.back+.05])w.box(V(k*2.63,2.05,v),[.15,4.2,.17],frame,stuff.paint,.012)
    // Corrugated sheet.
    w.sheet(1,88,(s,t)=>{const n=t*88,z=[0,.045,.045,0][Math.round(n)%4];return V(k*(2.70-z),s*4.1,cage.front-t*(long-.16))},wall,stuff.paint,{scale:[1,1]})
    w.box(V(k*2.60,.30,mid),[.035,.46,long-.2],yellow,stuff.hazard,.006)
    w.tube([V(k*2.50,1.02,cage.front-.25),V(k*2.50,1.02,cage.back+.25)],.026,9,[.55,.56,.57],stuff.steel)
    for(const v of [-1.5,-3.0,-4.5,-6.0])w.tube([V(k*2.50,1.02,v),V(k*2.66,1.02,v)],.016,6,[.55,.56,.57],stuff.steel)
  }
  for(const v of [cage.front-.05,mid,cage.back+.05])w.box(V(0,4.14,v),[5.42,.18,.17],frame,stuff.paint,.012)
  w.box(V(0,4.27,mid),[5.44,.05,long],[.20,.21,.215],stuff.paint,.005)
  for(const v of [-2.35,-5.05]){
    w.box(V(0,4.03,v),[2.0,.08,.24],[.26,.27,.28],stuff.paint,.01)
    w.box(V(0,3.985,v),[1.88,.02,.15],[2.1,2.15,2.2],stuff.lamp,.004)
  }
  // Post with the controls: one button too many.
  const {u,v}=cage.post
  w.tube([V(u,0,v),V(u,.98,v)],.055,14,frame,stuff.paint)
  w.within(new T.Matrix4().makeRotationY(-.75).multiply(new T.Matrix4().makeRotationX(-.62)).setPosition(u,1.06,v),b=>{
    b.box(V(0,0,0),[.42,.30,.09],[.62,.60,.12],stuff.paint,.02)
    for(const [x,y,tone,r] of [[-.12,.06,[.10,.55,.18],.036],[0,.06,[.70,.62,.10],.036],[.12,.06,[.72,.06,.04],.036],[.0,-.07,[.72,.06,.04],.055]])
      b.tube([V(x,y,.045),V(x,y,.062)],r+.012,16,[.6,.6,.6],stuff.steel).tube([V(x,y,.05),V(x,y,.088),V(x,y,.094)],s=>r*(s>.9?.7:1),16,tone,stuff.paint)
  })
  w.sign('lift',V(2.645,2.55,-2.7),V(0,0,-1).negate(),U,1.5,undefined,[.36,.38,.37])
  w.sign('floors',V(2.62,2.35,-4.95),V(0,0,1),U,.62,undefined,[.36,.38,.37])
  w.sign('brain',V(-2.62,2.3,-2.35),V(0,0,-1),U,1.05,undefined,[.36,.38,.37])
  w.sign('eye',V(-2.62,2.3,-3.75),V(0,0,-1),U,.5,undefined,[.36,.38,.37])
  w.sign('plate',V(-2.62,1.55,-4.95),V(0,0,-1),U,.62,undefined,[.36,.38,.37])
  w.sign('load',V(2.62,2.20,-2.7),V(0,0,1),U,1.15,undefined,[.36,.38,.37])
  // Scratched into the paint from inside, along the folds of the sheet.
  const carved=(name,v0,v1,y0,y1)=>{
    const [x,y,pw,ph]=prints[name],step=(long-.16)/88,n0=Math.ceil((cage.front-v1)/step),n1=Math.floor((cage.front-v0)/step),at=(n,h)=>V(2.70-[0,.045,.045,0][n%4]-.003,h,cage.front-n*step),e=n=>(x+pw*(1-(n-n0)/(n1-n0)))/sheetSize
    for(let n=n0;n<n1;n++)w.face(at(n+1,y0),at(n,y0),at(n,y1),at(n+1,y1),[.95,.95,.94],stuff.print,[e(n+1),1-(y+ph)/sheetSize,e(n),1-y/sheetSize])
  }
  carved('scratch',-3.62,-1.80,1.43,1.92);carved('tally',-3.62,-1.30,1.15,1.36);carved('palms',-1.78,-1.14,1.52,1.72)
  // Loudspeaker and the round eye above it.
  w.box(V(-2.2,3.72,cage.back+.12),[.30,.34,.16],black,stuff.paint,.02)
  for(let i=0;i<5;i++)w.box(V(-2.2,3.62+i*.045,cage.back+.205),[.22,.014,.01],[.3,.3,.3],stuff.steel,.002)
  return w
}
// The low gate on the far side. It sinks into the floor when the lift stands.
export function wicket(w){
  for(const y of [.18,.60,1.10])w.tube([V(-2.5,y,0),V(2.5,y,0)],.028,9,yellow,stuff.paint)
  for(let u=-2.5;u<2.51;u+=.25)w.tube([V(u,.14,0),V(u,1.10,0)],Math.abs(u)>2.4?.034:.012,7,yellow,stuff.paint)
  w.box(V(0,.60,.02),[1.3,.36,.02],yellow,stuff.hazard,.004)
  return w
}
