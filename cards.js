import * as T from './vendor/three.module.min.js'
import {lighting} from './light.js'
import {Sewing,cloth} from './wear.js'

const {PI,sin,cos,max,hypot,atan2,round}=Math,TAU=2*PI
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const cardSize=[.086,.054]

// Two plastic cards: the pass of the caretaker, which has seen better days,
// and the one Božka collects points on.
function faces(){
  const c=document.createElement('canvas'),p=c.getContext('2d'),w=512,h=322;c.width=w;c.height=2*h
  p.textBaseline='alphabetic'
  p.fillStyle='#d9dcd6';p.fillRect(0,0,w,h);p.fillStyle='#20382f';p.fillRect(0,0,w,74)
  p.fillStyle='#e8efe6';p.font='800 46px Nunito,sans-serif';p.fillText('K.L.I.D.',26,54)
  p.font='700 22px Nunito,sans-serif';p.textAlign='right';p.fillText('VSTUP DO PODZEMÍ',w-26,48);p.textAlign='left'
  // A small photograph of somebody with a moustache and a cap.
  p.fillStyle='#9fb0ae';p.fillRect(28,98,138,176);p.save();p.beginPath();p.rect(28,98,138,176);p.clip()
  p.fillStyle='#2f4d5e';p.beginPath();p.ellipse(97,284,72,56,0,0,TAU);p.fill()
  p.fillStyle='#c89c80';p.fillRect(82,206,30,34);p.beginPath();p.ellipse(97,180,33,43,0,0,TAU);p.fill()
  p.fillStyle='#2b3a44';p.beginPath();p.ellipse(97,150,38,24,0,PI,TAU);p.fill();p.fillRect(56,147,84,9)
  p.fillStyle='#4c4640';p.beginPath();p.ellipse(97,200,20,7,0,0,TAU);p.fill()
  p.fillStyle='#1b1714';p.beginPath();p.arc(84,174,3.6,0,TAU);p.arc(110,174,3.6,0,TAU);p.fill();p.restore()
  p.fillStyle='#1c2422';p.font='800 38px Nunito,sans-serif';p.fillText('Vendelín Kos',188,136)
  p.font='600 27px Nunito,sans-serif';p.fillText('údržba',188,174)
  p.font='600 20px Nunito,sans-serif';p.fillStyle='#50605a';p.fillText('č. 0018',188,206)
  p.fillStyle='#1c2422';for(let i=0,x=188;x<476;i++){const n=2+(i*7%5);p.fillRect(x,226,n,48);x+=n+2+(i*3%4)}
  // Dried blood over the corner, and scratches.
  p.globalCompositeOperation='multiply'
  for(const [x,y,r,a] of [[455,292,62,.85],[402,312,34,.8],[486,232,24,.7],[372,280,9,.8],[430,214,6,.7],[352,302,5,.7],[463,186,4,.6]]){
    const g=p.createRadialGradient(x,y,r*.2,x,y,r);g.addColorStop(0,`rgba(110,32,22,${a})`);g.addColorStop(.86,`rgba(88,22,15,${a})`);g.addColorStop(1,'rgba(88,22,15,0)')
    p.fillStyle=g;p.beginPath();p.arc(x,y,r,0,TAU);p.fill()
  }
  p.globalCompositeOperation='source-over';p.strokeStyle='rgba(255,255,255,.35)';p.lineWidth=1.4
  for(let i=0;i<13;i++){const x=(i*173)%w,y=(i*97)%h;p.beginPath();p.moveTo(x,y);p.lineTo(x+40-(i*31%80),y+26);p.stroke()}
  // The card with points.
  p.translate(0,h);p.fillStyle='#c4141c';p.fillRect(0,0,w,h);p.fillStyle='#f6f1e8';p.fillRect(0,206,w,72)
  p.font='800 58px Nunito,sans-serif';p.fillText('KARTA',34,92);p.font='700 38px Nunito,sans-serif';p.fillText('na slevy',36,142)
  p.fillStyle='#2a2320';p.font='700 30px Nunito,sans-serif';p.fillText('Božena · 4 body',34,253)
  p.fillStyle='#f6c945';p.beginPath();p.arc(424,102,56,0,TAU);p.fill();p.fillStyle='#c4141c';p.font='800 58px Nunito,sans-serif';p.textAlign='center';p.fillText('%',424,123)
  const map=new T.CanvasTexture(c);map.anisotropy=8
  return map
}
let map=null
// The same light as on everything else in the forest, and a little gloss.
export function cardMaterial(uniforms){
  map??=faces()
  return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...uniforms,print:{value:map}},
    vertexShader:'varying vec3 wp,N;varying vec2 st;void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;st=uv;N=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:lighting+`
      uniform sampler2D print;
      varying vec3 wp,N;
      varying vec2 st;
      void main(){
        vec3 n=normalize(N),eye=normalize(cameraPosition-wp);
        if(dot(n,eye)<0.)n=-n;
        vec3 base=st.x<0.?vec3(.80,.81,.79):texture2D(print,st).rgb;
        float sun=sunAt(wp,n);
        vec3 c=lambert(base,n,sun,1.,.24);
        float rim=1.-max(0.,dot(n,eye));
        c+=vec3(.16,.18,.21)*rim*rim*rim+sun*vec3(.35)*pow(max(0.,dot(reflect(-eye,n),normalize(vec3(.35,.83,.42)))),38.);
        gl_FragColor=vec4(pow(max(vec3(0.),exposed(c,wp)),vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`})
}
// which: 0 the pass, 1 the points. Its middle is moved to where a thumb or
// a ring would hold it.
export function cardGeometry(which=0,lift=0){
  const [w,h]=cardSize,r=.0035,d=.0005,rim=[],pos=[],nor=[],uv=[],index=[]
  for(const [x,y,a] of [[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]])for(let i=0;i<=4;i++){const t=(a+i/4)*PI/2;rim.push([x*(w/2-r)+r*cos(t),y*(h/2-r)+r*sin(t)])}
  const put=(x,y,z,n,u,v)=>{pos.push(x,y+lift,z);nor.push(...n);uv.push(u,v);return pos.length/3-1}
  for(const s of [1,-1]){
    const first=pos.length/3
    // The back has no print, only plastic.
    for(const [x,y] of rim)put(x,y,s*d,[0,0,s],s>0?x/w+.5:-1,s>0?(1-which)/2+(y/h+.5)/2:0)
    for(let i=1;i<rim.length-1;i++)index.push(...(s>0?[first,first+i,first+i+1]:[first,first+i+1,first+i]))
  }
  for(let i=0;i<rim.length;i++){
    const [x,y]=rim[i],[X,Y]=rim[(i+1)%rim.length],l=hypot(X-x,Y-y)||1,n=[(Y-y)/l,(x-X)/l,0]
    const a=put(x,y,d,n,-1,0),b=put(x,y,-d,n,-1,0),c=put(X,Y,d,n,-1,0),e=put(X,Y,-d,n,-1,0);index.push(a,b,c,c,b,e)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index);g.computeBoundingSphere()
  return g
}

// A leather strap around a neck, measured on the animal itself. Returns the
// strap in the coordinates of the standing figure and the point of its ring.
export function collar(model,at=.46){
  const joint=n=>V().fromArray(model.bindP,3*model.at[n]),a=joint('Neck'),axis=joint('Head').sub(a),c=a.clone().addScaledVector(axis,at)
  axis.normalize()
  const down=V(0,-1,0).addScaledVector(axis,axis.y).normalize(),side=axis.clone().cross(down),n=28,r=new Float32Array(n),q=V()
  const ears=new Set(['EarR','Ear L'].map(k=>model.at[k])),count=new Float32Array(n)
  for(let i=0;i<model.verts;i++){
    if(ears.has(model.skin[4*i]))continue
    q.fromArray(model.position,3*i).sub(c)
    if(Math.abs(q.dot(axis))>.020)continue
    const x=q.dot(side),y=q.dot(down),l=hypot(x,y);if(l>.12)continue
    const k=round(atan2(x,y)/TAU*n+n)%n;r[k]+=l;count[k]++
  }
  for(let i=0;i<n;i++)if(count[i])r[i]/=count[i]
  const mean=r.reduce((s,v)=>s+v,0)/r.filter(v=>v>0).length
  for(let i=0;i<n;i++)if(!r[i])r[i]=mean
  for(let k=0;k<3;k++){const b=r.slice();for(let i=0;i<n;i++)r[i]=(b[(i+n-1)%n]+2*b[i]+b[(i+1)%n])/4}
  const point=(t,out,along)=>{const x=t*n,i=Math.floor(x)%n,f=x-Math.floor(x),l=r[i]*(1-f)+r[(i+1)%n]*f+out,w=t*TAU;return c.clone().addScaledVector(down,l*cos(w)).addScaledVector(side,l*sin(w)).addScaledVector(axis,along)}
  const s=new Sewing(),red=[.50,.075,.06]
  const edge=[[.002,-.009],[.0075,-.008],[.0085,0],[.0075,.008],[.002,.009]]
  s.sheet(edge.length-1,56,(u,t)=>point(t%1,...edge[round(u*(edge.length-1))]),red,cloth.felt,{scale:[24,2]})
  // The buckle on the nape and the ring under the throat.
  for(const k of [-1,1])s.tube([point(.5-.012,.010,.011*k),point(.5+.012,.010,.011*k)],.0016,6,[.78,.74,.62],cloth.metal)
  for(const k of [-1,1])s.tube([point(.5+.012*k,.010,-.011),point(.5+.012*k,.010,.011)],.0016,6,[.78,.74,.62],cloth.metal)
  const ring=point(0,.013,0)
  s.tube(Array.from({length:15},(_,i)=>{const w=i/14*TAU;return ring.clone().addScaledVector(side,.0085*sin(w)).addScaledVector(down,.0085*cos(w))}),.0013,6,[.82,.80,.74],cloth.metal,[1,1],false)
  return {geometry:s.geometry(),ring:ring.addScaledVector(down,.008)}
}

// A boletus as it comes out of somebody's basket.
export function bolete(){
  const s=new Sewing()
  s.tube([V(0,-.050,0),V(.002,-.02,0),V(0,.024,0)],u=>.017-.005*u+.004*sin(u*PI),14,[.86,.78,.62],cloth.felt,[1,1])
  s.sheet(12,22,(u,t)=>{const a=t*TAU,w=u*1.72,q=.041*sin(Math.min(w,PI/2))*(w>PI/2?1-.25*(w-PI/2):1);return V(q*cos(a),.022+.027*cos(w),-q*sin(a))},(u)=>u<.86?[.45,.25,.12]:[.80,.74,.50],cloth.felt,{closed:true,flip:true})
  return s.geometry()
}
