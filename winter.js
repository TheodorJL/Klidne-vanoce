import * as T from './vendor/three.module.min.js'
import {posts} from './light.js'

// Christmas Eve from a pale afternoon to the blue hour. Colours are given in
// display space, like everything else in the forest shaders.
const day=[
  {at:0,sun:[1.22,1.03,.78],sky:[.600,.675,.790],ground:[.520,.560,.630],air:[.640,.700,.765],glow:[.960,.880,.760]},
  {at:.34,sun:[1.34,.94,.55],sky:[.560,.610,.750],ground:[.480,.500,.590],air:[.625,.625,.690],glow:[1.02,.800,.590]},
  {at:.62,sun:[1.12,.60,.31],sky:[.450,.490,.670],ground:[.370,.380,.510],air:[.500,.455,.560],glow:[1.00,.600,.420]},
  {at:.82,sun:[.30,.21,.23],sky:[.400,.460,.640],ground:[.320,.355,.480],air:[.325,.355,.490],glow:[.580,.420,.450]},
  {at:1,sun:[.070,.085,.140],sky:[.350,.420,.600],ground:[.265,.310,.435],air:[.200,.255,.385],glow:[.250,.290,.410]}
]
// Seconds of the walk before the light starts to turn and when it is gone.
export const evening={from:360,to:1500}
export const duskAt=seconds=>T.MathUtils.smoothstep(seconds,evening.from,evening.to)
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)

export function daylightAt(seconds){
  const t=T.MathUtils.clamp((seconds-60)/(evening.to-60),0,1)
  let i=1
  while(i<day.length-1&&day[i].at<t)i++
  const a=day[i-1],b=day[i],u=T.MathUtils.clamp((t-a.at)/(b.at-a.at),0,1)
  // Snow clouds thin and thicken over a minute or so. The sun never blinks.
  const gap=.5+.5*Math.sin(seconds*.071+1.1)*Math.cos(seconds*.029)
  const veil=.62+.38*T.MathUtils.smoothstep(gap,.16,.80)
  const out={dusk:duskAt(seconds)}
  for(const key of ['sun','sky','ground','air','glow'])out[key]=mix(a[key],b[key],u)
  out.sun=out.sun.map(v=>v*veil)
  out.glow=out.glow.map((v,k)=>v*(.88+.12*veil)+.12*(1-veil)*out.air[k])
  return out
}

// Shared by all forest shaders. Standard materials (caps of the mushrooms,
// gloves, the knife) follow the same evening through the three scene lights.
export function winterLight(uniforms,{sun,hemisphere,scene}={}){
  const keys={daySun:'sun',daySky:'sky',dayGround:'ground',dayAir:'air',dayGlow:'glow'}
  uniforms.winter={value:1};uniforms.dusk={value:0}
  uniforms.lamp={value:new T.Vector4(0,0,-1,0)};uniforms.fire={value:new T.Vector4(0,0,0,0)}
  uniforms.beacon={value:new T.Vector4(0,0,0,0)};uniforms.beams={value:new T.Vector4(1,0,-1,0)};uniforms.headlight={value:new T.Vector4(0,1,0,0)}
  uniforms.posts={value:Array.from({length:posts},()=>new T.Vector3(1e3,1e3,0))}
  for(const name in keys)uniforms[name]={value:new T.Vector3()}
  let last=-1
  const linear=v=>Math.max(0,v)**2.2
  const light={
    lamps(parts){({sun,hemisphere,scene}=parts);last=-1},
    update(seconds){
      if(Math.abs(seconds-last)<.05)return
      last=seconds
      const now=daylightAt(seconds)
      uniforms.dusk.value=now.dusk
      for(const [name,key] of Object.entries(keys))uniforms[name].value.fromArray(now[key])
      if(sun){
        sun.color.setRGB(...now.sun.map(v=>linear(v/1.4)));sun.intensity=2.1
        hemisphere.color.setRGB(...now.sky.map(linear));hemisphere.groundColor.setRGB(...now.ground.map(linear))
        hemisphere.intensity=2.4
        scene.environmentIntensity=.34*(1-.72*now.dusk)
        scene.fog?.color.setRGB(...now.air.map(linear))
      }
    }
  }
  light.update(0)
  return light
}
