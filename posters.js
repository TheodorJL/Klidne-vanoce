import * as T from './vendor/three.module.min.js'
import {random} from './ecology.js'
import {noise} from './light.js'
import {mobile} from './mobile.js'

// Everything printed, written, burnt or smeared in the forest shares one
// sheet: missing people, name plates, a barcode, hands on concrete.
const {PI,sin,cos,min,max,abs,hypot,exp,sqrt,floor,atan2}=Math,TAU=2*PI
export const sheet=2048
// x, y, width, height
export const prints={
  kos:[0,0,400,566],crew:[404,0,400,566],rex:[808,0,400,566],old:[1212,0,400,566],voice:[1616,0,400,566],
  soon:[0,572,400,566],franta:[404,572,400,566],pages:[808,572,520,360],plot:[808,940,520,198],
  hand0:[1336,572,230,290],hand1:[1570,572,230,290],hand2:[1804,572,230,290],claw:[1336,870,700,270],
  plate:[0,1146,520,196],patch:[530,1146,300,110],venca:[840,1146,340,120],bars:[1190,1146,420,420],
  dial0:[1620,1146,200,200],dial1:[1830,1146,200,200],dial2:[1620,1356,200,200],dial3:[1830,1356,200,200],
  paw:[0,1352,200,200],drops:[210,1352,300,200],smear:[520,1270,400,280],label:[930,1280,240,240],scraps:[0,1570,1024,230],
  rules:[1030,1580,500,360],fungi:[0,1806,520,236],leg:[526,1806,210,236],list:[742,1806,170,236],tag:[918,1806,108,150],letter:[1536,1580,360,440]
}

const clip=v=>max(0,min(1,v)),bump=(x,y,a,b,r,s=r)=>exp(-(((x-a)/r)**2)-(((y-b)/s)**2))
const step=(v,a,b)=>{const t=clip((v-a)/(b-a));return t*t*(3-2*t)}

// Heads as little landscapes: height and how dark the skin, hair or cloth is.
// x runs to the right, y down, the face is about 1.2 wide and 1.7 high.
function head({wide=.60,cap,brim,beard=0,moustache=0,brow=.5,nose=.16,glasses,scarf,hair=.0,bald=0,helmet,age=.5,jaw=1,smile=0}){
  return (x,y)=>{
    const k=1-.13*jaw*step(y,.22,.85),X=x/(wide*1.05*k),Y=y/.84,r=abs(X)**2.2+Y*Y
    let z=r<1?.62*sqrt(1-r):-1,ink=.80
    // Shoulders and collar.
    const s=y-.86-.26*x*x*(abs(x)<.9?1:1.4),neck=abs(x)<.30&&y>.4&&y<1.1
    if(z<0&&neck){z=.10*sqrt(1-(x/.31)**2);ink=.62}
    if(z<0&&!scarf)for(const e of [-1,1]){const t=hypot((x-e*wide*1.07)/.085,(y-.04)/.19);if(t<1){z=.10*sqrt(1-t*t)+.02;ink=.62+.2*t}}
    if(s>0&&z<.25){z=.16+.22*min(1,s*2.2)-.12*x*x;ink=.34+.10*sin(x*9)}
    if(r<1){
      z+=nose*bump(x,y,0,.10,.075,.17)+nose*.75*bump(x,y,0,.22,.115,.065)-.09*(bump(x,y,-.23,-.06,.13,.075)+bump(x,y,.23,-.06,.13,.075))
      z+=.05*(bump(x,y,-.27,.18,.13)+bump(x,y,.27,.18,.13))+.045*bump(x,y,0,.44,.16,.035)+.04*bump(x,y,0,.52,.13,.035)+.06*bump(x,y,0,.70,.15,.09)
      z+=.035*brow*(bump(x,y,-.24,-.18,.17,.045)+bump(x,y,.24,-.18,.17,.045))
      for(const k of [-1,1]){
        const e=hypot((x-k*.235)/.105,(y+.055)/.046)
        if(e<1)ink=.92
        ink-=.75*bump(x,y,k*.235,-.052,.036,.038)+.5*bump(x,y,k*.235,-.095,.115,.016)
        ink-=.45*brow*bump(x,y,k*(.24-.02*brow),-.20+.10*brow*(.24-abs(x)),.15,.030)
        ink-=age*.22*bump(x,y,k*(.18+.12*(y-.18)),.34,.022,.13)
      }
      ink-=.80*bump(x,y,0,.49-smile*.7*x*x,.20,.017)+age*.10*(bump(x,y,0,-.34,.3,.012)+bump(x,y,0,-.41,.26,.012))
      ink-=.35*bump(x,y,-.05,.245,.022,.014)+.35*bump(x,y,.05,.245,.022,.014)
      const m=bump(x,y,0,.385+.42*x*x,.25,.052)
      if(moustache){ink-=moustache*m*(.75+.25*sin(x*70+y*31));z+=.05*moustache*m}
      const b=step(y+.45*abs(x),.42,.62)
      if(beard){ink-=beard*b*(.6+.4*noise(x*31,y*47));z+=.03*beard*b}
      if(!bald&&!cap&&!helmet&&!scarf){const h=step(-y+.10*sin(x*7)-.28*abs(x),.36,.44)+step(abs(X)-.35*y,.86,.94)*step(-y,-.2,.05);if(h>.3){ink=.30+hair+.18*sin(x*60+y*25);z+=.05}}
      if(bald){const h=step(abs(X)-.25*y,.84,.92)*step(-y,-.25,.0);if(h>.3){ink=.45+.2*sin(y*70);z+=.03}}
    }
    if(glasses&&r<1.1){for(const k of [-1,1]){const e=abs(hypot((x-k*.235)/.155,(y+.04)/.125)-1);if(e<.11){ink=.08;z+=.03}}if(abs(x)<.09&&abs(y+.07)<.014)ink=.08;if(abs(x)>.38&&abs(y+.07)<.012&&r<1)ink=.12}
    if(cap){
      const t=hypot(x/.68,(y+.52)/.30)
      if(t<1&&y<-.30){z=.70*sqrt(1-t*t)+.15;ink=.34+.07*sin(x*36)*sin(y*41)}
      const v=hypot(x/.52,(y+.30)/.10);if(v<1&&y>-.40){z=.86-.2*v;ink=.20}
    }
    if(brim){const t=hypot(x/.64,(y+.50)/.44);if(t<1&&y<-.24){z=.62*sqrt(1-t*t)+.12;ink=.42+.16*sin(x*74)};if(abs(y+.27)<.075&&abs(x)<.62){z=.70-.3*x*x;ink=.52+.20*sin(x*82)}if(hypot(x,y+.98)<.13){z=.7;ink=.70+.2*noise(x*60,y*60)}}
    if(helmet){const t=hypot(x/.70,(y+.36)/.56);if(t<1&&y<-.32){z=.75*sqrt(1-t*t)+.12+.05*bump(x,0,0,0,.06);ink=.86}if(abs(y+.31)<.035&&abs(x)<.74){z=.9-.3*x*x;ink=.62}}
    if(scarf){const t=hypot(x/.76,(y+.10)/.98),f=hypot(x/.50,(y-.06)/.60);if(t<1&&f>1&&y<.80){z=.55*sqrt(1-t*t)+.10+.03*sin(x*19+y*12);const q=hypot(((x*5+floor(y*5)*.5)%1+1)%1-.5,((y*5)%1+1)%1-.5);ink=q<.2?.86:.36}if(hypot(x*1.3,y-.86)<.12){z=.6;ink=.4}}
    return z<0?null:[z,clip(ink)]
  }
}
// Rex is all ears.
function hound(x,y){
  let z=-1,ink=.6
  const X=abs(x)
  // Ears stand on the skull, dark inside.
  const v=clip((y+.97)/.66),inner=.33-.20*v,outer=.36+.13*v
  if(y>-.97&&y<-.26&&X>inner&&X<outer){const t=(X-inner)/(outer-inner);z=.20+.16*sin(PI*t);ink=t>.28&&t<.80&&v>.22?.20:.62}
  const ruff=hypot(x/(.60+.045*sin(y*34)),(y-.14)/.58);if(ruff<1){z=max(z,.42*sqrt(1-ruff*ruff));ink=.80+.14*sin(X*46+y*29)}
  const skull=hypot(x/.44,(y+.14)/.40);if(skull<1){z=max(z,.50*sqrt(1-skull*skull)+.10);ink=.70-.42*bump(x,y,0,-.36,.20,.17)+.08*sin(X*40+y*60)}
  const c=y-.66-.35*x*x;if(z<0&&c>0){z=.14+.25*min(1,c*2);ink=.74+.14*sin(x*38+y*31)-.34*step(X,.30,.55)}
  if(z<0)return null
  const muzzle=hypot(x/(.215-.05*step(y,.0,.4)),(y-.22)/.36);if(muzzle<1){z=max(z,.46*sqrt(1-muzzle*muzzle)+.36);ink=.44+.26*step(-y,-.05,.12)}
  for(const k of [-1,1]){
    const e=hypot((x-k*.205-.02)/.070,(y+.10+.25*k*(x-k*.205))/.036);if(e<1.45)ink=.12;if(e<.95)ink=.50
    if(hypot(x-k*.205,y+.10)<.030)ink=.02;if(hypot(x-k*.205+.012,y+.112)<.010)ink=1
    ink+=.30*bump(x,y,k*.18,-.20,.05,.022)
  }
  if(hypot(x/.092,(y-.235)/.062)<1){z+=.10;ink=hypot(x+.03,y-.21)<.018?.9:.05}
  ink-=.75*bump(x,y,0,.35,.010,.055)+.75*bump(X,y,.085,.425-.5*X,.085,.013)
  return [z,clip(ink)]
}
// Lines that swell in the shade, the way a banknote draws a face.
function engraving(shape,w,h,{zoom=1.12,up=.02,pitch=4.1,tone='30,28,27',fade=0}={}){
  const c=document.createElement('canvas');c.width=w;c.height=h
  const p=c.getContext('2d'),image=p.createImageData(w,h),d=image.data,k=2*zoom/w,z=new Float32Array(w*h).fill(-1),ink=new Float32Array(w*h)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const q=shape((i+.5-w/2)*k,(j+.5-h/2)*k+up);if(q){z[j*w+i]=q[0];ink[j*w+i]=q[1]}}
  const [r,g,b]=tone.split(',').map(Number),at=(i,j)=>z[max(0,min(h-1,j))*w+max(0,min(w-1,i))]
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const o=j*w+i,here=z[o];let light=.93,lift=0
    if(here>=0){
      const side=v=>v<0?here-.05:v,gx=(side(at(i+1,j))-side(at(i-1,j)))/(2*k),gy=(side(at(i,j+1))-side(at(i,j-1)))/(2*k),l=hypot(gx,gy,1)
      light=clip(ink[o]*(.46+.66*max(0,(gx*.50+gy*.42+.72)/l))+.03);lift=here*9
    }
    const line=(phase,weight)=>{const f=abs((phase%1+1)%1-.5)*2;return step(weight-f,-.22,.22)}
    const dark=1-light
    let a=line((j+lift+2*sin(i*.03))/pitch,dark*1.12)
    if(dark>.52)a=max(a,line((j*.55+i*.84+lift)/pitch,(dark-.52)*1.7))
    if(here>=0&&at(i-2,j)<0||here>=0&&at(i,j-2)<0||here>=0&&at(i+2,j)<0)a=1
    const q=4*o;d[q]=r;d[q+1]=g;d[q+2]=b;d[q+3]=255*a*(1-fade)
  }
  p.putImageData(image,0,0)
  return c
}

let map
// words: what depends on this particular forest, such as the number of trees.
export function printSheet(words={}){
  const c=document.createElement('canvas'),scale=mobile?.5:1;c.width=c.height=sheet*scale
  const p=c.getContext('2d'),rnd=random(18101),narrow='"DIN Condensed","Arial Narrow","Roboto Condensed",Arial,sans-serif',plain='Arial,Helvetica,sans-serif',typed='"Courier New",Courier,monospace',hand='"Bradley Hand","Segoe Script","Comic Sans MS",cursive'
  p.scale(scale,scale)
  const box=(name,draw)=>{const [x,y,w,h]=prints[name];p.save();p.beginPath();p.rect(x,y,w,h);p.clip();p.translate(x,y);draw(w,h);p.restore();p.globalAlpha=1;p.globalCompositeOperation='source-over'}
  const text=(t,x,y,size,color,{font=plain,weight=700,align='center',wide=0,turn=0,italic=''}={})=>{
    p.save();p.translate(x,y);p.rotate(turn);p.font=`${italic} ${weight} ${size}px ${font}`;p.fillStyle=color;p.textAlign=align;p.textBaseline='middle'
    if(wide)p.scale(min(1,wide/p.measureText(t).width),1)
    p.fillText(t,0,0);p.restore()
  }
  const blot=(x,y,r,color)=>{const g=p.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color.replace(/[\d.]+\)$/,'0)'));p.fillStyle=g;p.fillRect(x-r,y-r,2*r,2*r)}

  // --- Posters ---------------------------------------------------------------
  function paper(w,h,{tone='#ece8dc',old=0,torn}={}){
    p.save();p.beginPath()
    // Outline: straight cuts, or what the wind has left of them.
    const edge=(t,k)=>torn?.[k]?torn[k]*(.35+noise(t*9+k*31,k*7.7)*.9+noise(t*41,k*3.1)*.18):1.5
    const pts=[],l=edge(0,3),r=w-edge(0,1),t=edge(1,0),b=h-edge(1,2),R=w-edge(1,1),L=edge(1,3)
    const along=(n,a,b,f)=>{for(let i=0;i<=n;i++)pts.push(f(a+(b-a)*i/n))}
    along(40,l,r,x=>[x,edge(x/w,0)]);along(50,t,b,y=>[w-edge(y/h,1),y]);along(40,R,L,x=>[x,h-edge(x/w,2)]);along(50,h-edge(0,2),edge(0,0),y=>[edge(y/h,3),y])
    pts.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));p.closePath();p.fillStyle=tone;p.fill();p.clip()
    for(let i=0;i<26;i++)blot(rnd()*w,rnd()*h,20+90*rnd(),`rgba(${old?'120,84,40':'150,140,115'},${(.03+.05*rnd())*(1+3*old)})`)
  }
  function wear(w,h,{old=0,run=0}={}){
    // Damp crept in from below, creases and rust from the staples.
    const g=p.createLinearGradient(0,h*.72,0,h);g.addColorStop(0,'rgba(96,84,60,0)');g.addColorStop(1,`rgba(96,84,60,${.20+.25*old})`);p.fillStyle=g;p.fillRect(0,0,w,h)
    for(let i=0;i<5;i++){const x=rnd()*w;p.strokeStyle=i%2?'rgba(255,255,255,.28)':'rgba(60,50,40,.16)';p.lineWidth=1+rnd();p.beginPath();p.moveTo(x,0);p.lineTo(x+(rnd()-.5)*120,h);p.stroke()}
    for(let i=0;i<run;i++){const x=w*(.1+.8*rnd()),y=h*(.12+.5*rnd()),l=40+120*rnd(),q=p.createLinearGradient(0,y,0,y+l);q.addColorStop(0,'rgba(40,38,52,.20)');q.addColorStop(1,'rgba(40,38,52,0)');p.fillStyle=q;p.fillRect(x,y,3+9*rnd(),l)}
    for(const [x,y] of [[16,14],[w-16,14],[14,h*.52],[w-14,h*.55]]){blot(x,y,18,'rgba(122,62,20,.55)');p.fillStyle='#7d7c78';p.fillRect(x-9,y-1.6,18,3.2)}
    p.restore()
  }
  // Strips with a name to tear off. Some are gone.
  function strips(w,h,word,gone){
    const n=9,top=h-86
    p.strokeStyle='rgba(30,30,30,.55)';p.lineWidth=1.4;p.setLineDash([5,4]);p.beginPath();p.moveTo(8,top);p.lineTo(w-8,top);p.stroke();p.setLineDash([])
    for(let i=0;i<n;i++){
      const x=w*i/n
      if(gone.includes(i)){p.globalCompositeOperation='destination-out';p.fillStyle='#000';p.beginPath();p.moveTo(x+1,h);p.lineTo(x+1,top+8*rnd());p.lineTo(x+w/n*.5,top+3+13*rnd());p.lineTo(x+w/n-1,top+8*rnd());p.lineTo(x+w/n-1,h);p.fill();p.globalCompositeOperation='source-over';continue}
      p.strokeStyle='rgba(30,30,30,.7)';p.beginPath();p.moveTo(x,top);p.lineTo(x,h);p.stroke()
      text(word,x+w/n/2,top+42,17,'#26241f',{turn:-PI/2,wide:70})
    }
  }
  const face=(shape,x,y,w,h,o)=>{p.drawImage(engraving(shape,floor(w*(mobile?.6:1)),floor(h*(mobile?.6:1)),o),x,y,w,h)}
  const frame=(x,y,w,h)=>{p.strokeStyle='rgba(30,28,26,.8)';p.lineWidth=2.4;p.strokeRect(x,y,w,h)}

  box('kos',(w,h)=>{
    paper(w,h);text('HLEDÁ SE',w/2,44,68,'#a81d16',{font:narrow,wide:w*.86})
    face(head({cap:1,moustache:.95,brow:.8,age:.9,nose:.17}),95,80,210,216);frame(95,80,210,216)
    text('Vendelín Kos',w/2,324,43,'#1d1c1a',{wide:w*.86});text('údržbář, 54 let',w/2,358,25,'#1d1c1a',{weight:400})
    text('Naposledy viděn 18. října u vrat.',w/2,390,22,'#1d1c1a',{wide:w*.9})
    text('Zvláštní znamení: má obě ruce',w/2,420,22,'#1d1c1a',{wide:w*.9});text('(stav k 18. říjnu).',w/2,444,20,'#1d1c1a',{weight:400})
    text('Prosím. Jaruška',w/2,467,19,'#1f3f86',{font:hand,weight:400})
    strips(w,h,'JARUŠKA',[2,6]);wear(w,h,{run:5})
  })
  box('crew',(w,h)=>{
    paper(w,h,{tone:'#e9ead9',torn:[0,0,0,26]});text('HLEDÁME',w/2,42,64,'#1d1c1a',{font:narrow,wide:w*.8})
    text('partu elektrikářů, 4 osoby',w/2,82,28,'#1d1c1a',{wide:w*.88})
    const look=[{moustache:.8,brow:.7,wide:.62},{brow:.4,nose:.12,smile:.8,jaw:.6},{beard:.8,brow:.8,nose:.19},{glasses:1,brow:.5,wide:.54}]
    look.forEach((o,i)=>{const x=22+(i%2)*182,y=102+floor(i/2)*140;face(head({helmet:1,...o}),x,y,174,134,{zoom:1.25,pitch:3.6});frame(x,y,174,134)})
    text('Přijeli zapojit jednu zásuvku.',w/2,404,25,'#1d1c1a',{wide:w*.9});text('Světlo svítí. Oni už ne.',w/2,432,25,'#1d1c1a',{wide:w*.8})
    text('Odměna: vcelku 500 Kč,',w/2,456,18,'#1d1c1a',{weight:400});text('po kusech dohodou.',w/2,474,18,'#1d1c1a',{weight:400})
    strips(w,h,'ELEKTRO',[0,1,2,3,4,5,6,7,8]);wear(w,h,{run:3})
  })
  box('rex',(w,h)=>{
    paper(w,h,{tone:'#f0ecd9'});text('REX',w/2,56,96,'#1d1c1a',{font:narrow,wide:w*.7})
    face(hound,85,104,230,220,{zoom:1.05,up:.06});frame(85,104,230,220)
    text('vlčák, 6 let, hodný',w/2,350,30,'#1d1c1a',{wide:w*.8})
    text('Naposledy štěkal 3. listopadu',w/2,386,24,'#1d1c1a',{wide:w*.88});text('ve 22:10.',w/2,412,24,'#1d1c1a')
    text('Obojek se našel. Zapnutý.',w/2,448,25,'#1d1c1a',{wide:w*.82,weight:400})
    strips(w,h,'REX',[4]);wear(w,h,{run:4})
  })
  box('old',(w,h)=>{
    paper(w,h,{tone:'#cdb68a',old:1,torn:[16,40,60,10]});p.globalAlpha=.62
    text('POHŘEŠUJE SE',w*.48,56,46,'#4a3a26',{font:'Georgia,serif',wide:w*.74})
    face(head({scarf:1,brow:.35,age:1,nose:.13,smile:.5}),95,86,200,212,{tone:'82,62,38',fade:.30});p.strokeStyle='#5d4a30';p.lineWidth=2;p.strokeRect(95,86,200,212)
    p.globalAlpha=.58
    ;['Květuše Malá, nar. 1921.','Odešla na houby 14. září 1983.','Košík se našel. Byl plný.','Houby byly výborné.'].forEach((t,i)=>text(t,w*.48,332+i*31,22,'#4a3a26',{font:typed,wide:w*.76}))
    text('Okresní oddělení VB',w*.48,464,17,'#4a3a26',{font:typed,weight:400});p.globalAlpha=1
    for(let i=0;i<9;i++)blot(rnd()*w,rnd()*h,40+80*rnd(),`rgba(${i%2?'92,58,22':'232,214,170'},${.10+.16*rnd()})`)
    wear(w,h,{old:1})
  })
  box('voice',(w,h)=>{
    paper(w,h,{tone:'#e6ecec',torn:[0,0,34,0]});text('ZTRATIL SE',w/2,40,52,'#1d1c1a',{font:narrow,wide:w*.74});text('HLASATEL',w/2,86,54,'#a81d16',{font:narrow,wide:w*.74})
    face(head({glasses:1,bald:1,brow:.3,age:.6,wide:.64,smile:.7,nose:.14}),90,118,220,214);frame(90,118,220,214)
    text('Otakar Hlas, obecní rozhlas',w/2,362,25,'#1d1c1a',{wide:w*.88})
    text('Jeho hlas pořád slyšíme.',w/2,398,27,'#1d1c1a',{wide:w*.86});text('Z lesa. Každý večer v šest.',w/2,430,25,'#1d1c1a',{wide:w*.82})
    text('Neodpovídejte mu.',w/2,464,24,'#a81d16')
    strips(w,h,'OBEC',[7]);wear(w,h,{run:4})
  })
  box('soon',(w,h)=>{paper(w,h,{tone:'#f3f2ee'});text('BRZY',w/2,h*.47,150,'#17171a',{font:narrow,wide:w*.72});wear(w,h)})
  box('franta',(w,h)=>{
    paper(w,h,{tone:'#f1efe8'});text('ZTRATIL SE',w/2,44,66,'#a81d16',{font:narrow,wide:w*.88})
    face(head({brim:1,brow:1,age:1,nose:.24,beard:.32,moustache:.55,smile:-.7,wide:.63}),95,80,210,216);frame(95,80,210,216)
    text('František',w/2,324,46,'#1d1c1a',{wide:w*.7});text('důchodce',w/2,358,26,'#1d1c1a',{weight:400})
    text('Naposledy viděn 24. prosince u vrat.',w/2,392,23,'#1d1c1a',{wide:w*.9})
    text('Nálezce si ho může nechat.',w/2,424,24,'#1d1c1a',{wide:w*.84})
    text('Vylepeno 23. prosince',w/2,458,17,'#1d1c1a',{weight:400})
    strips(w,h,'BOŽKA',[]);wear(w,h)
  })
  // What is left when dozens of them have been torn down again.
  box('scraps',(w,h)=>{
    for(let i=0;i<8;i++)for(let j=0;j<2;j++){
      const x=i*128,y=j*115,tone=['#ece8dc','#d9c79c','#e6ecec','#f0e3a8','#c9ae7a','#efe9e0','#dfe6d2','#e3c9b0'][floor(rnd()*8)]
      p.fillStyle=tone;p.fillRect(x,y,127,114)
      const words=['ZTRA','HLEDÁ','ODMĚ','VIDĚL','PROSÍ','NAPO','JMÉNO','VRAŤ','ČERV','1994','KDE','DĚDA']
      p.save();p.beginPath();p.rect(x,y,127,114);p.clip()
      text(words[floor(rnd()*words.length)],x+8+30*rnd(),y+24+30*rnd(),30+34*rnd(),rnd()<.4?'#a03228':'#2a2824',{font:narrow,align:'left',turn:(rnd()-.5)*.1})
      for(let q=0;q<3;q++){p.fillStyle='rgba(40,38,34,.55)';p.fillRect(x+8,y+66+q*14,50+70*rnd(),4)}
      for(let q=0;q<3;q++)blot(x+128*rnd(),y+115*rnd(),20+40*rnd(),'rgba(110,70,30,.35)')
      p.restore()
    }
  })

  // --- Notes and boards ----------------------------------------------------------
  // Handwriting never sits on the line. Every row leans its own way.
  const written=(rows,x,y,size,gap,color,{lean=.012,wide=0,align='left',weight=400}={})=>rows.forEach((t,i)=>text(t,x+(rnd()-.5)*3,y+i*gap+(rnd()-.5)*2.5,size*(.97+.06*rnd()),color,{font:hand,weight,align,wide,turn:(rnd()-.5)*2*lean}))
  box('leg',(w,h)=>{
    p.save();p.beginPath();p.rect(2,2,w-4,h-4);p.clip();p.fillStyle='#e9e2c6';p.fillRect(0,0,w,h)
    p.strokeStyle='rgba(70,100,150,.30)';p.lineWidth=1;for(let y=30;y<h;y+=21){p.beginPath();p.moveTo(0,y);p.lineTo(w,y);p.stroke()}
    p.strokeStyle='rgba(180,60,60,.35)';p.beginPath();p.moveTo(24,0);p.lineTo(24,h);p.stroke()
    text('NALEZENA',w*.55,30,33,'#17203f',{font:hand,wide:w*.74});text('NOHA',w*.55,68,46,'#17203f',{font:hand,wide:w*.66})
    written(['vel. 43, pravá.','Majitel ať si','pro ni přijde.'],w*.55,108,25,29,'#17203f',{align:'center',wide:w*.78});written(['Tomáš'],w*.68,206,27,0,'#17203f',{align:'center',weight:700})
    p.strokeStyle='#17203f';p.lineWidth=2;p.beginPath();p.moveTo(w*.44,221);p.quadraticCurveTo(w*.7,214,w*.94,223);p.stroke()
    for(let i=0;i<5;i++)blot(rnd()*w,rnd()*h,20+40*rnd(),'rgba(120,96,60,.20)');blot(w*.12,h*.86,30,'rgba(82,16,14,.55)');p.restore()
  })
  // Boards of old planks. The paint has let go along the grain.
  const plank=(w,h,rows,tone)=>{
    for(let i=0;i<rows;i++){const y=h*i/rows,q=.86+.22*rnd();p.fillStyle=`rgb(${tone.map(v=>v*q|0).join()})`;p.fillRect(0,y,w,h/rows);for(let k=0;k<70;k++){p.strokeStyle=`rgba(${rnd()<.5?'40,28,18':'215,200,175'},${.05+.12*rnd()})`;p.lineWidth=.6+1.6*rnd();const v=y+rnd()*h/rows;p.beginPath();p.moveTo(rnd()*w*.4,v);p.bezierCurveTo(w*.4,v+6*(rnd()-.5),w*.7,v+6*(rnd()-.5),w*(.6+.4*rnd()),v+4*(rnd()-.5));p.stroke()};p.fillStyle='rgba(12,8,6,.8)';if(i)p.fillRect(0,y-1.6,w,3.2)}
  }
  const flaked=(w,h,amount)=>{p.globalCompositeOperation='source-atop';for(let i=0;i<w*h*amount;i++){const x=rnd()*w,y=rnd()*h;if(noise(x*.03,y*.05)<.45)continue;p.fillStyle=`rgba(${92+40*rnd()|0},${76+34*rnd()|0},${58+26*rnd()|0},.8)`;p.fillRect(x,y,2+13*rnd()*rnd(),.8+1.5*rnd())}p.globalCompositeOperation='source-over'}
  box('fungi',(w,h)=>{
    plank(w,h,3,[112,90,66]);p.fillStyle='rgba(232,226,206,.90)';p.fillRect(0,0,w,h);flaked(w,h,.018)
    text('VŠECHNY HOUBY',w*.42,46,58,'#2b2a24',{font:narrow,wide:w*.70});text('JSOU JEDLÉ',w*.42,104,58,'#2b2a24',{font:narrow,wide:w*.62})
    text('Některé jenom jednou.',w*.44,186,40,'#a02018',{font:hand,wide:w*.80})
    // A fly agaric that means well.
    p.save();p.translate(w*.885,h*.40);p.fillStyle='#ddd6c2';p.beginPath();p.moveTo(-13,0);p.quadraticCurveTo(-10,40,-19,66);p.lineTo(19,66);p.quadraticCurveTo(10,40,13,0);p.fill();p.fillStyle='#b3261b';p.beginPath();p.moveTo(-46,10);p.quadraticCurveTo(-40,-46,0,-48);p.quadraticCurveTo(40,-46,46,10);p.quadraticCurveTo(0,22,-46,10);p.fill();p.fillStyle='#f0ead9';for(const [x,y,r] of [[-24,-12,7],[2,-30,8],[25,-10,6.5],[-4,-4,5.5],[14,4,4]]){p.beginPath();p.arc(x,y,r,0,7);p.fill()};p.restore()
    flaked(w,h,.003);for(const x of [w*.12,w*.76])for(const y of [22,h/2,h-22]){blot(x,y,14,'rgba(94,48,18,.6)');p.fillStyle='#4a4643';p.beginPath();p.arc(x,y,4,0,7);p.fill()}
  })
  box('rules',(w,h)=>{
    p.fillStyle='#e9e6d6';p.beginPath();p.roundRect(2,2,w-4,h-4,16);p.fill();p.fillStyle='#1f5a34';p.beginPath();p.roundRect(2,2,w-4,74,[16,16,0,0]);p.fill();p.strokeStyle='#1f5a34';p.lineWidth=7;p.beginPath();p.roundRect(5,5,w-10,h-10,14);p.stroke()
    text('LESNÍ ŘÁD',w/2,42,58,'#f0ecdc',{font:narrow,wide:w*.6})
    // Fire, axe, mouth: none of it.
    const no=(x,draw)=>{p.save();p.translate(x,136);p.fillStyle='#f6f3e8';p.beginPath();p.arc(0,0,42,0,7);p.fill();p.fillStyle=p.strokeStyle='#1d1c1a';p.lineWidth=5;p.lineCap='round';draw();p.strokeStyle='#b3211a';p.lineWidth=8;p.beginPath();p.arc(0,0,40,0,7);p.stroke();p.beginPath();p.moveTo(-28,28);p.lineTo(28,-28);p.stroke();p.restore()}
    no(w*.22,()=>{p.beginPath();p.moveTo(0,-26);p.bezierCurveTo(20,-6,20,18,0,22);p.bezierCurveTo(-20,18,-15,2,-7,-7);p.bezierCurveTo(-4,2,4,-8,0,-26);p.fill()})
    no(w*.50,()=>{p.beginPath();p.moveTo(-17,24);p.lineTo(13,-20);p.stroke();p.beginPath();p.moveTo(3,-24);p.lineTo(24,-10);p.quadraticCurveTo(22,8,8,8);p.lineTo(-2,-10);p.fill()})
    no(w*.78,()=>{p.beginPath();p.arc(-7,0,17,-.55,.55,true);p.lineTo(-3,0);p.fill();for(const r of [15,24]){p.beginPath();p.arc(6,0,r,-.5,.5);p.stroke()}})
    text('Zákaz rozdělávání ohně, kácení a křiku.',w/2,210,27,'#1d1c1a',{wide:w*.9})
    text('Umírejte prosím u cesty,',w/2,258,32,'#1d1c1a',{wide:w*.80});text('odvážíme jen do 3,5 t.',w/2,294,32,'#1d1c1a',{wide:w*.72})
    text('Děkujeme. Lesní správa',w/2,334,19,'#1d1c1a',{weight:400})
    for(let i=0;i<16;i++)blot(rnd()<.5?rnd()*30:w-rnd()*30,rnd()*h,8+22*rnd(),'rgba(98,52,20,.45)');for(let i=0;i<9;i++){const x=rnd()*w,q=p.createLinearGradient(0,60,0,h);q.addColorStop(0,'rgba(60,70,50,.22)');q.addColorStop(1,'rgba(60,70,50,0)');p.fillStyle=q;p.fillRect(x,60,4+16*rnd(),h)}
    for(const [x,y] of [[22,22],[w-22,22],[22,h-22],[w-22,h-22]]){blot(x,y,16,'rgba(94,48,18,.7)');p.fillStyle='#77746c';p.beginPath();p.arc(x,y,6,0,7);p.fill()}
  })
  box('list',(w,h)=>{
    p.save();p.beginPath();p.moveTo(3,8);for(let i=0;i<=20;i++)p.lineTo(3+(w-6)*i/20,5+5*noise(i*.9,3));p.lineTo(w-3,h-4);p.lineTo(4,h-3);p.fillStyle='#ece9df';p.fill();p.clip()
    p.strokeStyle='rgba(80,110,160,.28)';p.lineWidth=1;for(let y=12;y<h;y+=17){p.beginPath();p.moveTo(0,y);p.lineTo(w,y);p.stroke()}for(let x=8;x<w;x+=17){p.beginPath();p.moveTo(x,0);p.lineTo(x,h);p.stroke()}
    written(['kapr','vánočka','purpura','lopata','pytle (velký!)','svíčky'],20,34,27,33,'#20264a',{wide:w*.82});p.strokeStyle='#20264a';p.lineWidth=2.4;for(const [y,l] of [[34,58],[67,92]]){p.beginPath();p.moveTo(14,y+2);p.lineTo(22+l,y-3);p.stroke()}
    p.beginPath();p.moveTo(24,182);p.lineTo(140,179);p.stroke();for(let i=0;i<4;i++)blot(rnd()*w,rnd()*h,26+34*rnd(),'rgba(120,110,90,.18)');p.restore()
  })
  box('tag',(w,h)=>{
    p.fillStyle='#c9b48a';p.beginPath();p.moveTo(24,2);p.lineTo(w-24,2);p.lineTo(w-2,28);p.lineTo(w-2,h-2);p.lineTo(2,h-2);p.lineTo(2,28);p.fill();p.fillStyle='#6b5636';p.beginPath();p.arc(w/2,14,6,0,7);p.fill()
    written(['Kapr','Lojzík'],w/2,36,23,24,'#2a1c12',{align:'center',weight:700,wide:w*.8});written(['Přežil','Vánoce 2024.','Vánoce','2025 ne.'],w/2,84,15.5,18,'#2a1c12',{align:'center',wide:w*.86})
  })
  box('letter',(w,h)=>{
    p.save();p.beginPath();p.rect(2,2,w-4,h-4);p.clip();p.fillStyle='#f0ede2';p.fillRect(0,0,w,h)
    // Letters of somebody who has only just learned them.
    const wax=(t,x,y,size,color)=>{let X=x;for(const ch of t){text(ch,X,y+(rnd()-.5)*7,size*(.92+.18*rnd()),color,{font:hand,align:'left',turn:(rnd()-.5)*.16});p.font=`700 ${size}px ${hand}`;X+=p.measureText(ch).width*1.06}}
    wax('Milý Ježíšku,',26,38,36,'#2a53a8');wax('vrať tatínka.',38,84,36,'#2a53a8');wax('Stačí i zbytek.',30,130,34,'#2a53a8')
    const line=(points,color,wide=6)=>{p.strokeStyle=color;p.lineWidth=wide;p.lineCap=p.lineJoin='round';p.beginPath();points.forEach(([x,y],i)=>i?p.lineTo(x+2*(rnd()-.5),y+2*(rnd()-.5)):p.moveTo(x,y));p.stroke()}
    const scrawl=(x,y,a,b,color)=>{p.strokeStyle=color;p.lineWidth=4.5;p.beginPath();for(let i=0;i<=26;i++){const t=i/26;p.lineTo(x+(i%2?a:-a)*(.75+.3*rnd()),y-b+2*b*t)}p.stroke()}
    // Mum, me, and dad in his yellow helmet.
    const face_=(x,y,r)=>{p.strokeStyle='#3a332c';p.lineWidth=4;p.beginPath();p.arc(x,y,r,0,7);p.stroke();p.fillStyle='#3a332c';for(const k of [-1,1]){p.beginPath();p.arc(x+k*r*.35,y-r*.1,2.6,0,7);p.fill()}}
    face_(84,222,20);scrawl(84,282,24,34,'#a8327a');line([[72,318],[70,356]],'#3a332c',4);line([[96,318],[98,356]],'#3a332c',4)
    face_(158,272,16);scrawl(158,318,14,24,'#2f8a4a');line([[151,342],[149,366]],'#3a332c',4);line([[165,342],[167,366]],'#3a332c',4);line([[108,268],[142,306]],'#3a332c',4)
    face_(258,204,23);scrawl(258,276,28,42,'#dd6a16');line([[244,320],[240,366]],'#3a332c',4.5);line([[272,320],[276,366]],'#3a332c',4.5);line([[230,258],[176,306]],'#3a332c',4)
    p.fillStyle='#e0b018';p.beginPath();p.arc(258,192,26,PI,0);p.fill();line([[226,193],[292,193]],'#e0b018',7)
    line([[18,372],[90,366],[180,374],[340,367]],'#7fa7d8',7);for(let i=0;i<26;i++){p.fillStyle='#7fa7d8';p.beginPath();p.arc(20+rnd()*w*.9,165+rnd()*200,2.4,0,7);p.fill()}
    p.fillStyle='#e6c22a';for(let k=0;k<5;k++){p.save();p.translate(328,172);p.rotate(k*TAU/5);p.beginPath();p.moveTo(0,-19);p.lineTo(5,-4);p.lineTo(-5,-4);p.fill();p.restore()}
    // Folded in four, wet once.
    p.fillStyle='rgba(80,70,60,.13)';p.fillRect(0,h/2-1.5,w,3);p.fillRect(w/2-1.5,0,3,h);for(let i=0;i<4;i++)blot(rnd()*w,rnd()*h,40+50*rnd(),'rgba(130,130,150,.16)')
    p.restore()
  })

  // --- Things with a name on them ------------------------------------------------
  box('plate',(w,h)=>{
    p.fillStyle='#e8e4d6';p.beginPath();p.roundRect(3,3,w-6,h-6,22);p.fill();p.strokeStyle='#17181a';p.lineWidth=8;p.beginPath();p.roundRect(16,16,w-32,h-32,14);p.stroke()
    text('K.L.I.D.',w/2,70,84,'#17181a',{font:narrow,wide:w*.62});text('Slyším vás.',w/2,140,50,'#a81d16',{font:narrow,wide:w*.56})
    for(const x of [34,w-34]){blot(x,h/2,24,'rgba(112,58,18,.75)');blot(x,h/2+20,20,'rgba(112,58,18,.4)');p.fillStyle='#8c8a84';p.beginPath();p.arc(x,h/2,8,0,7);p.fill()}
    for(let i=0;i<20;i++)blot(rnd()*w,rnd()<.5?rnd()*14:h-rnd()*14,6+16*rnd(),'rgba(98,52,20,.6)')
  })
  box('patch',(w,h)=>{p.fillStyle='#e9e4d2';p.fillRect(0,0,w,h);p.strokeStyle='#2a3350';p.lineWidth=7;p.setLineDash([11,5]);p.strokeRect(9,9,w-18,h-18);p.setLineDash([]);text('V. KOS',w/2,h/2+4,74,'#1f2744',{font:narrow,wide:w*.72});blot(w*.86,h*.9,70,'rgba(84,10,12,.85)');blot(w*.2,h*.1,40,'rgba(70,50,30,.4)')})
  box('venca',(w,h)=>{text('VENCA',w/2,h/2+6,104,'#16171a',{font:hand,weight:700,turn:-.05,wide:w*.86})})
  box('label',(w,h)=>{p.fillStyle='#e3b414';p.fillRect(0,0,w,h);p.strokeStyle='#16171a';p.lineWidth=10;p.strokeRect(9,9,w-18,h-18);p.beginPath();p.ellipse(w/2,h*.42,72,40,0,0,7);p.stroke();p.fillStyle='#16171a';p.beginPath();p.arc(w/2,h*.42,22,0,7);p.fill();text('SLEDOVÁNO',w/2,h*.79,40,'#16171a',{font:narrow,wide:w*.78})})
  // Burnt into the wood: every tree is a piece of stock.
  box('bars',(w,h)=>{
    p.fillStyle='rgba(38,20,10,.95)';let x=40,k=0
    while(x<w-44){const b=[4,7,11,15][floor(rnd()*4)];p.fillRect(x,40,b,k<3||x>w-66?296:270);x+=b+[4,7,10][floor(rnd()*3)];k++}
    text(words.piece||'KUS 115 Z 704',w/2,362,54,'rgba(38,20,10,.95)',{font:narrow,wide:w*.80})
    p.globalCompositeOperation='destination-out';for(let i=0;i<900;i++){p.globalAlpha=.3+.6*rnd();p.beginPath();p.arc(rnd()*w,rnd()*h,.6+1.7*rnd(),0,7);p.fill()}
  })
  // The surveyors' notebook, open where they stopped writing.
  box('pages',(w,h)=>{
    p.fillStyle='#ded7c0';p.fillRect(0,0,w,h)
    p.strokeStyle='rgba(70,100,150,.35)';p.lineWidth=1.2;for(let y=34;y<h;y+=22){p.beginPath();p.moveTo(8,y);p.lineTo(w-8,y);p.stroke()}
    const g=p.createLinearGradient(w/2-40,0,w/2+40,0);g.addColorStop(0,'rgba(60,45,30,0)');g.addColorStop(.5,'rgba(60,45,30,.55)');g.addColorStop(1,'rgba(60,45,30,0)');p.fillStyle=g;p.fillRect(w/2-40,0,80,h)
    ;['12. října. Tři chlapi,','čtyři dny, deset piv.','13. října. Uprostřed lesa','chybí kus pole. Včera','20 metrů, dneska 21.','14. října. Večer hrálo','rádio na stromě. Počasí,','potom my tři.','15. října. V noci kolem','stanu někdo chodil.','Krok 1,90. Přesně.','Pokaždé.'].forEach((t,i)=>text(t,20,27+i*22+(rnd()-.5)*2,18,'#1d2c5a',{font:hand,weight:400,align:'left',turn:(rnd()-.5)*.012}))
    ;['16. října. Luboš zařval,','že chce mít aspoň chvíli','klid. Rádio: Zařizuji.','17. října. Luboš má klid.','Hrnky jsme zalili tři.','Ten třetí někdo vypil.'].forEach((t,i)=>text(t,w/2+20,27+i*22,18,'#1d2c5a',{font:hand,weight:400,align:'left',turn:(rnd()-.5)*.02}))
    text('Už je klid.',w*.75,h*.66,46,'#151515',{font:'Georgia,serif',weight:400})
    for(let i=0;i<5;i++)blot(rnd()*w,rnd()*h,30+50*rnd(),'rgba(120,96,60,.22)')
  })
  // Their map. In the middle somebody ran out of forest.
  box('plot',(w,h)=>{
    p.fillStyle='#e4ddc6';p.fillRect(0,0,w,h);p.lineWidth=1.4
    for(let k=1;k<9;k++){p.strokeStyle='rgba(122,84,44,.6)';p.beginPath();for(let i=0;i<=60;i++){const a=i/60*TAU,r=22*k+13*noise(cos(a)*2+k*.3,sin(a)*2+9)*k*.5;p.lineTo(w*.52+r*1.5*cos(a),h*.5+r*.8*sin(a))}p.stroke()}
    p.fillStyle='#e4ddc6';p.beginPath();p.ellipse(w*.52,h*.5,46,30,0,0,7);p.fill();p.strokeStyle='#a81d16';p.lineWidth=3;for(let i=0;i<3;i++){p.beginPath();p.ellipse(w*.52+i,h*.5,50+3*i,34+2*i,.1*i,0,7);p.stroke()}
    text('?',w*.52,h*.5+2,46,'#a81d16',{font:hand})
  })
  // Dials of watches that stopped on the eighteenth of the tenth, at 18:10.
  for(let i=0;i<4;i++)box('dial'+i,(w,h)=>{
    p.translate(w/2,h/2);const [bg,fg]=[['#ece8db','#17181a'],['#15181d','#e9e6da'],['#d8c894','#2a2118'],['#20314f','#e9e6da']][i]
    p.fillStyle=bg;p.beginPath();p.arc(0,0,99,0,7);p.fill()
    for(let k=0;k<12;k++){p.save();p.rotate(k/12*TAU);p.fillStyle=fg;p.fillRect(-(k%3?2:4),-92,k%3?4:8,k%3?13:20);p.restore()}
    for(const [a,l,b] of [[(18+10/60)/12*TAU,50,9],[10/60*TAU,76,6]]){p.save();p.rotate(a);p.fillStyle=fg;p.fillRect(-b/2,-l,b,l+12);p.restore()}
    p.save();p.rotate(TAU*.0);p.fillStyle='#b3271d';p.fillRect(-1.5,-82,3,100);p.restore();p.fillStyle=fg;p.beginPath();p.arc(0,0,7,0,7);p.fill()
  })

  // --- Dried blood ---------------------------------------------------------------
  // Drawn as shapes, then eaten away by the grain of the concrete.
  const dry=(w,h,amount)=>{p.globalCompositeOperation='destination-out';for(let i=0;i<w*h*amount;i++){const x=rnd()*w,y=rnd()*h,k=noise(x*.05,y*.05);p.globalAlpha=.25+.75*rnd();p.beginPath();p.arc(x,y,(.4+1.9*rnd())*(.4+k),0,7);p.fill()}p.globalAlpha=1;p.globalCompositeOperation='source-over'}
  const blood=a=>`rgba(${66+14*rnd()|0},${16+6*rnd()|0},${12+4*rnd()|0},${a})`
  for(const [i,slide] of [[0,0],[1,110],[2,46]])box('hand'+i,(w,h)=>{
    const palm=(dy,a)=>{
      p.save();p.translate(w/2,h*.36+dy);p.rotate(.12*(i-1));p.fillStyle=blood(a)
      const pad=(x,y,rx,ry,t=0)=>{p.beginPath();p.ellipse(x,y,rx,ry,t,0,7);p.fill()}
      pad(-9,30,18,30,.24);pad(20,32,16,29,-.16);pad(3,11,32,16)
      for(const [x,l,t] of [[-27,.86,-.20],[-9,1.02,-.05],[10,.97,.08],[28,.78,.24]]){p.save();p.translate(x,-6);p.rotate(t);p.globalAlpha=.8;pad(0,-34*l,6.2,35*l);p.globalAlpha=1;for(const [y,r,q] of [[-13*l,8.2,13],[-37*l,7.8,11.6],[-58*l,8.2,12]])pad(0,y,r,q*l);p.restore()}
      p.save();p.translate(-33,24);p.rotate(-.88);p.globalAlpha=.8;pad(0,-24,6.8,27);p.globalAlpha=1;pad(0,-13,9.4,15);pad(0,-38,8.6,14);p.restore();p.restore()
    }
    // The hand slid down. Every finger drew its own line.
    if(slide)for(let k=0;k<slide;k+=1.5)palm(k*1.15,.030*(1-k/slide)+.012)
    palm(0,.92);dry(w,h,.055)
    for(let k=0;k<4;k++){const x=w*(.3+.4*rnd()),y=h*(.4+.15*rnd()),l=30+80*rnd();p.strokeStyle=blood(.7);p.lineWidth=2+2.5*rnd();p.lineCap='round';p.beginPath();p.moveTo(x,y);p.lineTo(x+2*rnd(),y+l);p.stroke()}
  })
  // Five lines through the skin of the concrete, a little blood in them.
  box('claw',(w,h)=>{
    for(let k=0;k<5;k++){
      const y=38+k*46+6*rnd(),pts=[];for(let i=0;i<=60;i++){const t=i/60;pts.push([20+t*(w-60-26*abs(k-2)),y+10*sin(t*2.1+k*.2)+3*noise(t*40,k*9)+t*t*18])}
      for(const [d,wide,color] of [[3.5,15,'rgba(205,203,196,.55)'],[0,9.5,'rgba(24,22,20,.92)'],[-3.6,3,'rgba(232,230,222,.75)']]){
        p.strokeStyle=color;for(let i=1;i<pts.length;i++){const t=i/60,q=sin(PI*min(1,t*1.02))**.45*(.7+.6*noise(t*30,k*5+d));p.lineWidth=max(.4,wide*q);p.lineCap='round';p.beginPath();p.moveTo(pts[i-1][0],pts[i-1][1]+d);p.lineTo(pts[i][0],pts[i][1]+d);p.stroke()}
      }
      p.strokeStyle='rgba(74,14,12,.8)';p.lineWidth=4;p.beginPath();for(let i=34;i<=60;i++)p.lineTo(pts[i][0],pts[i][1]);p.stroke()
      p.fillStyle=blood(.85);p.beginPath();p.arc(pts[60][0],pts[60][1],6+3*rnd(),0,7);p.fill()
    }
    dry(w,h,.012)
  })
  box('paw',(w,h)=>{p.translate(w/2,h/2);p.fillStyle=blood(.9);for(const [x,y,a,b,t] of [[0,26,34,26,0],[-20,36,19,17,0],[20,36,19,17,0],[-17,-34,14,22,-.1],[17,-34,14,22,.1],[-46,-6,13,20,-.42],[46,-6,13,20,.42]]){p.beginPath();p.ellipse(x,y,a,b,t,0,7);p.fill()}p.translate(-w/2,-h/2);dry(w,h,.05)})
  box('drops',(w,h)=>{for(let i=0;i<46;i++){const r=1.5+15*rnd()**3,x=r+8+rnd()*(w-2*r-16),y=r+8+rnd()*(h-2*r-16);p.fillStyle=blood(.94);p.beginPath();for(let k=0;k<=16;k++){const a=k/16*TAU,q=r*(1+.16*sin(a*3+i)+.12*sin(a*7+i*2));p.lineTo(x+q*cos(a),y+q*sin(a))}p.fill()}})
  box('smear',(w,h)=>{for(let k=0;k<44;k++){const y=30+rnd()*(h-60),x0=10+60*rnd(),l=(w-90)*(.45+.55*rnd());const g=p.createLinearGradient(x0,0,x0+l,0);g.addColorStop(0,blood(.7));g.addColorStop(1,'rgba(70,12,11,0)');p.strokeStyle=g;p.lineWidth=2+10*rnd();p.beginPath();p.moveTo(x0,y);p.quadraticCurveTo(x0+l/2,y+12*(rnd()-.5),x0+l,y+30*(rnd()-.5));p.stroke()}dry(w,h,.03)})
  map=new T.CanvasTexture(c);map.anisotropy=8;map.colorSpace=T.NoColorSpace
  return map
}
