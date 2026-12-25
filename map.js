import {random,trail,cross,zones,sign,radius,loopRadius,glen,nursery,district} from './ecology.js'

const tau=2*Math.PI, span=2*(radius+8)
const washes={briza:'#aabb78',borovice:'#789877',smrk:'#688c6e',dub:'#a9a462',buk:'#83a16c',okraj:'#f1d996'}
const ink={briza:'#8b994a',borovice:'#42755a',smrk:'#315f4c',dub:'#887b38',buk:'#647d39'}

const bare={briza:'#a9a6a0',dub:'#8f8172',buk:'#98a0a0'}
const frost={briza:'#e4e9ea',borovice:'#c9d8df',smrk:'#bccdd6',dub:'#dfe2e0',buk:'#d5dee0',okraj:'#f6f6f1'}

// Use the survey coordinates directly. The top of the chart is north (−z).
function terrain(p,world,snowy){
  const wash=snowy?frost:washes
  const rand=random(world.seed+1)
  p.fillStyle=snowy?'#eef0ee':'#ded9ad';p.fillRect(-radius,-radius,2*radius,2*radius)
  for(const [kind,x,z] of zones){
    const c=wash[kind],r=kind==='okraj'?11:radius*.78
    const g=p.createRadialGradient(x,z,0,x,z,r)
    g.addColorStop(0,c);g.addColorStop(.57,c+'bb');g.addColorStop(1,c+'00')
    p.fillStyle=g;p.fillRect(x-r,z-r,r*2,r*2)
  }
  // Stipple the washes using the same irregular boundaries as the stands.
  for(let i=0;i<radius*radius;i++){
    const a=rand()*tau,d=Math.sqrt(rand())*radius,x=d*Math.cos(a),z=d*Math.sin(a)
    const young=nursery(x,z),wet=glen(x,z)
    p.beginPath();p.arc(x,z,.35+rand()*2.2,0,tau)
    p.fillStyle=snowy?young>.2?'#ffffff4a':wet>.15?'#6f9db54a':rand()<.5?'#2d4a5a0b':'#ffffff26':young>.2?'#b8ce783b':wet>.15?'#548f8c49':rand()<.5?'#2145290c':'#fffde115'
    p.fill()
  }
  p.globalAlpha=.6
  for(const {x,z,type,r,h} of world.trees){
    if(x*x+z*z>(radius+2)**2)continue
    p.fillStyle=snowy&&type!=='smrk'&&type!=='borovice'?bare[type]:ink[type]
    p.beginPath()
    if(type==='smrk'||type==='borovice'){
      const s=h<9?.72:1
      p.moveTo(x,z-1.6*s);p.lineTo(x-.83*s,z+.48*s);p.lineTo(x+.83*s,z+.48*s);p.closePath()
    }else p.arc(x,z,r*2.7+.35,0,tau)
    p.fill()
  }
  p.globalAlpha=1
}

function paths(p,snowy){
  // A single outline followed by the pale centres leaves each junction open.
  p.beginPath()
  p.moveTo(loopRadius(0),0)
  for(let i=1;i<=360;i++){
    const a=tau*i/360,r=loopRadius(a)
    p.lineTo(r*Math.cos(a),r*Math.sin(a))
  }
  p.closePath()
  const edge=radius+2
  p.moveTo(trail(-edge),-edge)
  for(let z=-edge;z<=edge;z+=.2)p.lineTo(trail(z),z)
  p.moveTo(-edge,cross(-edge))
  for(let x=-edge;x<=edge;x+=.2)p.lineTo(x,cross(x))
  p.strokeStyle=snowy?'#7b858aa8':'#916743ad';p.lineWidth=1.65;p.stroke()
  p.strokeStyle=snowy?'#fffdf6':'#ffecc2';p.lineWidth=1.06;p.stroke()
}

// Something stands in the forest that no surveyor has ever drawn. Whoever
// owns this map has added it with a pencil.
function intruder(p,{x,z,yaw}){
  p.save();p.translate(x,z);p.rotate(-yaw)
  for(const [u,v,r,a] of [[-2,-9,3.4,.20],[1.5,-13,4.4,.15],[5,-17.5,5.2,.10],[0,-6,2.6,.26]]){
    const g=p.createRadialGradient(u,v,0,u,v,r)
    g.addColorStop(0,'rgba(58,40,40,'+2*a+')');g.addColorStop(.6,'rgba(70,48,46,'+a+')');g.addColorStop(1,'rgba(70,48,46,0)')
    p.fillStyle=g;p.beginPath();p.arc(u,v,r,0,tau);p.fill()
  }
  p.fillStyle='#4d4a4c';p.strokeStyle='#2b2627';p.lineWidth=.4;p.lineJoin='round'
  p.beginPath();p.rect(-5.4,-6.2,10.8,6.2);p.fill();p.stroke()
  p.fillStyle='#a5322a';p.beginPath();p.rect(-1.6,-1.1,3.2,2.2);p.fill();p.stroke()
  p.restore()
}

// Reserve the symbols first, then move type just far enough to clear them.
// Measuring in map metres also works on phones with a different font fallback.
function labels(p,player,target,size,{snowy,mark}={}){
  const blocked=[{...player,w:3.75,h:3.75},{...sign,w:2.2,h:2.2}]
  if(target)blocked.push({...target,w:2.2,h:2.2})
  if(mark)blocked.push({x:mark.x+1,z:mark.z-3,w:6,h:4.6})
  const sites=[...mark?[[mark.x,mark.z+4,mark.name]]:[],[-37,-15],[38,0],[29,-30],[-19,35],[-25,12],[-18,-27],
    [10,-22],[0,-8],[21,14],[1,15],[0,33,'U Tří smrků']]
  p.textBaseline='middle';p.textAlign='center';p.lineJoin='round'
  for(const [x0,z0,landmark] of sites){
    const name=landmark||district(x0,z0),font=landmark?size*.92:size
    p.font='bold '+font+'px Georgia, serif'
    const w=p.measureText(name).width/2+.92,h=font*.55+.6
    let best=null,score=Infinity
    for(let dz=-12;dz<=12;dz+=1.5)for(let dx=-9;dx<=9;dx+=1.5){
      const x=x0+dx,z=z0+dz,d=dx*dx+dz*dz
      if(d>=score||Math.hypot(Math.abs(x)+w,Math.abs(z)+h)>radius-1)continue
      if(blocked.some(b=>Math.abs(x-b.x)<w+b.w&&Math.abs(z-b.z)<h+b.h))continue
      const cost=d+(!landmark&&district(x,z)!==name?42:0)
      if(cost<score){best={x,z,w,h};score=cost}
    }
    if(!best)continue
    blocked.push(best)
    p.lineWidth=font*.24;p.strokeStyle=snowy?'#f7f6ef':'#f6ecc9';p.fillStyle=landmark?'#562d1b':'#193a27'
    p.strokeText(name,best.x,best.z);p.fillText(name,best.x,best.z)
  }
}

export function drawMap(canvas,world,player,guide,winter={}){
  const p=canvas.getContext('2d'),target=guide&&guide!==sign?guide:null
  canvas.width=canvas.height=1152
  const scale=canvas.width/span,size=Math.max(3.55,Math.min(4.5,11.8*span/(canvas.clientWidth||380)))
  p.save();p.translate(canvas.width/2,canvas.height/2);p.scale(scale,scale)
  p.save();p.beginPath();p.arc(0,0,radius,0,tau);p.clip()
  terrain(p,world,winter.snowy);paths(p,winter.snowy)
  if(winter.mark)intruder(p,winter.mark)
  p.strokeStyle='#fff3d4';p.lineWidth=.56
  if(target){
    p.setLineDash([.78,.65]);p.beginPath();p.moveTo(player.x,player.z);p.lineTo(target.x,target.z);p.stroke();p.setLineDash([])
    p.fillStyle='#ec942e';p.beginPath();p.arc(target.x,target.z,1.68,0,tau);p.fill();p.stroke()
  }
  p.beginPath();p.arc(sign.x,sign.z,1.82,0,tau);p.fillStyle='#a44930';p.fill();p.stroke()
  labels(p,player,target,size,winter)
  p.restore()
  p.beginPath();p.arc(0,0,radius,0,tau);p.strokeStyle='#998760';p.lineWidth=.34;p.stroke()
  p.fillStyle='#615535';p.font='bold 3.65px Georgia, serif';p.textAlign='center';p.textBaseline='middle'
  p.fillText('S',0,-radius-5.45)
  p.translate(player.x,player.z);p.rotate(player.yaw)
  p.beginPath();p.moveTo(0,-3.22);p.lineTo(-2.2,2.52);p.lineTo(0,1.38);p.lineTo(2.2,2.52);p.closePath()
  p.fillStyle='#114973';p.lineJoin='round';p.lineWidth=.61;p.strokeStyle='white';p.fill();p.stroke()
  p.restore()
}
