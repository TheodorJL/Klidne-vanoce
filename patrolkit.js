import * as T from './vendor/three.module.min.js'
import {Sewing,flaskHeld,cloth} from './wear.js'

const {sin,cos,PI,max,min,abs,round,sqrt}=Math
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),TAU=2*PI
const smooth=(x,a,b)=>{const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)}

// The fur collar of a winter coat: a padded band between two edges that were
// measured on the coat itself, from the zip to the nape of the neck.
const inner=[[.004,1.352,.172],[.030,1.400,.152],[.062,1.450,.118],[.100,1.497,.062],[.106,1.521,.010],[.090,1.538,-.040],[.055,1.550,-.078],[0,1.556,-.093]]
const outer=[[.030,1.335,.176],[.082,1.385,.160],[.120,1.430,.128],[.158,1.475,.065],[.165,1.495,0],[.140,1.505,-.080],[.085,1.500,-.120],[0,1.495,-.130]]
function collar(){
  const s=new Sewing(),line=list=>new T.CatmullRomCurve3([...list,...list.slice(0,-1).reverse().map(([x,y,z])=>[-x,y,z])].map(p=>V(...p)))
  const a=line(inner),b=line(outer),up=V(),out=V(),mid=V(),n=V(),t=V()
  const tone=(u,v)=>{const k=.80+.35*sin(u*61)*sin(v*23+u*9);return [.245*k,.205*k,.165*k]}
  s.sheet(64,16,(u,v)=>{
    const p=a.getPoint(u),q=b.getPoint(u),w=v*TAU,tuft=1+.10*sin(u*97+v*31)+.07*sin(u*173-v*47)
    mid.addVectors(p,q).multiplyScalar(.5);out.subVectors(q,p);const wide=out.length()/2;out.normalize()
    t.copy(a.getTangent(u));n.crossVectors(t,out).normalize();if(n.y<0)n.negate()
    const end=sqrt(max(0,1-(abs(2*u-1))**14)),thick=.020*tuft*end
    return up.copy(mid).addScaledVector(out,cos(w)*(wide*.98+.006*tuft)*(.35+.65*end)).addScaledVector(n,sin(w)*thick+.006).clone()
  },tone,cloth.fur,{closed:true,scale:[7,2]})
  return s.geometry()
}
// Grey, thick and older than his career.
function moustache(){
  const s=new Sewing()
  s.sheet(26,10,(u,v)=>{
    const x=2*u-1,w=v*TAU,k=sqrt(max(0,1-abs(x)**2.6)),dip=1-exp0(x*7)
    const c=V(.037*x,1.6315-.0225*x*x+.0035*dip,.1385-.0245*x*x)
    return c.add(V(.0012*sin(v*41+x*30),(.0074*k+.0008*sin(x*83+v*19))*sin(w)-.0015*k,.0052*k*cos(w)+.0008*sin(x*61+v*23)))
  },(u,v)=>{const k=.86+.24*sin(u*97+v*13);return [.50*k,.485*k,.46*k]},cloth.fur,{closed:true,scale:[2,1]})
  return s.geometry()
}
const exp0=x=>Math.exp(-x*x)

function torch(){
  const s=new Sewing(),body=[.045,.047,.052],rim=[.32,.33,.35]
  s.tube([V(0,-.085,0),V(0,.060,0)],.0150,14,body,cloth.metal,[4,3])
  s.tube([V(0,.055,0),V(0,.078,0),V(0,.094,0),V(0,.120,0)],u=>.0150+.0085*smooth(u,.2,.8),16,body,cloth.metal,[4,1])
  s.tube([V(0,.118,0),V(0,.126,0)],.0245,16,rim,cloth.metal,[1,1])
  s.ball(V(0,.121,0),.0195,[1,.97,.86],cloth.glass,.35,6,14)
  return s.geometry()
}
// A black notebook with a rubber band and a page that is already half full.
function notebook(){
  const s=new Sewing(),slab=(c,w,h,d,tint,kind)=>s.sheet(8,24,(u,v)=>{const a=v*TAU,k=(x)=>Math.sign(x)*abs(x)**.22,y=2*u-1;return V(c.x+w*k(cos(a)),c.y+h*Math.sign(y)*abs(y)**.6,c.z+d*k(sin(a)))},tint,kind,{closed:true,flip:true})
  slab(V(0,.02,0),.050,.075,.006,[.05,.05,.06],cloth.felt);slab(V(0,.02,.0072),.046,.070,.0016,[.90,.89,.84],cloth.felt)
  for(let i=0;i<9;i++)s.tube([V(-.036,.076-.013*i,.0090),V(-.036+.070*(.55+.45*abs(sin(i*2.3))),.0755-.013*i,.0090)],.0008,4,[.12,.16,.36],cloth.felt,[1,1],false)
  return s.geometry()
}
function breathalyser(){
  const s=new Sewing()
  s.sheet(14,20,(u,v)=>{const a=v*TAU,k=x=>Math.sign(x)*abs(x)**.5,y=-.065+.13*u,w=.024+.006*smooth(u,.35,.8),e=sqrt(max(0,1-abs(2*u-1)**9));return V(w*e*k(cos(a)),y,.0145*e*k(sin(a)))},(u,v)=>u>.60&&u<.84&&v>.12&&v<.38?[.16,.42,.20]:u<.3?[.10,.105,.115]:[.78,.70,.16],cloth.metal,{closed:true,flip:true})
  s.tube([V(.018,.050,0),V(.018,.078,0),V(.018,.108,0)],.0062,9,[.92,.93,.94],cloth.felt,[1,1])
  return s.geometry()
}

// Two beams of their torches and the light they throw on the snow, one call.
export function beams(parent,uniforms){
  const pos=[],uv=[],part=[],index=[],rows=5,sides=14
  for(const who of [0,1]){
    const first=pos.length/3
    for(let i=0;i<=rows;i++)for(let j=0;j<=sides;j++){
      const a=j/sides*TAU;pos.push(cos(a),sin(a),(i/rows)**1.4);uv.push(j/sides,i/rows);part.push(who,0)
      if(i&&j){const k=first+i*(sides+1)+j;index.push(k-sides-2,k-sides-1,k-1,k-sides-1,k,k-1)}
    }
    const mid=pos.length/3
    for(let i=0;i<=6;i++)for(let j=0;j<=sides;j++){const a=j/sides*TAU;pos.push(cos(a)*i/6,sin(a)*i/6,0);uv.push(i/6,0);part.push(who,1);if(i&&j){const k=mid+i*(sides+1)+j;index.push(k-sides-2,k-sides-1,k-1,k-sides-1,k,k-1)}}
    const h=pos.length/3
    for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){pos.push(x,y,0);uv.push(x,y);part.push(who,2)}
    index.push(h,h+1,h+2,h,h+2,h+3)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('part',new T.Float32BufferAttribute(part,2));g.setIndex(index)
  const from={value:[V(),V()]},to={value:[V(0,0,1),V(0,0,1)]},on={value:[0,0]}
  const m=new T.Mesh(g,new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{from,to,on},
    blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,
    vertexShader:`
      attribute vec2 part;
      uniform vec3 from[2],to[2];
      uniform float on[2];
      varying vec2 st;
      varying float what,power,edge;
      void main(){
        int i=int(part.x+.5);
        vec3 a=from[i],b=to[i],d=b-a;
        float far=length(d);
        d/=far;st=uv;what=part.y;power=on[i];edge=1.;
        vec3 u=normalize(cross(d,vec3(0.,1.,.01))),v=cross(u,d),p;
        if(part.y<.5){
          float r=.018+.17*far*position.z;
          vec3 n=u*position.x+v*position.y;
          p=a+d*far*position.z+n*r;edge=abs(dot(n,normalize(cameraPosition-p)));st.y=position.z;
        }else if(part.y<1.5){
          // Where the beam meets the snow it draws a long oval.
          vec3 along=normalize(vec3(d.x,0.,d.z)+1e-4),side=vec3(along.z,0.,-along.x);
          float r=.20*far;
          p=b+side*position.x*r+along*position.y*r*min(3.2,1./max(.25,-d.y));p.y+=.05;
        }else{
          vec3 eye=normalize(cameraPosition-a);
          power*=.06+1.6*pow(max(0.,dot(d,eye)),18.);
          p=a+eye*.05+(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*position.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*position.y)*(.16+.22*min(1.,power));
        }
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        if(power<.01)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float what,power,edge;
      void main(){
        float a;
        if(what<.5)a=.085*pow(edge,1.6)*(1.-st.y)*smoothstep(0.,.04,st.y);
        else if(what<1.5)a=.34*pow(1.-st.x,1.3)*(1.+.5*smoothstep(.55,.2,st.x));
        else{float r=dot(st,st);if(r>1.)discard;a=(.9*exp(-r*22.)+.3*exp(-r*5.))*(1.-r);}
        gl_FragColor=vec4(pow(vec3(1.,.96,.86)*a*power,vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`}))
  m.frustumCulled=false;m.matrixAutoUpdate=false;m.renderOrder=5;m.raycast=()=>{};parent.add(m)
  return {mesh:m,from:from.value,to:to.value,on:on.value,dispose(){g.dispose();m.material.dispose();m.removeFromParent()}}
}

// Everything the two carry on them.
export function outfit(vrana,holub){
  vrana.wear('collar',collar(),'Spine2');vrana.wear('moustache',moustache(),'Head')
  const lamp=torch()
  for(const a of [vrana,holub])a.hold('torch',lamp,{slide:.015,r:.017})
  holub.hold('notebook',notebook(),{side:'L',slide:.03,turn:PI/2,r:.010,clasp:[.45,.46,.50,.54,.60,0]})
  holub.hold('breath',breathalyser(),{slide:.03,r:.022})
  holub.hold('flask',flaskHeld(),{slide:-.05,turn:PI/2,r:.0165,clasp:[.55,1,1,1,1.02,0],joints:[.10,1.30,1.05],mouth:.153})
  for(const n of ['torch','notebook','breath','flask'])holub.props[n].visible=false
  vrana.props.torch.visible=false
}
