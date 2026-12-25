import * as T from './vendor/three.module.min.js'
import {lighting} from './light.js'
import {Sewing,billet,cloth} from './wear.js'
import {trackShader} from './tracks.js'

const {PI,sin,cos,min,max,abs,hypot,random,sqrt,floor}=Math,TAU=2*PI
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const spread=k=>(random()-.5)*2*k

// Powder, chips, sparks, smoke and breath in one draw call. Positions live on
// the processor, there are never more than a few hundred of them.
const kinds={
  // colour, growth per second, gravity, drag, glow
  snow:{tint:[.93,.95,.99],grow:.55,fall:2.6,drag:2.4,alpha:.62,soft:1},
  clump:{tint:[.95,.97,1],grow:0,fall:9.2,drag:.35,alpha:.95,soft:.25},
  chip:{tint:[.80,.62,.40],grow:0,fall:9.4,drag:.5,alpha:1,soft:.1,sharp:.30},
  bark:{tint:[.25,.19,.14],grow:0,fall:9.2,drag:.6,alpha:1,soft:.1,sharp:.46},
  spark:{tint:[1.5,.62,.16],grow:-.004,fall:-.9,drag:.9,alpha:1,soft:.6,glow:1},
  smoke:{tint:[.55,.56,.59],grow:.42,fall:-.55,drag:.55,alpha:.17,soft:1},
  breath:{tint:[.86,.89,.94],grow:.34,fall:-.10,drag:2.1,alpha:.20,soft:1},
  steam:{tint:[.90,.93,.97],grow:.24,fall:-.32,drag:1.5,alpha:.24,soft:1},
  pee:{tint:[.93,.80,.24],grow:0,fall:9.6,drag:.05,alpha:.82,soft:.45},
  gold:{tint:[1.5,1.1,.42],grow:-.01,fall:.6,drag:1.4,alpha:1,soft:.7,glow:1}
}
export function dust(parent,uniforms,ground,room=720){
  const at=new Float32Array(3*room),look=new Float32Array(4*room),size=new Float32Array(4*room)
  const list=[],g=new T.BufferGeometry()
  const attributes=[['position',at,3],['look',look,4],['size',size,4]].map(([name,data,n])=>{
    const a=new T.BufferAttribute(data,n);a.setUsage(T.DynamicDrawUsage);g.setAttribute(name,a);return a
  })
  g.setDrawRange(0,0)
  const view={value:600}
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,premultipliedAlpha:true,blending:T.CustomBlending,
    blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,uniforms:{...uniforms,view},vertexShader:`
      attribute vec4 look;
      attribute vec4 size;
      uniform float view;
      varying vec4 tone;
      varying vec3 wp;
      varying float soft;
      varying vec2 splint;
      void main(){
        wp=position;tone=look;soft=abs(size.y);splint=size.zw;
        if(size.y<0.)soft+=2.;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
        gl_PointSize=clamp(size.x*view/max(.05,gl_Position.w),1.,260.);
        // Right in front of the eyes a puff would be a flat disc.
        if(size.w<=0.)tone*=smoothstep(.15,.85,gl_Position.w);
      }`,fragmentShader:lighting+`
      varying vec4 tone;
      varying vec3 wp;
      varying float soft;
      varying vec2 splint;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float r=length(q)*2.;
        if(splint.y>0.){
          // A splinter tumbles. Its ends are torn, not rounded.
          float s=sin(splint.x),c=cos(splint.x);
          q=vec2(c*q.x-s*q.y,s*q.x+c*q.y);
          float side=splint.y*(.35+.65*abs(cos(splint.x*1.7)));
          if(abs(q.y)>.5*side*(1.-abs(q.x)*.9)||abs(q.x)>.47-.12*abs(q.y)/side)discard;
          r=0.;
        }
        bool glow=soft>1.5;
        float s=glow?soft-2.:soft;
        float a=tone.a*(1.-smoothstep(1.-s*.98,1.,r));
        if(a<.004)discard;
        vec3 c=tone.rgb;
        if(!glow){c*=daySky*.72+dayGround*.24+daySun*.22;c=exposed(c,wp);}
        c=pow(max(c,vec3(0.)),vec3(2.2));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        gl_FragColor=vec4(gl_FragColor.rgb*a,glow?0.:a);
      }`})
  const points=new T.Points(g,m)
  points.frustumCulled=false;points.raycast=()=>{};points.renderOrder=6
  parent.add(points)
  function emit(kind,p,v,{size:s=.05,life=1,alpha=1,tint}={}){
    if(list.length>=room)list.splice(0,40)
    const k=kinds[kind]
    list.push({k,x:p.x,y:p.y,z:p.z,u:v.x,v:v.y,w:v.z,s,t:0,life,alpha:alpha*k.alpha,tint:tint||k.tint,spin:random()*TAU,turn:spread(19)})
  }
  return {
    points,emit,view,
    // A cloud with a few heavier crumbs in it.
    puff(p,{amount=1,speed=1.2,up=.8,size=.10,life=1,way}={}){
      for(let i=0,n=Math.ceil(9*amount);i<n;i++){
        const a=random()*TAU,s=speed*sqrt(random())
        emit('snow',{x:p.x+spread(.05),y:p.y+spread(.05),z:p.z+spread(.05)},{x:cos(a)*s+(way?.x||0),y:up*random()+(way?.y||0),z:sin(a)*s+(way?.z||0)},{size:size*(.6+.9*random()),life:life*(.6+.7*random())})
      }
      for(let i=0,n=Math.ceil(6*amount);i<n;i++){
        const a=random()*TAU,s=speed*1.3*random()
        emit('clump',p,{x:cos(a)*s+(way?.x||0),y:up*1.6*random()+.3,z:sin(a)*s+(way?.z||0)},{size:.012+.022*random(),life:.9+.5*random()})
      }
    },
    chips(p,way,{amount=9,bark=.3}={}){
      for(let i=0;i<amount;i++){
        const s=1.1+1.9*random()
        emit(random()<bark?'bark':'chip',p,{x:way.x*s+spread(.9),y:.7+1.8*random(),z:way.z*s+spread(.9)},{size:.016+.040*random()*random(),life:1.1+.5*random()})
      }
    },
    update(dt,height){
      view.value=height
      let n=0
      for(let i=list.length-1;i>=0;i--){
        const q=list[i],{k}=q
        q.t+=dt
        if(q.t>q.life){list.splice(i,1);continue}
        const drag=Math.exp(-k.drag*dt)
        q.v-=k.fall*dt;q.u*=drag;q.v*=drag;q.w*=drag
        q.x+=q.u*dt;q.y+=q.v*dt;q.z+=q.w*dt;q.s=max(.002,q.s+k.grow*dt*(k.grow>0?1-q.t/q.life*.6:1))
        if(k.fall>5&&q.v<0&&q.y<ground(q.x,q.z)+.01){list.splice(i,1);continue}
      }
      for(const q of list){
        const f=q.t/q.life,a=q.alpha*min(1,q.t*14)*(q.k.fall>5?min(1,(1-f)*5):(1-f)*(1-f*.4))
        at[3*n]=q.x;at[3*n+1]=q.y;at[3*n+2]=q.z
        look[4*n]=q.tint[0];look[4*n+1]=q.tint[1];look[4*n+2]=q.tint[2];look[4*n+3]=a
        size[4*n]=q.s;size[4*n+1]=q.k.glow?-q.k.soft:q.k.soft;size[4*n+2]=q.spin+q.t*q.turn;size[4*n+3]=q.k.sharp||0;n++
      }
      g.setDrawRange(0,n);points.visible=n>0
      if(n)for(const a of attributes){a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true}
    }
  }
}

// A thin arc of warm water. Every sixtieth of a second a bit of it leaves with
// its own speed and heading. The strip through them tears on the way down, and
// where it lands it melts a hole and colours the snow.
export function leak(parent,uniforms,{surface,ground,tracks,puffs}){
  // Under a roof the snow is far above him. A bare floor takes no stain.
  const bare=(x,z)=>surface(x,z)-ground(x,z)>.5,top=(x,z)=>bare(x,z)?ground(x,z):surface(x,z)
  const nodes=44,each=1/60,wide=9,list=new Float32Array(wide*nodes)
  const at=new Float32Array(6*nodes+6),way=new Float32Array(6*nodes+6),trace=new Float32Array(8*nodes+8),index=[]
  for(let i=0;i<2*nodes;i+=2)index.push(i,i+1,i+2,i+1,i+3,i+2)
  const g=new T.BufferGeometry(),attributes=[['position',at,3],['way',way,3],['trace',trace,4]].map(([name,data,n])=>{
    const a=new T.BufferAttribute(data,n);a.setUsage(T.DynamicDrawUsage);g.setAttribute(name,a);return a
  })
  g.setIndex(index);g.setDrawRange(0,0)
  const water=new T.Mesh(g,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    vertexShader:`
      attribute vec3 way;
      attribute vec4 trace;
      varying vec3 wp,side,eye;
      varying vec4 run;
      void main(){
        eye=normalize(cameraPosition-position);side=normalize(cross(way,eye)+1e-6);
        // Room for the drops that stray from the middle.
        float room=.007+.011*smoothstep(.10,.45,trace.z);
        wp=position+side*trace.x*room;run=vec4(trace.x*room,trace.yzw);
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,fragmentShader:`#define OWN_FACE
      vec3 ownFace;
      `+lighting+`
      uniform float dusk;
      varying vec3 wp,side,eye;
      varying vec4 run;
      void main(){
        // First it only pulsates, then it pinches off into long drops.
        float torn=smoothstep(.045,.17,run.z);
        float surge=smoothstep(.30,.70,noise2(vec2(run.y*21.,2.5))),bead=smoothstep(.28,.72,noise2(vec2(run.y*57.,7.5)));
        float thick=.0046*min(1.,run.w*1.6)*(.62+.38*smoothstep(0.,.10,run.z))*(1.-.16*surge-torn*(.98*surge+.60*bead-.42));
        float q=(run.x-torn*.018*(noise2(vec2(run.y*29.,14.5))-.5))/max(thick,.0002),edge=fwidth(run.x)/max(thick,.0002);
        float a=1.-smoothstep(1.-edge,1.+edge*.3,abs(q));
        if(thick<.0005||a<.01)discard;
        q=clamp(q,-1.,1.);
        ownFace=normalize(side*q+eye*sqrt(1.-q*q));
        // The light goes through and gathers on the far rim, a thin line of
        // it stays on the near side.
        vec3 along=cross(side,eye),half_=normalize(sunVector+eye);
        half_=normalize(half_-along*dot(half_,along));
        float sun=sunAt(wp,ownFace),line=pow(max(0.,dot(ownFace,half_)),110.);
        vec3 c=vec3(1.,.74,.08)*(daySky*(.66+.30*q*q)*(1.+.8*dusk)+daySun*sun*(.24+.44*q*q));
        c+=line*(daySky*.40+daySun*sun*.7);
        gl_FragColor=vec4(pow(max(vec3(0.),exposed(c,wp)),vec3(2.2)),1.);
        #include <colorspace_fragment>
        a*=min(1.,.60+.34*q*q+line);
        gl_FragColor=vec4(gl_FragColor.rgb*a,a);
      }`}))
  water.frustumCulled=false;water.raycast=()=>{};water.renderOrder=5;water.matrixAutoUpdate=false;water.visible=false;parent.add(water)

  // The colour multiplies what the snow already shows, light and prints
  // included. A grid with the height of the snow under it carries it.
  const span=1.6,res=128,patchAt={value:new T.Vector2()},innerAt={value:new T.Vector2()}
  const sheet=new T.PlaneGeometry(span,span,64,64).rotateX(-PI/2)
  const pads=Array.from({length:3},()=>{
    const map=new T.DataTexture(new Uint8Array(res*res),res,res,T.RedFormat);map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true
    const mesh=new T.Mesh(sheet,new T.ShaderMaterial({uniforms:{...uniforms,patchAt,innerAt,wet:{value:map}},transparent:true,depthWrite:false,
      blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor,vertexShader:`
        uniform highp sampler2D snowGrid;
        uniform sampler2D noiseMap;
        uniform vec2 patchAt,innerAt;
        varying vec2 st,spot;
        ${trackShader}
        // The same surface as in snow.js, a hand's breadth of it.
        float height(vec2 q){
          vec2 k=clamp(q*6.+360.,vec2(0.),vec2(719.999)),f=fract(k),a=abs(q-patchAt),b=abs(q-innerAt);
          ivec2 i=ivec2(floor(k));
          bool upper=f.x+f.y>1.;
          vec4 c=texelFetch(snowGrid,i+ivec2(upper?1:0),0),u=texelFetch(snowGrid,i+ivec2(1,0),0),v=texelFetch(snowGrid,i+ivec2(0,1),0);
          vec2 w=upper?1.-f.yx:f;
          vec4 s=c+(u-c)*w.x+(v-c)*w.y;
          float share=1.-smoothstep(3.88,4.46,max(a.x,a.y)),sharp=1.-smoothstep(1.26,1.47,max(b.x,b.y));
          float lump=texture2D(noiseMap,q*.037).r*.62+texture2D(noiseMap,q*.113).r*.38-.5;
          return s.x+share*(.021*lump*smoothstep(.03,.12,s.w)-min(s.w*.92,sharp>0.?mix(pressed(q),pressedFine(q),sharp):pressed(q)));
        }
        void main(){
          spot=(modelMatrix*vec4(position,1.)).xz;st=vec2(position.x,position.z)/${span.toFixed(1)}+.5;
          vec4 eye=viewMatrix*vec4(spot.x,height(spot),spot.y,1.),near=projectionMatrix*vec4(eye.xyz*(1.-.035/length(eye.xyz)),1.);
          gl_Position=projectionMatrix*eye;
          gl_Position.z=near.z/near.w*gl_Position.w;
        }`,fragmentShader:`
        uniform sampler2D wet,noiseMap;
        varying vec2 st,spot;
        void main(){
          vec2 broad=vec2(texture2D(noiseMap,spot*.11).r,texture2D(noiseMap,spot*.11+.37).r)-.5;
          vec2 fine=vec2(texture2D(noiseMap,spot*.43).r,texture2D(noiseMap,spot*.43+.21).r)-.5;
          float a=texture2D(wet,st+.034*broad+.016*fine).r;
          if(a<.03)discard;
          a=smoothstep(.03,.92,a*(1.+.5*fine.x));
          vec3 c=mix(vec3(1.),vec3(1.,.89,.47),smoothstep(0.,.36,a));
          c=mix(c,vec3(1.,.76,.22),smoothstep(.26,1.,a));
          gl_FragColor=vec4(pow(c,vec3(2.2)),1.);
          #include <colorspace_fragment>
        }`}))
    mesh.raycast=()=>{};mesh.matrixAutoUpdate=false;mesh.visible=false;parent.add(mesh)
    return {mesh,map,soak:new Float32Array(res*res),warm:0}
  })
  let count=0,due=0,clock=0,pad=null,stamped=0
  function land(x,z,flow){
    const {mesh,map,soak}=pad,cell=span/res,i=(x-mesh.position.x)/cell+res/2,j=(z-mesh.position.z)/cell+res/2,data=map.image.data
    for(let b=max(0,floor(j)-14);b<min(res,j+14);b++)for(let a=max(0,floor(i)-14);a<min(res,i+14);a++){
      const d=((a+.5-i)**2+(b+.5-j)**2)*cell*cell,k=b*res+a
      data[k]=255*(1-Math.exp(-(soak[k]+=flow*(.075*Math.exp(-d/.0010)+.015*Math.exp(-d/.0080)))))
    }
    map.needsUpdate=true;pad.warm=min(1,pad.warm+.02*flow);pad.x=x;pad.z=z
    if(random()<.5*flow)puffs.emit('pee',{x,y:top(x,z)+.005,z},{x:spread(.4),y:.4+.6*random(),z:spread(.4)},{size:.005+.004*random(),life:.4})
    // The longer it hits one place, the deeper it goes.
    const deep=1-Math.exp(-.42*soak[min(res-1,max(0,floor(j)))*res+min(res-1,max(0,floor(i)))])
    if(clock-stamped>.13&&deep>.20){stamped=clock;tracks.stamp(x,z,random()*TAU,'ball',1.8*deep)}
  }
  return {
    begin(p,x,z){
      // Whoever comes back to the same place goes on where he stopped.
      const same=pads.find(q=>q.last&&hypot(q.mesh.position.x-x,q.mesh.position.z-z)<.6)
      pad=same||pads.reduce((a,b)=>(b.last||0)<(a.last||0)?b:a);pad.last=performance.now()
      if(!same){
        pad.soak.fill(0);pad.map.image.data.fill(0);pad.map.needsUpdate=true;pad.warm=0
        pad.mesh.position.set(x,top(x,z),z);pad.mesh.updateMatrix();pad.mesh.visible=!bare(x,z)
      }
      count=due=clock=0;stamped=0
    },
    // from, speed and strength belong to this very moment.
    step(dt,p,from,v,flow){
      patchAt.value.set(Math.round(p.x*6)/6,Math.round(p.z*6)/6)
      innerAt.value.set(Math.round((p.x+sin(p.yaw)*.95)*24)/24,Math.round((p.z-cos(p.yaw)*.95)*24)/24)
      for(const q of pads)if(q.warm>0){
        q.warm=max(0,q.warm-dt*.16)
        if(random()<dt*16*q.warm)puffs.emit('steam',{x:q.x+spread(.06),y:top(q.x,q.z)+.02,z:q.z+spread(.06)},{x:spread(.06),y:.22+.16*random(),z:spread(.06)},{size:.035,life:1.3+.7*random()})
      }
      if(!count&&!flow){water.visible=false;return}
      clock+=dt
      if(count>9&&random()<dt*34*flow){
        const o=wide*(7+floor(random()*(count-8)))
        if(list[o+8]>.1)puffs.emit('pee',{x:list[o],y:list[o+1],z:list[o+2]},{x:list[o+3]+spread(.22),y:list[o+4]+spread(.2),z:list[o+5]+spread(.22)},{size:.006+.005*random(),life:.6})
      }
      // The hall below draws another scene, only drops get there.
      if(flow&&bare(p.x,p.z))for(let n=dt*150*flow;n>random();n--)puffs.emit('pee',from,{x:v.x+spread(.07),y:v.y+spread(.06),z:v.z+spread(.07)},{size:.010+.004*random(),life:.62})
      for(let i=0;i<count;i++){
        const o=wide*i
        list[o]+=list[o+3]*dt;list[o+1]+=list[o+4]*dt-4.9*dt*dt;list[o+2]+=list[o+5]*dt;list[o+4]-=9.8*dt;list[o+7]+=dt
      }
      while(count){
        const o=wide*(count-1),x=list[o],z=list[o+2]
        if(list[o+1]>top(x,z)-.03&&list[o+7]<.9)break
        if(list[o+8]>.02)land(x,z,list[o+8])
        count--
      }
      for(due+=flow>0||count?dt:0;due>=each;due-=each){
        list.copyWithin(wide,0,wide*(nodes-1));count=min(nodes,count+1)
        const t=due-each
        list[0]=from.x+v.x*t;list[1]=from.y+v.y*t-4.9*t*t;list[2]=from.z+v.z*t;list[3]=v.x;list[4]=v.y-9.8*t;list[5]=v.z;list[6]=clock-t;list[7]=t;list[8]=flow
      }
      for(let i=0;i<=count;i++){
        const o=wide*(i-1)
        for(let k=0;k<2;k++){
          const a=6*i+3*k,b=8*i+4*k
          at[a]=i?list[o]:from.x;at[a+1]=i?list[o+1]:from.y;at[a+2]=i?list[o+2]:from.z
          way[a]=i?list[o+3]:v.x;way[a+1]=i?list[o+4]:v.y;way[a+2]=i?list[o+5]:v.z
          trace[b]=2*k-1;trace[b+1]=i?list[o+6]:clock;trace[b+2]=i?list[o+7]:0;trace[b+3]=i?list[o+8]:flow
        }
      }
      g.setDrawRange(0,6*count);water.visible=count>0
      for(const a of attributes){a.clearUpdateRanges();a.addUpdateRange(0,2*(count+1)*a.itemSize);a.needsUpdate=true}
    }
  }
}

// Balls of snow in the air. Whoever they hit finds out through onHit.
export function snowballs(parent,material,{ground,woods,puffs,tracks,wall=()=>false}){
  // Pressed by two hands: never quite round, with crumbs that stick out.
  const s=new Sewing(),lump=(x,y,z,f)=>sin(x*f+1.7*sin(y*f*.7))*sin(y*f*1.1+1.3*sin(z*f*.8))*sin(z*f*.9+sin(x*f*.6))
  s.sheet(20,28,(u,v)=>{
    const a=u*PI,b=v*TAU,x=sin(a)*cos(b),y=-cos(a),z=-sin(a)*sin(b),r=.0425*(1+.070*lump(x,y,z,2.7)+.050*lump(z,x,y,6.1)+.034*lump(y,z,x,13.7)-.05*x*x)
    return V(x*r,y*r,z*r)
  },[.5,2.6,.5],cloth.snow,{closed:true})
  const geometry=s.geometry(),pool=Array.from({length:8},()=>{
    const m=new T.Mesh(geometry,material);m.visible=false;m.raycast=()=>{};m.frustumCulled=false;parent.add(m);return m
  })
  const flying=[]
  return {
    geometry,flying,pool,
    throw(from,velocity,owner){
      const mesh=pool.find(m=>!m.visible)
      if(!mesh)return
      mesh.visible=true;mesh.position.copy(from)
      flying.push({mesh,v:velocity.clone(),owner,t:0})
    },
    update(dt,targets,onHit){
      for(let i=flying.length-1;i>=0;i--){
        const b=flying[i],p=b.mesh.position,steps=max(1,Math.ceil(b.v.length()*dt/.16))
        let over=false
        b.t+=dt
        for(let n=0;n<steps&&!over;n++){
          const h=dt/steps
          b.v.y-=9.81*h;p.addScaledVector(b.v,h)
          const hit=targets.find(o=>o!==b.owner&&!o.hidden&&p.y>o.y-.1&&p.y<o.y+(o.height||1.8)&&hypot(p.x-o.x,p.z-o.z)<(o.wide||.27))
          if(hit){onHit(hit,p,b);over=true;break}
          for(const o of woods.near(p.x,p.z))if(!o.gone&&hypot(p.x-o.x,p.z-o.z)<(o.r||.14)+.03&&p.y<(o.y||0)+(o.h||.7)){onHit(null,p,b,o);over=true;break}
          if(!over&&wall(p)){onHit(null,p,b,null,true);over=true}
          if(!over&&p.y<ground(p.x,p.z)+.02){tracks.stamp(p.x,p.z,0,'ball',.9);onHit(null,p,b);over=true}
        }
        if(over||b.t>5){
          const l=b.v.length()||1
          puffs.puff(p,{amount:.9,speed:.9,up:.5,size:.07,life:.7,way:{x:-b.v.x/l*.5,y:.2,z:-b.v.z/l*.5}})
          b.mesh.visible=false;flying.splice(i,1)
        }else b.mesh.rotation.set(b.t*9,b.t*4,0)
      }
    }
  }
}
// Velocity that lands a throw on a point after about its natural flight time.
export function lob(from,to,speed=9.5){
  const d=hypot(to.x-from.x,to.z-from.z),t=max(.22,d/speed)
  return V((to.x-from.x)/t,(to.y-from.y)/t+.5*9.81*t,(to.z-from.z)/t)
}

// The flame of a match. Its foot is the head of the match.
export function spark(uniforms){
  const m=new T.Mesh(new T.PlaneGeometry(.030,.052).translate(0,.017,0),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    uniforms:{time:uniforms.time,noiseMap:uniforms.noiseMap,size:{value:0}},vertexShader:`
      varying vec2 q;uniform float size;
      void main(){
        // Always upright, whatever the hand does.
        vec3 foot=(modelMatrix*vec4(0.,0.,0.,1.)).xyz,away=normalize(vec3(cameraPosition.x-foot.x,0.,cameraPosition.z-foot.z));
        q=position.xy;gl_Position=projectionMatrix*viewMatrix*vec4(foot+vec3(away.z,0.,-away.x)*q.x*(.6+.4*size)+vec3(0.,q.y*(.4+.6*size),0.),1.);
      }`,fragmentShader:`
      varying vec2 q;uniform float time,size;uniform sampler2D noiseMap;
      void main(){
        float v=(q.y+.004)/.040,sway=(texture2D(noiseMap,vec2(time*.011,.3)).r-.5)*.010*v*v;
        float wide=.0066*sqrt(max(0.,v))*pow(max(0.,1.-v),.62)*1.75,d=1.-abs(q.x-sway)/max(wide,.0004);
        float a=smoothstep(0.,.45,d)*step(0.,v)*min(1.,size),halo=.30*exp(-dot(q-vec2(0.,.010),q-vec2(0.,.010))/.000055)*min(1.,size);
        vec3 c=mix(vec3(1.,.46,.06),vec3(1.,.90,.55),smoothstep(.10,.75,d)*smoothstep(1.,.35,v));
        c=mix(vec3(.25,.35,.85),c,smoothstep(.02,.26,v));
        gl_FragColor=vec4(c*a*(.55+.45*smoothstep(0.,.3,v))+vec3(1.,.50,.14)*halo*(1.-a),a*.85);
      }`}))
  m.raycast=()=>{};m.frustumCulled=false;m.renderOrder=8;m.visible=false
  return m
}
// A small fire on a bed of branches. The flames are drawn, the light they
// throw on trunks, snow and faces comes from the shared fire lamp of the forest.
export function campfire(parent,uniforms){
  const root=new T.Group(),s=new Sewing(),heat={value:0},burnt={value:0},torch=new T.Vector4(0,0,0,0)
  for(let i=0;i<7;i++){const x=(i-3)*.062,l=.245-.05*abs(sin(i*2.1)),w=.03*sin(i*4.3);s.tube([V(x-.01*sin(i*3),.014,-l+w),V(x+.012*sin(i*5),.018+.008*sin(i*7),w),V(x,.014,l+w)],.027+.005*sin(i*3.7),8,[.30,.23,.18],cloth.wood,[.8,1.6])}
  for(let i=0;i<7;i++){
    const a=i/7*TAU+.3*sin(i*7),r=.185+.03*sin(i*3),lean=a+.55+.2*sin(i*2)
    billet(s,V(cos(a)*r,.035,sin(a)*r),V(cos(lean)*.045,.37+.055*sin(i*5),sin(lean)*.045),.043+.005*sin(i*4),a+2.2+.5*sin(i*6))
  }
  const laid=s.index.length
  for(let i=0;i<26;i++){
    const a=i*2.4,r=.10+.11*((i*.618)%1),l=a+2.4+.8*sin(i*3)
    s.tube([V(cos(a)*r,.045,sin(a)*r),V(cos(l)*.05,.17+.10*((i*.37)%1),sin(l)*.05)],u=>.0052-.0026*u,5,i%3?[.27,.18,.13]:[.42,.30,.20],cloth.wood,[1,2])
  }
  const flat={...uniforms,heat,burnt}
  const wood=new T.Mesh(s.geometry(),new T.ShaderMaterial({side:T.DoubleSide,uniforms:flat,vertexShader:`
    attribute vec3 tint;
    varying vec3 wp,N,at,dye;
    varying vec2 st;
    void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;at=position;dye=tint;st=uv;N=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*p;}`,fragmentShader:lighting+`
    uniform float heat,burnt;
    varying vec3 wp,N,at,dye;
    varying vec2 st;
    void main(){
      vec3 n=normalize(N),eye=normalize(cameraPosition-wp);
      if(dot(n,eye)<0.)n=-n;
      float grain=noise2(vec2(st.x*19.+.6*noise2(st*vec2(3.,2.)),st.y*2.3))*.5+noise2(vec2(st.x*61.,st.y*6.1))*.5;
      float patch_=noise2(at.xz*23.+at.y*17.)*.6+noise2(at.xy*61.+at.z*41.)*.4;
      // The fire eats its way out from the middle.
      float r=length(at.xz),near=smoothstep(.36,.03,r)*smoothstep(-.02,.05,at.y);
      float black=smoothstep(.10,.46,burnt*1.5*near+.5*(patch_-.5)*burnt);
      vec3 base=mix(dye*(.68+.52*grain),vec3(.052,.046,.044)*(.6+.9*grain),black);
      base=mix(base,vec3(.44,.42,.41),black*smoothstep(.62,.80,patch_)*.55*burnt);
      vec3 c=lambert(base,n,sunAt(wp,n),mix(.66,1.,smoothstep(-.02,.10,at.y)),.20);
      c=exposed(c,wp);
      // Embers show in the cracks between the scales of charcoal.
      vec2 q=vec2(st.x*17.,st.y*13.);
      float crack=1.-smoothstep(.0,.16,abs(noise2(q)*.6+noise2(q*2.3+7.)*.4-.5)),breath=.62+.38*sin(time*1.7+patch_*19.);
      c+=vec3(1.5,.36,.05)*crack*black*near*breath*(.18*burnt+1.15*heat);
      gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(2.2)),1.);
      #include <colorspace_fragment>
    }`}))
  const flame=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    uniforms:{time:uniforms.time,noiseMap:uniforms.noiseMap,dusk:uniforms.dusk||{value:0},heat},vertexShader:`
      varying vec2 q;
      varying float turn;
      void main(){
        // The sheet keeps facing the eye around its upright axis.
        vec3 foot=(modelMatrix*vec4(0.,0.,0.,1.)).xyz,away=normalize(vec3(cameraPosition.x-foot.x,0.,cameraPosition.z-foot.z));
        q=position.xy;turn=atan(away.x,away.z);
        gl_Position=projectionMatrix*viewMatrix*vec4(foot+vec3(away.z,0.,-away.x)*q.x+away*.09+vec3(0.,q.y,0.),1.);
      }`,fragmentShader:`
      varying vec2 q;
      varying float turn;
      uniform float time,heat,dusk;
      uniform sampler2D noiseMap;
      float cell(vec2 p){vec2 i=floor(p),f=fract(p);return texture2D(noiseMap,(i+.5+f*f*(3.-2.*f))/256.).r;}
      void main(){
        float f=0.,hot=0.;
        // Five tongues around the middle. They change places as one walks by.
        for(int i=0;i<5;i++){
          float k=float(i),a=turn+k*2.51,own=min(1.,k);
          float tall=(.10+1.02*heat)*(1.-.30*own-.045*k)*(.74+.52*cell(vec2(time*1.7+k*9.,k*5.)));
          float v=(q.y-.055)/tall;
          if(v<0.||v>1.2)continue;
          float x=q.x-.110*own*sin(a)*(1.-.55*v)-(cell(vec2(q.y*2.9-time*2.9+k*7.,k*3.))-.5)*.30*v*(.3+.7*heat);
          float wide=(.030+.115*heat)*(1.30-.40*own)*pow(max(0.,1.-v*.83),.8)*(.62+.38*smoothstep(0.,.22,v));
          float torn=cell(vec2(x*11.+k*11.,q.y*5.6-time*6.4))*.66+cell(vec2(x*27.-k*5.,q.y*13.-time*13.))*.34-.5;
          float d=1.-abs(x)/wide+torn*(.45+2.1*v)-.30*v*v;
          f=1.-(1.-f)*(1.-smoothstep(0.,.42,d)*(.92-.25*v));
          hot=max(hot,min(1.,d*.80+torn*.75)*(1.10-.78*v));
        }
        // Between the logs one still sees wood.
        f*=smoothstep(.02,.16,q.y)*smoothstep(0.,.06,heat)*mix(.46,1.,smoothstep(.12,.46,q.y+.25*hot-.10));
        if(f<.01)discard;
        vec3 c=mix(vec3(.88,.13,.01),vec3(1.,.44,.03),smoothstep(.02,.32,hot));
        c=mix(c,vec3(1.,.80,.30),smoothstep(.30,.86,hot));
        gl_FragColor=vec4(c*f,f*mix(.94,.66,dusk));
      }`})
  const fire=new T.Mesh(new T.PlaneGeometry(1,1.35).translate(0,.66,0),flame)
  // The air around it glows at night.
  const halo=new T.Mesh(new T.PlaneGeometry(3.4,3).translate(0,.5,0),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,uniforms:{glow:{value:0}},
    vertexShader:`varying vec2 q;
      void main(){
        vec3 foot=(modelMatrix*vec4(0.,0.,0.,1.)).xyz,away=normalize(vec3(cameraPosition.x-foot.x,0.,cameraPosition.z-foot.z));
        q=position.xy-vec2(0.,.45);
        vec4 eye=viewMatrix*vec4(foot+vec3(away.z,0.,-away.x)*position.x+vec3(0.,position.y,0.),1.),near=projectionMatrix*vec4(eye.xyz*(1.-min(.8,1.3/length(eye.xyz))),1.);
        gl_Position=projectionMatrix*eye;gl_Position.z=near.z/near.w*gl_Position.w;
      }`,fragmentShader:`varying vec2 q;uniform float glow;
      void main(){float d=length(q*vec2(1.,.92)),a=max(0.,1.-d/1.45);gl_FragColor=vec4(vec3(1.,.42,.10)*glow*a*a*(.35+.65*a*a),0.);}`}))
  for(const [i,m] of [wood,fire,halo].entries()){m.raycast=()=>{};m.frustumCulled=false;m.renderOrder=i?5+i*.1:0;root.add(m)}
  root.visible=false;parent.add(root)
  let left=0
  return {
    root,heat,torch,
    get lit(){return heat.value>.05},
    at(x,y,z){root.position.set(x,y,z);root.visible=true;root.updateMatrixWorld(true)},
    // 0 an empty place, 1 the logs lie there, 2 twigs under them.
    lay(stage){wood.visible=stage>0;wood.geometry.setDrawRange(0,stage>1?Infinity:laid);if(stage<2)burnt.value=0},
    light(seconds=420){left=seconds;heat.value=max(.03,heat.value)},
    feed(seconds=240){left=min(900,left+seconds);burnt.value*=.7},
    get left(){return left},
    update(dt,time,emit){
      left=max(0,left-dt)
      const goal=left>0?min(1,.35+left/90):0,f=uniforms.fire.value,dusk=uniforms.dusk?.value??1
      // It catches slowly, then all at once.
      heat.value+=(goal-heat.value)*min(1,dt*(goal>heat.value?.20+.62*heat.value:.5))
      const h=heat.value
      fire.visible=h>.004;halo.visible=h*dusk>.02
      burnt.value=min(1,burnt.value+dt*h*.02)
      if(!root.visible){f.copy(torch);return}
      const p=root.position,flicker=.86+.09*sin(time*11.3)+.07*sin(time*17.9+1)+.05*sin(time*29.1)
      f.set(p.x+.02*sin(time*7),p.y+.52,p.z+.02*cos(time*9),h*flicker*(.16+.38*dusk))
      if(torch.w>f.w)f.copy(torch)
      halo.material.uniforms.glow.value=.34*h*dusk*flicker
      if(h>.02){
        if(random()<dt*7*h)emit('spark',{x:p.x+spread(.12),y:p.y+.35,z:p.z+spread(.12)},{x:spread(.25),y:.9+random(),z:spread(.25)},{size:.012+.01*random(),life:1.1+random()})
        // Damp twigs smoke most while they catch.
        if(random()<dt*(11*h+70*h*(1-h)))emit('smoke',{x:p.x+spread(.08),y:p.y+.12+.75*h,z:p.z+spread(.08)},{x:.14+spread(.1),y:.62+.3*random(),z:spread(.1)},{size:.09+.13*h,life:3+1.6*random(),alpha:1.3+1.5*(1-h)})
      }
    }
  }
}
