import * as T from './vendor/three.module.min.js'
import {Works,stuff} from './plant.js'
import {hall as plan} from './racks.js'
import {hardHat,mass,workGlove} from './slime.js'
import {apply,decal,hand,orange,place3,sitter,thrift} from './bones.js'
import {pump,shoe} from './shoes.js'
import {clamp,dice,limb,lumps,mix,sculpt,smooth} from './sculpt.js'

// What is left of the people. Everything stands still and is built once, in a
// worker, while the forest loads. Site coordinates, floor at B.
const {PI,sin,cos,min,max,abs,floor,hypot,sqrt,exp}=Math,TAU=2*PI
export const B=-46
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),R=V(1,0,0),U=V(0,1,0),X_=V(-1,0,0)
export const relic={bone:16,cloth:17,leather:18,digits:19,blink:20,crt:21,mirror:22,card:23,wood:24,plastic:25,foil:26,slime:27,enamel:28,plaid:29,needles:30,photo:31,mat:32,shade:33,suit:34,phone:35}
export const veil={shadow:0,web:1,beam:2,glass:3,drag:4,paw:5,stain:6}

// --- Labels ---------------------------------------------------------------------------
export const labelSize=[2048,2560]
export const labels={
  boots:[0,0,1100,330],title:[1110,0,930,130],wait:[1110,140,460,110],menu:[1580,140,220,300],kos:[1810,140,230,90],mraz:[1810,240,230,90],ferda:[1810,340,230,90],
  mug:[1110,260,230,180],interview:[1350,260,220,180],phone:[1720,1120,180,320],form:[1720,450,320,450],news:[0,710,512,512],gift:[520,710,260,110],calendar:[520,830,260,340],
  note:[1720,910,320,200],franta:[1290,1500,400,110],free:[1290,1620,400,110],question:[1290,1740,520,90],numbers:[1290,1840,520,90],queue:[1700,1500,340,230],
  safety:[0,2050,640,210],limbs:[0,2265,640,95],winner:[0,2365,640,60],dinner:[645,2050,340,470],poster:[990,2050,330,470],mail:[1325,2050,310,440],
  presence:[1640,2050,405,300],aid:[1640,2355,300,190],ideas:[0,2430,300,90],reply:[305,2430,320,125],kidney:[0,1235,380,230]
}
// A point of a label, from its lower left corner.
const onLabel=(name,x,y)=>{const [a,b,w,h]=labels[name];return [(a+x*w)/labelSize[0],1-(b+(1-y)*h)/labelSize[1]]}
export const slips=['V. KOS 43','J. MRÁZ 44','R. DUŠEK 42','A. KŘÍŽOVÁ 38','HÁJEK 45','Z. BENEŠ 46','L. MALÁ 39','M. HRON 41','FRANTIŠEK 44']
slips.forEach((_,i)=>labels['slip'+i]=[(i%5)*220,340+floor(i/5)*95,220,90])
export const months=['ČERVENEC','SRPEN','ZÁŘÍ','ŘÍJEN','LISTOPAD','PROSINEC'],staff=['J. MRÁZ','A. KŘÍŽOVÁ','ING. R. DUŠEK','V. KOS','V. KOS','FRANTIŠEK']
months.forEach((_,i)=>labels['month'+i]=[(i%3)*305,540+floor(i/3)*82,300,78])
export const owners=['V. KOS','J. MRÁZ','Z. BENEŠ','L. MALÁ','A. KŘÍŽOVÁ','VOLNÉ']
owners.forEach((_,i)=>labels['locker'+i]=[915+(i%3)*205,540+floor(i/3)*75,200,70])
export const badges=['V. KOS','J. MRÁZ','A. KŘÍŽOVÁ','R. DUŠEK','Z. BENEŠ','L. MALÁ','HÁJEK','M. HRON','K. ŠVÁB','E. TICHÁ','O. NĚMEC','FRANTIŠEK']
badges.forEach((_,i)=>labels['badge'+i]=[790+(i%6)*150,710+floor(i/6)*215,145,210])
for(let i=0;i<5;i++)labels['photo'+i]=[i*256+5,1505,246,302]
for(let i=0;i<8;i++)labels['sleep'+i]=[i*160+2,1832,156,196]

const place=(u,h,v,yaw=0,pitch=0,roll=0,s=1)=>new T.Matrix4().compose(V(u,B+h,v),new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ')),V(s,s,s))
const spin=(x,y,z,yaw=0,pitch=0,roll=0)=>new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ')),V(1,1,1))
export class Relics extends Works{
  prints=labels
  sheetSize=labelSize
  // A sculpted body, its measures are centimetres.
  graft(part,kind,m,scale=.01,run=[0,-1]){
    if(!part)return this
    const e=(this.frame?this.frame.clone().multiply(m||new T.Matrix4()):m||new T.Matrix4()).elements,k=this.pos.length/3,{pos,nor,tint,uv,index}=part,n=pos.length/3,turned=e[0]*(e[5]*e[10]-e[6]*e[9])-e[4]*(e[1]*e[10]-e[2]*e[9])+e[8]*(e[1]*e[6]-e[2]*e[5])<0
    for(let i=0;i<n;i++){
      const x=pos[3*i]*scale,y=pos[3*i+1]*scale,z=pos[3*i+2]*scale,a=nor[3*i],b=nor[3*i+1],c=nor[3*i+2],p=e[0]*a+e[4]*b+e[8]*c,q=e[1]*a+e[5]*b+e[9]*c,r=e[2]*a+e[6]*b+e[10]*c,l=hypot(p,q,r)||1
      this.pos.push(e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14]);this.nor.push(p/l,q/l,r/l)
      this.tint.push(tint[3*i],tint[3*i+1],tint[3*i+2]);this.uv.push(uv[2*i],uv[2*i+1]);this.kind.push(kind);this.run.push(run[0],run[1])
    }
    for(let i=0;i<index.length;i+=3)turned?this.index.push(index[i]+k,index[i+2]+k,index[i+1]+k):this.index.push(index[i]+k,index[i+1]+k,index[i+2]+k)
    return this
  }
  card(name,c,right,up,w,h,tint=[1,1,1],kind=relic.card){return this.sign(name,c,right,up,w,h,tint,kind)}
  // A quad on the floor or anywhere else whose uv runs from -1 to 1.
  patch(c,right,up,w,h,tint,kind){const u=right.clone().multiplyScalar(w/2),v=up.clone().multiplyScalar(h/2),q=(a,b)=>c.clone().addScaledVector(u,a).addScaledVector(v,b);return this.face(q(-1,-1),q(1,-1),q(1,1),q(-1,1),tint,kind,[-1,-1,1,1])}
  shade(u,v,w,d,k=.7,h=.005,yaw=0){return this.patch(V(u,B+h,v),V(cos(yaw),0,-sin(yaw)),V(-sin(yaw),0,-cos(yaw)),w,d,[k,0,0],veil.shadow)}
  // A cable that hangs through the points without a corner.
  cable(points,r,tint,rows=13,sides=6){const c=new T.CatmullRomCurve3(points,false,'centripetal');return this.tube(Array.from({length:rows+1},(_,i)=>c.getPoint(i/rows)),r,sides,tint,stuff.rubber,[1,1],false)}
  wire(points,r,tint,kind=stuff.rubber,sides=5){return this.tube(points,r,sides,tint,kind,[1,1],false)}
  pack(){
    const n=this.pos.length/3,o={position:Float32Array.from(this.pos),normal:new Int8Array(4*n),uv:Float32Array.from(this.uv),tint:Float32Array.from(this.tint),kind:Uint8Array.from(this.kind),run:Float32Array.from(this.run),index:n>65535?Uint32Array.from(this.index):Uint16Array.from(this.index)}
    let x0=1e9,y0=1e9,z0=1e9,x1=-1e9,y1=-1e9,z1=-1e9
    for(let i=0;i<n;i++){for(let k=0;k<3;k++)o.normal[4*i+k]=Math.round(clamp(this.nor[3*i+k],-1,1)*127);const x=this.pos[3*i],y=this.pos[3*i+1],z=this.pos[3*i+2];x0=min(x0,x);x1=max(x1,x);y0=min(y0,y);y1=max(y1,y);z0=min(z0,z);z1=max(z1,z)}
    o.sphere=[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2,hypot(x1-x0,y1-y0,z1-z0)/2]
    return o
  }
}

// --- Nine pairs --------------------------------------------------------------------------
export const row={u0:-2.72,step:.34,v:-7.16}
function boots(g,o,fine){
  const list=[
    shoe({H:17,size:43,tone:[.30,.18,.10],cap:[.37,.24,.14],laces:5,sole:2,seed:1,step:.68*fine*1.15}),
    shoe({low:1,size:44,tone:[.085,.085,.09],laces:3,gloss:.35,lace:[.62,.50,.10],step:.66*fine*1.15}),
    shoe({low:1,size:42,tone:[.60,.60,.57],rubber:[.60,.60,.56],sole:2.1,laces:3,gloss:.2,step:.62*fine*1.15,mark:(x,y,z)=>abs(z-13)<4&&abs(((z+y*.8)*.55)%1-.5)<.17&&abs(x)>2.6?[.10,.18,.42]:null}),
    pump({step:.44*fine*1.15}),
    shoe({H:27,size:45,tone:[.045,.046,.052],laces:8,gloss:1,step:.86*fine*1.15}),
    shoe({H:36,size:46,tone:[.10,.19,.09],gloss:.75,rubber:[.36,.27,.12],step:.92*fine*1.15}),
    shoe({low:1,clog:1,size:39,tone:[.70,.70,.66],rubber:[.58,.58,.55],sole:2.6,gloss:.35,step:.66*fine*1.15}),
    shoe({H:14,size:41,tone:[.33,.20,.11],laces:4,sock:1,step:.66*fine*1.15}),
    shoe({low:1,size:44,wide:1.07,sole:1.1,tone:[.40,.10,.08],gloss:0,step:.62*fine*1.15})]
  const rand=dice(41)
  g.box(V(-1.36,B+.008,row.v-.16),[3.24,.016,.60],[.07,.072,.075],relic.mat,.006)
  list.forEach((s,i)=>{
    const u=row.u0+row.step*i,last=i===8
    for(const k of [-1,1]){
      const m=place(u+k*.064,.016,row.v-(last?0:.012*rand()),PI+(last?0:(rand()-.5)*.10)).multiply(new T.Matrix4().makeScale(-k,1,1))
      g.graft(s.skin,last?relic.plaid:relic.leather,m).graft(s.sock,relic.cloth,m)
    }
    o.shade(u,row.v-.15,.33,.46,last?.62:.75,.0185)
    const c=V(u,B+.040,row.v+.105),up=V(0,.80,-.60)
    g.within(place(u,.018,row.v+.10,0),w=>w.box(V(0,.012,-.012),[.182,.030,.028],last?[.55,.08,.06]:[.35,.36,.37],relic.plastic,.004))
    g.card('slip'+i,c,R,up,.176,.072,[1,1,1])
  })
  // The cheerful sign.
  const c=-1.36,v=-8.02
  g.box(V(c,B+1.02,v),[1.30,.40,.022],[.83,.66,.22],relic.wood,.008);g.card('boots',V(c,B+1.02,v+.0125),R,U,1.24,.372)
  for(const k of [-1,1]){
    g.box(V(c+k*.52,B+.60,v-.03),[.045,1.20,.032],[.62,.46,.26],relic.wood,.006);g.box(V(c+k*.52,B+.02,v-.02),[.05,.04,.42],[.62,.46,.26],relic.wood,.006)
    g.within(place(c+k*.52,.33,v+.10,0,.55),w=>w.box(V(0,0,0),[.035,.56,.022],[.60,.44,.25],relic.wood,.005))
    for(const y of [.90,1.14])g.ball(V(c+k*.52,B+y,v+.013),.009,[.6,.6,.6],stuff.steel,.5,5,8)
  }
  o.shade(c,v,1.5,.62,.45)
  // A long shoehorn for the comfort of the visitors.
  g.wire([V(c+.585,B+1.10,v+.02),V(c+.585,B+1.06,v+.03)],.004,[.2,.2,.2]);g.within(place(c+.585,.86,v+.03,0,.04),w=>w.sheet(14,6,(s,t)=>{const a=(t-.5)*2.2,r=.020-.006*s;return V(r*sin(a),(s-.5)*.42,.012-r*cos(a))},[.55,.10,.07],relic.plastic))
}
// Somebody meant well: a lamp from a living room.
function lamp(g,o,u,v){
  g.tube([V(u,B,v),V(u,B+.022,v),V(u,B+.032,v)],s=>.135*(s>.8?.80:1),28,[.40,.27,.12],stuff.steel)
  g.tube([V(u,B+.02,v),V(u,B+1.52,v)],s=>.011+.006*exp(-(((s-.35)/.02)**2))+.007*exp(-(((s-.62)/.02)**2)),12,[.50,.34,.15],stuff.steel)
  const at=B+1.42
  g.sheet(8,48,(s,t)=>{const a=t*TAU,q=mix(.235,.125,s**.8),f=1+.018*sin(a*24)*(1-s*.4);return V(u+q*f*cos(a),at-.13+s*.27+.010*abs(sin(a*6))*(1-s),v-q*f*sin(a))},(s)=>[1.25,.70-.05*s,.30-.03*s],relic.shade,{closed:true,scale:[1,1]})
  for(let i=0;i<64;i++){const a=i/64*TAU,q=.236;g.wire([V(u+q*cos(a),at-.125,v-q*sin(a)),V(u+q*1.005*cos(a),at-.168-.006*(i%3),v-q*1.005*sin(a))],.0022,[.62,.40,.16],relic.cloth,3)}
  g.ball(V(u,at-.02,v),.030,[2.4,1.7,.95],stuff.lamp,1.2,8,12)
  g.wire([V(u+.07,at-.10,v+.03),V(u+.07,at-.24,v+.03),V(u+.07,at-.29,v+.03)],.0014,[.6,.5,.3],stuff.steel,4);g.ball(V(u+.07,at-.30,v+.03),.008,[.6,.45,.2],stuff.steel,1.3,5,8)
  g.wire([V(u-.10,B+.012,v),V(u-.55,B+.006,v-.25),V(u-.85,B+.006,v-1.1),V(u-1.2,B+.006,v-2.2),V(u-1.35,B+.03,v-3.34)],.0042,[.42,.30,.18])
  o.shade(u,v,.55,.55,.6)
}

// --- Coffee break ----------------------------------------------------------------------------
export const cafe={u:4.90,v:-9.66,yaw:PI+.16,desk:{u:4.70,v:-10.565}}
function machine(g,o){
  const {u,v}=cafe.desk,f=v+.275
  g.box(V(u,B+.44,v),[.80,.84,.55],[.36,.38,.385],stuff.paint,.012);g.box(V(u,B+.03,v-.01),[.76,.06,.50],[.05,.05,.05],stuff.paint,.004)
  for(const k of [-1,1]){g.box(V(u+k*.196,B+.45,f+.006),[.375,.74,.014],[.42,.44,.445],stuff.paint,.006);g.box(V(u+k*.045,B+.62,f+.026),[.012,.13,.014],[.6,.6,.6],stuff.steel,.004)}
  g.box(V(u,B+.882,v+.012),[.86,.034,.60],[.50,.35,.20],relic.wood,.008)
  const top=B+.899,mu=u-.12,mv=v-.03,wine=[.36,.045,.04]
  // Housing with a niche for the cup.
  g.box(V(mu,top+.30,mv-.15),[.42,.60,.16],wine,relic.enamel,.018);g.box(V(mu,top+.475,mv+.02),[.42,.25,.38],wine,relic.enamel,.022);g.box(V(mu,top+.035,mv+.03),[.42,.07,.40],[.10,.10,.105],relic.plastic,.010)
  for(const k of [-1,1])g.box(V(mu+k*.196,top+.22,mv+.02),[.028,.32,.36],wine,relic.enamel,.010)
  g.box(V(mu,top+.603,mv-.02),[.40,.012,.42],[.12,.12,.125],relic.plastic,.004)
  g.box(V(mu,top+.074,mv+.06),[.30,.010,.24],[.42,.42,.43],stuff.grate,.002)
  const face=mv+.212
  g.box(V(mu,top+.535,face),[.36,.098,.006],[.02,.02,.022],relic.plastic,.003);g.card('wait',V(mu,top+.535,face+.0042),R,U,.336,.080,[1,1,1],stuff.display)
  g.card('menu',V(mu-.105,top+.418,face+.0012),R,U,.095,.118);
  for(let i=0;i<6;i++){const x=mu+.0+(i%2)*.062,y=top+.462-floor(i/2)*.042;g.box(V(x,y,face+.004),[.048,.026,.012],[.60,.58,.52],relic.plastic,.004)}
  g.box(V(mu+.148,top+.418,face+.004),[.05,.09,.010],[.45,.45,.46],stuff.steel,.004);g.box(V(mu+.148,top+.438,face+.0095),[.004,.032,.002],[.01,.01,.01],stuff.rubber,.001)
  g.box(V(mu+.150,top+.372,face+.0055),[.011,.011,.006],[2.2,1.0,.10],relic.blink,.002)
  // Nozzle, cup and a brown stalactite.
  g.box(V(mu,top+.345,mv+.08),[.10,.05,.09],[.08,.08,.085],relic.plastic,.010)
  for(const k of [-1,1])g.wire([V(mu+k*.018,top+.33,mv+.09),V(mu+k*.016,top+.292,mv+.095)],.006,[.5,.5,.5],stuff.steel,8)
  g.wire([V(mu-.016,top+.292,mv+.095),V(mu-.015,top+.262,mv+.096)],.0032,[.10,.05,.02],relic.enamel,5)
  cup(g,mu,top+.080,mv+.095)
  for(let i=0;i<5;i++)cup(g,u+.335,top+.0+i*.012,v-.12)
  // Biscuits nobody finished, sugar, spoons.
  g.tube([V(u+.30,top,v+.10),V(u+.30,top+.055,v+.10)],.085,30,[.20,.30,.45],relic.enamel,[1,1],false);g.disc(V(u+.30,top+.012,v+.10),U,.083,[.35,.35,.36],stuff.steel,24)
  const rand=dice(77)
  for(let i=0;i<9;i++){const a=rand()*TAU,q=.05*sqrt(rand()),w=rand()*TAU,x=u+.30+q*cos(a),z=v+.10+q*sin(a),y=top+.026+.011*(i>5);g.tube(Array.from({length:6},(_,k)=>{const t=(k/5-.5)*2.6;return V(x+.020*cos(w+t),y+.004*abs(k-2.5)*.4,z+.020*sin(w+t))}),s=>.0075*(1-.55*abs(2*s-1)**2),7,[.70,.62,.44],relic.bone)}
  for(let i=0;i<26;i++){const a=rand()*TAU,q=.02+.14*rand();g.ball(V(u+.17+q*cos(a)*.7,top+.002,v+.13+q*sin(a)),.0016+.002*rand(),[.62,.50,.32],relic.bone,.6,3,5)}
  g.tube([V(u+.12,top,v-.16),V(u+.12,top+.13,v-.16)],.036,18,[.62,.64,.62],relic.enamel);g.tube([V(u+.12,top+.13,v-.16),V(u+.12,top+.150,v-.16)],.037,18,[.55,.08,.06],relic.enamel)
  g.card('note',V(u-.205,B+.66,f+.0145),V(.997,-.07,0),V(.07,.997,0),.18,.1125)
  // The right half is a fridge.
  g.box(V(u+.196,B+.45,f+.018),[.372,.74,.030],[.76,.76,.72],relic.enamel,.012);g.box(V(u+.045,B+.62,f+.046),[.016,.20,.022],[.55,.55,.55],stuff.steel,.006);g.card('mail',V(u+.215,B+.50,f+.0345),V(.999,.035,0),V(-.035,.999,0),.232,.329)
  for(const k of [-1,1])g.ball(V(u+.215+k*.088,B+.645,f+.036),.010,[.55,.07,.05],relic.enamel,.6,5,8)
  g.card('calendar',V(3.80,B+1.60,-10.988),V(.999,.03,0),V(-.03,.999,0),.24,.314)
  g.card('dinner',V(3.27,B+1.56,-10.984),R,U,.38,.525);g.box(V(3.27,B+1.56,-10.992),[.42,.565,.010],[.46,.32,.18],relic.wood,.003)
  g.card('safety',V(3.90,B+2.38,-10.976),R,U,1.36,.446);g.box(V(3.90,B+2.38,-10.988),[1.39,.476,.018],[.5,.5,.5],stuff.steel,.004)
  // Attendance, on the next row.
  g.card('presence',V(7.9,B+1.66,-10.976),R,U,1.22,.904);for(const k of [-1,1])g.box(V(7.9+k*.625,B+1.66,-10.980),[.030,.96,.030],[.62,.63,.64],stuff.steel,.004).box(V(7.9,B+1.66+k*.465,-10.980),[1.28,.030,.030],[.62,.63,.64],stuff.steel,.004)
  g.box(V(7.9,B+1.17,-10.95),[1.0,.014,.07],[.62,.63,.64],stuff.steel,.003);for(const [i,t] of [[.10,.10,.12],[.55,.06,.05],[.08,.18,.45]].entries())g.tube([V(7.6+i*.17,B+1.186,-10.95),V(7.72+i*.17,B+1.186,-10.945)],.008,8,t,relic.plastic)
  o.shade(u,v+.06,1.05,.80,.8);o.patch(V(mu,top+.0012,mv+.06),R,V(0,0,-1),.62,.52,[.6,0,0],veil.shadow)
}
function cup(g,u,y,v){g.tube([V(u,y,v),V(u,y+.085,v)],s=>.026+.010*s,18,[.72,.70,.64],relic.card,[0,0],false);g.disc(V(u,y+.045,v),U,.030,[.07,.035,.015],relic.enamel,16);g.disc(V(u,y+.002,v),U,.0255,[.5,.48,.44],relic.plastic,16)}
function chair(g,o){
  const metal=[.44,.45,.46],seat=[.60,.38,.20]
  for(const k of [-1,1]){
    g.tube([V(k*.215,.86,-.275),V(k*.215,.52,-.165),V(k*.212,.30,-.02),V(k*.21,.012,.225)],.0115,9,metal,stuff.steel)
    g.tube([V(k*.192,.455,.175),V(k*.190,.25,.0),V(k*.188,.012,-.235)],.0115,9,metal,stuff.steel)
    g.tube([V(k*.20,.27,.005),V(k*.224,.27,.005)],.012,8,[.3,.3,.3],stuff.steel);for(const z of [.225,-.235])g.tube([V(k*(z>0?.21:.188),.0,z),V(k*(z>0?.21:.188),.025,z)],.015,8,[.05,.05,.05],stuff.rubber)
  }
  for(const [y,z,w] of [[.06,.182,.21],[.06,-.197,.188]])g.tube([V(-w,y,z),V(w,y,z)],.009,8,metal,stuff.steel)
  g.box(V(0,.462,-.005),[.40,.020,.38],seat,relic.wood,.008)
  g.within(spin(0,.775,-.250,0,-.32),w=>w.sheet(6,14,(s,t)=>V((t-.5)*.43,(s-.5)*.17,-.022*(1-(2*t-1)**2)),seat,relic.wood).sheet(6,14,(s,t)=>V((t-.5)*.43,(s-.5)*.17,-.022*(1-(2*t-1)**2)-.012),seat,relic.wood))
}
function waiting(g,o,fine){
  const {u,v,yaw}=cafe,C=place3([1.5,42.5,-10],.10,-.16,-.12)
  const s=sitter({chest:C,head:[.42,.50,-.34],open:.34,hip:[[8.5,8,1],[-8.5,8,1]],knee:[[13,7,43],[-14,7,42]],ankle:[[12,-36.8,44],[-18,-36.8,52]],feet:[[.18],[-.30,-.12]],
    elbow:[[24,28.5,-8],[-23,29,-12]],wrist:[[17.6,18.4,15.5],[-18,8.6,10]],
    hands:[{along:[-.10,-.02,1],back:[1,.12,0],bend:[[.35,.55,0,.34],[.66,.80,.50],[.70,.86,.55],[.74,.90,.55],[.78,.92,.55]]},{along:[.20,-.42,1],back:[-.35,1,.35],bend:[[.35,.25,0,.1],[.30,.42,.25],[.32,.46,.3],[.36,.5,.3],[.42,.5,.35]]}],
    socks:[[[.34,.35,.36],[.52,.09,.07],2,true],[[.14,.22,.36],[.60,.58,.50],5,false]],seed:3},fine)
  const seat=place(u,.475,v,yaw),cm=seat
  g.within(place(u,0,v,yaw),w=>chair(w,o))
  g.graft(s.bones,relic.bone,cm).graft(s.socks,relic.cloth,cm).graft(s.cloth(orange(2),1.15),relic.suit,cm)
  // Name on the back of the overall is not enough, he has it on the chest too.
  const f=s.suit.field,X=[C[0],C[1],C[2]],Y=[C[4],C[5],C[6]],Z=[C[8],C[9],C[10]],on=(x,y,z)=>apply(C,[x,y,z])
  const rect=n=>[...onLabel(n,0,0),...onLabel(n,1,1)]
  g.graft(decal(f,on(10.4,1.5,16),X,Y,7.4,2.9,rect('mraz'),{lift:.16}),relic.card,cm)
  collar(g,C,cm)
  // The mug still waits.
  const w=[17.6,18.4,15.5],mu=[w[0]-5.3,w[1]+.4,w[2]+8.2]
  g.within(cm.clone().multiply(spin(mu[0]*.01,mu[1]*.01-.052,mu[2]*.01,.35,.10,.10)),q=>{
    q.sheet(10,30,(a,t)=>V(.0405*sin(t*TAU),.004+a*.096,.0405*cos(t*TAU)),[.83,.82,.77],relic.enamel,{closed:true});q.sheet(8,30,(a,t)=>V(-.0365*sin(t*TAU),.010+a*.090,.0365*cos(t*TAU)),[.60,.56,.48],relic.enamel,{closed:true})
    q.sheet(2,30,(a,t)=>{const r=.0365+.004*a;return V(r*sin(t*TAU),.100+.0012*sin(a*PI),r*cos(t*TAU))},[.83,.82,.77],relic.enamel,{closed:true});q.disc(V(0,.004,0),V(0,-1,0),.0405,[.7,.7,.66],relic.enamel,24)
    q.disc(V(0,.052,0),U,.037,[.055,.028,.014],relic.enamel,24);q.tube(Array.from({length:9},(_,i)=>{const a=i/8*PI;return V(-.038-.026*sin(a),.052+.030*cos(a),0)}),.0058,8,[.83,.82,.77],relic.enamel)
    // Print faces the aisle.
    const [a0,b0,a1,b1]=rect('mug');const n=q.uv.length/2;q.sheet(6,14,(a,t)=>{const k=1.25+(t-.5)*1.5;return V(.0412*sin(k),.022+a*.062,.0412*cos(k))},[1,1,1],relic.card);for(let i=n;i<q.uv.length/2;i++){q.uv[2*i]=mix(a0,a1,q.uv[2*i]);q.uv[2*i+1]=mix(b0,b1,q.uv[2*i+1])}
  })
  spectacles(g,cm,s.H,[.10,.02,-.12])
  o.shade(u,v,.95,1.0,.8);o.shade(u+.05,v-.45,.7,.55,.6)
  // Time has moved in.
  const at=(x,y,z)=>V(x*.01,y*.01,z*.01).applyMatrix4(cm),H=p=>at(...apply(s.H,p))
  web(o,H([-6,-1,3]),at(-24,56,-8),at(-19,40,-22));web(o,H([6.4,-1,1]),at(24,58,-6),at(20,42,-24));web(o,at(-22,29,-12),at(-20,2,-20),at(-14,9,20));web(o,at(17,20,14),at(21,2,-18),at(14,9,34))
  web(o,V(u-.42,B+.88,-10.32),at(8,10,40),at(12,-8,43));web(o,V(cafe.desk.u-.33,B+1.42,-10.45),V(cafe.desk.u-.40,B+.90,-10.29),V(cafe.desk.u-.72,B+.92,-10.98));web(o,V(cafe.desk.u+.09,B+1.45,-10.42),V(cafe.desk.u+.42,B+.90,-10.32),V(cafe.desk.u+.40,B+1.35,-10.98))
}
// Turned down collar and the two rows of teeth of the zip.
function collar(g,C,m,tone=[.60,.24,.065]){
  const on=(x,y,z)=>{const p=apply(C,[x,y,z]);return V(p[0]*.01,p[1]*.01,p[2]*.01)}
  const line=new T.CatmullRomCurve3([on(8.6,1.5,10.6),on(8.6,8,9.0),on(8.4,13.2,5.2),on(8.4,16.8,-1),on(6.2,18.4,-7.6),on(0,18.9,-10.2),on(-6.2,18.4,-7.6),on(-8.4,16.8,-1),on(-8.4,13.2,5.2),on(-8.6,8,9.0),on(-8.6,1.5,10.6)])
  const c=on(0,14,-3),up=on(0,1,0).sub(on(0,0,0)).normalize()
  g.within(m,w=>{
    w.sheet(8,60,(s,t)=>{const p=line.getPoint(t),out=p.clone().sub(c);out.addScaledVector(up,-out.dot(up)).normalize();const k=sin(min(1,t*7)*PI/2)*sin(min(1,(1-t)*7)*PI/2),h=.020*k,wide=(.052+.020*(1-sin(t*PI)))*k,a=s*2.5
      return s<.35?p.addScaledVector(up,h*(s/.35)):p.addScaledVector(up,h-(s-.35)/.65*wide*.72+.004*sin(t*47)*k).addScaledVector(out,.006+(s-.35)/.65*wide*.75+.003*sin(t*31+s*3))},()=>tone,relic.cloth)
    for(const k of [-1,1]){const z=new T.CatmullRomCurve3([on(k*8.3,2,10.9),on(k*7.4,-6,12.0),on(k*4.6,-14,11.2),on(k*2.0,-21,8.6),on(k*.5,-25,6.6)]);for(let i=0;i<46;i++){const p=z.getPoint(i/45),t=z.getTangent(i/45),n=on(0,0,1).sub(on(0,0,0)).normalize(),x=t.clone().cross(n).normalize();w.within(new T.Matrix4().makeBasis(x,t,x.clone().cross(t)).setPosition(p),q=>q.box(V(0,0,0),[.0052,.0022,.0026],[.62,.58,.46],stuff.steel,.0004))}}
  })
}
function spectacles(g,m,H,[yaw,pitch,roll]){
  const e=new T.Matrix4().fromArray(H.map((v,i)=>i>11&&i<15?v*.01:v))
  g.within(m.clone().multiply(e).multiply(spin(.004,.012,.092,yaw,pitch,roll)),w=>{
    const tone=[.10,.075,.055]
    for(const k of [-1,1]){
      w.tube(Array.from({length:21},(_,i)=>{const a=i/20*TAU,c=cos(a),s=sin(a);return V(k*.033+.0255*Math.sign(c)*abs(c)**.75,.0205*Math.sign(s)*abs(s)**.75-.002,-.004*abs(c))}),.0023,7,tone,relic.plastic,[1,1],false)
      w.tube([V(k*.058,.004,-.003),V(k*.070,.004,-.018),V(k*.071,.002,-.075),V(k*.069,-.018,-.112)],.0020,6,tone,relic.plastic)
    }
    w.tube([V(-.0085,.003,0),V(0,.007,.003),V(.0085,.003,0)],.0021,6,tone,relic.plastic)
  })
}
// Between three points, spun from the first one.
export function web(o,a,b,c,k=1){
  const b1=b.clone().lerp(a,.02),sag=a.distanceTo(b)*.07
  o.sheet(6,8,(s,t)=>{const p=a.clone().lerp(b1.clone().lerp(c,t),s);p.y-=sag*sin(s*PI)*.6+sag*sin(t*PI)*s;return p},[k,0,0],veil.web,{scale:[1,1]})
}

// --- Christmas in the office -----------------------------------------------------------------------
export const tree={u:5.62,v:-10.42,h:1.50}
function christmas(g,o,fine){
  const {u,v,h}=tree,rand=dice(1224),green=[.10,.26,.13]
  g.tube([V(u,B,v),V(u,B+h-.06,v)],s=>.017-.009*s,8,[.20,.16,.10],relic.wood)
  for(let i=0;i<3;i++){const a=i/3*TAU+.4;g.tube([V(u,B+.17,v),V(u+.13*cos(a),B+.10,v+.13*sin(a)),V(u+.27*cos(a),B+.012,v+.27*sin(a))],.010,7,[.05,.16,.08],stuff.paint)}
  g.tube([V(u,B+.10,v),V(u,B+.20,v)],.026,12,[.05,.16,.08],stuff.paint)
  const spray=(p,d,l,wide)=>{
    const side=d.clone().cross(U).normalize(),up=side.clone().cross(d).normalize(),n=max(2,Math.round(3*fine<3?3:2)),bend=(s)=>p.clone().addScaledVector(d,l*s).addScaledVector(U,-.10*l*s*s*(1+s))
    g.wire([bend(0),bend(.5),bend(1)],.0022,[.14,.13,.08],stuff.rubber,4)
    for(let q=0;q<3;q++){const a=q/3*PI+.3,x=side.clone().multiplyScalar(cos(a)).addScaledVector(up,sin(a));g.sheet(4,2,(s,t)=>bend(s).addScaledVector(x,(t-.5)*2*wide*(1-.55*s**3)),(s)=>{const k=.65+.55*s;return green.map(c=>c*k)},relic.needles,{scale:[2,l/.055]})}
  }
  const tips=[]
  for(let i=0;i<8;i++){
    const s=i/7,y=mix(.30,h-.16,s),r=mix(.46,.10,s**.85),n=Math.round(mix(12,5,s))
    for(let j=0;j<n;j++){
      const a=(j+.5*(i%2)+.25*rand())/n*TAU,d=V(cos(a),mix(-.10,.30,s)-.08*rand(),sin(a)).normalize(),p=V(u,B+y+.03*rand(),v),l=r*(.88+.2*rand())
      spray(p,d,l,.042)
      for(const k of s<.75?[.45,.72]:[.55])for(const q of [-1,1]){const e=d.clone().applyAxisAngle(U,q*.75);spray(p.clone().addScaledVector(d,l*k).addScaledVector(U,-.10*l*k*k*(1+k)),e,l*(1-k)*.85+.03,.034)}
      tips.push([p.clone().addScaledVector(d,l*.97).addScaledVector(U,-.20*l),a,s,p.clone().addScaledVector(d,l*.55)])
    }
  }
  spray(V(u,B+h-.16,v),V(.02,1,.01).normalize(),.13,.030)
  // A string of diodes, wound around by somebody with too much time.
  const wind=t=>{const s=t**.92,a=t*TAU*7+.6,q=mix(.40,.07,s)*(1+.10*sin(t*61));return V(u+q*cos(a),B+mix(.30,h-.10,s)+.025*sin(t*93),v+q*sin(a))}
  g.tube(Array.from({length:130},(_,i)=>wind(i/129)),.0021,4,[.05,.12,.06],stuff.rubber,[1,1],false)
  const colours=[[2.6,.14,.08],[.16,1.9,2.6],[.25,2.3,.55],[2.5,1.25,.12],[2.0,2.2,2.5]]
  for(let i=0;i<58;i++){const p=wind((i+.5)/58),q=p.clone().sub(V(u,p.y,v)).normalize().multiplyScalar(.012),n=g.uv.length/2;g.ball(p.clone().add(q),.0058,colours[i%5],relic.blink,1.35,5,7);for(let k=n;k<g.uv.length/2;k++){g.uv[2*k]=i*.37%1;g.uv[2*k+1]=1.5}}
  g.wire([wind(0),V(u-.28,B+.05,v+.12),V(u-.55,B+.006,v-.12),V(u-.62,B+.05,v-.52),V(u-.60,B+.38,v-.56)],.003,[.05,.12,.06])
  // Tinsel is a strip of cut film.
  g.sheet(150,2,(s,t)=>{const a=s*TAU*4.3+2,k=s,q=mix(.44,.09,k)*(1+.05*sin(s*70)),p=V(u+q*cos(a),B+mix(.36,h-.12,k)-.030*abs(sin(a*2.5)),v+q*sin(a)),w=(t-.5)*.030;return p.add(V(w*cos(s*190),w*sin(s*190),w*sin(s*90)))},[.62,.64,.68],relic.foil)
  // Badges instead of baubles.
  const chosen=[2,6,10,13,17,20,24,28,33,37,41,46]
  badges.forEach((_,i)=>{
    const [p,a]=tips[chosen[i]%tips.length],out=V(cos(a),0,sin(a)),right=V(sin(a),0,-cos(a)).multiplyScalar(1),q=p.clone().addScaledVector(out,.012),l=.055+.03*(i%3),c=q.clone().add(V(0,-l-.048,0)),t=(rand()-.5)*.5
    const x=right.clone().multiplyScalar(cos(t)).addScaledVector(out,sin(t)).negate(),tilt=(rand()-.5)*.14,y=V(0,cos(tilt),0).addScaledVector(x,sin(tilt)).normalize()
    g.wire([q,q.clone().add(V(.004,-l*.6,0)),c.clone().addScaledVector(y,.046)],.0022,i%3?[.62,.08,.06]:[.10,.20,.45],relic.cloth,4)
    const x2=x.clone().addScaledVector(y,-x.dot(y)).normalize();g.card('badge'+i,c,x2,y,.060,.087,[1,1,1],relic.photo);const z=x2.clone().cross(y).multiplyScalar(-.0012);g.card('badge'+i,c.clone().add(z),x2.clone().negate(),y,.060,.087,[.5,.5,.5],relic.card)
  })
  o.shade(u,v,1.0,1.0,.75)
  {const c=V(u-.30,B+.97,v+.36),x=V(.80,0,.60),y=V(.035,.998,-.047).normalize();g.card('kidney',c,x,y,.235,.142);g.card('kidney',c.clone().add(V(.0009,0,-.0012)),x.clone().negate(),y,.235,.142,[.55,.55,.52],relic.card);for(const k of [-1,1])g.wire([c.clone().addScaledVector(x,k*.095).addScaledVector(y,.066),c.clone().addScaledVector(x,k*.05).add(V(0,.15,0)),c.clone().add(V(.05,.25,-.08))],.0013,[.60,.08,.06],relic.cloth,4)}
  // Presents from the stores.
  {const k=g.uv.length;g.within(place(u-.24,0,v+.26,.5),w=>w.box(V(0,.075,0),[.24,.15,.18],[.52,.38,.22],relic.card,.006));g.uv.fill(0,k)}
  g.within(place(u+.22,0,v+.24,-.4),w=>w.box(V(0,.05,0),[.17,.10,.21],[.55,.09,.07],relic.foil,.004).box(V(0,.052,0),[.022,.104,.214],[.75,.62,.25],relic.foil,.003).box(V(0,.052,0),[.174,.104,.022],[.75,.62,.25],relic.foil,.003))
}

// --- Employee of the month ----------------------------------------------------------------------------
export const wall={u:-4.0,v:-11}
function honours(g,o){
  const {u,v}=wall,z=v+.03
  g.box(V(u,B+1.68,v+.012),[2.02,1.86,.022],[.13,.24,.17],relic.cloth,.004)
  for(const k of [-1,1])g.box(V(u+k*1.02,B+1.68,v+.018),[.035,1.93,.036],[.46,.32,.18],relic.wood,.006)
  for(const y of [.735,2.625])g.box(V(u,B+y,v+.018),[2.075,.035,.036],[.46,.32,.18],relic.wood,.006)
  g.card('title',V(u,B+2.465,z+.004),R,U,1.62,.226);g.card('winner',V(u,B+2.300,z+.004),R,U,.98,.092)
  for(let i=0;i<6;i++){
    const x=u+(i%3-1)*.655,y=B+(i<3?1.945:1.185),w=.40,h=.50,gold=i===5?[.62,.50,.24]:[.40,.27,.14],lean=[.004,-.006,.010,0,-.035,0][i],a=V(cos(lean),sin(lean),0),b=V(-sin(lean),cos(lean),0),at=(p,q,d=0)=>V(x,y,z+d).addScaledVector(a,p).addScaledVector(b,q),kind=i===5?stuff.steel:relic.wood
    g.within(new T.Matrix4().makeBasis(a,b,V(0,0,1)).setPosition(x,y,z),f=>{
      for(const k of [-1,1])f.box(V(k*(w/2+.010),0,.010),[.034,h+.054,.032],gold,kind,.007).box(V(0,k*(h/2+.010),.010),[w+.054,.034,.032],gold,kind,.007)
    })
    if(i<5){g.face(at(-w/2,-h/2),at(w/2,-h/2),at(w/2,h/2),at(-w/2,h/2),[.80,.77,.68],relic.plastic);g.card('photo'+i,at(0,.012,.003),a,b,w-.055,(w-.055)*1.228,[1,1,1],relic.photo)}
    else g.face(at(-w/2,-h/2,.003),at(w/2,-h/2,.003),at(w/2,h/2,.003),at(-w/2,h/2,.003),[.9,.9,.9],relic.mirror)
    g.card('month'+i,V(x,y-.318,z+.004),R,U,.40,.104)
    // Red bow, as it is proper.
    if(i===3||i===5){const c=at(w/2-.01,h/2-.005,.034);for(const s of [-1,1])g.sheet(6,4,(p,q)=>c.clone().add(V(s*(.004+.050*sin(p*PI)*(.6+.4*q)),(q-.5)*.040*(.35+sin(p*PI))+.004,.010*sin(p*PI)+.004)),[.62,.06,.05],relic.foil).sheet(5,2,(p,q)=>c.clone().add(V(s*(.012+.026*p)+(q-.5)*.020,-.075*p,.004)),[.55,.05,.04],relic.foil);g.ball(c,.010,[.6,.05,.04],relic.foil,1,5,8)}
  }
  // Two picture lights.
  for(const k of [-1,1]){const x=u+k*.52;g.tube([V(x,B+2.64,v+.03),V(x,B+2.78,v+.05),V(x,B+2.80,v+.20)],.008,7,[.55,.40,.18],stuff.steel);g.tube([V(x-.22,B+2.79,v+.215),V(x+.22,B+2.79,v+.215)],.022,10,[.55,.40,.18],stuff.steel);g.box(V(x,B+2.772,v+.219),[.40,.010,.020],[2.1,1.75,1.15],stuff.lamp,.002)}
}

// --- Lockers -------------------------------------------------------------------------------------------------
export const lockers={u0:-3.35,step:.42,v:-.915,n:6}
function wardrobe(g,o){
  const {u0,step,v,n}=lockers,grey=[.30,.36,.38],deep=.46,rand=dice(9)
  g.box(V(u0-step*n/2,B+.06,v-deep/2),[step*n+.02,.12,deep-.04],[.10,.105,.11],stuff.paint,.006)
  for(let i=0;i<n;i++){
    const u=u0-step*(i+.5),open=i===2,w=step-.008
    for(const k of [-1,1])g.box(V(u+k*(step/2-.004),B+1.02,v-deep/2),[.008,1.80,deep],grey,stuff.paint,.002)
    g.box(V(u,B+1.02,v-.006),[w,1.80,.010],grey,stuff.paint,.002);for(const y of [.125,1.915])g.box(V(u,B+y,v-deep/2),[w,.012,deep],grey,stuff.paint,.002)
    const leaf=q=>{
      // Origin at the hinge, x along the door, z to the outside.
      q.box(V(w/2,0,0),[w-.012,1.775,.016],grey.map(c=>c*(1.05+.12*rand())),stuff.paint,.004)
      for(const y of [.72,-.72])for(let k=0;k<5;k++)q.box(V(w/2,y-.05+k*.024,.010),[.17,.007,.006],[.035,.036,.038],stuff.rubber,.001)
      q.box(V(w-.055,0,.014),[.026,.10,.012],[.45,.45,.46],stuff.steel,.004);if(i!==5)q.tube([V(w-.055,-.055,.016),V(w-.055,-.062,.034),V(w-.055,-.088,.034),V(w-.055,-.098,.022)],.0035,6,[.6,.6,.6],stuff.steel).box(V(w-.055,-.108,.022),[.030,.032,.013],[.55,.42,.14],stuff.steel,.004)
      q.sign('locker'+i,V(w/2,.52,.0095),R,U,.20,.070,[1,1,1],relic.card);for(const y of [.6,-.6])q.tube([V(0,y-.03,.002),V(0,y+.03,.002)],.008,7,[.4,.4,.4],stuff.steel)
    }
    // Seen from the hall the hinge is on the left, at larger u.
    g.within(new T.Matrix4().makeTranslation(u+w/2,B+1.02,v-deep-.004).multiply(new T.Matrix4().makeRotationY(PI-(open?1.95:i===4?.10:0))),leaf)
    if(open)belongings(g,o,u,v,deep,w)
  }
  g.box(V(u0-step*n/2,B+1.935,v-deep/2),[step*n+.03,.02,deep+.03],grey,stuff.paint,.004)
  o.shade(u0-step*n/2,v-.38,step*n+.3,1.1,.75)
  // Emergency lamp above them.
  const c=u0-step*2.5
  g.box(V(c,B+2.56,front+.03),[.34,.15,.06],[.80,.80,.76],relic.plastic,.010);g.box(V(c,B+2.56,front+.063),[.30,.11,.012],[.55,1.75,.85],stuff.lamp,.004)
  g.within(place(c,2.27,v-deep+.34,PI,0),q=>{q.box(V(0,0,-.012),[1.02,.170,.016],[.5,.5,.5],stuff.steel,.003);q.card('limbs',V(0,0,-.003),R,U,.98,.1455)})
  // A bench to sit down and count.
  const bv=v-1.25
  for(const k of [-.62,.62])for(const z of [-.12,.12])g.tube([V(c+k,B,bv+z),V(c+k,B+.42,bv+z*.8)],.013,7,[.3,.31,.32],stuff.paint)
  for(const z of [-.095,0,.095])g.box(V(c,B+.435,bv+z),[1.5,.026,.082],[.55,.40,.23],relic.wood,.006)
  o.shade(c,bv,1.6,.45,.6)
}
const front=-.912
function belongings(g,o,u,v,deep,w){
  const mid=v-deep/2
  g.box(V(u,B+1.58,mid),[w-.01,.012,deep-.02],[.30,.36,.38],stuff.paint,.002)
  // The present: a doll's shape would be a hint, so it is a box with a bow of string.
  g.within(place(u+.02,.24,mid-.03,.22,0,0),q=>{
    const n0=q.uv.length/2
    q.box(V(0,0,0),[.27,.22,.20],[1,1,1],relic.card,.008)
    for(let i=n0;i<q.uv.length/2;i++){const [x,y]=onLabel('news',.1+.8*q.uv[2*i],.1+.8*q.uv[2*i+1]);q.uv[2*i]=x;q.uv[2*i+1]=y}
    const twine=[.55,.40,.22];q.box(V(0,0,0),[.274,.224,.006],twine,relic.cloth,.002).box(V(0,0,0),[.006,.224,.204],twine,relic.cloth,.002)
    for(const k of [-1,1])q.wire([V(0,.113,0),V(k*.03,.135,.008),V(k*.050,.122,.012),V(k*.022,.114,.006),V(0,.113,0)],.0024,twine,relic.cloth,5).wire([V(0,.113,0),V(k*.03,.116,.02),V(k*.055,.112,.05)],.0024,twine,relic.cloth,5)
    q.card('gift',V(-.045,.06,-.1035),V(-.99,.10,0),V(.10,.99,0),.115,.049)
  })
  o.patch(V(u,B+.132,mid),R,V(0,0,-1),w,deep,[.8,0,0],veil.shadow)
  // Coat on a hook, thermos and a rolled up magazine on the shelf.
  g.sheet(18,26,(s,t)=>{const a=(t-.5)*2,h=1.50-s*.74,q=(.13+.035*sin(s*3)+.012*sin(t*31+s*2)*s)*(1-.72*exp(-s*9));return V(u+a*q,B+h,mid+.13-(.05+.10*sqrt(max(0,1-a*a)))*(.5+.6*s)+.012*sin(t*23))},(s,t)=>{const k=.55+.45*abs(sin(t*15.5+s));return [.15*k,.17*k,.24*k]},relic.cloth)
  g.tube([V(u-.09,B+1.587,mid-.05),V(u-.09,B+1.80,mid-.05),V(u-.09,B+1.86,mid-.05)],s=>.040*(s>.84?.72:1),16,[.16,.34,.24],relic.enamel)
  g.tube([V(u+.02,B+1.615,mid-.16),V(u+.13,B+1.615,mid+.10)],.026,10,[.70,.66,.58],relic.card,[0,0])
}

// --- Vendelin Kos ------------------------------------------------------------------------------------------------
// A rack in the cross passage has been emptied for him. He looks out of it.
export const niche={u:4.01,v:-36,half:.45,low:.14,high:2.30,deep:.86}
function vendelin(g,o,fine){
  const {u,v,half,low,high,deep}=niche,rand=dice(1810),dark=[.060,.063,.068],steel=[.20,.21,.22]
  // Lining of the hole.
  const y0=B+low,y1=B+high,b=v-deep,face=(p,q,r,s)=>g.face(p,q,r,s,dark,stuff.paint)
  face(V(u-half,y0,b),V(u+half,y0,b),V(u+half,y1,b),V(u-half,y1,b));face(V(u-half,y0,v),V(u-half,y0,b),V(u-half,y1,b),V(u-half,y1,v));face(V(u+half,y0,b),V(u+half,y0,v),V(u+half,y1,v),V(u+half,y1,b));face(V(u-half,y1,b),V(u+half,y1,b),V(u+half,y1,v),V(u-half,y1,v));face(V(u-half,y0,v),V(u+half,y0,v),V(u+half,y0,b),V(u-half,y0,b))
  for(const k of [-1,1]){
    g.box(V(u+k*(half+.005),B+(low+high)/2,v+.004),[.040,high-low+.06,.050],steel,stuff.steel,.006);g.box(V(u+k*(half-.045),B+(low+high)/2,v-.13),[.030,high-low,.030],steel,stuff.steel,.004)
    for(let i=0;i<34;i++)g.box(V(u+k*(half-.045),B+low+.08+i*.062,v-.114),[.013,.013,.002],[.006,.006,.006],stuff.rubber,.0004)
  }
  for(const y of [low-.012,high+.012])g.box(V(u,B+y,v+.004),[half*2+.05,.040,.050],steel,stuff.steel,.006)
  g.box(V(u,B+high-.022,v-.10),[.62,.024,.05],[1.3,1.75,1.95],stuff.lamp,.004)
  // Wall of sockets behind him.
  const socket=[]
  for(let i=0;i<9;i++)for(let j=0;j<12;j++){
    const x=u-.36+j*.0655,y=B+.80+i*.150
    if(j===0)g.box(V(u,y,b+.012),[.80,.110,.018],[.115,.12,.128],stuff.paint,.003)
    g.box(V(x,y,b+.024),[.026,.022,.010],[.02,.02,.022],relic.plastic,.002);socket.push(V(x,y,b+.034))
    if(rand()<.7){const n=g.uv.length/2;g.box(V(x+.018,y+.014,b+.024),[.004,.004,.004],[[.3,1.6,2.2],[.3,2.2,.6],[2.4,1.0,.15]][floor(rand()*2.4)],relic.blink,.0008);for(let k=n;k<g.uv.length/2;k++){g.uv[2*k]=i*.11+j*.37;g.uv[2*k+1]=2.5}}
  }
  // He sits on an empty housing. Numbers run across its front.
  g.box(V(u,B+.315,v-.36),[.80,.33,.60],[.135,.14,.148],stuff.paint,.008);g.box(V(u,B+.487,v-.36),[.62,.020,.50],[.09,.09,.095],relic.cloth,.008)
  g.box(V(u,B+.315,v-.055),[.33,.215,.018],[.03,.03,.032],relic.plastic,.004)
  for(let i=0;i<3;i++)g.face(V(u-.145,B+.243+i*.062,v-.0445),V(u+.145,B+.243+i*.062,v-.0445),V(u+.145,B+.293+i*.062,v-.0445),V(u-.145,B+.293+i*.062,v-.0445),[9,i*.31+.1,i===1?1:0],relic.digits)
  g.card('numbers',V(u,B+.170,v-.0445),R,U,.27,.047)
  // A shelf for the arm that still works.
  g.box(V(u-.365,B+.712,v-.14),[.155,.022,.42],[.30,.31,.32],stuff.steel,.004);g.box(V(u-.365,B+.698,v+.072),[.155,.05,.016],[.34,.35,.36],stuff.steel,.004)
  const C=place3([0,46,-6],0,.02,0),m=place(u,.50,v-.36,0),wr=[-35.5,26.2,22.5],lie={along:[-.10,-.10,1],back:[-.06,1,.10]}
  const s=sitter({chest:C,head:[-.14,.10,.07],open:.16,hip:[[9,8,-2],[-9,8,-2]],knee:[[21,8,40],[-20,8,41]],ankle:[[22,-37,44],[-23,-37,45]],feet:[[.22],[-.26]],
    elbow:[[25,34,-3],[-31.5,28.5,-3]],wrist:[[20,13.5,18],wr],
    hands:[{along:[-.10,-.30,1],back:[.30,1,.3],bend:[[.3,.2,0,.15],[.35,.40,.25],[.4,.45,.3],[.42,.5,.3],[.45,.5,.35]]},{...lie,skip:1,bend:[[.25,.2,0,.2],[0,0,0],[.16,.30,.22],[.18,.32,.24],[.22,.34,.25]]}],
    socks:[[[.36,.34,.30],[.30,.10,.08],2,true],[[.36,.34,.30],[.30,.10,.08],7,false]],seed:7},fine)
  g.graft(s.bones,relic.bone,m).graft(s.socks,relic.cloth,m)
  // Whose blood it is, the dog did not say.
  const plain=orange(6,[.80,.33,.09]);g.graft(s.cloth((x,y,z,n,a)=>{const c=plain(x,y,z,n,a),k=smooth(lumps(x*.16+3,y*.16,z*.16)*.6+lumps(x*.5,y*.5,z*.5)*.4,.46,.60)*max(smooth(y,6,14)*(1-smooth(y,34,48))*smooth(z,-6,6),smooth(abs(x),24,30)*(1-smooth(y,38,46)))*.85;return [mix(c[0],.085*a,k),mix(c[1],.018*a,k),mix(c[2],.012*a,k)]},1.12),relic.suit,m)
  collar(g,C,m)
  const X=[C[0],C[1],C[2]],Y=[C[4],C[5],C[6]],on=(x,y,z)=>apply(C,[x,y,z])
  g.graft(decal(s.suit.field,on(10.6,1.5,16),X,Y,8.6,3.36,[...onLabel('kos',0,0),...onLabel('kos',1,1)],{lift:.16}),relic.card,m)
  // Cables. They have found their way between the ribs and into the skull.
  const at=p=>V(p[0]*.01,p[1]*.01,p[2]*.01).applyMatrix4(m),H=p=>at(apply(s.H,p)),paints=[[.035,.036,.04],[.035,.036,.04],[.04,.04,.045],[.05,.14,.30],[.42,.33,.05],[.36,.05,.04],[.05,.20,.10],[.30,.31,.32]],any=()=>paints[floor(rand()*8)]
  for(let i=0;i<34;i++){
    const side=i%2?1:-1,k=1+floor(rand()*8),y=14-2.62*k-rand()*2,q=socket[floor(rand()*socket.length)].clone(),r=.0032+.0034*rand()
    if(rand()<.6){
      const x=side*(1.8+rand()*5),lip=at(apply(C,[side*(9.5+rand()*4.5),y+4,13+rand()*4])),over=V(u+side*(.27+.11*rand()),q.y+.1,v-.55+.2*rand())
      g.cable([q,q.clone().add(V(0,-.02,.06)),over,lip,at(apply(C,[x,y,11.5])),at(apply(C,[x*.8,y-1,5.5]))],r,any(),18)
    }else{
      const end=at(apply(C,[side*(3+rand()*5),y-1,-4+rand()*4])),a=q.clone().lerp(end,.35),b2=q.clone().lerp(end,.75),sag=.05+.12*rand();a.y-=sag;a.z+=.05;b2.y-=sag*.35
      g.cable([q,q.clone().add(V(0,-.01,.05)),a,b2,end],r,any())
    }
  }
  for(let i=0;i<24;i++){
    const a=(i+.5)/24*PI*1.25-PI*.125,q=.55+.45*rand(),e=[7.0*cos(a)*q,4.0+6.6*sin(a)*q,-8.6+3.4*q*q*(1-.5*abs(sin(a)))],n=[e[0]*.5,(e[1]-3)*.4],r=.0032+.0036*rand(),z=H(e),far=H([e[0]+n[0]*1.4,e[1]+n[1]*1.4,e[2]-5]),top=V(u+(rand()-.5)*.74,B+high-.01,v-.35-.40*rand())
    g.cable([top,top.clone().add(V(0,-.05,0)),top.clone().lerp(far,.55).add(V((rand()-.5)*.10,-.03-.05*rand(),-.03)),far,z],r,any());g.tube([far.clone().lerp(z,.45),z.clone().lerp(far,-.12)],r*1.9,7,[.05,.05,.055],relic.plastic)
  }
  // What he sees with now.
  for(const k of [-1,1]){const n=g.uv.length/2;g.ball(H([k*3.15,1.8,5.6]),.0062,[1.5,3.6,4.4],relic.blink,1,7,10);for(let i=n;i<g.uv.length/2;i++){g.uv[2*i]=.2;g.uv[2*i+1]=2.5}g.tube([H([k*3.05,1.8,5.2]),H([k*2.9,1.9,3.6])],.0046,7,[.05,.05,.055],relic.plastic)}
  // One finger has not been told.
  const finger=new Relics(),y=V(...lie.along).normalize(),z=V(...lie.back);z.addScaledVector(y,-z.dot(y)).normalize()
  const lift=y.clone().cross(z),w=m.clone().multiply(new T.Matrix4().makeBasis(lift.clone().negate(),y,z).setPosition(...wr.map(q=>q*.01))),part=hand([0,[.20,.34,.22]],{only:1,seed:17})
  finger.graft(part,relic.bone,w)
  const knuckle=V(...part.knuckle.map(q=>q*.01)).applyMatrix4(w),axis=lift.transformDirection(m)
  // Leash, bowl, and where the dog has been.
  const lu=u+half+.075,hook=V(lu,B+1.62,v+.045)
  g.wire([V(lu,B+1.64,v+.005),V(lu,B+1.63,v+.05),V(lu,B+1.65,v+.06)],.004,[.6,.6,.6],stuff.steel,7)
  const strap=(pts,wide,tint)=>{const line=new T.CatmullRomCurve3(pts);g.sheet(60,2,(s,t)=>{const p=line.getPoint(s),d=line.getTangent(s),x=d.clone().cross(V(0,0,1)).normalize();return p.addScaledVector(x,(t-.5)*wide).add(V(0,0,.0025*sin(t*PI)))},tint,relic.leather,{scale:[0,0]})}
  strap([hook,V(lu-.030,B+1.50,v+.052),V(lu-.034,B+1.34,v+.050),V(lu-.010,B+1.22,v+.052),V(lu+.010,B+1.00,v+.050),V(lu-.020,B+.82,v+.055),V(lu+.040,B+.72,v+.06),V(lu+.062,B+.86,v+.056),V(lu+.045,B+1.10,v+.054),V(lu+.055,B+1.40,v+.052),hook],.019,[.50,.07,.05])
  g.wire([V(lu-.020,B+.80,v+.058),V(lu-.024,B+.755,v+.066),V(lu-.012,B+.735,v+.066),V(lu-.006,B+.765,v+.062),V(lu-.020,B+.80,v+.058)],.0028,[.7,.7,.68],stuff.steel,6)
  const bu=u+.80,bv=v+.33
  g.tube([V(bu,B+.002,bv),V(bu,B+.055,bv),V(bu,B+.060,bv)],s=>.125-.022*s,30,[.62,.64,.66],relic.enamel,[1,1],false);g.tube([V(bu,B+.058,bv),V(bu,B+.018,bv)],s=>.098-.018*s,30,[.55,.57,.59],relic.enamel,[1,1],false);g.disc(V(bu,B+.018,bv),U,.082,[.50,.52,.54],relic.enamel,26)
  {const k=g.uv.length/2;g.sheet(3,12,(s,t)=>{const q=(t-.5)*1.15,r=.1215-.018*s;return V(bu+r*sin(q),B+.012+s*.036,bv+r*cos(q))},[1,1,1],relic.card);for(let i=k;i<g.uv.length/2;i++)[g.uv[2*i],g.uv[2*i+1]]=onLabel('ferda',g.uv[2*i],g.uv[2*i+1])}
  // First aid, open and empty.
  {const x=3.22,h=1.42,white=[.36,.36,.34];g.box(V(x,B+h,v+.008),[.35,.42,.012],white,relic.enamel,.004)
    for(const k of [-1,1])g.box(V(x+k*.171,B+h,v+.055),[.010,.42,.10],white,relic.enamel,.003).box(V(x,B+h+k*.206,v+.055),[.35,.010,.10],white,relic.enamel,.003)
    g.box(V(x,B+h+.01,v+.05),[.332,.006,.085],[.40,.42,.42],relic.plastic,.001);g.card('aid',V(x+.01,B+h-.095,v+.0195),V(.998,.06,0),V(-.06,.998,0),.27,.171,[.52,.52,.50])
    g.within(new T.Matrix4().makeTranslation(x-.176,B+h,v+.108).multiply(new T.Matrix4().makeRotationY(-2.15)),q=>{q.box(V(.172,0,0),[.342,.42,.012],white,relic.enamel,.004);for(const d of [-1,1])q.box(V(.172,0,d*.0075),[.17,.052,.002],[.10,.45,.22],relic.enamel,.0005).box(V(.172,0,d*.0075),[.052,.17,.002],[.10,.45,.22],relic.enamel,.0005)})}
  // Suggestions, on the other side of the passage.
  {const x=3.42,h=1.30,w1=-33.2;g.box(V(x,B+h,w1-.07),[.30,.36,.14],[.16,.30,.46],relic.enamel,.010);g.box(V(x,B+h+.181,w1-.07),[.15,.004,.014],[.01,.01,.01],stuff.rubber,.001);g.card('ideas',V(x,B+h+.085,w1-.1415),X_,U,.25,.075);g.box(V(x,B+h-.10,w1-.143),[.030,.036,.010],[.62,.50,.20],stuff.steel,.003)
    g.card('reply',V(x-.015,B+h+.225,w1-.07),V(-.996,.08,0),V(.08,.996,0),.235,.092);g.card('reply',V(x-.015,B+h+.225,w1-.0685),V(.996,-.08,0),V(.08,.996,0),.235,.092,[.7,.7,.68])}
  o.shade(u,v+.22,1.0,.75,.75);o.shade(bu,bv,.36,.36,.7);o.patch(V(u,B+.006,v+.30),R,V(0,0,-1),1.5,1.1,[.85,0,0],veil.stain)
  const tracks=new T.CatmullRomCurve3([V(u+.45,0,v+.42),V(u-.2,0,v+1.1),V(u-1.7,0,v+1.7),V(2.0,0,-32.5),V(1.5,0,-28),V(1.75,0,-22),V(1.45,0,-15),V(1.7,0,-10),V(1.2,0,-6.9)]),long=tracks.getLength()
  for(let i=0;i<150;i++){const s=i*.205;if(s>long)break;const p=tracks.getPointAt(s/long),d=tracks.getTangentAt(s/long),x=V(-d.z,0,d.x),q=i%2?1:-1;o.patch(V(p.x+x.x*q*.055,B+.0055,p.z+x.z*q*.055),x.clone().negate(),d,.072,.080,[(.95*exp(-s*.075)+.10)*(.7+.5*rand()),0,0],veil.paw)}
  web(o,at([-33,55,10]),at([-30,33,0]),V(u-half,B+1.35,v-.02),.6);web(o,V(u+half,B+1.95,v-.03),V(u+half,B+1.30,v-.03),V(u+half-.03,B+1.9,v-.75),.5)
  return {pack:finger.pack(),knuckle:knuckle.toArray(),axis:axis.toArray()}
}

// --- Job interviews -------------------------------------------------------------------------------------------------
export const studio={u:-4.0,v:-34.55,wall:-36}
function interviews(g,o,fine){
  const {u,v,wall:w0}=studio,vinyl=[.22,.42,.36],rand=dice(99),frame=[.55,.56,.56],iron=[.24,.25,.26]
  // Nine old monitors on a shelf.
  for(const k of [-1,1])for(const z of [.04,.42])g.box(V(u+k*.82,B+1.10,w0+z),[.035,2.20,.035],iron,stuff.paint,.004)
  for(let r=0;r<3;r++){
    const y=.62+r*.53
    g.box(V(u,B+y-.015,w0+.23),[1.66,.028,.44],iron,stuff.paint,.004)
    for(let c=0;c<3;c++){
      const x=u+(c-1)*.535,i=r*3+c,n=i<4?i:i-1,turn=[.10,0,-.10][c]+(rand()-.5)*.06,tone=[[.58,.55,.46],[.50,.49,.45],[.30,.31,.32]][floor(rand()*3)]
      g.within(place(x,y+.225,w0+.24,turn),q=>{
        q.box(V(0,0,-.02),[.49,.43,.34],tone,relic.plastic,.030)
        for(const k of [-1,1]){q.box(V(k*.222,.0,.158),[.046,.43,.028],tone,relic.plastic,.010);q.box(V(0,k*.194,.158),[.49,.042,.028],tone,relic.plastic,.010)}
        q.box(V(.185,-.193,.175),[.012,.008,.006],[.3,2.2,.6],relic.blink,.001);for(let k=0;k<3;k++)q.tube([V(.08+k*.03,-.193,.172),V(.08+k*.03,-.193,.182)],.008,10,[.12,.12,.12],relic.plastic)
        const s0=q.uv.length/2
        q.sheet(8,10,(s,t)=>V((t-.5)*.402,(s-.5)*.348,.162-.018*((2*t-1)**2+(2*s-1)**2)),[(i+.5)/9.5,i===4?1:0,0],relic.crt)
        for(let k=s0;k<q.uv.length/2;k++)[q.uv[2*k],q.uv[2*k+1]]=onLabel('sleep'+n,q.uv[2*k],q.uv[2*k+1])
      })
      for(let k=0;k<2;k++)g.wire([V(x+k*.04,B+y+.2,w0+.06),V(x+.05+k*.05,B+y-.02,w0+.03),V(x-.1+.2*rand(),B+.12,w0+.05)],.005,[.04,.04,.045])
    }
  }
  g.box(V(u,B+2.33,w0+.42),[1.54,.29,.018],[.09,.095,.10],stuff.paint,.004);g.card('question',V(u,B+2.33,w0+.4305),R,U,1.50,.26)
  o.shade(u,w0+.22,2.0,.9,.8)
  // The chair. It came from a dentist, the straps are newer.
  const cushion=(a,b,c,r,seams=0)=>sculpt((x,y,z)=>{
    const e=abs(x)-a+r,f=abs(y)-b+r,h=abs(z)-c+r,E=max(e,0),F=max(f,0),H=max(h,0),t=(x+a)/(2*a)*seams,gap=abs(t-Math.round(t))*2*a/max(1,seams)
    return sqrt(E*E+F*F+H*H)+min(max(e,f,h),0)-r+(seams&&t>.4&&t<seams-.4?.5*exp(-((gap/.8)**2)):0)+.25*lumps(x*.2,y*.3,z*.2)
  },[-a-1,-b-1,-c-1],[a+1,b+1,c+1],1.7*fine,{dark:3,paint:(x,y,z,n,s)=>{const k=mix(.35,1,s)*(.75+.4*lumps(x*.12+3,y*.2,z*.12)),t=smooth(lumps(x*.35,y*.35,z*.35+9),.62,.74);return [mix(vinyl[0],.42,t)*k,mix(vinyl[1],.36,t)*k,mix(vinyl[2],.26,t)*k,.45,1]}})
  const base=place(u,0,v,PI-.12),band=[.30,.15,.075]
  g.within(base,q=>{
    q.tube([V(0,0,-.02),V(0,.035,-.02),V(0,.055,-.02)],s=>.33-.10*(s>.7?1:0),30,[.62,.63,.60],relic.enamel);q.tube([V(0,.05,-.02),V(0,.42,-.02)],.075,18,frame,relic.enamel);q.tube([V(0,.05,-.02),V(0,.24,-.02)],.095,18,[.10,.10,.10],stuff.rubber)
    q.box(V(0,.435,0),[.40,.05,.46],frame,relic.enamel,.012)
    q.graft(cushion(25,5.5,26,4,4),relic.leather,spin(0,.515,.01,0,-.06))
    q.graft(cushion(24,34,5,3.6,4),relic.leather,spin(0,.89,-.335,0,-.26))
    q.within(spin(0,.89,-.335,0,-.26),l=>l.box(V(0,-.02,-.062),[.40,.60,.022],frame,relic.enamel,.010))
    q.graft(cushion(13,8.5,4.4,3.4),relic.leather,spin(0,1.335,-.435,0,-.18));for(const k of [-1,1])q.tube([V(k*.05,1.12,-.43),V(k*.05,1.33,-.47)],.008,8,frame,stuff.steel)
    q.graft(cushion(21,4,20,3.2,4),relic.leather,spin(0,.315,.42,0,1.02));q.box(V(0,.115,.545),[.36,.02,.16],[.13,.13,.135],stuff.tread,.006)
    for(const k of [-1,1]){
      for(const z of [-.12,.16])q.tube([V(k*.26,.47,z),V(k*.315,.50,z),V(k*.32,.70,z*.85)],.014,8,frame,stuff.steel)
      q.graft(cushion(4.4,2.4,21,2.0),relic.leather,spin(k*.32,.725,.02))
      // Straps, open for now.
      for(const z of [.12,-.08]){q.sheet(16,3,(s,t)=>{const a=s*2.6-.35,r=.066+.018*s;return V(k*.32+k*r*cos(a)*(1+.25*s),.725+r*sin(a)*1.05,z+(t-.5)*.040+.012*s)},band,relic.leather,{scale:[0,0]});q.box(V(k*.387,.712,z),[.008,.030,.046],[.62,.62,.6],stuff.steel,.002)}
    }
    // Belt over the chest hangs down on one side, a crown of wires waits above.
    const belt=new T.CatmullRomCurve3([V(.235,.98,-.31),V(.29,.90,-.20),V(.33,.62,-.19),V(.35,.30,-.16),V(.42,.05,-.10),V(.55,.012,.0)])
    q.sheet(26,3,(s,t)=>belt.getPoint(s).add(V((t-.5)*.010,(t-.5)*.02,(t-.5)*.055)),band,relic.leather,{scale:[0,0]})
    q.sheet(3,40,(s,t)=>{const a=t*TAU;return V(.105*sin(a),1.58+(s-.5)*.030,-.40+.125*cos(a))},[.66,.66,.64],stuff.steel,{closed:true})
    for(let i=0;i<10;i++){const a=(i+.5)/10*TAU,p=V(.105*sin(a),1.58,-.40+.125*cos(a));q.tube([p,p.clone().add(V(-.030*sin(a),-.006,-.034*cos(a)))],s=>.0065-.0045*s,7,[.7,.7,.68],stuff.steel);q.wire([p,p.clone().add(V(.03*sin(a),.10,.03*cos(a)-.03)),V(.02*sin(a),1.86,-.60),V(0,1.98,-.66)],.0028,[[.40,.05,.04],[.05,.05,.055],[.05,.14,.30]][i%3])}
    q.tube([V(0,1.10,-.47),V(0,1.55,-.62),V(0,1.98,-.66),V(0,2.12,-.50),V(0,2.10,-.10)],.016,10,frame,relic.enamel);q.tube([V(0,1.58,-.525),V(0,1.60,-.615)],.008,7,frame,stuff.steel)
    q.within(spin(0,2.06,-.04,0,.18),l=>{l.tube([V(0,.05,0),V(0,.02,0),V(0,-.03,0)],s=>.05+.11*s,28,[.60,.61,.58],relic.enamel);l.disc(V(0,-.029,0),V(0,-1,0),.145,[2.3,2.35,2.15],stuff.lamp,28)})
    // The seat is reserved.
    q.card('queue',V(0,.592,.0),V(-.995,0,-.10),V(.095,.30,-.95).normalize(),.24,.162,[.62,.62,.60]);q.within(spin(.32,.757,.16,.2,-.20),l=>{l.box(V(0,0,0),[.225,.006,.31],[.36,.25,.14],relic.wood,.002);l.card('form',V(0,.0045,-.006),V(-1,0,0),V(0,0,1),.20,.281,[.62,.62,.60]);l.box(V(0,.008,.145),[.10,.010,.022],[.6,.6,.6],stuff.steel,.003)})
  })
  o.shade(u,v,1.2,1.35,.8)
  // Light of the lamp in the dust.
  {const c=V(0,2.02,-.045).applyMatrix4(base);o.sheet(1,28,(s,t)=>{const a=t*TAU,r=.14+.44*s;return V(c.x+r*sin(a),c.y-s*1.45,c.z+r*cos(a))},[.030,.031,.028],veil.beam,{closed:true,scale:[0,1]})}
  o.patch(V(u+.55,B+.005,v+.45),V(.8,0,.6),V(.6,0,-.8),.42,.36,[.6,0,0],veil.stain)
  // Notices for the next one, on the back of the last row.
  g.card('interview',V(-4.55,B+1.50,-33.212),X_,U,.62,.507);g.card('poster',V(-3.48,B+1.32,-33.212),X_,U,.62,.883)
}

// Somebody was in no state to walk.
function dragged(o){
  const line=new T.CatmullRomCurve3([V(.75,0,-5.9),V(.85,0,-7.6),V(1.15,0,-10.5),V(1.05,0,-14),V(1.45,0,-18.5),V(1.60,0,-23),V(2.05,0,-26.5),V(2.62,0,-28.6),V(3.05,0,-29.5)]),long=line.getLength(),first=o.uv.length/2
  o.sheet(170,4,(s,t)=>{const p=line.getPointAt(s),d=line.getTangentAt(s);return V(p.x-d.z*(t-.5)*.44,B+.0042,p.z+d.x*(t-.5)*.44)},s=>[.80+.16*sin(s*40)-.25*smooth(s,.3,.8)*(1-smooth(s,.9,1)),smooth(s,.90,1)+(1-smooth(s,0,.05)),0],veil.drag)
  for(let i=first;i<o.uv.length/2;i++){const t=o.uv[2*i],s=o.uv[2*i+1];o.uv[2*i]=s*long;o.uv[2*i+1]=t*2-1}
  // Four fingers tried to hold on.
  for(let i=0;i<4;i++){
    const k=o.uv.length/2,a=V(2.30+i*.022,0,-28.35-i*.05),b=V(2.88,0,-29.02-i*.075),d=b.clone().sub(a).normalize()
    o.sheet(12,2,(s,t)=>{const p=a.clone().lerp(b,s);return V(p.x-d.z*(t-.5)*.030,B+.0046,p.z+d.x*(t-.5)*.030+.02*sin(s*5+i))},[.95,1,0],veil.drag)
    for(let j=k;j<o.uv.length/2;j++){const t=o.uv[2*j],s=o.uv[2*j+1];o.uv[2*j]=s*.7+i*3;o.uv[2*j+1]=(t-.5)*.7}
  }
}

// --- The vacancy ------------------------------------------------------------------------------------------------
// One tank is dry, lit and open. Turned to whoever comes down the aisle.
const free=2,bay=(free+.5)/6*TAU
export const ward={u:plan.core.u+2.35*cos(bay),v:plan.core.v+2.35*sin(bay),out:[cos(bay),sin(bay)],r:.5,index:free}
function vacancy(g,o){
  const h=4.4,r=ward.r,m=place(ward.u,0,ward.v,Math.atan2(ward.out[0],ward.out[1])),pale=[.50,.53,.52],steel=[.40,.41,.42]
  g.within(m,q=>{
    // Back of the tank, padded like a good armchair.
    q.sheet(26,20,(s,t)=>{const a=(t-.5)*(PI-.24),y=.80+s*(h-.46),q_=r-.02-.028*abs(sin(t*PI*5))**.4*abs(sin(s*PI*11))**.4;return V(q_*sin(a),y,-q_*cos(a))},pale,relic.leather,{scale:[0,0]})
    q.disc(V(0,.805,0),U,r-.01,[.20,.21,.215],stuff.tread,30);q.disc(V(0,h+.33,0),V(0,-1,0),r-.01,[.30,.31,.32],stuff.steel,30)
    for(const k of [-1,1]){q.box(V(k*r,(.80+h+.34)/2,.0),[.030,h-.46,.045],steel,stuff.steel,.006);q.box(V(k*(r-.055),2.1,-.03),[.022,2.3,.022],[1.9,1.45,.95],stuff.lamp,.004)}
    // Belts, mask and a mat with two feet painted on it.
    for(const y of [1.45,1.95,2.35])q.sheet(20,2,(s,t)=>{const a=(s-.5)*2.2;return V(.30*sin(a)*1.25,y-.06*cos(a)+(t-.5)*.05,-.36+.10*cos(a))},[.30,.15,.075],relic.leather,{scale:[0,0]}).box(V(0,y-.06,-.255),[.06,.055,.012],[.62,.62,.6],stuff.steel,.003)
    q.cable([V(.10,h+.3,-.1),V(.16,3.4,-.05),V(-.02,2.95,.05),V(.03,2.72,.05)],.018,[.05,.05,.055],22,9);q.tube([V(.03,2.74,.05),V(.03,2.68,.07),V(.03,2.60,.09)],s=>.026+.045*s,18,[.10,.11,.11],relic.plastic,[1,1],false)
    for(const k of [-1,1])q.sheet(8,10,(s,t)=>{const a=t*TAU;return V(k*.095+(.034-.006*s)*cos(a)*(1-s),.812,.05+(.105*(1-s))*sin(a))},[.62,.58,.10],relic.enamel,{closed:true})
    // The door has turned aside, its lower half only.
    q.within(new T.Matrix4().makeTranslation(-r,0,0).multiply(new T.Matrix4().makeRotationY(-1.95)).multiply(new T.Matrix4().makeTranslation(r,0,0)),d=>{for(const y of [.83,3.05])d.tube(Array.from({length:17},(_,i)=>{const a=i/16*PI;return V(-r*cos(a),y,r*sin(a))}),.014,7,steel,stuff.steel,[1,1],false);for(const a of [.02,PI-.02])d.tube([V(-r*cos(a),.83,r*sin(a)),V(-r*cos(a),3.05,r*sin(a))],.012,7,steel,stuff.steel);d.box(V(r*.94,1.9,.12),[.03,.26,.03],[.70,.06,.04],stuff.paint,.008)})
    q.tube(Array.from({length:17},(_,i)=>{const a=i/16*PI;return V(-r*cos(a),3.09,r*sin(a))}),.018,8,steel,stuff.steel,[1,1],false)
    for(const [n,y,w,e,z] of [['franta',3.42,.80,.22,r+.03],['free',.575,.62,.17,r+.165]]){q.box(V(0,y,z-.012),[w+.03,e+.03,.016],steel,stuff.steel,.004);q.card(n,V(0,y,z),R,U,w,e)}
    q.box(V(0,.44,r+.36),[.62,.20,.34],[.16,.165,.17],stuff.tread,.012)
  })
  // Glass: the open door and the pane above it.
  const pane=(frame,y0,y1)=>o.within(frame,q=>q.sheet(1,18,(s,t)=>{const a=t*PI;return V(-r*cos(a),y0+s*(y1-y0),r*sin(a))},[.10,.16,.17],veil.glass))
  pane(m,3.09,h+.34);pane(m.clone().multiply(new T.Matrix4().makeTranslation(-r,0,0)).multiply(new T.Matrix4().makeRotationY(-1.95)).multiply(new T.Matrix4().makeTranslation(r,0,0)),.83,3.05)
}

// --- What it could not swallow -------------------------------------------------------------------------------------
export const sunk={phone:[2.16,-38.25],glove:[-2.12,-39.9],glasses:[2.10,-43.2],hat:[-2.10,-49.2],badge:[2.05,-51.3]}
function swallowed(g){
  const lie=(k,h,yaw,pitch,roll=0)=>place(sunk[k][0],h,sunk[k][1],yaw,pitch,roll)
  g.graft(workGlove(),relic.leather,lie('glove',.055,1.1,-1.25));g.graft(hardHat(),relic.enamel,lie('hat',.03,2.4,.35,.30))
  spectacles(g,lie('glasses',.055,-1.2,-.85),new T.Matrix4().elements,[0,0,0])
  g.within(lie('phone',.062,-1.35,-.95),q=>{q.box(V(0,0,0),[.076,.152,.009],[.03,.03,.033],relic.plastic,.004);q.card('phone',V(0,0,.0052),R,U,.069,.138,[1,1,1],relic.phone)})
  g.within(lie('badge',.052,-1.5,-1.0,.2),q=>{q.card('badge8',V(0,0,.001),R,U,.066,.096,[1,1,1],relic.photo);q.wire([V(0,.047,0),V(.03,.10,-.03),V(.11,.12,-.075),V(.16,.06,-.075)],.0026,[.10,.20,.45],relic.cloth,4)})
}
// Instead of a star.
function lookout(){
  const g=new Relics();g.box(V(0,0,0),[.070,.056,.105],[.62,.62,.58],relic.plastic,.010);g.box(V(0,.034,.012),[.078,.006,.135],[.55,.55,.52],relic.plastic,.002)
  g.tube([V(0,0,.05),V(0,0,.072)],.024,18,[.05,.05,.055],relic.plastic);g.disc(V(0,0,.0725),V(0,0,1),.019,[.012,.014,.018],relic.enamel,18);g.disc(V(0,0,.0732),V(0,0,1),.005,[1.6,.12,.05],stuff.lamp,10)
  g.box(V(.024,-.018,.054),[.006,.006,.004],[2.6,.10,.05],relic.blink,.001)
  return g.pack()
}

// --- Everything together ---------------------------------------------------------------------------------------
export function relics(compact){
  const fine=compact?1.55:1,zones={},near={},o=new Relics(),more={near}
  // Whatever was sculpted exists twice: the way one sees it from a step away
  // and the way it looks from the other end of the aisle.
  const zone=(name,draw,at)=>{
    const g=new Relics(),r=draw(g,o,fine);zones[name]=g.pack()
    if(at){thrift(2);const q=new Relics();draw(q,new Relics(),fine*2.2);thrift(1);zones[name+'Far']=q.pack();near[name]=at}
    return r
  }
  zone('boots',boots,[-1.3,B+.3,row.v-.2,4.6])
  zone('coffee',waiting,[cafe.u,B+.9,cafe.v,5.2])
  zone('front',g=>{lamp(g,o,-3.22,-7.62);machine(g,o);christmas(g,o,fine);honours(g,o);wardrobe(g,o)})
  zones.watcher=lookout();more.watcher=[tree.u,B+tree.h+.03,tree.v]
  const f=zone('venca',vendelin,[niche.u,B+1,niche.v-.3,5.2]);zones.finger=f.pack;more.finger={knuckle:f.knuckle,axis:f.axis}
  zone('studio',g=>{interviews(g,o,fine);dragged(o)})
  zone('core',g=>{vacancy(g,o);swallowed(g)})
  const tanks=[[0,0,1.02],...Array.from({length:6},(_,i)=>{const a=(i+.5)/6*TAU;return [2.35*cos(a),2.35*sin(a),.5]})]
  zone('slime',g=>mass(g,tanks,free+1))
  zones.veil=o.pack()
  const buffers=[];for(const z of Object.values(zones))for(const a of Object.values(z))if(a.buffer)buffers.push(a.buffer)
  return {zones,more,buffers}
}
