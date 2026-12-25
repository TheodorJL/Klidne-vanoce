import * as T from './vendor/three.module.min.js'
import {elevation,pathDist,random,sign,start,placementScale} from './ecology.js'
import {gate,groundwork,plan} from './gate.js'
import {mobile} from './mobile.js'
import {lighting,noise} from './light.js'
import {printShader,trackMap,trackShader} from './tracks.js'

const {floor,hypot,max,min,exp,abs,round}=Math
const {smoothstep,lerp,clamp}=T.MathUtils
const n=721,half=360,per=6

// Fresh snow in metres above the forest floor. Boots have packed the trail,
// trunks stand in wells and dense spruces keep most flakes in their boughs.
export function snowDepth(world){
  const cells=new Map(),cell=(x,z)=>floor(x/2)+512*floor(z/2)
  function hollow(x,z,from,to,keep){
    const item={x,z,from,to,keep}
    for(let i=floor((x-to)/2);i<=floor((x+to)/2);i++)for(let j=floor((z-to)/2);j<=floor((z+to)/2);j++){
      const k=i+512*j
      if(!cells.has(k))cells.set(k,[])
      cells.get(k).push(item)
    }
  }
  for(const t of world.trees){
    hollow(t.x,t.z,t.r*.9,t.r+.62,.16)
    if(t.type==='smrk'&&t.h>9)hollow(t.x,t.z,t.r+.5,t.r+2.1,.62)
  }
  // Mushrooms survive where a bough or a passing deer kept the ground bare.
  for(const f of world.finds)hollow(f.x,f.z,.07+.075*placementScale(f),.44,0)
  hollow(sign.x,sign.z,.12,.75,.3);hollow(start.x,start.z,.5,2.4,.55)
  return (x,z)=>{
    const d=pathDist(x,z)
    let h=.145+.085*noise(x*.19+3.1,z*.19)+.05*noise(x*.77,z*.77+5.3)
    if(d<1.7){
      const trod=1-smoothstep(d+.16*(noise(x*2.3,z*2.3)-.5),.38,.92)
      h=lerp(h,.052,trod)+.034*exp(-(((d-1.04)/.21)**2))
    }
    const near=cells.get(cell(x,z))
    if(near)for(const p of near){
      const r=hypot(x-p.x,z-p.z)
      if(r<p.to)h*=lerp(p.keep,1,smoothstep(r,p.from,p.to))
    }
    return h
  }
}

// One texture carries the surface, its slope and the thickness of the snow.
// Both the wide tiles and the fine patch under the player read it.
export function snowSurface(world){
  const depth=snowDepth(world),data=new Float32Array(4*n*n),lay=world.built&&groundwork(elevation).lay
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=(i-half)/per,z=(j-half)/per,k=j*n+i
    let h=x*x+z*z>84*84?.15:depth(x,z),y=elevation(x,z)+h
    // The bunker has its own mound and a ramp cut into the ground.
    const dug=lay?.(x,z,y,h)
    if(dug)[y,h]=dug
    data[4*k]=y;data[4*k+3]=h
  }
  const at=(i,j)=>data[4*(clamp(j,0,n-1)*n+clamp(i,0,n-1))]
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=4*(j*n+i)
    data[k+1]=(at(i-1,j)-at(i+1,j))*per/2;data[k+2]=(at(i,j-1)-at(i,j+1))*per/2
  }
  const map=new T.DataTexture(data,n,n,T.RGBAFormat,T.FloatType)
  map.needsUpdate=true
  function sample(x,z,c){
    const u=clamp(x*per+half,0,n-1.001),v=clamp(z*per+half,0,n-1.001),i=floor(u),j=floor(v),f=u-i,g=v-j
    const a=data[4*(j*n+i+1)+c],b=data[4*((j+1)*n+i)+c]
    if(f+g<=1)return data[4*(j*n+i)+c]*(1-f-g)+a*f+b*g
    return data[4*((j+1)*n+i+1)+c]*(f+g-1)+a*(1-g)+b*(1-f)
  }
  return {map,data,height:(x,z)=>sample(x,z,0),thickness:(x,z)=>sample(x,z,3),dispose:()=>map.dispose()}
}

const gridSampling=`
  uniform highp sampler2D snowGrid;
  // The same two triangles per cell as the wide tiles, so the edges meet.
  vec4 snowAt(vec2 p){
    vec2 q=clamp(p*6.+360.,vec2(0.),vec2(719.999));
    ivec2 i=ivec2(floor(q));vec2 f=fract(q);
    bool upper=f.x+f.y>1.;
    vec4 c=texelFetch(snowGrid,i+ivec2(upper?1:0),0);
    vec4 a=texelFetch(snowGrid,i+ivec2(1,0),0),b=texelFetch(snowGrid,i+ivec2(0,1),0);
    vec2 w=upper?1.-f.yx:f;
    return c+(a-c)*w.x+(b-c)*w.y;
  }`
// Between the walls of the ramp and in its door there is concrete, no snow.
const pit=`
  bool dugOut(vec2 q){
    q-=vec2(${gate.x.toFixed(3)},${gate.z.toFixed(3)});
    q=vec2(q.x*${Math.cos(gate.yaw).toFixed(6)}-q.y*${Math.sin(gate.yaw).toFixed(6)},q.x*${Math.sin(gate.yaw).toFixed(6)}+q.y*${Math.cos(gate.yaw).toFixed(6)});
    return abs(q.x)<${(plan.half+plan.wall/2).toFixed(3)}&&q.y>${(-plan.thick).toFixed(3)}&&q.y<${(plan.ramp-.12).toFixed(3)};
  }`
// One coarse map over the whole forest says what was spilled and how much of
// it: pooled blood, spatter, black slime and the contact shade of whatever
// lies there. Every edge, drop and crystal is made here, in the pixel.
const spilled=`
  uniform sampler2D stains;
  float toss(vec2 p){vec3 v=fract(vec3(p.xyx)*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
  // Drops of four sizes. x: blood, y: soaked rim, zw: slope of the holes
  // which they melted while they were warm.
  vec4 drops(vec2 q,float amount,float pixel){
    vec4 sum=vec4(0.);
    float cell=.26,soft=max(.0012,.75*pixel);
    for(int i=0;i<4;i++){
      vec2 g=q/cell+float(i)*17.3,c=floor(g);
      if(toss(c)<amount*(i==0?.55:.80)){
        float r=cell*mix(.045,.150,toss(c+11.9)*toss(c+23.1));
        vec2 d=(fract(g)-.32-.36*vec2(toss(c+3.1),toss(c+7.7)))*cell;
        float l=length(d)+1e-5;
        vec2 way=d/l;
        float edge=r*(.80+.42*noise2(way*1.7+c*3.1)),keep=min(1.,r/soft);
        float in_=(1.-smoothstep(edge-soft,edge+soft,l))*keep;
        sum.x=max(sum.x,in_);
        sum.y=max(sum.y,(1.-smoothstep(edge*.9,edge*1.9+soft,l))*keep);
        sum.zw+=way*in_*smoothstep(.35,.95,l/edge)*.9;
      }
      cell*=.53;if(cell<pixel*5.)break;
    }
    return sum;
  }`
const cells=216,patchSize=cells/24
// A finer piece of snow before his feet, dense enough for the walls of a print.
const innerSize=3,innerCells=innerSize*(mobile?48:96)

function material(uniforms,flags){
  return new T.ShaderMaterial({defines:{GROUND:1,...flags},uniforms,vertexShader:`
    ${gridSampling}
    varying vec3 wp,N;
    varying float deep,fine;
    #ifdef PATCH
      uniform vec2 patchAt,innerAt;
      ${trackShader}
      uniform sampler2D noiseMap;
      // The finished surface: the drift, small lumps and what was pressed in.
      float surface(vec2 q,vec4 s,float share,bool sharp){
        float lump=texture2D(noiseMap,q*.037).r*.62+texture2D(noiseMap,q*.113).r*.38-.5;
        float loose=smoothstep(.03,.12,s.w),hole=sharp?pressedFine(q):pressed(q);
        return s.x+share*(.021*lump*loose-min(s.w*.92,hole));
      }
      float corner(vec2 node){vec2 q=node/24.;return surface(q,snowAt(q),1.,false);}
    #endif
    void main(){
      fine=0.;
      #if defined(INNER)
        vec2 q=position.xz+innerAt;
        vec4 s=snowAt(q);
        vec2 rim=abs(position.xz);
        fine=1.;
        float own=1.-smoothstep(${(innerSize/2-.24).toFixed(3)},${(innerSize/2-.03).toFixed(3)},max(rim.x,rim.y));
        float high=own>0.?surface(q,s,1.,true):0.;
        if(own<1.){
          // Meet the wider patch on the very triangles that it draws.
          vec2 g=q*24.,i=floor(g+.002),f=max(g-i,0.);
          bool upper=f.x+f.y>1.;
          float c=corner(i+(upper?1.:0.)),a=corner(i+vec2(1.,0.)),b=corner(i+vec2(0.,1.));
          vec2 w=upper?1.-f.yx:f;
          high=mix(c+(a-c)*w.x+(b-c)*w.y,high,own);
        }
        s.x=high;
      #elif defined(PATCH)
        vec2 q=position.xz+patchAt;
        vec4 s=snowAt(q);
        vec2 rim=abs(position.xz);
        fine=1.-smoothstep(${(patchSize/2-.62).toFixed(3)},${(patchSize/2-.04).toFixed(3)},max(rim.x,rim.y));
        s.x=surface(q,s,fine,false);
      #elif defined(FAR)
        vec2 q=position.xz;
        vec4 s=vec4(position.y,0.,0.,.2);
      #else
        vec2 q=(modelMatrix*vec4(position,1.)).xz;
        vec4 s=texelFetch(snowGrid,ivec2(clamp(floor(q*6.+360.5),vec2(0.),vec2(720.))),0);
      #endif
      wp=vec3(q.x,s.x,q.y);deep=s.w;
      #ifdef FAR
        N=normal;
      #else
        N=vec3(s.y,1.,s.z);
      #endif
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }`,
  fragmentShader:`#define OWN_FACE
    vec3 ownFace=vec3(0.,1.,0.);
  `+lighting+`
    ${trackShader}
    ${printShader}
    varying vec3 wp,N;
    varying float deep,fine;
    uniform vec2 patchAt,innerAt;
    uniform sampler2D needles,ground;
    ${flags.FAR?'':pit+spilled}
    #ifdef PATCH
      ${gridSampling}
    #endif
    float sparkle(vec2 q,vec3 eye,float d){
      vec2 g=q*118.,c=floor(g);
      vec3 h=fract(sin(vec3(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3)),dot(c,vec2(419.2,371.9))))*43758.5453);
      vec3 facet=normalize(vec3(h.x-.5,.42,h.y-.5));
      float hit=max(0.,dot(reflect(-eye,facet),sunVector));
      return pow(hit,190.)*step(.62,h.z)*(1.-smoothstep(1.6,6.5,d));
    }
    void main(){
      vec2 q=wp.xz;
      #ifndef FAR
        if(dugOut(q))discard;
      #endif
      #ifndef PATCH
        #ifndef FAR
          vec2 rim=abs(q-patchAt);
          if(max(rim.x,rim.y)<${(patchSize/2-.003).toFixed(3)})discard;
        #endif
      #elif !defined(INNER)
        vec2 rim=abs(q-innerAt);
        if(max(rim.x,rim.y)<${(innerSize/2-.003).toFixed(3)})discard;
      #endif
      vec3 n=normalize(N);
      float dist=distance(cameraPosition,wp),close=1.-smoothstep(5.,17.,dist);
      vec2 shadePair=texture2D(shade,q*(1./144.)+.5).rg;
      float broad=noise2(q*.63),clump=noise2(q*2.9+4.7),grain=noise2(q*11.3),fleck=noise2(q*43.);
      // Wind settles the crust into shallow ripples. Boots break through it.
      vec2 e=vec2(.09,0.);
      vec2 ripple=vec2(noise2((q+e)*2.9+4.7)-clump,noise2((q+e.yx)*2.9+4.7)-clump)*.42;
      ripple+=close*vec2(noise2((q+e*.24)*11.3)-grain,noise2((q+e.yx*.24)*11.3)-grain)*.62;
      ripple+=close*close*vec2(noise2((q+e*.07)*43.)-fleck,noise2((q+e.yx*.07)*43.)-fleck)*.36;
      // The cover ends in ragged tongues, not along the triangles of the grid.
      float cover=deep;
      #ifdef PATCH
        cover=snowAt(q+vec2(noise2(q*7.3+2.)-.5,noise2(q*7.3+31.)-.5)*.15+vec2(noise2(q*23.+5.)-.5,noise2(q*23.+17.)-.5)*.05).w;
      #endif
      float loose=smoothstep(.025,.13,cover);
      vec4 print=vec4(0.);
      float down=0.,sun=sunAt(wp,n);
      #ifndef FAR
        print=footprint(q,dist);
        down=smoothstep(.004,.030,print.z);
        ripple*=1.-.7*down;
        // Close prints get real shadows, distant ones only a darker floor.
        float far=smoothstep(6.,9.,dist);
        if(far<1.&&touched>.001&&daySun.r>.02)sun*=mix(inPrint(q,print.z,n,sunVector),1.,far);
        sun*=1.-.45*down*far;
      #endif
      n=normalize(n+vec3(-ripple.x,0.,-ripple.y)*(.35+.65*loose)+vec3(print.x,0.,print.y));
      // Red also holds the soft shadows of mushrooms.
      float ao=mix(sqrt(min(shadePair.r,shadePair.g)),1.,.25);
      // Light scatters inside deep snow and leaves the hollows blue.
      vec3 snow=mix(vec3(.875,.905,.95),vec3(.955,.965,.975),.5*clump+.5*broad);
      float packed=(1.-smoothstep(.05,.115,cover))*smoothstep(.012,.045,cover);
      snow*=mix(vec3(1.),vec3(.895,.91,.935),packed*(.55+.45*grain));
      snow*=1.-down*vec3(.105,.075,.038);
      // Needles, bark dust and soil show through where the cover is thin.
      vec3 floorColour=textureGrad(needles,q*.71,dFdx(q)*.71,dFdy(q)*.71).rgb*vec3(.62,.56,.49);
      float litter=smoothstep(.79,.93,.55*fleck+.30*grain+.15*broad)*(.30+.5*packed)*close;
      float bare=1.-smoothstep(.004,.05,cover-.045*(grain*.6+fleck*.4-.42));
      vec3 base=mix(snow,floorColour*1.15,max(bare,litter*.62));
      float hollow=print.w,wet=0.,goo=0.;
      #ifndef FAR
        vec4 stain=texture2D(stains,q*(1./120.)+.5);
        if(stain.r+stain.g+stain.b+stain.a>.006){
          ao*=1.-.80*stain.a;sun*=1.-.62*stain.a;
          float rag=.40*(clump-.5)+.42*(grain-.5)+.30*(fleck-.5),blood=0.;
          if(stain.r+stain.g>.006){
            vec4 drop=stain.g>.006?drops(q,stain.g,max(length(dFdx(q)),length(dFdy(q)))):vec4(0.);
            float much=stain.r>.004?stain.r+rag*min(1.,stain.r*3.4):0.,core=smoothstep(.60,.86,much);
            blood=max(smoothstep(.36,.45,much),drop.x);
            float soak=max(smoothstep(.07,.40,much),drop.y);
            // Blood runs between the crystals and thins out to pink. In the
            // middle it froze dark, with a skin on it.
            vec3 tint=base*mix(vec3(1.),mix(vec3(.985,.70,.69),vec3(.93,.33,.34),soak),smoothstep(0.,.35,soak));
            tint=mix(tint,base,.55*smoothstep(.60,.74,fleck)*(1.-blood));
            vec3 red=mix(vec3(.42,.030,.035),vec3(.185,.014,.019),max(core,.55*drop.x*smoothstep(.35,.7,grain)));
            base=mix(tint,red*(.80+.42*fleck),blood);
            wet=blood*(.30+.70*core);
            n=normalize(n+vec3(drop.z,0.,drop.w)*close-vec3(ripple.x,0.,ripple.y)*.35*blood);
            ao*=1.-.22*blood;
          }
          if(stain.b>.004){
            float much=stain.b+rag*.62*min(1.,stain.b*3.);
            goo=smoothstep(.40,.455,much);
            // Around it the snow has rotted to grey slush.
            float rot=smoothstep(.05,.40,much);
            base=mix(base,base*vec3(.47,.50,.45)*(.82+.3*fleck),rot);
            base=mix(base,vec3(.020,.026,.019),goo);
            n=normalize(mix(n,vec3((noise2(q*7.1+time*.05)-.5)*.30,1.,(noise2(q*7.1+40.-time*.04)-.5)*.30),goo*.86));
            wet=max(wet,max(goo*2.6,.34*rot));ao=mix(ao,1.,goo*.5);
          }
        }
      #endif
      vec3 c=lambert(base,n,sun,ao*(1.-.46*hollow),.20);
      // Subsurface glow keeps the shaded side of every drift from going grey.
      c+=(1.-bare)*vec3(.018,.036,.066)*(1.-n.y+hollow);
      vec3 eye=normalize(cameraPosition-wp);
      c+=(1.-bare)*sparkle(q,eye,dist)*(.18+sun)*1.5*daySun*(1.-.7*down)*(1.-min(1.,wet*1.6));
      if(wet>0.){
        vec3 r=reflect(-eye,n);
        float rim=1.-max(0.,dot(n,eye));
        vec3 sky=mix(dayGround*.6,mix(daySky,dayAir,.4)*1.1,smoothstep(-.10,.55,r.y+.16*(noise2(r.xz*6.)-.5)));
        c+=wet*(sky*(.035+.52*rim*rim*rim*rim)+daySun*sun*.55*pow(max(0.,dot(r,sunVector)),46.)+
          lamp.w*vec3(1.,.93,.80)*.16*pow(max(0.,dot(n,eye)),60.)*smoothstep(.86,.98,-dot(eye,lamp.xyz)));
      }
      ownFace=n;
      gl_FragColor=vec4(pow(max(vec3(0.),exposed(c,wp)),vec3(2.2)),1.);
      #include <colorspace_fragment>
    }`})
}

export function winterFloor(renderer,scene,world,uniforms){
  const surface=snowSurface(world)
  // Boots sink most of the way through. Eyes glide over single prints.
  const sink=(x,z)=>min(surface.thickness(x,z)*.62,.105),tracks=trackMap(renderer,world,sink)
  uniforms.snowGrid={value:surface.map}
  // Nothing is spilled until somebody hands over a map of 120 by 120 metres.
  const clean=new T.DataTexture(new Uint8Array(4),1,1);clean.needsUpdate=true
  uniforms.stains={value:clean}
  Object.assign(uniforms,tracks.uniforms)
  const patchAt={value:new T.Vector2(1e4,1e4)},innerAt={value:new T.Vector2(1e4,1e4)},shared={...uniforms,patchAt,innerAt}
  const wide=material(shared,{}),near=material(shared,{PATCH:1}),close=material(shared,{PATCH:1,INNER:1}),far=material(shared,{FAR:1})
  // Every tile draws the same flat grid. The vertex shader lifts it.
  const flat=grid(120,20),meshes=[]
  for(let X=-60;X<60;X+=20)for(let Z=-60;Z<60;Z+=20){
    const m=new T.Mesh(flat,wide);m.position.set(X+10,0,Z+10);m.updateMatrix();m.matrixAutoUpdate=false
    let lo=Infinity,hi=-Infinity
    for(let j=(Z+60)*per;j<=(Z+80)*per;j+=4)for(let i=(X+60)*per;i<=(X+80)*per;i+=4){
      const h=surface.data[4*(j*n+i)];lo=min(lo,h);hi=max(hi,h)
    }
    const box=new T.Box3(new T.Vector3(X,lo-.4,Z),new T.Vector3(X+20,hi+.4,Z+20))
    meshes.push({m,box});m.frustumCulled=false;scene.add(m)
  }
  const ring=outskirts(surface)
  const horizon=new T.Mesh(ring,far);horizon.matrixAutoUpdate=false;horizon.frustumCulled=false;scene.add(horizon)
  const patch=new T.Mesh(grid(cells,patchSize),near)
  const inner=new T.Mesh(grid(innerCells,innerSize),close)
  for(const m of [patch,inner]){m.frustumCulled=false;m.matrixAutoUpdate=false;scene.add(m)}
  return {
    tracks,height:surface.height,thickness:surface.thickness,
    ground:(x,z)=>surface.height(x,z)-sink(x,z),
    move({x,z,yaw}){
      patchAt.value.set(round(x*per)/per,round(z*per)/per)
      if(yaw===undefined)return
      innerAt.value.set(round((x+Math.sin(yaw)*.95)*24)/24,round((z-Math.cos(yaw)*.95)*24)/24)
      tracks.follow({x,z,yaw})
    },
    cull(frustum){for(const {m,box} of meshes)m.visible=frustum.intersectsBox(box)},
    dispose(){surface.dispose();tracks.dispose();clean.dispose()}
  }
}

function grid(count,size){
  const g=new T.PlaneGeometry(size,size,count,count).rotateX(-Math.PI/2)
  // Match the diagonal used by snowAt: from (1, 0) to (0, 1).
  const index=[],row=count+1
  for(let j=0;j<count;j++)for(let i=0;i<count;i++){
    const a=j*row+i
    index.push(a,a+row,a+1,a+1,a+row,a+row+1)
  }
  g.setIndex(index)
  return g
}

// Coarse hills beyond the fence of the walkable forest.
function outskirts(surface){
  const pos=[],nor=[],index=[],step=5
  const vertex=(x,z)=>{
    const inside=max(abs(x),abs(z))<=60
    const h=(a,b)=>max(abs(a),abs(b))<=60?surface.height(a,b):elevation(a,b)+.17
    pos.push(x,inside?h(x,z):h(x,z),z)
    nor.push(h(x-1,z)-h(x+1,z),2,h(x,z-1)-h(x,z+1))
    return pos.length/3-1
  }
  const ids=new Map(),id=(x,z)=>{const k=x+1000*z;if(!ids.has(k))ids.set(k,vertex(x,z));return ids.get(k)}
  for(let x=-120;x<120;x+=step)for(let z=-120;z<120;z+=step){
    if(x>=-60&&x<60&&z>=-60&&z<60||hypot(x+2.5,z+2.5)>132)continue
    const a=id(x,z),b=id(x+step,z),c=id(x,z+step),d=id(x+step,z+step)
    index.push(a,c,b,b,c,d)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
  g.setIndex(index);g.normalizeNormals()
  return g
}

// Thousands of separate flakes in a box that travels with the camera. They
// are drawn over the finished picture and compared with its depth, so the
// motion filter for thin branches never smears them.
export function snowfall(uniforms){
  const rnd=random(20261224),count=mobile?5200:15000,seed=new Float32Array(4*count)
  for(let i=0;i<seed.length;i++)seed[i]=rnd()
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(3*count),3))
  g.setAttribute('seed',new T.BufferAttribute(seed,4))
  const drift={value:new T.Vector3()},amount={value:1},view={value:new T.Vector2(1,1)}
  const material=new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,
    uniforms:{time:uniforms.time,daySky:uniforms.daySky,lamp:uniforms.lamp,fire:uniforms.fire,beacon:uniforms.beacon,beams:uniforms.beams,headlight:uniforms.headlight,drift,amount,view,depth:{value:null}},
    vertexShader:`
      attribute vec4 seed;
      uniform vec3 drift;
      uniform float time,amount;
      uniform vec2 view;
      uniform vec3 daySky;
      uniform vec4 lamp,fire,beacon,beams,headlight;
      varying float alpha,range,soft;
      varying vec3 lit;
      void main(){
        // A dense box around the eyes sits inside a wide, thinner one.
        bool close=fract(seed.x*91.7)<.42;
        vec3 box=close?vec3(9.,6.5,9.):vec3(31.,16.,31.);
        vec3 p=seed.xyz*box+drift*vec3(.75+.5*seed.w,.72+.56*seed.w,.75+.5*seed.w);
        p.xz+=vec2(sin(time*(.7+seed.w)+seed.x*41.),cos(time*(.6+.8*seed.w)+seed.z*37.))*(.10+.16*seed.y);
        p=mod(p-cameraPosition+.5*box,box)-.5*box+cameraPosition;
        vec4 eye=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        range=-eye.z;
        float size=(.0068+.0112*seed.w*seed.w)*projectionMatrix[1][1]*view.y/max(.08,range);
        gl_PointSize=clamp(size,1.7,42.);
        soft=smoothstep(7.,26.,size);
        // Below two pixels a flake keeps its share of light, not its size.
        alpha=min(1.,size*size/2.4)*(.94-.60*soft)*smoothstep(.12,.55,range)*
          (1.-smoothstep(close?3.4:12.,close?4.5:15.5,range));
        lit=min(vec3(1.),daySky*vec3(1.42,1.34,1.22)+.14);
        vec3 ray=p-cameraPosition;
        float far=dot(ray,ray);
        lit+=lamp.w*smoothstep(.86,.985,dot(ray,lamp.xyz)*inversesqrt(far))*vec3(.8,.76,.68)/(1.+.05*far);
        ray=p-fire.xyz;
        lit+=fire.w*vec3(1.3,.62,.22)/(1.+.8*dot(ray,ray));
        if(beacon.w>0.){
          ray=p-beacon.xyz;
          vec2 to=ray.xz*inversesqrt(dot(ray.xz,ray.xz)+.01);
          float blue=dot(smoothstep(vec2(.82),vec2(.995),vec2(dot(to,beams.xy),dot(to,beams.zw))),vec2(1.));
          lit+=beacon.w*vec3(.08,.36,1.5)*(.04+blue)/(1.+.022*dot(ray,ray));
          ray=p-vec3(beacon.x+2.36*headlight.x,beacon.y-.86,beacon.z+2.36*headlight.y);
          far=dot(ray,ray);ray*=inversesqrt(far+.001);
          float white=step(0.,dot(ray.xz,headlight.xy))*smoothstep(.45,.05,abs(ray.x*headlight.y-ray.z*headlight.x))*smoothstep(.16,.02,ray.y);
          lit+=headlight.z*vec3(1.1,1.04,.92)*white/(1.+.010*far);
        }
        // It does not snow under the roof of the bunker.
        vec2 g=p.xz-vec2(${gate.x.toFixed(3)},${gate.z.toFixed(3)});g=vec2(g.x*${Math.cos(gate.yaw).toFixed(5)}-g.y*(${Math.sin(gate.yaw).toFixed(5)}),g.x*(${Math.sin(gate.yaw).toFixed(5)})+g.y*${Math.cos(gate.yaw).toFixed(5)});
        bool roofed=abs(g.x)<3.2&&g.y<-.35&&g.y>-7.4&&p.y<1.55;
        if(roofed||fract(seed.w*17.31+seed.x)>amount)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`
      uniform sampler2D depth;
      uniform vec2 view;
      varying float alpha,range,soft;
      varying vec3 lit;
      void main(){
        float z=texture2D(depth,gl_FragCoord.xy/view).r;
        float scene=(.028*96.)/(96.-z*(96.-.028));
        float a=alpha*smoothstep(-.02,.10,scene-range);
        float r=length(gl_PointCoord-.5);
        a*=1.-smoothstep(mix(.22,.05,soft),.5,r);
        if(a<.01)discard;
        gl_FragColor=vec4(lit,a);
      }`})
  const points=new T.Points(g,material);points.frustumCulled=false
  const scene=new T.Scene();scene.add(points)
  let last=0
  return {
    draw(renderer,camera,depth){
      const {width,height}=renderer.domElement,wind=uniforms.windStrength.value
      const time=uniforms.time.value,dt=clamp(time-last,0,.1);last=time
      drift.value.x+=dt*(.35+2.3*wind);drift.value.z+=dt*(.12+.9*wind);drift.value.y-=dt*(1.02+.25*wind)
      amount.value=.62+.24*Math.sin(time*.021)+.14*Math.sin(time*.0573+1)
      view.value.set(width,height);material.uniforms.depth.value=depth
      const clear=renderer.autoClear;renderer.autoClear=false
      renderer.render(scene,camera);renderer.autoClear=clear
    },
    dispose(){g.dispose();material.dispose()}
  }
}
