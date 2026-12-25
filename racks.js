// Shaders of the hall under the forest. Eight thousand racks are never
// modelled one by one: every pixel of a wall works out which server it shows,
// what its diodes are doing and how much of them is left at this distance.
export const hall={front:-.9,back:-76,half:31,rows:7,first:2.9,deep:2.2,pitch:3.9,high:11,level:2.75,blocks:[[-11,-33.2],[-36,-58.2]],core:{v:-67.8,u:8.2,r:3.5},desk:-62.4,screen:{v:-75,half:12,low:.8,high:11.6},strip:{at:11.6,u:1.3,from:-8,pitch:3.4,count:16}}
export const bottom=-46
// Lamps that shine at once. The first six belong to the lift, the core and the
// desk, the others are lent to whatever is near.
export const lamps=12
const f=v=>Number.isInteger(v)?v+'.':String(v)

// Every server keeps somebody. The first sector holds what was said, the
// second what was only thought.
const people=['Božena','Karel','Jiřina','Zdeněk','Alena','Miloš','Věra','Standa','Hanka','Oldřich','Jarmila','Pepík','Dáša','Luboš','Marie','Radek','Květa','Honza','Libuše','Vašek','Ilona','Bohouš','Šárka','Franta']
const said=['hádka','slib','výmluva','lež','pomluva','„jsem v pohodě“','omluva pozdě','„to nic není“','nadávka','„hned to bude“','kletba','poslední slovo'],thought=['přání','závist','strach','vina','křivda','sousedův pes','jméno psa','první láska','tchyně','tajemství','lítost','klid']
export function tagSheet(T){
  const c=document.createElement('canvas');c.width=c.height=1024;const p=c.getContext('2d');let seed=1987;const rand=()=>(seed=seed*16807%2147483647)/2147483647
  p.fillStyle='#cfcab8';p.fillRect(0,0,1024,1024);p.textBaseline='middle'
  for(let i=0;i<192;i++){
    const x=i%4*256,y=(i>>2)*21,hand=rand()<.4
    p.fillStyle=['#d6d1bf','#cbc8ba','#d9cf9c','#c4c9c6'][rand()*4|0];p.fillRect(x+1,y+1,254,19);p.fillStyle=hand?'#1d2f66':'#1b1c1e';p.font=hand?'700 15px "Bradley Hand","Segoe Print","Comic Sans MS",cursive':'700 15px "DIN Condensed","Arial Narrow",Arial,sans-serif'
    const t=`${people[rand()*24|0]}, ${1+(rand()*28|0)}. ${1+(rand()*12|0)}. ${1961+(rand()*58|0)}, ${(i<96?said:thought)[rand()*12|0]}`,w=p.measureText(t).width
    p.save();p.translate(x+8,y+11.5);p.scale(Math.min(1.25,240/w),1);p.fillText(t,0,0);p.restore()
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.NoColorSpace;t.anisotropy=8;return t
}

export const indoors=`
  const float FLOOR=${f(bottom)};
  uniform float strips[17];
  uniform vec4 bulb[${lamps}],ripple[3],reign;
  uniform vec3 bulbTone[${lamps}],stage;
  uniform float alarm;
  const vec3 tube=vec3(.86,.96,1.08);
  float toss(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float stripAt(float v){
    float f=clamp((${f(hall.strip.from)}-v)/${f(hall.strip.pitch)}-.5,0.,15.999);int i=int(f);
    return mix(strips[i],strips[i+1],smoothstep(0.,1.,fract(f)))*step(v,-2.);
  }
  // Red spreads from the core through the hall when it loses its temper.
  float wrath(vec2 p){return reign.z<=0.?0.:1.-smoothstep(reign.z-7.,reign.z,distance(p,vec2(0.,${f(hall.core.v)})));}
  float awake(float v,float h){return step(reign.y,v+h*2.)*step(v+h*2.,reign.x);}
  // Waves of thought.
  float stir(vec2 p){
    float s=0.;
    for(int i=0;i<3;i++)if(ripple[i].w>0.){float d=(distance(p,ripple[i].xy)-ripple[i].z)/2.4;s+=ripple[i].w*exp(-d*d);}
    return s;
  }
  vec3 diodes(vec3 p){
    float h=p.y-FLOOR,among=(1.-smoothstep(-12.5,-7.,p.z))*smoothstep(-63.,-57.,p.z);
    float on=smoothstep(reign.y-2.,reign.y+1.5,p.z)*(1.-smoothstep(reign.x-1.5,reign.x+2.,p.z));
    vec3 tone=mix(vec3(.082,.150,.188),vec3(.33,.026,.011),wrath(p.xz));
    return tone*among*on*(1.-smoothstep(10.,15.,h))*reign.w*(1.+1.5*stir(p.xz));
  }
  vec3 indoorAir(vec3 c,vec3 p){
    vec3 ray=p-cameraPosition;float d=length(ray);
    vec3 m=mix(cameraPosition,p,.55);
    float hallward=1.-smoothstep(FLOOR+14.,FLOOR+17.,m.y);
    vec3 air=vec3(.0045,.0065,.0085)+hallward*(.27*diodes(vec3(m.x,FLOOR+3.,m.z))+tube*.040*stripAt(m.z)*(1.-smoothstep(3.,16.,abs(m.x)))
      +stage*.10*smoothstep(-30.,-70.,m.z)+vec3(.060,.004,.002)*alarm);
    return mix(c,air,1.-exp(-d*.012-d*d*.00016));
  }
  // Every rack has a colour of its own, a few lamps in it disagree.
  vec3 ledTone(float h,float rack){
    if(h<.80)return rack<.55?vec3(.22,.78,1.):rack<.80?vec3(.78,.91,1.):vec3(.28,1.,.55);
    return h<.88?vec3(.28,1.,.52):h<.94?vec3(.85,.93,1.):h<.98?vec3(1.,.55,.09):vec3(1.,.09,.05);
  }
  // A round light of radius r seen by pixels of size px keeps its energy.
  float spot(vec2 d,float r,float px){float R=max(r,px*.72);return r*r/(R*R)*(1.-smoothstep(R*.5,R*1.3,length(d)));}
  float bar(vec2 d,vec2 s,float px){
    vec2 e=max(s,vec2(px*.6)),k=1.-smoothstep(e-px*.4,e+px*.6,abs(d));
    return k.x*k.y*(s.x*s.y)/(e.x*e.y);
  }
  // Everything that shines on the front of a rack. q: along the row, height.
  vec3 rackGlow(vec2 q,float row,float px){
    float level=floor(q.y/${f(hall.level)}),y=q.y-level*${f(hall.level)};
    if(level<0.||level>3.)return vec3(0.);
    float R=floor(q.x/.6),x=q.x-R*.6;
    vec2 id=vec2(R+row*13.,level*5.+row*7.);
    float h=toss(id),on=awake(q.x,h)*reign.w,anger=wrath(vec2(row-100.,q.x)),wave=stir(vec2(row-100.,q.x));
    if(on<=0.)return vec3(0.);
    // A thread of light along every gallery.
    vec3 c=vec3(.30,.72,1.)*(.75+2.6*wave)*bar(vec2(0.,y-.075),vec2(9.,.007),px)*(.8+.2*sin(q.x*.7+time*1.3));
    float status=toss(id+3.7);
    vec3 tone=status<.88?vec3(.24,.86,1.):status<.96?vec3(1.,.56,.08):vec3(1.,.08,.04);
    c+=tone*(status<.88?1.:.35+.65*step(.5,fract(time*(.7+status)+h)))*3.2*(1.+2.*wave)*bar(vec2(x-.3,y-2.225),vec2(.085,.009),px);
    float u=(y-.17)/.0455;
    if(u>=0.&&u<44.){
      float U=floor(u),kind=fract(h*7.31),X=floor(x/.05);
      vec2 cell=vec2(x-(X+.5)*.05,(u-U-.5)*.0455);
      float fine=1.-smoothstep(.010,.020,px);
      float g=toss(id*1.7+vec2(X*1.3,U*2.1)),busy=.5+.5*noise2(vec2(time*2.7+h*40.,U*.31+level*9.));
      float many=kind<.35?.16:kind<.62?.62:kind<.80?.40:.10;
      if(fine>0.&&g<many&&X>0.&&X<11.){
        float k=g/many,blink=k<.25?1.:step(.52-.35*busy,fract(k*61.+time*(1.4+7.*k)));
        c+=fine*ledTone(fract(k*13.7),fract(h*3.7))*(9.+16.*wave)*blink*spot(cell,.0030,px);
      }
      // Farther away only whole servers can be told apart.
      vec2 C=floor(vec2(x/.12,u/3.)),off=vec2(x-(C.x+.5)*.12,(u-(C.y+.5)*3.)*.0455);
      float G=toss(id*2.3+C*3.1),beat=step(.38-.3*busy,fract(G*37.+time*(.8+3.*fract(G*9.))));
      c+=(1.-fine)*step(G,many*1.15)*ledTone(fract(G*23.7),fract(h*3.7))*(1.55+4.*wave)*beat*spot(off,.017,px);
    }
    float lum=dot(c,vec3(.32,.42,.26));
    c=mix(c,lum*vec3(2.5,.13,.05),anger);
    return c*on;
  }
  bool shelved(float v){return v<${f(hall.blocks[0][0])}&&v>${f(hall.blocks[0][1])}||v<${f(hall.blocks[1][0])}&&v>${f(hall.blocks[1][1])};}
  // What the polished floor gives back.
  vec3 mirror(vec3 p,vec3 r,float px){
    if(r.y<.004)return vec3(0.);
    vec3 c=vec3(0.);
    float a=abs(p.x),lo=-${f(hall.first)},hi=-lo;
    if(a>hi){
      float k=floor((a-${f(hall.first)})/${f(hall.pitch)}),in_=${f(hall.first+hall.deep)}+${f(hall.pitch)}*k,out_=in_+${f(+(hall.pitch-hall.deep).toFixed(2))};
      lo=p.x>0.?in_:-out_;hi=p.x>0.?out_:-in_;
    }
    float side=r.x>0.?hi:lo,t=(side-p.x)/(abs(r.x)<1e-4?1e-4:r.x);
    vec3 at=p+r*t;float y=at.y-FLOOR;
    if(t>0.&&y<${f(hall.high)}&&shelved(at.z))c+=2.*rackGlow(vec2(at.z,y),floor(side+100.),max(.020,px+t*.012));
    float up=${f(hall.strip.at)}/r.y;
    vec3 s=p+r*up;
    if(a<${f(hall.first)}&&abs(s.x)<2.6){
      float seg=abs(fract((${f(hall.strip.from)}-s.z)/${f(hall.strip.pitch)})-.5),soft=.02+.012*up;
      c+=tube*3.4*stripAt(s.z)*(1.-smoothstep(.06,.06+soft,abs(abs(s.x)-${f(hall.strip.u)})))*(1.-smoothstep(.36,.42,seg))*step(s.z,-8.)*step(-62.5,s.z);
    }
    if(r.z<0.){
      float e=(${f(hall.screen.v)}-p.z)/r.z;vec3 w=p+r*e;
      c+=stage*1.6*(1.-smoothstep(5.,12.,abs(w.x)))*(1.-smoothstep(6.,12.5,w.y-FLOOR));
    }
    return c;
  }
`
export const indoorLight=`
  vec3 tint_(Skin s){return mix(vec3(1.),s.base*1.25,s.metal);}
  vec3 lightOf(Skin s,vec3 p,vec3 eye,float ao){
    vec3 t=tint_(s),r=reflect(-eye,s.n),c=vec3(0.);
    float h=p.y-FLOOR,below=1.-smoothstep(14.9,15.3,h);
    // The strips over the middle aisle. High shelves keep them from the others.
    vec2 way=vec2(-p.x,${f(hall.strip.at)}-h);float d=length(way);way/=max(d,.01);
    float a=abs(p.x),over=a<${f(hall.first+.08)}?1.:smoothstep(10.1,11.2,h+(${f(hall.strip.at)}-h)*(a-${f(hall.first)})/a);
    if(p.z>-9.||p.z<-59.)over=max(over,.55);
    float E=below*stripAt(p.z)*over*4.6/(1.+.42*d);
    c+=tube*E*(s.base*(.14+.86*max(0.,dot(s.n.xy,way)))+s.shine*t*.75*pow(max(0.,dot(normalize(r.xy+1e-4),way)),mix(5.,50.,s.rough))*length(r.xy));
    vec3 led=diodes(p);
    c+=led*ao*(s.base*2.2+s.shine*t*.42);
    // The screen washes the core with its own colour.
    if(p.z<-30.){
      vec3 w=vec3(clamp(p.x,-9.,9.),FLOOR+5.5,${f(hall.screen.v)})-p;float q=dot(w,w);w*=inversesqrt(q+.1);
      c+=stage*22./(16.+q)*(s.base*(.12+.88*max(0.,dot(s.n,w)))+s.shine*t*pow(max(0.,dot(r,w)),4.)*1.4);
    }
    for(int i=0;i<${lamps};i++){
      if(bulb[i].w<=0.)continue;
      vec3 w=bulb[i].xyz-p;float q=dot(w,w),k=bulb[i].w/(1.+.32*q);
      if(i>5){float e=1.-q/36.;if(e<=0.)continue;k*=e*e;}
      w*=inversesqrt(q+.02);
      c+=bulbTone[i]*k*(s.base*(.12+.88*max(0.,dot(s.n,w)))+s.shine*t*.8*pow(max(0.,dot(r,w)),mix(8.,60.,s.rough)));
    }
    if(lamp.w>0.){
      float beam=dot(-eye,lamp.xyz),far=distance(cameraPosition,p);
      float cone=.08*smoothstep(.30,.86,beam)+.32*smoothstep(.80,.93,beam)+.60*smoothstep(.915,.992,beam);
      c+=vec3(1.,.93,.80)*lamp.w*cone*2.3/(1.+.026*far*far)*(s.base*(.25+.75*max(0.,dot(s.n,eye)))+s.shine*t*.9*pow(max(0.,dot(r,eye)),24.));
    }
    if(s.wet>0.){
      float fresnel=.045+.70*pow(1.-max(0.,dot(s.n,eye)),4.);
      c+=mirror(p,r,distance(cameraPosition,p)*.004)*fresnel*s.wet;
    }
    return c;
  }`

// Fronts, ends and tops of the rows.
export const rackVertex=`
  attribute float row;
  varying vec3 wp,N;varying float line,deep;
  void main(){wp=position;N=normal;line=row;deep=uv.x;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`
export const rackFragment=`
  uniform sampler2D tags;
  varying vec3 wp,N;varying float line,deep;
  void main(){
    vec3 n=normalize(N),eye=normalize(cameraPosition-wp);
    float h=wp.y-FLOOR,far=distance(cameraPosition,wp),px=far*texel;
    Skin s=Skin(vec3(.05),n,.35,.55,.5,vec3(0.),0.);
    float ao=1.;
    if(abs(n.x)>.5){
      vec2 q=vec2(wp.z,h),d=-eye.zy/max(.16,abs(eye.x)),qx=dFdx(q),qy=dFdy(q);
      float slant=max(1.,1./max(.2,abs(eye.x)));
      float level=floor(h/${f(hall.level)}),y=h-level*${f(hall.level)},near=1.-smoothstep(.006,.022,px);
      float R=floor(q.x/.6),x=q.x-R*.6;
      vec2 id=vec2(R+line*13.,level*5.+line*7.);
      float pick=toss(id);
      s.glow=rackGlow(q+d*.045,line,px*sqrt(slant));
      ao=mix(.45,1.,smoothstep(0.,.5,h));
      if(y<.13){
        s.base=vec3(.15,.155,.16)*(.75+.5*noise2(q*vec2(3.,40.)));s.shine=.55;s.metal=.8;
      }else if(y>2.36){
        // Bundles of cables disappear above the racks.
        vec2 c=q+d*.20;float yy=c.y-level*${f(hall.level)};
        float sag=.05*sin(c.x*2.6+line)+.09*noise2(vec2(c.x*.8,line));
        float strand=(yy+sag)*30.,S=floor(strand),w=abs(fract(strand)-.5)*2.;
        float hue=toss(vec2(S,line+level*3.));
        vec3 paint=hue<.45?vec3(.05,.052,.056):hue<.62?vec3(.03,.10,.20):hue<.76?vec3(.24,.17,.02):hue<.88?vec3(.17,.025,.02):vec3(.03,.13,.06);
        s.base=yy>2.36&&yy<2.72?paint*sqrt(max(0.,1.-w*w))*step(.25,noise2(vec2(c.x*.23+S*3.,line+level))):vec3(.008);
        s.shine=.10;s.metal=0.;ao*=.65;
      }else{
        float edge=min(x,.6-x);
        if(edge<.024||y<.165||y>2.305){
          s.base=vec3(.125,.130,.137);s.shine=.6;s.metal=.6;
          s.n=normalize(n+vec3(0.,0.,(x<.3?1.:-1.)*.55*smoothstep(.024,.012,edge)*near));
        }else{
          vec2 c=q+d*.050;float xi=c.x-R*.6,yi=c.y-level*${f(hall.level)};
          float wall=max(max(.030-xi,xi-.570),max(.175-yi,yi-2.30));
          float shadow=smoothstep(.0,.05,-wall);
          if(wall>0.){s.base=vec3(.010);s.shine=.05;}
          else{
            float size=pick<.34?1.:pick<.62?4.:pick<.80?10.:2.;
            float u=(yi-.17)/.0455,U=floor(u/size),f=fract(u/size),g=toss(id+vec2(U*3.7,9.1));
            float seam=smoothstep(0.,.10/size,f)*(1.-smoothstep(1.-.10/size,1.,f));
            s.base=mix(vec3(.060,.063,.068),vec3(.230,.238,.248),g*g)*mix(.18,1.,seam);
            // Upper edge of every box catches light, the gap below it does not.
            s.base+=vec3(.10)*near*smoothstep(.86,.93,f)*(1.-smoothstep(.95,1.,f));
            float dust=near*smoothstep(.45,.75,noise2(c*vec2(9.,31.)+line))*.35;s.base=mix(s.base,vec3(.21,.20,.18),dust);
            // Behind some of them one looks deep into cables.
            if(near>0.&&g>.82){
              vec2 e=q+d*.30;float w=abs(fract((e.y+.03*sin(e.x*17.+U*3.))*34.)-.5)*2.,t=toss(vec2(floor((e.y+.03*sin(e.x*17.+U*3.))*34.),U+R));
              vec3 wire=t<.5?vec3(.05):t<.68?vec3(.04,.13,.28):t<.84?vec3(.30,.21,.03):vec3(.24,.035,.025);
              s.base=mix(s.base,wire*sqrt(max(0.,1.-w*w))*seam,near);
            }
            float cols=size==4.?12.:size==10.?8.:size==1.?5.:2.;
            float bay=abs(fract(xi/.6*cols)-.5);
            s.base*=mix(1.,.40,smoothstep(.44,.49,bay)*near);
            // Sheet metal full of tiny holes.
            vec2 v=fract(c/vec2(.0085,.0085)+vec2(.5*mod(floor(c.y/.0085),2.),0.))-.5;
            s.base*=1.-.62*(1.-smoothstep(.20,.34,length(v)))*(1.-smoothstep(.0009,.0032,px));
            // Handles catch the light.
            float grip=(1.-smoothstep(.0,.004,abs(abs(xi-.3)-.247)-.006))*smoothstep(.2,.3,f)*(1.-smoothstep(.7,.8,f));
            s.base=mix(s.base,vec3(.30,.31,.32),grip*near);
            s.base*=mix(.35,1.,shadow);s.shine=.22*shadow;s.metal=.5;
            // The boxes stand in the light of their own diodes.
            float kind=fract(pick*7.31);
            s.glow+=s.base*ledTone(.3,fract(pick*3.7))*(kind<.35?.5:kind<.62?1.3:kind<.80?.9:.35)*awake(q.x,pick)*reign.w*shadow*(1.-wrath(vec2(line-100.,q.x)))*.42;
          }
          if(fract(pick*91.)<.42){
            // Some keep their doors shut. Light seeps through the mesh.
            vec2 v=fract(q/vec2(.011,.0095)+vec2(.5*mod(floor(q.y/.0095),2.),0.))-.5;
            float open=mix(.42,1.-smoothstep(.26,.38,length(v)),1.-smoothstep(.001,.004,px));
            vec3 sheet=vec3(.150,.156,.165)*(.85+.25*noise2(q*vec2(5.,2.)));
            s.base=mix(sheet,s.base,open*.75);s.shine=mix(.5,s.shine,open);s.glow*=.25+.75*open;
            // Frame of the door, a lever with its shadow and two hinges.
            float border=1.-smoothstep(.0,.004,min(min(x-.024,.576-x),min(y-.165,2.305-y))-.034);
            s.base=mix(s.base,sheet*1.15,border);s.glow*=1.-border;s.shine=mix(s.shine,.5,border);
            vec2 l=vec2(x-.525,y-1.16),k=l-vec2(.010,-.012);
            float under=(1.-smoothstep(.010,.024,abs(k.x)))*(1.-smoothstep(.095,.115,abs(k.y)));
            float latch=(1.-smoothstep(.009,.012,abs(l.x)))*(1.-smoothstep(.088,.092,abs(l.y)));
            float hinge=(1.-smoothstep(.007,.010,abs(x-.034)))*(1.-smoothstep(.034,.038,min(abs(y-.46),abs(y-2.02))));
            s.base*=1.-.7*under*near;s.base=mix(s.base,vec3(.42,.43,.44)*(1.-.5*smoothstep(.0,.012,abs(l.x))),max(latch,hinge)*near);
            s.n=normalize(n+vec3(0.,0.,clamp(l.x*70.,-1.,1.))*latch*near);s.shine=mix(s.shine,.9,max(latch,hinge));s.glow*=1.-latch;
          }
          // Who is kept here, since when and what for.
          float who=toss(id+21.3),tall=1.30+.0455*floor(who*9.)+.0085;
          vec2 l=vec2(n.x>0.?.50-x:x-.08,y-tall)/vec2(.42,.034);
          if(px<.008&&who<.74&&l.x>0.&&l.x<1.&&l.y>0.&&l.y<1.){
            float cell=floor(toss(id+5.1)*96.)+(q.x<-34.6?96.:0.);
            vec2 to=vec2((mod(cell,4.)+l.x)*.25,1.-(floor(cell/4.)+1.-l.y)*21./1024.),by=vec2((n.x>0.?-.25:.25)/.42,21./1024./.034);
            vec3 ink=textureGrad(tags,to,qx*by,qy*by).rgb;float k=1.-smoothstep(.004,.008,px);
            s.base=mix(s.base,ink*.80,k);s.glow*=1.-k;s.shine=mix(s.shine,.10,k);s.metal*=1.-k;s.n=n;
          }
        }
      }
    }else if(abs(n.z)>.5){
      // One rack at the crossing has been emptied. The front of the first row on
      // the left is a notice board.
      bool his=wp.z>-36.1&&wp.z<-35.9&&wp.x>2.8&&wp.x<5.2,board=wp.z>-11.1&&wp.x<-2.8&&wp.x>-5.2,menu=wp.z>-11.1&&wp.x>2.8&&wp.x<5.2;
      if(his&&abs(wp.x-4.01)<.452&&h>.138&&h<2.302)discard;
      // Ends of the rows: grey doors with one long lamp.
      float x=deep*${f(hall.deep)},e=min(fract(x/1.1),1.-fract(x/1.1))*1.1,level=fract(h/${f(hall.level)});
      s.base=vec3(.105,.112,.118)*(.80+.35*noise2(vec2(x*2.,h*1.3)+line));
      s.base*=mix(.35,1.,smoothstep(.004,.012+px,e))*mix(.45,1.,smoothstep(.004,.010+px*.4,min(level,1.-level)*${f(hall.level)}));
      s.shine=.40;s.metal=.3;
      if(px<.012&&h<2.75){
        // Two leaves with a swing handle, louvres and a kick plate.
        float k=1.-smoothstep(.006,.012,px),w=x-1.1;vec2 l=vec2(abs(w)-.085,h-1.12);
        float slot=(1.-smoothstep(.0,.004,abs(fract(h/.032)-.5)*.032-.007))*step(.16,abs(w))*step(abs(w),.94)*max(step(abs(h-.42),.17),step(abs(h-2.32),.14));
        float plate=(1.-smoothstep(.022,.026,abs(l.x)))*(1.-smoothstep(.120,.125,abs(l.y))),grip=(1.-smoothstep(.009,.012,abs(l.x)))*(1.-smoothstep(.082,.088,abs(l.y-.014)));
        float hinge=(1.-smoothstep(.010,.013,abs(abs(w)-1.075)))*(1.-smoothstep(.045,.050,min(abs(h-.55),min(abs(h-1.35),abs(h-2.15)))));
        s.base*=1.-.85*slot*k;s.base=mix(s.base,vec3(.045),plate*k);s.base=mix(s.base,vec3(.40,.41,.42),max(grip,hinge)*k);s.shine=mix(s.shine,.85,max(grip,hinge)*k);
        s.base*=1.-.35*k*step(h,.13);s.base=mix(s.base,vec3(.20,.19,.17),.30*k*smoothstep(.50,.78,noise2(vec2(x*7.,h*2.3)+line)));
      }
      float on=awake(wp.z,.5)*reign.w,wave=stir(wp.xz);
      float run=.55+.45*sin(h*1.4-time*2.3+line);
      s.glow=mix(vec3(.35,.85,1.),vec3(1.6,.06,.02),wrath(wp.xz))*on*(1.1*run+3.*wave)*bar(vec2(x-1.1,h-5.6),vec2(.018,4.9),px)*step(his?2.40:board?2.98:menu?2.72:0.,h);
      ao=mix(.4,1.,smoothstep(0.,1.2,h));
    }else{
      s.base=vec3(.045)*(.6+.8*noise2(wp.xz*vec2(9.,1.4)));s.shine=.2;
    }
    vec3 c=lightOf(s,wp,eye,ao)+s.glow;
    gl_FragColor=vec4(pow(max(vec3(0.),indoorAir(c,wp)),vec3(2.2)),1.);
    #include <colorspace_fragment>
  }`

// A wall of diodes, each of them the lamp of one machine. Together they look.
export const screenFragment=`
  uniform sampler2D words;
  uniform vec4 gaze,show;
  uniform float voice,texel;
  varying vec3 wp;
  float pupilAt(vec2 c){return length(c-vec2(gaze.x*3.7,gaze.y*1.5));}
  vec3 picture(vec2 c,vec2 cell){
    float x=c.x/8.6,arc=max(0.,1.-x*x);
    float up=3.9*gaze.z*pow(arc,.72),low=-2.7*gaze.z*pow(arc,.85);
    float within=smoothstep(-.12,.12,up-c.y)*smoothstep(-.12,.12,c.y-low);
    float d=pupilAt(c),hole=mix(.42,1.45,gaze.w);
    vec2 w=c-vec2(gaze.x*3.7,gaze.y*1.5);float a=atan(w.y,w.x);
    float fibre=.35+.65*noise2(vec2(a*6.4+20.,d*1.3))*(.5+noise2(vec2(a*21.+70.,d*2.7)));
    float iris=(1.-smoothstep(2.30,2.45,d))*smoothstep(hole-.05,hole+.10,d);
    float v=within*(iris*fibre*(1.15-.25*d)+.9*iris*smoothstep(2.05,2.30,d)+(1.-smoothstep(.0,.5,abs(d-hole)))*.45*iris);
    // Veins in the white of the eye.
    float vein=1.-smoothstep(.0,.055,abs(noise2(vec2(c.x*.9+5.,c.y*1.7))-.5));
    v+=within*step(2.4,d)*(.030+.17*vein*smoothstep(3.,8.,abs(c.x)));
    v+=(1.-smoothstep(.22,.40,length(w-vec2(-.75,.85))))*within*1.6;
    v+=exp(-abs(c.y-up)*3.2)*step(abs(x),1.)*.75*arc+exp(-abs(c.y-low)*4.5)*step(abs(x),1.)*.40*arc;
    v*=show.x;
    // Her voice runs along the bottom.
    float wave=voice*(.25+1.1*noise2(vec2(c.x*1.7,time*9.)))*exp(-c.x*c.x*.018);
    v+=(1.-smoothstep(wave,wave+.12,abs(c.y+4.7)))*.65*step(.02,voice);
    float ink=texture2D(words,vec2(c.x/22.+.5,c.y/11.+.5)).r*show.y;
    v=v*(1.-.85*step(.3,ink))+ink*1.25;
    // Something always flickers somewhere.
    float g=toss(cell+floor(time*7.)*.37);
    v+=step(.9965-.05*show.z,g)*.7+.012*toss(cell*1.3);
    return v*mix(vec3(.42,.86,1.),vec3(1.35,.07,.035),show.w);
  }
  void main(){
    vec2 c=vec2(wp.x,wp.y-FLOOR-6.2);
    float px=distance(cameraPosition,wp)*texel;
    // Whole lines slip sideways when it is upset.
    float slip=show.z*step(.80,toss(vec2(floor(c.y*2.2),floor(time*13.))))*(toss(vec2(floor(c.y*2.2),floor(time*13.)+7.))-.5)*3.;
    vec2 q=c/.115,cell=floor(q),f=fract(q)-.5;
    vec3 v=picture((cell+.5)*.115+vec2(slip,0.),cell);
    float dot_=1.-smoothstep(.20,.44,length(f)),far=smoothstep(.028,.085,px);
    v*=mix(dot_*2.7,1.,far);
    vec2 panel=abs(fract(c/vec2(1.2,1.1))-.5)*vec2(1.2,1.1);
    v*=1.-.8*(1.-smoothstep(.0,.02+px,min(.6-panel.x,.55-panel.y)));
    vec3 col=v*2.1*reign.w+vec3(.006,.008,.010);
    gl_FragColor=vec4(pow(max(vec3(0.),indoorAir(col,wp)),vec3(2.2)),1.);
    #include <colorspace_fragment>
  }`
