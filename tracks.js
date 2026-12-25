import * as T from './vendor/three.module.min.js'
import {pathDist,random,radius,loopRadius,trail,cross,clearing} from './ecology.js'
import {mobile} from './mobile.js'

const {sin,cos,floor,ceil,hypot,max,min,abs,round,PI}=Math
const clamp=(v,l,h)=>max(l,min(h,v))
const smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const fract=v=>v-floor(v)

// Every step in the snow stays for the whole expedition. Three maps carry it.
// The coarse one covers the forest at 3 cm per texel: 64 is untouched, below
// is the raised rim, above is pressed snow. Around the player the graphics
// card presses every print once more, in 9 mm for the next few metres and in
// 2 mm before his feet, where the pattern of a sole has to be legible.
export const span=120,level=64
const deepest=.15
const near={span:18,size:mobile?1024:2048},fine={span:4.5,size:mobile?1024:2048}

export const trackShader=`
  uniform sampler2D trackMap,trackNear,trackFine;
  uniform vec2 nearAt,fineAt;
  uniform float trackTexel;
  // Depth in metres. Pushed up snow is negative.
  float whole(vec2 q){return (texture2D(trackMap,q/${span}.+.5).r-${(level/255).toFixed(5)})*${(deepest*255/(255-level)).toFixed(5)};}
  float within(vec2 q,vec2 at,float reach){vec2 a=abs(q-at);return 1.-smoothstep(reach*.83,reach*.95,max(a.x,a.y));}
  // For vertices: blurred to the spacing of the grid.
  float pressed(vec2 q){
    float w=within(q,nearAt,${near.span/2}.),h=w<1.?whole(q):0.;
    return w>0.?mix(h,textureLod(trackNear,q/${near.span.toFixed(1)},${mobile?'1.2':'2.2'}).r,w):h;
  }
  float pressedFine(vec2 q){
    float w=within(q,fineAt,${fine.span/2}),h=w<1.?pressed(q):0.;
    return w>0.?mix(h,textureLod(trackFine,q/${fine.span.toFixed(1)},${mobile?'2.2':'2.0'}).r,w):h;
  }`
// How a pixel of the ground reads the prints.
export const printShader=`
  vec2 pixelX,pixelY;
  float nearShare,fineShare,touched=0.;
  float relief(vec2 q){
    float h=0.;
    if(fineShare<1.){
      if(nearShare<1.)h=whole(q);
      if(nearShare>0.)h=mix(h,textureGrad(trackNear,q/${near.span.toFixed(1)},pixelX/${near.span.toFixed(1)},pixelY/${near.span.toFixed(1)}).r,nearShare);
    }
    if(fineShare>0.)h=mix(h,textureGrad(trackFine,q/${fine.span.toFixed(1)},pixelX/${fine.span.toFixed(1)},pixelY/${fine.span.toFixed(1)}).r,fineShare);
    return h;
  }
  // Slope in xy, depth and how far this point lies below its surroundings.
  vec4 footprint(vec2 q,float dist){
    pixelX=dFdx(q);pixelY=dFdy(q);
    nearShare=within(q,nearAt,${near.span/2}.);fineShare=within(q,fineAt,${fine.span/2});
    float detail=1.-smoothstep(9.,24.,dist);
    if(detail<=0.)return vec4(0.);
    float e=mix(mix(trackTexel*mix(.75,2.2,smoothstep(3.,14.,dist)),${(near.span/near.size*1.05).toFixed(5)},nearShare),${(fine.span/fine.size*1.05).toFixed(5)},fineShare);
    e=max(e,.45*max(length(pixelX),length(pixelY)));
    float h=relief(q);
    vec2 slope=vec2(relief(q+vec2(e,0.))-relief(q-vec2(e,0.)),relief(q+vec2(0.,e))-relief(q-vec2(0.,e)))/(2.*e);
    slope*=inversesqrt(1.+mix(1.6,.10,nearShare)*dot(slope,slope));
    float around=nearShare>0.?mix(textureLod(trackNear,q/${near.span.toFixed(1)},${mobile?'2.':'3.'}).r,textureLod(trackFine,q/${fine.span.toFixed(1)},${mobile?'4.':'5.'}).r,fineShare):h*.5;
    touched=(abs(h)+abs(around))*detail;
    // Ribs of a sole stay readable in the shade: light reaches them less.
    float rib=fineShare>0.?clamp((h-textureLod(trackFine,q/${fine.span.toFixed(1)},${mobile?'2.':'3.'}).r)/.0075,-.6,1.)*fineShare:0.;
    return vec4(slope*detail*mix(1.25,1.,nearShare),h*detail,clamp((h-.42*around)/.085+.34*rib,0.,1.2)*detail);
  }
  // The low sun throws the edge of a print across its floor. Follow the ray
  // over the pressed snow; n is the slope of the untouched surface.
  float inPrint(vec2 q,float h,vec3 n,vec3 sun){
    float flatness=length(sun.xz);
    vec2 way=sun.xz/flatness;
    float rise=max(.10,sun.y/flatness+dot(n.xz,way)/n.y),far=min(.36,(h+.016)/rise),lit=1.;
    if(far<.004)return 1.;
    for(int i=0;i<${mobile?6:11};i++){
      float t=far*(float(i)+.6)/${mobile?'6.':'11.'};
      float over=h-t*rise-relief(q+way*t);
      lit=min(lit,1.-smoothstep(-.0012-.006*t,.0016+.050*t,over));
    }
    return lit;
  }`

// Signed shapes for the coarse map, in metres and in the frame of the step.
const soles={
  boot:(u,v)=>max(ellipse(u,v-.075,.056,.086),ellipse(u*1.12,v+.098,.043,.055),bar(u,v+.02,.034,.09)),
  shoe:(u,v)=>max(ellipse(u,v-.066,.048,.076),ellipse(u*1.1,v+.088,.036,.046),bar(u,v+.02,.027,.08)),
  small:(u,v)=>max(ellipse(u,v-.046,.037,.056),ellipse(u,v+.062,.029,.036),bar(u,v+.01,.022,.056)),
  paw:(u,v)=>ellipse(u,v,.034,.040),
  hoof:(u,v)=>ellipse(u,v,.026,.036),
  boar:(u,v)=>ellipse(u,v+.006,.036,.048),
  hare:(u,v)=>ellipse(u,v,.024,.052),
  drag:(u,v)=>ellipse(u,v,.30,.20)*(.62+.38*sin(u*71)),
  sit:(u,v)=>ellipse(u,v,.24,.27),
  roll:(u,v)=>ellipse(u,v,.27,.16)*(.86+.14*sin(u*43+v*19)),
  ball:(u,v)=>ellipse(u,v,.050,.050),
  knee:(u,v)=>ellipse(u,v,.062,.095),
  star:(u,v)=>ellipse(u,v,.120,.120),
  tyre:(u,v)=>min(1-abs(u)/.106,1.7*(1-abs(v)/.150))
}
soles.gumboot=soles.boot;soles.run=soles.shoe
function ellipse(u,v,a,b){return 1-hypot(u/a,v/b)}
function bar(u,v,a,b){return .55*min(1-abs(u)/a,1-abs(v)/b)}
// Number in the shader below, half of the square a print needs, and how deep
// it goes compared with the boot of a grown man.
const kinds={
  gumboot:[0,.33,1],boot:[1,.33,1],shoe:[2,.30,.96],run:[3,.31,.98],small:[4,.25,.84],
  paw:[5,.12,.62],hoof:[6,.145,.80],boar:[7,.16,.86],hare:[8,.13,.46],
  drag:[9,.42,.62],sit:[10,.46,1],roll:[11,.40,.82],ball:[12,.15,.55],knee:[13,.23,.86],star:[14,.20,1],tyre:[15,.19,1]
}

const pressing=`
  precision highp float;
  varying vec2 place,edge;
  varying vec4 how;
  uniform float texel;
  float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float lumps(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
  }
  float clumps(vec2 p){return .55*lumps(p)+.30*lumps(p*2.13+7.1)+.15*lumps(p*4.4+3.7);}
  // Distance to an ellipse, good enough close to its edge.
  float oval(vec2 p,vec2 r){p+=1e-5;float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/b;}
  float slab(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
  float join(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
  mat2 spin(float a){float s=sin(a),c=cos(a);return mat2(c,-s,s,c);}
  float inked(float d){return 1.-smoothstep(-.0007-.5*texel,.0012+.5*texel,d);}
  // 1 in the gaps between the ribs of a sole.
  float gaps(float x,float period,float width){
    float k=abs(fract(x/period)-.5)*period,soft=max(.0009,.55*texel);
    return 1.-smoothstep(.5*width-soft,.5*width+soft,k);
  }
  // The outline of a shoe 30 cm long: x to the outer side, y to the toe.
  float last(vec2 p,float slim){
    p.x+=.011*smoothstep(.01,.15,p.y)-.003*smoothstep(-.02,-.13,p.y);
    p.x/=slim;
    float ball=join(oval(p-vec2(.001,.064),vec2(.0535,.082)),oval(p-vec2(.002,.110),vec2(.040,.041)),.028);
    float heel=join(oval(p-vec2(0.,-.109),vec2(.0375,.042)),slab(p-vec2(.003,-.045),vec2(.0265,.078),.02),.030);
    return join(ball,heel,.034);
  }
  void main(){
    float depth=how.x,seed=how.y,kind=how.w;
    vec2 p=vec2(how.z<0.?-place.x:place.x,place.y),s=place+(kind>13.5?0.:seed*37.);
    // No edge in snow is a clean line.
    float rag=(clumps(s*58.)-.5)*.0090+(lumps(s*170.)-.5)*.0016;
    float d=1.,lug=1.,lift=0.,tread=.006,lean=.004+.11*depth,scuff=0.,push=.011,ahead=0.,clean=1.;
    if(kind>14.5){
      // A tyre leaves a trough without ends. Its blocks repeat every 24 mm, so
      // that they carry on from one stamp to the next.
      float x=abs(p.x),slant=p.y+.42*x;
      d=x-.1025+.010*(lumps(vec2(s.y*31.,9.))-.5);
      float gap=max(gaps(slant,.024,.0078),max(1.-smoothstep(.0028,.0040+.5*texel,abs(x-.033)),1.-smoothstep(.0024,.0036+.5*texel,x)));
      gap=max(gap,.55*gaps(slant+.0016*sin(x*420.),.006,.0014)*(1.-smoothstep(.0020,.0045,texel)));
      lug=1.-gap;tread=min(.0085,depth*.22);lean=.007+.16*depth;push=.013;
    }else if(kind<4.5){
      float size=kind<.5?1.:kind<1.5?.985:kind<2.5?.86:kind<3.5?.95:.70;
      vec2 q=p/size;
      d=last(q,kind<1.5?1.:kind<2.5?.90:kind<3.5?.93:1.04)*size;
      float in_=-d,heel=1.-smoothstep(-.066,-.061,q.y),ball=smoothstep(-.015,-.009,q.y),gap=0.;
      lift=(1.-heel)*(1.-ball);
      if(kind<.5){
        // Old rubber boots: chevrons, bars under the heel, a worn oval badge.
        gap=gaps(q.y-.44*abs(q.x),.0178,.0064)*ball+gaps(q.y,.0150,.0052)*heel;
        gap=max(gap,(1.-smoothstep(.0008,.0016+.5*texel,abs(oval(q-vec2(.002,-.038),vec2(.0165,.0110)))))*lift);
        gap*=smoothstep(.0048,.0066,in_);
      }else if(kind<1.5){
        // Walking boots: blocks along the edge and lozenges in the middle.
        vec2 c=q.y>-.03?vec2(0.,.058):vec2(0.,-.108),r=spin(.785)*q;
        float edge=1.-smoothstep(.0152,.0166,in_);
        gap=mix(max(gaps(r.x,.0200,.0070),gaps(r.y,.0200,.0070)),gaps(atan(q.x-c.x,(q.y-c.y)*.72)*.056,.0196,.0064),edge);
        gap=max(gap,smoothstep(.0148,.0160,in_)*(1.-smoothstep(.0204,.0216,in_)));
      }else if(kind<2.5){
        gap=gaps(q.y+.0032*sin(q.x*330.),.0114,.0042)*smoothstep(.0042,.0060,in_);
      }else if(kind<3.5){
        // Running shoes: studs and three creases where the foot bends.
        vec2 g=q/.0130,a=mod(g,vec2(1.,1.732))-vec2(.5,.866),b=mod(g+vec2(.5,.866),vec2(1.,1.732))-vec2(.5,.866);
        gap=smoothstep(.09,.15,min(dot(a,a),dot(b,b)));
        vec3 bend=(vec3(q.y)-vec3(.022,.054,.086)-.22*q.x)/.0021;
        gap=max(gap,dot(exp(-bend*bend),vec3(1.)));
      }else{
        // A small boy: zigzags in front and a star under the heel.
        gap=gaps(q.y+.9*abs(fract(q.x/.020)-.5)*.020,.0165,.0062)*ball;
        vec2 h=q-vec2(0.,-.106);
        gap=max(gap,heel*(1.-smoothstep(.0010,.0020+.5*texel,abs(length(h)-.0150-.0062*cos(5.*atan(h.x,h.y))))));
        gap*=smoothstep(.0050,.0070,in_);
      }
      lug=1.-min(1.,gap);tread=min(.0078,depth*.25);ahead=.9;
      // The foot slides in from behind and drags its toe out again.
      float loose=max(0.,depth-.045);
      float toe=smoothstep(.09,.14,p.y)*(1.-smoothstep(.15,.30,p.y))*(1.-smoothstep(-.011,.013,abs(p.x+.008)-.041*(1.-.72*smoothstep(.13,.30,p.y))+1.4*rag));
      float back=smoothstep(-.28,-.16,p.y)*(1.-smoothstep(-.14,-.10,p.y))*(1.-smoothstep(-.010,.012,abs(p.x)-.032*(1.-.4*smoothstep(-.15,-.28,p.y))+1.4*rag));
      scuff=loose*max(.66*toe,.52*back)*size;
    }else if(kind<5.5){
      // The leg makes a hole and the pads and claws press its floor.
      vec2 q=vec2(abs(p.x),p.y);
      float pad=join(oval(p-vec2(0.,-.010),vec2(.0150,.0120)),oval(q-vec2(.0105,-.0175),vec2(.0085,.0078)),.008);
      float toes=min(oval(spin(.10)*(q-vec2(.0084,.0190)),vec2(.0071,.0108)),oval(spin(.42)*(q-vec2(.0225,.0060)),vec2(.0067,.0100)));
      float claws=min(oval(q-vec2(.0092,.0345),vec2(.0017,.0040)),oval(q-vec2(.0280,.0190),vec2(.0017,.0036)));
      lug=inked(min(min(pad,toes),claws));
      d=oval(p-vec2(0.,.004),vec2(.033,.041));tread=min(.013,depth*.45);lean=.005+.17*depth;push=.007;
    }else if(kind<6.5){
      float taper=1.-.55*smoothstep(-.005,.032,p.y);
      lug=inked(oval(vec2((abs(p.x)-.0102-.0020*smoothstep(0.,.03,p.y))/taper,p.y),vec2(.0086,.0275)));
      d=oval(p,vec2(.023,.034));tread=min(.014,depth*.5);lean=.004+.16*depth;push=.006;
      scuff=max(0.,depth-.035)*.62*smoothstep(.015,.035,p.y)*(1.-smoothstep(.04,.105,p.y))*(1.-smoothstep(-.004,.007,abs(p.x)-.011+rag));
    }else if(kind<7.5){
      float taper=1.-.32*smoothstep(0.,.034,p.y);
      vec2 q=vec2(abs(p.x),p.y);
      lug=inked(min(oval(vec2((q.x-.0145)/taper,p.y-.003),vec2(.0122,.0300)),oval(spin(.5)*(q-vec2(.0270,-.0400)),vec2(.0052,.0085))));
      d=oval(p-vec2(0.,-.006),vec2(.035,.049));tread=min(.015,depth*.45);lean=.005+.16*depth;push=.008;
    }else if(kind<8.5){
      // A furry foot leaves no pads.
      d=oval(p,vec2(.0200,.0520));lug=.4+.6*lumps(vec2(p.x*420.,p.y*95.)+seed);tread=.006;lean=.006+.15*depth;push=.006;
    }else if(kind<9.5){
      d=oval(p,vec2(.27,.21))+(lumps(vec2(p.x*38.+seed*9.,p.y*4.))-.5)*.10;
      lug=.5*lumps(vec2(p.x*46.+seed*7.,p.y*3.))+.5*lumps(vec2(p.x*150.,p.y*7.+seed));tread=depth*.75;lean=.05;push=.008;
    }else if(kind<10.5){
      vec2 q=vec2(abs(p.x),p.y);
      d=join(oval(q-vec2(.085,-.03),vec2(.115,.145)),oval(q-vec2(.085,.16),vec2(.070,.13)),.05);
      lug=.5+.5*lumps(vec2(p.x*22.,p.y*60.)+seed);tread=.014;lean=.02+.10*depth;push=.015;
    }else if(kind<11.5){
      d=oval(p,vec2(.26,.17));lug=.55*lumps(p*26.+seed*5.)+.45*lumps(p*70.);tread=depth*.45;lift=min(1.,p.x*p.x/.0676);lean=.05;push=.013;
    }else if(kind<12.5){
      d=length(p)-.036;lug=.5*lumps(s*90.)+.5*lumps(s*210.);tread=depth*.4;lean=.018;push=.012;ahead=.5;
    }else if(kind<13.5){
      d=oval(p,vec2(.058,.092));lug=.45+.55*lumps(vec2(p.x*60.,p.y*24.)+seed);tread=.008;lean=.008+.12*depth;push=.012;
    }else{
      // A round plate and three ribs. Pressed straight down, lifted straight up.
      float a=mod(atan(p.x,p.y)+1.0471976,2.0943951)-1.0471976,r=length(p);
      d=r-.118;lug=inked(min(slab(vec2(r*sin(a),r*cos(a)-.049),vec2(.0062,.052),.004),abs(r-.0165)-.0045));
      tread=min(.015,depth*.3);lean=.003+.03*depth;push=.007;rag*=.12;clean=.25;
    }
    // Some ribs crumble, and none can be told apart in the coarser map.
    if(clean>.5)lug=mix(lug,1.,.85*smoothstep(.60,.74,clumps(s*36.+11.)));
    if(kind<4.5)lug=mix(lug,.7,smoothstep(.0045,.0095,texel));
    float wall=smoothstep(-.0025-.5*texel,lean+.5*texel,d+rag*(.7+3.2*depth));
    float ground=depth-(1.-lug)*tread-lift*min(.017,depth*.42)-(lumps(s*310.)-.5)*.0014;
    // Snow falls back into the hole from its edge.
    ground-=smoothstep(.58,.76,clumps(s*88.+3.))*smoothstep(-.030,.002,d)*(.0015+.085*depth)*clean;
    // A print replaces what was there before, its leaning walls only blend in.
    float share=1.-wall,trail=smoothstep(.0015,.008,scuff);
    float value=share*ground+(1.-share)*trail*scuff;
    share+=(1.-share)*trail;
    // What was pressed out of the hole lies around it, most of it ahead.
    float wide=kind>4.5&&kind<8.5?.0075:.011,far=max(abs(edge.x),abs(edge.y));
    float out_=max(0.,d+rag-.75*lean),load=min(1.,depth/.06)*(1.-smoothstep(.70,.98,far));
    float rim=push*load*(out_/wide)*exp(1.-out_/wide)*(.30+1.35*clumps(s*42.+5.))*(1.+ahead*smoothstep(.04,.16,p.y));
    float clods=smoothstep(.65,.79,clumps(s*58.+9.))*exp(-out_/(3.8*wide))*.77*wide*load*step(1e-5,out_);
    value-=(1.-share)*(rim+clods);
    share+=(1.-share)*min(.4,rim/.03);
    // The next piece of the same tyre track takes over.
    if(kind>14.5){float on=1.-smoothstep(.115,.165,abs(p.y));value*=on;share*=on;}
    gl_FragColor=vec4(value,0.,0.,share);
  }`

// Prints in the order in which they were made, and where to look for them.
export function printBook(cap=65536){
  const data=new Float32Array(cap*8),cells=new Map(),key=(x,z)=>floor(x)+4096*floor(z)
  let count=0
  return {
    data,get count(){return count},
    add(x,z,angle,kind,depth,side=1){
      const [number,reach]=kinds[kind],n=count++,i=n%cap*8
      if(n>=cap){const old=cells.get(key(data[i],data[i+1]));if(old?.[0]===n-cap)old.shift()}
      data.set([x,z,angle,number,depth,fract(sin(x*12.9898+z*78.233)*43758.5453),side<0?-1:1,reach],i)
      const k=key(x,z),list=cells.get(k)
      if(!list)cells.set(k,[n])
      else{list.push(n);if(list.length>64)list.shift()}   // Older ones lie below these.
      return n
    },
    // Everything that reaches into a rectangle, oldest first.
    find(x0,z0,x1,z1){
      const list=[]
      for(let j=floor(z0-.5);j<=floor(z1+.5);j++)for(let i=floor(x0-.5);i<=floor(x1+.5);i++){
        const cell=cells.get(i+4096*j)
        if(cell)for(const n of cell){
          const o=n%cap*8,x=data[o],z=data[o+1],r=data[o+7]*1.42
          if(x+r>x0&&x-r<x1&&z+r>z0&&z-r<z1)list.push(n)
        }
      }
      return list.sort((a,b)=>a-b)
    },
    at:n=>n%cap*8
  }
}

// A square of snow that travels with the player. Its texture wraps around, so
// only the strips that come into view have to be pressed again.
function travelling(renderer,book,{span,size}){
  const target=new T.WebGLRenderTarget(size,size,{format:T.RedFormat,type:T.HalfFloatType,depthBuffer:false,generateMipmaps:false,
    wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,anisotropy:mobile?4:8})
  target.scissorTest=true
  const at=new T.Vector2(1e6,1e6),step=span/16,half=span/2,batch=1024
  const g=new T.InstancedBufferGeometry(),where=new T.InstancedBufferAttribute(new Float32Array(4*batch),4),how=new T.InstancedBufferAttribute(new Float32Array(4*batch),4)
  where.setUsage(T.DynamicDrawUsage);how.setUsage(T.DynamicDrawUsage)
  g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3])
  g.setAttribute('where',where);g.setAttribute('trace',how)
  const tile={value:new T.Vector3()}
  const material=new T.ShaderMaterial({uniforms:{tile,texel:{value:span/size}},depthTest:false,depthWrite:false,transparent:true,side:T.DoubleSide,
    blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    vertexShader:`
      attribute vec4 where,trace;
      uniform vec3 tile;
      varying vec2 place,edge;
      varying vec4 how;
      void main(){
        edge=position.xy;place=position.xy*abs(trace.w);how=vec4(trace.xy,trace.z,where.w);
        float s=sin(where.z),c=cos(where.z);
        vec2 q=where.xy+vec2(place.x*c+place.y*s,place.y*c-place.x*s);
        gl_Position=vec4((q-tile.xy)/tile.z*2.-1.,0.,1.);
      }`,fragmentShader:pressing})
  const mesh=new T.Mesh(g,material);mesh.frustumCulled=false
  const scene=new T.Scene(),camera=new T.Camera();scene.add(mesh)
  const gl=renderer.getContext()
  let stale=false
  // Press the listed prints into a rectangle of the forest.
  function press(x0,z0,x1,z1,list,clean){
    const groups=max(1,ceil(list.length/batch))
    for(let k=0;k<groups;k++){
      const n=min(batch,list.length-k*batch)
      for(let i=0;i<n;i++){
        const o=book.at(list[k*batch+i]),d=book.data
        where.array.set(d.subarray(o,o+4),4*i);how.array.set(d.subarray(o+4,o+8),4*i)
      }
      g.instanceCount=n
      if(n>0)for(const a of [where,how]){a.clearUpdateRanges();a.addUpdateRange(0,4*n);a.needsUpdate=true}
      for(let j=floor(z0/span);j*span<z1-1e-6;j++)for(let i=floor(x0/span);i*span<x1-1e-6;i++){
        const a=round((max(x0,i*span)-i*span)/span*size),b=round((min(x1,(i+1)*span)-i*span)/span*size)
        const c=round((max(z0,j*span)-j*span)/span*size),e=round((min(z1,(j+1)*span)-j*span)/span*size)
        if(b<=a||e<=c)continue
        target.scissor.set(a,c,b-a,e-c);tile.value.set(i*span,j*span,span)
        renderer.setRenderTarget(target)
        if(clean&&!k)renderer.clear(true,false,false)
        if(n>0)renderer.render(scene,camera)
      }
    }
    stale=true
  }
  return {
    at,texture:target.texture,
    // Bring the square to a new place.
    follow(x,z){
      const X=round(x/step)*step,Z=round(z/step)*step,dx=X-at.x,dz=Z-at.y
      if(!dx&&!dz)return
      at.set(X,Z)
      const x0=X-half,x1=X+half,z0=Z-half,z1=Z+half
      const strip=(a,b,c,d)=>press(a,b,c,d,book.find(a,b,c,d),true)
      if(abs(dx)>=span||abs(dz)>=span){strip(x0,z0,x1,z1);return}
      if(dx>0)strip(x1-dx,z0,x1,z1);else if(dx<0)strip(x0,z0,x0-dx,z1)
      const a=dx<0?x0-dx:x0,c=dx>0?x1-dx:x1
      if(dz>0)strip(a,z1-dz,c,z1);else if(dz<0)strip(a,z0,c,z0-dz)
    },
    // Prints that have just been made.
    add(from,to){
      const list=[]
      for(let n=from;n<to;n++){
        const o=book.at(n),d=book.data,r=d[o+7]*1.42
        if(abs(d[o]-at.x)<half+r&&abs(d[o+1]-at.y)<half+r)list.push(n)
      }
      if(list.length)press(at.x-half,at.y-half,at.x+half,at.y+half,list,false)
    },
    finish(){
      if(!stale)return
      stale=false
      renderer.state.bindTexture(gl.TEXTURE_2D,renderer.properties.get(target.texture).__webglTexture)
      gl.generateMipmap(gl.TEXTURE_2D)
    },
    dispose(){target.dispose();g.dispose();material.dispose()}
  }
}

export function trackMap(renderer,world,sink=()=>.09,size=mobile?2048:4096){
  const data=new Uint8Array(size*size).fill(level),per=size/span,book=printBook()
  const map=new T.DataTexture(data,size,size,T.RedFormat)
  map.minFilter=map.magFilter=T.LinearFilter;map.unpackAlignment=1;map.needsUpdate=true
  const dirty=[]
  let ready=false,made=0
  // side: 1 for a left foot, -1 for a right one.
  function stamp(x,z,angle,kind='boot',depth=1,side=1){
    const [,,weight]=kinds[kind],deep=sink(x,z)*depth*weight
    book.add(x,z,angle,kind,deep,side)
    const r=min(kinds[kind][1],kind==='drag'||kind==='sit'||kind==='roll'?.42:.23),shape=soles[kind],s=sin(angle),c=cos(angle),k_=min(1,deep/deepest)
    const cx=(x+span/2)*per,cz=(z+span/2)*per,R=ceil(r*per)+1
    const i0=max(0,floor(cx-R)),i1=min(size-1,ceil(cx+R)),j0=max(0,floor(cz-R)),j1=min(size-1,ceil(cz+R))
    if(i1<=i0||j1<=j0)return
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const dx=(i+.5-cx)/per,dz=(j+.5-cz)/per
      // Forward is (sin, cos), matching the heading of the figures.
      const v=dx*s+dz*c,u=dx*c-dz*s
      const q=shape(u,v),k=j*size+i
      if(q>0){
        const press=level+(255-level)*k_*(.42+.58*smooth(q,0,.42))
        if(press>data[k])data[k]=press
      }else if(q>-.55&&data[k]<=level){
        // Displaced snow piles up around the sole.
        const rim=level-round(level*.55*k_*(1-abs(q+.22)/.33))
        if(rim<data[k])data[k]=max(0,rim)
      }
    }
    if(ready)dirty.push([i0,j0,i1+1,j1+1])
  }
  seasonTracks(world,stamp)
  const gl=renderer.getContext()
  const sharp=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
  const maps=sharp?[travelling(renderer,book,near),travelling(renderer,book,fine)]:[]
  const nowhere=new T.Vector2(1e6,1e6)
  // Upload only the touched rectangles, straight from the shared array. Three
  // would copy the picture that is already on the graphics card onto itself.
  function upload(){
    renderer.state.bindTexture(gl.TEXTURE_2D,renderer.properties.get(map).__webglTexture)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.pixelStorei(gl.UNPACK_ROW_LENGTH,size)
    for(const [a,b,c,d] of dirty.splice(0,40)){
      gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,a);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,b)
      gl.texSubImage2D(gl.TEXTURE_2D,0,a,b,c-a,d-b,gl.RED,gl.UNSIGNED_BYTE,data)
    }
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0);gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,0);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,0)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,4)
  }
  const colour=new T.Color()
  return {
    book,uniforms:{trackMap:{value:map},trackTexel:{value:span/size},
      trackNear:{value:maps[0]?.texture||map},trackFine:{value:maps[1]?.texture||map},
      nearAt:{value:maps[0]?.at||nowhere},fineAt:{value:maps[1]?.at||nowhere}},
    stamp,
    // Keep the maps up to date with where he stands and where he looks.
    follow({x,z,yaw=0}){
      if(!ready){renderer.initTexture(map);ready=true;dirty.length=0}
      else if(dirty.length)upload()
      if(!maps.length)return
      const before=renderer.getRenderTarget(),clear=renderer.autoClear,alpha=renderer.getClearAlpha();renderer.getClearColor(colour)
      renderer.autoClear=false;renderer.setClearColor(0,0)
      // Add the new prints to the old squares first, then move the squares.
      if(made)for(const m of maps)m.add(made,book.count)
      made=book.count
      maps[0].follow(x,z);maps[1].follow(x+sin(yaw)*.95,z-cos(yaw)*.95)
      for(const m of maps)m.finish()
      renderer.setRenderTarget(before);renderer.autoClear=clear;renderer.setClearColor(colour,alpha)
    },
    dispose(){map.dispose();for(const m of maps)m.dispose()}
  }
}

// Someone was here before you: the village on the trails, a hare between
// the young spruces and deer crossing the clearing.
function seasonTracks(world,stamp){
  const rnd=random(world.seed^0x5709a1)
  function walk(points,kind,stride,width,jitter=.02,depth=.9){
    let side=rnd()<.5?1:-1,left=0
    for(let i=1;i<points.length;i++){
      const [x0,z0]=points[i-1],[x1,z1]=points[i],l=hypot(x1-x0,z1-z0)
      if(!l)continue
      const dx=(x1-x0)/l,dz=(z1-z0)/l,a=Math.atan2(dx,dz)
      for(let t=left;t<l;t+=stride*(.93+.14*rnd())){
        side=-side
        const X=x0+dx*t+dz*side*width+(rnd()-.5)*jitter,Z=z0+dz*t-dx*side*width+(rnd()-.5)*jitter
        stamp(X,Z,a+side*.09,kind,depth*(.8+.2*rnd()),side);left=t+stride-l
      }
      left=max(0,left)
    }
  }
  const line=(f,a,b,step=.8)=>{const p=[];for(let t=a;a<b?t<=b:t>=b;t+=a<b?step:-step)p.push(f(t));return p}
  for(let i=0;i<5;i++){
    const o=(rnd()-.5)*.62,w=.3*rnd()
    const down=i%2,z=line(t=>[trail(t)+o+w*sin(t*.7+i),t],down?-52:52,down?52:-52)
    walk(z,rnd()<.7?'boot':'shoe',.68+.1*rnd(),.095)
    if(i===2)walk(z.map(([x,q])=>[x+.42,q]),'small',.44,.06)
    const h=line(t=>[t,cross(t)+o+w*cos(t*.6+i)],down?52:-52,down?-52:52)
    walk(h,rnd()<.6?'boot':'shoe',.66+.1*rnd(),.09)
  }
  for(let i=0;i<3;i++){
    const o=(rnd()-.5)*.7,ring=line(a=>{const r=loopRadius(a)+o+.2*sin(5*a+i);return [r*cos(a),r*sin(a)]},0,2*PI,.018)
    walk(i%2?ring.reverse():ring,i===2?'run':'boot',i===2?1.05:.7,.09)
  }
  // The dog wanders from one side of its owner to the other.
  walk(line(t=>[trail(t)+.9*sin(t*.55),t],40,-40,.4),'paw',.21,.05,.02,1)
  for(let i=0;i<9;i++){
    let x=(rnd()-.5)*88,z=(rnd()-.5)*88,a=rnd()*2*PI
    const p=[]
    for(let k=0;k<40;k++){p.push([x,z]);a+=(rnd()-.5)*.35;x+=1.1*sin(a);z+=1.1*cos(a);if(hypot(x,z)>radius)break}
    walk(p,i<6?'hoof':'boar',i<6?.46:.36,i<6?.055:.09,.03,.95)
  }
  for(let i=0;i<8;i++){
    // A hare lands its long hind feet in front of both forepaws.
    let x=(rnd()-.5)*80,z=(rnd()-.5)*80,a=rnd()*2*PI
    for(let k=0;k<26;k++){
      const s=sin(a),c=cos(a)
      for(const [u,v] of [[-.075,.13],[.075,.15],[0,-.06],[.012,-.2]])stamp(x+u*c+v*s,z-u*s+v*c,a,'hare',.95)
      a+=(rnd()-.5)*.5;x+=(1.05+.4*rnd())*s;z+=(1.05+.4*rnd())*c
      if(hypot(x,z)>radius||clearing(x,z)<2)a+=1.9
    }
  }
}
