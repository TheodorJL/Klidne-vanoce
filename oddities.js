import * as T from './vendor/three.module.min.js'
import {lighting,noise} from './light.js'
import {Sewing} from './wear.js'
import {Works,stuff,surfaces} from './plant.js'
import {climbingStem} from './trees.js'
import {mobile} from './mobile.js'
import {prints,sheet} from './posters.js'

// What people left behind in the forest, and what something else did to it.
// Models are plain functions that sew into one mesh; the material below knows
// what each of them is made of.
const {PI,sin,cos,min,max,abs,hypot,atan2,exp,sqrt,ceil,floor,round,sign}=Math,TAU=2*PI
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const clamp=(v,l,h)=>max(l,min(h,v)),smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)},mix=(a,b,t)=>a+(b-a)*t
const tone=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t))
export const skin={...stuff,cloth:20,nylon:21,paper:22,shell:23,lens:24,feather:25,leather:26,reflex:27,shaved:28,hole:29,glow:30,patch:31,char:32,packed:33,stone:34,cord:35,decal:36,enamel:37,glass:38,wood:39}
const few=(phone,desk)=>mobile?phone:desk
export const placed=(x,y,z,yaw=0,pitch=0,roll=0)=>new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ')).setPosition(x,y,z)

export class Relics extends Works{
  prints=prints;sheetSize=[sheet,sheet]
  // How much of the sky a point sees, whether snow has settled on it, and
  // whether it swings on its laces. All of it travels in one number.
  shade=1;swept=false;swing=false
  point(p,n,u,v,tint,kind){
    const s=typeof this.shade==='function'?this.shade(p):this.shade
    return super.point(p,n,u,v,tint,kind+.05+.9*clamp(s,0,1)+(this.swept?64:0)+(this.swing?128:0))
  }
  dark(shade,draw){const before=this.shade;this.shade=shade;draw(this);this.shade=before;return this}
  clean(draw){const before=this.swept;this.swept=true;draw(this);this.swept=before;return this}
  // The last patch gets a picture from the sheet instead of its own scale.
  picture(name,from,part=[0,0,1,1]){
    const [x,y,w,h]=prints[name],[a,b,c,d]=part
    for(let k=2*from;k<this.uv.length;k+=2){this.uv[k]=(x+(a+(c-a)*this.uv[k])*w)/sheet;this.uv[k+1]=1-(y+h-(b+(d-b)*this.uv[k+1])*h)/sheet}
    return this
  }
  get count(){return this.pos.length/3}
  // A shape from the lathe: pairs of radius and height around the upright axis.
  turned(profile,tint,kind,{sides=few(14,24),bend}={}){
    const n=profile.length-1
    return this.sheet(n,sides,(u,v)=>{const [r,y]=profile[round(u*n)],a=v*TAU,p=V(r*cos(a),y,-r*sin(a));return bend?bend(p,a):p},tint,kind,{closed:true,scale:[3,2]})
  }
  // Cloth on the ground: a grid cut out along an outline whose border has been
  // moved onto the line. edge is negative inside, high gives the surface.
  drape({box:[x0,z0,x1,z1],step,edge,high,tint,kind,shade}){
    const nx=ceil((x1-x0)/step),nz=ceil((z1-z0)/step),id=new Int32Array((nx+1)*(nz+1)).fill(-1),at=[],e=step*.35
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      let x=x0+i*step,z=z0+j*step,d=edge(x,z)
      if(d>step*1.05)continue
      if(d>-step*.42)for(let k=0;k<2;k++){
        const gx=(edge(x+e,z)-edge(x-e,z))/(2*e),gz=(edge(x,z+e)-edge(x,z-e))/(2*e),l=gx*gx+gz*gz||1
        x-=d*gx/l;z-=d*gz/l;d=edge(x,z)
      }
      const y=high(x,z),n=V(high(x-e,z)-high(x+e,z),2*e,high(x,z-e)-high(x,z+e)).normalize(),before=this.shade
      if(shade)this.shade=shade(x,z,y)
      const k=this.point(V(x,y,z),n,x,z,typeof tint==='function'?tint(x,z,y):tint,kind);this.shade=before
      id[j*(nx+1)+i]=k;at[k]=[x,z]
    }
    const tri=(a,b,c)=>{if(a<0||b<0||c<0)return;const x=(at[a][0]+at[b][0]+at[c][0])/3,z=(at[a][1]+at[b][1]+at[c][1])/3;if(edge(x,z)<step*.10)this.index.push(a,b,c)}
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
      const k=j*(nx+1)+i,a=id[k],b=id[k+1],c=id[k+nx+1],d=id[k+nx+2]
      if((i+j)&1){tri(a,c,b);tri(b,c,d)}else{tri(a,c,d);tri(a,d,b)}
    }
    return this
  }
  // A flat band that follows a surface: seams, reflective tape, straps.
  band(points,wide,high,tint,kind,{lift=.0025,steps=2}={}){
    const n=points.length-1
    return this.sheet(n,steps,(u,v)=>{
      const i=round(u*n),[x,z]=points[i],a=points[max(0,i-1)],b=points[min(n,i+1)],l=hypot(b[0]-a[0],b[1]-a[1])||1,k=(v-.5)*wide
      const X=x-(b[1]-a[1])/l*k,Z=z+(b[0]-a[0])/l*k
      return V(X,high(X,Z)+lift,Z)
    },tint,kind,{scale:[wide,n*.02]})
  }
  geometry(){return Sewing.prototype.geometry.call(this)}
}

// --- Material -----------------------------------------------------------------
export function relicMaterial(uniforms,map,own={},defines={}){
  const m=new T.ShaderMaterial({side:T.DoubleSide,defines,uniforms:{...uniforms,prints:{value:map},lampPower:{value:1},hook:{value:new T.Vector4(0,0,0,0)},torch:{value:1},...own},
    vertexShader:`
      attribute vec3 tint;
      attribute float kind;
      uniform vec4 hook;
      uniform float time;
      varying vec3 wp,N,dye,at;
      varying vec2 st;
      varying float made;
      #ifdef EYES
        uniform vec3 aim[EYES];
        varying vec3 peer;
        varying float awake;
      #endif
      void main(){
        vec3 p=position,n=normal;
        float k=kind;
        if(k>127.5){
          // A pair of boots on its laces turns slowly even without wind.
          k-=128.;
          float a=hook.w*(.055*sin(time*1.31)+.030*sin(time*2.27+1.)),b=.55*sin(time*.23)+.18*sin(time*.61+2.);
          mat3 swing=mat3(cos(b),0.,-sin(b),0.,1.,0.,sin(b),0.,cos(b))*mat3(1.,0.,0.,0.,cos(a),sin(a),0.,-sin(a),cos(a));
          p=swing*(p-hook.xyz)+hook.xyz;n=swing*n;
        }
        at=p;
        vec4 q=vec4(p,1.);
        #ifdef EYES
          vec3 to=aim[gl_InstanceID];
          float cy=cos(to.x),sy=sin(to.x),cp=cos(to.y),sp=sin(to.y);
          mat3 turn=mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy)*mat3(1.,0.,0.,0.,cp,sp,0.,-sp,cp);
          q.xyz=turn*q.xyz;n=turn*n;awake=to.z;
        #endif
        #ifdef USE_INSTANCING
          q=instanceMatrix*q;n=mat3(instanceMatrix)*n;
        #endif
        q=modelMatrix*q;
        wp=q.xyz;dye=tint;st=uv;made=k;N=mat3(modelMatrix)*n;
        #ifdef EYES
          peer=(cameraPosition-wp)*mat3(instanceMatrix)*turn;
        #endif
        gl_Position=projectionMatrix*viewMatrix*q;
      }`,
    fragmentShader:`#define OWN_FACE
      vec3 ownFace=vec3(0.,1.,0.);
    `+lighting+surfaces+`
      uniform float dusk,torch;
      varying vec3 wp,N,dye,at;
      varying vec2 st;
      varying float made;
      #ifdef EYES
        varying vec3 peer;
        varying float awake;
      #endif
      float back=0.;
      Skin relic(int kind,vec3 n,vec3 eye,float far,bool inner){
        Skin s=Skin(dye,n,.04,.3,0.,vec3(0.),0.);
        vec3 a=abs(n);
        vec2 across=dFdx(st),along=dFdy(st),q=a.y>.7?at.xz:a.x>a.z?vec2(at.z,at.y):at.xy;
        float near=1.-smoothstep(2.5,9.,far),close=1.-smoothstep(.9,3.,far),rim=1.-max(0.,dot(n,eye));
        if(kind==20||kind==31){
          // Cotton that was wet and froze: weave, dirt, rime on every ridge.
          vec2 g=kind==31?q:st;
          float thread=noise2(g*vec2(620.,90.))*.5+noise2(g*vec2(90.,620.))*.5;
          s.base*=.78+.32*grainy(g*5.3)+.26*(thread-.5)*close;
          if(kind==31){vec4 ink=textureGrad(prints,st,across,along);s.base=mix(s.base,ink.rgb*(.86+.2*thread),ink.a);}
          s.n=relief(wp,n,(.0021*noise2(g*39.)+.0009*noise2(g*117.)+.0005*thread*close)*near);
          float rime=smoothstep(.62,.92,.30*grainy(g*21.)+.38*noise2(g*171.)+.40*n.y);
          s.base=mix(s.base,vec3(.86,.89,.93),.30*rime);
          back=.10;
        }else if(kind==21){
          vec2 g=abs(fract(st*170.)-.5);
          s.base*=.86+.22*grainy(st*4.1)+.10*close*step(.44,max(g.x,g.y));
          s.n=relief(wp,n,(.0030*noise2(st*27.)+.0012*noise2(st*83.))*near);
          float rime=smoothstep(.60,.84,.5*noise2(st*29.)+.3*noise2(st*97.)+.32*n.y);
          s.base=mix(s.base,vec3(.86,.89,.93),.36*rime);
          s.shine=.20;s.rough=.35;back=.22;if(inner)s.base*=.62;
        }else if(kind==22||kind==36){
          vec4 ink=textureGrad(prints,st,across,along);
          if(ink.a<.55)discard;
          s.base=inner?vec3(.74,.72,.66)*(.85+.3*grainy(q*9.)):ink.rgb*dye;
          if(kind==22){
            // A sleeve of clear plastic, frozen stiff.
            s.n=relief(wp,n,(.0040*noise2(q*13.)+.0012*noise2(q*vec2(61.,19.)))*near);
            s.shine=.62;s.rough=.93;back=.18;
            float frost=smoothstep(.60,.84,.44*noise2(q*31.)+.36*noise2(q*91.)+.2*noise2(q*7.));
            s.base=mix(s.base,freshSnow,.42*frost);s.shine*=1.-.8*frost;
          }else{s.shine=.22;s.rough=.7;}
        }else if(kind==23||kind==37){
          float grime=noise2(vec2(q.x*31.,q.y*2.7))*.6+noise2(q*23.)*.4;
          s.base*=.86+.20*grainy(q*3.3);
          s.base=mix(s.base,s.base*vec3(.58,.54,.47),.55*smoothstep(.50,.80,grime));
          float chip=smoothstep(.735,.755,noise2(q*17.+dye.b*9.)*.55+noise2(q*53.)*.30+noise2(q*139.)*.15);
          if(kind==37){s.base=mix(s.base,vec3(.05,.045,.05),chip);s.shine=mix(.55,.1,chip);s.rough=.92;}
          else{s.base=mix(s.base,s.base*.55+.10,.7*chip);s.shine=.20;s.rough=.45;s.n=relief(wp,n,(.0005*noise2(q*330.)-.0006*chip)*close);}
        }else if(kind==24){
          // Glass with a deep dark tube behind it. Something red lives there.
          vec2 g=st*2.-1.;
          float power=dye.r;
          #ifdef EYES
            vec3 look=normalize(peer);g-=look.xy/max(.25,look.z)*.62;power=awake;
          #endif
          float r=length(g);
          s.base=vec3(.012,.014,.020)+vec3(.040,.016,.075)*smoothstep(.95,.35,abs(r-.72)*3.);
          s.base+=.030*(1.-smoothstep(.02,.06,abs(r-.52)));
          s.glow=vec3(1.,.040,.020)*power*(1.9*exp(-r*r*34.)+.36*exp(-r*r*5.));
          s.glow+=vec3(1.,.50,.36)*power*1.2*exp(-r*r*190.);
          s.shine=1.15;s.rough=1.;
        }else if(kind==39){
          float g=noise2(vec2(st.x*17.,st.y*2.3))*.6+noise2(vec2(st.x*61.,st.y*7.))*.4;
          s.base*=.55+.75*g;s.n=relief(wp,n,.0016*g*near);s.shine=.03;
        }else if(kind==38){
          s.base*=.75+.35*noise2(q*37.);s.shine=.85;s.rough=.97;
          s.base=mix(s.base,vec3(.80,.85,.90),.40*smoothstep(.58,.80,noise2(q*41.)*.5+noise2(q*113.)*.3+.2*n.y));
        }else if(kind==25){
          // Barbs run out from the shaft, rows of small feathers overlap.
          float barb=noise2(vec2(st.x*70.+st.y*9.,st.y*11.))*.6+noise2(vec2(st.x*170.,st.y*31.))*.4;
          vec2 g=vec2(st.x*13.+.5*mod(floor(st.y*17.),2.),st.y*17.)+.55*vec2(noise2(st*9.),noise2(st*9.+5.));
          float scale=smoothstep(.66,.22,length((fract(g)-vec2(.5,.35))*vec2(1.,.8)));
          s.base*=.74+.34*barb+.11*scale*(1.-smoothstep(1.,4.,far));
          // Black birds are never only black.
          float black=1.-smoothstep(.10,.22,max(dye.r,max(dye.g,dye.b)));
          s.base+=black*vec3(.045,.060,.125)*rim*(.6+.6*barb);
          s.shine=.16+.20*black;s.rough=.18;back=.10;
        }else if(kind==26){
          float crease=abs(noise2(q*vec2(41.,73.))-.5)*2.,worn=smoothstep(.52,.80,grainy(q*11.+dye.r*7.));
          s.base*=.72+.34*grainy(q*23.);s.base*=mix(.70,1.,smoothstep(0.,.22,crease));
          s.base=mix(s.base,s.base*1.5+.055,.55*worn);
          s.n=relief(wp,n,(.0010*smoothstep(0.,.3,crease)+.0005*noise2(q*240.))*near);
          s.shine=mix(.30,.10,worn);s.rough=.42;
        }else if(kind==27){
          // Tape that sends light back where it came from.
          vec2 g=q*170.;g.x+=.5*mod(floor(g.y),2.);
          float cell=smoothstep(.50,.36,length(fract(g)-.5));
          s.base*=(.80+.30*cell*close)*(.80+.30*grainy(q*7.));
          s.n=relief(wp,n,.0018*noise2(q*37.)*near);
          s.shine=.40;s.rough=.4;
          s.glow=vec3(1.,.96,.86)*lamp.w*.034*(.5+.5*cell)*smoothstep(.80,.985,-dot(eye,lamp.xyz))/(1.+.012*far*far);
        }else if(kind==28){
          // Sapwood planed so smooth that it has no business on a living tree.
          vec4 ink=textureGrad(prints,st,across,along);
          float grain=noise2(vec2(at.x*61.+at.z*47.,at.y*2.1))*.6+noise2(vec2(at.x*173.+at.z*131.,at.y*5.))*.4;
          s.base*=.86+.22*grain;
          float burnt=ink.a*step(.001,st.x);
          s.base=mix(s.base,s.base*vec3(.62,.44,.30),smoothstep(0.,.5,ink.a)*.6);
          s.base=mix(s.base,vec3(.085,.050,.032)*(.7+.6*grain),burnt);
          s.shine=mix(.16,.03,burnt);s.rough=.5;
        }else if(kind==29){
          // Punched through the bark. The torn rim is fresh wood.
          vec2 g=st*2.-1.;
          float r=length(g),ragged=.13*(noise2(g*3.+dye.xy*40.)-.5)+.08*(noise2(g*9.+dye.xy*40.)-.5);
          if(r+ragged>.92)discard;
          float in_=1.-smoothstep(.40,.50,r+ragged*.5);
          vec3 side=vec3(dot(eye,vec3(n.z,0.,-n.x)),eye.y,0.);
          float wall=smoothstep(.10,.60,length(g+side.xy*.55));
          s.base=mix(mix(vec3(.72,.50,.30),vec3(.36,.21,.13),smoothstep(.60,.90,r+ragged)),mix(vec3(.020,.012,.010),vec3(.17,.095,.055),wall*.8),in_);
          s.base*=.75+.5*noise2(vec2(atan(g.y,g.x)*9.,r*3.));
        }else if(kind==30){
          s.glow=dye*torch;s.base=min(dye,vec3(.8));s.shine=.5;s.rough=.95;
        }else if(kind==32){
          float crack=smoothstep(.0,.10,abs(noise2(q*47.)-.5))*smoothstep(.0,.08,abs(noise2(q*21.+5.)-.5));
          s.base=mix(vec3(.012),dye,crack*(.6+.6*noise2(q*130.)));
          s.base=mix(s.base,vec3(.50,.49,.47),.65*smoothstep(.45,.80,n.y*.6+.5*noise2(q*39.)));
          s.n=relief(wp,n,.0020*crack*near);s.shine=.08;
        }else if(kind==33){
          // Patted together by hands that were all the same size.
          vec3 g=vec3(st*vec2(9.,7.),0.);
          float lump=noise2(g.xy)*.6+noise2(g.xy*3.7+3.)*.3,crumb=noise2(st*vec2(140.,96.));
          s.n=relief(wp,n,(.011*lump+.0022*crumb)*(1.-smoothstep(4.,14.,far)));
          s.base=mix(vec3(.875,.905,.95),vec3(.955,.965,.975),clamp(.5+1.2*(lump-.45)+(crumb-.5)*.6,0.,1.));s.shine=0.;back=.20;
        }else if(kind==34){
          float g=grainy(q*7.),fine=grainy(q*41.);
          s.base*=.66+.40*g+.28*fine;s.base=mix(s.base,vec3(.36,.38,.24),.5*smoothstep(.58,.74,grainy(q*3.1+7.)));
          s.n=relief(wp,n,(.0065*g+.0018*fine)*near);
        }else if(kind==35){
          float twist=abs(fract(st.y*1.+st.x*2.)-.5)*2.;
          s.base*=.62+.45*smoothstep(.0,.5,twist);
        }
        return s;
      }
      void main(){
        float code=floor(made),open=clamp((fract(made)-.05)/.9,0.,1.);
        bool swept=code>63.5;
        if(swept)code-=64.;
        int kind=int(code+.5);
        vec3 n=normalize(N),eye=normalize(cameraPosition-wp),real=cross(dFdx(wp),dFdy(wp));
        // The side of a cloth one looks at, not the side it was sewn from.
        bool inner=dot(n,eye)<0.&&dot(real*sign(dot(real,eye)),n)<0.;
        if(dot(real,eye)<0.)real=-real;
        if(dot(n,real)<0.)n=-n;
        float far=distance(cameraPosition,wp);
        Skin s;
        if(kind<20)s=skinOf(kind,at,wp,n,dye,st,far);
        else s=relic(kind,n,eye,far,inner);
        // Paper would only be a white hole in the beam of the headlamp.
        if(kind==22||kind==36||kind==31)s.base*=1.-.62*min(1.,lamp.w)*smoothstep(.80,.97,-dot(eye,lamp.xyz))/(1.+.05*far*far);
        float ao=open*mix(.72,1.,smoothstep(-.7,.5,s.n.y));
        if(!swept&&kind!=22&&kind!=36&&kind!=33&&kind!=12&&kind!=24&&kind!=30&&!(inner&&kind<23)){
          float cover=snowCover(wp,n,kind==25?.86:kind==20||kind==21?.60:.52)*smoothstep(.25,.7,open);
          s.base=mix(s.base,freshSnow,cover);s.shine*=1.-cover;s.metal*=1.-cover;s.glow*=1.-cover;s.n=normalize(mix(s.n,n,cover*.7));
        }
        float sun=sunAt(wp,s.n)*smoothstep(0.,.5,open);
        vec3 c=lambert(s.base*(1.-.45*s.metal),s.n,sun,ao,back);
        vec3 r=reflect(-eye,s.n);
        float rim=1.-max(0.,dot(s.n,eye));
        // Trunks stand as dark stripes in everything that shines.
        float stem=smoothstep(.42,.62,noise2(vec2(atan(r.x,r.z)*5.1,2.)))*smoothstep(.75,.15,r.y);
        vec3 sky=mix(dayGround*.8,mix(daySky,dayAir,.4)*1.12,smoothstep(-.22,.45,r.y+.10*(noise2(r.xz*5.+wp.xz*.3)-.5)))*(1.-.45*stem);
        vec3 tint=mix(vec3(1.),s.base*1.25,s.metal);
        c+=s.shine*ao*tint*(sky*(mix(.10,.62,s.metal)+.6*rim*rim*rim)+daySun*sun*1.5*pow(max(0.,dot(r,sunVector)),mix(7.,90.,s.rough)));
        c+=s.shine*tint*lamp.w*vec3(.040,.037,.032)*pow(max(0.,dot(s.n,eye)),mix(16.,190.,s.rough))*smoothstep(.86,.985,-dot(eye,lamp.xyz));
        ownFace=s.n;
        c=exposed(c+(kind==27?s.glow:vec3(0.)),wp)+(kind==27?vec3(0.):s.glow*exp(-.0012*far*far));
        gl_FragColor=vec4(pow(max(vec3(0.),c),vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`})
  m.userData.sunCaster='SOLID'
  return m
}

// --- Bark ------------------------------------------------------------------------
// Things that hug a trunk need to know where it is. Smoothed over a hand's
// breadth, in 24 directions. Angles as in the stem: x is cos, z is sin.
export function barkOf(t,seed){
  const stem=climbingStem(t,seed),rows=new Map(),n=24,tall=.07
  function row(i){
    let q=rows.get(i)
    if(!q){
      const ring=Array.from({length:n},(_,k)=>stem(max(0,i*tall),k/n*TAU)),c=V()
      for(const p of ring)c.addScaledVector(p,1/n)
      const far=ring.map(p=>hypot(p.x-c.x,p.z-c.z))
      rows.set(i,q={x:c.x,z:c.z,r:far.map((r,k)=>max(r*.985,(far[(k+n-1)%n]+2*r+far[(k+1)%n])/4))})
    }
    return q
  }
  const radius=(q,a)=>{const u=((a/TAU%1)+1)%1*n,k=floor(u),f=u-k;return q.r[k%n]*(1-f)+q.r[(k+1)%n]*f}
  const on=(h,a,out=0)=>{
    const u=max(0,h)/tall,i=floor(u),f=u-i,p=row(i),q=row(i+1),r=mix(radius(p,a),radius(q,a),f)+out
    return V(mix(p.x,q.x,f)+cos(a)*r,t.y+h,mix(p.z,q.z,f)+sin(a)*r)
  }
  return {tree:t,on,
    r:(h,a)=>radius(row(round(h/tall)),a),
    out:a=>V(cos(a),0,sin(a)),right:a=>V(sin(a),0,-cos(a)),
    // The frame of something mounted there: x to the right, y up, z away.
    frame:(h,a,out=0)=>new T.Matrix4().makeBasis(V(sin(a),0,-cos(a)),V(0,1,0),V(cos(a),0,sin(a))).setPosition(on(h,a,out))}
}
// A patch of w by h metres that lies on the bark. bend(x,y) lifts it.
export function wrap(w,bark,h,a,[wide,high],tint,kind,{turn=0,bend=()=>.006,rows=8,cols=8}={}){
  const r=bark.r(h,a),c=cos(turn),s=sin(turn),from=w.count
  w.sheet(rows,cols,(u,v)=>{
    const X=(v-.5)*wide,Y=(u-.5)*high,x=X*c-Y*s,y=X*s+Y*c
    return bark.on(h+y,a-x/r,bend(X/wide,Y/high))
  },tint,kind)
  return from
}
export function strap(w,bark,h,wide,tint,kind,{out=.005,tilt=0,cols=few(20,36)}={}){
  w.sheet(1,cols,(u,v)=>{const a=v*TAU;return bark.on(h+(u-.5)*wide+tilt*sin(a+1),a,out)},tint,kind,{closed:true,scale:[bark.r(h,0)*TAU,wide]})
  return w
}

// --- Things people wear and carry ---------------------------------------------------
// A smooth walk through the rows of a table.
export const through=(table,t)=>{
  const u=clamp(t,0,1)*(table.length-1),i=min(table.length-2,floor(u)),f=u-i,p=table[max(0,i-1)],a=table[i],b=table[i+1],q=table[min(table.length-1,i+2)]
  return a.map((v,k)=>.5*(2*v+(b[k]-p[k])*f+(2*p[k]-5*v+4*b[k]-q[k])*f*f+(3*v-p[k]-3*b[k]+q[k])*f*f*f))
}
const steel=[.44,.44,.43],iron=[.17,.165,.16],black=[.045,.045,.048],wood=[.42,.29,.17]
// Height, tip, heel and half width of a work boot from the sole up.
const last=[[.016,.190,-.096,.046],[.030,.201,-.101,.051],[.054,.199,-.101,.051],[.076,.178,-.098,.048],[.094,.134,-.095,.044],[.114,.090,-.091,.041],[.145,.062,-.088,.041],[.195,.053,-.092,.046],[.245,.056,-.097,.050]]
export function boot(w,{tone=[.24,.145,.085],side=1,filled=0,lugs=false,cord=[.60,.20,.12],tie}={}){
  const cols=few(16,26),rows=few(12,20)
  const ring=(t,a,out=0)=>{
    const [y,F,B,W]=through(last,t),mid=B+(F-B)*.36,c=cos(a),s=sin(a),n=c>0?2.6-.5*smooth(t,.25,.6):2.1,q=(abs(c)**n+abs(s)**n)**(-1/n),z=mid+(c>0?F-mid:mid-B)*c*q
    return V(W*s*q*(1-.06*side*sign(s)*smooth(z,.02,.13))+side*.011*smooth(z,.0,.15)+out*s,y,z+out*c)
  }
  // Sole with a welt, then the leather over it.
  w.sheet(3,cols,(u,v)=>{const p=ring(0,v*TAU,[.003,.007,.007,.002][round(u*3)]);p.y=[.001,.004,.017,.021][round(u*3)]+.007*smooth(-p.z,-.02,.02)*smooth(p.z,-.055,-.02)*(u<.4?1:0);return p},black,skin.rubber,{closed:true,scale:[4,1]})
  w.dark(.6,w=>w.sheet(2,cols,(u,v)=>{const p=ring(0,v*TAU,.003);p.x*=u;p.z=mix(clamp(p.z,-.07,.15),p.z,u);p.y=.002+.007*smooth(-p.z,-.02,.02)*smooth(p.z,-.055,-.02);return p},black,skin.rubber,{closed:true}))
  if(lugs)for(let i=0;i<9;i++){const z=-.082+i*.031;if(i===2)continue;const wide=ring(0,PI/2).x*(z>.14?.62:z<-.05?.72:.86);for(const k of [-1,1])w.box(V(k*wide*.55+side*.011*smooth(z,0,.15),-.003,z),[wide*.86,.010,.017],black,skin.rubber,.002)}
  const wet=tone.map(v=>v*.55)
  w.sheet(rows,cols,(u,v)=>ring(u,v*TAU,.0012*sin(u*46)*smooth(u,.35,.55)*smooth(cos(v*TAU),-.2,.5)),u=>tone.map((v,i)=>mix(v,wet[i],1-smooth(u,.05,.42))),skin.leather,{closed:true,scale:[3,2]})
  w.sheet(4,cols,(u,v)=>{const a=u*PI*1.15,p=ring(1,v*TAU,.007*cos(a)-.002);p.y+=.012*sin(a);return p},tone.map(v=>v*.8),skin.leather,{closed:true})
  const deep=filled?.72:.42
  w.sheet(5,cols,(u,v)=>ring(mix(1,deep,u),v*TAU,-.008),(u)=>[.30,.26,.21].map(v=>v*(1-.75*u*(filled?0:1))),skin.cloth,{closed:true,scale:[4,2]})
  w.sheet(4,cols,(u,v)=>{const p=ring(deep,v*TAU,-.006),m=ring(deep,0).add(ring(deep,PI)).multiplyScalar(.5);p.lerp(m,1-u);p.y+=filled*(1-u*u)*.5;return p},filled?[1,1,1]:[.02,.018,.016],filled?skin.snow:skin.cloth,{closed:true})
  w.sheet(5,5,(u,v)=>{const x=(v-.5)*.052*sqrt(max(0,1-max(0,(u-.62)/.40)**2)),p=ring(mix(.62,1,min(1,u*1.3)),0,-.004);return V(x,p.y+max(0,u-.77)*.17,p.z-x*x*7+max(0,u-.77)*.05)},tone.map(v=>v*.7),skin.leather)
  // Laces: eyelets, a zigzag and what is left over.
  const eye=(i,k)=>ring(.42+.115*i,k*.52,.003),n=5
  for(let i=0;i<n;i++)for(const k of [-1,1]){
    const p=eye(i,k),o=eye(i,k*1.05).sub(V(0,p.y,-.02)).setY(0).normalize()
    w.tube([p.clone().addScaledVector(o,-.002),p.clone().addScaledVector(o,.002)],.0042,7,steel,skin.steel)
    if(i<n-1){const q=eye(i+1,-k);w.tube([p,p.clone().lerp(q,.5).add(V(0,.002,.007+.001*k)),q],.0022,5,cord,skin.cord,[1,9],false)}
  }
  const top=[eye(n-1,-1),eye(n-1,1)]
  if(tie)for(const p of top)w.tube([p,p.clone().lerp(tie,.35).add(V(p.x*.35,0,.006)),p.clone().lerp(tie,.75).add(V(p.x*.10,0,0)),tie],.0024,5,cord,skin.cord,[1,40],false)
  else for(const k of [-1,1]){
    const p=eye(n-1,0).add(V(0,.004,.006))
    w.tube([p,p.clone().add(V(k*.022,.006,.016)),p.clone().add(V(k*.036,-.010,.018)),p.clone().add(V(k*.018,-.010,.012)),p],.0022,5,cord,skin.cord,[1,12],false)
    w.tube([p,p.clone().add(V(k*.012,-.024,.012)),p.clone().add(V(k*.019,-.054,.022))],.0021,5,cord,skin.cord,[1,9])
  }
  return w
}
export function helmet(w,{tone=[.86,.61,.05]}={}){
  const cols=few(22,40),rows=few(9,15),rib=(x,at,r)=>exp(-(((x-at)/r)**2))
  const dome=(u,a,k=1)=>{
    const f=u*PI/2,r=cos(f)**.84,x=.112*r*cos(a),z=.138*r*sin(a)+.004,y=.124*sin(f)**.90+smooth(u,.22,.62)*(.010*rib(x,0,.013)+.007*rib(x,.042,.009)+.007*rib(x,-.042,.009))*(1-.5*smooth(abs(z),.09,.13))
    return V(x*k,y*k,z*k)
  }
  w.sheet(rows,cols,(u,v)=>dome(u,v*TAU),tone,skin.shell,{closed:true,scale:[3,1]})
  w.dark(.45,w=>w.sheet(few(5,8),cols,(u,v)=>dome(u,v*TAU,.965),[.50,.42,.20],skin.shell,{closed:true,scale:[3,1]}))
  // Gutter and peak.
  w.sheet(4,cols,(u,v)=>{const a=v*TAU,s=max(0,sin(a)),p=dome(0,a),out=u<.9?u*(.012+.036*s**2.4):(.012+.036*s**2.4)*.98,l=hypot(p.x,p.z);return V(p.x*(1+out/l),(u<.9?-.0045*u-.010*u*u*s*s+.004*(u>.6&&u<.9?1:0):-.0095-.010*s*s),p.z*(1+out/l))},tone,skin.shell,{closed:true,scale:[4,1]})
  // Cradle and chin strap.
  for(let i=0;i<4;i++){const a=i*PI/2+PI/4;w.tube([dome(.06,a,.95),dome(.42,a,.86),dome(.80,a,.80)],.006,5,[.12,.12,.12],skin.cloth,[1,3],false)}
  w.sheet(1,cols,(u,v)=>{const p=dome(.05,v*TAU,.90);p.y+=(u-.4)*.030;return p},[.14,.14,.15],skin.cloth,{closed:true,scale:[4,1]})
  const from=w.count,name=dome(.40,PI/2)
  w.sheet(5,12,(u,v)=>{const a=PI/2+.50*(1-2*v);return dome(mix(.17,.52,u),a,1.006).add(V(0,-.0002,0))},[1,1,1],skin.decal);w.picture('venca',from)
  return w
}
export function thermos(w){
  const dent=(p,a)=>{const k=.012*exp(-(((p.y-.150)/.030)**2)-((((a-1.1)+PI)%TAU-PI)/.62)**2)+.007*exp(-(((p.y-.075)/.018)**2)-((((a-1.9)+PI)%TAU-PI)/.42)**2),r=hypot(p.x,p.z)||1;return V(p.x*(1-k/r),p.y,p.z*(1-k/r))}
  w.turned([[.001,0],[.034,0],[.037,.003],[.037,.012],[.0385,.014],[.0385,.05],[.0385,.075],[.0385,.10],[.0385,.125],[.0385,.15],[.0385,.175],[.0385,.196],[.034,.208],[.030,.212],[.029,.218]],[.47,.48,.48],skin.steel,{bend:dent,sides:few(16,28)})
  w.turned([[.031,.214],[.033,.217],[.033,.226],[.0325,.236],[.0325,.246],[.0325,.256],[.029,.262],[.001,.263]],[.10,.20,.15],skin.shell)
  for(let i=0;i<14;i++){const a=i/14*TAU;w.box(V(.0328*cos(a),.238,.0328*sin(a)),[.003,.030,.003],[.09,.17,.13],skin.shell,.001)}
  w.turned([[.0395,.090],[.0398,.092],[.0398,.140],[.0395,.142]],[.13,.24,.18],skin.enamel,{bend:dent,sides:few(16,28)})
  return w
}
export function flashlight(w){
  w.turned([[.001,0],[.015,0],[.0165,.003],[.0165,.018],[.015,.020],[.015,.026],[.0165,.030],[.0165,.112],[.0175,.118],[.026,.140],[.0285,.146],[.0285,.166],[.027,.168],[.0245,.168]],[.62,.09,.05],skin.shell)
  for(let i=0;i<5;i++)w.turned([[.0168,.040+i*.013],[.0178,.0425+i*.013],[.0178,.0465+i*.013],[.0168,.049+i*.013]],[.40,.055,.035],skin.shell)
  w.box(V(0,.105,.0165),[.010,.020,.006],black,skin.rubber,.002)
  w.clean(w=>w.turned([[.0245,.168],[.022,.160],[.014,.148],[.004,.146],[.001,.146]],[.74,.38,.13],skin.glow))
  return w
}
// Each key is a different one, as on every ring of a man who has the keys of everything.
export function keys(w,high){return w.clean(w=>bunch(w,high))}
function bunch(w,high){
  const ring=.021,y=x=>high(x.x,x.z)
  w.tube(Array.from({length:17},(_,i)=>{const a=i/16*TAU,p=V(ring*cos(a),0,ring*sin(a));p.y=y(p)+.004+.002*sin(a*2);return p}),.0014,6,steel,skin.steel,[6,1],false)
  for(const [i,a] of [.2,.72,1.15,1.9,2.75,3.6,4.6].entries()){
    const long=[.050,.062,.044,.078,.056,.048,.060][i],tone=[[.62,.50,.22],[.46,.46,.45],[.58,.46,.20],[.30,.29,.28],[.50,.50,.49],[.60,.48,.22],[.44,.44,.43]][i],c=cos(a),s=sin(a),at=(r,k=0,h=0)=>{const p=V(r*c-k*s,0,r*s+k*c);p.y=y(p)+.0035+h+.0012*i;return p}
    if(i===3){// An old one with a barrel.
      w.tube([at(.030),at(.030+long)],.0030,7,tone,skin.steel,[1,3]);w.tube(Array.from({length:13},(_,q)=>{const t=q/12*TAU;return at(.022+.011*cos(t),.010*sin(t))}),.0020,6,tone,skin.steel,[4,1],false)
      for(const q of [0,.007])w.tube([at(.022+long+q),at(.022+long+q,.012)],.0024,5,tone,skin.steel)
      continue
    }
    if(i===5){// The tag that says which door.
      w.sheet(1,1,(u,v)=>at(.022+u*.052,(v-.5)*.024,.002),[.66,.07,.06],skin.shell);continue
    }
    w.sheet(1,14,(u,v)=>{const t=v*TAU;return at(.026+(u?.0125:.004)*cos(t),(u?.0115:.004)*sin(t),.0008)},tone,skin.steel,{closed:true})
    w.sheet(1,6,(u,v)=>at(.037+long*.72*v,(u-.5)*.0068+(u<.5?.0026*(round(v*6)%2):0),.0010),tone,skin.steel)
  }
  return w
}
export function leash(w,path,high){return w.clean(w=>strapOf(w,path,high))}
function strapOf(w,path,high){
  // Stiff leather that keeps the shape of the last pull.
  const pts=[],curve=new T.CatmullRomCurve3(path.map(([x,z])=>V(x,0,z))),n=few(34,64)
  for(let i=0;i<=n;i++){const p=curve.getPointAt(i/n);pts.push([p.x,p.z])}
  const lift=(x,z)=>high(x,z)+.004+.006*noise(x*13,z*13)
  w.band(pts,.017,lift,(u)=>tone3([.235,.115,.060],[.12,.06,.035],smooth(u,.86,1)),skin.leather,{lift:.0035,steps:3})
  w.dark(.4,w=>w.band(pts,.019,lift,[.10,.05,.03],skin.leather,{lift:.0005,steps:3}))
  // The chewed end: fibres.
  const [ex,ez]=pts[n],[px,pz]=pts[n-3],l=hypot(ex-px,ez-pz)||1,dx=(ex-px)/l,dz=(ez-pz)/l
  for(let i=0;i<9;i++){const k=(i/8-.5)*.016,b=(i%3-1)*.30,q=.012+.014*noise(i*3.7,2),x=ex-dz*k,z=ez+dx*k;w.tube([V(x,lift(x,z)+.0025,z),V(x+(dx-dz*b)*q,lift(x,z)+.006+.004*(i%2),z+(dz+dx*b)*q)],u=>.0016*(1-.7*u),4,[.36,.22,.14],skin.leather,[1,1],false)}
  // Snap hook at the other one.
  const [ax,az]=pts[0],[bx,bz]=pts[2],a=atan2(ax-bx,az-bz),y=lift(ax,az)+.007
  w.within(placed(ax,y,az,a),w=>{
    w.tube(Array.from({length:11},(_,i)=>{const t=i/10*TAU;return V(.0115*cos(t),0,.008*sin(t))}),.0022,6,steel,skin.steel,[4,1],false)
    w.tube([V(0,0,.008),V(0,.001,.020)],.0046,8,steel,skin.steel)
    w.tube([V(0,.001,.020),V(.009,.001,.028),V(.011,.001,.044),V(.002,.001,.055),V(-.008,.001,.048),V(-.008,.001,.038)],.0030,6,steel,skin.steel,[3,1])
    w.tube([V(-.008,.001,.038),V(-.003,.001,.022)],.0017,5,steel,skin.steel)
  })
  return w
}
const tone3=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t))

// Signed distances for things cut from cloth. Capsules with two radii.
const rod=(x,z,[ax,az,ar],[bx,bz,br])=>{const dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);return hypot(x-ax-dx*t,z-az-dz*t)-mix(ar,br,t)}
const chain=(x,z,p)=>{let d=1e9;for(let i=1;i<p.length;i++)d=min(d,rod(x,z,p[i-1],p[i]));return d}
const blend=(a,b,k)=>{const h=clamp(.5+.5*(b-a)/k,0,1);return mix(b,a,h)-k*h*(1-h)}
// The overall as it was left, face up, with nobody in it. x to its left hand,
// z towards the feet. high says where the frozen ground under it is.
const suit={
  body:(x,z)=>{const qx=abs(x)-.200-.020*smooth(z,-.45,-.1),qz=abs(z+.215)-.335;return hypot(max(qx,0),max(qz,0))+min(max(qx,qz),0)-.045},
  legs:[[[-.115,.13,.128],[-.215,.56,.103],[-.27,1.02,.112]],[[.115,.13,.128],[.345,.47,.108],[.215,.93,.112]]],
  arms:[[[-.205,-.475,.098],[-.50,-.34,.078],[-.545,.035,.074]],[[.205,-.475,.098],[.47,-.60,.080],[.665,-.435,.076]]]
}
export function overall(w,high,{tone=[.84,.300,.045]}={}){return w.clean(w=>suited(w,high,tone))}
function suited(w,high,tone){
  const {body,legs,arms}=suit,rag=(x,z)=>noise(x*17,z*17)*.6+noise(x*47,z*47)*.4
  const edge=(x,z)=>{
    let d=blend(body(x,z),min(chain(x,z,legs[0]),chain(x,z,legs[1])),.05)
    // One sleeve ends in rags.
    const [,,[tx,tz]]=arms[1],cut=(x-tx)*.77+(z-tz)*.64+.055-.085*(rag(x,z)-.35),right=max(chain(x,z,arms[1]),cut)
    d=blend(d,min(chain(x,z,arms[0]),right),.045)
    // A long rip across the chest, pulled open.
    const rip=hypot((x+.085+.35*(z+.20))/1,0)-.030*(1-(((z+.20)/.16)**2))-.012*(rag(x*1.7,z*1.7)-.5)
    if(abs(z+.20)<.16)d=max(d,-rip)
    const neck=hypot(x/.085,(z+.585)/.070)-1;d=max(d,-neck*.070)
    return d+.004*(noise(x*31,z*31)-.5)
  }
  const crease=(x,z)=>1-2*abs(noise(x*5.3+z*2.1,z*7.1-x*3.3)-.5),fine=(x,z)=>1-2*abs(noise(x*15+7,z*13)-.5)
  const fat=(x,z)=>{
    const d=-edge(x,z),full=smooth(d,-.004,.075)
    let h=.005+full*(.010+.046*crease(x,z)**3+.020*fine(x,z)**2)+.012*smooth(d,.0,.02)
    // Knees and elbows kept their bend. The front lies over the back.
    for(const [a,b] of [[-.215,.56],[.345,.47],[-.50,-.34],[.47,-.60]])h+=.026*exp(-(((x-a)**2+(z-b)**2)/.0060))
    if(abs(x)<.012&&z>-.52&&z<.10)h+=.004
    // The badge is stiff and keeps the cloth under it flat.
    return mix(h,.034,smooth(-max(abs(x-.090)-.105,abs(z+.330)-.055),0,.035))
  }
  const top=(x,z)=>high(x,z)+fat(x,z),dirt=[.20,.13,.085],dried=[.20,.030,.024]
  const colour=(x,z)=>{
    const m=noise(x*3.1+2,z*3.1),bled=max(smooth(.21-hypot(x+.07,(z+.18)*.8),0,.17)*(.5+.9*rag(x*.6,z*.6)),(z<-.2?smooth((x-.50)*.77+(z+.56)*.64,.02,.15):0)*(.6+.6*rag(x,z)))
    const seam=abs(x)<.006&&z>-.52&&z<.10?.55:abs(body(x,z)+.018)<.005&&abs(x)<.23&&z<-.1?.72:1
    return tone3(tone3(tone,dirt,.10+.42*smooth(m,.52,.80)+.35*smooth(z,.75,1.05)),dried,clamp(bled,0,.94)).map(v=>v*seam)
  }
  w.drape({box:[-.72,-.72,.82,1.22],step:few(.034,.021),edge,high:top,tint:colour,kind:skin.cloth,shade:(x,z)=>.42+.58*smooth(-edge(x,z),-.004,.030)*(.62+.38*crease(x,z))})
  // The back of it shows in the collar and through the rip.
  w.dark(.42,w=>w.drape({box:[-.24,-.70,.24,.02],step:.032,edge:(x,z)=>min(body(x,z)+.012,hypot(x/.115,(z+.585)/.085)*.085-.085),high:(x,z)=>high(x,z)+.006+.006*crease(x+3,z),tint:(x,z)=>tone3([.44,.15,.035],dried,smooth(.24-hypot(x+.07,z+.18),0,.16)),kind:skin.cloth}))
  // Reflective tape: two round each leg, one round the chest, two braces.
  const tape=(points,wide=.044)=>{
    const run=[];for(let i=1;i<points.length;i++){const [a,b]=points[i-1],[c,d]=points[i],n=max(2,ceil(hypot(c-a,d-b)/.018));for(let k=i>1?1:0;k<=n;k++)run.push([mix(a,c,k/n),mix(b,d,k/n)])}
    const inside=run.filter(([x,z])=>edge(x,z)<-.004);if(inside.length<3)return
    w.band(inside,wide+.016,top,[.66,.62,.10],skin.cloth,{lift:.0022,steps:3});w.band(inside,wide,top,[.62,.64,.65],skin.reflex,{lift:.0042,steps:3})
  }
  for(const [a,b] of [[legs[0][1],legs[0][2]],[legs[1][1],legs[1][2]]])for(const t of [.30,.62]){
    const x=mix(a[0],b[0],t),z=mix(a[1],b[1],t),l=hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l
    tape([[x+nx*.15,z+nz*.15],[x-nx*.15,z-nz*.15]])
  }
  tape([[-.27,-.045],[-.10,-.05]]);tape([[-.045,-.05],[.27,-.04]]);tape([[-.150,-.56],[-.150,-.09]],.036);tape([[.150,-.56],[.150,-.09]],.036)
  {const [,a,b]=arms[0];tape([[mix(a[0],b[0],.5)-.11,mix(a[1],b[1],.5)+.012],[mix(a[0],b[0],.5)+.11,mix(a[1],b[1],.5)-.012]],.036)}
  // Name on the chest. Everybody should know whose it was.
  const from=w.count
  w.sheet(4,10,(u,v)=>{const X=.090+(v-.5)*.150,Z=-.330-(u-.5)*.055;return V(X,top(X,Z)+.0055,Z)},[1,1,1],skin.patch);w.picture('patch',from)
  // Collar, fallen open, and a zip that nobody opened.
  w.sheet(4,few(14,24),(u,v)=>{const a=-PI/2+(v-.5)*TAU*.90,x=.089*cos(a),z=-.585+.074*sin(a),out=1+.34*u*(.8+.4*noise(v*7,3)),X=x*out,Z=-.585+(z+.585)*out;return V(X,max(high(X,Z),high(x,z))+.012+.034*sin(u*PI*.80)*(.6+.8*noise(v*6,1))+.012*smooth(-z,.585,.66),Z)},(u,v)=>tone3(tone,dirt,.20+.3*noise(v*8,u*3)),skin.cloth,{scale:[2,.3]})
  w.band(Array.from({length:few(16,30)},(_,i,n=few(16,30))=>[.004*sin(i),mix(-.50,.085,i/(n-1))]),.009,top,[.52,.50,.44],skin.steel,{lift:.005,steps:1})
  return {edge,top}
}

// --- Birds ------------------------------------------------------------------------
// Rows along the body: from the tail to the crown. Back, height, half width,
// all for a bird one unit long.
const trunk=[[-.36,.000,.030,.040],[-.28,.006,.052,.070],[-.16,.004,.098,.112],[-.02,-.004,.128,.134],[.10,.002,.118,.122],[.19,.020,.084,.088],[.245,.034,.068,.070],[.30,.040,.068,.066],[.345,.036,.052,.050],[.372,.030,.026,.024]]
const coats={
  crow:{long:.40,cap:[.036,.037,.046],back:[.036,.037,.046],belly:[.042,.043,.052],wing:[.032,.033,.042],bill:[.030,.030,.033],bills:.135},
  hooded:{long:.41,cap:[.036,.037,.046],back:[.45,.45,.45],belly:[.52,.52,.52],wing:[.034,.035,.045],bill:[.030,.030,.033],bills:.130,bib:[.040,.041,.050]},
  jay:{long:.30,cap:[.62,.45,.36],back:[.58,.42,.34],belly:[.72,.56,.48],wing:[.060,.060,.070],bill:[.08,.075,.075],bills:.085,patch:[.22,.47,.76],rump:[.90,.90,.88]},
  tit:{long:.135,cap:[.045,.048,.075],back:[.42,.47,.24],belly:[.86,.74,.20],wing:[.26,.33,.42],bill:[.07,.07,.075],bills:.065,cheek:[.93,.93,.92],tie:[.045,.048,.070]},
  blue:{long:.115,cap:[.20,.42,.74],back:[.44,.52,.34],belly:[.88,.80,.30],wing:[.20,.40,.68],bill:[.07,.07,.075],bills:.055,cheek:[.93,.93,.92]},
  finch:{long:.150,cap:[.045,.046,.060],back:[.44,.47,.52],belly:[.80,.24,.16],wing:[.050,.052,.070],bill:[.05,.05,.055],bills:.050,rump:[.92,.92,.92]}
}
// Head towards +z, belly down. open spreads each wing, limp hangs the head.
export function bird(w,kind,{open=[.5,.3],lift=[0,0],limp=.2,roll=0,feet=1}={}){
  const c=coats[kind],L=c.long,small=L<.2,cols=few(8,small?12:16),rows=few(10,small?14:18)
  const bent=p=>{const k=smooth(p.z,.13,.34);return V((p.x+limp*k*k*.17)*L,(p.y-.010*k)*L,(p.z-abs(limp)*k*.03)*L)}
  const at=(u,a,out=0)=>{const [z,y,h,q]=through(trunk,u);return V((q+out)*cos(a),y+(h+out)*sin(a),z)}
  const coat=(u,v)=>{
    const [z]=through(trunk,u),up=sin(v*TAU),side=abs(cos(v*TAU))
    if(c.cheek&&z>.235&&z<.325&&up<.45&&up>-.62&&side>.35)return c.cheek
    if(z>.225)return c.cap
    if(c.bib&&up<0&&z>.12)return c.bib
    if(c.tie&&up<-.86&&z>-.15)return c.tie
    if(c.rump&&z<-.20)return c.rump
    return tone3(c.belly,c.back,smooth(up,-.05,.40))
  }
  const plume=(rows,cols,f,tint,shade=1)=>w.dark(shade,w=>w.sheet(rows,cols,f,tint,skin.feather,{scale:[1,1]}))
  w.within(new T.Matrix4().makeRotationZ(roll),w=>{
    w.sheet(rows,cols,(u,v)=>bent(at(u,v*TAU)),coat,skin.feather,{closed:true,scale:[2.6,2.2]})
    // Bill, a little open, and an eye that has gone dull.
    for(const k of [1,-1])w.sheet(5,7,(u,v)=>{const a=v*PI,r=(1-u)**.75*.021,q=c.bills*(k>0?1:.93)*u;return bent(V(r*cos(a),.030+k*(r*sin(a)*.95+.004)+(k>0?-.020*u*u:-.026*u),.355+q))},c.bill,skin.shell)
    for(const k of [-1,1]){const p=at(.80,k>0?.42:PI-.42,.001);w.ball(bent(p),(small?.013:.0095)*L,[.10,.095,.10],skin.glass,1,5,7)}
    // Tail fan.
    const n=small?5:7
    for(let i=0;i<n;i++){const k=i/(n-1)-.5,a=k*.55,long=.40*(1-.12*abs(k));plume(4,2,(u,v)=>{const s=.02+u*long,q=(v-.5)*(.034+.030*u)*(1-.75*smooth(u,.86,1));return V((sin(a)*s+cos(a)*q)*L,(.014+.004*(i%2)-.050*u*u-.012*abs(v-.5))*L,(-.30-cos(a)*s+sin(a)*q)*L)},c.wing,.72)}
    // Wings: an arm with coverts and the long feathers of the hand.
    for(const [j,k] of [[0,-1],[1,1]]){
      const o=open[j],rise=lift[j],root=V(k*.085,.060,.125),arm=.30+.12*o,fold=mix(2.55,.42,o)
      // The arm goes out and back, the hand goes on from the wrist.
      const wrist=V(root.x+k*arm*cos(fold*.55),root.y+rise*.30,root.z-arm*sin(fold*.55)*.55+.02*o)
      const sink=(x,y)=>y-.055*smooth(abs(x),.16,.42)*(1-rise)
      const put=(x,y,z)=>V(x*L,sink(x,y)*L,z*L)
      const hands=9
      for(let i=0;i<hands;i++){
        const f=i/(hands-1),a=mix(mix(-.05,.62,o),mix(-1.38,-1.30,o),f)-(1-o)*mix(1.15,.10,f),long=mix(.46,.30,f)*(1-.10*(1-f)*(1-f)),wide=.030+.010*f
        const bx=mix(wrist.x,mix(root.x,wrist.x,.52),f*.86),bz=mix(wrist.z,root.z-.05,f*.86)-.012,by=mix(wrist.y,root.y,f*.8)-.003*i
        plume(few(3,5),2,(u,v)=>{const s=u*long,q=(v-.5)*wide*(1-.86*smooth(u,.72,1))*(.6+.9*u),A=a-.16*u*(1-f)
          return put(bx+k*(cos(A)*s-sin(A)*q),by+rise*.42*u*long/.4-.010*abs(v-.5)-.018*u*u,bz+sin(A)*s+cos(A)*q)},c.wing,.80)
      }
      // Coverts lie over the quills in two steps.
      for(const [deep,out,tint] of [[.200,.010,c.wing],[.115,.019,c.patch||c.wing]])plume(few(3,5),few(6,9),(u,v)=>{
        const p=v<.5?root.clone().lerp(wrist,v*2):wrist.clone().add(V(k*cos(mix(-.05,.62,o))*(v-.5)*.36,rise*.42*(v-.5)*.36,(sin(mix(-.05,.62,o))-(1-o)*.9)*(v-.5)*.36))
        const back=deep*(1-.55*smooth(v,.62,1))*(1-.4*smooth(.12-v,0,.12)),r=u<.12?0:1
        return put(p.x-k*.10*u*deep*(1-o),p.y+out*(1-u*.8)*r+.012*sin(min(1,u*1.2)*PI),p.z+.012*(1-u)-u*back)},tint,.95)
    }
    // Feet, drawn up and closed around nothing.
    if(feet)for(const k of [-1,1]){
      const r=small?.0075:.0068,leg=[.12,.105,.10],hip=V(k*.050,-.108,-.06),knee=V(k*.056,-.185,-.005),paw=V(k*.045,-.262,-.075)
      w.tube([hip,hip.clone().lerp(knee,.6).add(V(0,-.012,0)),knee,knee.clone().lerp(paw,.5),paw].map(p=>p.multiplyScalar(L)),r*L*1.15,5,leg,skin.shell,[1,2])
      for(const t of [-.75,0,.75,PI]){const d=V(sin(t),0,cos(t)),b=paw.clone(),long=t===PI?.055:.075;w.tube([b,b.clone().add(d.clone().multiplyScalar(long*.5*L)).add(V(0,-.022*L,0)),b.clone().add(d.clone().multiplyScalar(long*.62*L)).add(V(0,-.062*L,0)),b.clone().add(d.clone().multiplyScalar(long*.25*L)).add(V(0,-.080*L,0))],u=>r*L*(1-.55*u),4,leg,skin.shell,[1,1],false)}
    }
  })
  return w
}

// --- The camp ----------------------------------------------------------------------
// Ridge along x with the door at -x. Only the front pole still stands. The
// slit is in the side towards +z.
export function tent(w,high,{tone=[.085,.235,.255]}={}){
  const front=-1.02,back=1.12,half=.72,ridge=x=>{const t=clamp((x-front)/(back-front),0,1);return mix(1.04,.17,t**.62)+.05*sin(t*9)*t}
  const width=x=>half*(1+.10*smooth(x,.2,1.1)),slit={x:-.42,lean:.34,a:.13,b:.94,wide:.155}
  const lens=(x,z)=>{const s=z/width(x),t=(s-slit.a)/(slit.b-slit.a);if(t<0||t>1)return 1;return abs(x-slit.x-slit.lean*(t-.5))-slit.wide*sin(PI*min(1,t*.96))**.8*(.86+.3*noise(t*9,3))}
  const edge=(x,z)=>max(front-x,x-back-.05*sin(z*7),abs(z)-width(x)-.035*sin(x*6),z>0?-lens(x,z):-1)
  const fold=(x,z)=>1-2*abs(noise(x*2.3+z*1.1+4,z*3.7-x*1.9)-.5),small=(x,z)=>1-2*abs(noise(x*8.1,z*9.3+3)-.5)
  const cloth_=(x,z)=>{
    const t=clamp((x-front)/(back-front),0,1),s=clamp(abs(z)/width(x),0,1.1),R=ridge(x),limp=smooth(t,.15,.75)
    const wall=max(0,1-s)**mix(1.02,1.55,limp),open=z>0?exp(-((max(0,lens(x,z))/.16)**2))*smooth(s,.1,.3)*(1-smooth(s,.86,1)):0
    return R*wall+limp*(.13*fold(x,z)**2*(1-s*.6)+.035*small(x,z))+(1-limp)*.012*small(x,z)+.035*open+.015
  }
  const top=(x,z)=>high(x,z)+cloth_(x,z),dirt=[.10,.12,.105]
  w.drape({box:[front,-.86,back+.08,.86],step:few(.072,.042),edge,high:top,kind:skin.nylon,tint:(x,z)=>{const m=noise(x*2.1+9,z*2.1);return tone3(abs(z)<.022?[.62,.44,.10]:tone,dirt,.15+.5*smooth(m,.5,.8)+.4*smooth(abs(z)/width(x),.82,1))},shade:(x,z)=>.55+.45*fold(x,z)*smooth(1-abs(z)/width(x),0,.12)})
  // Door, zipped up from the outside. Nobody went out that way.
  const R=ridge(front),d=w.count
  w.sheet(few(7,12),few(8,14),(u,v)=>{const y=u*R*.985,z=(v*2-1)*width(front)*(1-u)**.98;return V(front-.05*sin(PI*u)*(1-(v*2-1)**2)+.018*small(z*2,y*2),high(front,z)+y+.01,z)},(u,v)=>abs(v-.5)<.05?tone.map(q=>q*.45):tone3(tone,dirt,.2+.4*(1-u)),skin.nylon,{scale:[1.4,1]})
  w.band([[front-.055,-.001],[front-.055,.001]],.001,top,black,skin.nylon,{steps:1})
  w.tube([V(front-.062,high(front,0)+.03,0),V(front-.070,high(front,0)+R*.5,0),V(front-.018,high(front,0)+R*.95,0)],.0055,5,[.55,.52,.44],skin.steel,[1,30],false)
  // Flaps along the cut, curled outwards: it was opened from inside.
  for(const k of [-1,1])w.dark(.85,w=>w.sheet(few(9,16),4,(u,v)=>{
    const t=mix(.03,.97,u),x0=slit.x+slit.lean*(t-.5)+k*slit.wide*sin(PI*min(1,t*.96))**.8*(.86+.3*noise(t*9,3)),z=mix(slit.a,slit.b,t)*width(x0),reach=(.17+.05*noise(t*7,k*3))*sin(PI*t)**.6*v,y=top(x0+k*.012,z)
    return V(x0+k*reach*(.75-.25*v),max(high(x0,z)+.012,y+.050*sin(v*PI*.8)-reach*.30),z+reach*.42)
  },tone3([.40,.30,.14],dirt,.25),skin.nylon,{scale:[.2,.8]}))
  // Ground sheet, mostly dark.
  w.dark(.10,w=>w.sheet(6,8,(u,v)=>{const x=mix(front+.04,back-.1,v),z=(u*2-1)*(width(x)-.05);return V(x,high(x,z)+.012,z)},[.10,.10,.09],skin.nylon))
  // Poles: one upright, the other through the cloth.
  w.tube([V(front+.015,high(front,0)-.04,0),V(front+.015,high(front,0)+R+.045,0)],.011,8,steel,skin.steel,[1,2])
  w.tube([V(.70,high(.7,0)+.02,-.10),V(.98,top(.92,.02)+.20,.10)],.011,8,steel,skin.steel,[1,2])
  // Guys and pegs. The one at the front is still tight.
  const guy=(a,x,z,slack=0)=>{const b=V(x,high(x,z)+.03,z),m=a.clone().lerp(b,.55);m.y=max(m.y-slack,high(m.x,m.z)+.012);w.tube([a,m,b],.0024,5,[.68,.62,.42],skin.cord,[1,50],false);w.tube([V(x,high(x,z)-.06,z),V(x+.012,high(x,z)+.055,z)],.0050,6,steel,skin.steel)}
  guy(V(front+.01,high(front,0)+R+.03,0),front-1.02,.04);guy(V(front+.1,top(front+.1,.60),.60),front-.12,1.22,.10);guy(V(.35,top(.35,-.60),-.60),.42,-1.18,.16);guy(V(.95,top(.95,0),0),back+.86,.25,.5)
  // Snow has lain down on everything that gives way.
  const blanket=(x,z)=>{const s=abs(z)/width(x),t=(x-front)/(back-front);return max(edge(x,z)+.05,.24-t+.11*sin(z*8+x*5)+.10*noise(x*5,z*5),s-.70-.18*t-.10*noise(x*4+9,z*4))}
  w.drape({box:[front,-.86,back+.08,.86],step:few(.085,.05),edge:blanket,high:(x,z)=>top(x,z)-.004+.105*smooth(-blanket(x,z),0,.20)**.6*(.7+.6*noise(x*3,z*3)),kind:skin.snow,tint:[1,1,1]})
  return {top,slit:V(slit.x,0,mix(slit.a,slit.b,.6)*half),front,half}
}
// Half pulled out through the cut, and empty. path in x and z.
export function sleepingBag(w,path,high){
  const curve=new T.CatmullRomCurve3(path.map(([x,z,y=0])=>V(x,y,z))),n=few(26,46),cols=few(16,26),out=[.215,.235,.150],lining=[.56,.25,.10]
  const slice=(t,a,k=1)=>{
    const p=curve.getPointAt(clamp(t,0,1)),d=curve.getTangentAt(clamp(t,0,1)),l=hypot(d.x,d.z)||1,sx=d.z/l,sz=-d.x/l
    const wide=mix(.20,.345,smooth(t,0,.75))*(1+.05*sin(t*21)),quilt=.62+.38*abs(sin(t*PI*n/3.4)),h=(.050+.040*smooth(t,.4,1)+.030*noise(t*5,a))*quilt
    const x=p.x+sx*wide*cos(a)*k,z=p.z+sz*wide*cos(a)*k,s=sin(a),q=abs(s)**.7*sign(s)
    return V(x,high(x,z)+p.y+.012+h*k*(q+.9)+(s>0?.016*(1-2*abs(noise(x*9,z*9)-.5)):0),z)
  }
  w.sheet(n,cols,(u,v)=>slice(u,v*TAU),(u,v)=>tone3(out,out.map(q=>q*.55),.5*noise(u*9,v*7)+.35*smooth(abs(sin(u*PI*n/3.4)),.35,.0)),skin.nylon,{closed:true,scale:[1.4,1.8]})
  // The open end shows the lining, turned out at the lip.
  w.sheet(3,cols,(u,v)=>{const p=slice(1,v*TAU,1+.05*sin(u*PI)-.10*u),d=curve.getTangentAt(1);return p.addScaledVector(d,.030*sin(u*PI))},lining,skin.nylon,{closed:true})
  w.dark(.5,w=>w.sheet(6,cols,(u,v)=>slice(1-.30*u,v*TAU,.90-.12*u),tone3(lining,[.1,.04,.02],.35),skin.nylon,{closed:true}))
  return w
}
const stone=(w,c,[a,b,d],seed,tint=[.40,.39,.37])=>{
  const n=few(8,13),m=few(7,10)
  w.sheet(m,n,(u,v)=>{const t=u*PI,s=v*TAU,x=sin(t)*cos(s),y=-cos(t),z=sin(t)*sin(s),k=1+.34*(noise(x*1.6+seed*3.1,y*1.6+z*1.3+seed)-.5)+.16*(noise(x*4+seed,z*4+y*3)-.5);return V(c.x+a*x*k,c.y+b*y*k,c.z+d*z*k)},tint,skin.stone,{closed:true})
}
export function campfire(w,high){
  for(let i=0;i<9;i++){const a=i/9*TAU+.2*sin(i*7),r=.36+.035*sin(i*3.3),x=r*cos(a),z=r*sin(a);w.within(placed(x,0,z,-a+.3*i),q=>stone(q,V(0,high(x,z)+.045,0),[.085+.025*noise(i,1),.070+.02*noise(i,4),.10+.03*noise(i,7)],i*2.7,[.34,.33,.32].map(v=>v*(.7+.4*noise(i*3,8)))))}
  w.sheet(4,20,(u,v)=>{const a=v*TAU,r=.31*u;return V(r*cos(a),high(r*cos(a),r*sin(a))+.022*(1-u*u)+.008,r*sin(a))},[.055,.052,.050],skin.char,{closed:true})
  for(const [a,l,h,q] of [[.3,.56,.055,.035],[1.5,.50,.085,.030],[2.5,.44,.120,.026],[-.6,.30,.050,.024]]){const c=cos(a),s=sin(a),y=high(0,0);w.tube([V(-c*l*.5,y+.03,-s*l*.5),V(.01,y+h,.01),V(c*l*.5,y+h*.7+.02,s*l*.5)],u=>q*(1-.45*smooth(abs(u-.5),.30,.5)),9,[.050,.043,.040],skin.char,[1,3])}
  // Three rods and a pot. What is in it has been there since October.
  const top=V(.02,high(0,0)+.86,-.01)
  for(const a of [.5,2.7,4.8])w.tube([V(.50*cos(a),high(.5*cos(a),.5*sin(a))-.05,.50*sin(a)),top.clone().add(V(-.05*cos(a),.055,-.05*sin(a)))],.0075,6,iron,skin.steel,[1,4])
  w.tube([top,V(.02,top.y-.20,-.01)],.0035,5,iron,skin.steel,[1,8])
  const pot=top.y-.50,enamel=[.13,.20,.37],rim=.128
  w.within(placed(.02,pot,-.01,.4,.05,.03),w=>{
    w.turned([[.001,0],[.095,0],[.108,.008],[.113,.030],[.118,.09],[.121,.150],[rim,.158],[rim+.004,.162],[rim,.166],[.121,.163]],enamel,skin.enamel)
    w.dark(.55,w=>w.turned([[.119,.162],[.116,.120],[.114,.100]],[.62,.63,.62],skin.enamel))
    w.clean(w=>w.dark(.62,w=>w.turned([[.115,.106],[.085,.110],[.045,.103],[.001,.112]],[.255,.085,.035],skin.shell)))
    w.tube(Array.from({length:9},(_,i)=>{const a=i/8*PI;return V(.128*cos(a),.155+.150*sin(a),0)}),.0034,6,iron,skin.steel,[1,5],false)
    w.tube([V(.055,.112,.03),V(.09,.18,.05),V(.115,.265,.062)],u=>.004+.003*u,6,[.40,.29,.18],skin.wood,[1,3])
    w.clean(w=>w.lying([V(-.075,.164,-.095),V(.02,.166,-.123),V(.09,.164,-.085)],.018,.024,{seed:3,step:.05}))
  })
  return w
}
export function mug(w,tint,full=[.21,.10,.045]){
  w.turned([[.001,.002],[.036,.002],[.0385,.006],[.0395,.012],[.0395,.074],[.0405,.0775],[.0415,.079],[.0405,.0805],[.0390,.079]],tint,skin.enamel,{sides:few(14,22)})
  w.dark(.6,w=>w.turned([[.0385,.079],[.0378,.062]],[.80,.80,.77],skin.enamel,{sides:few(14,22)}))
  // Tea, frozen solid. It rose a little in the middle.
  w.clean(w=>w.dark(.85,w=>w.turned([[.0380,.0640],[.026,.0668],[.012,.0690],[.001,.0695]],full,skin.glass,{sides:few(14,22)})))
  w.tube([V(.038,.066,0),V(.062,.066,0),V(.066,.040,0),V(.057,.020,0),V(.038,.018,0)],.0042,6,tint,skin.enamel,[1,2],false)
  return w
}
export function crate(w,{tone=[.42,.085,.060]}={}){
  // Upside down it makes a table. Beer came in it.
  const [a,b,h]=[.40,.30,.265],post=(x,z)=>w.box(V(x,h/2,z),[.028,h,.028],tone,skin.shell,.004)
  for(const x of [-1,1])for(const z of [-1,1])post(x*(a/2-.014),z*(b/2-.014))
  for(const y of [.022,.120,.242]){for(const z of [-1,1])w.box(V(0,y,z*(b/2-.006)),[a-.03,y>.2?.044:.036,.012],tone,skin.shell,.003);for(const x of [-1,1])w.box(V(x*(a/2-.006),y,0),[.012,y>.2?.044:.036,b-.03],tone,skin.shell,.003)}
  for(const x of [-.5,0,.5])for(const z of [-1,1])w.box(V(x*(a-.06)*.66,h/2,z*(b/2-.007)),[.016,h-.03,.008],tone,skin.shell,.002)
  w.box(V(0,h-.004,0),[a-.004,.010,b-.004],tone.map(v=>v*.92),skin.shell,.003)
  w.dark(.15,w=>w.box(V(0,h/2-.02,0),[a-.05,h-.06,b-.05],[.05,.02,.015],skin.shell,.01))
  return w
}
export function beer(w){
  w.turned([[.001,0],[.029,0],[.0325,.005],[.0325,.135],[.0300,.158],[.0180,.196],[.0135,.215],[.0135,.244],[.0150,.247],[.0150,.257],[.0120,.260],[.001,.260]],[.055,.135,.050],skin.glass,{sides:few(12,18)})
  w.turned([[.0332,.045],[.0333,.047],[.0333,.112],[.0332,.114]],[.78,.72,.55],skin.paint,{sides:few(12,18)})
  return w
}
// A camera with a long lens on a surveyor's tripod. It looks along +z.
export function camera(w,high,tall=1.28){
  const base=high(0,0)
  for(const a of [.35,2.45,4.55]){
    const x=.47*cos(a),z=.47*sin(a),foot=V(x,high(x,z)-.05,z),head=V(.055*cos(a),base+tall-.10,.055*sin(a)),side=V(-sin(a),0,cos(a)).multiplyScalar(.026)
    for(const k of [-1,1])w.tube([head.clone().addScaledVector(side,k),head.clone().lerp(foot,.60).addScaledVector(side,k*.7)],.0095,6,[.70,.47,.15],skin.paint,[1,4])
    w.tube([head.clone().lerp(foot,.44),foot],u=>.012*(1-.4*smooth(u,.9,1)),7,[.64,.42,.13],skin.paint,[1,4])
    w.box(head.clone().lerp(foot,.60),[.07,.030,.045],iron,skin.steel,.005)
  }
  w.turned([[.001,base+tall-.125],[.062,base+tall-.125],[.075,base+tall-.115],[.075,base+tall-.098],[.040,base+tall-.094],[.034,base+tall-.050],[.045,base+tall-.044],[.045,base+tall-.032],[.001,base+tall-.030]],[.20,.21,.21],skin.steel)
  w.within(placed(0,base+tall+.028,0,0,-.03),w=>{
    w.box(V(0,0,0),[.148,.096,.060],[.055,.055,.058],skin.shell,.008);w.box(V(0,-.002,.0012),[.150,.052,.0595],[.085,.080,.076],skin.leather,.007)
    w.box(V(0,.058,-.002),[.056,.034,.046],[.062,.062,.066],skin.shell,.012);w.box(V(-.052,.052,0),[.024,.012,.024],[.30,.30,.30],skin.steel,.004);w.tube([V(.050,.046,0),V(.050,.058,0)],.011,10,[.34,.34,.34],skin.steel)
    const tube=(r,a,b,t=[.050,.050,.054],k=skin.shell)=>w.tube([V(0,0,a),V(0,0,b)],r,few(14,24),t,k,[3,1])
    tube(.032,.028,.060);tube(.036,.060,.100,black,skin.rubber);tube(.034,.100,.150);tube(.040,.150,.196,black,skin.rubber);tube(.043,.196,.206,[.45,.10,.08],skin.enamel)
    w.sheet(1,few(14,24),(u,v)=>{const a=v*TAU,r=.0445+.002*u;return V(r*cos(a),r*sin(a),.206+.048*u)},[.045,.045,.05],skin.shell,{closed:true})
    w.clean(w=>w.dark(.8,w=>w.disc(V(0,0,.204),V(0,0,1),.0385,[0,0,0],skin.lens,few(14,24))))
    w.box(V(0,-.052,.02),[.040,.012,.060],iron,skin.steel,.003)
    w.tube([V(-.072,.030,0),V(-.105,-.05,.02),V(-.090,-.20,.03),V(-.03,-.27,.02),V(.05,-.22,.01),V(.098,-.07,0),V(.073,.030,0)],.0050,5,[.10,.09,.085],skin.leather,[1,14],false)
  })
  return V(0,base+tall+.02,.2)
}
// A builder's lamp. The cable goes to a plug that is in no socket at all.
export function worklight(w,high,tall=.96){
  const base=high(0,0),yellow=[.80,.58,.06]
  for(const [a,b] of [[-1,1],[1,1],[-1,-1],[1,-1]])w.tube([V(a*.045,base+tall-.12,0),V(a*.075,base+.36,b*.020),V(a*.16,base+.03,b*.235),V(a*.22,high(a*.22,b*.31)-.02,b*.31)],.0095,7,yellow,skin.enamel,[1,3])
  for(const z of [-.205,.205])w.tube([V(-.15,base+.075,z),V(.15,base+.075,z)],.0085,7,yellow,skin.enamel,[1,3])
  w.tube([V(-.055,base+tall-.12,0),V(.055,base+tall-.12,0)],.011,8,yellow,skin.enamel)
  w.within(placed(0,base+tall,0,0,.16),w=>{
    w.sheet(3,24,(u,v)=>{const a=v*TAU,n=5,q=(abs(cos(a))**n+abs(sin(a))**n)**(-1/n),k=[.72,.90,1,1][round(u*3)];return V(.150*k*q*cos(a),.112*k*q*sin(a),[-.062,-.052,.018,.034][round(u*3)])},[.075,.075,.080],skin.shell,{closed:true,scale:[4,1]})
    w.box(V(0,0,-.062),[.205,.150,.012],[.07,.07,.075],skin.shell,.006);for(let i=0;i<7;i++)w.box(V(-.084+.028*i,0,-.078),[.006,.142,.026],[.065,.065,.07],skin.shell,.002)
    w.clean(w=>{w.sheet(4,6,(u,v)=>V((v-.5)*.262,(u-.5)*.188,.022+.006*sin(u*PI)*sin(v*PI)),(u,v)=>{const q=exp(-(((v-.5)/.30)**2)-((u-.5)/.30)**2);return [.16+.62*q,.10+.38*q,.045+.13*q]},skin.glow)
      w.tube([V(-.060,0,.012),V(.060,0,.012)],.0045,6,[1.5,.86,.34],skin.glow)})
    for(const x of [-.08,-.027,.027,.08])w.tube([V(x,-.108,.036),V(x,-.09,.052),V(x,.09,.052),V(x,.108,.036)],.0030,5,yellow,skin.enamel,[1,3],false);for(const y of [-.035,.035])w.tube([V(-.145,y,.036),V(-.12,y,.053),V(.12,y,.053),V(.145,y,.036)],.0030,5,yellow,skin.enamel,[1,3],false)
    for(const k of [-1,1])w.tube([V(k*.150,0,-.01),V(k*.172,0,-.012)],.017,9,black,skin.rubber)
    w.tube([V(-.165,0,-.012),V(-.165,-.115,-.014),V(-.05,-.125,-.016),V(.05,-.125,-.016),V(.165,-.115,-.014),V(.165,0,-.012)],.0085,7,yellow,skin.enamel,[1,3],false)
  })
  return V(0,base+tall,.05)
}
export function plug(w){
  w.turned([[.001,0],[.011,0],[.013,.012],[.019,.030],[.0195,.046],[.018,.050],[.001,.050]],[.055,.055,.06],skin.rubber,{sides:14})
  for(const k of [-1,1])w.tube([V(k*.0095,.050,0),V(k*.0095,.069,0)],.0024,7,[.60,.58,.52],skin.steel)
  w.tube([V(0,0,0),V(0,-.03,0),V(.004,-.06,0)],.0060,6,black,skin.rubber,[1,3],false)
  return w
}
// Bands in red and white, drawn as separate pieces so that the edges stay crisp.
export function banded(w,a,b,r,step=.25){
  const l=a.distanceTo(b),n=max(1,round(l/step))
  for(let i=0;i<n;i++)w.tube([a.clone().lerp(b,i/n),a.clone().lerp(b,(i+1)/n)],r,few(7,10),i%2?[.86,.85,.82]:[.70,.075,.06],skin.enamel,[1,step],i===0||i===n-1)
  return w
}

// --- Small wrong things ---------------------------------------------------------------
// Seven times the same one. Where the face should be somebody wiped it flat.
export function plainSnowman(w){
  const parts=[[.135,.165,.88],[.335,.118,.92],[.492,.083,.98]],cols=few(16,26),rows=few(10,16)
  parts.forEach(([h,r,q],i)=>w.sheet(rows,cols,(u,v)=>{
    const a=u*PI,b=v*TAU;let p=V(r*sin(a)*cos(b),-r*q*cos(a),r*sin(a)*sin(b))
    p.multiplyScalar(1+.030*sin(3*b+a*2+i)+.018*sin(5*b-3*a+2*i))
    if(i===2){// He looks up, or he would.
      const c=cos(.42),s=sin(.42);const f=p.z*c+p.y*s,k=smooth(f,r*.50,r*.95);p.addScaledVector(V(0,s,c),-k*(r*.36+.016*smooth(f,r*.80,r)));p.z+=.012
    }
    return p.add(V(0,h,0))
  },[1,1,1],skin.packed,{closed:true,scale:[1,1]}))
  for(const [y,r] of [[.262,.098],[.428,.070]])w.sheet(4,cols,(u,v)=>{const a=v*TAU,t=u*PI,q=r+.014*sin(t)+.004*sin(a*4);return V(q*cos(a),y+.020*cos(t),q*sin(a))},[1,1,1],skin.packed,{closed:true,scale:[1,.2]})
  return w
}
// A dead sapling as thick as a wrist, and it wears nineteen of them.
export function watchTree(w,seed,base){
  const rnd=k=>noise(k*7.31+seed,k*3.17),bark=[.30,.24,.19],stem=t=>V(.05*sin(t*2.1)*t,base+t*2.25,.045*sin(t*3.3+1)*t),r=t=>mix(.036,.013,t)
  w.tube(Array.from({length:9},(_,i)=>stem(i/8)).map((p,i)=>i?p:p.setY(base-.12)),r,few(8,11),bark,skin.wood,[1,5])
  for(let i=0;i<9;i++){const t=.40+.062*i,a=i*2.4,l=.42-.030*i,p=stem(t),d=V(cos(a),.55,sin(a));w.tube([p,p.clone().addScaledVector(d,l*.45).add(V(0,-.02,0)),p.clone().addScaledVector(d,l)],u=>.0085*(1-.75*u),5,bark,skin.wood,[1,2]);const m=p.clone().addScaledVector(d,l*.5);for(const k of [-1,1])w.tube([m,m.clone().add(V(cos(a+k*.8),.45,sin(a+k*.8)).multiplyScalar(l*.32))],u=>.0045*(1-.7*u),4,bark,skin.wood,[1,1])}
  const straps=[[.13,.075,.045],[.055,.052,.052],[.44,.44,.43],[.26,.15,.09],[.58,.49,.26],[.10,.12,.20],[.36,.07,.06]]
  for(let i=0;i<19;i++){
    // One above the other with the same gap, dials on the same line.
    const h=.42+i*.0635,t=h/2.25,c=stem(t),R=r(t)+.0030,s=straps[floor(rnd(i)*6.99)],metal=s[0]>.4&&s[1]>.4,wide=.0085+.0035*rnd(i+40),lady=i%5===3,D=lady?.0125:.0175+.0025*rnd(i+9),turn=.10*(rnd(i+70)-.5)
    w.within(new T.Matrix4().makeTranslation(c.x,c.y,c.z).multiply(new T.Matrix4().makeRotationY(turn)),w=>{
      w.sheet(3,few(14,24),(u,v)=>{const a=v*TAU,k=[-1,-.72,.72,1][round(u*3)],q=R+(abs(k)<.9?.0024:0);return V(q*cos(a),k*wide*(1-.12*max(0,-sin(a))),q*sin(a))},metal?s:s,metal?skin.steel:skin.leather,{closed:true,scale:[.3,.05]})
      w.within(new T.Matrix4().makeTranslation(0,0,R+.0005).multiply(new T.Matrix4().makeRotationX(PI/2)),w=>{
        const gold=i%4===1?[.62,.49,.20]:[.50,.50,.49]
        w.turned([[D*.92,0],[D*1.06,.0015],[D*1.06,.0060],[D*.98,.0078],[D*.90,.0074]],gold,skin.steel,{sides:few(14,24)})
        w.turned([[.0016,0],[.0024,.0005],[.0024,.004],[.001,.0045]].map(([q,y])=>[q,y]),gold,skin.steel,{sides:6,bend:p=>V(D*1.06+p.y,.0038+p.x,p.z)})
      })
      const from=w.count
      w.clean(w=>w.sheet(1,1,(u,v)=>V((v-.5)*D*1.86,(u-.5)*D*1.86,R+.0078),[1,1,1],skin.decal));w.picture('dial'+floor(rnd(i+20)*3.99),from)
    })
  }
  return stem
}

// --- Boards, notes and one funeral ------------------------------------------------------
// A board on a post. It looks along +z; base is the height of the snow under it.
export function board(w,name,[wide,high],{tall=1.25,lean=0,planks=0,roof=false}={}){
  w.within(placed(0,0,0,0,0,lean),w=>{
    const legs=planks?[0]:[-wide*.34,wide*.34],grey=[.34,.28,.22]
    for(const x of legs)w.box(V(x,tall/2-.15,-.040),[planks?.075:.060,tall+.62,planks?.060:.055],grey,skin.wood,.008)
    const from=w.count
    if(planks){
      // Three odd planks. Each has moved a little since they were painted.
      const [px,py,pw,ph]=prints[name]
      for(let i=0;i<planks;i++){
        const h=high/planks,y=tall+high/2-h*(i+.5),dx=.010*sin(i*4.1),dy=.0035*sin(i*2.3),turn=.012*sin(i*5.7+1)
        w.within(placed(dx,y+dy,0,0,0,turn),w=>{
          w.dark(.8,w=>w.box(V(0,0,-.011),[wide,h-.004,.020],grey,skin.wood,.003))
          const at=w.count;w.sheet(1,few(4,8),(u,v)=>V((v-.5)*(wide-.004),(u-.5)*(h-.008),.0024+.0014*sin(v*9+i)),[1,1,1],skin.decal);w.picture(name,at,[0,1-(i+1)/planks,1,1-i/planks])
        })
      }
    }else{
      w.box(V(0,tall,-.008),[wide-.012,high-.012,.012],[.40,.41,.39],skin.steel,.004)
      const at=w.count;w.sheet(2,4,(u,v)=>V((v-.5)*wide,tall+(u-.5)*high,0),[1,1,1],skin.decal);w.picture(name,at)
    }
    const top=tall+high/2
    if(roof){for(const k of [-1,1])w.within(placed(0,top+.085,-.02,0,k*.62),w=>w.box(V(0,0,k*.075),[wide+.16,.016,.185],grey,skin.wood,.004));w.clean(w=>w.lying([V(-wide/2-.05,top+.082,-.02),V(wide/2+.05,top+.082,-.02)],.135,.075,{seed:wide*9}))}
    else w.clean(w=>w.lying([V(-wide/2+.01,top-.004,-.012),V(wide/2-.01,top-.004,-.012)],.026,.040,{seed:wide*7,step:.08}))
  })
  return w
}
// Paper on bark. curl lifts the corners that lost their nail.
export function note(w,bark,name,h,a,wide,{kind=skin.paper,turn=0,curl=[.2,.9,.5,.15],lift=.007,tint=[1,1,1],part}={}){
  const [,,pw,ph]=prints[name],high=wide*ph/pw,flat=bark.r(h,a)
  const corner=(x,y)=>{let c=0;[[-1,1],[1,1],[1,-1],[-1,-1]].forEach(([X,Y],i)=>{const d=hypot((X-2*x)*.5,(Y-2*y)*.5);c+=curl[i]*smooth(.46-d,0,.46)**2});return c}
  const from=wrap(w,bark,h,a,[wide,high],tint,kind,{turn,rows:few(8,12),cols:few(6,10),bend:(x,y)=>lift+.055*wide/.3*corner(x,y)+.0035*sin(x*9+y*5+h*7)*(1-4*x*x)})
  w.picture(name,from,part)
  return {h,a,wide,high,flat}
}
// Leftovers of dozens of papers: corners, strips and staples without anything.
export function tatters(w,bark,h0,h1,a0,reach,count,seed){
  for(let i=0;i<count;i++){
    const q=k=>noise(i*5.31+seed*k,k*7.7+i*1.9),h=mix(h0,h1,q(1)),a=a0+(q(2)-.5)*reach,size=.035+.085*q(3)**2,c=floor(q(4)*7.99),r=floor(q(5)*1.99),x=q(6)*.5,y=q(7)*.5,long=.35+.5*q(8)
    note(w,bark,'scraps',h,a,size,{turn:(q(9)-.5)*.7,curl:[q(10),q(11),1.1*q(12),q(13)].map(v=>v*.5),tint:[1,1,1].map(v=>v*(.72+.28*q(14))),part:[(c+x*.6)/8,(r+y*.6)/2,(c+x*.6+long*.5)/8,(r+y*.6+.4)/2],lift:.005+.0012*(i%5)})
  }
  for(let i=0;i<count*1.6;i++){const q=k=>noise(i*3.77+seed*k,k*4.3+i*2.3),m=bark.frame(mix(h0-.08,h1+.08,q(1)),a0+(q(2)-.5)*reach*1.15,.005),t=(q(3)-.5)*2.4;w.within(m.multiply(new T.Matrix4().makeRotationZ(t)),w=>w.tube([V(-.006,0,-.004),V(-.006,0,.0014),V(.006,0,.0014),V(.006,0,-.004)],.0007,4,[.40,.34,.29],skin.steel,[1,1],false))}
  return w
}
// A cross of two twigs, a ring of stones, half a sardine tin with a sprig in it.
export function carpGrave(w,high){
  const bark=[.29,.205,.145]
  w.sheet(few(8,12),few(18,28),(u,v)=>{const a=v*TAU,r=u,x=.150*r*cos(a),z=.300*r*sin(a);return V(x,high(x,z)+.085*(1-r*r)**.8*(.85+.3*noise(x*17,z*17))-.012,z)},[1,1,1],skin.packed,{closed:true,scale:[.6,.6]})
  for(let i=0;i<13;i++){const a=i/13*TAU+.1*sin(i*5),x=.205*cos(a),z=.355*sin(a),lay=w=>stone(w,V(x,high(x,z)+.018,z),[.036+.010*noise(i,2),.028,.040+.012*noise(i,5)],i*1.9+3,[.42,.41,.39].map(v=>v*(.7+.4*noise(i*2.7,4))));if(i%4)w.clean(lay);else lay(w)}
  const y=high(0,-.33)
  w.tube([V(.006,y-.10,-.345),V(-.004,y+.17,-.338),V(.008,y+.37,-.342)],u=>.0105-.003*u,7,bark,skin.wood,[1,2]);w.tube([V(-.105,y+.245,-.326),V(0,y+.262,-.322),V(.112,y+.250,-.328)],u=>.0085-.002*abs(u-.5),7,bark,skin.wood,[1,2])
  for(let i=0;i<4;i++)w.tube(Array.from({length:9},(_,q)=>{const a=q/8*TAU,k=i%2?1:-1;return V(k*.013*cos(a),y+.262+.013*sin(a)*k+(i-1.5)*.003,-.332+.017*sin(a))}),.0016,4,[.62,.54,.38],skin.cord,[1,6],false)
  // The tag hangs from the crossing.
  const from=w.count;w.sheet(4,3,(u,v)=>V((v-.5)*.098+.004,y+.232-.136*(1-u),-.312+.010*sin(v*3+u*2)),[1,1,1],skin.decal);w.picture('tag',from)
  w.tube([V(.004,y+.219,-.309),V(.006,y+.246,-.316),V(.002,y+.262,-.330)],.0011,4,[.62,.54,.38],skin.cord,[1,6],false)
  w.within(placed(.085,high(.085,-.2)+.030,-.20,.5,.12),w=>{
    w.sheet(3,18,(u,v)=>{const a=v*TAU,n=4,q=(abs(cos(a))**n+abs(sin(a))**n)**(-1/n);return V(.052*q*cos(a),[0,.002,.022,.024][round(u*3)],.034*q*sin(a))},[.55,.54,.50],skin.steel,{closed:true,scale:[2,.3]});w.dark(.5,w=>w.sheet(1,18,(u,v)=>{const a=v*TAU;return V(.050*u*cos(a),.005,.032*u*sin(a))},[.42,.40,.36],skin.steel,{closed:true}))
    for(let i=0;i<3;i++){const a=i*2.1+.4,s=V(.008*cos(a),.006,.006*sin(a)),d=V(cos(a)*.42,1,sin(a)*.42).normalize();w.tube([s,s.clone().addScaledVector(d,.10)],.0018,5,bark,skin.wood);for(let k=0;k<22;k++){const p=s.clone().addScaledVector(d,.018+.0038*k),b=k*2.4+i,q=V(cos(b),.55,sin(b)).normalize();w.tube([p,p.clone().addScaledVector(q,.017-.0003*k)],u=>.0011*(1-.6*u),3,[.075,.17,.085],skin.cloth,[1,1],false)}}
  })
  // A candle that burnt down to the end.
  w.within(placed(-.075,high(-.075,.17)+.055,.17),w=>candle(w))
  return w
}
export function candle(w){
  w.dark(.8,w=>w.turned([[.001,.004],[.026,.004],[.030,.010],[.031,.060],[.0325,.062],[.0300,.063],[.0285,.012]],[.52,.60,.58],skin.glass,{sides:few(12,18)}))
  w.clean(w=>w.dark(.7,w=>w.turned([[.0280,.022],[.018,.017],[.006,.016],[.001,.019]],[.70,.12,.09],skin.shell,{sides:few(12,18)})));w.tube([V(0,.016,0),V(.002,.028,.001)],.0011,4,[.03,.03,.03],skin.cloth)
  return w
}
// A slip of paper that somebody lost. It lies the way it fell.
export function slip(w,name,wide,high){
  const [,,pw,ph]=prints[name],long=wide*ph/pw,from=w.count
  w.clean(w=>w.sheet(few(6,10),few(5,8),(u,v)=>{const x=(v-.5)*wide,z=(.5-u)*long;return V(x,high(x,z)+.020+.020*smooth(u,.70,1)*(.5+v)+.012*smooth(abs(v-.5),.3,.5)*smooth(.35-u,0,.35)+.0016*sin(u*11+v*5),z)},[1,1,1],skin.paper));w.picture(name,from)
  return w
}

// --- The one who listens --------------------------------------------------------------------
const grey=[.47,.50,.49],pale=[.62,.64,.61]
export const eyeAt=V(0,-.232,.118)
// Box, horn and cable on a trunk. a says where on the trunk it looks out.
export function loudspeaker(w,bark,h,a,{turn=0,seed=1}={}){
  const flat=max(bark.r(h+.13,a),bark.r(h-.13,a),bark.r(h,a+.35),bark.r(h,a-.35))-bark.r(h,a)+.004
  for(const y of [.118,-.118]){strap(w,bark,h+y,.028,[.46,.46,.45],skin.steel,{out:.007,tilt:.006});w.within(bark.frame(h+y,a+1.25,.012),w=>w.box(V(0,0,0),[.050,.042,.016],[.40,.40,.39],skin.steel,.004))}
  w.within(bark.frame(h,a,flat),w=>{
    w.dark(.55,w=>w.box(V(0,0,.010),[.196,.35,.012],[.40,.40,.39],skin.steel,.003))
    w.box(V(0,0,.076),[.212,.290,.116],grey,skin.enamel,.013);w.dark(.7,w=>w.box(V(0,0,.136),[.202,.280,.010],[.10,.10,.10],skin.rubber,.003));w.box(V(0,0,.148),[.228,.306,.020],pale,skin.enamel,.007)
    for(const x of [-1,1])for(const y of [-1,1])w.within(placed(x*.096,y*.135,.157,0,PI/2),w=>w.turned([[.0075,0],[.0075,.003],[.005,.005],[.001,.005]],steel,skin.steel,{sides:8}))
    // Slots to hear through.
    for(let i=0;i<5;i++)w.dark(.3,w=>w.box(V(0,.075-.016*i,.1586),[.105,.0055,.0015],[.03,.03,.03],skin.rubber,.0005))
    // Little roof of sheet metal, and what has settled on it.
    w.within(placed(0,.172,.090,0,.20),w=>w.box(V(0,0,0),[.262,.005,.205],pale,skin.enamel,.002))
    w.lying([V(-.118,.180,.082),V(.118,.180,.082)],.088,.075,{seed:seed*1.7,step:.05})
    // Bracket and horn.
    w.box(V(0,.250,.052),[.044,.165,.012],[.42,.42,.41],skin.steel,.003);w.box(V(0,.325,.075),[.036,.012,.060],[.42,.42,.41],skin.steel,.003)
    w.within(placed(0,.352,.085,turn,PI/2+.13),w=>{
      const flare=t=>.030+.124*t**2.3,rows=few(9,14),cols=few(18,32)
      w.turned([[.001,-.128],[.046,-.128],[.053,-.120],[.053,-.040],[.046,-.030],[.030,-.018]],grey,skin.enamel)
      w.sheet(rows,cols,(u,v)=>{const b=v*TAU,r=flare(u)+(u>.93?.006*sin((u-.93)/.07*PI):0);return V(r*cos(b),-.018+.262*u,-r*sin(b))},pale,skin.enamel,{closed:true,scale:[3,1]})
      w.dark(p=>.10+.62*smooth(p.y,.02,.24),w=>w.clean(w=>{
        w.sheet(rows,cols,(u,v)=>{const b=v*TAU,r=flare(u)-.004;return V(r*cos(b),-.018+.262*u,-r*sin(b))},[.44,.46,.45],skin.enamel,{closed:true,scale:[3,1]})
        w.turned([[.052,.070],[.054,.076],[.046,.120],[.030,.158],[.012,.176],[.001,.179]],[.40,.42,.41],skin.enamel)
      }))
      for(let i=0;i<3;i++){const b=i/3*TAU+.5;w.dark(.4,w=>w.tube([V(.045*cos(b),.082,.045*sin(b)),V(.078*cos(b),.150,.078*sin(b))],.0035,5,[.38,.40,.39],skin.enamel))}
    })
    const f=turn,s=sin(f),c=cos(f)
    w.lying(Array.from({length:5},(_,i)=>{const t=.35+.60*i/4,z=.085-.005+.25*t;return V(s*(.25*t),.352-.13*(.25*t)+.030+.124*t**2.3-.010,z*1+(c-1)*.25*t)}),.052,.050,{seed:seed*3.1,step:.05})
    // The neck on which the eye turns.
    w.within(placed(0,-.146,.118),w=>w.turned([[.040,.002],[.040,-.012],[.030,-.018],[.024,-.036],[.030,-.040],[.030,-.046],[.001,-.047]],[.20,.21,.21],skin.enamel))
  })
  // Cable down the bark in clips, the last metre in a steel pipe.
  const pts=[],way=k=>a+.42+.10*sin(k*2.2+seed)+.16*smooth(k,.5,2.2)
  const from=V(.055,-.146,.075).applyMatrix4(bark.frame(h,a,flat));pts.push(from,from.clone().add(V(0,-.055,0)))
  for(let k=h-.33;k>1.05;k-=.34)pts.push(bark.on(k,way(h-k),.013+.006*sin(k*9+seed)))
  const foot=way(h-1.0);pts.push(bark.on(1.02,foot,.017),bark.on(.90,foot,.019))
  w.tube(pts,.0078,few(5,7),[.030,.030,.032],skin.rubber,[1,12],false)
  w.tube([bark.on(1.02,foot,.018),bark.on(.68,foot,.020),bark.on(.34,foot,.022),bark.on(.02,foot,.030),bark.on(-.02,foot,.10)],.0135,few(6,9),[.42,.42,.41],skin.steel,[1,6],false)
  for(const k of [.86,.45,...Array.from({length:3},(_,i)=>mix(1.35,h-.45,i/2))])w.within(bark.frame(k,k<1.02?foot:way(h-k),.002),w=>{const r=k<1.02?.0185:.012;w.sheet(6,1,(u,v)=>{const q=u*PI;return V(-r*1.25*cos(q),(v-.5)*.018,.004+r*1.7*sin(q))},steel,skin.steel);for(const s of [-1,1])w.box(V(s*r*1.75,0,.002),[r*1.2,.018,.003],steel,skin.steel,.0008)})
  return {frame:bark.frame(h,a,flat)}
}
// The part that turns: a ball with a tube, and glass in the tube.
export function eyeball(){
  const w=new Relics()
  w.ball(V(0,0,0),.052,[.16,.165,.17],skin.enamel,1,few(8,12),few(12,20))
  w.within(placed(0,0,0,0,PI/2),w=>{w.turned([[.036,.030],[.038,.046],[.038,.066],[.041,.068],[.041,.076],[.036,.078]],[.11,.112,.118],skin.enamel);w.dark(.35,w=>w.turned([[.036,.077],[.0345,.058]],[.05,.05,.055],skin.enamel))})
  w.sheet(1,8,(u,v)=>{const a=PI*(.18+.64*v);return V(.0425*cos(a),.0425*sin(a),.066+.040*u)},[.11,.112,.118],skin.enamel)
  w.clean(w=>w.disc(V(0,0,.0595),V(0,0,1),.0345,[1,0,0],skin.lens,few(16,26)))
  return w.geometry()
}
