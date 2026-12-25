import * as T from './vendor/three.module.min.js'
import {lighting} from './light.js'

const {PI,sin,cos,min,max,sqrt,hypot}=Math
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)

// A tree taken out of the shared buffers of its stand. The shaders of the
// forest ignore the matrix of an object, so it travels in a uniform.
export class Timber extends T.Group{
  isTimber=true
  constructor(foot){
    super()
    this.foot=foot.clone();this.home=new T.Matrix4().makeTranslation(-foot.x,-foot.y,-foot.z)
    this.position.copy(foot)
    this.own={fell:{value:new T.Matrix4()},cut:{value:new T.Vector4(0,1,0,-1e4)},bite:{value:new T.Vector4(1,0,1e4,.8)},heart:{value:V(foot.x,foot.y,foot.z)},calm:{value:1},shed:{value:0}}
  }
  updateMatrixWorld(force){
    super.updateMatrixWorld(force)
    this.own.fell.value.multiplyMatrices(this.matrixWorld,this.home)
  }
}

function slice(attr,from,to){
  const n=attr.itemSize,a=new T.BufferAttribute(attr.array.slice(from*n,to*n),n,attr.normalized)
  if(attr.isFloat16BufferAttribute)a.isFloat16BufferAttribute=true
  return a
}
export function timberYard({scene,uniforms}){
  const records=new Map(),materials=new Map()
  return {
    records,
    mark:chunk=>({chunk,wood:chunk.wood.pos.length/3,crown:chunk.crown.pos.length/3,
      sprigs:[chunk.fir,chunk.pine].map(s=>new Map(Array.from(s.groups,([k,g])=>[k,g.data.length/16])))}),
    note(owner,m){
      const {chunk}=m,parts=[]
      for(const name of ['wood','crown']){
        const b=chunk[name],to=b.pos.length/3
        if(to>m[name])parts.push({kind:name,made:b.made??={},from:m[name],to})
      }
      ;[chunk.fir,chunk.pine].forEach((s,i)=>{for(const [k,g] of s.groups){
        const from=m.sprigs[i].get(k)||0,to=g.data.length/16
        if(to>from)parts.push({kind:'sprig',made:g.made??={},from,to})
      }})
      records.set(owner,parts)
    },
    // Copies share the look of the original, only their place is their own.
    material(source,own,side=1){
      const m=new T.ShaderMaterial({defines:{...source.defines,FALLING:1},side:T.DoubleSide,vertexShader:source.vertexShader,fragmentShader:source.fragmentShader,
        uniforms:{...source.uniforms,...own,cutSide:{value:side}}})
      delete m.defines.STAND_FADE
      if(source.uniforms.standFade)m.uniforms.standFade={value:0}
      if(source.uniforms.sprigBlend)m.uniforms.sprigBlend={value:new T.Vector2()}
      m.onBeforeRender=source.onBeforeRender;m.userData={...source.userData}
      return m
    },
    extract(owner,foot,side=1,only){
      const t=new Timber(foot)
      for(const {kind,made,from,to} of records.get(owner)||[]){
        const mesh=made.mesh
        if(!mesh||only&&kind!==only)continue
        const src=mesh.geometry
        let g
        if(kind==='sprig'){
          g=new T.InstancedBufferGeometry()
          for(const k of ['position','normal','uv','tone','node','flex'])g.setAttribute(k,src.attributes[k])
          const {near,middle,far,offset}=src.userData.sprigDetail,whole=mesh.userData.selectSprigs?.source??src.attributes.sprigRoot.data.array
          g.setIndex(src.index);g.setDrawRange(0,near);g.userData.sprigDetail={near,middle,far,offset,blend:0}
          const buffer=new T.InstancedInterleavedBuffer(whole.slice(from*16,to*16),16)
          for(const [j,key] of ['sprigRoot','sprigAxis','sprigMid','sprigTint'].entries())g.setAttribute(key,new T.InterleavedBufferAttribute(buffer,4,j*4))
          g.instanceCount=to-from
        }else{
          g=new T.BufferGeometry()
          for(const [k,a] of Object.entries(src.attributes))g.setAttribute(k,slice(a,from,to))
          const all=src.index.array,end=src.userData.fullWood||all.length,index=[]
          for(let i=0;i<end;i+=3)if(all[i]>=from&&all[i]<to)index.push(all[i]-from,all[i+1]-from,all[i+2]-from)
          g.setIndex(index)
        }
        const m=new T.Mesh(g,this.material(mesh.material,t.own,side))
        m.frustumCulled=false;m.matrixAutoUpdate=false;m.raycast=()=>{}
        t.add(m)
      }
      return t
    },
    hide(owner,refresh){
      for(const {kind,made,from,to} of records.get(owner)||[]){
        const mesh=made.mesh
        if(!mesh)continue
        if(kind==='sprig')mesh.userData.selectSprigs?.erase(from,to)
        else{
          const p=mesh.geometry.attributes.position
          for(let i=from;i<to;i++)p.setXYZ(i,0,-60,0)
          p.addUpdateRange(from*3,(to-from)*3);p.needsUpdate=true
        }
        refresh?.(mesh)
      }
    }
  }
}

// Fresh wood where the axe went through: rings, rays and torn fibres.
export function freshWood(uniforms,own){
  return new T.ShaderMaterial({side:T.DoubleSide,defines:own?{FALLING:1}:{},uniforms:{...uniforms,...own},vertexShader:`
      attribute vec2 ring;
      attribute float inside;
      varying vec3 wp,N;varying vec2 r;varying float inner;
      #ifdef FALLING
        uniform mat4 fell;
      #endif
      void main(){
        vec4 p=vec4(position,1.);vec3 n=normal;
        // Like the trees, a cut that stays where it was made is already
        // in the coordinates of the forest.
        #ifdef FALLING
          p=fell*p;n=mat3(fell)*n;
        #endif
        wp=p.xyz;N=n;r=ring;inner=inside;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,fragmentShader:lighting+`
      varying vec3 wp,N;varying vec2 r;varying float inner;
      void main(){
        vec3 n=normalize(N);
        if(!gl_FrontFacing)n=-n;
        float hollow=0.,mark=0.;
        if(inner>0.){
          // Every blow left a facet of its own, with torn fibres at its end.
          vec2 q=r*vec2(3.7,2.9)+vec2(noise2(r*2.3)*.8,noise2(r*3.1+5.)*.9),cell=floor(q),f=fract(q);
          vec2 tilt=vec2(noise2(cell*7.3+.5),noise2(cell*5.1+9.5))-.5;
          n=normalize(n+vec3(tilt.x,(tilt.x-tilt.y)*.4,tilt.y)*.55);
          mark=(1.-smoothstep(.0,.09,f.x))*.55+(1.-smoothstep(.0,.05,f.y))*.35;
          hollow=smoothstep(0.,1.,inner-1.);
        }
        float d=length(r),a=atan(r.y,r.x);
        float wave=noise2(r*3.1+7.)*.16+noise2(r*9.)*.05;
        float year=sin((d+wave)*88.);
        float split=smoothstep(.93,1.,noise2(vec2(a*7.,d*1.4)));
        // Fresh spruce is pale. Late wood draws thin lines, the heart is warmer
        // and right under the bark lies a rim of wet bast.
        vec3 c=mix(vec3(.98,.86,.64),vec3(.80,.60,.37),smoothstep(.35,.95,year)*.62);
        c=mix(c,vec3(.86,.62,.38),(1.-smoothstep(.12,.52,d))*.42);
        c*=.88+.22*noise2(r*41.);c*=1.-.34*split;
        c=mix(c,vec3(.70,.47,.27),smoothstep(.90,.945,d)*.8);
        c=mix(c,vec3(.25,.16,.10),smoothstep(.955,1.,d));
        c*=1.-.30*mark;
        vec3 lit=lambert(c,n,sunAt(wp,n)*(1.-.35*hollow),.95-.42*hollow,.18);
        gl_FragColor=vec4(pow(max(vec3(0.),exposed(lit,wp)),vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`})
}
// A disc across the stem. Points come from the real outline of the trunk.
export function slab(outline,centre,up,flip){
  const pos=[...centre.toArray()],nor=[...up.toArray()],ring=[0,0],index=[],n=outline.length
  for(let i=0;i<=n;i++){
    const p=outline[i%n],a=i/n*2*PI
    pos.push(p.x,p.y,p.z);nor.push(up.x,up.y,up.z);ring.push(cos(a),sin(a))
    if(i)index.push(0,...(flip?[i,i+1]:[i+1,i]))
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
  g.setAttribute('ring',new T.Float32BufferAttribute(ring,2));g.setIndex(index)
  return g
}
// The roof and the floor of a notch, from its deepest line out to the bark.
// rim(angle,height) is how far the bark lies from the centre in that place.
export const roof=.82,floor=roof*.16
export function notch(centre,way,rim,edge,halves=[-1,1],n=26){
  const pos=[],nor=[],ring=[],inside=[],index=[],side=V(-way.z,0,way.x),r=rim(Math.atan2(way.z,way.x),0)
  const out=(s,d,y)=>rim(Math.atan2(side.z*s+way.z*d,side.x*s+way.x*d),y)
  // Where the deepest line leaves the stem on either side.
  const end=[-1,1].map(k=>{
    let s=k*sqrt(max(1e-6,r*r-edge*edge))
    for(let i=0;i<5;i++){const R=out(s,edge,0);s=k*sqrt(max(1e-6,R*R-edge*edge))}
    return s
  })
  for(const k of halves){
    const slope=k>0?roof:floor,first=pos.length/3,up=V(0,-k,0).addScaledVector(way,slope).normalize()
    for(let i=0;i<=n;i++){
      const s=end[0]+(end[1]-end[0])*(.5-.5*cos(i/n*PI))
      let far=sqrt(max(0,r*r-s*s))
      for(let j=0;j<5;j++){const R=out(s,far,k*slope*max(0,far-edge));far=sqrt(max(0,R*R-s*s))}
      far=max(edge,far)
      for(const t of [0,.5,1]){
        const d=edge+(far-edge)*t,p=centre.clone().addScaledVector(side,s).addScaledVector(way,d);p.y+=k*slope*(d-edge)
        pos.push(p.x,p.y,p.z);nor.push(up.x,up.y,up.z);ring.push(d/r*.93,s/r*.93);inside.push(2-t)
      }
      if(i)for(const j of [0,1]){const a=first+3*i+j;index.push(a-3,a-2,a,a-2,a+1,a)}
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
  g.setAttribute('ring',new T.Float32BufferAttribute(ring,2));g.setAttribute('inside',new T.Float32BufferAttribute(inside,1));g.setIndex(index)
  return g
}
// Fibres that did not want to let go. They stand along the last strip of
// wood, up from the stump and down from the stem.
export function splinters(centre,way,r,edge,k,rnd=Math.random){
  const pos=[],nor=[],ring=[],index=[],side=V(-way.z,0,way.x),wide=sqrt(max(.001,r*r-edge*edge))*.93
  for(let i=0,n=Math.round(9+r*70);i<n;i++){
    const s=(rnd()*2-1)*wide,d=edge-.004-rnd()*rnd()*min(.10,.5*(r+edge)),tall=(.018+.085*rnd()*rnd()+.05*r)*k,w=.004+.007*rnd(),a=rnd()*PI
    const foot=centre.clone().addScaledVector(side,s).addScaledVector(way,d),top=foot.clone().addScaledVector(side,(rnd()-.5)*.016).addScaledVector(way,(rnd()-.3)*.018);top.y+=tall
    const first=pos.length/3
    for(let j=0;j<4;j++){
      const b=a+j*PI/2,q=V(cos(b)*w*(j%2?1:2.1),0,sin(b)*w*(j%2?1:2.1))
      pos.push(foot.x+q.x,foot.y-.004*k,foot.z+q.z);nor.push(cos(b),.12*k,sin(b));ring.push(.34+.3*rnd(),.2*rnd())
    }
    pos.push(top.x,top.y,top.z);nor.push(0,k,0);ring.push(.3,.1)
    for(let j=0;j<4;j++)index.push(first+j,first+(j+1)%4,first+4)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
  g.setAttribute('ring',new T.Float32BufferAttribute(ring,2));g.setIndex(index)
  return g
}

// Chips tumble through the air and then stay lying in the snow.
export function chipPile(parent,uniforms,surface,room=420){
  // A flat wedge, torn across the fibres at both ends.
  const g=new T.BufferGeometry(),p=[],index=[]
  for(const [x,y,z] of [[-.5,0,-.16],[-.42,0,.20],[.38,0,.24],[.5,0,-.12],[-.40,.13,-.12],[-.30,.10,.14],[.30,.045,.17],[.44,.06,-.10]])p.push(x,y,z)
  for(const [a,b,c,d] of [[0,1,2,3],[7,6,5,4],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]])index.push(a,b,c,a,c,d)
  const flat=new T.BufferGeometry();flat.setAttribute('position',new T.Float32BufferAttribute(p,3));flat.setIndex(index)
  const sharp=flat.toNonIndexed();sharp.computeVertexNormals()
  g.setAttribute('position',sharp.attributes.position);g.setAttribute('normal',sharp.attributes.normal)
  const tone=new T.InstancedBufferAttribute(new Float32Array(room),1);g.setAttribute('tone',tone)
  const material=new T.ShaderMaterial({uniforms:{...uniforms},vertexShader:`
      attribute float tone;
      varying vec3 wp,N,q;varying float bark;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        wp=p.xyz;N=mat3(instanceMatrix)*normal;q=position;bark=tone;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,fragmentShader:lighting+`
      varying vec3 wp,N,q;varying float bark;
      void main(){
        vec3 n=normalize(N);
        float fibre=noise2(vec2(q.x*2.3+bark*31.,q.z*46.+q.y*30.)),own=fract(bark*7.31);
        vec3 c=mix(vec3(.96,.82,.60),vec3(.80,.60,.38),fibre*.75)*(.86+.22*own);
        // One face of some chips is still covered with bark.
        if(bark>.62)c=mix(c,vec3(.27,.20,.15)*(.7+.6*fibre),step(q.y,.02));
        gl_FragColor=vec4(pow(max(vec3(0.),exposed(lambert(c,n,sunAt(wp,n),.93,.22),wp)),vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`})
  const mesh=new T.InstancedMesh(g,material,room);mesh.count=0;mesh.frustumCulled=false;mesh.raycast=()=>{};mesh.matrixAutoUpdate=false;parent.add(mesh)
  const flying=[],m=new T.Matrix4(),q=new T.Quaternion(),turn=new T.Quaternion(),at=V(),size=V(),spin=V()
  let next=0
  const put=o=>{m.compose(at.set(o.x,o.y,o.z),o.q,size.set(o.s,o.s*o.f,o.s));mesh.setMatrixAt(o.i,m);mesh.instanceMatrix.needsUpdate=true}
  return {
    mesh,
    burst(p,way,{amount=9,size:s=1,bark=.3,power=1}={}){
      for(let k=0;k<amount;k++){
        const i=next++%room,v=(1.0+1.7*Math.random())*power,side=(Math.random()-.5)*1.7
        const old=flying.findIndex(o=>o.i===i);if(old>=0)flying.splice(old,1)
        const o={i,x:p.x,y:p.y,z:p.z,u:way.x*v-way.z*side,v:.5+1.9*Math.random(),w:way.z*v+way.x*side,s:(.022+.062*Math.random()**2)*s,f:.7+.9*Math.random(),
          q:new T.Quaternion().setFromEuler(new T.Euler(Math.random()*6,Math.random()*6,Math.random()*6)),spin:V(Math.random()-.5,Math.random()-.5,Math.random()-.5).multiplyScalar(34)}
        tone.array[i]=Math.random()<bark?.63+.36*Math.random():.61*Math.random();tone.needsUpdate=true
        mesh.count=max(mesh.count,min(room,next));flying.push(o);put(o)
      }
    },
    update(dt){
      for(let i=flying.length-1;i>=0;i--){
        const o=flying[i]
        o.v-=9.4*dt;o.x+=o.u*dt;o.y+=o.v*dt;o.z+=o.w*dt
        const l=o.spin.length()*dt
        if(l>0)o.q.premultiply(turn.setFromAxisAngle(spin.copy(o.spin).normalize(),l))
        const base=surface(o.x,o.z)
        if(o.v<0&&o.y<base+.004){
          // It comes to rest on one of its broad faces, a little sunk in.
          o.y=base-.004+.006*Math.random();o.q.setFromEuler(new T.Euler((Math.random()-.5)*.7+(Math.random()<.4?PI:0),Math.random()*6,(Math.random()-.5)*.7));flying.splice(i,1)
        }
        put(o)
      }
    }
  }
}

// How a stem tips over: slowly at first, then all at once. The returned
// table lets the fall end exactly when its recording hits the ground.
export function fallCurve(h,end,rate=1/60){
  const angles=[],k=14.7/(h*.62)
  let a=.013,v=0
  while(a<end&&angles.length<900){angles.push(a);v+=k*sin(a)*rate*(1-.10*v);a+=v*rate}
  angles.push(end)
  return {seconds:(angles.length-1)*rate,at(t){const i=max(0,min(angles.length-1,t/rate)),j=Math.floor(i);return angles[j]+((angles[j+1]??end)-angles[j])*(i-j)},speed:v}
}
// The outline of a thin stem at one height, read from its own rings.
export function section(timber,y,n=12){
  const p=timber.children[0]?.geometry.attributes.position,centre=V(0,y,0),near=[]
  let gap=Infinity
  for(let i=0;i<p.count;i++)gap=min(gap,Math.abs(p.getY(i)-y))
  for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i)-y)<gap+.03)near.push(i)
  for(const i of near){centre.x+=p.getX(i)/near.length;centre.z+=p.getZ(i)/near.length}
  let r=0
  for(const i of near)r+=hypot(p.getX(i)-centre.x,p.getZ(i)-centre.z)/near.length
  return {centre,r,ring:Array.from({length:n},(_,i)=>V(centre.x+r*1.02*cos(i/n*2*PI),y,centre.z+r*1.02*sin(i/n*2*PI)))}
}
// The angle at which the crown or the stem comes to rest on the terrain.
export function restAngle(base,way,h,ground,thick){
  for(let a=1.1;a<1.85;a+=.004){
    for(let s=h*.25;s<h;s+=h*.05){
      const x=base.x+way.x*sin(a)*s,z=base.z+way.z*sin(a)*s,y=base.y+cos(a)*s
      if(y-thick(s/h)<ground(x,z))return a
    }
  }
  return PI/2
}
