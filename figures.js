import {part} from './loading.js'
import * as T from './vendor/three.module.min.js'
import {lighting} from './light.js'
import {texturePath} from './mobile.js'

const {PI,sin,cos,min,max,abs,hypot,floor,sqrt,random}=Math
const clamp=(v,l,h)=>max(l,min(h,v))
const smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}

// One compact file holds the scanned people and animals, their skeletons and
// the recorded movements. scripts/figures/ describes how it was made.
// More movements and people come in packs of the same kind.
const packs=['lide.bin','pohyby.bin','policie.bin']
let loading
export function figureData(){
  const load=file=>new T.FileLoader().setResponseType('arraybuffer').loadAsync('./art/'+file,e=>part(file,e.loaded)).then(unpack)
  return loading??=Promise.all(packs.map((file,i)=>i?load(file).catch(()=>({people:{},clips:{}})):load(file)))
    .then(parts=>({people:Object.assign({},...parts.map(p=>p.people)),clips:Object.assign({},...parts.map(p=>p.clips))}))
    .catch(e=>{loading=null;throw e})
}
export function unpack(buffer){
  const view=new DataView(buffer),size=view.getUint32(4,true),at=8+size
  if(view.getUint32(0,true)!==0x4c494445)throw Error('Neznámý formát postav')
  const {people,clips}=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,size)))
  for(const p of Object.values(people)){
    const n=p.verts,packed=new Int16Array(buffer,at+p.pos,3*n),position=new Float32Array(3*n)
    for(let i=0;i<3*n;i++)position[i]=packed[i]/12000
    p.position=position
    p.normals=new Int8Array(buffer,at+p.normal,4*n)
    p.uvs=new Uint16Array(buffer,at+p.uv,2*n)
    p.skin=new Uint8Array(buffer,at+p.joints,4*n)
    p.weight=new Uint8Array(buffer,at+p.weights,4*n)
    p.triangles=new Uint16Array(buffer,at+p.faces,p.index)
    bindPose(p)
  }
  for(const c of Object.values(clips)){
    const total=c.keys.reduce((a,b)=>a+b,0),packed=new Int16Array(buffer,at+c.quat,4*total)
    c.rotation=new Float32Array(4*total)
    for(let i=0;i<4*total;i++)c.rotation[i]=packed[i]/32767
    const move=new Int16Array(buffer,at+c.pos,3*c.frames)
    c.motion=Float32Array.from(move,v=>v/12000)
    c.start=[];let first=0
    for(const keys of c.keys){c.start.push(first);first+=4*keys}
    // A stride ends on the pose it began with. Idle loops do not repeat it.
    c.period=c.speed?c.frames-1:c.frames
    c.seconds=(c.loop?c.period:c.frames-1)/c.rate
  }
  return {people,clips}
}

// Quaternions and vectors live in flat arrays. A crowd of ten needs about
// two thousand joint rotations per frame and none of them allocates.
export function multiply(o,k,a,i,b,j){
  const ax=a[i],ay=a[i+1],az=a[i+2],aw=a[i+3],bx=b[j],by=b[j+1],bz=b[j+2],bw=b[j+3]
  o[k]=aw*bx+ax*bw+ay*bz-az*by
  o[k+1]=aw*by-ax*bz+ay*bw+az*bx
  o[k+2]=aw*bz+ax*by-ay*bx+az*bw
  o[k+3]=aw*bw-ax*bx-ay*by-az*bz
}
export function turn(o,k,q,i,v,j){
  const x=q[i],y=q[i+1],z=q[i+2],w=q[i+3],a=v[j],b=v[j+1],c=v[j+2]
  const tx=2*(y*c-z*b),ty=2*(z*a-x*c),tz=2*(x*b-y*a)
  o[k]=a+w*tx+y*tz-z*ty;o[k+1]=b+w*ty+z*tx-x*tz;o[k+2]=c+w*tz+x*ty-y*tx
}
export function between(o,ax,ay,az,bx,by,bz){
  // Shortest rotation taking one direction onto another.
  const la=hypot(ax,ay,az)||1,lb=hypot(bx,by,bz)||1
  const w=1+(ax*bx+ay*by+az*bz)/(la*lb)
  if(w<1e-5){o[0]=0;o[1]=1;o[2]=0;o[3]=0;return o}
  const x=(ay*bz-az*by)/(la*lb),y=(az*bx-ax*bz)/(la*lb),z=(ax*by-ay*bx)/(la*lb),l=hypot(x,y,z,w)
  o[0]=x/l;o[1]=y/l;o[2]=z/l;o[3]=w/l
  return o
}
export const axisTurn=(o,x,y,z,a)=>{const s=sin(a/2);o[0]=x*s;o[1]=y*s;o[2]=z*s;o[3]=cos(a/2);return o}

function bindPose(p){
  const n=p.bones.length
  p.offset=new Float32Array(3*n);p.local=new Float32Array(4*n)
  p.bindP=new Float32Array(3*n);p.bindQ=new Float32Array(4*n)
  p.at=Object.fromEntries(p.bones.map((name,i)=>[name,i]))
  for(let i=0;i<n;i++){
    for(let k=0;k<3;k++)p.offset[3*i+k]=p.rest[7*i+k]
    for(let k=0;k<4;k++)p.local[4*i+k]=p.rest[7*i+3+k]
    const a=p.parents[i]
    if(a<0){
      p.bindP.set(p.offset.subarray(0,3));p.bindQ.set(p.local.subarray(0,4));continue
    }
    turn(p.bindP,3*i,p.bindQ,4*a,p.offset,3*i)
    for(let k=0;k<3;k++)p.bindP[3*i+k]+=p.bindP[3*a+k]
    multiply(p.bindQ,4*i,p.bindQ,4*a,p.local,4*i)
  }
}

// Teeth, tongue and palate lie behind the lips, where no sky gets in.
function mouthOf(p){
  const n=p.position.length/3,inside=new Uint8Array(n),jaw=p.at.MBottomLip,lip=p.at.MUpperLip
  if(jaw===undefined||lip===undefined)return inside
  // A point is inside when another layer of the face lies in front of it.
  const at=p.position,t=p.triangles,mid=(p.bindP[3*jaw+1]+p.bindP[3*lip+1])/2,back=p.bindP[3*jaw+2]-.05,sheet=[]
  const by=i=>abs(at[3*i])<.045&&abs(at[3*i+1]-mid)<.035&&at[3*i+2]>back
  for(let i=0;i<t.length;i+=3)if(by(t[i])&&by(t[i+1])&&by(t[i+2]))sheet.push(3*t[i],3*t[i+1],3*t[i+2])
  for(let i=0;i<n;i++){
    const x=at[3*i],y=at[3*i+1],z=at[3*i+2]
    if(!by(i)||y>mid+.018)continue
    let front=z
    for(let k=0;k<sheet.length;k+=3){
      const a=sheet[k],b=sheet[k+1],c=sheet[k+2],ax=at[a]-x,ay=at[a+1]-y,bx=at[b]-x,by=at[b+1]-y,cx=at[c]-x,cy=at[c+1]-y
      const u=bx*cy-by*cx,v=cx*ay-cy*ax,w=ax*by-ay*bx
      if((u<0||v<0||w<0)&&(u>0||v>0||w>0))continue
      const area=u+v+w;if(abs(area)<1e-12)continue
      front=max(front,(u*at[a+2]+v*at[b+2]+w*at[c+2])/area)
    }
    inside[i]=255*clamp((front-z)/.03,0,1)
  }
  return inside
}
export function figureGeometry(p){
  if(p.geometry)return p.geometry
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(p.position,3))
  g.setAttribute('normal',new T.BufferAttribute(p.normals,4,true))
  g.setAttribute('uv',new T.BufferAttribute(p.uvs,2,true))
  g.setAttribute('skinIndex',new T.BufferAttribute(p.skin,4))
  g.setAttribute('skinWeight',new T.BufferAttribute(p.weight,4,true))
  g.setAttribute('inside',new T.BufferAttribute(mouthOf(p),1,true))
  g.setIndex(new T.BufferAttribute(p.triangles,1))
  g.boundingSphere=new T.Sphere(new T.Vector3(0,p.bones.length>40?.9:.45,0),1.6)
  return p.geometry=g
}

// Torso, arms and head take a gesture while the legs keep walking.
const upper={Spine:.15,Spine1:.55,Spine2:1,Neck:1,Head:1}
const upperBody=name=>/^[LR] (Clavicle|UpperArm|Forearm|Hand|Finger)/.test(name)?1:upper[name]||0
// Offsets in millimetres along the head's own axes: left, up, forward. Both
// sides of a face are written once, `one` belongs to a single side.
const both={
  EyeBlinkTop:{blink:[0,-9.6,.8],glare:[0,-3.7,.2],wide:[0,2.6,-.3],sad:[0,-2.4,.2],squint:[0,-4.2,.4],down:[0,-5.2,.5]},
  EyeBlinkBottom:{blink:[0,1.9,.2],glare:[0,2.4,.1],smile:[0,2.1,.3],wide:[0,-1,0],squint:[0,3.1,.3],sneer:[0,1.5,.2],down:[0,-.8,0]},
  InnerEyebrow:{glare:[-3.4,-6.4,1.7],wide:[0,7.2,0],sad:[-1.8,5.6,.6],squint:[-1,-2.4,.8],sneer:[-1.2,-2.6,.8],lift:[0,3.4,0]},
  OuterEyebrow:{glare:[0,2,0],wide:[0,6.2,0],sad:[0,-3.2,0],squint:[0,-1.6,.3],lift:[0,3.1,0]},
  MouthCorner:{smile:[5.2,7.4,-4.6],glare:[-1.4,-4.6,0],sad:[-.6,-5.4,-.6],sneer:[1.2,1,-.6],round:[-6.5,0,2.4]},
  Cheek:{smile:[3.2,6.2,1.7],squint:[.4,2.4,.6],sneer:[.6,3.2,1]},
  Caninus:{smile:[2,4,-.9],glare:[0,1,0],sneer:[.4,3.6,.6]},
  Upperlip:{open:[0,1.2,0],round:[-2.2,.2,2.8],sneer:[0,1.8,.5]},
  MouthBottom:{round:[-2.4,0,2.4],sad:[0,.2,.5]}
}
const face={
  MMiddleEyebrow:{glare:[0,-5.4,1.8],wide:[0,5.6,0],sad:[0,3.4,.4],squint:[0,-2.2,.8],sneer:[0,-2,.8],lift:[0,3.2,0]},
  MUpperLip:{open:[0,1.4,0],round:[0,.4,3.2],glare:[0,-.7,-.4],sneer:[0,1.9,.5]},
  MBottomLip:{round:[0,0,3.4],glare:[0,.5,-.3],sad:[0,.3,1.1]},MNose:{sneer:[0,1.2,-.2]}
}
for(const name in both)for(const [side,k] of [['L',1],['R',-1]])face[side+name]=Object.fromEntries(Object.entries(both[name]).map(([m,[x,y,z]])=>[m,[k*x,y,z]]))
const one=(name,mood,offset)=>{face[name][mood]=offset}
one('LMouthCorner','smirk',[4.8,5.6,-3.8]);one('LCheek','smirk',[2.4,5,1.2]);one('LEyeBlinkBottom','smirk',[0,1.8,.2]);one('RMouthCorner','smirk',[.6,-1,0])
one('ROuterEyebrow','raise',[0,7,.2]);one('RInnerEyebrow','raise',[0,4,0]);one('REyeBlinkTop','raise',[0,1.5,-.2]);one('LInnerEyebrow','raise',[-1.6,-3.2,1]);one('LEyeBlinkTop','raise',[0,-1.9,.2])
const moods=['glare','smile','wide','sad','squint','sneer','smirk','raise']
const Q=new Float32Array(4),R=new Float32Array(4),V=new Float32Array(3),U=new Float32Array(3)
const legs=[['L Thigh','L Calf','L Foot','L Toe0'],['R Thigh','R Calf','R Foot','R Toe0']]
// How a look and a lean spread over the spine.
const gazing={Spine2:.22,Neck:.28,Head:.5},leaning={Pelvis:.42,Spine1:.26,Spine2:.32},nodding={Neck:.4,Head:.6}
// Lean forward, to the left and turn left, sink, step aside and forward, then
// the same three turns of the head. Muscles follow a goal, blows make it swing.
export const lean=0,roll=1,twist=2,dip=3,aside=4,ahead=5,nod=6,tip=7,shake=8
const swing=[9.5,9.5,9.5,13,12,12,14,13,14],damp=[.4,.4,.42,.55,.6,.6,.4,.4,.38]
const mixed=(o,k,a,i,b,j,t)=>{
  let dot=0,l=0
  for(let c=0;c<4;c++)dot+=a[i+c]*b[j+c]
  const s=dot<0?-t:t
  for(let c=0;c<4;c++){const v=a[i+c]*(1-t)+b[j+c]*s;o[k+c]=v;l+=v*v}
  l=1/sqrt(l)
  for(let c=0;c<4;c++)o[k+c]*=l
}

const soft=w=>w*w*(3-2*w)
export class Figure{
  constructor(data,name){
    const model=this.model=data.people[name],n=model.bones.length
    this.clips=data.clips
    this.pose=new Float32Array(4*n);this.rotation=new Float32Array(4*n);this.position=new Float32Array(3*n)
    this.offset=model.offset.slice();this.pose.set(model.local)
    this.size=new Float32Array(3*n).fill(1)
    this.root=new Float32Array(3);this.layers=[];this.maps={}
    this.x=this.y=this.z=this.yaw=0;this.scale=1
    this.lift=[0,0];this.sink=0
    this.look=null;this.gaze=[0,0];this.turnV=[0,0];this.neck=1.22;this.lookWeight=0;this.sharp=1;this.heed=1
    this.mood=Object.fromEntries([...moods,'blink','open','round','lift','down'].map(k=>[k,0]));this.moodGoal={}
    // Small twitches nobody orders, and eyes that get there before the head.
    this.quirks=['raise','smirk','squint'];this.twitch={k:'raise',v:0,left:0,next:2+6*random()};this.loud=0
    this.eye=[0,0];this.dart=[0,0];this.dartAt=0
    this.jaw=0;this.blinkAt=1.5+this.model.verts%7*.3;this.time=0
    this.face=model.bones.map((name,i)=>[i,face[name]]).filter(([,f])=>f)
    this.upper=Float32Array.from(model.bones,upperBody)
    // Nobody moves in step with his neighbour.
    this.phase=random();this.pace=.93+.14*random()
    const share=table=>Float32Array.from(model.bones,name=>table[name]||0)
    this.gazeShare=share(gazing);this.leanShare=share(leaning);this.nodShare=share(nodding)
    this.muscle=new Float32Array(9);this.muscleV=new Float32Array(9);this.want=new Float32Array(9);this.haste=7
    this.shock=new Float32Array(9);this.shockV=new Float32Array(9)
    this.body=new Float32Array(9);this.moved=false
    this.steps=new Float32Array(6);this.straight=new Float32Array(7);this.thigh=[model.at['L Thigh'],model.at['R Thigh']]
    if(model.at['L Clavicle']!==undefined&&model.at['L Hand']!==undefined)this.arms=['L','R'].map(side=>new Arm(model,side))
    const width=max(4,Math.ceil(sqrt(4*n)/4)*4)
    this.matrices=new Float32Array(4*width*width)
    const texture=new T.DataTexture(this.matrices,width,width,T.RGBAFormat,T.FloatType)
    texture.needsUpdate=true
    // Three only needs these two members of a skeleton to draw skinned meshes.
    this.skeleton={boneTexture:texture,update(){}}
    this.object=new T.Group();this.object.matrixAutoUpdate=false
    this.props=[]
  }
  mesh(material,hair){
    const g=figureGeometry(this.model),add=(mat,start,count)=>{
      const part=new T.BufferGeometry()
      for(const [k,a] of Object.entries(g.attributes))part.setAttribute(k,a)
      part.setIndex(g.index);part.setDrawRange(start,count);part.boundingSphere=g.boundingSphere
      return this.skinned(part,mat)
    }
    const body=add(material,0,this.model.solid)
    if(hair&&this.model.index>this.model.solid)this.hair=add(hair,this.model.solid,this.model.index-this.model.solid)
    return body
  }
  skinned(geometry,material){
    const m=new T.SkinnedMesh(geometry,material)
    m.bindMode=T.DetachedBindMode
    m.skeleton=this.skeleton;m.boundingSphere=geometry.boundingSphere
    m.matrixAutoUpdate=false;m.frustumCulled=false
    m.raycast=()=>{}
    this.object.add(m)
    return m
  }
  // A hat, basket or rifle follows one bone. Its matrix is given in the
  // coordinates of the standing figure, in metres.
  attach(bone,node){
    node.matrixAutoUpdate=false
    this.object.add(node)
    node.updateMatrix()
    this.props.push({i:this.model.at[bone],node,rest:node.matrix.clone()})
    return node
  }
  map(name){
    if(this.maps[name])return this.maps[name]
    const {bones}=this.clips[name]
    return this.maps[name]=Int16Array.from(this.model.bones,b=>bones.indexOf(b))
  }
  // Cross-fade to a movement. Repeating the current one does nothing.
  play(name,{fade=.35,rate=1,at,mask=false,once=false}={}){
    const group=this.layers.filter(l=>l.mask===mask)
    const last=group.at(-1)
    const clip=this.clips[name]
    if(last&&last.name===name&&last.goal){last.rate=clip.loop&&!clip.speed?rate*this.pace:rate;return last}
    // Down to the ground or up from it takes its time, whoever asks.
    if(!mask&&fade&&last){const drop=abs(this.root[1]-this.model.offset[1]/clip.height*clip.motion[1]);fade=max(fade,min(1.1,drop*1.9))}
    for(const l of group)l.goal=0,l.fade=fade
    const loose=clip.loop&&!clip.speed
    const layer={name,clip,time:at??(loose?(this.phase*clip.seconds+this.time)%clip.seconds:0),rate:loose?rate*this.pace:rate,mask,once,weight:fade?0:1,speed:0,goal:1,fade}
    this.layers.push(layer)
    return layer
  }
  rest(mask=true,fade=.35){for(const l of this.layers)if(l.mask===mask)l.goal=0,l.fade=fade}
  playing(name){return this.layers.some(l=>l.name===name&&l.goal)}
  advance(dt){
    this.time+=dt
    for(const l of this.layers){
      l.time+=dt*l.rate
      if(l.fade){
        // A change of mind in the middle of a fade turns round softly.
        const way=Math.sign(l.goal-l.weight)/l.fade
        l.speed+=(way-l.speed)*min(1,dt*16);l.weight=clamp(l.weight+l.speed*dt,0,1)
        if(l.weight===l.goal)l.speed=0
      }else l.weight=l.goal
      if(l.once&&l.goal&&l.time>l.clip.seconds-l.fade)l.goal=0
    }
    this.layers=this.layers.filter((l,i,a)=>l.weight>0||l.goal>0)
    const {twitch}=this,talks=this.jaw>.02
    if((twitch.left-=dt)<0&&(twitch.next-=dt*(talks?2.4:1))<0){
      twitch.k=this.quirks[floor(random()*this.quirks.length)];twitch.v=.35+.5*random();twitch.left=.6+1.7*random();twitch.next=3+7*random()
    }
    for(const k of moods){
      const goal=clamp((this.moodGoal[k]||0)+(twitch.left>0&&twitch.k===k&&!this.asleep?twitch.v:0),0,1)
      this.mood[k]+=(goal-this.mood[k])*min(1,dt*(k==='wide'&&goal?11:5.5))
    }
    // Eyebrows go up with the words that matter.
    this.loud+=(this.jaw-this.loud)*min(1,dt*2.2)
    this.mood.lift+=(clamp((this.jaw-this.loud)*2.6,0,1)-this.mood.lift)*min(1,dt*9)
    if((this.blinkAt-=dt)<0)this.blinkAt=random()<.16?.26:1.4+3.9*random()
    this.mood.blink=this.asleep?1:smooth(.075-abs(this.blinkAt-.09),0,.05)
    const open=clamp(max(this.jaw,this.asleep?0:.20*this.mood.wide),0,1)
    this.mood.open=open
    this.mood.round=open*(.5+.5*sin(this.time*9.1))*.8
  }
  blend(){
    const {pose,model,root}=this,n=model.bones.length
    pose.fill(0);root.fill(0)
    let total=0
    for(const l of this.layers)if(!l.mask)total+=soft(l.weight)
    if(!total){pose.set(model.local);root.set(model.offset.subarray(0,3))}
    else for(const l of this.layers)if(!l.mask){
      this.sample(l,soft(l.weight)/total,null)
    }
    for(let j=0;j<n;j++){
      const k=4*j,s=hypot(pose[k],pose[k+1],pose[k+2],pose[k+3])
      if(s<1e-4)for(let i=0;i<4;i++)pose[k+i]=model.local[k+i]
      else for(let i=0;i<4;i++)pose[k+i]/=s
    }
    for(const l of this.layers)if(l.mask)this.sample(l,soft(l.weight),this.upper)
  }
  sample({name,clip,time},w,mask){
    const {pose,root,model}=this,map=this.map(name),{keys,start,rotation,frames,period,rate,loop}=clip
    let f=time*rate
    f=loop?(f%period+period)%period:clamp(f,0,frames-1)
    const a=min(floor(f),frames-1),t=f-a,b=a+1<frames?a+1:loop?0:a
    for(let j=0;j<map.length;j++){
      const track=map[j]
      if(track<0)continue
      const many=keys[track]>1,i=start[track]+(many?4*a:0),k=start[track]+(many?4*b:0)
      let dot=0
      for(let c=0;c<4;c++)dot+=rotation[i+c]*rotation[k+c]
      const s=dot<0?-t:t
      let l=0
      for(let c=0;c<4;c++){Q[c]=rotation[i+c]*(1-t)+rotation[k+c]*s;l+=Q[c]*Q[c]}
      l=1/sqrt(l)
      const o=4*j
      let side=0
      for(let c=0;c<4;c++)side+=pose[o+c]*Q[c]
      const sign=side<0?-l:l
      if(!mask)for(let c=0;c<4;c++)pose[o+c]+=w*sign*Q[c]
      else if(mask[j]){
        const m=w*mask[j];let r=0
        for(let c=0;c<4;c++){pose[o+c]=pose[o+c]*(1-m)+sign*Q[c]*m;r+=pose[o+c]**2}
        r=1/sqrt(r)
        for(let c=0;c<4;c++)pose[o+c]*=r
      }
    }
    if(!mask){
      const k=model.offset[1]/clip.height
      for(let c=0;c<3;c++)root[c]+=w*k*(clip.motion[3*a+c]*(1-t)+clip.motion[3*b+c]*t)
    }
  }
  // Turn the neck and head, then the eyes, towards a point in the forest.
  aim(dt){
    const {look,model}=this,at=model.at
    let yaw=0,pitch=0,goal=0
    if(look){
      const dx=look.x-this.x,dz=look.z-this.z,d=hypot(dx,dz)
      if(d>.05){
        yaw=Math.atan2(dx,dz)-this.yaw
        yaw-=2*PI*Math.round(yaw/(2*PI))
        // Somebody who walks past behind him: he keeps looking over the same shoulder.
        if(abs(yaw)>1.7&&yaw*this.gaze[0]<-.02)yaw-=2*PI*Math.sign(yaw)
        pitch=Math.atan2((look.y??this.y+1.6)-(this.y+(this.eyes||1.62)*this.scale),d)
        goal=smooth(2.5-abs(yaw),0,.75)*this.heed
      }
    }
    this.lookWeight+=(goal-this.lookWeight)*min(1,dt*5.5)
    // A head has weight: it starts softly, never whips round and stops softly.
    const quick=8.5*this.sharp
    for(let i=0;i<2;i++){
      const to=(i?clamp(pitch,-.6,.5):clamp(yaw,-this.neck,this.neck))*this.lookWeight,x=clamp(this.gaze[i]-to,-.72/this.sharp,.72/this.sharp),near=this.gaze[i]-x,e=Math.exp(-quick*dt),m=(this.turnV[i]+quick*x)*dt
      this.turnV[i]=(this.turnV[i]-quick*m)*e;this.gaze[i]=near+(x+m)*e
    }
    // The eyes jump at once to what the head only turns to, and never rest.
    if((this.dartAt-=dt)<0){const far=this.lookWeight>.5?.035:.13;this.dartAt=.35+1.9*random()**2;this.dart[0]=far*(2*random()-1);this.dart[1]=far*.6*(2*random()-1)}
    const w=look?goal:0,ex=clamp((yaw-this.gaze[0])*w,-.42,.42)+this.dart[0],ey=clamp((pitch-this.gaze[1])*w,-.26,.22)+this.dart[1],jump=min(1,dt*26)
    if(abs(ex-this.eye[0])>.30&&this.blinkAt>.5&&random()<dt*9)this.blinkAt=.12
    this.eye[0]+=(ex-this.eye[0])*jump;this.eye[1]+=(ey-this.eye[1])*jump
    this.mood.down=clamp(-this.eye[1]*3.2,0,1)
    return at
  }
  update(dt,ground){
    // Whoever lies still does not need any new bones.
    if(this.frozen)return
    this.dt=dt
    this.advance(dt)
    const {model,pose,rotation,position,offset,root,body,gazeShare,leanShare,nodShare,straight}=this,n=model.bones.length,at=this.aim(dt)
    if(this.led){
      // A fall or somebody getting up: the points of the body place the bones.
      this.led(dt,ground)
      if(this.face.length)this.express(at)
      this.flush();this.place()
      return
    }
    this.blend()
    if(this.easing>0)this.settle(dt)
    this.springs(dt)
    const [yaw,pitch]=this.gaze,{moved}=this,spine=at.Spine
    let drop=0
    if(ground){
      // Plant each boot on the snow under it, not on the plane of the hips.
      const s=sin(this.yaw),c=cos(this.yaw)
      for(let i=0;i<2;i++){
        const foot=at[legs[i][2]]
        const px=position[3*foot]*this.scale,pz=position[3*foot+2]*this.scale
        const h=clamp((ground(this.x+px*c+pz*s,this.z-px*s+pz*c)-this.y)/this.scale,-.34,.34)
        this.lift[i]+=(h-this.lift[i])*min(1,dt*14)
      }
      drop=min(this.lift[0],this.lift[1],0)
    }
    this.sink+=((ground?drop:0)-this.sink)*min(1,dt*12)
    for(let i=0;i<n;i++){
      const a=model.parents[i],o=4*i,v=3*i
      if(a<0){
        for(let k=0;k<4;k++)rotation[o+k]=pose[o+k]
        position[v]=root[0]+body[aside];position[v+1]=root[1]+this.sink-body[dip];position[v+2]=root[2]+body[ahead]
        continue
      }
      if(moved&&(i===this.thigh[0]||i===this.thigh[1])){
        // Hips that lean do not take the legs with them.
        turn(position,v,straight,0,offset,v);for(let k=0;k<3;k++)position[v+k]+=straight[4+k]
        multiply(rotation,o,straight,0,pose,o)
        continue
      }
      turn(position,v,rotation,4*a,offset,v)
      for(let k=0;k<3;k++)position[v+k]+=position[3*a+k]
      multiply(rotation,o,rotation,4*a,pose,o)
      const share=gazeShare[i]
      if(share&&(yaw||pitch)){
        axisTurn(Q,0,1,0,yaw*share);multiply(R,0,Q,0,rotation,o);rotation.set(R,o)
        // Nod about the direction across the shoulders after turning.
        const side=yaw*(nodShare[i]===.6?1:.5)
        axisTurn(Q,cos(side),0,-sin(side),-pitch*share);multiply(R,0,Q,0,rotation,o);rotation.set(R,o)
      }
      if(moved){
        if(leanShare[i]){
          if(i===at.Pelvis){
            // Where the legs would hang without the lean.
            multiply(straight,0,rotation,o,pose,4*spine)
            turn(straight,4,rotation,o,offset,3*spine);for(let k=0;k<3;k++)straight[4+k]+=position[v+k]
          }
          this.tilted(o,body[lean]*leanShare[i],body[roll]*leanShare[i],body[twist]*leanShare[i])
        }
        if(nodShare[i])this.tilted(o,body[nod]*nodShare[i],body[tip]*nodShare[i],body[shake]*nodShare[i])
      }
      const extra=this.bend?.[model.bones[i]]
      if(extra){Q.set(extra);multiply(R,0,Q,0,rotation,o);rotation.set(R,o)}
    }
    const {steps}=this
    this.feet?.(dt)
    if(ground&&!this.seated)for(let i=0;i<2;i++)this.step(legs[i],steps[3*i]-body[aside],steps[3*i+1]+this.lift[i]-this.sink+body[dip],steps[3*i+2]-body[ahead])
    else if(moved||this.kicks)for(let i=0;i<2;i++)this.step(legs[i],steps[3*i]-body[aside],steps[3*i+1]+body[dip],steps[3*i+2]-body[ahead])
    if(this.arms){
      this.reach?.(dt)
      for(const arm of this.arms){
        if(arm.weight<.999)arm.ease(this)
        if(arm.weight>.001)arm.solve(this)
        if(arm.clasping>.001)arm.fingers(this,arm.clasp,arm.clasping,arm.joints)
      }
    }
    if(this.face.length)this.express(at)
    this.flush()
    this.place()
    this.after?.(dt)
  }
  // Turn one bone in the space of the figure: forward, to the left, about.
  tilted(o,x,z,y){
    const W=this.rotation
    if(x){axisTurn(Q,1,0,0,x);multiply(R,0,Q,0,W,o);W.set(R,o)}
    if(z){axisTurn(Q,0,0,1,-z);multiply(R,0,Q,0,W,o);W.set(R,o)}
    if(y){axisTurn(Q,0,1,0,y);multiply(R,0,Q,0,W,o);W.set(R,o)}
  }
  // Posture that follows its goal, and the swing after a blow.
  springs(dt){
    const {muscle:m,muscleV:v,want,shock:s,shockV:w,body,haste}=this,n=max(1,Math.ceil(dt/.02)),h=dt/n
    let still=true
    for(let i=0;i<9;i++){
      if(want[i]||m[i]||v[i]||s[i]||w[i]){
        still=false
        const k=swing[i],d=2*damp[i]*k
        for(let j=0;j<n;j++){
          v[i]+=((want[i]-m[i])*haste*haste-2*haste*v[i])*h;m[i]+=v[i]*h
          w[i]+=(-s[i]*k*k-d*w[i])*h;s[i]+=w[i]*h
        }
        if(!want[i]&&abs(m[i])+abs(v[i])*.1<2e-4)m[i]=v[i]=0
        if(abs(s[i])+abs(w[i])*.05<2e-4)s[i]=w[i]=0
      }
      body[i]=m[i]+s[i]
    }
    this.moved=!still
  }
  // Whatever shape the body is in now turns into the next movement.
  ease(seconds=.4){
    const {model,rotation:W,position:P}=this,n=model.bones.length
    this.from??=new Float32Array(4*n);this.fromRoot??=new Float32Array(3)
    for(let i=0;i<n;i++){
      const a=model.parents[i]
      if(a<0){for(let k=0;k<4;k++)this.from[k]=W[k];for(let k=0;k<3;k++)this.fromRoot[k]=P[k];continue}
      R[0]=-W[4*a];R[1]=-W[4*a+1];R[2]=-W[4*a+2];R[3]=W[4*a+3];multiply(this.from,4*i,R,0,W,4*i)
    }
    this.easing=this.eased=seconds
    return this
  }
  settle(dt){
    const {pose,from,root,fromRoot}=this,k=smooth(this.easing/this.eased,0,1)
    for(let i=0;i<pose.length;i+=4)mixed(pose,i,pose,i,from,i,k)
    for(let i=0;i<3;i++)root[i]+=(fromRoot[i]-root[i])*k
    this.easing-=dt
  }
  // Two-bone inverse kinematics keeps the knee in the recorded plane.
  step([thigh,calf,foot,toe],over,rise,along){
    if(abs(rise)+abs(over)+abs(along)<.002)return
    const {position:P,rotation:W,model:{at}}=this,h=3*at[thigh],k=3*at[calf],f=3*at[foot]
    const hx=P[h],hy=P[h+1],hz=P[h+2],kx=P[k]-hx,ky=P[k+1]-hy,kz=P[k+2]-hz
    const fx=P[f]-P[k],fy=P[f+1]-P[k+1],fz=P[f+2]-P[k+2],a=hypot(kx,ky,kz),b=hypot(fx,fy,fz)
    let tx=P[f]+over-hx,ty=P[f+1]+rise-hy,tz=P[f+2]+along-hz,d=hypot(tx,ty,tz)
    const reach=min(d,.9985*(a+b));tx*=reach/d;ty*=reach/d;tz*=reach/d;d=reach
    // Bend axis from the pose, or straight across when the leg is stretched.
    let nx=ky*fz-kz*fy,ny=kz*fx-kx*fz,nz=kx*fy-ky*fx,l=hypot(nx,ny,nz)
    if(l<1e-4){nx=1;ny=nz=0;l=1}
    nx/=l;ny/=l;nz/=l
    const angle=Math.acos(clamp((a*a+d*d-b*b)/(2*a*d),-1,1))
    V[0]=tx/d;V[1]=ty/d;V[2]=tz/d
    axisTurn(Q,nx,ny,nz,-angle);turn(U,0,Q,0,V,0)
    const ux=U[0]*a,uy=U[1]*a,uz=U[2]*a
    between(Q,kx,ky,kz,ux,uy,uz);multiply(R,0,Q,0,W,4*at[thigh]);W.set(R,4*at[thigh])
    between(Q,fx,fy,fz,tx-ux,ty-uy,tz-uz);multiply(R,0,Q,0,W,4*at[calf]);W.set(R,4*at[calf])
    const mx=hx+tx-P[f],my=hy+ty-P[f+1],mz=hz+tz-P[f+2],t=3*at[toe]
    P[k]=hx+ux;P[k+1]=hy+uy;P[k+2]=hz+uz
    P[f]+=mx;P[f+1]+=my;P[f+2]+=mz;P[t]+=mx;P[t+1]+=my;P[t+2]+=mz
  }
  express(at){
    const {model,rotation:W,position:P,mood}=this,head=at.Head
    // Orientation of the head relative to the standing pose.
    Q[0]=-model.bindQ[4*head];Q[1]=-model.bindQ[4*head+1];Q[2]=-model.bindQ[4*head+2];Q[3]=model.bindQ[4*head+3]
    const H=this.headTurn??=new Float32Array(4)
    multiply(H,0,W,4*head,Q,0)
    const jaw=at.MJaw,down=mood.open*.21
    if(down>.001){
      axisTurn(Q,1,0,0,down)
      // Rotate the jaw and everything hanging on it about its hinge.
      const S=this.jawTurn??=new Float32Array(4)
      multiply(R,0,H,0,Q,0);Q[0]=-H[0];Q[1]=-H[1];Q[2]=-H[2];Q[3]=H[3];multiply(S,0,R,0,Q,0)
      const j=3*jaw
      for(let i=jaw;i<model.bones.length;i++){
        if(i!==jaw&&model.parents[i]!==jaw)continue
        multiply(R,0,S,0,W,4*i);W.set(R,4*i)
        if(i===jaw)continue
        for(let k=0;k<3;k++)V[k]=P[3*i+k]-P[j+k]
        turn(U,0,S,0,V,0)
        for(let k=0;k<3;k++)P[3*i+k]=P[j+k]+U[k]
      }
    }
    for(const [i,offsets] of this.face){
      V[0]=V[1]=V[2]=0
      for(const k in offsets){
        const w=mood[k]
        if(w)for(let c=0;c<3;c++)V[c]+=offsets[k][c]*w*.001
      }
      turn(U,0,H,0,V,0)
      for(let c=0;c<3;c++)P[3*i+c]+=U[c]
    }
    // About the head's own up and across.
    V[0]=0;V[1]=1;V[2]=0;turn(U,0,H,0,V,0);const ax=U[0],ay=U[1],az=U[2]
    V[0]=1;V[1]=0;turn(U,0,H,0,V,0)
    for(const eye of [at.LEye,at.REye]){
      axisTurn(Q,ax,ay,az,this.eye[0]);multiply(R,0,Q,0,W,4*eye);W.set(R,4*eye)
      axisTurn(Q,U[0],U[1],U[2],-this.eye[1]);multiply(R,0,Q,0,W,4*eye);W.set(R,4*eye)
    }
  }
  flush(){
    const {model,rotation:W,position:P,matrices:M,size}=this,{bindP,bindQ}=model
    for(let i=0;i<model.bones.length;i++){
      const o=4*i,v=3*i
      Q[0]=-bindQ[o];Q[1]=-bindQ[o+1];Q[2]=-bindQ[o+2];Q[3]=bindQ[o+3]
      multiply(R,0,W,o,Q,0)
      const [x,y,z,w]=R,sx=size[v],sy=size[v+1],sz=size[v+2],m=16*i
      M[m]=(1-2*(y*y+z*z))*sx;M[m+1]=2*(x*y+z*w)*sx;M[m+2]=2*(x*z-y*w)*sx;M[m+3]=0
      M[m+4]=2*(x*y-z*w)*sy;M[m+5]=(1-2*(x*x+z*z))*sy;M[m+6]=2*(y*z+x*w)*sy;M[m+7]=0
      M[m+8]=2*(x*z+y*w)*sz;M[m+9]=2*(y*z-x*w)*sz;M[m+10]=(1-2*(x*x+y*y))*sz;M[m+11]=0
      const bx=bindP[v],by=bindP[v+1],bz=bindP[v+2]
      M[m+12]=P[v]-(M[m]*bx+M[m+4]*by+M[m+8]*bz)
      M[m+13]=P[v+1]-(M[m+1]*bx+M[m+5]*by+M[m+9]*bz)
      M[m+14]=P[v+2]-(M[m+2]*bx+M[m+6]*by+M[m+10]*bz)
      M[m+15]=1
    }
    this.skeleton.boneTexture.needsUpdate=true
  }
  place(){
    const {object}=this
    object.position.set(this.x,this.y,this.z);object.rotation.set(this.tilt||0,this.yaw,this.roll||0,'YXZ');object.scale.setScalar(this.scale)
    object.updateMatrix()
    for(const {i,node,rest} of this.props){
      if(!node.visible)continue
      matrix.fromArray(this.matrices,16*i)
      node.matrix.multiplyMatrices(matrix,rest)
    }
    for(const m of object.children)m.matrixWorldNeedsUpdate=true
    object.updateMatrixWorld(true)
  }
  // World position of a bone, for hands, voices and flying snowballs.
  bone(name,out=new T.Vector3()){
    const i=3*this.model.at[name]
    return out.set(this.position[i],this.position[i+1],this.position[i+2]).applyMatrix4(this.object.matrix)
  }
  dispose(){this.skeleton.boneTexture.dispose()}
}
const matrix=new T.Matrix4()

// An arm that reaches for something. The hinge of the elbow is the z axis of
// both bones and the forearm bends away from y. Fingers curl about z too.
const G=new Float32Array(4),H=new Float32Array(4),K=new Float32Array(4),E=new Float32Array(4)
const basis=(o,ax,ay,az,bx,by,bz,cx,cy,cz)=>{
  // The rotation whose axes are the three given columns.
  const t=ax+by+cz
  if(t>0){const s=.5/sqrt(t+1);o[3]=.25/s;o[0]=(bz-cy)*s;o[1]=(cx-az)*s;o[2]=(ay-bx)*s}
  else if(ax>by&&ax>cz){const s=2*sqrt(1+ax-by-cz);o[3]=(bz-cy)/s;o[0]=.25*s;o[1]=(bx+ay)/s;o[2]=(cx+az)/s}
  else if(by>cz){const s=2*sqrt(1+by-ax-cz);o[3]=(cx-az)/s;o[0]=(bx+ay)/s;o[1]=.25*s;o[2]=(cy+bz)/s}
  else{const s=2*sqrt(1+cz-ax-by);o[3]=(ay-bx)/s;o[0]=(cx+az)/s;o[1]=(cy+bz)/s;o[2]=.25*s}
  return o
}
// How much each of the three joints of a finger takes of its bend.
const knuckles=[.85,1.12,.75]
// The hand as it ends up, the chest turned back and room for reckoning.
const GO=new Float32Array(3),HD=new Float32Array(4),CH=new Float32Array(4),J=new Float32Array(4)
// Free up to the limit, then harder and harder.
const within=(v,most,give)=>abs(v)<most?v:Math.sign(v)*(most+give*(1-Math.exp(-(abs(v)-most)/give)))
export class Arm{
  constructor(model,side){
    const {at,offset}=model,n=name=>at[side+' '+name]
    Object.assign(this,{model,sign:side==='L'?1:-1,collar:n('Clavicle'),shoulder:n('UpperArm'),elbow:n('Forearm'),hand:n('Hand'),chest:at.Spine2})
    this.upper=offset[3*this.elbow];this.fore=offset[3*this.hand];this.size=(this.upper+this.fore)/.557
    // Where the wrist goes, how the hand is turned, where the elbow points and
    // how much of all this counts. Space of the figure.
    this.goal=new Float32Array(3);this.turn=new Float32Array([0,0,0,1]);this.pole=new Float32Array([0,-1,-.4]);this.weight=0
    // Bend of the thumb, four fingers and how far they spread, in radians.
    this.grip=new Float32Array([.2,.3,.35,.4,.45,0]);this.gripWeight=1
    // The same for something this hand carries, whatever the arm does.
    this.clasp=new Float32Array(6);this.clasping=0;this.joints=knuckles
    this.below=[]
    model.bones.forEach((b,i)=>{
      const f=/^([LR]) Finger(\d)(\d?)$/.exec(b)
      if(f&&f[1]===side)this.below.push([i,+f[2],f[3]===''?0:+f[3]])
    })
    this.local=new Float32Array(16)
    // How far the elbow swings away from where the gesture wants it, and the
    // bend of the wrist: to the palm, sideways and about the forearm.
    this.swivel=0;this.wrist=new Float32Array(3);this.bow=new Float32Array(3);this.over=0;this.about=0
    // How far the clothes reach before the chest bone, sleeve included.
    this.front=.15*this.size
    // The point of the hand that touches something, in the axes of its bone,
    // and how far the wrist moves so that it stays there with a straight hand.
    this.part=new Float32Array(3);this.slip=new Float32Array(3)
  }
  // Recorded hands bend and turn at the wrist more than sleeves and skin can
  // take. The forearm turns along, except when a hand leans on the ground.
  ease(f){
    const {rotation:W,position:P,pose,offset,model:{parents,local}}=f,{elbow:e,hand:h,shoulder:s}=this
    const k=smooth(P[3*h+1]/this.size,.16,.40)*(1-this.weight)
    if(k<.001)return
    Q[0]=-local[4*h];Q[1]=-local[4*h+1];Q[2]=-local[4*h+2];Q[3]=local[4*h+3];multiply(J,0,Q,0,pose,4*h)
    const o=this.split(),t=o[2]-within(o[2],.16,.12),flex=o[0]-within(o[0],.42,.16),side=o[1]-within(o[1],.17,.09)
    if(abs(t)+abs(flex)+abs(side)<.004)return
    this.hinge(o[0]-flex*k,o[1]-side*k)
    // The hand itself keeps its turn, only the place of the twist moves.
    axisTurn(Q,1,0,0,o[2]);multiply(K,0,Q,0,J,0);multiply(R,0,W,4*e,local,4*h);multiply(HD,0,R,0,K,0)
    axisTurn(Q,1,0,0,t*k);multiply(R,0,pose,4*e,Q,0);pose.set(R,4*e);multiply(W,4*e,W,4*s,pose,4*e)
    Q[0]=-W[4*e];Q[1]=-W[4*e+1];Q[2]=-W[4*e+2];Q[3]=W[4*e+3];multiply(pose,4*h,Q,0,HD,0);W.set(HD,4*h)
    for(const [i] of this.below){
      const p=parents[i]
      turn(P,3*i,W,4*p,offset,3*i);P[3*i]+=P[3*p];P[3*i+1]+=P[3*p+1];P[3*i+2]+=P[3*p+2]
      multiply(W,4*i,W,4*p,pose,4*i)
    }
  }
  // Bend to the palm and sideways as one rotation in J.
  hinge(flex,side){const m=hypot(flex,side),s=m>1e-5?sin(m/2)/m:.5;J[0]=0;J[1]=side*s;J[2]=flex*s;J[3]=cos(m/2)}
  // The bends a wrist would need, in this.wrist, for a forearm turned as in E.
  bends(local){
    multiply(R,0,E,0,local,4*this.hand);Q[0]=-R[0];Q[1]=-R[1];Q[2]=-R[2];Q[3]=R[3];multiply(J,0,Q,0,this.turn,0)
    return this.split()
  }
  // The rotation in J as a twist of the forearm and then bends of the wrist.
  split(){
    const o=this.wrist
    if(J[3]<0)for(let c=0;c<4;c++)J[c]=-J[c]
    const l=hypot(J[0],J[3])||1,x=J[0]/l,w=J[3]/l
    o[2]=2*Math.atan2(x,w)
    // The bend comes after the twist, because the palm turns with the forearm.
    const sy=J[1]*w+J[2]*x,sz=J[2]*w-J[1]*x
    o[0]=2*Math.atan2(sz,l);o[1]=2*Math.atan2(sy,l)
    return o
  }
  solve(f){
    // A hand that sets out settles at once, later the wrist follows softly.
    if(this.weight<.06){this.slip.fill(0);this.pass(f,1,true);this.pass(f,1,true)}
    this.pass(f,.5)
  }
  pass(f,follow,only){
    const {rotation:W,position:P,pose,offset,model:{parents,bindQ,local}}=f,{slip,part,pole,sign,weight:w,collar:c,shoulder:s,elbow:e,hand:h,local:L}=this
    const goal=GO;for(let i=0;i<3;i++)goal[i]=this.goal[i]+slip[i]
    const a=this.upper,b=this.fore,reach=a+b,up=(goal[1]-P[3*s+1])/reach
    // The shoulder helps: up and forward with a hand that goes far.
    Q[0]=-bindQ[4*this.chest];Q[1]=-bindQ[4*this.chest+1];Q[2]=-bindQ[4*this.chest+2];Q[3]=bindQ[4*this.chest+3];multiply(K,0,W,4*this.chest,Q,0)
    V[0]=0;V[1]=0;V[2]=1;turn(U,0,K,0,V,0)
    const far=((goal[0]-P[3*s])*U[0]+(goal[1]-P[3*s+1])*U[1]+(goal[2]-P[3*s+2])*U[2])/reach
    G.set(W.subarray(4*c,4*c+4))
    axisTurn(Q,U[0],U[1],U[2],sign*(.42*smooth(up,-.15,.95)-.05));multiply(R,0,Q,0,G,0);G.set(R)
    V[1]=1;V[2]=0;turn(U,0,K,0,V,0)
    axisTurn(Q,U[0],U[1],U[2],-sign*(.30*smooth(far,.35,1)-.22*smooth(-far,.1,.7)));multiply(R,0,Q,0,G,0);G.set(R)
    turn(U,0,G,0,offset,3*s)
    const sx=P[3*c]+U[0],sy=P[3*c+1]+U[1],sz=P[3*c+2]+U[2]
    let x=goal[0]-sx,y=goal[1]-sy,z=goal[2]-sz,d=hypot(x,y,z)||1e-5
    const g=clamp(d,.36*reach,.996*reach);x/=d;y/=d;z/=d;d=g
    const along=(a*a+d*d-b*b)/(2*d),out=sqrt(max(0,a*a-along*along))
    let k=pole[0]*x+pole[1]*y+pole[2]*z,nx=pole[0]-k*x,ny=pole[1]-k*y,nz=pole[2]-k*z,l=hypot(nx,ny,nz)
    if(l<1e-4){nx=0;ny=-1;nz=0;l=1}
    nx/=l;ny/=l;nz/=l
    // Nobody breaks his wrist for a gesture. The elbow looks for a place where
    // the hand can lie as it should, and it stays outside of the ribs.
    const mx=y*nz-z*ny,my=z*nx-x*nz,mz=x*ny-y*nx,cx=P[3*this.chest],cy=P[3*this.chest+1],cz=P[3*this.chest+2]
    CH[0]=-K[0];CH[1]=-K[1];CH[2]=-K[2];CH[3]=K[3]
    const cost=v=>{
      const cv=cos(v),sv=sin(v),ax=nx*cv+mx*sv,ay=ny*cv+my*sv,az=nz*cv+mz*sv
      const ux=(x*along+ax*out)/a,uy=(y*along+ay*out)/a,uz=(z*along+az*out)/a,fx=(x*d-ux*a)/b,fy=(y*d-uy*a)/b,fz=(z*d-uz*a)/b
      const zx=y*az-z*ay,zy=z*ax-x*az,zz=x*ay-y*ax
      basis(E,fx,fy,fz,zy*fz-zz*fy,zz*fx-zx*fz,zx*fy-zy*fx,zx,zy,zz)
      const o=this.bends(local)
      // The elbow, then two places along the forearm.
      let bad=0;const k=this.size
      for(let j=0;j<3;j++){
        const t=j*.34*b;V[0]=sx+ux*a+fx*t-cx;V[1]=sy+uy*a+fy*t-cy;V[2]=sz+uz*a+fz*t-cz;turn(U,0,CH,0,V,0)
        bad+=max(0,1-hypot(U[0]/(.165*k),U[2]/(U[2]>0?this.front:.115*k)))**2*5
        if(!j)bad+=max(0,-.13*k-U[2])**2*60
      }
      // It hangs, unless the hand goes up.
      const high=max(0,uy-max(.05,y*(d/reach)**2))
      return 1.6*max(0,abs(o[0])-.38)**2+3*max(0,abs(o[1])-.15)**2+.8*max(0,abs(o[2])-1.15)**2+bad+4*high*high+.05*v*v
    }
    const fresh=w<.06,dt=f.dt||.016
    if(fresh){
      let best=Infinity
      for(let v=-1.4;v<1.41;v+=.2){const q=cost(v);if(q<best){best=q;this.swivel=v}}
    }else{
      const v=this.swivel,e=.12,p=cost(v+e),q=cost(v),o=cost(v-e),bow=max(.2,(p+o-2*q)/(e*e))
      this.swivel=clamp(v+clamp(-(p-o)/(2*e)/bow,-3.2*dt,3.2*dt),-1.6,1.6)
    }
    {
      const cv=cos(this.swivel),sv=sin(this.swivel),{bow}=this;nx=nx*cv+mx*sv;ny=ny*cv+my*sv;nz=nz*cv+mz*sv
      // An elbow has weight. It does not jump over to the other side.
      if(!fresh){const m=Math.exp(-dt*15);nx+=(bow[0]-nx)*m;ny+=(bow[1]-ny)*m;nz+=(bow[2]-nz)*m;const q=nx*x+ny*y+nz*z;nx-=q*x;ny-=q*y;nz-=q*z;const s=hypot(nx,ny,nz)||1;nx/=s;ny/=s;nz/=s}
      bow[0]=nx;bow[1]=ny;bow[2]=nz
    }
    // Upper arm towards the elbow, forearm from there to the wrist.
    const ux=(x*along+nx*out)/a,uy=(y*along+ny*out)/a,uz=(z*along+nz*out)/a
    const fx=(x*d-ux*a)/b,fy=(y*d-uy*a)/b,fz=(z*d-uz*a)/b
    // The elbow points along n, so the hinge is n × (shoulder to wrist).
    const zx=y*nz-z*ny,zy=z*nx-x*nz,zz=x*ny-y*nx
    basis(H,ux,uy,uz,zy*uz-zz*uy,zz*ux-zx*uz,zx*uy-zy*ux,zx,zy,zz)
    basis(E,fx,fy,fz,zy*fz-zz*fy,zz*fx-zx*fz,zx*fy-zy*fx,zx,zy,zz)
    // The hand's twist beyond its neutral turn is shared with the forearm.
    const bent=this.bends(local);let t=bent[2]
    // Near half a turn it stays the way it was, beyond that it rolls over to the other side.
    if(!fresh&&abs(t)>2.7&&t*this.about<0)t-=2*PI*Math.sign(t)
    const flex=within(bent[0],.40,.16),side=within(bent[1],.15,.09),to=within(t,1.35,.25),about=fresh?to:this.about+clamp(to-this.about,-11*dt,11*dt);this.about=about
    this.over=max(abs(bent[0]-flex),abs(bent[1]-side),abs(t-to))
    // The hand as far as the joint lets it go.
    this.hinge(flex,side)
    const turned=about-within(about,.14,.10);axisTurn(Q,1,0,0,turned);multiply(R,0,E,0,Q,0);E.set(R)
    axisTurn(Q,1,0,0,about-turned);multiply(K,0,Q,0,J,0);multiply(R,0,E,0,local,4*h);multiply(HD,0,R,0,K,0)
    // What it has to touch, it still touches.
    turn(U,0,this.turn,0,part,0);turn(V,0,HD,0,part,0)
    for(let i=0;i<3;i++)slip[i]+=(clamp(U[i]-V[i],-.12,.12)-slip[i])*follow
    if(only)return
    // Back to joints, mixed with the movement below, and down the arm again.
    const into=(o,q,parent)=>{Q[0]=-parent[0];Q[1]=-parent[1];Q[2]=-parent[2];Q[3]=parent[3];multiply(L,o,Q,0,q,0)}
    K.set(W.subarray(4*parents[c],4*parents[c]+4));into(0,G,K);into(4,H,G);into(8,E,H);into(12,HD,E)
    let o=0
    for(const i of [c,s,e,h]){
      const m=i===h?w*(this.still??1):w
      mixed(pose,4*i,pose,4*i,L,o,m);o+=4
      const p=parents[i]
      turn(P,3*i,W,4*p,offset,3*i);P[3*i]+=P[3*p];P[3*i+1]+=P[3*p+1];P[3*i+2]+=P[3*p+2]
      multiply(W,4*i,W,4*p,pose,4*i)
    }
    this.fingers(f,this.grip,w*this.gripWeight)
  }
  fingers(f,grip,m,joints=knuckles){
    const {rotation:W,position:P,pose,offset,model:{parents,local}}=f,{sign}=this
    for(const [i,n,j] of this.below){
      const p=parents[i],bend=n?grip[n]*joints[j]:grip[0]*(j?.8:.35)
      axisTurn(Q,0,0,1,bend);multiply(R,0,local,4*i,Q,0)
      if(!j&&n){axisTurn(Q,0,1,0,grip[5]*(2.4-n)*sign);multiply(K,0,Q,0,R,0);R.set(K)}
      mixed(pose,4*i,pose,4*i,R,0,m)
      turn(P,3*i,W,4*p,offset,3*i);P[3*i]+=P[3*p];P[3*i+1]+=P[3*p+1];P[3*i+2]+=P[3*p+2]
      multiply(W,4*i,W,4*p,pose,4*i)
    }
  }
}

// Cloth, skin and fur share the light, fog and snow of the forest.
export function figureMaterial(uniforms,{map,bump,hair=false,snow={value:0},extra={}}){
  const defines={}
  if(hair)defines.HAIR=1
  if(bump)defines.BUMP=1
  if(!uniforms.crownCover)defines.NO_CROWN_COVER=1
  return new T.ShaderMaterial({defines,side:hair?T.DoubleSide:T.FrontSide,
    uniforms:{...uniforms,coat:{value:map},bump:{value:bump},settled:snow,...extra},
    vertexShader:`
      #include <skinning_pars_vertex>
      attribute float inside;varying float mouth;
      varying vec3 wp,N,rest;
      varying vec2 tex;
      void main(){
        mouth=inside;
        mat4 skin=skinWeight.x*getBoneMatrix(skinIndex.x)+skinWeight.y*getBoneMatrix(skinIndex.y)+
          skinWeight.z*getBoneMatrix(skinIndex.z)+skinWeight.w*getBoneMatrix(skinIndex.w);
        vec4 p=modelMatrix*(skin*vec4(position,1.));
        wp=p.xyz;rest=position;tex=uv;
        N=mat3(modelMatrix)*(mat3(skin)*normal.xyz);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:lighting+`
      uniform sampler2D coat,bump;
      uniform float settled;
      varying float mouth;
      varying vec3 wp,N,rest;
      varying vec2 tex;
      void main(){
        vec4 texel=texture2D(coat,tex);
        #ifdef HAIR
          if(texel.a<.40)discard;
        #endif
        vec3 n=normalize(N);
        vec3 eye=normalize(cameraPosition-wp);
        #ifdef HAIR
          if(!gl_FrontFacing)n=-n;
        #endif
        #ifdef BUMP
          vec3 relief=texture2D(bump,tex).xyz*2.-1.;
          vec3 dx=dFdx(wp),dy=dFdy(wp);
          vec2 du=dFdx(tex),dv=dFdy(tex);
          vec3 px=cross(dy,n),py=cross(n,dx);
          vec3 t=px*du.x+py*dv.x,b=px*du.y+py*dv.y;
          float k=inversesqrt(max(1e-12,max(dot(t,t),dot(b,b))));
          n=normalize(n*max(.25,relief.z)+k*(t*relief.x-b*relief.y)*.85);
        #endif
        vec3 base=texel.rgb;
        // Flakes hold on shoulders, sleeves and hair before they melt.
        float fluff=noise2(rest.xz*47.+rest.y*31.)*.6+noise2(rest.xy*133.)*.4;
        float cover=settled*smoothstep(.36,.80,n.y+.34*(fluff-.5))*smoothstep(.92-.75*settled,1.,fluff+.55*n.y);
        base=mix(base,vec3(.93,.95,.98),cover);
        // Folds near the snow receive its reflected light, armpits do not.
        float ao=mix(.72,1.,smoothstep(-.6,.5,n.y))*mix(.80,1.,smoothstep(0.,.55,rest.y));
        float sun=sunAt(wp,n);
        vec3 c=lambert(base,n,sun,ao,.24);
        float rim=1.-max(0.,dot(n,eye));
        c+=mix(vec3(.10,.12,.15),vec3(.05),cover)*rim*rim*rim*ao;
        float deep=smoothstep(.12,.26,mouth);
        if(deep>0.)c=mix(c,base*mix(vec3(1.,.85,.79),vec3(1.,.58,.54),smoothstep(.3,1.,mouth))*mix(.92,.5,smoothstep(.3,1.,mouth))*dot(c,vec3(.33))/max(.06,dot(base,vec3(.33))),deep);
        // Wet eyes catch the sky. They share one corner of the head texture.
        float wet=1.-smoothstep(.030,.040,distance(tex*vec2(2.,1.),vec2(1.262,.931)));
        if(wet>0.){
          float glint=pow(max(0.,dot(reflect(-eye,normalize(N)),normalize(vec3(.35,.83,.42)))),46.);
          c+=wet*glint*vec3(.8,.85,.9);
        }
        gl_FragColor=vec4(pow(max(vec3(0.),exposed(c,wp)),vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`})
}

const skins=new Map()
export async function figureSkin(name,suffix=''){
  const file=texturePath('lide-'+name+suffix+'.webp')
  if(!skins.has(file))skins.set(file,new T.TextureLoader().loadAsync(file).then(tex=>{
    tex.flipY=false;tex.anisotropy=4
    return tex
  }).catch(e=>{skins.delete(file);throw e}))
  return skins.get(file)
}

// Soft contact under boots, paws and hips, bent over the terrain.
export function contactShadow(parent,width,length,ink='.012,.016,.027'){
  const g=new T.PlaneGeometry(width,length,6,6).rotateX(-PI/2),p=g.attributes.position,rest=p.array.slice()
  const strength={value:.88}
  const m=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-6,uniforms:{strength},
    vertexShader:'varying vec2 st;void main(){st=uv-.5;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 st;uniform float strength;void main(){float r=length(st)*2.;float a=1.-smoothstep(.05,1.,r);gl_FragColor=vec4('+ink+',strength*a*sqrt(a));}'}))
  m.frustumCulled=false;m.renderOrder=1;m.raycast=()=>{};m.matrixAutoUpdate=false
  parent.add(m)
  return {mesh:m,strength,move(x,z,yaw,ground,long=1){
    const s=sin(yaw),c=cos(yaw)
    for(let i=0;i<p.count;i++){
      const a=rest[3*i],b=rest[3*i+2]*long,X=x+a*c+b*s,Z=z-a*s+b*c
      p.setXYZ(i,X,ground(X,Z)+.012,Z)
    }
    p.needsUpdate=true
  }}
}
