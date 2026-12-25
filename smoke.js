import * as T from './vendor/three.module.min.js'
import {lighting} from './light.js'

// Thick smoke and steam. Every puff is a picture of a real volume, baked with
// the light that reaches it from the right, from above and from behind. The
// other three sides follow from those, so the evening sun turns with it.
const {sin,cos,min,max,abs,random,PI}=Math
const spread=k=>(random()-.5)*2*k
let sheet
export const smokeSheet=()=>sheet??=new T.TextureLoader().loadAsync('./art/kour.webp').then(t=>{t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;return t})

// start and end size, how fast it slows down, how the wind takes it
const kinds={
  plume:{size:[1.62,6.6],life:13,drag:.16,wind:1,rise:.62,alpha:.96,tint:[.37,.365,.37],fade:.45,turn:.10},
  soot:{size:[.50,3.8],life:12,drag:.18,wind:1.25,rise:.55,alpha:.92,tint:[.15,.147,.15],fade:.35,turn:.16},
  steam:{size:[.30,1.35],life:2.0,drag:1.5,wind:.6,rise:.55,alpha:.12,tint:[.90,.92,.96],fade:.05,turn:.7,thin:1},
  wisp:{size:[.25,1.5],life:4.6,drag:.8,wind:.8,rise:.22,alpha:.30,tint:[.86,.89,.94],fade:.25,turn:.3},
  fog:{size:[.7,2.7],life:6.5,drag:.75,wind:.15,rise:-.015,alpha:.42,tint:[.80,.83,.88],fade:.3,turn:.12}
}
// A leak under pressure: a thin cone of steam that races along its axis.
export function jets(parent,uniforms,list){
  const g=new T.InstancedBufferGeometry(),pos=[],index=[],rows=10
  for(let i=0;i<=rows;i++){pos.push(-1,i/rows,0,1,i/rows,0);if(i<rows){const k=2*i;index.push(k,k+1,k+2,k+1,k+3,k+2)}}
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(index)
  g.setAttribute('from',new T.InstancedBufferAttribute(new Float32Array(list.flatMap(j=>j.from.toArray())),3))
  g.setAttribute('way',new T.InstancedBufferAttribute(new Float32Array(list.flatMap(j=>j.way.toArray())),3))
  const power=new Float32Array(list.length).fill(1),live=new T.InstancedBufferAttribute(power,1);live.setUsage(T.DynamicDrawUsage)
  g.setAttribute('power',live);g.instanceCount=list.length
  const m=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,uniforms,vertexShader:`
      attribute vec3 from,way;attribute float power;
      varying vec3 wp;varying vec2 q;varying float press,seed;
      void main(){
        float t=position.y,l=mix(1.0,3.3,power);
        vec3 p=from+way*t*l;
        vec3 side=normalize(cross(way,cameraPosition-p));
        p+=side*position.x*(.024+(.34+.16*power)*t);
        wp=p;q=vec2(position.x,t);press=power;seed=from.x*3.1+from.z*1.7;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,fragmentShader:lighting+`
      varying vec3 wp;varying vec2 q;varying float press,seed;
      void main(){
        float n=noise2(vec2(q.x*1.6+seed,q.y*5.-time*13.))*.6+noise2(vec2(q.x*4.3+seed*2.,q.y*14.-time*27.))*.4;
        float edge=1.-smoothstep(.10,.95,abs(q.x)+(n-.5)*.95),along=1.-smoothstep(.30,.98,q.y+(n-.5)*.55);
        float a=edge*along*mix(.95,.30,q.y)*clamp(press*1.3,0.,1.)*smoothstep(.15,.6,distance(cameraPosition,wp));
        if(a<.004)discard;
        vec3 c=vec3(.93,.95,.98)*(daySky*.92+daySun*(.34+.5*pow(max(0.,dot(normalize(wp-cameraPosition),sunVector)),4.)));
        c=pow(max(exposed(c,wp),vec3(0.)),vec3(2.2));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        gl_FragColor=vec4(gl_FragColor.rgb*a,a);
      }`})
  const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.raycast=()=>{};mesh.renderOrder=6;mesh.matrixAutoUpdate=false;parent.add(mesh)
  return {mesh,set(i,v){if(abs(power[i]-v)>.004){power[i]=v;live.needsUpdate=true}},dispose(){g.dispose();m.dispose()}}
}
export function billows(parent,uniforms,map,room=170,chunk=''){
  const at=new Float32Array(4*room),look=new Float32Array(4*room),tone=new Float32Array(4*room),list=[]
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));g.setIndex([0,1,2,2,1,3])
  const live=[['at',at],['look',look],['tone',tone]].map(([name,data])=>{
    const a=new T.InstancedBufferAttribute(data,4);a.setUsage(T.DynamicDrawUsage);g.setAttribute(name,a);return a
  })
  g.instanceCount=0
  const ember={value:new T.Vector3(1,.35,.12)}
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    uniforms:{...uniforms,puffs:{value:map},ember},vertexShader:`
      attribute vec4 at,look,tone;
      uniform vec3 sunVector;
      varying vec3 wp,ray,sunny;
      varying vec4 tint,cells;
      varying vec2 turn;
      varying float glow,mixing;
      void main(){
        vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
        float c=cos(look.x),s=sin(look.x);
        vec2 q=mat2(c,s,-s,c)*position.xy;
        wp=at.xyz+(R*q.x+U*q.y)*at.w;
        vec3 F=normalize(cameraPosition-at.xyz);
        // The picture has turned, the sun has not.
        vec2 l=vec2(dot(sunVector,R),dot(sunVector,U));
        sunny=vec3(c*l.x+s*l.y,c*l.y-s*l.x,dot(sunVector,F));
        turn=vec2(s,c);
        ray=-F;tint=tone;glow=look.w;
        float k=floor(look.y),young=mod(k,8.),old=8.+mod(k*5.+3.,8.);
        vec2 p=position.xy*.5+.5;
        cells=vec4((mod(young,4.)+p.x)*.25,1.-(floor(young*.25)+1.-p.y)*.25,(mod(old,4.)+p.x)*.25,1.-(floor(old*.25)+1.-p.y)*.25);
        mixing=look.z;
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,fragmentShader:lighting+chunk+`
      uniform sampler2D puffs;
      uniform vec3 ember;
      varying vec3 wp,ray,sunny;
      varying vec4 tint,cells;
      varying vec2 turn;
      varying float glow,mixing;
      void main(){
        vec4 s=mix(texture2D(puffs,cells.xy),texture2D(puffs,cells.zw),mixing);
        // Thinning smoke is eaten from its edges inwards.
        float gone=1.-tint.a,a=clamp((s.a-gone*.62)/(1.-gone*.62),0.,1.)*mix(1.,.55,gone);
        if(a<.004)discard;
        vec3 way=abs(sunny)/(abs(sunny.x)+abs(sunny.y)+abs(sunny.z));
        float lit=way.x*(sunny.x>0.?s.r:1.12-.92*s.r)+way.y*(sunny.y>0.?s.g:1.12-.92*s.g)+way.z*(sunny.z<0.?s.b:.90-.35*s.b);
        float up=turn.y*(s.g-.5)+turn.x*(s.r-.5)+.5;
        #ifdef SMOKE_LIGHT
          vec3 c=smokeLight(tint.rgb,wp,up,s.b);
        #else
          float through=pow(max(0.,dot(ray,sunVector)),5.);
          vec3 c=tint.rgb*(daySun*lit*(.74+1.5*through*s.b)+mix(dayGround*.62,daySky*1.06,clamp(up,0.,1.)));
          c+=tint.rgb*ember*glow*(1.25-up);
          c=exposed(c,wp);
        #endif
        c=pow(max(c,vec3(0.)),vec3(2.2));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        gl_FragColor=vec4(gl_FragColor.rgb*a,a);
      }`})
  if(chunk)m.defines={SMOKE_LIGHT:1}
  const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.raycast=()=>{};mesh.renderOrder=7;mesh.matrixAutoUpdate=false
  parent.add(mesh)
  function emit(kind,p,v,{scale=1,glow=0,alpha=1,life=1,tint}={}){
    if(list.length>=room)return
    const k=kinds[kind],shade=.88+.24*random()
    list.push({k,x:p.x,y:p.y,z:p.z,u:v.x,v:v.y,w:v.z,t:0,life:k.life*life*(.82+.36*random()),from:k.size[0]*scale*(.8+.4*random()),to:k.size[1]*scale*(.75+.5*random()),
      frame:Math.floor(random()*64),spin:random()*2*PI,turn:spread(k.turn),glow,alpha:k.alpha*alpha,tint:(tint||k.tint).map(c=>c*shade)})
  }
  const sources=[]
  return {
    mesh,emit,ember,list,
    // Something that smokes on its own: rate in puffs per second.
    source(kind,rate,make){const s={kind,rate,make,left:random()/rate,on:1};sources.push(s);return s},
    clear(){list.length=0},
    update(dt,eye,wind=.4,time=0){
      for(const s of sources){
        if(s.on<=0)continue
        for(s.left-=dt*s.on;s.left<0;s.left+=(.7+.6*random())/s.rate){const [p,v,o]=s.make();emit(s.kind,p,v,o)}
      }
      for(let i=list.length-1;i>=0;i--){
        const q=list[i],{k}=q
        if((q.t+=dt)>q.life){list.splice(i,1);continue}
        const drag=Math.exp(-k.drag*dt),f=q.t/q.life
        q.u*=drag;q.w*=drag;q.v=k.rise+(q.v-k.rise)*drag
        // The higher it gets, the more the wind above the crowns has a say.
        const push=k.wind*min(1,q.t/4)*(.35+1.5*wind)
        q.x+=(q.u+push*.92+.16*sin(time*.6+q.frame))*dt;q.y+=q.v*dt;q.z+=(q.w+push*.36+.16*cos(time*.5+q.frame*2))*dt
        q.size=q.from+(q.to-q.from)*(1-(1-f)**1.7)
        q.far=(q.x-eye.x)**2+(q.y-eye.y)**2+(q.z-eye.z)**2
      }
      list.sort((a,b)=>b.far-a.far)
      list.forEach((q,n)=>{
        const {k}=q,f=q.t/q.life,i=4*n
        at[i]=q.x;at[i+1]=q.y;at[i+2]=q.z;at[i+3]=q.size
        look[i]=q.spin+q.turn*q.t;look[i+1]=q.frame;look[i+2]=k.thin??T.MathUtils.smoothstep(f,.12,.80);look[i+3]=q.glow*max(0,1-f*3)
        tone[i]=q.tint[0];tone[i+1]=q.tint[1];tone[i+2]=q.tint[2]
        // A puff right in front of the eyes must not fill the whole view.
        tone[i+3]=q.alpha*min(1,q.t*7/k.life**.35)*(1-T.MathUtils.smoothstep(f,k.fade,1))*T.MathUtils.smoothstep(Math.sqrt(q.far),q.size*.25,q.size*1.05+.25)
      })
      g.instanceCount=list.length;mesh.visible=list.length>0
      if(list.length)for(const a of live){a.clearUpdateRanges();a.addUpdateRange(0,4*list.length);a.needsUpdate=true}
    },
    dispose(){g.dispose();m.dispose()}
  }
}
