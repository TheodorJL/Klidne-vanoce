// Somebody has sunk a gigantic bunker into the forest behind the clearing.
// Only December knows about it. These are plain numbers, so that the plan of
// the forest, the snow, the building and the people all agree on them.
const {sin,cos,min,max,abs,hypot,exp}=Math
const smooth=(x,a,b)=>{const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
export const gate={x:8,z:-26.2,yaw:-.30}
const s0=sin(gate.yaw),c0=cos(gate.yaw)

// u runs along the front wall, v leads out of the door towards the clearing.
export const toSite=(x,z)=>{const X=x-gate.x,Z=z-gate.z;return [X*c0-Z*s0,X*s0+Z*c0]}
export const fromSite=(u,v)=>({x:gate.x+u*c0+v*s0,z:gate.z-u*s0+v*c0})

// Metres. The ramp falls between two walls to the door, the roof lies under
// a mound that is held back by the front wall.
export const plan={ramp:11.5,apron:2.4,half:2.8,wall:.5,depth:3.1,rise:3.4,front:11,thick:.95,door:{half:2.5,high:4.3},roof:{half:6,back:-7.5,slope:4.8}}
// Where the card is asked for.
export const reader={u:-2.05,v:1.55}
export const vents=[{u:-4.1,v:-4.5,r:1.45,h:2.5},{u:4.3,v:-4.8,r:1.45,h:3.1},{u:.1,v:-6.7,r:1.7,h:3.8}]
export const stacks=[{u:-7.4,v:-7.2,r:.46,h:12.5},{u:7.9,v:-7.9,r:.40,h:10.2}]
// Cold water comes from the west, the hot returns leave through the trees.
export const inflow=[{u:-4.95,r:.62,end:9.6},{u:-6.65,r:.62,end:10.8}]
export const outflow=[{u:5.0,v:4.5,r:.52,end:25.6},{u:6.35,v:5.95,r:.52,end:24.2}]

const inside=(u,v,m)=>
  abs(u)<plan.front+.4+m&&v>-12.4-m&&v<1.4+m||abs(u)<4.4+m&&v>0&&v<plan.ramp+1||hypot(u,v-14.6)<4.9+m||
  u>-8+m*-1&&u<-3&&v>0&&v<12.2+m||u>3&&u<27+m&&v>3-m&&v<7.4+m
// True where nothing else may stand, with a margin in metres.
export function built(x,z,margin=0){const [u,v]=toSite(x,z);return inside(u,v,margin)}
// The same area as circles for everything that plans with footprints.
export function claim(){
  const list=[]
  for(let u=-14;u<=29;u+=1.1)for(let v=-14;v<=21;v+=1.1)if(inside(u,v,0))list.push({...fromSite(u,v),r:.8})
  return list
}

// Floor of the ramp above the threshold: level in front of the door, then up.
// Beyond its upper end the snow has been pushed level for the lorries.
export const slope=v=>plan.depth*smooth(v,plan.apron-1.2,plan.ramp+1.5)/smooth(plan.ramp,plan.apron-1.2,plan.ramp+1.5)
export function groundwork(elevation){
  let base=0
  for(const u of [-2,0,2]){const p=fromSite(u,plan.ramp);base+=elevation(p.x,p.z)/3}
  base+=.10
  const floor=base-plan.depth,crest=base+plan.rise,{roof,half,wall,ramp,front,thick}=plan
  const mound=(u,v)=>1-smooth(hypot(max(0,abs(u)-roof.half),max(0,roof.back-v)),0,roof.slope)
  return {
    base,floor,crest,mound,
    // Top of the front wall. Its wings follow the mound down to the ground.
    top:u=>floor+(crest+.42-floor)*max(0,mound(u,-1)),
    // Finished surface and the depth of the snow on it, or null outside.
    lay(x,z,y,h){
      const [u,v]=toSite(x,z)
      if(abs(u)>front+3||v<-14||v>ramp+7)return null
      const yard=(1-smooth(v,ramp+.6,ramp+6.5))*smooth(v,ramp-3.5,ramp-.4)*(1-smooth(abs(u),half+1.2,half+5))
      if(yard>0)y+=(base+.02-y)*yard
      if(abs(u)<half+wall/2&&v>-thick/2&&v<ramp)return [floor+slope(v),0]
      if(v>-thick/2){
        // Wind piles snow against the walls.
        const wallside=max(0,abs(u)-half-wall)
        if(v<0)return [y,h]
        const drift=(abs(u)<front?.30*exp(-v/.55):0)+(v<ramp?.16*exp(-wallside/.45):0)
        return [y+drift,h+drift]
      }
      const w=mound(u,v)
      if(w<=0)return null
      let thickness=.20,high=y+(crest-y)*w
      high+=w*(.10*sin(u*.9+v*.6)+.07*sin(v*1.3-u*.4))
      // Warm air keeps the ground around the shafts bare.
      for(const p of vents)thickness*=smooth(hypot(u-p.u,v-p.v)-p.r+.12*sin(u*5+v*3),.10,1.05)
      return [high-(.20-thickness)*w,h+(thickness-h)*w]
    }
  }
}
