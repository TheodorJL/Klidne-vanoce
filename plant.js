import * as T from './vendor/three.module.min.js'
import {lighting} from './light.js'
import {Sewing} from './wear.js'

// Concrete, steel and everything that is bolted to them. The bunker is built
// in metres, so patterns come from the position on the building, not from
// unwrapped pictures.
const {PI,sin,cos,max,min,hypot,abs,sqrt,round,ceil,floor,sign}=Math,TAU=2*PI
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const stuff={concrete:0,paint:1,steel:2,clad:3,rubber:4,print:5,ice:6,lamp:7,hazard:8,grate:9,tread:10,floor:11,snow:12,strip:13,tank:14,display:15}

export class Works extends Sewing{
  run=[];frame=null;pipe=null
  point(p,n,u,v,tint,kind){
    // Whatever sits on a pipe trembles with it: distance along it and its group.
    this.run.push(...(this.pipe?this.pipe(p,v):[0,-1]))
    if(this.frame){p=p.clone().applyMatrix4(this.frame);n=n.clone().transformDirection(this.frame)}
    return super.point(p,n,u,v,tint,kind)
  }
  within(frame,draw){
    const before=this.frame
    this.frame=before?before.clone().multiply(frame):frame
    draw(this);this.frame=before
    return this
  }
  tri(...k){this.index.push(...k)}
  face(a,b,c,d,tint,kind,uv=[0,0,1,1]){
    const n=b.clone().sub(a).cross(d.clone().sub(a)).normalize(),i=this.pos.length/3
    this.point(a,n,uv[0],uv[1],tint,kind);this.point(b,n,uv[2],uv[1],tint,kind);this.point(c,n,uv[2],uv[3],tint,kind);this.point(d,n,uv[0],uv[3],tint,kind)
    this.tri(i,i+1,i+2,i,i+2,i+3)
    return this
  }
  // A block with slightly broken edges, they catch the light.
  box(c,[w,h,d],tint,kind,bevel=.012){
    const s=[w/2,h/2,d/2],e=min(bevel,...s.map(v=>v*.6)),id={}
    for(let axis=0;axis<3;axis++)for(const side of [-1,1])for(const a of [-1,1])for(const b of [-1,1]){
      const p=[0,0,0],n=[0,0,0],i=(axis+1)%3,j=(axis+2)%3
      p[axis]=side*s[axis];p[i]=a*(s[i]-e);p[j]=b*(s[j]-e);n[axis]=side
      id[axis+','+side+','+a+','+b]=this.point(V(c.x+p[0],c.y+p[1],c.z+p[2]),V(...n),.5+.5*a,.5+.5*b,tint,kind)
    }
    for(let axis=0;axis<3;axis++){
      for(const side of [-1,1]){const k=(a,b)=>id[[axis,side,a,b]];this.tri(k(-1,-1),k(1,-1),k(1,1),k(-1,-1),k(1,1),k(-1,1))}
      // Edges between this axis and the next one.
      const i=(axis+1)%3,j=(axis+2)%3
      for(const p of [-1,1])for(const q of [-1,1]){
        const x=r=>id[[axis,p,q,r]],y=r=>id[[i,q,r,p]]
        this.tri(x(-1),x(1),y(1),x(-1),y(1),y(-1))
      }
    }
    for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])this.tri(id[[0,x,y,z]],id[[1,y,z,x]],id[[2,z,x,y]])
    return this
  }
  // A line of pipe with proper bends. Rings are dense enough to swell.
  line(points,r,tint,kind,{sides=22,bend=2.1,step=.26,group=-1,from=0,cap=false}={}){
    const path=[points[0].clone()]
    for(let i=1;i<points.length-1;i++){
      const a=points[i-1].clone().sub(points[i]).normalize(),b=points[i+1].clone().sub(points[i]).normalize()
      const angle=a.angleTo(b),cut=min(bend*r/Math.tan(angle/2),points[i].distanceTo(points[i-1])*.48,points[i].distanceTo(points[i+1])*.48)
      for(let k=0;k<=9;k++){
        const t=k/9,p=points[i].clone().addScaledVector(a,cut),q=points[i].clone().addScaledVector(b,cut)
        path.push(p.multiplyScalar((1-t)**2).addScaledVector(points[i],2*t*(1-t)).addScaledVector(q,t*t))
      }
    }
    path.push(points.at(-1).clone())
    const dense=[path[0]]
    for(let i=1;i<path.length;i++){
      const n=max(1,ceil(path[i].distanceTo(path[i-1])/step))
      for(let k=1;k<=n;k++)dense.push(path[i-1].clone().lerp(path[i],k/n))
    }
    let s=from,side=null
    const first=this.pos.length/3,stations=[]
    dense.forEach((p,i)=>{
      const t=dense[min(i+1,dense.length-1)].clone().sub(dense[max(0,i-1)]).normalize()
      if(!side){side=abs(t.y)<.9?V(0,1,0):V(1,0,0)}
      side.addScaledVector(t,-side.dot(t)).normalize()
      const over=t.clone().cross(side)
      if(i)s+=p.distanceTo(dense[i-1])
      stations.push({p:p.clone(),t,s})
      const before=this.pipe;this.pipe=()=>[s,group]
      for(let j=0;j<=sides;j++){
        const a=j/sides*TAU,n=side.clone().multiplyScalar(cos(a)).addScaledVector(over,sin(a))
        this.point(p.clone().addScaledVector(n,r),n,j/sides,s,tint,kind)
      }
      this.pipe=before
      if(i)for(let j=0;j<sides;j++){const k=first+(i-1)*(sides+1)+j;this.tri(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1)}
    })
    if(cap)for(const e of [stations[0],stations.at(-1)])this.disc(e.p,e===stations[0]?e.t.clone().negate():e.t,r,tint,kind,sides)
    return {stations,length:s-from,group,r,at:t=>{
      let i=1;while(i<stations.length-1&&stations[i].s<t)i++
      const a=stations[i-1],b=stations[i],k=max(0,min(1,(t-a.s)/(b.s-a.s||1)))
      return {p:a.p.clone().lerp(b.p,k),t:a.t.clone().lerp(b.t,k).normalize(),s:t}
    }}
  }
  disc(c,n,r,tint,kind,sides=20,inner=0){
    const u=abs(n.y)<.9?V(0,1,0):V(1,0,0),v=n.clone().cross(u).normalize();u.copy(v).cross(n).normalize()
    const ring=(q)=>Array.from({length:sides+1},(_,j)=>{const a=j/sides*TAU;return this.point(c.clone().addScaledVector(u,q*cos(a)).addScaledVector(v,q*sin(a)),n,.5+.5*cos(a)*q/r,.5+.5*sin(a)*q/r,tint,kind)})
    const outer=ring(r)
    if(inner){const hole=ring(inner);for(let j=0;j<sides;j++)this.tri(outer[j],outer[j+1],hole[j],outer[j+1],hole[j+1],hole[j])}
    else{const mid=this.point(c,n,.5,.5,tint,kind);for(let j=0;j<sides;j++)this.tri(mid,outer[j],outer[j+1])}
    return this
  }
  // Short thick ring around a pipe, with bolts.
  collar(at,r,wide,tint,kind,{bolts=0,group=-1,inner=0,sides=24}={}){
    const {p,t,s=0}=at,before=this.pipe
    if(group>=0)this.pipe=()=>[s,group]
    const a=p.clone().addScaledVector(t,-wide/2),b=p.clone().addScaledVector(t,wide/2)
    this.tube([a,b],r,sides,tint,kind,[1,wide],false)
    this.disc(a,t.clone().negate(),r,tint,kind,sides,inner);this.disc(b,t,r,tint,kind,sides,inner)
    if(bolts){
      const u=abs(t.y)<.9?V(0,1,0):V(1,0,0),v=t.clone().cross(u).normalize();u.copy(v).cross(t)
      for(let i=0;i<bolts;i++){
        const q=(i+.5)/bolts*TAU,c=u.clone().multiplyScalar(cos(q)*(r-.045)).addScaledVector(v,sin(q)*(r-.045)).add(p)
        this.tube([c.clone().addScaledVector(t,-wide/2-.026),c.clone().addScaledVector(t,wide/2+.026)],.019,6,[.34,.33,.32],stuff.steel,[1,1])
      }
    }
    this.pipe=before
    return this
  }
  wheel(c,axis,r,tint,spokes=5){
    const u=abs(axis.y)<.9?V(0,1,0):V(1,0,0),v=axis.clone().cross(u).normalize();u.copy(v).cross(axis)
    const on=(a,q)=>c.clone().addScaledVector(u,q*cos(a)).addScaledVector(v,q*sin(a))
    const rim=Array.from({length:25},(_,i)=>on(i/24*TAU,r))
    this.tube(rim,r*.075,8,tint,stuff.paint,[8,1],false)
    for(let i=0;i<spokes;i++)this.tube([c.clone().addScaledVector(axis,-.02),on(i/spokes*TAU,r)],r*.045,6,tint,stuff.paint,[1,1],false)
    this.tube([c.clone().addScaledVector(axis,-r*.55),c.clone().addScaledVector(axis,r*.10)],r*.13,10,[.36,.35,.34],stuff.steel)
    return this
  }
  // A picture from the sheet of signs, laid on a wall.
  sign(name,c,right,up,w,h,under=[.5,.5,.49],kind=stuff.print){
    const [x,y,pw,ph]=(this.prints||prints)[name],[W,H]=this.sheetSize||[sheetSize,sheetSize],u=right.clone().multiplyScalar(w/2),v=up.clone().multiplyScalar((h||w*ph/pw)/2)
    const q=(a,b)=>c.clone().addScaledVector(u,a).addScaledVector(v,b)
    return this.face(q(-1,-1),q(1,-1),q(1,1),q(-1,1),under,kind,[x/W,1-(y+ph)/H,(x+pw)/W,1-y/H])
  }
  // Snow that lies on something: a long rounded pillow along a line.
  lying(points,half,high,{seed=1,tint=[1,1,1],step=.16,over=V(0,1,0)}={}){
    const path=[points[0].clone()]
    for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],n=max(1,ceil(a.distanceTo(b)/step));for(let k=1;k<=n;k++)path.push(a.clone().lerp(b,k/n))}
    const n=path.length-1,wave=(s,k)=>sin(s*2.3+seed*k)*.5+sin(s*5.1+seed*k*1.7+1)*.3+sin(s*11.7+seed*k*.6)*.2
    let long=0;const run=path.map((p,i)=>i?long+=p.distanceTo(path[i-1]):0)
    return this.sheet(n,8,(u,v)=>{
      const f=u*n,i=min(n-1,floor(f)),p=path[i].clone().lerp(path[i+1],f-i),t=path[i+1].clone().sub(path[i]).normalize(),side=t.clone().cross(over).normalize()
      const s=run[i]+(run[i+1]-run[i])*(f-i),x=v*2-1,end=min(1,min(s,long-s)/.22),round=sqrt(max(0,1-(1-end)**2))
      const w=half*(1+.07*wave(s,3+sign(x)))*(.55+.45*round),h=high*(1+.42*wave(s,1.3))*round
      return p.addScaledVector(side,x*w).addScaledVector(over,h*max(0,1-abs(x)**2.7)**.55-.006)
    },tint,stuff.snow)
  }
  geometry(){
    const g=super.geometry()
    g.setAttribute('run',new T.Float32BufferAttribute(this.run,2))
    if(this.pos.length/3>65535)g.setIndex(new T.Uint32BufferAttribute(this.index,1))
    return g
  }
}

// --- Signs ---------------------------------------------------------------
export const sheetSize=2048
// x, y, width, height on the sheet
export const prints={
  dial:[0,0,512,512],hot:[512,0,512,512],klid:[0,520,1360,330],name:[0,860,1360,90],entry:[0,960,900,150],
  bar:[1030,0,500,170],volt:[1540,0,300,300],hush:[1030,180,500,170],cold:[910,960,620,86],steam:[910,1050,620,86],
  one:[1380,520,200,330],brain:[1540,310,480,190],lift:[0,1120,900,170],floors:[1600,520,420,900],
  tag:[0,1300,420,150],coffee:[430,1300,420,200],stop:[860,1300,300,300],eye:[1170,1300,300,300],wish:[0,1620,1024,300],plate:[1040,1620,520,160],
  load:[1570,1440,470,118],scratch:[1570,1570,470,126],tally:[0,1925,1300,118],palms:[1310,1925,420,118],card:[1570,1705,470,143]
}
let signs
export function signSheet(){
  if(signs)return signs
  const c=document.createElement('canvas');c.width=c.height=sheetSize
  const p=c.getContext('2d'),face='"DIN Condensed","Arial Narrow","Roboto Condensed",Arial,sans-serif'
  const box=(name,draw)=>{const [x,y,w,h]=prints[name];p.save();p.beginPath();p.rect(x,y,w,h);p.clip();p.translate(x,y);draw(w,h);p.restore()}
  const text=(t,x,y,size,color,{weight=700,align='center',wide=0}={})=>{
    p.font=`${weight} ${size}px ${face}`;p.fillStyle=color;p.textAlign=align;p.textBaseline='middle'
    if(wide){const w=p.measureText(t).width;p.save();p.translate(x,y);p.scale(wide/w,1);p.fillText(t,0,0);p.restore()}else p.fillText(t,x,y)
  }
  const board=(w,h,bg,rim)=>{p.fillStyle=bg;p.beginPath();p.roundRect(4,4,w-8,h-8,16);p.fill();if(rim){p.strokeStyle=rim;p.lineWidth=7;p.beginPath();p.roundRect(15,15,w-30,h-30,10);p.stroke()}}
  for(const [name,unit,top,from,step] of [['dial','bar',60,40,10],['hot','°C',120,95,20]])box(name,(w,h)=>{
    p.translate(w/2,h/2)
    p.fillStyle='#e9e6dc';p.beginPath();p.arc(0,0,250,0,7);p.fill()
    const a=v=>(.75+1.5*v/top)*PI
    p.lineWidth=34;p.strokeStyle='#c4291d';p.beginPath();p.arc(0,0,206,a(from),a(top));p.stroke()
    p.strokeStyle='#d9a51c';p.beginPath();p.arc(0,0,206,a(from*.78),a(from));p.stroke()
    p.strokeStyle='#17181a'
    for(let v=0;v<=top;v+=step/10){
      const big=abs(v/step-round(v/step))<.01,mid=abs(v/step*2-round(v/step*2))<.01
      p.lineWidth=big?9:4;p.beginPath();const q=a(v);p.moveTo(228*cos(q),228*sin(q));p.lineTo((big?184:mid?198:208)*cos(q),(big?184:mid?198:208)*sin(q));p.stroke()
    }
    for(let v=0;v<=top;v+=step)text(String(v),148*cos(a(v)),148*sin(a(v)),50,'#17181a')
    text(unit,0,96,54,'#17181a');text(name==='dial'?'TLAK':'TEPLOTA',0,-70,30,'#55575a');text('KLID',0,150,26,'#8a1d16')
  })
  // Letters sprayed through a stencil: every one is held together by bridges.
  box('klid',(w,h)=>{
    text('K.L.I.D.',w/2,h/2+14,372,'#23262a',{wide:w*.94})
    p.globalCompositeOperation='destination-out'
    for(const x of [.158,.42,.60,.83])p.fillRect(w*x-6,0,12,h)
    p.fillRect(0,h*.52,w,9)
    for(let i=0;i<1500;i++){p.globalAlpha=.25+.5*((i*37)%100)/100;p.beginPath();p.arc((i*7919)%w,(i*3571)%h,.8+((i*13)%30)/11,0,7);p.fill()}
  })
  box('name',(w,h)=>text('KRAJSKÝ LESNÍ INTELIGENTNÍ DOZOR',w/2,h/2+3,82,'#23262a',{wide:w*.94}))
  box('entry',(w,h)=>{board(w,h,'#e0b013','#16171a');text('NEPOVOLANÝM VSTUP POVOLEN',w/2,h/2+4,76,'#16171a',{wide:w*.88})})
  box('bar',(w,h)=>{board(w,h,'#c0271d','#f1eee6');text('POZOR, TLAK 40 BAR',w/2,h/2+4,60,'#f1eee6',{wide:w*.84})})
  box('hush',(w,h)=>{board(w,h,'#1f4f86','#eef1f2');text('NEMLUVTE. POSLOUCHÁ.',w/2,h/2+4,56,'#eef1f2',{wide:w*.84})})
  box('volt',(w,h)=>{
    p.fillStyle='#e3b414';p.strokeStyle='#16171a';p.lineWidth=16;p.lineJoin='round'
    p.beginPath();p.moveTo(w/2,26);p.lineTo(w-22,h-34);p.lineTo(22,h-34);p.closePath();p.fill();p.stroke()
    p.fillStyle='#16171a';p.beginPath();for(const [x,y] of [[164,86],[112,184],[148,180],[132,250],[192,146],[156,150],[182,86]])p.lineTo(x,y);p.closePath();p.fill()
  })
  box('cold',(w,h)=>{p.fillStyle='#1d5fa6';p.fillRect(0,0,w,h);text('VODA STUDENÁ  ►',w/2,h/2+3,62,'#f2f4f4',{wide:w*.86})})
  box('steam',(w,h)=>{p.fillStyle='#b3271d';p.fillRect(0,0,w,h);text('◄  VODA VROUCÍ',w/2,h/2+3,62,'#f2f4f4',{wide:w*.86})})
  box('one',(w,h)=>text('1',w/2,h/2+16,350,'#e6e3d8'))
  box('brain',(w,h)=>{board(w,h,'#e9e6dc','#16171a');text('MOZKY NECHTE VENKU',w/2,h*.36,54,'#16171a',{wide:w*.84});text('Uvnitř jsou vlastní.',w/2,h*.70,44,'#c0271d')})
  box('lift',(w,h)=>{board(w,h,'#e9e6dc','#16171a');text('VÝTAH · 480 000 KG',w/2,h*.36,64,'#16171a',{wide:w*.8});text('nebo jedna tchyně',w/2,h*.70,48,'#c0271d')})
  box('floors',(w,h)=>{
    p.fillStyle='#d9d6cc';p.fillRect(0,0,w,h)
    ;[['0','LES'],['−1','VODA'],['−2','PROUD'],['−3','PAMĚŤ'],['−4','VAŠE ÚČTY'],['−5','TAJNÉ'],['−6','ONO']].forEach(([n,t],i)=>{
      const y=70+i*126;text(n,86,y,104,i===6?'#b3271d':'#1b1d20');text(t,160,y,52,i===6?'#b3271d':'#1b1d20',{align:'left'})
      p.fillStyle='#8d8b83';p.fillRect(24,y+60,w-48,4)
    })
  })
  box('tag',(w,h)=>{board(w,h,'#e9e6dc','#16171a');text('NEODPOJOVAT',w/2,h/2+4,62,'#c0271d',{wide:w*.82})})
  box('coffee',(w,h)=>{board(w,h,'#f4f1e8');text('Kávovar',w/2,h*.36,70,'#20304a');text('NEVYTAHOVAT!!!',w/2,h*.70,52,'#c0271d')})
  box('stop',(w,h)=>{p.fillStyle='#c0271d';p.beginPath();for(let i=0;i<8;i++){const a=(i+.5)/8*TAU;p.lineTo(w/2+142*cos(a),h/2+142*sin(a))}p.closePath();p.fill();p.strokeStyle='#f1eee6';p.lineWidth=9;p.stroke();text('KLID',w/2,h/2+6,100,'#f1eee6',{wide:w*.68})})
  box('eye',(w,h)=>{p.translate(w/2,h/2);p.strokeStyle='#16171a';p.fillStyle='#e3b414';p.lineWidth=14;p.beginPath();p.arc(0,0,136,0,7);p.fill();p.stroke();p.beginPath();p.moveTo(-104,0);p.quadraticCurveTo(0,-104,104,0);p.quadraticCurveTo(0,104,-104,0);p.fillStyle='#f1eee6';p.fill();p.stroke();p.fillStyle='#c0271d';p.beginPath();p.arc(0,0,42,0,7);p.fill();p.fillStyle='#16171a';p.beginPath();p.arc(0,0,18,0,7);p.fill()})
  box('wish',(w,h)=>{p.fillStyle='#0a0c0f';p.fillRect(0,0,w,h);text('PŘÁNÍ',w/2,h/2,220,'#ff3b2a')})
  box('card',(w,h)=>{p.fillStyle='#04140b';p.fillRect(0,0,w,h);text('PŘILOŽTE KARTU',w/2,h*.40,78,'#5dff9a',{wide:w*.88});p.fillStyle='#5dff9a';for(let i=0;i<9;i++){p.globalAlpha=.25+.75*(i%3===1);p.fillRect(w*.2+i*w*.068,h*.72,w*.045,h*.10)}})
  box('plate',(w,h)=>{board(w,h,'#b9bcbd','#3a3d40');text('Vyrobeno bez lidí',w/2,h*.38,56,'#26282b');text('v České republice',w/2,h*.70,40,'#26282b')})
  box('load',(w,h)=>{board(w,h,'#e0b013','#16171a');text('NOSNOST 8 OSOB / 16 POLOVIN',w/2,h/2+4,58,'#16171a',{wide:w*.88})})
  // Somebody had a nail and sixty-seven days.
  let seed=67;const rand=()=>(seed=seed*16807%2147483647)/2147483647
  const nail=(x0,y0,x1,y1,wide=4)=>{for(let i=0;i<3;i++){p.strokeStyle=['#7d8076','#c9ccc4','#a3a69c'][i];p.lineWidth=wide*(1-.25*i);p.beginPath();const j=()=>(rand()-.5)*2.6;p.moveTo(x0+j(),y0+j());p.lineTo((x0+x1)/2+j(),(y0+y1)/2+j());p.lineTo(x1+j(),y1+j());p.stroke()}}
  box('scratch',(w,h)=>{
    const S={N:[0,1,0,0, 0,0,1,1, 1,1,1,0],I:[.5,0,.5,1],C:[1,.1,.3,0, .3,0,0,.5, 0,.5,.3,1, .3,1,1,.9],S:[1,.08,.2,0, .2,0,.1,.42, .1,.42,.9,.58, .9,.58,.8,1, .8,1,0,.92],E:[0,0,0,1, 0,0,1,0, 0,.5,.8,.48, 0,1,1,1],P:[0,0,0,1, 0,0,.9,.1, .9,.1,.8,.5, .8,.5,0,.55],Ř:[0,0,0,1, 0,0,.9,.1, .9,.1,.8,.5, .8,.5,0,.55, .3,.55,1,1, .2,-.28,.5,-.10, .5,-.10,.8,-.28],J:[.8,0,.7,.8, .7,.8,.3,1, .3,1,0,.8]}
    let x=12;for(const c of 'NIC SI NEPŘEJ'){if(c===' '){x+=18;continue}const l=S[c],y=34+6*rand(),t=72+8*rand(),b=c==='I'?12:26;for(let i=0;i<l.length;i+=4)nail(x+l[i]*b,y+l[i+1]*t,x+l[i+2]*b,y+l[i+3]*t,5);x+=b+12}
  })
  box('tally',(w,h)=>{for(let i=0;i<67;i++){const x=26+i*18+floor(i/5)*8,y=16+8*rand();if(i%5===4)nail(x-78,y+68,x+2,y+14,4.5);else nail(x+3*rand(),y,x-3+4*rand(),y+82,4.5)}})
  box('palms',(w,h)=>{for(const [x,y,a,k] of [[80,64,-.3,1],[215,60,.15,-1],[345,66,.5,1]]){p.save();p.translate(x,y);p.rotate(a);p.scale(k,1);p.fillStyle='#3d150e';p.strokeStyle='#3d150e';p.lineCap='round';p.beginPath();p.ellipse(0,18,21,23,0,0,7);p.fill();for(const [fx,fy,tx,ty] of [[-15,0,-23,-32],[-5,-4,-7,-46],[6,-4,8,-44],[15,2,22,-30],[-18,22,-40,4]]){p.lineWidth=11;p.beginPath();p.moveTo(fx,fy);p.lineTo(tx,ty);p.stroke()}p.globalCompositeOperation='destination-out';for(let i=0;i<150;i++){p.globalAlpha=.8*rand();p.beginPath();p.arc((rand()-.5)*90,(rand()-.5)*110,1+4*rand()**2,0,7);p.fill()}p.restore()}})
  signs=new T.CanvasTexture(c);signs.anisotropy=8;signs.colorSpace=T.NoColorSpace
  return signs
}

// --- Material --------------------------------------------------------------
export const surfaces=`
  uniform sampler2D prints;
  uniform float lampPower,texel;
  float dice(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float grainy(vec2 q){return .50*noise2(q)+.27*noise2(q*2.13+3.7)+.15*noise2(q*4.4+9.1)+.08*noise2(q*9.3+1.7);}
  // Tilt a normal by the slope of a height given in metres.
  vec3 relief(vec3 p,vec3 n,float h){
    vec3 sx=dFdx(p),sy=dFdy(p),a=cross(sy,n),b=cross(n,sx);
    float det=dot(sx,a);
    vec3 g=sign(det)*(dFdx(h)*a+dFdy(h)*b);
    return normalize(max(abs(det),1e-9)*n-g);
  }
  struct Skin{vec3 base;vec3 n;float shine;float rough;float metal;vec3 glow;float wet;};
  #ifdef RELICS
  Skin relicOf(int kind,vec3 at,vec3 wp,vec3 n,vec3 dye,vec2 st,float far);
  #endif
  #ifdef TANKS
  Skin tankOf(vec3 at,vec3 wp,vec3 n,vec3 dye,vec2 st,float far);
  #endif
  Skin skinOf(int kind,vec3 at,vec3 wp,vec3 n,vec3 dye,vec2 st,float far){
    #ifdef RELICS
    if(kind>15)return relicOf(kind,at,wp,n,dye,st,far);
    #endif
    Skin s=Skin(dye,n,.04,.3,0.,vec3(0.),0.);
    vec3 a=abs(n);
    vec2 across=dFdx(st),along=dFdy(st);
    vec2 q=a.y>.7?at.xz:a.x>a.z?vec2(at.z,at.y):at.xy;
    float near=1.-smoothstep(5.,16.,far);
    // Paint of a sign lies on whatever is under it.
    vec4 ink=vec4(0.);
    if(kind==5){
      ink=textureGrad(prints,st,across,along);
      if(dye.r>.85&&ink.a<.5)discard;
      kind=abs(dye.r-dye.b)<.024?0:1;
      ink.a*=mix(.55,1.,smoothstep(.34,.52,noise2(q*13.)*.6+noise2(q*47.)*.4+.16));
    }
    #ifdef INDOORS
    if(kind==11){
      // Raised floor of the hall, polished by nobody's shoes.
      vec2 g=at.xz/.6,c=floor(g),e=abs(fract(g)-.5);
      float seam=1.-smoothstep(.003,.009+far*texel,(.5-max(e.x,e.y))*.6),t=dice(c);
      s.base=vec3(.050,.054,.058)*(.80+.40*t)*(.85+.3*grainy(q*3.));
      float stripe=1.-smoothstep(0.,.010+far*texel*.6,abs(abs(at.x)-2.62)-.045);
      stripe*=step(at.z,-7.)*step(-62.,at.z);
      s.base=mix(s.base,vec3(.50,.37,.04)*(.7+.5*noise2(q*31.)),.85*stripe*smoothstep(.22,.5,noise2(q*4.3)));
      s.wet=(1.-.8*seam)*mix(.45,1.,smoothstep(.30,.62,grainy(q*.7+3.)))*(1.-.6*stripe);
      s.n=normalize(n+vec3(noise2(q*3.1)-.5,0.,noise2(q*3.1+40.)-.5)*.022+vec3((t-.5)*.010,0.,(dice(c+7.)-.5)*.010));
      s.shine=.30;s.rough=.8;s.base*=1.-.55*seam;
      return s;
    }
    if(kind==13){s.glow=dye*2.6*stripAt(at.z);s.base=vec3(.5);return s;}
    #ifdef TANKS
    if(kind==14)return tankOf(at,wp,n,dye,st,far);
    #endif
    if(kind==14){
      // Boards hang in a coolant that never stops boiling.
      vec3 eye=normalize(cameraPosition-wp);
      float a=st.x*24.+.8*dot(normalize(n.xz+1e-4),vec2(-eye.z,eye.x)),rim=1.-abs(dot(n,eye)),up=at.y*1.0;
      float bubble=smoothstep(.60,.70,noise2(vec2(st.x*46.,up*4.-time*3.1))*.55+noise2(vec2(st.x*120.,up*11.-time*5.3))*.45);
      float board=1.-smoothstep(.26,.34,abs(fract(a)-.5)),row=floor(up*7.);
      float chips=step(.45,dice(vec2(floor(a)*3.1,row)))*step(.35,dice(vec2(floor(a),floor(time*3.+row*.7))));
      vec3 tone=mix(vec3(.08,.62,.86),vec3(1.1,.06,.02),wrath(vec2(0.,-68.)));
      s.base=vec3(.01);s.shine=.9;s.rough=.95;
      s.glow=tone*reign.w*((.20+.75*board*chips)*(1.-.5*rim)+.85*bubble*(.4+rim)+.55*rim*rim*rim)*(.85+.3*sin(time*1.7+up));
      return s;
    }
    #endif
    if(kind==15){vec3 ink=textureGrad(prints,st,across,along).rgb;s.base=vec3(.02);s.shine=.5;s.rough=.9;s.glow=ink*1.5*lampPower;return s;}
    if(kind==0||kind==11){
      bool flat_=a.y>.7||kind==11;
      float big=grainy(q*.41+dye.r*9.),fine=grainy(q*8.7);
      float h=.0022*fine;
      s.base=dye*(.74+.40*big+.20*(fine-.5));
      if(!flat_){
        // Planks of the formwork, their joints and the holes of the ties.
        float plank=floor(q.y/.21),shift=dice(vec2(plank,3.))*2.7;
        float seam=abs(fract(q.y/.21)-.5),butt=abs(fract((q.x+shift)/2.7)-.5)*2.7;
        float joint=max(smoothstep(.462,.496,seam),1.35-smoothstep(1.338,1.350,butt)-.35);
        joint=max(smoothstep(.462,.496,seam),smoothstep(1.338,1.349,butt));
        float tone=dice(vec2(plank,floor((q.x+shift)/2.7)));
        float fibre=noise2(vec2(q.x*2.1+tone*31.,q.y*96.))*.6+noise2(vec2(q.x*7.,q.y*240.))*.4;
        s.base*=.93+.15*tone+.10*(fibre-.5)*near;
        s.base*=1.-.26*joint*near;
        vec2 t=(fract(q/vec2(1.35,1.05))-.5)*vec2(1.35,1.05);
        float hole=1.-smoothstep(.020,.030,length(t));
        s.base*=1.-.72*hole;
        h+=.0016*fibre*near-.004*joint-.012*hole;
        // Water finds its way down for years.
        float run=noise2(vec2(q.x*3.7+7.,q.y*.16))*.45+noise2(vec2(q.x*13.,q.y*.31+4.))*.35+noise2(vec2(q.x*41.,q.y*.9+4.))*.20;
        float some=smoothstep(.40,.66,noise2(vec2(q.x*.53+1.,q.y*.23)));
        run=smoothstep(.50,.72,run)*some;
        s.base=mix(s.base,s.base*vec3(.60,.60,.57),.72*run);
        s.base=mix(s.base,vec3(.74,.745,.73),.30*smoothstep(.62,.80,noise2(vec2(q.x*7.7+3.,q.y*.37+9.))*.6+noise2(vec2(q.x*29.,q.y*1.3))*.4)*(1.-some*.6));
        s.wet=run*.4;
      }else{
        float slab=min(abs(fract(q.x/2.5)-.5),abs(fract(q.y/2.5)-.5));
        // Only pieces of the net open far enough to be seen.
        float crack=abs(noise2(q*1.3+.3*noise2(q*7.))+.5*noise2(q*3.9)+.2*noise2(q*13.)-.85)+.030*(1.-smoothstep(.50,.70,noise2(q*.62+31.)));
        s.base*=1.-.45*(1.-smoothstep(.003,.009,slab))-.35*(1.-smoothstep(.0,.012,crack))*near;
        float puddle=smoothstep(.54,.66,grainy(q*.62+5.));
        s.base*=1.-.42*puddle;s.wet=puddle;h*=1.-puddle;
      }
      s.n=relief(wp,n,h*near);
      s.shine=.03+.26*s.wet;s.rough=mix(.2,.86,s.wet);
    }else if(kind==1||kind==8){
      if(kind==8)s.base=mix(vec3(.055,.056,.06),vec3(.86,.62,.05),smoothstep(-.02,.02,sin((at.x+at.y+at.z)*21.)*.05));
      float wear=noise2(q*5.3+dye.b*7.)*.55+noise2(q*19.)*.30+noise2(q*61.)*.15;
      float chip=smoothstep(.676,.700,wear);
      float run=noise2(vec2(q.x*9.+2.,q.y*.7))*.6+noise2(vec2(q.x*23.,q.y*1.6))*.4;
      s.base*=.84+.30*grainy(q*1.6);
      s.base=mix(s.base,s.base*vec3(.62,.50,.40),.55*smoothstep(.52,.80,run));
      s.base=mix(s.base,mix(vec3(.25,.125,.07),vec3(.40,.21,.11),noise2(q*37.)),chip);
      s.n=relief(wp,n,-.0011*chip*near);
      s.shine=mix(.32,.04,chip);s.rough=.62;
    }else if(kind==2){
      float brush=noise2(vec2(q.x*4.,q.y*170.))*.5+noise2(q*23.)*.5;
      s.base*=.72+.46*brush;s.base=mix(s.base,vec3(.27,.15,.09)*(.6+.8*brush),.75*smoothstep(.60,.78,noise2(q*3.1)*.7+noise2(q*17.)*.3));
      s.shine=.55;s.rough=.55;s.metal=.8;
    }else if(kind==3){
      // Aluminium sheets, a lap every metre and a row of rivets beside it.
      float lap=fract(st.y),sheet=floor(st.y),around=st.x*24.;
      float lip=smoothstep(.0,.012,lap)*(1.-smoothstep(.030,.050,lap));
      vec2 rivet=vec2((fract(around)-.5)*.16,lap-.072);
      float head=1.-smoothstep(.010,.015,length(rivet));
      float dent=noise2(vec2(st.x*17.+sheet*5.,st.y*2.3))*.6+noise2(vec2(st.x*41.,st.y*7.+sheet))*.4;
      s.base*=.86+.18*dice(vec2(sheet,dye.r*50.))+.05*(dent-.5);
      s.base*=1.-.55*(1.-smoothstep(.0,.007,min(lap,1.-lap)));
      s.base=mix(s.base,s.base*vec3(.55,.52,.47),.6*smoothstep(.55,.85,noise2(vec2(st.x*31.,st.y*.6))));
      s.n=relief(wp,n,(.0105*dent+.004*lip+.005*head)*near);
      s.shine=.82;s.rough=.66;s.metal=1.;
    }else if(kind==4){
      s.base*=.8+.4*noise2(q*40.);s.shine=.10;s.rough=.4;
    }else if(kind==6){
      s.base=mix(vec3(.62,.72,.80),vec3(.90,.95,.98),noise2(at.xy*31.+at.z*17.));s.shine=.95;s.rough=.95;
    }else if(kind==7){
      s.glow=dye*lampPower;s.base=min(dye,vec3(1.))*.5+.2;s.shine=.4;s.rough=.9;
    }else if(kind==9){
      vec2 g=abs(fract(q/vec2(.036,.10))-.5);
      float bars=max(smoothstep(.33,.40,g.x),smoothstep(.44,.47,g.y));
      s.base*=mix(.10,.9,mix(.32,bars,1.-smoothstep(3.,9.,far)));s.shine=.35;s.metal=.6;
    }else if(kind==10){
      // Raised lozenges, every second one lies across.
      vec2 g=q/.052,c=floor(g);g=fract(g)-.5;
      if(mod(c.x+c.y,2.)>.5)g=g.yx;
      float bump=1.-smoothstep(.07,.13,length(vec2(g.x*.36+g.y*.36,(g.x-g.y)*1.05)));
      float dirt=grainy(q*1.4);
      s.base*=(.62+.55*dirt)*(1.+.30*bump*near);
      s.n=relief(wp,n,.0024*bump*(1.-smoothstep(2.5,8.,far)));
      s.shine=.46;s.rough=.5;s.metal=.7;
    }else if(kind==12){
      s.base=freshSnow;s.shine=0.;
    }
    if(ink.a>0.){s.base=mix(s.base,ink.rgb*(.88+.18*noise2(q*31.)),ink.a);s.shine=mix(s.shine,.14,ink.a);s.n=normalize(mix(s.n,n,ink.a*.7));}
    return s;
  }`
const outdoors=`
  uniform vec4 bulb[4];
  uniform vec3 bulbTone[4];
  uniform float ajar;
  vec3 lightOf(Skin s,vec3 p,vec3 eye,float ao){
    #ifdef CHAMBER
      float sun=0.;
    #else
      float sun=sunAt(p,s.n);
    #endif
    vec3 c=lambert(s.base*(1.-.45*s.metal),s.n,sun,ao,0.);
    vec3 r=reflect(-eye,s.n);
    float rim=1.-max(0.,dot(s.n,eye));
    vec3 sky=mix(dayGround*.8,mix(daySky,dayAir,.4)*1.12,smoothstep(-.22,.45,r.y+.10*(noise2(r.xz*5.+p.xz*.3)-.5)));
    sky=mix(sky,sky*.42,smoothstep(.20,-.05,r.y)*.6);
    vec3 tint=mix(vec3(1.),s.base*1.25,s.metal);
    c+=s.shine*ao*tint*(sky*(mix(.10,.62,s.metal)+.6*rim*rim*rim)+daySun*sun*1.5*pow(max(0.,dot(r,sunVector)),mix(7.,90.,s.rough)));
    for(int i=0;i<4;i++){
      if(bulb[i].w<=0.)continue;
      vec3 way=bulb[i].xyz-p;float d2=dot(way,way),k=inversesqrt(d2+.02);way*=k;
      float fall=bulb[i].w/(1.+.30*d2);
      c+=bulbTone[i]*fall*(s.base*(.10+.90*max(0.,dot(s.n,way)))+s.shine*tint*.8*pow(max(0.,dot(r,way)),mix(8.,60.,s.rough)));
    }
    return c;
  }`
export function plantMaterial(uniforms,own={},{light,defines={}}={}){
  const m=new T.ShaderMaterial({side:T.DoubleSide,defines,uniforms:{...uniforms,prints:{value:signSheet()},lampPower:{value:1},
      surge:{value:new T.Vector4(0,0,0,0)},shiver:{value:0},
      ...light?{}:{bulb:{value:[0,1,2,3].map(()=>new T.Vector4())},bulbTone:{value:[0,1,2,3].map(()=>new T.Vector3(1,1,1))}},...own},
    vertexShader:`
      attribute vec3 tint;
      attribute float kind;
      attribute vec2 run;
      uniform vec4 surge;
      uniform float shiver,time;
      varying vec3 wp,N,dye,at;
      varying vec2 st;
      varying float made;
      ${light?.move||''}
      void main(){
        vec3 p=position,n=normal;
        ${light?.move?'stirred(p,n);':''}
          if(run.y>=0.){
            // A knock of pressure runs down the pipe and swells it. Between
            // two knocks the whole line trembles.
            vec2 s=run.y<.5?surge.xy:surge.zw;
            float d=(run.x-s.x)/.62,b=s.y*exp(-d*d),shake=.0011+.0060*s.y*exp(-d*d*.06);
            p+=n*b*.052;
            p.y+=shiver*shake*sin(time*151.+run.x*1.9);
            p.x+=shiver*shake*.7*sin(time*173.+run.x*2.6+1.3);
          }
        at=p;
        vec4 q=vec4(p,1.);
        #ifdef USE_INSTANCING
          q=instanceMatrix*q;n=mat3(instanceMatrix)*n;
          #ifdef OWN_PLACE
            at=q.xyz;
          #endif
        #endif
        q=modelMatrix*q;
        wp=q.xyz;dye=tint;st=uv;made=kind;N=mat3(modelMatrix)*n;
        gl_Position=projectionMatrix*viewMatrix*q;
      }`,
    fragmentShader:lighting+(light?light.head:'')+surfaces+(light?light.body:outdoors)+`
      varying vec3 wp,N,dye,at;
      varying vec2 st;
      varying float made;
      void main(){
        vec3 n=normalize(N),eye=normalize(cameraPosition-wp);
        // Turned by the real face. At the very rim of a tube the smoothed
        // normal already looks away and must not be flipped upside down.
        vec3 real=cross(dFdx(wp),dFdy(wp));
        if(dot(real,eye)<0.)real=-real;
        if(dot(n,real)<0.)n=-n;
        int kind=int(made+.5);
        float far=distance(cameraPosition,wp);
        if(kind==9&&far<9.){vec2 g=abs(fract((abs(n.y)>.7?at.xz:at.xy)/vec2(.036,.10))-.5);if(g.x<.33&&g.y<.44)discard;}
        Skin s=skinOf(kind,at,wp,n,dye,st,far);
        float ao=mix(.72,1.,smoothstep(-.7,.5,s.n.y));
        #ifdef CHAMBER
          // Daylight comes in through the open door and does not get far.
          ao*=mix(.018,.85*exp(min(0.,at.z+.9)*.36),ajar);
        #elif !defined(INDOORS)
          // Little sky reaches the bottom of the ramp.
          if(at.z>-.6&&at.z<12.&&abs(at.x)<2.95&&at.y<3.4)ao*=mix(.40,1.,smoothstep(-.4,3.3,at.y+.12*max(0.,at.z-3.)));
          // Drifted into corners, blown against walls, melted off hot steel.
          float hot=kind==3?.75:kind==7||kind==6?2.:kind==11?.62:0.;
          float cover=snowCover(wp,n,.50+hot+.3*step(at.y,.1));
          if(kind==11)cover=smoothstep(.46,.74,noise2(wp.xz*.83)*.55+noise2(wp.xz*3.1)*.30+.42*smoothstep(1.3,2.75,abs(at.x))+.12*smoothstep(3.,11.,at.z))*step(.2,at.z);
          s.base=mix(s.base,freshSnow*mix(vec3(.80,.80,.81),vec3(1.),kind==11?.45*cover:1.),cover);
          s.shine*=1.-cover;s.n=normalize(mix(s.n,n,cover*.7));s.metal*=1.-cover;
        #endif
        vec3 c=lightOf(s,wp,eye,ao)+s.glow;
        #ifdef INDOORS
          c=indoorAir(c,wp);
        #else
          c=exposed(c,wp);
        #endif
        gl_FragColor=vec4(pow(max(vec3(0.),c),vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`})
  return m
}

// Hands of the gauges. All of them are one mesh, each turns about its own pin.
export function needles(uniforms,count){
  const angle={value:new Array(count).fill(0)},pos=[],pivot=[],axis=[],side=[],dial=[],index=[]
  return {
    angle,
    add(i,c,n,r){
      const up=V(0,1,0),right=up.clone().cross(n).normalize()
      const k=pos.length/3
      for(const [x,y] of [[-.035,-.22],[.035,-.22],[.012,.80],[-.012,.80]]){pos.push(x*r,y*r,0);pivot.push(c.x+n.x*.012,c.y+n.y*.012,c.z+n.z*.012);axis.push(up.x,up.y,up.z);side.push(right.x,right.y,right.z);dial.push(i)}
      index.push(k,k+1,k+2,k,k+2,k+3)
      const m=pos.length/3
      for(let j=0;j<10;j++){const a=j/10*TAU;pos.push(.075*r*cos(a),.075*r*sin(a),.002);pivot.push(c.x+n.x*.012,c.y+n.y*.012,c.z+n.z*.012);axis.push(up.x,up.y,up.z);side.push(right.x,right.y,right.z);dial.push(i);if(j>1)index.push(m,m+j-1,m+j)}
    },
    mesh(){
      const g=new T.BufferGeometry()
      for(const [name,data,n] of [['position',pos,3],['pivot',pivot,3],['up',axis,3],['side',side,3],['dial',dial,1]])g.setAttribute(name,new T.Float32BufferAttribute(data,n))
      g.setIndex(index)
      const m=new T.Mesh(g,new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...uniforms,angle},vertexShader:`
        attribute vec3 pivot,up,side;attribute float dial;
        uniform float angle[${count}];
        varying vec3 wp;
        void main(){
          float a=angle[int(dial+.5)],c=cos(a),s=sin(a);
          vec2 q=vec2(c*position.x+s*position.y,c*position.y-s*position.x);
          vec3 n=cross(side,up);
          wp=(modelMatrix*vec4(pivot+side*q.x+up*q.y+n*position.z,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
        }`,fragmentShader:lighting+`varying vec3 wp;void main(){
          gl_FragColor=vec4(pow(max(vec3(0.),exposed(vec3(.055,.03,.03)*(daySky+daySun*.2),wp)),vec3(2.2)),1.);
          #include <colorspace_fragment>
        }`}))
      m.frustumCulled=false;m.raycast=()=>{}
      return m
    }
  }
}
