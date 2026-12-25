import * as T from './vendor/three.module.min.js'
import {lighting} from './light.js'

const {sin,cos,PI,max,min,hypot,abs,atan2,acos,pow,sqrt,exp}=Math
const TAU=2*PI,clamp=(v,l,h)=>max(l,min(h,v))
const smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const V=(x,y,z)=>new T.Vector3(x,y,z)

// What a surface is made of. The number travels with every vertex.
export const cloth={felt:0,knit:1,fur:2,wood:3,print:4,metal:5,glass:6,wicker:7,snow:8,iron:9}

export class Sewing{
  pos=[];nor=[];uv=[];tint=[];kind=[];index=[]
  point(p,n,u,v,tint,kind){
    this.pos.push(p.x,p.y,p.z);this.nor.push(n.x,n.y,n.z);this.uv.push(u,v);this.tint.push(...tint);this.kind.push(kind)
    return this.pos.length/3-1
  }
  // A patch of rows by columns. Normals come from its own finished surface.
  sheet(rows,cols,at,tint,kind,{flip=false,scale=[1,1],closed=false}={}){
    const grid=[],first=this.pos.length/3
    for(let i=0;i<=rows;i++){
      grid.push([])
      for(let j=0;j<=cols;j++)grid[i].push(at(i/rows,j/cols))
    }
    const a=V(),b=V()
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const l=j?j-1:closed?cols-1:0,r=j<cols?j+1:closed?1:cols
      a.subVectors(grid[i][r],grid[i][l]);b.subVectors(grid[min(rows,i+1)][j],grid[max(0,i-1)][j])
      const n=a.cross(b).normalize()
      if(flip)n.negate()
      const c=typeof tint==='function'?tint(i/rows,j/cols):tint
      this.point(grid[i][j],n,j/cols*scale[0],i/rows*scale[1],c,kind)
    }
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      const k=first+i*(cols+1)+j,q=[k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1]
      if(flip)q.reverse()
      this.index.push(...q)
    }
    return this
  }
  tube(points,radius,sides,tint,kind,scale=[1,1],cap=true){
    const curve=points.length>2?new T.CatmullRomCurve3(points):new T.LineCurve3(...points)
    const rows=max(1,(points.length-1)*(points.length>2?4:1)),frames=points.length>2?curve.computeFrenetFrames(rows):null
    const axis=curve.getTangent(0),side=abs(axis.y)<.9?V(0,1,0):V(1,0,0),u0=side.clone().cross(axis).normalize(),v0=axis.clone().cross(u0)
    const rad=typeof radius==='function'?radius:()=>radius
    this.sheet(rows,sides,(s,t)=>{
      const i=round(s*rows),u=frames?frames.normals[i]:u0,v=frames?frames.binormals[i]:v0,r=rad(s),a=-t*TAU
      return curve.getPoint(s).addScaledVector(u,r*cos(a)).addScaledVector(v,r*sin(a))
    },tint,kind,{scale,closed:true})
    if(cap)for(const s of [0,1]){
      const c=curve.getPoint(s),n=curve.getTangent(s).multiplyScalar(s?1:-1),r=rad(s),i=s?rows:0
      const u=frames?frames.normals[i]:u0,v=frames?frames.binormals[i]:v0
      const mid=this.point(c,n,.5,.5,typeof tint==='function'?tint(s,0):tint,kind)
      for(let j=0;j<=sides;j++){
        const a=j/sides*TAU
        const k=this.point(c.clone().addScaledVector(u,r*cos(a)).addScaledVector(v,r*sin(a)),n,.5+.5*cos(a),.5+.5*sin(a),typeof tint==='function'?tint(s,0):tint,kind)
        if(j)this.index.push(...(s?[mid,k-1,k]:[mid,k,k-1]))
      }
    }
    return this
  }
  ball(c,r,tint,kind,squash=1,rows=12,cols=16){
    return this.sheet(rows,cols,(s,t)=>{
      const a=s*PI,b=t*TAU
      return V(c.x+r*sin(a)*cos(b),c.y-r*squash*cos(a),c.z-r*sin(a)*sin(b))
    },tint,kind,{closed:true,scale:[3,2]})
  }
  geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.nor,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setAttribute('tint',new T.Float32BufferAttribute(this.tint,3))
    g.setAttribute('kind',new T.Float32BufferAttribute(this.kind,1))
    g.setIndex(this.index)
    g.computeBoundingSphere()
    return g
  }
}
const round=Math.round

// One program for hats, tools and everything the people carry.
export function wearMaterial(uniforms,{settled={value:0}}={}){
  return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...uniforms,settled},
    vertexShader:`
      attribute vec3 tint;
      attribute float kind;
      varying vec3 wp,N,dye,at;
      varying vec2 st;
      varying float made;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        wp=p.xyz;at=position;dye=tint;st=uv;made=kind;
        N=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:lighting+`
      uniform float settled;
      varying vec3 wp,N,dye,at;
      varying vec2 st;
      varying float made;
      // Three planes together have no grain of their own.
      float cloud(vec3 p){return (noise2(p.xy+p.z*vec2(.37,.71))+noise2(p.yz+p.x*vec2(.53,.29))+noise2(p.zx+p.y*vec2(.61,.43)))/3.;}
      void main(){
        vec3 n=normalize(N),eye=normalize(cameraPosition-wp);
        if(dot(n,eye)<0.)n=-n;
        vec3 base=dye;
        float shine=0.,rough=.3,fuzz=0.;
        float grit=noise2(at.xy*190.+at.z*70.)*.6+noise2(at.zy*410.+at.x*90.)*.4;
        int kind=int(made+.5);
        if(kind==1){
          // Rows of slanted stitches, two per loop.
          vec2 q=st*vec2(1.,1.);
          float col=fract(q.x)-.5,row=fract(q.y+abs(col)*.9);
          float loop=smoothstep(.0,.28,row)*smoothstep(1.,.62,row)*smoothstep(.0,.10,abs(col))*smoothstep(.5,.36,abs(col));
          base*=.58+.52*loop;base*=.92+.16*grit;fuzz=.5;
        }else if(kind==2){
          float strand=noise2(vec2(st.x*47.,st.y*9.)+3.)*.55+noise2(vec2(st.x*121.,st.y*17.))*.45;
          base*=.62+.62*strand;
          n=normalize(n+.55*(vec3(noise2(at.xy*330.),noise2(at.yz*330.),noise2(at.zx*330.))-.5));fuzz=1.;
        }else if(kind==3){
          // Fibres run along the piece, dark pores sit between them.
          float grain=noise2(vec2(st.x*19.+.6*noise2(st*vec2(3.,2.)),st.y*2.3))*.5+noise2(vec2(st.x*61.,st.y*6.1))*.5;
          float pore=smoothstep(.70,.84,noise2(vec2(st.x*47.,st.y*13.)+7.));
          base*=.70+.50*grain-.22*pore;rough=.45;shine=.10;
        }else if(kind==4){
          // Small roses scattered over cotton.
          vec2 q=st*vec2(7.,5.),c=floor(q);
          float r=fract(sin(dot(c,vec2(12.98,78.2)))*43758.5);
          vec2 d=fract(q)-.5-.26*(vec2(r,fract(r*17.))-.5);
          float a=atan(d.y,d.x),l=length(d);
          float petal=smoothstep(.27,.23,l*(1.+.22*sin(a*5.+r*6.)));
          float leaf=smoothstep(.10,.07,length((d-vec2(.24,-.18))*vec2(1.,1.8)));
          base=mix(base,vec3(.18,.35,.16),leaf);
          base=mix(base,mix(vec3(.93,.80,.72),vec3(.97,.74,.25),step(.6,r)),petal);
          base=mix(base,vec3(.70,.12,.14),smoothstep(.11,.07,l));
          base*=.9+.18*grit;
        }else if(kind==5){
          base*=.80+.30*noise2(vec2(st.x*60.,st.y*5.));rough=.75;shine=.62;
        }else if(kind==9){
          // A forged head: dark scale and a little rust on the cheeks, fresh
          // scratches where the grindstone met the bit.
          float ground=smoothstep(.60,.74,dye.r);
          float pit=noise2(at.zy*430.)*.6+noise2(at.xy*210.+at.z*90.)*.4;
          float brush=noise2(vec2(at.y*1500.+at.z*260.,at.z*46.));
          float stain=smoothstep(.50,.78,noise2(at.zy*46.+3.)*.7+pit*.3);
          base*=mix(.74+.34*pit,.90+.16*brush,ground);
          base=mix(base,vec3(.30,.19,.12)*(.75+.5*pit),(1.-ground)*.42*stain);
          rough=mix(.45,.85,ground);shine=mix(.26,.66,ground);
        }else if(kind==6){
          rough=.95;shine=.75;
        }else if(kind==7){
          vec2 q=st*vec2(26.,9.);
          float over=mod(floor(q.x)+floor(q.y),2.);
          float strip=smoothstep(0.,.2,fract(q.y))*smoothstep(1.,.8,fract(q.y));
          base*=(.45+.55*strip)*(.72+.28*over)*(.86+.25*grit);
        }else if(kind==8){
          // Snow rolled and patted together by two hands. dye.y: how fine.
          vec3 own=at*dye.y*2.,q=own*6.1+dye.x*9.;
          vec3 way=vec3(cloud(q+vec3(.24,0.,0.)),cloud(q+vec3(0.,.24,0.)),cloud(q+vec3(0.,0.,.24)));
          float lump=cloud(q);
          way-=lump;
          q=own*37.;
          float crumb=cloud(q);
          vec3 fine=vec3(cloud(q+vec3(.3,0.,0.)),cloud(q+vec3(0.,.3,0.)),cloud(q+vec3(0.,0.,.3)))-crumb;
          n=normalize(n-way*1.5-fine*.55);
          base=mix(vec3(.875,.905,.95),vec3(.955,.965,.975),clamp(.5+1.4*(lump-.5)+1.2*(crumb-.5),0.,1.));
        }else{
          base*=.84+.30*grit;fuzz=.35;
        }
        float fluff=noise2(at.xz*61.+at.y*31.)*.6+noise2(at.xy*163.)*.4;
        float cover=settled*smoothstep(.30,.75,n.y+.4*(fluff-.5));
        base=mix(base,vec3(.93,.95,.98),cover);
        float sun=sunAt(wp,n);
        float ao=mix(.74,1.,smoothstep(-.6,.5,n.y));
        vec3 c=lambert(base,n,sun,ao,.20);
        float rim=1.-max(0.,dot(n,eye));
        c+=fuzz*base*rim*rim*(daySky*.55+.10);
        vec3 sky=mix(dayGround,daySky,smoothstep(-.3,.6,reflect(-eye,n).y));
        c+=(1.-cover)*shine*(sky*(.12+.7*rim*rim*rim)+daySun*sun*pow(max(0.,dot(reflect(-eye,n),sunVector)),mix(9.,70.,rough)));
        gl_FragColor=vec4(pow(max(vec3(0.),exposed(c,wp)),vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`})
}

// Distance from the middle of the skull to skin and hair in any direction,
// measured on the actual head so that every hat sits on it.
export function skull(p){
  if(p.skull)return p.skull
  const eye=(i,k)=>p.bindP[3*p.at[i]+k]
  const c=V((eye('LEye',0)+eye('REye',0))/2,(eye('LEye',1)+eye('REye',1))/2+.022,(eye('LEye',2)+eye('REye',2))/2-.082)
  const head=p.at.Head,rows=18,cols=36,far=new Float32Array((rows+1)*cols)
  const verts=[]
  for(let i=0;i<p.verts;i++){
    let best=0
    for(let k=1;k<4;k++)if(p.weight[4*i+k]>p.weight[4*i+best])best=k
    const b=p.skin[4*i+best]
    if(b!==head&&p.parents[b]!==head)continue
    const x=p.position[3*i]-c.x,y=p.position[3*i+1]-c.y,z=p.position[3*i+2]-c.z,l=hypot(x,y,z)
    if(l>.02&&l<.21)verts.push([x/l,y/l,z/l,l])
  }
  for(let i=0;i<=rows;i++)for(let j=0;j<cols;j++){
    const e=(i/rows-.5)*PI,a=j/cols*TAU,x=cos(e)*sin(a),y=sin(e),z=cos(e)*cos(a)
    let r=.07
    for(const [u,v,w,l] of verts){const d=u*x+v*y+w*z;if(d>.955)r=max(r,l*(1-1.1*(1-d)))}
    far[i*cols+j]=r
  }
  // Soft yarn bridges the dents between locks of hair.
  const soft=far.slice()
  for(let n=0;n<3;n++){
    const old=soft.slice()
    for(let i=0;i<=rows;i++)for(let j=0;j<cols;j++){
      const at=(a,b)=>old[clamp(a,0,rows)*cols+(b+cols)%cols]
      soft[i*cols+j]=max(far[i*cols+j]*.985,(at(i,j)*2+at(i-1,j)+at(i+1,j)+at(i,j-1)+at(i,j+1))/6)
    }
  }
  function radius(e,a){
    const u=clamp((e/PI+.5)*rows,0,rows),v=((a/TAU%1)+1)%1*cols,i=min(rows-1,Math.floor(u)),j=Math.floor(v)%cols,s=u-i,t=v-Math.floor(v)
    const at=(a,b)=>soft[a*cols+b%cols]
    return (at(i,j)*(1-t)+at(i,j+1)*t)*(1-s)+(at(i+1,j)*(1-t)+at(i+1,j+1)*t)*s
  }
  // Azimuth 0 looks forward, positive towards the left ear.
  const point=(e,a,more=0)=>{const r=radius(e,a)+more;return V(c.x+r*cos(e)*sin(a),c.y+r*sin(e),c.z+r*cos(e)*cos(a))}
  return p.skull={c,radius,point}
}
const deg=PI/180
// Height of the hem: over the eyebrows, down behind the ears.
const hem=(front,side,back)=>a=>{
  const f=cos(a)
  return deg*(f>0?side+(front-side)*pow(f,1.5):side+(back-side)*pow(-f,1.2))
}

export function beanie(p,{main=[.2,.4,.2],trim=main,ball,front=17,side=-5,back=-24,slouch=.009,stripes}={}){
  const {point}=skull(p),s=new Sewing(),low=hem(front,side,back)
  const top=PI/2
  s.sheet(16,40,(u,v)=>{
    const a=v*TAU,e=low(a)+(top-low(a))*u
    return point(e,a,.0085+slouch*sin(u*PI)+slouch*smooth(u,.5,1))
  },(u)=>stripes&&Math.floor(u*9)%2?stripes:main,cloth.knit,{closed:true,scale:[44,26]})
  // The cuff is folded over once.
  s.sheet(6,40,(u,v)=>{
    const a=v*TAU,e=low(a)-.04+.42*u
    return point(e,a,.009+.0135*pow(max(0,sin(u*PI)),.4))
  },trim,cloth.knit,{closed:true,scale:[44,7]})
  if(ball){
    const c=point(PI/2,0,.045)
    s.ball(c,.036,ball,cloth.fur,.94)
  }
  return s.geometry()
}

export function santaHat(p,{red=[.62,.045,.05],fluff=[.93,.92,.90],side=1,front=22}={}){
  const {point,c}=skull(p),s=new Sewing(),low=hem(front,5,-9)
  // The cone slumps to one side under the weight of its ball.
  const tip=point(PI/2,0,0).add(V(side*.135,-.045,-.05)),bend=point(PI/2,0,.085).add(V(side*.045,0,-.035))
  s.sheet(20,36,(u,v)=>{
    const a=v*TAU
    if(u<.42){
      const e=low(a)+(1.02-low(a))*u/.42
      return point(e,a,.012+.012*sin(u*4))
    }
    const k=(u-.42)/.58,from=point(1.02,a,.022),q=(1-k)**2,w=2*k*(1-k),r=k*k
    const mid=V(c.x,point(1.02,a).y+.045,c.z)
    const ring=from.clone().sub(mid)
    const axis=mid.clone().multiplyScalar(q).addScaledVector(bend,w).addScaledVector(tip,r)
    const shrink=max(0,1-k)**.86*.98+.02,fold=1+.10*sin(a*3+k*7)*sin(k*PI)
    return axis.addScaledVector(ring,shrink*fold)
  },red,cloth.felt,{closed:true,scale:[8,8]})
  s.sheet(8,36,(u,v)=>{
    const a=v*TAU,e=low(a)-.09+.30*u
    return point(e,a,.010+.017*pow(max(0,sin(u*PI)),.5)*(1+.13*sin(a*23)*sin(a*7+u*5)))
  },fluff,cloth.fur,{closed:true,scale:[14,1]})
  s.ball(tip.clone().add(V(side*.012,-.012,0)),.030,fluff,cloth.fur)
  return s.geometry()
}

export function furHat(p,{tone=[.30,.22,.16],front=24,side=6,back=-10}={}){
  const {point,c}=skull(p),s=new Sewing(),low=hem(front,side,back)
  const lift=.068,brow=point(PI/2,0).y
  s.sheet(18,44,(u,v)=>{
    const a=v*TAU,wave=1+.05*sin(a*17+u*9)*sin(a*5)
    if(u<.62){
      const k=u/.62,base=point(low(a),a,.010+.021*pow(max(0,sin(min(1,k*1.35+.04)*PI*.5)),.7)*wave)
      base.y+=k*lift;return base
    }
    const k=min(1,(u-.62)/.38),rim=point(low(a),a,.031*wave);rim.y+=lift
    const top=V(c.x,max(rim.y,brow)+.016,c.z)
    return rim.lerp(top,1-(1-k)**.8).add(V(0,.014*sin(k*PI),0))
  },tone,cloth.fur,{closed:true,scale:[16,3]})
  return s.geometry()
}

// Babka never leaves the house without her scarf. It ties under the chin.
export function kerchief(p,{red=[.62,.07,.09]}={}){
  const {point,c}=skull(p),s=new Sewing()
  const chin=point(-58*deg,0,.016),edge=u=>{
    // Front border from under the chin, past the cheek and over the forehead.
    const a=(1-u*2)*PI,side=abs(a)/PI
    return a
  }
  s.sheet(26,30,(u,v)=>{
    // u runs along the face opening from one jaw over the crown to the other.
    const w=(u-.5)*2,phi=w*2.18,open=1-smooth(abs(w),.62,1)
    const back=v
    // Frame: rotate a half circle about the ear-to-ear axis from face to nape.
    const tilt=.60+back*(1.92-.32*(1-open))
    const x=sin(phi),y=cos(phi)*cos(tilt-.60)+0*x,z=cos(phi)*0+cos(tilt)*max(.12,cos(phi)*.7+.3)
    const dir=V(x,max(-.86,cos(phi)*sin(max(.2,PI/2-(tilt-.62)))+.0),cos(tilt)*(0.92-.25*abs(w)))
    dir.normalize()
    const e=Math.asin(clamp(dir.y,-1,1)),a=atan2(dir.x,dir.z)
    return point(e,a,.010+.006*sin(v*PI)+.004*sin(u*40)*v)
  },red,cloth.print,{scale:[1,3.4]})
  // Folds gathered into the knot and two short tails.
  const knot=chin.clone().add(V(0,-.012,.012))
  for(const k of [-1,1]){
    const jaw=point(-20*deg,k*72*deg,.013)
    s.sheet(6,6,(u,v)=>{
      const a=jaw.clone().add(V(0,.045-.075*v,-.03*v)),b=knot.clone().add(V(0,.010-.020*v,0))
      const q=a.lerp(b,u),bow=point(-38*deg,k*46*deg,.018)
      return q.add(V(k*.012,-.010,.004).multiplyScalar(sin(u*PI)))
    },red,cloth.print,{scale:[.5,.4],flip:k>0})
    s.sheet(5,4,(u,v)=>V(knot.x+k*(.012+.045*u)+(v-.5)*.036*(1-.3*u),knot.y-.010-.085*u,knot.z+.012+.012*sin(u*3+k)),red,cloth.print,{scale:[.4,.5]})
  }
  s.ball(knot,.0165,red,cloth.print,.8,8,10)
  return s.geometry()
}

export function feltHat(p,{tone=[.20,.24,.15],band=[.10,.09,.07]}={}){
  const {point,c}=skull(p),s=new Sewing(),low=hem(27,14,4)
  s.sheet(18,40,(u,v)=>{
    const a=v*TAU,rim=point(low(a),a,.010)
    if(u<.6){const k=u/.6;const q=rim.clone();q.y+=.105*k;const mid=V(c.x,q.y,c.z);return q.lerp(mid,.10*k+.04*sin(k*PI))}
    // A pinch along the crown.
    const k=min(1,(u-.6)/.4),q=rim.clone();q.y+=.105
    const mid=V(c.x,q.y+.012-.020*(cos(a)**2),c.z)
    return q.lerp(V(c.x,q.y,c.z),.10).lerp(mid,1-(1-k)**.9)
  },tone,cloth.felt,{closed:true,scale:[8,6]})
  s.sheet(8,48,(u,v)=>{
    const a=v*TAU,q=point(low(a),a,.008+.058*u)
    q.y+=.004+.017*u*u*(1+.9*abs(sin(a)))-.012*u*cos(a);return q
  },tone,cloth.felt,{closed:true,scale:[12,2]})
  s.sheet(3,40,(u,v)=>{const a=v*TAU,q=point(low(a),a,.0125);q.y+=.006+.022*u;return q},band,cloth.felt,{closed:true,scale:[8,1]})
  // The brush of chamois hair every gamekeeper is proud of.
  const root=point(low(1.75),1.75,.02).add(V(0,.02,0))
  s.sheet(8,10,(u,v)=>{
    const a=v*TAU,r=.003+.013*u
    return root.clone().add(V(.010*u+r*cos(a),.115*u,-.034*u-r*sin(a)))
  },(u)=>u>.86?[.82,.78,.68]:[.16,.12,.09],cloth.fur,{closed:true,scale:[6,1]})
  return s.geometry()
}

// A knitted scarf wound around the collar, one end thrown over the chest.
export function scarf(p,{main=[.55,.12,.12],other=[.85,.80,.70],loose=.014}={}){
  const s=new Sewing(),at=(b,k)=>p.bindP[3*p.at[b]+k]
  const c=V(at('Neck',0),at('Neck',1)+.040,at('Neck',2)+.012)
  const reach=a=>{
    let r=.05
    for(let i=0;i<p.verts;i++){
      const y=p.position[3*i+1]-c.y
      if(abs(y)>.035)continue
      const x=p.position[3*i]-c.x,z=p.position[3*i+2]-c.z,l=hypot(x,z)
      if(l<.17&&(x*sin(a)+z*cos(a))/l>.965)r=max(r,l)
    }
    return min(r,.105)
  }
  const ring=[];for(let i=0;i<24;i++)ring.push(reach(i/24*TAU))
  const blur=ring.map((r,i)=>(ring[(i+23)%24]+2*r+ring[(i+1)%24])/4)
  const wide=a=>{const v=((a/TAU%1)+1)%1*24,i=Math.floor(v)%24,t=v-Math.floor(v);return blur[i]*(1-t)+blur[(i+1)%24]*t}
  const tint=(u,v)=>Math.floor(v*22)%4===0?other:main
  for(const turn of [0,1])s.sheet(10,36,(u,v)=>{
    const a=v*TAU,b=u*TAU,r=wide(a)+loose+.012*turn
    return V(c.x+(r+.013*cos(b))*sin(a),c.y-.016+.028*turn+.024*sin(b)-.022*smooth(cos(a),0,1),c.z+(r+.013*cos(b))*cos(a))
  },tint,cloth.knit,{closed:true,scale:[52,7],flip:true})
  const front=wide(.35)+loose
  s.sheet(10,5,(u,v)=>V(c.x+.045+(v-.5)*.085,c.y-.02-.27*u,c.z+front+.026+.020*sin(min(1,u*1.6)*PI*.5)-.012*abs(v-.5)),(u)=>Math.floor(u*9)%3===1?other:main,cloth.knit,{scale:[10,26]})
  return s.geometry()
}

export function rollingPin(){
  const s=new Sewing(),wood=[.78,.58,.36]
  s.tube([V(0,-.055,0),V(0,.055,0)],u=>.0125+.004*sin(u*PI),12,wood,cloth.wood,[1,2])
  s.tube([V(0,.055,0),V(0,.33,0)],.031,18,wood,cloth.wood,[1,2])
  s.tube([V(0,.33,0),V(0,.42,0)],u=>.0125+.004*sin(u*PI),12,wood,cloth.wood,[1,2])
  return s.geometry()
}
export function bottle({glass=[.10,.22,.10],label=[.86,.80,.62],cork=true}={}){
  const s=new Sewing()
  const shape=[[0,.030],[.01,.036],[.15,.036],[.18,.030],[.205,.014],[.25,.0135],[.252,.0155],[.268,.0155]]
  const r=y=>{for(let i=1;i<shape.length;i++)if(y<=shape[i][0]){const [a,b]=shape[i-1],[c,d]=shape[i];return b+(d-b)*smooth(y,a,c)}return .0155}
  s.sheet(26,20,(u,v)=>{const y=u*.268,a=v*TAU,q=r(y);return V(q*cos(a),y,-q*sin(a))},glass,cloth.glass,{closed:true})
  s.sheet(2,20,(u,v)=>{const a=v*TAU;return V(.0366*cos(a),.045+.075*u,-.0366*sin(a))},(u,v)=>v>.2&&v<.6?label:[.70,.18,.12],cloth.felt,{closed:true})
  if(cork)s.tube([V(0,.262,0),V(0,.283,0)],.011,10,[.62,.46,.30],cloth.wood)
  else s.tube([V(0,.255,0),V(0,.262,0)],.0135,10,[.03,.02,.02],cloth.felt)
  return s.geometry()
}
// A flat bottle for the breast pocket and its cork. It stands on its base, the
// front looks along Z.
export const flaskMouth=.1555
const flaskWall=[[0,0,0,3.4],[0,.034,.0115,3.4],[.002,.038,.0150,3.4],[.006,.0393,.0162,3.5],[.03,.0395,.0164,3.6],[.06,.0395,.0164,3.6],[.09,.0395,.0164,3.6],[.104,.0393,.0162,3.6],[.114,.0375,.0153,3.2],[.122,.0315,.0138,2.7],[.1285,.0205,.0122,2.2],[.133,.0125,.0113,2],[.137,.0108,.0108,2],[.146,.0106,.0106,2],[.1475,.0128,.0128,2],[.1535,.0130,.0130,2],[.1555,.0118,.0118,2],[.1555,.0088,.0088,2],[.140,.0084,.0084,2]]
const flaskSide=(u,v,out=0)=>{
  const [y,w,t,n]=flaskWall[round(u*(flaskWall.length-1))],a=v*TAU,c=cos(a),q=sin(a)
  return V((w+out)*Math.sign(c)*abs(c)**(2/n),y,-(t+out)*Math.sign(q)*abs(q)**(2/n))
}
export function flask(){
  const glass=new Sewing().sheet(flaskWall.length-1,44,(u,v)=>flaskSide(u,v),[1,1,1],cloth.glass,{closed:true})
  const cork=new Sewing().tube([V(0,-.015,0),V(0,.0125,0)],u=>.0083+.0024*u,14,[.70,.53,.35],cloth.wood,[1,1])
  return {glass:glass.geometry(),cork:cork.geometry()}
}
// The same bottle in somebody else's hand, where nobody looks through it.
export function flaskHeld(){
  const s=new Sewing(),last=flaskWall.length-1
  s.sheet(last,28,(u,v)=>flaskSide(u,v),u=>flaskWall[round(u*last)][0]<.085?[.62,.36,.07]:[.52,.55,.50],cloth.glass,{closed:true})
  s.sheet(1,8,(u,v)=>V(-.030+.060*v,.062+.021*u,.0172),[.91,.87,.76],cloth.felt)
  return s.geometry()
}
// Božka knows what he carries around. Marker pen on a strip of tape.
function reminder(){
  const letters={F:[[0,0,0,6,3.4,6],[0,3.3,2.6,3.2]],R:[[0,0,0,6,2.4,6,3.2,4.8,2.3,3.2,0,3.1],[1.3,3.1,3.4,0]],A:[[0,0,1.8,6,3.6,0],[.7,2.2,3,2.1]],N:[[0,0,0,6,3.2,0,3.2,6]],
    T:[[0,6,3.7,6],[1.9,6,1.8,0]],O:[[1.8,6,.3,4.8,0,2.8,.5,.9,1.8,0,3,.8,3.5,2.9,3.1,5,1.8,6]],E:[[3,6,0,6,0,0,3.2,0],[0,3.2,2.5,3.2]],'!':[[.4,6,.5,2.2],[.5,.4,.5,.1]]}
  const c=document.createElement('canvas'),p=c.getContext('2d');c.width=384;c.height=128
  p.fillStyle='#e9dfc2';p.fillRect(0,0,384,128)
  p.lineWidth=9;p.lineCap=p.lineJoin='round';p.strokeStyle='#1d2350'
  let x=22
  for(const [i,l] of [...'FRANTO NE!'].entries()){
    p.save();p.translate(x,100+3*sin(i*2.7));p.rotate(.05*sin(i*1.9)-.02)
    for(const q of letters[l]||[]){p.beginPath();for(let k=0;k<q.length;k+=2)p.lineTo(q[k]*7.1,-q[k+1]*12);p.stroke()}
    p.restore();x+=l===' '?17:l==='!'?18:36
  }
  const map=new T.CanvasTexture(c);map.anisotropy=8
  return map
}
// level: normal and height of the liquor's surface. trickle: how far a drop has
// run down the glass and how much of it is left. What stands behind the liquor
// is tinted first, then the glass adds its own light.
export function flaskMaterials(uniforms){
  const level={value:new T.Vector4(0,1,0,0)},trickle={value:new T.Vector2(0,0)}
  const shared={uniforms:{...uniforms,level,trickle,note:{value:reminder()}},side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,blending:T.CustomBlending,vertexShader:`
    varying vec3 wp,N,at,across,along,front;
    void main(){
      vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;at=position;N=mat3(modelMatrix)*normal;
      across=modelMatrix[0].xyz;along=modelMatrix[1].xyz;front=modelMatrix[2].xyz;
      gl_Position=projectionMatrix*viewMatrix*p;
    }`}
  const head=`#define OWN_FACE
    vec3 ownFace;
  `+lighting+`
    varying vec3 wp,N,at,across,along,front;
    uniform vec4 level;
    uniform vec2 trickle;
    // Length of the look through the liquor, and where it meets the surface.
    vec2 inside(vec3 ray){
      bool neck=at.y>.131;
      vec3 size=neck?vec3(.0086,.0130,.0086):vec3(.037,.0590,.0140),p=at-vec3(0.,neck?.1390:.0625,0.);
      vec3 d=vec3(dot(ray,across),dot(ray,along),dot(ray,front));
      d+=(step(0.,d)*2.-1.)*1e-4;
      vec3 e=(sign(d)*size-p)/d;
      float out_=max(0.,min(e.x,min(e.y,e.z))),h=dot(wp,level.xyz)-level.w,fall=dot(ray,level.xyz),cross_=-h/(abs(fall)<1e-4?1e-4:fall);
      if(h<0.)return vec2(fall>0.?min(out_,cross_):out_,-1.);
      return fall<0.&&cross_<out_?vec2(out_-cross_,cross_):vec2(0.,-1.);
    }
  `
  return {level,trickle,
    liquor:new T.ShaderMaterial({...shared,blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor,fragmentShader:head+`
      void main(){
        vec3 eye=normalize(cameraPosition-wp),n=normalize(N);
        float facing=dot(n,eye),deep=facing>0.?inside(-eye).x*smoothstep(.02,.42,facing):0.;
        if(deep<=0.)discard;
        gl_FragColor=vec4(pow(exp(-vec3(2.2,15.,62.)*deep),vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`}),
    glass:new T.ShaderMaterial({...shared,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,fragmentShader:head+`
      uniform sampler2D note;
      void main(){
        vec3 eye=normalize(cameraPosition-wp),n=normalize(N);
        if(dot(n,eye)<0.)discard;
        // A drop runs down the front and leaves a wet line behind.
        vec2 d=vec2(at.x-.0016*sin(at.y*120.)-.002,at.y-trickle.x);
        float drop=(1.-smoothstep(.0027,.0034,length(d*vec2(1.,d.y>0.?.45:1.))))*trickle.y;
        float line=(1.-smoothstep(.0006,.0013,abs(d.x)))*step(0.,d.y)*smoothstep(.055,0.,d.y)*trickle.y;
        if(at.z<.003)drop=line=0.;
        ownFace=n;
        float sun=sunAt(wp,vec3(0.,1.,0.)),rim=pow(1.-max(0.,dot(n,eye)),2.4),a=.05+.50*rim;
        vec3 back=reflect(-eye,n);
        // Thick edges are dark, the walls mirror the sky and the snow.
        vec3 c=vec3(.42,.52,.50)*daySky*(.03+.34*rim);
        c+=mix(dayGround,daySky,smoothstep(-.3,.5,back.y))*(.035+.38*rim*rim+.20*smoothstep(.62,.80,back.y)*smoothstep(.98,.80,back.y));
        c+=daySun*sun*pow(max(0.,dot(back,sunVector)),70.)*1.8;
        vec2 look=inside(-eye);
        float body=1.-exp(-look.x*34.);
        c+=vec3(.95,.60,.15)*(daySky*.20+daySun*sun*.20)*body;a+=.22*body;
        if(look.y>0.){
          float graze=pow(1.-abs(dot(eye,level.xyz)),3.);
          c+=daySky*(.10+.55*graze)+daySun*sun*pow(max(0.,dot(reflect(-eye,level.xyz),sunVector)),60.);a+=.10+.35*graze;
        }
        // The liquor creeps up the wall where they meet.
        float edge=1.-smoothstep(.0003,.0012,abs(dot(wp,level.xyz)-level.w));
        c+=daySky*.30*edge;a+=.25*edge;
        vec3 bead=vec3(.90,.47,.07)*(daySky*.62+daySun*sun*.30)*(.42+1.1*smoothstep(-.0012,-.0030,d.y))+(daySky*.9+daySun*sun)*(1.-smoothstep(.0004,.0011,length(d-vec2(-.0009,.0010))));
        drop=max(drop,.32*line);c=mix(c,bead,drop);a=mix(a,.94,drop);
        vec2 q=(at.xy-vec2(-.027,.0795))/vec2(.054,.018);
        q.x+=.006*sin(at.y*900.);
        if(at.z>.006&&q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){
          vec3 tape=texture2D(note,q).rgb*(.92+.12*noise2(at.xy*900.));
          c=lambert(tape*(1.-.35*drop),n,sunAt(wp,n),1.,.2);a=1.;
        }
        gl_FragColor=vec4(pow(max(vec3(0.),exposed(c,wp)),vec3(2.2)),min(1.,a));
        #include <colorspace_fragment>
      }`})}
}
// A quarter of a log: bark outside, pale wood where the wedge went through.
export function billet(s,a,b,r,turn,open=1.9){
  const way=b.clone().sub(a),axis=way.clone().normalize(),u=(abs(axis.y)<.9?V(0,1,0):V(1,0,0)).cross(axis).normalize(),v=axis.clone().cross(u)
  const rough=(t,w)=>r*(1+.07*sin(t*9+w*5+turn*3)+.04*sin(t*23-w*11)),core=r*.35
  const at=(t,w,k)=>a.clone().addScaledVector(way,t).addScaledVector(u,k*cos(w+turn)-core*cos(turn)).addScaledVector(v,k*sin(w+turn)-core*sin(turn))
  const pale=[.78,.58,.37],bark=[.25,.19,.14]
  s.sheet(6,7,(t,j)=>at(t,open*(j-.5),rough(t,open*(j-.5))),bark,cloth.wood,{scale:[.6,1.5]})
  for(const side of [-.5,.5])s.sheet(6,2,(t,j)=>at(t,side*open,j*rough(t,side*open)),pale,cloth.wood,{scale:[.4,1.5]})
  for(const end of [0,1])s.sheet(1,7,(k,j)=>at(end,open*(j-.5),(.02+.98*k)*rough(end,open*(j-.5))),pale,cloth.wood,{scale:[.2,.1]})
  return s
}
// What it takes to light a fire, laid along Y and held in the middle.
export function kindling(){
  const logs=new Sewing(),twigs=new Sewing(),box=new Sewing(),match=new Sewing()
  billet(logs,V(.004,-.24,.018),V(-.004,.23,.022),.043,1.2);billet(logs,V(-.012,-.22,-.022),V(.010,.25,-.020),.045,4.1);billet(logs,V(.030,-.23,-.012),V(.034,.21,-.004),.036,.2)
  for(let i=0;i<13;i++){
    const a=i*2.4,r=.004+.0125*sqrt(i/13),x=r*cos(a),z=r*sin(a),k=1.6+.9*sin(i*5),tip=V(x*k*2.4,.15+.05*sin(i*3),z*k*2.4)
    twigs.tube([V(x*1.3,-.10-.03*sin(i*7),z*1.3),V(x,0,z),tip],u=>.0030-.0016*u,5,i%4?[.27,.18,.13]:[.40,.28,.19],cloth.wood,[1,3])
    if(i%2)twigs.tube([V(x,.02,z).lerp(tip,.5),V(x*k*4.6,.15+.03*sin(i),z*k*4.6)],.0011,4,[.27,.17,.12],cloth.wood,[1,2])
  }
  const side=(o,u,v,tint)=>box.sheet(1,1,(a,b)=>o.clone().addScaledVector(u,b).addScaledVector(v,a),tint,cloth.felt),X=V(.036,0,0),Y=V(0,.052,0),Z=V(0,0,.0145)
  const o=V(-.018,-.026,-.00725)
  side(o,X,Y,[.80,.62,.16]);side(o.clone().add(Z),X,Y,[.86,.68,.18])
  side(o,Z,Y,[.24,.12,.10]);side(o.clone().add(X),Z,Y,[.24,.12,.10]);side(o,X,Z,[.80,.74,.62]);side(o.clone().add(Y),X,Z,[.80,.74,.62])
  // A red band and a star, like on the boxes at home.
  for(const z of [-.0076,.0076]){
    box.sheet(1,1,(a,b)=>V(-.018+.036*b,-.0185+.007*a,z),[.62,.09,.07],cloth.felt)
    box.sheet(1,10,(a,b)=>{const w=b*TAU,r=a*(.0095-.0052*(Math.round(b*10)%2));return V(r*sin(w),.007+r*cos(w),z)},[.62,.09,.07],cloth.felt)
  }
  match.tube([V(0,-.020,0),V(0,.026,0)],.0012,5,[.82,.66,.44],cloth.wood,[1,1]);match.ball(V(0,.0275,0),.0021,[.45,.07,.05],cloth.felt,1.35,6,8)
  return {logs:logs.geometry(),twigs:twigs.geometry(),box:box.geometry(),match:match.geometry()}
}
// Head of forged steel on an ash handle. The hand holds the lower third.
// The old axe from the shed. The handle runs along Y, the edge looks along Z.
// Whoever holds it needs to know where the middle of its edge is.
export const axeEdge={y:.512,z:.178}
export function axe(){
  const s=new Sewing(),wood=[.74,.55,.34],steel=[.36,.37,.385],edge=[.80,.82,.84],head=.540
  // A gentle S, thin in the neck and with a knob so that it cannot slip out.
  s.tube([V(0,-.205,.020),V(0,-.175,.016),V(0,-.09,.004),V(0,.10,0),V(0,.32,.005),V(0,head+.045,0)],u=>.0148+.0026*cos(u*PI*2)+.006*exp(-((u*11)**2)),14,wood,cloth.wood,[1,5])
  // Wedge profile from the poll to the bit, flared downwards.
  const w=t=>.021*(1-t)**.85+.0008,h=t=>[.036+.013*t*t,.036+.069*t*t]
  const bit=(u,v)=>-.044+.203*u+.019*sin(v*PI)*u*u,tone=(u,v)=>u>.82+.05*sin(v*PI)?edge:steel
  for(const k of [-1,1])s.sheet(24,18,(u,v)=>{
    const [a,b]=h(u);return V(k*w(u),head+a-(a+b)*v,bit(u,v))
  },tone,cloth.iron,{flip:k<0,scale:[1,1]})
  for(const v of [0,1])s.sheet(24,2,(u,t)=>{const [a,b]=h(u);return V((t*2-1)*w(u),head+(v?-b:a),bit(u,v))},u=>tone(u,v),cloth.iron,{flip:!v})
  s.sheet(2,6,(u,v)=>V((u*2-1)*.021,head+.036-.072*v,-.044),steel,cloth.iron,{flip:true})
  // The end of the handle, spread by a wedge.
  s.sheet(2,14,(u,v)=>{const a=v*TAU;return V(.0135*u*cos(a),head+.0465+.0015*(1-u),-.0175*u*sin(a))},[.58,.42,.25],cloth.wood,{closed:true})
  return s.geometry()
}
export function basket({tone=[.62,.44,.26]}={}){
  const s=new Sewing()
  s.sheet(8,28,(u,v)=>{const a=v*TAU,r=.105+.045*u;return V(1.25*r*cos(a),.17*u,-r*sin(a))},tone,cloth.wicker,{closed:true,scale:[1.6,1]})
  s.sheet(1,28,(u,v)=>{const a=v*TAU,r=.105*u;return V(1.25*r*cos(a),.012,-r*sin(a))},tone,cloth.wicker,{closed:true,flip:true})
  s.tube(Array.from({length:29},(_,i)=>{const a=i/28*TAU;return V(1.25*.15*cos(a),.17,-.15*sin(a))}),.009,8,tone,cloth.wicker,[2,1],false)
  s.tube(Array.from({length:9},(_,i)=>{const a=i/8*PI;return V(.185*cos(a),.165+.20*sin(a),0)}),.0085,8,tone,cloth.wicker,[2,1])
  // A few caps on top.
  for(const [x,z,r,c] of [[-.07,.02,.045,[.42,.24,.12]],[.05,-.04,.052,[.50,.29,.14]],[.06,.06,.038,[.36,.20,.11]],[-.02,-.07,.036,[.62,.38,.18]]])
    s.ball(V(x,.150,z),r,c,cloth.felt,.62,8,12)
  return s.geometry()
}
export function rifle(){
  const s=new Sewing(),stock=[.36,.21,.11],steel=[.12,.125,.13]
  s.tube([V(0,-.40,0),V(0,-.30,.012),V(0,-.14,.006),V(0,0,0),V(0,.28,0)],u=>.026-.010*u+.012*exp(-(((u-.05)*7)**2)),10,stock,cloth.wood,[1,4])
  s.tube([V(0,-.06,-.018),V(0,.66,-.018)],.0088,10,steel,cloth.metal)
  s.tube([V(0,-.05,-.052),V(0,.22,-.052)],.0145,12,steel,cloth.metal)
  s.tube([V(0,-.36,.045),V(.02,-.05,.075),V(.01,.30,.05),V(0,.40,.0)],.006,6,[.24,.16,.09],cloth.felt,[1,1],false)
  return s.geometry()
}
export function sack({tone=[.60,.13,.10]}={}){
  const s=new Sewing()
  // A heavy bag slumps over its own load. Folds run from the cord downwards
  // and fade out where the boxes inside push the cloth from within.
  const profile=[[0,.10],[.03,.235],[.10,.292],[.22,.305],[.36,.272],[.47,.196],[.545,.112],[.575,.072],[.60,.084],[.65,.128],[.69,.150]]
  const width=t=>{const k=t*(profile.length-1),i=Math.min(profile.length-2,Math.floor(k)),f=k-i,e=f*f*(3-2*f);return [profile[i][0]+(profile[i+1][0]-profile[i][0])*f,profile[i][1]+(profile[i+1][1]-profile[i][1])*e]}
  s.sheet(40,64,(u,v)=>{
    const a=v*TAU,[y,w]=width(u),high=clamp((y-.24)/.30,0,1)
    const fold=(.045+.17*high)*sin(a*11+2*sin(a*2))*high+.05*high*sin(a*17+1)
    const bulge=(1-high)*(.055*sin(a*2+y*9)+.045*sin(a*3-y*13+1)+.03*sin(a*5+y*21))
    const r=w*(1+fold+bulge)
    return V(r*cos(a)+.05*high,y-.05*high*cos(a-.6),-.88*r*sin(a)+.02*high)
  },u=>tone.map(c=>c*(.86+.14*Math.min(1,u*3))),cloth.felt,{closed:true,scale:[7,6]})
  s.sheet(2,24,(u,v)=>{const a=v*TAU;return V(.05+.118*u*cos(a),.625-.05*cos(a-.6),.02-.104*u*sin(a))},tone.map(v=>v*.30),cloth.felt,{closed:true})
  s.tube(Array.from({length:19},(_,i)=>{const a=i/18*TAU;return V(.05+.079*cos(a),.573-.048*cos(a-.6),.02-.071*sin(a))}),.0085,7,[.78,.62,.30],cloth.knit,[9,1],false)
  s.tube([V(.12,.545,.055),V(.17,.47,.12),V(.175,.38,.165)],.006,6,[.78,.62,.30],cloth.knit,[4,1])
  // A wrapped box and a teddy bear stick out.
  const box=(c,size,turn,tint,band)=>{
    const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(...turn)).setPosition(c),[w,h,d]=size
    const face=(o,x,y)=>{s.sheet(1,1,(u,v)=>V().addScaledVector(x,v*2-1).addScaledVector(y,u*2-1).add(o).applyMatrix4(m),tint,cloth.print)
      s.sheet(1,1,(u,v)=>V().addScaledVector(x,(v*2-1)*.13).addScaledVector(y,u*2-1).addScaledVector(o,1.012).applyMatrix4(m),band,cloth.felt)}
    const X=V(w,0,0),Y=V(0,h,0),Z=V(0,0,d)
    face(Z,X,Y);face(Z.clone().negate(),X.clone().negate(),Y);face(X,Z.clone().negate(),Y);face(X.clone().negate(),Z,Y);face(Y,X,Z.clone().negate());
  }
  box(V(.085,.675,-.012),[.050,.062,.042],[.18,.5,-.22],[.16,.34,.60],[.86,.70,.26])
  const fur=[.62,.42,.24]
  s.ball(V(-.012,.700,.028),.044,fur,cloth.fur,.95,9,13).ball(V(-.045,.735,.022),.017,fur,cloth.fur,1,6,9).ball(V(.019,.737,.022),.017,fur,cloth.fur,1,6,9)
  s.ball(V(-.014,.690,.066),.019,[.80,.64,.45],cloth.fur,.85,6,9).ball(V(-.014,.696,.083),.006,[.05,.04,.04],cloth.felt,1,5,7)
  for(const k of [-1,1])s.ball(V(-.013+k*.017,.714,.066),.0055,[.04,.035,.03],cloth.glass,1,5,7)
  return s.geometry()
}
export function phone(){
  const s=new Sewing(),b=[.05,.05,.06]
  const box=(x,y,z,w,h,d,t,k)=>{
    for(const [o,u,v] of [[V(0,0,d),V(w,0,0),V(0,h,0)],[V(0,0,-d),V(-w,0,0),V(0,h,0)],[V(w,0,0),V(0,0,-d),V(0,h,0)],[V(-w,0,0),V(0,0,d),V(0,h,0)],[V(0,h,0),V(w,0,0),V(0,0,-d)],[V(0,-h,0),V(w,0,0),V(0,0,d)]])
      s.sheet(1,1,(i,j)=>V(x,y,z).add(o).addScaledVector(u,j*2-1).addScaledVector(v,i*2-1),t,k)
  }
  box(0,0,0,.036,.075,.004,b,cloth.glass)
  s.sheet(1,1,(i,j)=>V((j*2-1)*.033,(i*2-1)*.070,.0045),[.55,.70,.95],cloth.felt)
  return s.geometry()
}
export function ringBox(){
  const s=new Sewing(),c=[.33,.03,.08]
  const side=(o,u,v,t=c,k=cloth.felt)=>s.sheet(1,1,(i,j)=>o.clone().addScaledVector(u,j*2-1).addScaledVector(v,i*2-1),t,k)
  side(V(0,0,.026),V(.026,0,0),V(0,.014,0));side(V(0,0,-.026),V(-.026,0,0),V(0,.014,0))
  side(V(.026,0,0),V(0,0,-.026),V(0,.014,0));side(V(-.026,0,0),V(0,0,.026),V(0,.014,0))
  side(V(0,.006,0),V(.024,0,0),V(0,0,-.024),[.90,.88,.84])
  side(V(0,.040,-.028),V(.026,0,0),V(0,.026,-.004));side(V(0,.040,-.024),V(.024,0,0),V(0,.024,-.004),[.90,.88,.84])
  s.tube(Array.from({length:17},(_,i)=>{const a=i/16*TAU;return V(.0095*cos(a),.017+.0095*sin(a),0)}),.0013,6,[.95,.76,.32],cloth.metal,[1,1],false)
  s.ball(V(0,.0285,0),.0035,[.92,.96,1.],cloth.glass,1,5,6)
  return s.geometry()
}
