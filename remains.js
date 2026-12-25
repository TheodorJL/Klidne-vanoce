import * as T from './vendor/three.module.min.js'
import {lighting} from './light.js'
import {plantMaterial,surfaces} from './plant.js'
import {bottom,hall as plan,indoorLight,indoors} from './racks.js'
import {badges,cafe,labels,labelSize,lockers,months,niche,owners,row,slips,staff,studio,sunk,tree,wall,ward} from './relics.js'
import {mobile} from './mobile.js'

// People worked down here. What the machine did not need of them stayed where
// it was: boots, a mug, a present. The rest it still uses.
const {PI,sin,cos,min,max,abs,floor,hypot,exp}=Math,B=bottom
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)

// --- Everything that was ever printed or written by hand ---------------------------------------
function labelSheet(ready){
  const c=document.createElement('canvas');[c.width,c.height]=labelSize
  const p=c.getContext('2d'),face='"DIN Condensed","Arial Narrow","Roboto Condensed",Arial,sans-serif',hand='"Bradley Hand","Segoe Print","Chalkboard SE","Comic Sans MS",cursive'
  const box=(name,draw)=>{const [x,y,w,h]=labels[name];p.save();p.beginPath();p.rect(x,y,w,h);p.clip();p.translate(x,y);draw(w,h);p.restore()}
  const text=(t,x,y,size,color,wide,{align='center',font=face,weight=700}={})=>{
    p.font=`${weight} ${size}px ${font}`;p.fillStyle=color;p.textAlign=align;p.textBaseline='middle'
    const w=p.measureText(t).width;p.save();p.translate(x,y);if(wide&&w>wide)p.scale(wide/w,1);p.fillText(t,0,0);p.restore()
  }
  const board=(w,h,bg,rim,r=12)=>{p.fillStyle=bg;p.beginPath();p.roundRect(2,2,w-4,h-4,r);p.fill();if(rim){p.strokeStyle=rim;p.lineWidth=5;p.beginPath();p.roundRect(10,10,w-20,h-20,r*.7);p.stroke()}}
  let seed=5;const rand=()=>(seed=seed*16807%2147483647)/2147483647
  const worn=(w,h,k=1)=>{for(let i=0;i<w*h/900*k;i++){p.globalAlpha=.05+.10*rand();p.fillStyle=rand()<.5?'#4a3f30':'#fff';p.beginPath();p.ellipse(rand()*w,rand()*h,1+9*rand()**3,1+5*rand()**3,rand()*3,0,7);p.fill()}p.globalAlpha=1}
  box('boots',(w,h)=>{
    board(w,h,'#f3c72c','#c0271d',26)
    for(const [i,t] of [...'BOTY, PROSÍM, ZDE'].entries())if(t!==' '){p.save();p.translate(84+i*58.5+(i>5?6:0),h*.40+6*sin(i*1.9));p.rotate(.05*sin(i*2.7));text(t,0,0,126,['#c0271d','#1f4f86','#1c6b3c'][i%3],0,{font:'"Arial Rounded MT Bold","Arial Black",Arial,sans-serif',weight:400});p.restore()}
    text('Děkujeme. Už je potřebovat nebudete.',w*.45,h*.79,50,'#5a3a10',0,{font:hand})
    // A boot that is happy to be here.
    p.save();p.translate(w-150,h*.66);p.scale(.92,.92);p.fillStyle='#7b4a22';p.strokeStyle='#3a2110';p.lineWidth=6;p.beginPath();p.moveTo(-44,-52);p.lineTo(6,-52);p.lineTo(10,-6);p.quadraticCurveTo(70,0,72,40);p.lineTo(-44,40);p.closePath();p.fill();p.stroke()
    p.fillStyle='#16171a';for(const x of [-26,-4]){p.beginPath();p.arc(x,-26,5,0,7);p.fill()}p.beginPath();p.arc(-15,-16,13,.25,PI-.25);p.stroke();p.restore();worn(w,h,.6)
  })
  box('title',(w,h)=>{board(w,h,'#efe6cc','#8a6a2c');text('ZAMĚSTNANEC MĚSÍCE',w/2,h/2+4,92,'#7a1a14',w*.88);worn(w,h,.4)})
  box('wait',(w,h)=>{
    p.fillStyle='#120700';p.fillRect(0,0,w,h);p.font='700 58px Menlo,Consolas,monospace';p.fillStyle='#ff9d2e';p.textAlign='center';p.textBaseline='middle';const m=p.measureText('PROSÍM ČEKEJTE').width;p.save();p.translate(w/2,38);p.scale((w-36)/m,1);p.fillText('PROSÍM ČEKEJTE',0,0);p.restore()
    p.fillStyle='#5b2f08';p.fillRect(18,72,w-36,20);p.fillStyle='#ff9d2e';p.fillRect(18,72,(w-36)*.985,20)
    p.globalCompositeOperation='destination-out';p.globalAlpha=.42;for(let x=0;x<w;x+=5)p.fillRect(x,0,1.4,h);for(let y=0;y<h;y+=5)p.fillRect(0,y,w,1.4);p.globalAlpha=1;p.globalCompositeOperation='destination-over';p.fillStyle='#120700';p.fillRect(0,0,w,h)
  })
  box('menu',(w,h)=>{board(w,h,'#e9e2cf','#5a1512',8);['Turek 4 Kč','Piccolo 4 Kč','S mlékem 5 Kč','Čaj 3 Kč','Polévka 6 Kč','Klid zdarma'].forEach((t,i)=>text(t,20,38+i*45,34,i===5?'#c0271d':'#2a2522',w-38,{align:'left'}));worn(w,h,.8)})
  box('kos',(w,h)=>{board(w,h,'#f0ead8','#16171a',8);text('V. KOS · ÚDRŽBA',w/2,h/2+3,46,'#16171a',w*.84);worn(w,h,1.5)})
  box('mraz',(w,h)=>{board(w,h,'#f0ead8','#16171a',8);text('J. MRÁZ · ELEKTRO',w/2,h/2+3,46,'#16171a',w*.84);worn(w,h,1.5)})
  box('ferda',(w,h)=>{text('FERDA',w/2,h/2+4,76,'#1f4f86',w*.9,{font:hand})})
  box('mug',(w,h)=>{text('NEJDŘÍV',w/2,h*.30,70,'#8f1d16',w*.94);text('KAFE',w/2,h*.72,92,'#2a1a10',w*.94)})
  box('interview',(w,h)=>{board(w,h,'#1f4f86','#eef1f2',10);text('POHOVORY',w/2,h*.36,54,'#eef1f2',w*.84);text('Nebojte se. Sedněte si.',w/2,h*.70,30,'#eef1f2',w*.84,{font:hand})})
  slips.forEach((t,i)=>box('slip'+i,(w,h)=>{const last=i===8;board(w,h,last?'#fffdf4':'#e2dcc8',0,4);const [a,b]=[t.slice(0,-3),t.slice(-2)];text(a,16,h/2+3,last?48:44,last?'#c0271d':'#23262a',w-86,{align:'left',font:last?hand:face});text(b,w-36,h/2+3,58,last?'#c0271d':'#1f4f86');if(!last)worn(w,h,3)}))
  months.forEach((t,i)=>box('month'+i,(w,h)=>{board(w,h,i>4?'#b9bcbd':'#d8b65c','#4a3a18',6);text(t,w/2,h*.33,30,'#2b2210',w*.8);text(staff[i],w/2,h*.70,34,i===5?'#8f1d16':'#17130a',w*.84);if(i<5)worn(w,h,.8)}))
  owners.forEach((t,i)=>box('locker'+i,(w,h)=>{board(w,h,'#ece7d8','#3a3d40',5);text(t,w/2,h/2+3,42,i===5?'#1c6b3c':'#23262a',w*.8,{font:i===5?face:hand});worn(w,h,1.5)}))
  box('phone',(w,h)=>{
    const g=p.createLinearGradient(0,0,0,h);g.addColorStop(0,'#3a5f8c');g.addColorStop(1,'#101a2c');p.fillStyle=g;p.fillRect(0,0,w,h)
    text('příchozí hovor',w/2,52,24,'#c7d6ea',w*.8);text('Jaruška',w/2,92,46,'#ffffff',w*.86);p.fillStyle='#8ea9c9';p.beginPath();p.arc(w/2,170,40,0,7);p.fill();p.fillStyle='#e8eef6';p.beginPath();p.arc(w/2,158,15,0,7);p.fill();p.beginPath();p.ellipse(w/2,200,28,20,0,PI,0);p.fill()
    for(const [x,t] of [[48,'#d23a2c'],[w-48,'#2fb457']]){p.fillStyle=t;p.beginPath();p.arc(x,272,22,0,7);p.fill()}text('67 zmeškaných',w/2,226,20,'#ffb0a6',w*.8)
  })
  box('form',(w,h)=>{
    p.fillStyle='#ece6d4';p.fillRect(0,0,w,h);text('VSTUPNÍ POHOVOR',w/2,34,36,'#23262a',w*.8);p.fillStyle='#23262a';p.fillRect(24,58,w-48,2)
    ;[['Jméno:','Vendelín Kos'],['Koho máte rád/a?','Ferdu'],['A z lidí?','Ferdu'],['Co vás tíží?','záda'],['Co má být ticho?','sousedka'],['Bude vás někdo hledat?','ne']].forEach(([q,a],i)=>{text(q,24,88+i*56,22,'#4a4d50',0,{align:'left',weight:400});p.save();p.translate(40,113+i*56);p.rotate(-.02);text(a,0,0,28,'#1f3f8a',0,{align:'left',font:hand});p.restore()})
    p.save();p.translate(w-92,h-34);p.rotate(-.18);p.strokeStyle='#1c6b3c';p.lineWidth=5;p.strokeRect(-66,-20,132,40);text('PŘIJAT',0,2,34,'#1c6b3c');p.restore();worn(w,h,.6)
  })
  box('news',(w,h)=>{
    p.fillStyle='#cfc8b4';p.fillRect(0,0,w,h);for(const [i,t] of ['LESNÍ NOVINY','ROBOTI NÁM POMOHOU','KRAJ SLIBUJE KLID','PRÁCE PRO 40 LIDÍ','HŘIBŮ JE MÁLO','VŠICHNI SPOKOJENI'].entries())text(t,20+(i%2)*250,40+floor(i/2)*170,i?38:52,'#2a2826',i?225:470,{align:'left'})
    for(let x=0;x<4;x++)for(let y=0;y<42;y++){const q=70+y*11,k=(q-40)%170;if(k<34&&k>-20&&q>90||q>h-8)continue;p.fillStyle=`rgba(40,38,36,${.45+.3*rand()})`;p.fillRect(16+x*124,q,(y%7===6?.5:.92+.08*rand())*112,3)}
    p.fillStyle='#8f8a7c';p.fillRect(266,120,108,78);p.fillStyle='#6b675c';p.fillRect(286,140,40,58);p.fillRect(330,130,30,68)
  })
  box('gift',(w,h)=>{board(w,h,'#f4efe0','#c0271d',8);p.save();p.translate(w/2,h/2);p.rotate(-.04);text('Pro Jarušku',0,3,50,'#1f3f8a',w*.82,{font:hand});p.restore()})
  box('calendar',(w,h)=>{
    board(w,h,'#f1eee4',0,3);p.fillStyle='#c0271d';p.fillRect(0,0,w,62);text('ŘÍJEN',w/2,34,48,'#fff',w*.8)
    for(let i=0;i<31;i++){const x=24+(i%7)*35,y=96+floor(i/7)*46;text(String(i+1),x,y,27,i%7>4?'#c0271d':'#23262a');if(i<17){p.strokeStyle='#1f3f8a';p.lineWidth=3;p.beginPath();p.moveTo(x-12,y-11);p.lineTo(x+12,y+11);p.moveTo(x+12,y-11);p.lineTo(x-12,y+11);p.stroke()}if(i===17){p.strokeStyle='#c0271d';p.lineWidth=4;p.beginPath();p.arc(x,y,18,0,7);p.stroke()}}
    text('pohovory!',150,322,30,'#c0271d',0,{font:hand})
  })
  box('note',(w,h)=>{board(w,h,'#f6e58a',0,2);['Kdo mi snědl rohlíčky,','ať se přizná.','Kamery to viděly.'].forEach((t,i)=>text(t,w/2,46+i*52,i>1?34:38,i>1?'#c0271d':'#23262a',w*.88,{font:hand}))})
  box('franta',(w,h)=>{board(w,h,'#fffdf4','#c0271d',10);text('FRANTIŠEK',w/2,h/2+3,72,'#c0271d',w*.84,{font:hand})})
  box('free',(w,h)=>{board(w,h,'#1c6b3c','#eef1f2',10);text('VOLNO. VSTUPTE.',w/2,h/2+3,56,'#eef1f2',w*.84)})
  box('question',(w,h)=>{board(w,h,'#12161a','#8fd8ee',8);text('SPÍ. NEBUDIT, UČÍ SE Z NICH.',w/2,h/2+3,44,'#c9eef8',w*.88)})
  box('numbers',(w,h)=>{board(w,h,'#e0b013','#16171a',8);text('V. KOS PAMATUJE 11 TB',w/2,h/2+3,46,'#16171a',w*.86)})
  box('queue',(w,h)=>{board(w,h,'#e9e6dc','#16171a',10);text('JSTE NA ŘADĚ',w/2,h*.30,44,'#16171a',w*.8);text('František',w/2,h*.67,72,'#c0271d',w*.8,{font:hand})})
  // House rules. The machine has read a lot of memos.
  box('safety',(w,h)=>{board(w,h,'#1c6b3c','#eef1f2');for(const [t,y,k,q] of [['DNÍ BEZ ÚRAZU:','.32',.66,70],['ZAMĚSTNANCŮ BEZ ÚRAZU:','.70',.66,60]]){text(t,34,h*y,q,'#eef1f2',w*k,{align:'left'});p.fillStyle='#0c0d0e';p.fillRect(w-150,h*y-34,104,66);text('0',w-98,h*y+3,70,'#ff4a34')}worn(w,h,.4)})
  box('limbs',(w,h)=>{board(w,h,'#e9e6dc','#16171a',8);text('ZA ODLOŽENÉ KONČETINY NERUČÍME',w/2,h/2+3,50,'#16171a',w*.90);worn(w,h,.6)})
  box('winner',(w,h)=>{board(w,h,'#efe6cc',0,6);text('VÍTĚZ BERE VŠE. MY BEREME VÍTĚZE.',w/2,h/2+2,38,'#4a3a18',w*.92);worn(w,h,.4)})
  box('dinner',(w,h)=>{
    p.fillStyle='#23302a';p.fillRect(0,0,w,h);for(let i=0;i<120;i++){p.globalAlpha=.05*rand();p.fillStyle='#fff';p.fillRect(rand()*w,rand()*h,60*rand(),14*rand())}p.globalAlpha=1
    const chalk={font:hand,align:'left'};text('JÍDELNÍČEK',w/2,46,54,'#f1eee2',w*.84,{font:hand});p.fillStyle='#d8d4c4';p.fillRect(30,78,w-60,3)
    text('1. sekaná',28,124,40,'#f1eee2',0,chalk);text('2. guláš',28,190,40,'#f1eee2',0,chalk);text('(Dušek)',62,232,34,'#e7b23a',0,chalk);text('3. vegetariánské',28,298,40,'#f1eee2',w-50,chalk);text('(Křížová byla',62,342,33,'#e7b23a',w-90,chalk);text('vegetariánka)',62,380,33,'#e7b23a',w-90,chalk);text('Dobrou chuť!',w/2,436,36,'#f1eee2',0,{font:hand})
  })
  box('poster',(w,h)=>{
    p.fillStyle='#e8dfc6';p.fillRect(0,0,w,h);p.fillStyle='#b3271d';p.fillRect(0,0,w,196);['HLEDÁME','NOVÉ','KOLEGY'].forEach((t,i)=>text(t,w/2,40+i*60,62,'#f4eeda',w*.86))
    // Three of them, one is only an outline.
    for(let i=0;i<3;i++){const x=66+i*99,y=300;p.save();p.translate(x,y);p.beginPath();p.arc(0,-42,24,0,7);p.moveTo(-38,44);p.quadraticCurveTo(-38,-12,0,-12);p.quadraticCurveTo(38,-12,38,44);p.closePath();if(i<2){p.fillStyle=i?'#1f4f86':'#1c6b3c';p.fill()}else{p.setLineDash([8,7]);p.strokeStyle='#b3271d';p.lineWidth=5;p.stroke()}p.restore()}
    text('Staré už jsme našli.',w/2,388,34,'#23262a',w*.88);text('Většinu.',w/2,430,44,'#b3271d',w*.8);worn(w,h,.8)
  })
  const print={font:'"Courier New",Courier,monospace',align:'left'}
  box('mail',(w,h)=>{
    p.fillStyle='#f2f0e8';p.fillRect(0,0,w,h);['Od: správa budovy','Komu: všem, kdo zbyli','Věc: lednice'].forEach((t,i)=>text(t,24,38+i*30,19,'#3a3d40',w-48,print));p.fillStyle='#3a3d40';p.fillRect(24,120,w-48,2)
    ;['Prosíme kolegu,','který krade obědy','z lednice,','ať přestane.'].forEach((t,i)=>text(t,24,160+i*38,27,'#16171a',w-44,print));text('Nejsou to obědy.',24,336,28,'#16171a',w-44,print);text('Děkujeme za pochopení.',24,396,18,'#3a3d40',w-48,print)
  })
  box('presence',(w,h)=>{
    p.fillStyle='#eceeed';p.fillRect(0,0,w,h);p.globalAlpha=.14;p.fillStyle='#4a5a8a';for(let i=0;i<16;i++)p.fillRect(20+rand()*w*.7,50+rand()*h*.8,90*rand(),7);p.globalAlpha=1;const pen={font:hand,align:'left'}
    text('DOCHÁZKA',w/2,30,38,'#16171a',0,{font:hand});p.fillStyle='#16171a';p.fillRect(18,52,w-36,2)
    ;[['Dušek:','přišel'],['Křížová:','přišla o ruku'],['Mráz:','přišel o obě'],['Kos:','nepřišel, přinesli ho']].forEach(([a,b],i)=>{text(a,20,86+i*54,33,'#1f3f8a',112,pen);text(b,140,86+i*54,33,i===3?'#b3271d':'#16171a',w-156,pen)})
  })
  box('aid',(w,h)=>{board(w,h,'#fffdf4',0,3);['Vyplňte formulář.','Krev si doneste','vlastní.'].forEach((t,i)=>text(t,w/2,42+i*52,40,i?'#b3271d':'#16171a',w*.88,{font:hand}))})
  box('ideas',(w,h)=>{board(w,h,'#eef1f2',0,6);text('PŘIPOMÍNKY',w/2,h/2+3,54,'#1f3f6a',w*.86)})
  box('reply',(w,h)=>{p.fillStyle='#f4efe0';p.fillRect(0,0,w,h);text('Pusťte nás ven.',18,h*.40,40,'#1f3f8a',w*.8,{font:hand,align:'left'});p.save();p.translate(w*.66,h*.68);p.rotate(-.12);p.strokeStyle='#c0271d';p.lineWidth=4;p.strokeRect(-92,-20,184,40);text('ZAMÍTNUTO',0,2,34,'#c0271d',168);p.restore()})
  box('kidney',(w,h)=>{board(w,h,'#f4efe0','#1c6b3c',6);['Letos si nadělujeme sami.','Kdo dostane ledvinu,','ať ji vrátí.'].forEach((t,i)=>text(t,w/2,54+i*60,i?42:36,i?'#b3271d':'#1c6b3c',w*.86,{font:hand}))})
  const sheet=new T.CanvasTexture(c);sheet.anisotropy=8;sheet.colorSpace=T.NoColorSpace
  // Photographs come later, badges and frames are waiting for them.
  const pictures=new Image();pictures.crossOrigin='anonymous' // They may come from another server.
  const pass=()=>badges.forEach((t,i)=>box('badge'+i,(w,h)=>{
    board(w,h,'#eef0ee',0,10);p.fillStyle=i===11?'#c0271d':'#1c6b3c';p.fillRect(2,14,w-4,34);text('K.L.I.D.',w/2,32,28,'#fff')
    p.fillStyle='#9fb4c4';p.fillRect(w/2-40,56,80,92);const who=[3,0,1,2][i]
    if(pictures.naturalWidth&&i<4)p.drawImage(pictures,who*256+34,34,188,216,w/2-40,56,80,92)
    else if(pictures.naturalWidth&&i<11){p.drawImage(pictures,[0,0,0,0,7,4,6,3,5,1,2][i]*160+18,336,124,142,w/2-40,56,80,92);p.globalCompositeOperation='multiply';p.fillStyle='#d8b48c';p.fillRect(w/2-40,56,80,92);p.globalCompositeOperation='source-over'}
    else if(i===11){p.fillStyle='#dfe6ea';p.fillRect(w/2-40,56,80,92);text('?',w/2,104,80,'#8da0ac')}
    text(t,w/2,166,25,'#16171a',w*.88);text(i===11?'nástup dnes':'č. '+(1041+i*37),w/2,190,19,'#55585b',w*.8);if(i<11)worn(w,h,1)
  }))
  pass()
  pictures.onload=()=>{p.drawImage(pictures,0,0,1280,530,0,1500,1280,530);pass();sheet.needsUpdate=true;ready?.()}
  pictures.src='./art/klid-lide.webp'
  return sheet
}

// --- What the things are made of --------------------------------------------------------------------
const people=`
  float limb_(vec2 p,vec2 a,vec2 b,float r,float q){vec2 d=b-a,e=p-a;float t=clamp(dot(e,d)/dot(d,d),0.,1.);return length(e-d*t)-mix(r,q,t);}
  float melt(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
  // Outline of somebody one metre eighty tall. a: arms lifted by the water.
  float somebody(vec2 p,float a,float w){
    float d=(length((p-vec2(.010*w,1.635))/vec2(.078,.112))-1.)*.085;
    d=min(d,limb_(p,vec2(.006*w,1.54),vec2(0.,1.42),.048,.060));
    float body=melt(limb_(p,vec2(-.135,1.375),vec2(.135,1.375),.062,.062),limb_(p,vec2(0.,1.30),vec2(0.,1.02),.150,.118),.10);
    body=melt(body,limb_(p,vec2(-.055,.93),vec2(.055,.93),.112,.112),.10);
    d=melt(d,body,.07);
    for(int i=0;i<2;i++){
      float s=i==0?1.:-1.,k=a*(i==0?1.:.72);
      vec2 e=vec2(s*(.215+.10*k),1.13+.09*k),h=e+vec2(s*(.03+.13*k),-.24+.20*k);
      d=melt(d,min(limb_(p,vec2(s*.175,1.36),e,.052,.041),min(limb_(p,e,h,.040,.028),limb_(p,h,h+vec2(s*(.012+.03*k),-.13+.05*k),.034,.022))),.05);
      vec2 n=vec2(s*(.105+.02*w*s),.50),f=vec2(s*(.115+.045*w),.10);
      d=melt(d,min(limb_(p,vec2(s*.075,.88),n,.088,.060),min(limb_(p,n,f,.058,.036),limb_(p,f,f+vec2(s*.035,-.085),.036,.028))),.05);
    }
    return d;
  }`
const stuffs=people+`
  float digit(vec2 p,int d){
    // Seven strokes. p runs from -1 to 1.
    int m=int[10](63,6,91,79,102,109,125,7,127,111)[d];
    p.x+=p.y*.10;vec2 a=abs(p);float t=.13,k=0.;
    if((m&1)>0)k=max(k,step(a.x,.42)*step(abs(p.y-.82),t));if((m&8)>0)k=max(k,step(a.x,.42)*step(abs(p.y+.82),t));if((m&64)>0)k=max(k,step(a.x,.42)*step(abs(p.y),t));
    if((m&2)>0)k=max(k,step(abs(p.x-.56),t)*step(abs(p.y-.42),.31));if((m&4)>0)k=max(k,step(abs(p.x-.56),t)*step(abs(p.y+.42),.31));
    if((m&16)>0)k=max(k,step(abs(p.x+.56),t)*step(abs(p.y+.42),.31));if((m&32)>0)k=max(k,step(abs(p.x+.56),t)*step(abs(p.y-.42),.31));
    return k;
  }
  // What a mirror in this hall shows: lamps, rows of diodes, a visitor.
  vec3 looking(vec3 p,vec3 r){
    vec3 c=vec3(.010,.014,.018);
    float t=((r.z>0.?${(plan.front-.6).toFixed(1)}:${(plan.back).toFixed(1)})-p.z)/(abs(r.z)<1e-3?1e-3:r.z);vec3 w=p+r*t;float h=w.y-FLOOR;
    c+=step(0.,h)*step(h,11.)*(.05*diodes(vec3(w.x,w.y,-20.))+.05*step(.86,toss(floor(vec2(w.x*5.,h*7.))))*vec3(.3,.8,1.));
    for(int i=0;i<12;i++)if(bulb[i].w>0.){vec3 b=bulb[i].xyz-p;float q=max(0.,dot(b,r)),l=length(b-r*q);c+=bulbTone[i]*bulb[i].w*(.16*exp(-l*l*3.)+1.5*exp(-l*l*160.));}
    vec2 o=cameraPosition.xz-p.xz,e=normalize(r.xz);float q=dot(o,e);
    if(q>0.){
      vec2 f=vec2(o.x*e.y-o.y*e.x,p.y+r.y/max(.05,length(r.xz))*q-cameraPosition.y+1.655);float d=somebody(f,.05,.2);
      c*=smoothstep(-.012,.030,d);
      float eyes=min(length(f-vec2(-.032,1.650)),length(f-vec2(.032,1.650)));
      c+=vec3(.6,1.05,1.2)*(1.6*smoothstep(.0085,.004,eyes)+.12*exp(-eyes*60.));
    }
    return c;
  }
  Skin relicOf(int kind,vec3 at,vec3 wp,vec3 n,vec3 dye,vec2 st,float far){
    Skin s=Skin(dye,n,.05,.3,0.,vec3(0.),0.);
    vec3 a=abs(n);
    vec2 across=dFdx(st),along=dFdy(st);
    vec2 q=a.y>.7?at.xz:a.x>a.z?vec2(at.z,at.y):at.xy;
    float near=1.-smoothstep(1.6,6.,far),fine=noise2(q*260.)*.6+noise2(q*570.+7.)*.4,dust=.45;
    if(kind==16){
      float pit=noise2(at.xy*330.+at.z*150.)*.55+noise2(at.zy*170.+at.x*90.)*.45,crack=1.-smoothstep(0.,.035,abs(noise2(at.xy*31.+at.z*17.)*.6+noise2(at.zy*77.)*.4-.5));
      s.base*=(.86+.24*pit)*(1.-.30*crack*near);s.n=relief(wp,n,.0005*pit*near);s.shine=.16;s.rough=.32;dust=.30;
    }else if(kind==17||kind==29||kind==34){
      vec2 w=q*640.;float weave=mix(.5,.5+.5*sin(w.x)*sin(w.y),1.-smoothstep(.4,1.4,far));
      if(kind==29){
        // Checked felt.
        vec2 g=vec2(at.x-floor(at.x/.34+.5)*.34,at.z+at.y*.8)/.034;vec2 b=step(vec2(.52),fract(g));float line=max(step(.90,fract(g.x+.25)),step(.90,fract(g.y+.25)));
        vec3 plaid=mix(vec3(.46,.075,.05),vec3(.10,.085,.075),.5*(b.x+b.y));plaid=mix(plaid,vec3(.70,.58,.30),line*.7);
        s.base=st.y>.5?plaid*clamp(dye.r/.40,0.,1.3):dye;
      }
      s.base*=.84+.30*weave*near+.12*(fine-.5);s.n=relief(wp,n,.0006*(weave+fine)*near);s.shine=.03;dust=.42;
      if(st.x<2.6&&kind==34){
        float edge=smoothstep(2.6,2.3,st.x),beads=.7+.3*sin(w.x*1.7)*sin(w.y*1.7);
        vec3 eye=normalize(cameraPosition-wp);
        s.base=mix(s.base,vec3(.40,.41,.39)*beads,edge);s.shine=mix(s.shine,.5,edge);
        // Tape throws the headlamp straight back.
        if(lamp.w>0.)s.glow+=edge*vec3(.95,1.,.92)*lamp.w*smoothstep(.90,.99,dot(-eye,lamp.xyz))*1.5/(1.+.05*far*far)*max(0.,dot(n,eye));
      }
    }else if(kind==18){
      float grain=noise2(q*420.)*.5+noise2(q*150.)*.5;
      s.base*=.86+.24*grain;s.n=relief(wp,n,.00022*grain*near);s.shine=.06+.55*st.x;s.rough=mix(.35,.92,st.x);dust=.62;
    }else if(kind==19){
      // Numbers that nobody reads. dye: digits, seed, colour.
      vec2 g=vec2(st.x*dye.r,st.y);float i=floor(g.x),rate=mix(.35,9.,pow(i/max(1.,dye.r-1.),2.)),turn=floor(time*rate+dye.g*17.+i*3.7);
      int d=int(floor(toss(vec2(turn,i+dye.g*31.))*9.99));vec2 c=vec2(fract(g.x)-.5,g.y-.5)*vec2(2.9,2.5);
      vec3 tone=dye.b>.5?vec3(1.5,.16,.05):vec3(.18,1.35,.45);
      s.base=vec3(.012);s.shine=.5;s.rough=.92;s.glow=tone*(.035*digit(c,8)+1.25*digit(c,d))*lampPower*max(reign.w,.25);
      return s;
    }else if(kind==20){
      float on=1.;
      if(st.y>2.)on=.12+.88*step(.42,noise2(vec2(time*7.+st.x*31.,st.x*17.)));
      else if(st.y>1.)on=.18+.82*smoothstep(.1,.6,sin(time*2.2+floor(st.x*4.)*1.57+at.y*3.));
      s.glow=dye*on*max(lampPower,.4);s.base=min(dye,vec3(1.))*.25;s.shine=.6;s.rough=.9;return s;
    }else if(kind==21){
      // A sleeping face, or what is left of it on the tube.
      vec2 l=vec2(fract(st.x*12.8),((1.-st.y)*${labelSize[1]}.-1832.)/196.);float id=dye.r*9.,slow=time*.05+id*3.1;
      float lost=max(dye.g,smoothstep(.62,.80,noise2(vec2(time*.45+id*7.,id)))*.75),slip=(noise2(vec2(l.y*9.+time*3.,id))-.5)*.10*lost;
      float v=textureGrad(prints,st+vec2(slip*.078,0.),across,along).r;
      vec2 cell=floor(l*vec2(150.,170.));float snow=toss(cell+floor(time*22.)*vec2(3.1,7.7)+id*13.);
      v=mix(v*(.72+.45*snow),snow*.62,.10+.75*lost);
      v+=.10*smoothstep(.10,.0,abs(fract(l.y*.5+time*.11+id*.37)-.5));
      v+=.030+.085*snow;v*=.78+.22*sin(l.y*560.);v*=1.-.75*pow(max(abs(l.x-.5),abs(l.y-.5))*2.,9.);
      s.base=vec3(.015);s.shine=.6;s.rough=.95;s.glow=mix(vec3(.50,.86,1.),vec3(1.2,.12,.06),mood)*(v*1.15+.02)*reign.w;return s;
    }else if(kind==22){
      vec3 r=reflect(-normalize(cameraPosition-wp),n);
      s.base=vec3(.02);s.shine=.10;s.rough=.96;s.glow=looking(wp,r)*vec3(.90,.96,.96)*(.86+.14*noise2(q*9.));return s;
    }else if(kind==23||kind==31){
      vec4 ink=vec4(1.);
      if(st.x+st.y>0.){ink=textureGrad(prints,st,across,along);if(ink.a<.45)discard;}
      s.base=ink.rgb*dye*(.92+.10*fine);s.shine=kind==31?.42:.05;s.rough=kind==31?.93:.3;dust=kind==31?.08:.22;
    }else if(kind==24){
      float ring=noise2(vec2(q.x*5.+q.y*3.,q.y*46.))*.5+noise2(vec2(q.x*46.,q.y*5.))*.5,fibre=noise2(vec2(q.x*11.,q.y*310.))*.5+noise2(vec2(q.x*310.,q.y*11.))*.5;
      s.base*=.66+.42*ring+.24*(fibre-.5);s.n=relief(wp,n,.0005*fibre*near);s.shine=.16;s.rough=.5;dust=.5;
    }else if(kind==25){s.base*=.9+.2*noise2(q*41.);s.shine=.34;s.rough=.72;dust=.45;}
    else if(kind==26){
      s.n=normalize(n+(vec3(noise2(q*150.),noise2(q*150.+31.),noise2(q*150.+67.))-.5)*.9);s.shine=.95;s.rough=.92;s.metal=.8;dust=.2;
    }else if(kind==28){s.base*=.96+.05*noise2(q*7.)+.04*fine;s.shine=.52;s.rough=.94;dust=.42;}
    else if(kind==35){
      // Rings twice, waits, rings twice. The sound has been switched off.
      float t=mod(time,5.2),ring=step(t,1.1)+step(1.5,t)*step(t,2.6);
      vec3 ink=textureGrad(prints,st,across,along).rgb;s.base=vec3(.015);s.shine=.7;s.rough=.95;s.glow=ink*(.24+1.15*ring*(.85+.15*sin(time*90.)));return s;
    }else if(kind==30){
      // Needles cut out of foil. st.x runs along the twig.
      float x=st.x-1.,t=abs(x),y=st.y*9.+t*1.6,w=fract(y)-.5,l=.72+.28*dice(vec2(floor(y),step(0.,x)));
      if(t>l||abs(w)>mix(.30,.10,t/l)+far*.02)discard;
      s.base*=(.55+.75*t)*(.75+.5*dice(vec2(floor(y),7.)));s.shine=.22;s.rough=.55;dust=.5;
    }else if(kind==32){
      float rib=abs(fract(at.x/.014)-.5);s.base*=mix(.45,1.15,smoothstep(.12,.30,rib));s.n=relief(wp,n,.0016*smoothstep(.10,.32,rib)*near);s.shine=.14;s.rough=.5;dust=.7;
    }else if(kind==33){
      float t=smoothstep(.0,1.,fract(st.y)),warm=exp(-pow((t-.36)/.42,2.)),cloth_=.86+.14*sin(at.y*1900.)*step(far,1.6)+.08*(noise2(q*vec2(90.,420.))-.5);
      s.glow=dye*lampPower*(.24+.86*warm)*cloth_;s.base=dye*.3;s.shine=0.;return s;
    }else if(kind==27)return slime_(at,wp,n,dye,st,far);
    // Sixty-seven days without a cloth.
    float lay=smoothstep(.30,.95,n.y)*(.55+.55*noise2(at.xz*31.)+.25*(fine-.5))*dust;
    s.base=mix(s.base,vec3(.30,.29,.265)*(.85+.3*fine),lay);s.shine*=1.-.85*lay;
    return s;
  }`
const slimy=`
  uniform float slime,mood;
  float nut(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
  // Value and slope of a noise at once.
  vec4 sloped(vec3 x){
    vec3 i=floor(x),w=fract(x),u=w*w*(3.-2.*w),du=6.*w*(1.-w);
    float a=nut(i),b=nut(i+vec3(1.,0.,0.)),c=nut(i+vec3(0.,1.,0.)),d=nut(i+vec3(1.,1.,0.)),e=nut(i+vec3(0.,0.,1.)),f=nut(i+vec3(1.,0.,1.)),g=nut(i+vec3(0.,1.,1.)),h=nut(i+1.);
    float k1=b-a,k2=c-a,k3=e-a,k4=a-b-c+d,k5=a-c-e+g,k6=a-b-e+f,k7=-a+b+c-d+e-f-g+h;
    return vec4(a+k1*u.x+k2*u.y+k3*u.z+k4*u.x*u.y+k5*u.y*u.z+k6*u.z*u.x+k7*u.x*u.y*u.z,
      du*vec3(k1+k4*u.y+k6*u.z+k7*u.y*u.z,k2+k5*u.z+k4*u.x+k7*u.z*u.x,k3+k6*u.x+k5*u.y+k7*u.x*u.y));
  }
  // What a wet thing at any height sees of the hall.
  vec3 gleam(vec3 p,vec3 r,float px){
    vec3 c=vec3(0.);float h=p.y-FLOOR,side=r.x>0.?${plan.first}:-${plan.first};
    if(abs(p.x)<${plan.first+.02}){
      float t=(side-p.x)/(abs(r.x)<1e-3?1e-3:r.x);vec3 w=p+r*t;float y=w.y-FLOOR;
      if(t>.25&&y>0.&&y<11.&&shelved(w.z))c+=1.7*rackGlow(vec2(w.z,y),floor(side+100.),max(.024,px+t*.016));
      if(r.y>.02){
        vec3 s=p+r*(${plan.strip.at}-h)/r.y;float seg=abs(fract((${plan.strip.from.toFixed(1)}-s.z)/${plan.strip.pitch})-.5);
        c+=tube*3.2*stripAt(s.z)*(1.-smoothstep(.06,.30,abs(abs(s.x)-${plan.strip.u})))*(1.-smoothstep(.34,.44,seg))*step(-62.5,s.z);
      }
    }
    if(r.z<0.){vec3 w=p+r*((${plan.screen.v.toFixed(1)}-p.z)/r.z);c+=stage*1.5*(1.-smoothstep(5.,12.,abs(w.x)))*(1.-smoothstep(4.,7.,abs(w.y-FLOOR-6.)));}
    return c;
  }
`
const slimeSkin=`
  Skin slime_(vec3 at,vec3 wp,vec3 n0,vec3 dye,vec2 st,float far){
    vec3 eye=normalize(cameraPosition-wp),q=at+vec3(0.,time*(.012+.030*slime)*(1.-abs(n0.y)),time*.010*abs(n0.y));
    vec4 a=sloped(q*vec3(13.,9.,13.)),b=sloped(q*41.+a.x*1.5);
    vec3 g=a.yzw*.075+b.yzw*.030*(1.-smoothstep(1.5,5.,far)),n=normalize(n0-(g-dot(g,n0)*n0)*(dye.r>1.5?.25:1.));
    Skin s=Skin(mix(vec3(.008,.014,.010),vec3(.020,.034,.016),a.x),n,.95,.97,0.,vec3(0.),0.);
    vec3 r=reflect(-eye,n);float f=1.-max(0.,dot(n,eye)),edge=.13+.80*pow(f,3.5);
    // Oil film: the colour runs with the angle.
    vec3 film=.90+.20*cos(6.283*(vec3(.05,.30,.52)+f*.9+a.x*.45));
    s.glow=gleam(wp,r,far*.003)*edge*film*2.6+diodes(wp)*(.03+.42*f*f)*vec3(.45,1.,.75);
    if(dye.r>1.5){
      // Lids open one after another, never two that look at each other.
      float slow=sin(time*(.21+.12*dye.g)+dye.g*61.)+.25*sin(time*.9+dye.g*17.),open=smoothstep(.35,.62,slow)*step(.02,fract(time*.17+dye.g*7.)-.0)*smoothstep(.15,.40,slime+.12);
      float x=st.x/.94,lid=open*.52*(1.-x*x)-abs(st.y+.04),in_=smoothstep(-.02,.03,lid)*step(.03,open);
      float d=1.-dot(n0,eye);
      vec3 ring=mix(vec3(.30,.95,1.15),vec3(1.4,.10,.05),mood);
      float iris=smoothstep(.016,.028,d)*(1.-smoothstep(.10,.13,d));
      vec3 ball=vec3(.012,.018,.018)+vec3(.05,.07,.065)*smoothstep(.13,.30,d);
      s.base=mix(s.base,ball,in_);s.glow=mix(s.glow,ring*iris*(.55+.5*sin(d*190.+dye.g*9.))*1.15,in_);
      s.base*=1.-.8*(1.-smoothstep(0.,.05,abs(lid)))*step(.03,open);
    }
    return s;
  }`
// It breathes, something travels under the skin, and it bends to whoever
// stands still beside it.
const crawl=`
  uniform float slime;
  uniform vec4 lean;
  void stirred(inout vec3 p,inout vec3 n){
    if(run.y>-1.9)return;
    float ph=-run.y-2.,w=run.x,most=max(slime,.08);
    vec3 to=lean.xyz-p;float d2=dot(to,to),near=lean.w*exp(-d2*.9);to*=inversesqrt(d2+.01);
    if(tint.r>.5&&tint.r<1.5){
      p.xz+=w*vec2(sin(time*.61+ph*6.3),cos(time*.47+ph*11.))*(.018+.040*most);
      float d=(fract(uv.y*.45-time*(.05+.12*most)+ph)-.5)/.06;p+=n*(.010+.014*most)*exp(-d*d)*min(1.,w*4.);
      p+=to*near*w*.22;
    }else{
      float d=(fract(uv.y*.42-time*(.035+.09*most)+ph)-.5)/.11;
      p+=n*w*(.75*most*exp(-d*d)+(.05+.14*most)*sin(time*(.8+most)+uv.y*2.6+uv.x*1.7+ph*6.3));
      p+=to*near*min(1.,w*22.)*(.10+.05*sin(time*2.1+uv.x*31.));
    }
    if(tint.b>0.){float grow=smoothstep(tint.b-.14,tint.b+.14,slime);p.y-=(1.-grow)*step(.5,tint.r)*step(tint.r,1.5)*0.;p-=n*(1.-grow)*(w*(tint.r>.5&&tint.r<1.5?.0:1.)+.05);}
  }`

// Somebody floats in the coolant. The outline stands in the middle of the
// tank and always faces the visitor.
export const tankLight=people+`
  uniform vec4 palm;
  Skin tankOf(vec3 at,vec3 wp,vec3 n,vec3 dye,vec2 st,float far){
    Skin s=Skin(vec3(.01),n,.9,.95,0.,vec3(0.),0.);
    vec3 eye=normalize(cameraPosition-wp);int who=int(dye.r+.5);float r=dye.b,up=at.y;
    float a=st.x*24.+.8*dot(normalize(n.xz+1e-4),vec2(-eye.z,eye.x)),rim=1.-abs(dot(n,eye));
    float bubble=smoothstep(.60,.70,noise2(vec2(st.x*46.,up*4.-time*3.1))*.55+noise2(vec2(st.x*120.,up*11.-time*5.3))*.45);
    float board=1.-smoothstep(.26,.34,abs(fract(a)-.5)),row=floor(up*7.);
    float chips=step(.45,dice(vec2(floor(a)*3.1,row)))*step(.35,dice(vec2(floor(a),floor(time*3.+row*.7))));
    vec3 tone=mix(vec3(.08,.62,.86),vec3(1.1,.06,.02),wrath(vec2(0.,-68.)));
    float glow=(.20+.75*board*chips)*(1.-.5*rim)+.85*bubble*(.4+rim)+.55*rim*rim*rim;
    if(who>0){
      vec2 axis=wp.xz-normalize(n.xz)*r,ray=normalize(-eye.xz),o=axis-cameraPosition.xz;
      float t=dot(o,ray),x=(o.x*ray.y-o.y*ray.x)/1.2,y=cameraPosition.y-eye.y*t/max(.05,length(eye.xz))-FLOOR,seed=dye.g*10.;
      vec2 p=vec2(x,y-(who==1?1.75:1.18)-.09*sin(time*.23+seed));float turn=.09*sin(time*.17+seed*3.);p-=vec2(0.,1.);p=vec2(p.x*cos(turn)-p.y*sin(turn),p.x*sin(turn)+p.y*cos(turn));p.y+=1.;
      float d=somebody(p,.50+.38*sin(time*.29+seed*5.),sin(time*.37+seed));
      vec2 q=p-vec2(.01*sin(time*.37+seed),1.68);float wave=atan(q.x,q.y+.02);
      d=min(d,length(q)-(.075+(.05+.16*step(.5,dye.g))*noise2(vec2(wave*4.+.8*sin(time*.43+length(q)*17.)+seed,time*.13+seed))*smoothstep(-.10,.06,q.y)));
      float in_=1.-smoothstep(-.025,.050,d);
      glow=glow*.62+.30+.10*noise2(vec2(x*5.,y*3.-time*.4))+.26*exp(-abs(d)*16.);
      glow=mix(glow,.022+.30*bubble,in_*.96);
    }
    s.glow=tone*reign.w*glow*(.85+.3*sin(time*1.7+up));
    if(palm.w>0.&&distance(wp.xz-normalize(n.xz)*r,palm.xy)<.2){
      // A hand comes out of the murk and lies down on the glass.
      vec2 k=normalize(n.xz),c=vec2(cos(palm.z),sin(palm.z));vec2 h=vec2(r*atan(k.x*c.y-k.y*c.x,dot(k,c)),wp.y-FLOOR-1.55);
      float d=(length(h/vec2(.043,.050))-1.)*.045;
      for(int i=0;i<4;i++){float f=float(i)-1.5;vec2 b=vec2(f*.021,.040-.004*f*f);d=min(d,limb_(h,b,b+vec2(f*.011,.078-.010*abs(f-.4)),.0098,.0078));}
      d=min(d,limb_(h,vec2(-.030,-.012),vec2(-.078,.030),.013,.0095));
      float touch=1.-smoothstep(-.006,.003,d),arm=exp(-max(0.,limb_(h,vec2(0.,-.02),vec2(.05,-.34),.05,.05))*38.);
      vec3 pale=mix(vec3(.30,.42,.42),vec3(.62,.66,.58),smoothstep(-.004,-.014,d))*(.75+.4*noise2(h*170.));
      s.glow=mix(s.glow,s.glow*.18,palm.w*arm*.9);s.glow=mix(s.glow,pale*.62,palm.w*touch);
    }
    return s;
  }`

// Thin things: shadows where two bodies meet, cobwebs, glass, dried blood.
const veilShader=`
  varying vec3 wp,N,dye;varying vec2 st;varying float made;
  void main(){
    int kind=int(made+.5);vec3 eye=normalize(cameraPosition-wp),n=normalize(N);if(dot(n,eye)<0.)n=-n;
    float far=distance(cameraPosition,wp);vec3 c=vec3(0.);float a=0.;
    if(kind==0){float d=length(max(abs(st)-.22,0.)/.78);a=dye.r*pow(max(0.,1.-d),1.7);if(a<.004)discard;}
    else if(kind==1){
      float w=fwidth(st.x),v=fwidth(st.y),x=st.x*11.+.35*noise2(vec2(st.x*17.,3.)),ray=1.-smoothstep(.02,.05+w*9.,abs(fract(x)-.5));
      float y=st.y*13.+.55*abs(fract(x)-.5)*2.+.7*noise2(vec2(floor(x),7.)),ring=(1.-smoothstep(.03,.07+v*11.,abs(fract(y)-.5)))*step(.24,toss(vec2(floor(y),floor(x))));
      float hole=smoothstep(.30,.42,noise2(st*5.+wp.xz*3.));
      a=min(1.,max(ray*(.45+.55*toss(vec2(floor(x),3.))),ring*(.30+.55*toss(vec2(floor(y),9.))))*(.25+.75*hole)+.035)*.34*dye.r*(1.-smoothstep(3.,9.,far)*.6);if(a<.004)discard;
      Skin s=Skin(vec3(.62,.63,.62),eye,.1,.3,0.,vec3(0.),0.);c=lightOf(s,wp,eye,1.)*1.15;
    }else if(kind==2){a=0.;float k=(1.-abs(st.x)*abs(st.x))*(1.-st.y)*(1.-st.y);c=dye*k*lampPower;}
    else if(kind==3){
      float rim=pow(1.-abs(dot(n,eye)),3.);Skin s=Skin(vec3(.02),n,.95,.97,0.,vec3(0.),0.);c=lightOf(s,wp,eye,1.)*(.5+rim)+dye*(.04+.5*rim);a=.05+.35*rim;c/=max(a,.05);
    }else if(kind==4||kind==5||kind==6){
      float k=0.;
      if(kind==4){
        // st.x metres along, st.y across. Whatever was dragged had two heels.
        float edge=st.y+.30*(noise2(vec2(st.x*1.3,2.))-.5),thin=noise2(vec2(st.x*2.1,st.y*13.+3.))*.6+noise2(vec2(st.x*6.7,st.y*41.))*.4;
        float heel=max(1.-smoothstep(.10,.30,abs(edge-.42)),1.-smoothstep(.10,.30,abs(edge+.40)));
        k=max(heel,.62*(1.-smoothstep(.35,.95,abs(edge))))*smoothstep(.30,.62,thin+.24*heel-.10+.22*dye.g);
        k*=smoothstep(1.02,.90,abs(st.y))*smoothstep(.16,.42,noise2(vec2(st.x*.55,4.))+dye.g);
      }else if(kind==5){
        vec2 q=st*vec2(1.,1.);float d=length((q-vec2(0.,-.28))/vec2(.40,.34))-1.;
        for(int i=0;i<4;i++){float t=(float(i)-1.5)*.36;vec2 o=vec2(t,.42-.28*t*t);d=min(d,length((q-o)/vec2(.145,.21))-1.);}
        k=smoothstep(.12,-.18,d)*(.55+.6*noise2(st*7.+wp.xz*11.));
      }else{float d=length(st)+.38*(noise2(st*2.7+wp.xz)-.5)+.12*(noise2(st*9.)-.5);k=smoothstep(.80,.70,d)*(.55+.45*smoothstep(.55,.76,d))*(.7+.5*noise2(st*13.));}
      a=clamp(k*dye.r,0.,.94);if(a<.01)discard;
      Skin s=Skin(mix(vec3(.17,.036,.022),vec3(.085,.020,.013),smoothstep(.3,.9,k))*(.75+.5*noise2(wp.xz*90.)),n,.04+.10*smoothstep(.55,.95,k),.6,0.,vec3(0.),0.);
      if(kind==6)s.base*=vec3(.8,1.1,1.1);
      c=lightOf(s,wp,eye,1.);
    }
    c=indoorAir(c,wp);
    vec3 rgb=pow(max(vec3(0.),c),vec3(2.2));
    gl_FragColor=vec4(rgb*(kind==2?1.:a),a);
    #include <colorspace_fragment>
  }`

function geometry(z){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(z.position,3));g.setAttribute('normal',new T.BufferAttribute(z.normal,4,true));g.setAttribute('uv',new T.BufferAttribute(z.uv,2))
  g.setAttribute('tint',new T.BufferAttribute(z.tint,3));g.setAttribute('kind',new T.BufferAttribute(Float32Array.from(z.kind),1));g.setAttribute('run',new T.BufferAttribute(z.run,2));g.setIndex(new T.BufferAttribute(z.index,1))
  g.boundingSphere=new T.Sphere(V(...z.sphere.slice(0,3)),z.sphere[3])
  return g
}

export function remains(hall,uniforms){
  const {scene,own,state}=hall,parts=new T.Group(),sheet=labelSheet()
  const mine={slime:{value:.3},mood:{value:0},lean:{value:new T.Vector4(0,-99,0,0)}},shared={...uniforms,...own,...mine}
  const solid=plantMaterial(shared,{...own,...mine,prints:{value:sheet}},{light:{head:indoors,body:slimy+slimeSkin+indoorLight+stuffs,move:crawl},defines:{INDOORS:1,RELICS:1}})
  const thin=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    uniforms:{...shared,prints:{value:sheet}},defines:{INDOORS:1},vertexShader:'attribute vec3 tint;attribute float kind;varying vec3 wp,N,dye;varying vec2 st;varying float made;void main(){wp=position;N=normal;dye=tint;st=uv;made=kind;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    fragmentShader:lighting+indoors+surfaces+indoorLight+veilShader})
  scene.add(parts);parts.matrixAutoUpdate=false
  let gone=false,worker,done
  const ready=new Promise(r=>{done=r})
  let finger=null
  const pairs=[],was=V();let calm=0,touch=0,wait=1,watcher=null
  function unpack({zones,more}){
    if(gone)return
    for(const [name,z] of Object.entries(zones)){
      const m=new T.Mesh(geometry(z),name==='veil'?thin:solid);m.name=name;m.raycast=()=>{};m.matrixAutoUpdate=false;parts.add(m)
      if(name==='watcher'){watcher=m;m.rotation.order='YXZ';m.matrixAutoUpdate=true;m.position.set(...more.watcher)}
      const [u,y,v,r]=more.near[name]||[];if(r)pairs.push({m,at:V(u,y,v),r,name})
      if(name==='finger')finger={m,at:V(...more.finger.knuckle),axis:V(...more.finger.axis),turn:new T.Matrix4(),back:new T.Matrix4().makeTranslation(...more.finger.knuckle.map(q=>-q))}
    }
    for(const p of pairs){p.far=parts.getObjectByName(p.name+'Far');p.m.visible=false}
    done()
  }
  try{
    worker=new Worker(new URL('./remains-worker.js',import.meta.url),{type:'module'})
    worker.onmessage=({data})=>{unpack(data);worker.terminate();worker=null}
    worker.onerror=e=>{console.warn('remains',e.message);worker?.terminate();worker=null;import('./relics.js').then(m=>unpack(m.relics(true))).catch(done)}
    worker.postMessage({compact:mobile})
  }catch{import('./relics.js').then(m=>unpack(m.relics(true))).catch(done)}

  // --- Lamps ----------------------------------------------------------------------------------------
  // Only those within reach are lit, six at a time.
  const mid=lockers.u0-lockers.step*2.5
  const lights=[
    {at:V(-3.22,B+1.42,-7.62),k:1.05,tone:V(1.30,.74,.34)},
    {at:V(cafe.desk.u-.12,B+1.50,cafe.desk.v+.42),k:.42,tone:V(1.15,.62,.20),beat:1},
    {at:V(tree.u-.30,B+.95,tree.v+.42),k:.46,tone:V(1.05,.62,.55),beat:2},
    {at:V(wall.u,B+2.62,wall.v+.42),k:.85,tone:V(1.18,.98,.68)},
    {at:V(mid,B+2.22,-1.22),k:1.25,tone:V(.55,1.18,.72)},
    {at:V(niche.u,B+2.16,niche.v+.10),k:.95,tone:V(.72,1.02,1.16),beat:3},
    {at:V(studio.u,B+1.92,studio.v-.02),k:1.0,tone:V(1.12,1.10,.96)},
    {at:V(studio.u,B+1.25,studio.wall+.85),k:.50,tone:V(.42,.78,.95),beat:4},
    {at:V(ward.u+ward.out[0]*.62,B+2.75,ward.v+ward.out[1]*.62),k:1.0,tone:V(1.25,.92,.58)},
    {at:V(sunk.phone[0]-.05,B+.34,sunk.phone[1]),k:.16,tone:V(.40,.62,1.0),beat:5}
  ]
  const slots=own.bulb.value.slice(6),tones=own.bulbTone.value.slice(6);let time=0
  function update(dt,look){
    time+=dt;mine.slime.value+=(state.slime-mine.slime.value)*min(1,dt*.6);mine.mood.value=state.mood
    let i=0
    for(const p of pairs){const d=hypot(p.at.x-look.u,p.at.y-look.y,p.at.z-look.v);p.m.visible=d<p.r+(p.m.visible?.4:0);p.far.visible=!p.m.visible}
    for(const l of lights){
      const d=hypot(l.at.x-look.u,l.at.z-look.v),k=l.k*max(0,min(1,(19-d)/3))*max(.10,state.power)
      if(k<=0||i>=slots.length)continue
      const b=l.beat===1?.9+.1*sin(time*9):l.beat===2?.8+.2*sin(time*2.2):l.beat===3?(sin(time*31)*sin(time*2.3)>.86?.25:1):l.beat===4?.75+.25*sin(time*17)*sin(time*5.3):l.beat===5?(time%5.2<1.1||time%5.2>1.5&&time%5.2<2.6?1:.1):1
      slots[i].set(l.at.x,l.at.y,l.at.z,k*b);tones[i++].copy(l.tone)
    }
    for(;i<slots.length;i++)slots[i].w=0
    // It notices who stands still.
    const pace=hypot(look.u-was.x,look.y-was.y,look.v-was.z)/max(dt,.001);was.set(look.u,look.y,look.v);calm=pace<.25?calm+dt:0
    const q=mine.lean.value;q.x=look.u;q.y=look.y-.35;q.z=look.v;q.w+=((calm>1.3?1:0)-q.w)*min(1,dt*(calm>1.3?.7:2.2))
    // Somebody inside notices too.
    if(touch>0){touch-=dt;own.palm.value.w=min(1,(2.7-touch)*3.5,max(0,touch)*1.4)}
    else{
      own.palm.value.w=0;wait-=dt
      if(wait<0)for(const t of hall.guests){const du=look.u-t.u,dv=look.v-t.v,d=hypot(du,dv);if(d-t.r<3){own.palm.value.set(t.u,t.v,Math.atan2(dv,du),0);touch=2.7;wait=8+5*sin(time)**2;break}}
    }
    if(watcher){
      const w=watcher,x=look.u-w.position.x,y=look.y-w.position.y,z=look.v-w.position.z,yaw=Math.atan2(x,z),pitch=-Math.atan2(y,hypot(x,z)),k=min(1,dt*2.2)
      w.rotation.y+=Math.atan2(sin(yaw-w.rotation.y),cos(yaw-w.rotation.y))*k;w.rotation.x+=(max(-.9,min(.9,pitch))-w.rotation.x)*k
    }
    if(finger){
      // Three taps and a long pause, like somebody who waits.
      const t=time%4.6,a=t<1.5?max(0,sin(t*4*PI-1.1))**2:0
      finger.m.matrix.makeTranslation(finger.at.x,finger.at.y,finger.at.z).multiply(finger.turn.makeRotationAxis(finger.axis,.42*a)).multiply(finger.back);finger.m.matrixWorldNeedsUpdate=true
    }
  }
  const {desk}=cafe
  return {
    update,parts,ready,
    boxes:[[-3.05,-.62,row.v-.92,row.v+.06],[desk.u-.44,desk.u+.44,-11,desk.v+.32],[cafe.u-.24,cafe.u+.24,-10.29,cafe.v+.30],[lockers.u0-lockers.step*lockers.n-.02,lockers.u0+.02,-1.40,-.9],[mid-.76,mid+.76,-2.30,-2.02],[niche.u-.42,niche.u+.42,niche.v,niche.v+.20],[studio.u-.84,studio.u+.84,studio.wall,studio.wall+.46],[studio.u-.38,studio.u+.38,studio.v-.62,studio.v+.44]],
    discs:[[-3.22,-7.62,.16],[niche.u+.80,niche.v+.33,.13],[tree.u,tree.v,.40],...[-1,1].map(k=>[k*plan.core.u,plan.core.v,plan.core.r+.42])],
    points:{
      boots:{u:-1.36,v:row.v,name:'boty'},slippers:{u:0,v:row.v,name:'bačkory'},coffee:{u:cafe.u,v:cafe.v,name:'J. Mráz'},tree:{u:tree.u,v:tree.v,name:'stromeček'},front:{u:wall.u,v:wall.v,name:'zaměstnanec měsíce'},lockers:{u:mid,v:-1.4,name:'skříňky'},venca:{u:niche.u,v:niche.v,name:'Vendelín Kos'},chair:{u:studio.u,v:studio.v,name:'křeslo'},monitors:{u:studio.u,v:studio.wall,name:'monitory'},aid:{u:3.2,v:-35.9,name:'lékárnička'},ideas:{u:3.42,v:-33.3,name:'připomínky'},attendance:{u:7.9,v:-10.98,name:'docházka'},vacancy:{u:ward.u+ward.out[0]*1.5,v:ward.v+ward.out[1]*1.5,name:'volná nádrž'},phone:{u:sunk.phone[0],v:sunk.phone[1],name:'telefon'},slime:{u:2.45,v:-29.3,name:'hmota'}
    },
    dispose(){gone=true;done();worker?.terminate();sheet.dispose()}
  }
}
