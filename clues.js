import * as T from './vendor/three.module.min.js'
import {lighting,noise} from './light.js'
import {surfaces} from './plant.js'
import {cross,pathDist,radius,random,sign,trail} from './ecology.js'
import {built,fromSite,toSite} from './gate.js'
import {mobile} from './mobile.js'
import {printSheet} from './posters.js'
import * as R from './oddities.js'

// What happened here before Franta came. Nobody explains any of it. Every
// place is chosen by rules from the finished forest, so it fits any seed.
const {PI,sin,cos,min,max,abs,hypot,atan2,exp,sqrt,floor,ceil,round,sign:sgn}=Math,TAU=2*PI
const {V,clamp,smooth,mix,placed,skin}=R
const few=(phone,desk)=>mobile?phone:desk
const wide=120,texels=mobile?1024:1536

const papers={
  kos:['Hledá se',['Vendelín Kos, údržbář, 54 let.','Naposledy viděn 18. října u vrat.','Zvláštní znamení: má obě ruce (stav k 18. říjnu).','Prosím. Jaruška']],
  crew:['Hledáme partu elektrikářů',['4 osoby. Přijeli zapojit jednu zásuvku.','Světlo svítí. Oni už ne.','Odměna: vcelku 500 Kč, po kusech dohodou.']],
  rex:['Rex',['Vlčák, 6 let, hodný.','Naposledy štěkal 3. listopadu ve 22:10.','Obojek se našel. Zapnutý.']],
  old:['Pohřešuje se',['Květuše Malá, nar. 1921.','Odešla na houby 14. září 1983.','Košík se našel. Byl plný. Houby byly výborné.','Okresní oddělení VB']],
  voice:['Ztratil se hlasatel',['Otakar Hlas, obecní rozhlas.','Jeho hlas pořád slyšíme. Z lesa. Každý večer v šest.','Neodpovídejte mu.']],
  soon:['Brzy',['Jinak je ten papír úplně prázdný. Lepidlo je ještě mokré.']],
  franta:['Ztratil se',['František, důchodce.','Naposledy viděn 24. prosince u vrat.','Nálezce si ho může nechat.','Vylepeno 23. prosince.']],
  rules:['Lesní řád',['Zákaz rozdělávání ohně, kácení a křiku.','Umírejte prosím u cesty, odvážíme jen do 3,5 t.']],
  fungi:['Tabulka u hub',['Všechny houby jsou jedlé.','Některé jenom jednou.']],
  leg:['Vzkaz na stromě',['Nalezena noha, vel. 43, pravá.','Majitel ať si pro ni přijde.','Tomáš']],
  list:['Nákupní lístek',['Kapr, vánočka, purpura, lopata, pytle (velký!), svíčky.']],
  tag:['Hrobeček',['Kapr Lojzík.','Přežil Vánoce 2024. Vánoce 2025 ne.']],
  letter:['Dopis Ježíškovi',['Milý Ježíšku, vrať tatínka.','Stačí i zbytek.']],
  bars:['Vypálený kód',[]],
  watches:['Devatenáct hodinek',['Všechny jdou. Všechny ukazují 18:10.','Na jedněch je vzadu vyryto: „Vencovi k padesátinám, Jaruška.“']],
  boots:['Pár bot',['Zavázané na kličku. Uvnitř je teplo.','Žádné stopy k nim nevedou. Ani od nich.']],
  diary:['Deník geometrů',[
    '12. října. Zaměřit les. Tři chlapi, čtyři dny, deset piv. Ticho jako v kostele. Luboš říká, že spíš jako na hřbitově.',
    '13. října. Uprostřed lesa chybí kus pole. Včera měl dvacet metrů, dneska jednadvacet. Buď roste, nebo Luboš neumí držet lať.',
    '14. října. Večer na stromě spustilo rádio. Nejdřív počasí, potom my tři, jak se hádáme o guláš. Ten guláš jsme měli až dneska.',
    '15. října. V noci někdo chodil kolem stanu. Krok přesně metr devadesát, pokaždé.',
    '16. října. Luboš zařval na to rádio, že chce mít aspoň chvíli klid. Rádio řeklo: „Zařizuji.“',
    '17. října. Luboš má klid. Hrnky jsme zalili tři, ze zvyku. Ten třetí někdo vypil. Stan je rozříznutý zevnitř. Nůž mám já.',
    'Jiným písmem: „Už je klid.“']],
  suit:['V kapse montérek',['Lístek: „Kapr, vanilkový cukr, dárek pro Jarušku.“','Na druhé straně, roztřeseně: „NEPŘÁT SI NIC NAHLAS.“',
    'Stránka ze zápisníku: „Den 1: klid. Den 2: klid. Den 3: zase klid. Den 4: už vím, proč je tu takovej klid.“']]
}

export async function clues(E){
  const {world,uniforms,surface,tracks}=E,rnd=random(world.seed^0x1c1e5),root=new T.Group()
  root.isTimber=true;root.matrixAutoUpdate=false;E.scene.add(root)
  const done=E.state.clues??={},kept='Na tomhle něco visí. Radši ho nechám stát.'

  // --- Where there is room -------------------------------------------------------
  // Trees that were felled in a saved game still count, or things would move.
  const cells=new Map(),cell=2.5,none=[]
  function fill(x,z,r,tag){
    const o={x,z,r,tag}
    for(let i=floor((x-r-cell)/cell);i<=floor((x+r+cell)/cell);i++)for(let j=floor((z-r-cell)/cell);j<=floor((z+r+cell)/cell);j++){const k=i*4096+j;cells.get(k)?.push(o)??cells.set(k,[o])}
    return o
  }
  for(const o of E.solid)fill(o.x,o.z,o.r||.14)
  for(const c of E.felling.conifers)fill(c.x,c.z,.12+.34*c.s,'fir')
  for(const f of world.finds)fill(f.x,f.z,.32,'find')
  const around=(x,z)=>cells.get(floor(x/cell)*4096+floor(z/cell))||none
  function room(x,z,skip,trunks){
    let r=cell
    for(const o of around(x,z))if(!(trunks&&o.tag)&&!(skip&&hypot(o.x-skip.x,o.z-skip.z)<.1))r=min(r,hypot(o.x-x,o.z-z)-o.r)
    return r
  }
  const free=(x,z,space,off=0,margin=.5)=>hypot(x,z)<radius-2&&!built(x,z,margin)&&pathDist(x,z)>=off&&room(x,z)>=space
  // Nearest free place, always the same one.
  function spot(x,z,space,off=0,reach=7,also){
    for(let r=0;r<reach;r+=.25)for(let i=0,n=max(1,round(r*9));i<n;i++){const a=i/n*TAU+r,X=x+r*cos(a),Z=z+r*sin(a);if(free(X,Z,space,off)&&(!also||also(X,Z)))return {x:X,z:Z}}
    return {x,z,poor:true}
  }
  // How much stands between an eye and a thing.
  function hidden(a,b,skip){
    const d=hypot(b.x-a.x,b.z-a.z),n=ceil(d/.25);let sum=0
    for(let i=2;i<n-1;i++){const q=room(mix(a.x,b.x,i/n),mix(a.z,b.z,i/n),skip);if(q<.02)sum++}
    return sum
  }
  const T_=z=>({x:trail(z),z}),C_=x=>({x,z:cross(x)}),angleTo=(t,p)=>atan2(p.z-t.z,p.x-t.x)
  // A trunk near a place, seen from the point where people come from.
  function trunk(at,from,{reach=6,thick=[.17,.48],types,also,off=0}={}){
    let best=null,least=1e9
    for(const t of world.trees){
      const d=hypot(t.x-at.x,t.z-at.z)
      if(d>reach||t.signed||t.shelved||t.kept||t.r<thick[0]||t.r>thick[1]||t.h<6||types&&!types.includes(t.type)||pathDist(t.x,t.z)<off||also&&!also(t))continue
      const s=d/reach+.30*hidden(from,t,t)+(t.type==='smrk'?.25:t.type==='briza'?.12:0)+.035*max(0,hypot(t.x-from.x,t.z-from.z)-4)
      if(s<least){least=s;best=t}
    }
    if(!best&&reach<11)return trunk(at,from,{reach:reach*1.5,thick,types,also,off})
    if(best)best.kept=kept
    return best
  }
  const stems=new Map(),barkOf=t=>stems.get(t)||(stems.set(t,R.barkOf(t,world.seed)),stems.get(t))
  // Snow lies higher than the foot of a trunk.
  const snowAt=(t,a)=>surface(t.x+cos(a)*(t.r+.35),t.z+sin(a)*(t.r+.35))-t.y

  // --- What is painted on the snow -----------------------------------------------
  const ink=new Uint8Array(texels*texels*4),per=texels/wide
  function dab(ch,x,z,r,v,{long=1,turn=0,soft=1}={}){
    const R=r*max(1,long),i0=max(0,floor((x-R+wide/2)*per)),i1=min(texels-1,ceil((x+R+wide/2)*per)),j0=max(0,floor((z-R+wide/2)*per)),j1=min(texels-1,ceil((z+R+wide/2)*per)),s=sin(turn),c=cos(turn)
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const dx=(i+.5)/per-wide/2-x,dz=(j+.5)/per-wide/2-z,d=hypot(dx*c-dz*s,(dx*s+dz*c)/long)/r
      if(d>=1)continue
      const k=4*(j*texels+i)+ch,q=v*(1-smooth(d,1-soft,1))*255
      ink[k]=ch===3?255-(255-ink[k])*(255-q)/255:max(ink[k],q)
    }
  }
  const pool=(x,z,r,v=.95,o)=>dab(0,x,z,r*1.55,v,o),spray=(x,z,r,v=.5,o)=>dab(1,x,z,r,v,o),tar=(x,z,r,v=.9,o)=>dab(2,x,z,r*1.5,v,o),shade=(x,z,r,v=.7,o)=>dab(3,x,z,r,v,o)

  // --- Snow that was dug, melted or thrown ----------------------------------------
  const grid=uniforms.snowGrid.value,snow=grid.image.data,side=721
  function dig(x,z,r,change){
    const i0=max(1,floor((x-r)*6+360)),i1=min(side-2,ceil((x+r)*6+360)),j0=max(1,floor((z-r)*6+360)),j1=min(side-2,ceil((z+r)*6+360))
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const k=4*(j*side+i),X=(i-360)/6,Z=(j-360)/6,deep=snow[k+3],now=max(.006,change(X,Z,deep))
      snow[k]+=now-deep;snow[k+3]=now
    }
    const h=(i,j)=>snow[4*(j*side+i)]
    for(let j=max(1,j0-1);j<=min(side-2,j1+1);j++)for(let i=max(1,i0-1);i<=min(side-2,i1+1);i++){const k=4*(j*side+i);snow[k+1]=(h(i-1,j)-h(i+1,j))*3;snow[k+2]=(h(i,j-1)-h(i,j+1))*3}
  }
  const melt=(x,z,r,left=0)=>dig(x,z,r*1.5,(X,Z,d)=>mix(d*left,d,smooth(hypot(X-x,Z-z)*(1+.35*(noise(X*2.1,Z*2.1)-.5)),r*.72,r*1.35)))

  // --- Builders ---------------------------------------------------------------------
  const west=new R.Relics(),near=new R.Relics(),east=new R.Relics(),film=new R.Relics(),wall=new R.Relics(),offers=[],eyes=[]
  const high=(x,z,yaw=0)=>{const c=cos(yaw),s=sin(yaw);return (a,b)=>surface(x+a*c+b*s,z-a*s+b*c)}
  // Things that adapt to the ground bring their own height, others stand on it.
  const drapeAt=(w,x,z,yaw,draw)=>w.within(placed(x,0,z,yaw),w=>draw(w,high(x,z,yaw)))
  const put=(w,x,z,yaw,draw,{up=0,pitch=0,roll=0}={})=>w.within(placed(x,surface(x,z)+up,z,yaw,pitch,roll),draw)
  const solid=(x,z,r)=>{fill(x,z,r);E.place({x,z},r)}
  const paper=id=>()=>{done[id]=1;const [title,text]=papers[id];E.read?.({title,text})}
  const offer=(id,x,z,label,symbol='book',{run=paper(id),reach=1.9,again=true}={})=>offers.push({id,x,z,label,symbol,run,reach,again,d:0})
  const F={shade:0,sleeve:1,halo:2,pool:3,decal:4}
  const dim=(bark,h,a,w,hi,v)=>film.dark(v,f=>R.wrap(f,bark,h,a,[w,hi],[0,0,0],F.shade,{rows:4,cols:6,bend:()=>.0035}))

  // A picture in its sleeve, nailed to a trunk so that walkers see it.
  function poster(w,name,at,from,{size=.31,up=1.36,curl,offerAs='Přečíst plakát',plain=false,turn=.05*(rnd()-.5),...o}={}){
    const t=trunk(at,from,o);if(!t)return null
    const bark=barkOf(t),a=angleTo(t,from),h=snowAt(t,a)+up,n=R.note(w,bark,name,h,a,min(size,t.r*1.75),{turn,curl,kind:plain?skin.decal:skin.paper})
    dim(bark,h-.008,a,n.wide*1.24,n.high*1.16,.52)
    if(!plain)film.dark(.6,f=>R.wrap(f,bark,h,a,[n.wide*1.07,n.high*1.045],[1,1,1],F.sleeve,{turn,rows:6,cols:6,bend:(x,y)=>.0135+.004*sin(y*9+x*4)}))
    const p=bark.on(h,a);offer(name,p.x+.25*cos(a),p.z+.25*sin(a),offerAs)
    return {t,bark,a,h}
  }

  // --- 1. The ones who listen -----------------------------------------------------
  const list=[],camp0={x:-17.5,z:-3.6}
  const ringTree=trunk({x:9.2,z:-8.2},{x:3,z:-7},{reach:9,thick:[.22,.46],off:1.6,also:t=>{const [u,v]=toSite(t.x,t.z);let c=0;for(let i=0;i<16;i++)if(room(t.x+cos(i/8*PI)*(t.r+1.1),t.z+sin(i/8*PI)*(t.r+1.1),t)>.25)c++;return c>13&&!built(t.x,t.z,t.r+1.6)&&!(abs(u)<7&&v<18)&&hypot(t.x-E.bench.x,t.z-E.bench.z)>2.6}})
  const ringFar=ringTree?hypot(ringTree.x-8,ringTree.z+26.2):18
  function post(w,t,from,seed){
    if(!t)return
    const bark=barkOf(t),a=angleTo(t,from),base=snowAt(t,a),h=base+2.62+.40*rnd()
    const {frame}=R.loudspeaker(w,bark,h,a,{turn:.5*(rnd()-.5),seed}),eye=R.eyeAt.clone().applyMatrix4(frame)
    dim(bark,h-.06,a,.40,.60,.62)
    const label=R.note(w,bark,'plate',base+1.78,a+.05,min(.30,t.r*1.6),{kind:skin.decal,curl:[0,0,0,0],lift:.006});dim(bark,base+1.775,a+.05,label.wide*1.16,label.high*1.3,.5)
    const m=frame.clone().multiply(new T.Matrix4().makeTranslation(R.eyeAt.x,R.eyeAt.y,R.eyeAt.z)),yaw=atan2(cos(a),sin(a))
    list.push({x:eye.x,y:eye.y,z:eye.z,yaw});eyes.push({x:eye.x,y:eye.y,z:eye.z,out:yaw,matrix:m,aim:V(.3*sin(seed*3),.25,0),beat:seed*1.7})
    const i=eyes.length-1
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]])film.point(eye,V(i,.34,0),u,v,[1,.09,.05],F.halo)
    const k=film.count-4;film.index.push(k,k+1,k+2,k,k+2,k+3)
  }
  post(near,trunk({x:trail(21.5)-4,z:21},{x:0,z:25},{reach:5}),{x:.2,z:25},1)
  post(near,trunk({x:trail(13)-2.5,z:13},T_(17),{reach:6}),T_(16.5),2)
  post(near,trunk({x:-4.2,z:7.4},{x:trail(5),z:5.4},{reach:7}),{x:trail(5),z:5.4},3)
  post(west,trunk({x:-19.5,z:-6},camp0,{reach:7,thick:[.2,.48]}),camp0,4)
  post(east,ringTree,{x:3.5,z:-8.6},5)
  post(east,trunk({x:13,z:cross(13)+3},C_(10),{reach:6}),C_(11),6)
  post(east,trunk(E.grave,E.grave,{reach:8,also:t=>hypot(t.x-E.grave.x,t.z-E.grave.z)>1.9}),E.grave,7)
  post(west,trunk({x:trail(-27)-4,z:-28},T_(-22),{reach:7,also:t=>hypot(t.x-8,t.z+26.2)>ringFar+.5}),T_(-23),8)

  // --- 2. Papers and boards ----------------------------------------------------------
  const by=z=>({x:trail(z)+.4,z})
  poster(near,'kos',{x:trail(19)+2,z:18.6},by(22.5),{reach:5,curl:[.15,.5,.8,.1]})
  poster(near,'rex',{x:trail(14)-1.5,z:13.6},by(16.8),{reach:6.5,curl:[.2,.2,.9,.7]})
  poster(near,'old',{x:trail(9)-1.5,z:9.5},by(12.5),{reach:6,curl:[1,.5,1.1,.4]})
  poster(near,'crew',{x:2,z:3.4},{x:trail(6.5),z:6.7},{reach:8,curl:[.1,.6,.3,.5]})
  poster(east,'voice',{x:10,z:cross(10)+1.5},C_(7),{reach:6.5})
  poster(west,'soon',{x:trail(-23)-2,z:-24},T_(-20.5),{reach:7,curl:[.05,.05,.12,.05]})
  poster(near,'franta',{x:trail(21)-1,z:22.6},T_(19),{reach:6.5,curl:[.1,.1,.2,.1]})
  poster(west,'leg',{x:trail(-12)-2.5,z:-13},T_(-9.5),{reach:6,size:.19,up:1.42,plain:true,curl:[.1,.8,.6,.1],offerAs:'Přečíst vzkaz'})
  {// Dozens of papers were here before, and somebody tore every one of them down.
    const t=trunk({x:trail(-1.5)-4,z:-1.6},T_(1),{reach:7,thick:[.2,.48]})
    if(t){const bark=barkOf(t),a=angleTo(t,T_(1)),b=snowAt(t,a);R.tatters(west,bark,b+.95,b+2.0,a,2.5,few(34,64),11);dim(bark,b+1.45,a,.7,1.3,.22)}
  }
  function stand(w,name,at,from,size,o,label){
    const p=spot(at.x,at.z,.42,1.35,5,(x,z)=>hidden(from,{x,z})<1&&offers.every(o=>hypot(o.x-x,o.z-z)>1.7)),yaw=atan2(from.x-p.x,from.z-p.z)
    put(w,p.x,p.z,yaw,w=>R.board(w,name,size,o));solid(p.x,p.z,.16);shade(p.x,p.z,.34,.5);dig(p.x,p.z,.5,(X,Z,d)=>d+.045*exp(-(((X-p.x)**2+(Z-p.z)**2)/.05)))
    offer(name,p.x,p.z,label,'sign',{reach:2.3});return p
  }
  stand(near,'rules',{x:trail(22.4)+2,z:22.6},{x:.2,z:25},[.86,.62],{tall:1.34,roof:true,lean:.025},'Přečíst lesní řád')
  {
    // The board goes where the mushrooms are.
    let f=null,least=1e9
    for(const q of world.finds){const d=pathDist(q.x,q.z);if(q.z>6&&q.z<21&&abs(q.x-trail(q.z))<6&&d>1.2&&d<least){least=d;f=q}}
    f??={x:trail(15)+2,z:15};stand(near,'fungi',{x:f.x+.5,z:f.z-.5},{x:trail(f.z+2.5),z:f.z+2.5},[.56,.255],{tall:.80,planks:3,lean:-.06},'Přečíst tabulku')
  }
  {
    const p=spot(trail(8.4)+1.15,8.4,.25,1.0,3);drapeAt(near,p.x,p.z,2.5,(w,h)=>R.slip(w,'list',.135,h));shade(p.x,p.z,.10,.35);offer('list',p.x,p.z,'Sebrat papírek','hand',{reach:1.6})
  }
  {
    const p=spot(trail(17)-2.6,17.4,.62,1.5,5,(x,z)=>hidden(T_(18.5),{x,z})<1&&room(x,z,null,true)>.95),yaw=atan2(trail(18.6)-p.x,18.6-p.z)
    drapeAt(near,p.x,p.z,yaw,(w,h)=>R.carpGrave(w,h));shade(p.x,p.z,.42,.42,{long:1.4,turn:yaw});solid(p.x,p.z,.24);offer('tag',p.x,p.z,'Prohlédnout hrobeček','look')
  }
  {// Hung as high as a child can reach.
    const from=T_(-24),n=poster(west,'letter',{x:trail(-26)+3,z:-26.4},from,{reach:7,size:.20,up:.78,plain:true,curl:[.1,.3,.5,.2],offerAs:'Přečíst dopis'})
    if(n){const x=n.t.x+cos(n.a)*(n.t.r+.26),z=n.t.z+sin(n.a)*(n.t.r+.26);put(west,x+.05,z,1,w=>R.candle(w),{up:-.012,roll:.1});shade(x+.05,z,.10,.6)}
  }
  {// Shaved, sanded, registered.
    const from=C_(9.5),t=trunk({x:12.6,z:cross(12.6)+.5},from,{reach:7,types:['borovice','buk','dub'],thick:[.24,.48]})
    if(t){
      const bark=barkOf(t),a=angleTo(t,from),h=snowAt(t,a)+1.42,s=min(.34,t.r*1.35),k=east.count
      R.wrap(east,bark,h,a,[s,s*1.12],[.80,.60,.40],skin.shaved,{rows:8,cols:8,bend:()=>.007});east.picture('bars',k,[-.06,-.10,1.06,1.10])
      for(const y of [-1,1])R.wrap(east,bark,h+y*s*.565,a,[s*1.03,.010],[.30,.17,.10],skin.wood,{rows:1,cols:8,bend:()=>.0085});for(const x of [-1,1])R.wrap(east,bark,h,a+x*s*.508/bark.r(h,a),[.010,s*1.13],[.30,.17,.10],skin.wood,{rows:8,cols:1,bend:()=>.0085})
      papers.bars[1]=[`Kus ${t.index+1} z ${world.trees.length}.`,'Kůra je oholená do hladka. Dřevo kolem je ještě teplé.'];world.piece=t
      const p=bark.on(h,a);offer('bars',p.x,p.z,'Prohlédnout strom','look')
    }
  }

  // --- 7. The camp -------------------------------------------------------------------
  const camp=(()=>{
    let best=null
    for(let x=-23;x<=-11;x+=.5)for(let z=-9;z<=1.5;z+=.5){
      const off=pathDist(x,z);if(off<4.5||built(x,z,2)||room(x,z)<.75)continue
      for(let i=0;i<24;i++){
        const yaw=i/24*TAU,c=cos(yaw),s=sin(yaw);let least=9
        for(let a=-1.35;a<=1.5&&least>.05;a+=.35)for(let b=-1;b<=1.9;b+=.32)least=min(least,room(x+a*c+b*s,z-a*s+b*c)+(b>1?.2:0))
        const dx=trail(-3)-x,dz=-1-z,l=hypot(dx,dz),facing=(dx*s+dz*c)/l,score=min(least,.6)+.28*facing-.04*abs(off-9)-.02*hypot(x-camp0.x,z-camp0.z)
        if(least>.05&&(!best||score>best.score))best={x,z,yaw,score}
      }
    }
    return best||{...camp0,yaw:1.2}
  })()
  const local=(o,a,b)=>({x:o.x+a*cos(o.yaw)+b*sin(o.yaw),z:o.z-a*sin(o.yaw)+b*cos(o.yaw)})
  {
    const {x,z,yaw}=camp,mouth=local(camp,-.30,.95)
    drapeAt(west,x,z,yaw,(w,h)=>{R.tent(w,h);w.clean(w=>R.sleepingBag(w,[[-.42,.25],[-.38,.75],[-.25,1.25],[-.08,1.72],[.02,1.95]],h))})
    shade(x,z,1.05,.72,{long:1.3,turn:yaw+PI/2});shade(mouth.x,mouth.z,.45,.4)
    for(const a of [-.8,0,.75])solid(...Object.values(local(camp,a,-.1)),.62);fill(mouth.x,mouth.z,.5)
    const place=(a,b,space,reach=3.5)=>{const p=local(camp,a,b),q=spot(p.x,p.z,space,2.2,reach);fill(q.x,q.z,space*.9);return q}
    const fire=place(-2.2,1.7,.62);melt(fire.x,fire.z,.42,.1);drapeAt(west,fire.x,fire.z,.7,(w,h)=>R.campfire(w,h));shade(fire.x,fire.z,.6,.55);E.place(fire,.42)
    const side=atan2(fire.x-camp.x,fire.z-camp.z),table=spot(fire.x+1.15*sin(side+1.2),fire.z+1.15*cos(side+1.2),.34,2,2.5);fill(table.x,table.z,.3)
    put(west,table.x,table.z,side,w=>R.crate(w),{up:-.03});shade(table.x,table.z,.36,.7);E.place(table,.22)
    const top=surface(table.x,table.z)+.237,on=(dx,dz,turn,draw)=>west.within(placed(table.x+dx*cos(side)+dz*sin(side),top,table.z-dx*sin(side)+dz*cos(side),side+turn),draw)
    // An open notebook, and the plan with a piece missing under it.
    const sheet=(name,wide,lift,arch)=>w=>{const [,,pw,ph]=w.prints[name],long=wide*ph/pw,k=w.count;w.clean(w=>w.sheet(6,12,(u,v)=>V((v-.5)*wide,lift+arch*sin(PI*min(1,abs(v-.5)*2.2))*.9+.0012*sin(u*9+v*13),(.5-u)*long),[1,1,1],skin.decal));w.picture(name,k)}
    on(.02,.045,.35,sheet('plot',.34,.0035,.002));on(-.06,-.015,-.15,sheet('pages',.225,.009,.010))
    on(.135,-.085,.6,w=>R.mug(w,[.60,.09,.07]));on(.155,.055,2.3,w=>R.mug(w,[.13,.25,.50]))
    // The third one stands apart, and it is empty.
    const third=spot(fire.x-.95*sin(side+1.2),fire.z-.95*cos(side+1.2),.2,2,1.5);put(west,third.x,third.z,1.1,w=>{w.turned([[.001,.006],[.0365,.006],[.0380,.012],[.0385,.074]],[.74,.73,.69],skin.enamel);R.mug(w,[.80,.79,.74],[.30,.27,.22])},{up:-.018});shade(third.x,third.z,.09,.7)
    for(let i=0;i<few(4,7);i++){const a=side+1.2+.35*(i-3),q={x:table.x+.42*sin(a)+.06*rnd(),z:table.z+.42*cos(a)+.06*rnd()};if(room(q.x,q.z)<-.2)continue;const down=i%3===1;put(west,q.x,q.z,a*2,w=>R.beer(w),{up:down?.02:-.05,pitch:down?1.5:.04*i});shade(q.x,q.z,.09,.6)}
    const eye=place(2.6,1.3,.5),gate=fromSite(0,0),aim=atan2(gate.x-eye.x,gate.z-eye.z);drapeAt(west,eye.x,eye.z,aim,(w,h)=>R.camera(w,h));for(const a of [.35,2.45,4.55])shade(eye.x+.47*cos(a-aim),eye.z+.47*sin(a-aim),.10,.55);E.place(eye,.3)
    const lamp=place(-3.1,-.2,.5),turn=atan2(fire.x-lamp.x,fire.z-lamp.z)+.25;drapeAt(west,lamp.x,lamp.z,turn,(w,h)=>R.worklight(w,h));shade(lamp.x,lamp.z,.36,.55);E.place(lamp,.3)
    glowOn(lamp.x+1.5*sin(turn),lamp.z+1.5*cos(turn),1.7,[.95,.56,.22],.34)
    // Its cable ends in the snow. The plug is in nothing.
    const end=place(-4.6,-1.3,.25),pts=[];for(let i=0;i<=14;i++){const t=i/14,b=sin(t*PI)*(.35*sin(t*9)),px=mix(lamp.x,end.x,t)+b*cos(turn),pz=mix(lamp.z,end.z,t)-b*sin(turn);pts.push(V(px,surface(px,pz)+.007-(i%5===3?.02:0)+(i?0:.10),pz))}
    west.tube(pts,.0062,few(5,7),[.75,.22,.05],skin.rubber,[1,30],false);const last=pts.at(-1),way=pts.at(-1).clone().sub(pts.at(-2));west.within(placed(last.x,last.y+.012,last.z,atan2(way.x,way.z),PI/2),w=>w.clean(w=>R.plug(w)));shade(last.x,last.z,.08,.5)
    // Surveyor's poles march from here towards the middle of the forest.
    for(let i=0;i<3;i++){const p=spot(mix(camp.x,-2,.22+.2*i),mix(camp.z,-7,.22+.2*i),.3,1.3,2.5);if(p.poor)continue;const y=surface(p.x,p.z);R.banded(west,V(p.x,y-.25,p.z),V(p.x+.05*(i-1)*3,y+1.72,p.z+.04*i),.0125);shade(p.x,p.z,.08,.6);E.place(p,.06)}
    offer('diary',table.x,table.z,'Přečíst deník')
    camp.mouth=local(camp,.02,2.0);camp.out=yaw
  }
  function glowOn(x,z,r,tone,v){
    film.dark(v,f=>f.sheet(6,24,(u,k)=>{const a=k*TAU,X=x+r*u*cos(a),Z=z+r*u*sin(a);return V(X,surface(X,Z)+.02,Z)},tone,F.pool,{closed:true}))
    // The sheet runs from the centre outwards, so u alone says how far.
  }

  // --- 3. Somebody was pulled out of the bag ----------------------------------------
  {
    let best=null
    // Twelve metres at least, if need be closer to the trees and the trail.
    for(const [off,gap] of [[2.4,.22],[1.8,.18],[1.4,.14]])if(!best||best.p.length<93)for(let i=0;i<48;i++)for(const bend of [-.05,-.025,0,.025,.05]){
      let a=i/48*TAU,{x,z}=camp.mouth,least=9;const p=[]
      for(let k=0;k<108;k++){x+=.13*sin(a);z+=.13*cos(a);a+=bend*(.6+.5*sin(k*.07));if(k>9)least=min(least,room(x,z));if(k>9&&(pathDist(x,z)<off||built(x,z,1)||least<gap))break;p.push([x,z,a])}
      const end=p.at(-1),open=p.length*.13+min(least,.8)*2+min(1,room(end[0],end[1]))+.12*hypot(end[0]-camp.mouth.x,end[1]-camp.mouth.z)+(cos(i/48*TAU-camp.out)>.3?1:0)
      if(!best||open>best.open)best={open,p}
    }
    const {p}=best,n=p.length
    p.forEach(([x,z,a],k)=>{
      const fade=1-smooth(k,n-5,n)
      tracks.stamp(x+.02*sin(k*.6)*cos(a),z-.02*sin(k*.6)*sin(a),a,'roll',(.60+.10*sin(k*.31))*(fade<1?1.15:1))
      if(k%2===0&&k<n-3)dab(0,x+.10*(rnd()-.5),z+.10*(rnd()-.5),.17+.10*rnd(),.20+.34*max(0,sin(k*.16+1))**2,{long:2,turn:a})
      if(k%5===0)spray(x+.3*(rnd()-.5),z+.3*(rnd()-.5),.45,.22)
    })
    pool(p[6][0],p[6][1],.26,.75);const [x,z]=p.at(-1);pool(x,z,.15,.52)
  }

  // --- 6. One metre ninety, every time ----------------------------------------------
  function march(x,z,a,from,to,skip){for(let s=from;s<=to+1e-6;s+=1.9){const X=x+sin(a)*s,Z=z+cos(a)*s;if(hypot(X,Z)>radius-3||built(X,Z,.3)||room(X,Z,skip,true)<.10)continue;tracks.stamp(X,Z,a,'star',1)}}
  {
    let best=null
    for(const wide of [0,1])if(!best)for(const t of world.trees){
      if(t.signed||t.shelved||t.kept||!['buk','dub','borovice'].includes(t.type)||t.r<(wide?.15:.22)||t.r>(wide?.7:.5)||t.h<(wide?8:9)||t.x>(wide?-6:-8)||t.x<-25-wide*3||t.z<-9-wide*5||t.z>3+wide*6)continue
      for(let i=0;i<40;i++){
        const z0=-1.5+i*.14,x0=trail(z0),a=atan2(t.x-x0,t.z-z0),l=hypot(t.x-x0,t.z-z0)-t.r-.42
        if(abs(cos(a))>.75)continue
        let bad=0;for(let s=-15.2-(1.9-l%1.9);s<=l+.01;s+=1.9){const X=x0+sin(a)*s,Z=z0+cos(a)*s,q=room(X,Z,s>l-1?t:null,true);if(q<.17)bad+=q<.10?2:.6}
        const score=bad*2+l*.12+.6*abs(z0-1.4)-t.r*4+(hypot(t.x-camp.x,t.z-camp.z)<3.4?5:0)
        if(!best||score<best.score)best={score,t,a,l,x0,z0}
      }
    }
    if(best){
      const {t,a,l,x0,z0}=best;t.kept='Do tohohle ne. Něco po něm lezlo.'
      march(x0,z0,a,l%1.9-19,l)
      // It did not turn round. It went on.
      const bark=barkOf(t),face=atan2(-cos(a),-sin(a)),base=snowAt(t,face)
      for(let h=base+.62,k=0;h<min(base+7.4,t.h*.72);h+=.95,k++)for(let i=0;i<3;i++){
        const b=PI/2+i*TAU/3,r=bark.r(h,face),q=[.075*cos(b),.075*sin(b)],n=west.count
        R.wrap(west,bark,h+q[1],face-q[0]/r,[.062,.062],[rnd(),rnd(),0],skin.hole,{rows:3,cols:3,bend:()=>.0055});dim(bark,h+q[1]-.035,face-q[0]/r,.055,.12,.35)
      }
      for(let i=0;i<30;i++){const u=rnd()*TAU,d=t.r+.10+.4*rnd()**2,x=t.x+cos(u)*d,z=t.z+sin(u)*d;put(west,x,z,rnd()*6,w=>w.clean(w=>w.box(V(0,.003,0),[.012+.02*rnd(),.004,.006],[.50,.33,.19],skin.wood,.001)))}
      hang(t,face)
      // The drops run along the line and stop at the same tree.
      for(let s=-11;s<l-.4;s+=.42+.3*rnd()){const X=x0+sin(a)*s+cos(a)*(.34+.1*sin(s)),Z=z0+cos(a)*s-sin(a)*(.34+.1*sin(s)),big=smooth(s,-11,l);spray(X,Z,.22+.12*rnd(),.20+.42*big);if(rnd()<.10+.14*big)pool(X,Z,.045+.075*rnd()*big,.62)}
      pool(x0+sin(a)*(l-.35)+.25*cos(a),z0+cos(a)*(l-.35)-.25*sin(a),.20,.80)
    }
    let second=null
    for(let i=0;i<26;i++)for(let j=-9;j<=9;j++)for(let k=0;k<5;k++){
      const x=12+i*.26,a=j*.05,z=cross(x)+k*.38;let bad=0
      for(let s=-9.5;s<=17.2;s+=1.9){const q=room(x+sin(a)*s,z+cos(a)*s,null,true);if(q<.17)bad+=q<.10?2:.6}
      if(!second||bad<second.bad)second={bad,x,z,a}
    }
    march(second.x,second.z,second.a,-9.5,17.2)
  }
  // Points on the real boughs of a tree. The trunk leans, so its middle is
  // asked for at every height.
  function boughs(t,low,top,out,far){
    const bark=barkOf(t),mid=new Map(),list=[]
    const centre=y=>{const k=round(y*4);let c=mid.get(k);if(!c)mid.set(k,c=bark.on(k/4,0).lerp(bark.on(k/4,PI),.5));return c}
    for(const {kind,made,from,to} of E.felling.records.get(t)||[]){
      const p=kind==='wood'&&made.mesh?.geometry.attributes.position;if(!p)continue
      for(let i=from;i<to;i++){
        const y=p.getY(i)-t.y;if(y<low||y>top)continue
        const c=centre(y),x=p.getX(i),z=p.getZ(i),d=hypot(x-c.x,z-c.z);if(d>t.r+out&&d<far)list.push({p:V(x,y+t.y,z),y,d,a:atan2(z-c.z,x-c.x)})
      }
    }
    return list
  }
  // High up on a dead bough, tied together by the laces.
  function hang(t,face){
    const bark=barkOf(t),a=face+.62,h=min(5.6,t.h*.5),on=(y,out,k=0)=>bark.on(h+y,a+k,out),p=on(.30,.86)
    west.tube([on(-.06,-.08),on(.06,.16),on(.17,.46,.05),p.clone().add(V(0,-.019,0)),on(.30,1.14,.03),on(.44,1.42,-.03)],u=>.040*(1-.78*u),few(6,9),[.36,.33,.29],skin.wood,[1,4])
    west.tube([on(.18,.50,.04),on(.36,.70,.16),on(.62,.84,.24)],u=>.013*(1-.7*u),5,[.36,.33,.29],skin.wood,[1,2])
    world.hung=p
    west.swing=true
    for(const k of [-1,1])west.within(placed(p.x+k*.055,p.y-.62-.05*k,p.z,k*.5+1,.30,0),w=>R.boot(w,{side:k,tone:[.115,.095,.085],cord:[.72,.70,.64],tie:V(-k*.055,.62+.05*k,0).applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(.30,k*.5+1,0,'YXZ')).invert())}))
    west.swing=false
    west.tube([p.clone().add(V(-.05,-.02,0)),p.clone().add(V(0,.022,0)),p.clone().add(V(.05,-.02,0))],.004,5,[.72,.70,.64],skin.cord,[1,3])
  }

  // --- 5. All of them look at it -----------------------------------------------------
  const flock=few(['crow','hooded','jay','tit','crow','blue','crow','hooded','tit','crow','crow'],['crow','hooded','crow','tit','jay','crow','crow','finch','hooded','blue','crow','crow','tit','hooded','crow','tit'])
  if(ringTree){
    const t=ringTree,R_=t.r+1.12
    flock.forEach((kind,i)=>{
      const a=i/flock.length*TAU+.2,x=t.x+cos(a)*R_,z=t.z+sin(a)*R_,small=['tit','blue','finch'].includes(kind),up=i%5===2?PI:i%4===1?1.45:.15*(rnd()-.5)
      put(east,x,z,atan2(-cos(a),-sin(a)),w=>R.bird(w,kind,{open:[.1+.7*rnd(),.1+.6*rnd()],lift:[0,abs(up-1.45)<.1?.5:0],limp:.9*(rnd()-.5),roll:up,feet:up>1?1:0}),{up:small?.018:.045});shade(x,z,small?.10:.24,.62)
    })
    offer('birds',t.x,t.z,'Prohlédnout ptáky','look',{reach:3.1,run(){done.birds=1;E.solo('u01')}})
  }

  // --- 9. Small wrong things -----------------------------------------------------------
  {
    let best=null
    for(let x=-16;x<=-7.5;x+=.4)for(let z=-20;z<=-9;z+=.4)for(let j=0;j<12;j++){
      const a=j/12*PI;let least=9,mid=pathDist(x,z);if(mid<1.6||mid>6)continue
      for(let i=-3;i<=3;i++){const X=x+sin(a)*i*.56,Z=z+cos(a)*i*.56;if(pathDist(X,Z)<1.4||built(X,Z,.6)){least=-1;break}least=min(least,room(X,Z))}
      if(least<.22)continue
      const s=min(least,.5)*2-.15*abs(mid-3)-.10*hidden(T_(z+4),{x,z})-.25*abs(sin(a)*(8-x)+cos(a)*(-26.2-z))/hypot(8-x,-26.2-z);if(!best||s>best.s)best={s,x,z,a}
    }
    if(best)for(let i=-3;i<=3;i++){
      const x=best.x+sin(best.a)*i*.56,z=best.z+cos(best.a)*i*.56
      put(west,x,z,atan2(8-x,-26.2-z),w=>R.plainSnowman(w),{up:-.035});shade(x,z,.21,.55);solid(x,z,.15)
    }
  }
  {
    const quiet=(x,z)=>{for(const i of tracks.book.find(x-.8,z-.8,x+.8,z+.8)){const o=tracks.book.at(i),d=tracks.book.data;if(hypot(d[o]-x,d[o+1]-z)<.75)return false}return hidden(T_(z+2.5),{x,z})<1}
    const p=spot(trail(9.6)+3,9.6,.55,2.3,6,quiet),yaw=atan2(trail(11)-p.x,11-p.z)
    for(const k of [-1,1]){const x=p.x+k*.066*cos(yaw),z=p.z-k*.066*sin(yaw);put(near,x,z,yaw+k*.02,w=>R.boot(w,{side:k,tone:[.20,.115,.065]}),{up:-.012})}
    shade(p.x,p.z,.24,.62);offer('boots',p.x,p.z,'Prohlédnout boty','look')
  }
  {
    const x0=-12.5,p=spot(x0,cross(x0)-2.6,.55,1.9,6,(x,z)=>hidden(C_(x0+3),{x,z})<1&&hypot(x-camp.x,z-camp.z)>3);drapeAt(west,p.x,p.z,.6,(w,h)=>R.watchTree(w,3,h(0,0)))
    solid(p.x,p.z,.09);shade(p.x,p.z,.16,.6);offer('watches',p.x,p.z,'Prohlédnout hodinky','look')
  }

  // --- 4. What the dog dug out --------------------------------------------------------
  const g=E.grave,lay=-.55
  {
    const c=cos(lay),s=sin(lay),inner=(X,Z)=>{const dx=X-g.x,dz=Z-g.z,a=dx*c-dz*s,b=dx*s+dz*c;return hypot(a/.92,(b+.10)/.90)*(1+.22*(noise(X*2.6,Z*2.6)-.5))}
    // A pit with a wall, and everything from it thrown out behind.
    dig(g.x,g.z,2.6,(X,Z,d)=>{
      const q=inner(X,Z),dx=X-g.x,dz=Z-g.z,back=max(0,(-dx*.9+dz*.42)/(hypot(dx,dz)||1)),rim=exp(-(((q-1.32)/.26)**2))*(.05+.17*back)*(.6+.8*noise(X*5,Z*5))
      return mix(max(.022,d*.12+.02*noise(X*7,Z*7)),d,smooth(q,.82,1.14))+rim
    })
    const under=(a,b)=>surface(g.x+a*c+b*s,g.z-a*s+b*c),at=(a,b)=>local({...g,yaw:lay},a,b)
    // The trousers go on under the snow. How far, nobody has checked.
    drapeAt(east,g.x,g.z,lay,(w,h)=>R.overall(w,(a,b)=>b<.42?h(a,b):min(h(a,b),h(a,.42)+.02)-.05*smooth(b,.6,1)))
    shade(g.x,g.z,.78,.50,{long:1.2,turn:lay})
    const drop=(a,b,yaw,draw,o)=>{const p=at(a,b);put(east,p.x,p.z,lay+yaw,draw,o);return p}
    let p=drop(-.40,-.80,.9,w=>w.clean(w=>R.helmet(w)),{up:.03,roll:.35});shade(p.x,p.z,.24,.7)
    p=drop(.62,.62,2.2,w=>w.clean(w=>R.boot(w,{side:1,tone:[.21,.125,.075]})),{up:.05,roll:1.35});shade(p.x,p.z,.2,.6)
    p=drop(-.78,.38,1.2,w=>w.clean(w=>R.thermos(w)),{up:.036,pitch:1.5});shade(p.x,p.z,.2,.6)
    p=drop(.60,-.75,2.6,w=>w.clean(w=>R.flashlight(w)),{up:.055,pitch:1.60});shade(p.x,p.z,.15,.6)
    glowOn(p.x+.42*sin(lay+2.6),p.z+.42*cos(lay+2.6),.55,[1,.60,.26],.60)
    {const q=at(-.60,-.28);drapeAt(east,q.x,q.z,lay,(w,h)=>R.keys(w,h));shade(q.x,q.z,.09,.5)}
    R.leash(east,[[.50,-.95],[.72,-1.02],[.95,-.84],[1.05,-.55],[.92,-.30],[1.0,-.05]].map(([a,b])=>{const q=at(a,b);return [q.x,q.z]}),surface)
    const blood=(a,b,r,v)=>{const q=at(a,b);pool(q.x,q.z,r,v)};blood(-.12,-.25,.42,.9);blood(.55,-.45,.20,.72);blood(-.55,.15,.12,.6);blood(.2,.75,.16,.6)
    for(let i=0;i<22;i++){const a=rnd()*TAU,r=.7+1.1*rnd();spray(g.x+cos(a)*r,g.z+sin(a)*r,.4,.16+.3*(1.8-r)/1.2)}
    offer('suit',g.x,g.z,'Prohlédnout montérky','hand',{reach:2.1})
    fill(g.x,g.z,1.4)
  }
  {// He ran all the way from the door.
    const from=fromSite(0,12),route=done.route??=E.woods.way(from,{x:g.x+.9,z:g.z-.7},.4).list.map(p=>[+p.x.toFixed(2),+p.z.toFixed(2)])
    const pts=[V(from.x,0,from.z),...route.map(([x,z])=>V(x,0,z))],curve=new T.CatmullRomCurve3(pts,false,'centripetal'),l=curve.getLength(),n=floor(l/.27);let k=1
    for(let i=0;i<n;i++){
      const p=curve.getPointAt(i/n),d=curve.getTangentAt(i/n),a=atan2(d.x,d.z),b=a+.16*sin(i*.21);k=-k
      tracks.stamp(p.x+k*.055*cos(b),p.z-k*.055*sin(b),b,'paw',.95+.3*rnd(),k)
      const left=1-i/n;if(i%3===0)spray(p.x+.1*(rnd()-.5),p.z+.1*(rnd()-.5),.17+.1*rnd(),.18+.44*left);if(rnd()<.05*left+.012)pool(p.x+.08*(rnd()-.5),p.z,.05+.05*rnd(),.62)
      if(k>0&&left>.4&&i%2)dab(0,p.x+k*.055*cos(b),p.z-k*.055*sin(b),.085,.30+.25*left)
    }
  }

  // --- 8. The stuff --------------------------------------------------------------------
  const goo={pos:[],home:[],loose:[],index:[]},poke=[]
  function ooze(rows,cols,f,closed,sway=()=>0){
    const first=goo.pos.length/3,per=closed?cols:cols+1
    for(let i=0;i<=rows;i++)for(let j=0;j<per;j++){const [p,h]=f(i/rows,j/cols);goo.pos.push(p.x,p.y,p.z);goo.home.push(h.x,h.y,h.z);goo.loose.push(sway(i/rows))}
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=first+i*per+j,b=first+i*per+(j+1)%per,c=a+per,d=b+per;goo.index.push(a,c,b,b,c,d)}
  }
  function mass(x,z,r,tall,seed,{long=1,turn=0}={}){
    melt(x,z,r*1.1);tar(x,z,r*.98,.95,{long,turn});shade(x,z,r*1.15,.3,{long,turn})
    const c=cos(turn),s=sin(turn),edge=a=>r*(.60+.62*noise(cos(a)*1.5+seed,sin(a)*1.5+seed*2)+.16*sin(a*3+seed)*sin(a*5-seed))
    ooze(few(10,18),few(36,64),(u,v)=>{
      const a=v*TAU,q=edge(a)*u,dx=cos(a)*q,dz=sin(a)*q*long,X=x+dx*c+dz*s,Z=z-dx*s+dz*c,y=surface(X,Z)
      const lift=tall*max(0,1-u**2.6)**.50*(.35+1.15*noise(X*2.7+seed,Z*2.7)**1.3+.28*noise(X*7,Z*7))-(u>.99?.03:0),k=1-.42*smooth(u,.25,1)
      return [V(X,y+lift,Z),V(mix(x,X,k),surface(mix(x,X,k),mix(z,Z,k))+lift*.55-.03*smooth(u,.4,1),mix(z,Z,k))]
    },true)
  }
  function tongue(bark,a,from,to,w,seed){
    ooze(few(20,38),few(7,11),(u,v)=>{
      const h=mix(from,to,u),x=(v-.5)*2,k=u>.86?sqrt(max(0,1-((u-.86)/.14)**2)):1,half=w*(1-.62*u)*(.75+.5*noise(u*7+seed,seed))*k+.002
      const place=(h,q)=>bark.on(h,a+.30*sin(h*1.9+seed)*smooth(h,from+.1,from+.8)+x*half/bark.r(h,a),(.004+.034*(1-u*.5)*sqrt(max(0,1-x*x))*(.7+.7*noise(h*5+seed,2))*k)*q-.004)
      return [place(h,1),place(h-(to-from)*.30*u-.02,.8)]
    },false)
  }
  function strand(top,long,r,seed){
    ooze(few(12,20),few(5,8),(u,v)=>{
      const a=v*TAU,q=u<.10?mix(r*3.4,r,smooth(u,0,.10)):u>.86?r*(.45+2.6*sin(PI*min(1,(u-.86)/.14))**.7*(u>=1?0:1)):r*mix(1,.45,(u-.1)/.76),y=-long*u,b=.02*sin(u*5+seed)*u
      return [V(top.x+q*cos(a)+b,top.y+y,top.z+q*sin(a)),V(top.x+q*cos(a)*1.5+b*.5,top.y+y*.58,top.z+q*sin(a)*1.5)]
    },true,u=>u*u*long)
  }
  function fromBranch(t,seed){
    const found=boughs(t,2,5,.35,2.6).map(q=>q.p)
    found.sort((a,b)=>a.y-b.y);const used=[]
    for(const q of found){if(used.length>=few(4,7))break;if(used.some(p=>hypot(p.x-q.x,p.z-q.z)<.17))continue;used.push(q);strand(q.clone().add(V(0,.008,0)),min(q.y-surface(q.x,q.z)-.25,.35+1.5*noise(used.length*3.3,seed)),.0055+.004*noise(used.length,seed),seed+used.length);tar(q.x,q.z,.10,.62)}
  }
  {
    // Beside the hot pipes, where the ground never freezes.
    let best=null
    for(let u=9;u<=22;u+=.35)for(const v of [7.7,8.0,8.3]){const p=fromSite(u,v),q=min(room(p.x,p.z),1.2)-.03*abs(u-12.5);if(!best||q>best.q)best={q,u,v,...p}}
    mass(best.x,best.z,1.15,.17,3,{long:1.25,turn:atan2(E.gateway.world(1,0,0).x-E.gateway.world(0,0,0).x,E.gateway.world(1,0,0).z-E.gateway.world(0,0,0).z)});poke.push(best);E.place(best,.35)
    for(let i=0;i<3;i++){const p=fromSite(best.u+[-1.5,1.7,.4][i],best.v+[.45,.2,1.15][i]);if(room(p.x,p.z)>.1)mass(p.x,p.z,.24+.10*i,.06,7+i)}
    const pipe=E.gateway.lines[3];let s0=0,near_=1e9
    for(let s=0;s<pipe.last;s+=.1){const q=pipe.at(s).p,d=hypot(q.x-best.u,q.z-5.95);if(d<near_){near_=d;s0=s}}
    for(let i=0;i<few(5,9);i++){const p=pipe.at(clamp(s0+(i-4)*.21+.1*sin(i*5),.5,pipe.last-.5)).p,b=.55+.35*noise(i*2.3,1),q=E.gateway.world(p.x,p.y-.52*cos(b)+.05,p.z+.50*sin(b)),l=q.y-surface(q.x,q.z);strand(q,l*(i%3===1?1.02:.35+.5*noise(i*4.1,7)),.007+.005*noise(i,3),i)}
    const foot=(at,seed,rich)=>{
      const from={x:4,z:-9},t=trunk(at,from,{reach:9,thick:[.24,.5],types:['dub','buk','borovice'],also:t=>!built(t.x,t.z,.4)&&hypot(t.x-E.bench.x,t.z-E.bench.z)>1.9&&hypot(t.x-best.x,t.z-best.z)<14});if(!t)return
      t.kept='Na tohle sahat nebudu. Ani sekerou.'
      const a=angleTo(t,from)+.5,bark=barkOf(t),b=snowAt(t,a),x=t.x+cos(a)*(t.r+.12),z=t.z+sin(a)*(t.r+.12)
      mass(x,z,rich?.72:.50,.10,seed,{long:1.2,turn:atan2(-sin(a),cos(a))});tongue(bark,a,b-.12,b+(rich?2.35:1.25),.105,seed)
      for(let i=0;i<4;i++)tongue(bark,a+[-.75,.62,1.15,-1.25][i],b-.12,b+.25+.6*noise(i*3.1,seed),.055,seed+i*2);fromBranch(t,seed)
      poke.push({x,z})
    }
    foot({x:13.4,z:-12.6},5,true);foot({x:16.5,z:-10},9,false)
    for(const [i,p] of poke.entries())offer('goo'+i,p.x,p.z,'Šťouchnout do toho klackem','hand',{reach:2.2,run:()=>prod(p),again:()=>stick.t<0&&!done.goo})
  }

  // --- On the concrete ------------------------------------------------------------------
  {
    const front=(name,u,y,v,w,turn=0,part)=>stain(name,V(u,y,v),V(1,0,0),w,turn,part),flank=(name,k,y,v,w,turn=0)=>stain(name,V(k*2.79,y,v),V(0,0,k),w,turn)
    function stain(name,c,right,w,turn,part){
      const [,,pw,ph]=wall.prints[name],h=w*ph/pw,cs=cos(turn),sn=sin(turn),k=wall.count,out=right.clone().cross(V(0,1,0)).multiplyScalar(.006)
      wall.sheet(1,1,(i,j)=>{const x=(j-.5)*w,y=(i-.5)*h;return c.clone().add(out).addScaledVector(right,x*cs-y*sn).add(V(0,x*sn+y*cs,0))},[1,1,1],F.decal);wall.picture(name,k,part)
    }
    // Five fingers held on to the frame. Something else did the wall.
    front('hand0',2.66,1.46,.205,.185,.10);front('hand1',2.65,1.12,.205,.185,-.30);front('smear',2.66,.72,.205,.34,1.45);front('hand2',-2.66,1.60,.205,.185,-.18);front('drops',-2.65,.60,.205,.26)
    flank('claw',1,1.98,.95,.92,.34);flank('hand0',1,.74,1.25,.185,-.2);flank('smear',1,.60,2.35,1.25,.06);flank('hand1',1,.86,3.65,.185,-.8);flank('paw',1,.42,1.9,.10,.3)
    flank('claw',-1,.72,1.35,.80,-.30);flank('hand1',-1,1.78,.72,.185,.4);flank('smear',-1,.78,3.0,1.15,-.09);flank('hand2',-1,.98,4.2,.185,.9);flank('drops',-1,.40,2.1,.6)
  }

  // --- Meshes ---------------------------------------------------------------------------
  const map=printSheet({piece:world.piece?`KUS ${world.piece.index+1} Z ${world.trees.length}`:undefined});delete world.piece
  const stains=new T.DataTexture(ink,texels,texels);stains.magFilter=T.LinearFilter;stains.minFilter=T.LinearMipmapLinearFilter;stains.generateMipmaps=true;stains.needsUpdate=true
  uniforms.stains.value=stains;grid.needsUpdate=true
  const hook=new T.Vector4(world.hung?.x||0,world.hung?.y||0,world.hung?.z||0,.7),torch={value:.6},aim={value:eyes.map(e=>e.aim)};delete world.hung
  const things=R.relicMaterial(uniforms,map,{hook:{value:hook},torch}),glass=R.relicMaterial(uniforms,map,{aim},{EYES:eyes.length}),veil=films(uniforms,map,aim,torch,eyes.length),black=slime(uniforms)
  function mesh(g,m,parent=root,order=0){const o=new T.Mesh(g,m);o.matrixAutoUpdate=false;o.raycast=()=>{};o.renderOrder=order;parent.add(o);return o}
  const statics=[west,near,east].map(w=>mesh(w.geometry(),things))
  mesh(film.geometry(),veil,root,3).frustumCulled=false
  mesh(wall.geometry(),veil,E.gateway.root,3)
  const balls=new T.InstancedMesh(R.eyeball(),glass,eyes.length);eyes.forEach((e,i)=>balls.setMatrixAt(i,e.matrix));balls.frustumCulled=false;balls.matrixAutoUpdate=false;balls.raycast=()=>{};root.add(balls)
  {
    const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(goo.pos,3));q.setAttribute('home',new T.Float32BufferAttribute(goo.home,3));q.setAttribute('loose',new T.Float32BufferAttribute(goo.loose,1));q.setIndex(goo.index);q.computeVertexNormals();mesh(q,black)
  }
  const rod=new R.Relics();rod.clean(w=>{w.tube([V(0,0,0),V(.012,.42,.004),V(-.006,.80,.010),V(.010,1.18,0)],u=>.0115+.004*u,8,[.33,.25,.18],skin.wood,[1,5]);w.tube([V(-.002,.66,.008),V(.05,.75,.03),V(.075,.80,.05)],u=>.006-.003*u,5,[.33,.25,.18],skin.wood,[1,1])})
  const stick={mesh:mesh(rod.geometry(),things),t:-1,from:V(),at:V(),lean:new T.Quaternion()};stick.mesh.visible=false
  let speechless=0
  const up=V(0,1,0),way=V(),hold=new T.Quaternion(),size=V(1,1,1),{who,grip}=black.uniforms

  // The stick goes in. It does not come out again.
  function prod(p){
    const {player}=E,dx=player.x-p.x,dz=player.z-p.z,l=hypot(dx,dz)||1
    stick.at.set(p.x+dx/l*.22,surface(p.x+dx/l*.22,p.z+dz/l*.22)+.02,p.z+dz/l*.22)
    stick.lean.setFromUnitVectors(up,way.set(dx/l*.62,1,dz/l*.62).normalize());stick.t=0;stick.mesh.visible=true
    grip.value.set(stick.at.x,stick.at.y,stick.at.z,0);done.goo=1;speechless=1.5
    for(const [t,n] of [[.35,0],[3.4,2],[7,4]])E.after(t,()=>E.sound?.('slime',p,{offset:.8*n,duration:.8,near:1.8,gain:.8}))
  }
  function press(dt){
    const t=stick.t+=dt,deep=smooth(t,.1,.7),eaten=smooth(t,3.2,11)
    way.copy(up).applyQuaternion(stick.lean);stick.from.copy(stick.at).addScaledVector(way,mix(.42,-.06,deep)-1.25*eaten)
    hold.copy(stick.lean);stick.mesh.matrix.compose(stick.from,hold,size);stick.mesh.matrixWorldNeedsUpdate=true
    // If somebody is talking just now he says it a moment later.
    if(speechless&&t>speechless)speechless=t<12&&!E.solo('u02')?t+.4:0
    grip.value.w=smooth(t,.8,2.6)*(1-smooth(t,11,14))
    if(t>14){stick.t=-1;stick.mesh.visible=false}
  }

  const nearest={x:0,y:0,z:0}
  let time=0
  return {
    root,
    posts:{list,nearest(player){let best=30,i=-1;for(let k=0;k<list.length;k++){const d=hypot(list[k].x-player.x,list[k].z-player.z);if(d<best){best=d;i=k}}if(i<0)return null;nearest.x=list[i].x;nearest.y=list[i].y;nearest.z=list[i].z;return nearest}},
    step(player,dt){
      time+=dt
      const dusk=uniforms.dusk?.value??0,talk=E.humming||0
      torch.value=(.30+.70*dusk)*(.86+.14*sin(time*7.3)*sin(time*1.9)-.5*max(0,sin(time*.83+2)*sin(time*2.9))**14)
      for(let i=0;i<eyes.length;i++){
        const e=eyes[i],a=e.aim,dx=player.x-e.x,dz=player.z-e.z,d=hypot(dx,dz)
        let yaw=.35*sin(time*.11+e.beat),pitch=.28
        if(d<22){yaw=atan2(dx,dz)-e.out;yaw=atan2(sin(yaw),cos(yaw));yaw=abs(yaw)>2.2?a.x:yaw;pitch=clamp(atan2(e.y-player.y+.05,d),-.2,1.2)}
        // It is in no hurry. It never has to look for him.
        const by=yaw-a.x,go=.42*dt;if(abs(by)>.004)a.x+=clamp(by*dt*2.2,-go,go)
        a.y+=clamp((pitch-a.y)*dt*2,-go,go)
        const glow=.16+.62*dusk+.9*talk*(d<30?1:.4)+.05*sin(time*1.3+e.beat);a.z+=(glow-a.z)*min(1,dt*(talk?14:3))
      }
      const slow=hypot(player.x-who.value.x,player.z-who.value.z)>8?1:1-exp(-dt*1.5);who.value.x+=(player.x-who.value.x)*slow;who.value.z+=(player.z-who.value.z)*slow
      if(stick.t>=0)press(dt)
    },
    offer(player){
      const s=sin(player.yaw),c=cos(player.yaw);let best=null
      for(let i=0;i<offers.length;i++){
        const o=offers[i],dx=o.x-player.x,dz=o.z-player.z,d=hypot(dx,dz)
        if(d>o.reach||dx*s-dz*c<d*.72||o.again!==true&&!o.again())continue
        if(!best||d-.6<best.d){best=o;o.d=d-.6}
      }
      return best
    },
    warm(){return root},
    dispose(){
      root.traverse(o=>o.geometry?.dispose());for(const o of [things,glass,veil,black])o.dispose()
      map.dispose();stains.dispose();root.removeFromParent();for(const t of stems.keys())delete t.kept
    }
  }
}

// Everything that lies on something else and lets it show through: contact
// shade, the shine of a plastic sleeve, light on the snow, stains on concrete.
function films(uniforms,map,aim,torch,count){
  return new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1.5,polygonOffsetUnits:-2,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,defines:{EYES:count},
    uniforms:{...uniforms,prints:{value:map},lampPower:{value:1},texel:{value:.001},aim,torch},
    vertexShader:`
      attribute vec3 tint;attribute float kind;
      uniform vec3 aim[EYES];
      varying vec3 wp,N,dye;varying vec2 st;varying float made,awake;
      void main(){
        vec4 q=modelMatrix*vec4(position,1.);
        wp=q.xyz;dye=tint;st=uv;made=kind;N=mat3(modelMatrix)*normal;awake=1.;
        vec4 v=viewMatrix*q;
        if(floor(kind)==2.){awake=aim[int(normal.x+.5)].z;v.xy+=(uv-.5)*normal.y*2.;v.z+=.10;}
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`#define OWN_FACE
      vec3 ownFace=vec3(0.,1.,0.);
    `+lighting+surfaces+`
      uniform float torch;
      varying vec3 wp,N,dye;varying vec2 st;varying float made,awake;
      void main(){
        int kind=int(floor(made));
        float much=clamp((fract(made)-.05)/.9,0.,1.),far=distance(cameraPosition,wp),a=0.;
        vec3 c=vec3(0.),n=normalize(N),eye=normalize(cameraPosition-wp);
        vec4 ink=textureGrad(prints,st,dFdx(st),dFdy(st));
        if(dot(n,eye)<0.)n=-n;
        if(kind==0){
          vec2 e=smoothstep(vec2(0.),vec2(.24),min(st,1.-st));a=much*e.x*e.y*(1.-smoothstep(14.,30.,far));
        }else if(kind==1){
          n=relief(wp,n,.0045*noise2(wp.xy*17.+wp.zz*11.)+.0016*noise2(wp.xy*53.+wp.zz*31.));
          vec3 r=reflect(-eye,n);
          float rim=1.-max(0.,dot(n,eye)),e=1.-smoothstep(.0,.035,min(min(st.x,1.-st.x),min(st.y,1.-st.y)));
          c=mix(dayGround*.7,daySky,smoothstep(-.2,.5,r.y))*(.05+.50*rim*rim*rim+.16*e);
          c+=daySun*sunAt(wp,n)*pow(max(0.,dot(r,sunVector)),40.)*.7+lamp.w*vec3(.030)*pow(max(0.,dot(n,eye)),60.)*smoothstep(.86,.985,-dot(eye,lamp.xyz));
          a=.05+.10*e;
        }else if(kind==2){
          float r=length(st-.5)*2.;
          c=dye*awake*awake*(.34*exp(-r*r*9.)+.10*exp(-r*r*3.))*(1.-smoothstep(.7,1.,r));
        }else if(kind==3){
          float r=1.-clamp(st.y,0.,1.);
          c=dye*much*torch*r*r*(.55+.45*noise2(wp.xz*9.))*1.7;
        }else{
          float grain=noise2(wp.xy*61.+wp.zz*47.);
          a=ink.a*(.70+.30*smoothstep(.2,.7,grain));if(a<.004)discard;
          vec3 base=max(ink.rgb,vec3(.42,.045,.040))*(.85+.4*grain);
          c=lambert(base,n,sunAt(wp,n),1.,0.);
        }
        ownFace=n;
        c=kind==2?c*exp(-.0010*far*far):exposed(c,wp);
        if(kind==3)c=max(vec3(0.),c-exposed(vec3(0.),wp));
        if(kind==0)c=vec3(0.);
        gl_FragColor=vec4(pow(max(vec3(0.),c),vec3(2.2)),1.);
        #include <colorspace_fragment>
        gl_FragColor=vec4(gl_FragColor.rgb*(kind==1||kind==4?max(a,kind==1?.9:0.):1.),a);
      }`})
}

// Tar that breathes. It keeps away from whoever comes near, and closes around
// whatever is put into it.
function slime(uniforms){
  return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...uniforms,prints:{value:null},lampPower:{value:1},texel:{value:.001},who:{value:V(0,0,60)},grip:{value:new T.Vector4()}},
    vertexShader:`
      attribute vec3 home;attribute float loose;
      uniform vec3 who;uniform vec4 grip;uniform float time;
      varying vec3 wp,N;
      void main(){
        vec3 p=position;
        float calm=1.-min(1.,loose*4.),shy=smoothstep(2.05,.65,distance(p.xz,who.xz));
        p+=normal*calm*(.011*sin(time*.95+p.x*4.7+p.z*3.9)+.006*sin(time*1.7-p.x*8.+p.y*5.));
        p=mix(p,home,shy*.92);
        p.xz+=loose*.030*vec2(sin(time*.83+p.x*3.),cos(time*.67+p.z*3.));
        vec3 s=grip.xyz-p;
        float k=grip.w*exp(-dot(s.xz,s.xz)*24.)*calm;
        p.xz+=s.xz*k*.62;p.y+=k*.17*(1.+.15*sin(time*5.));
        wp=p;N=normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`#define OWN_FACE
      vec3 ownFace=vec3(0.,1.,0.);
    `+lighting+surfaces+`
      varying vec3 wp,N;
      void main(){
        vec3 n=normalize(N),eye=normalize(cameraPosition-wp),face=normalize(cross(dFdx(wp),dFdy(wp)));
        if(dot(face,eye)<0.)face=-face;
        if(dot(n,face)<0.)n=-n;
        n=normalize(mix(n,face,.18));
        float far=distance(cameraPosition,wp),close=1.-smoothstep(1.6,5.5,far);
        vec2 q=wp.xz+wp.y*vec2(.83,.55);
        float h=.013*noise2(q*3.7+vec2(time*.05,-time*.03))+.0016*noise2(q*13.-time*.07);
        // Bubbles rise, stretch and are gone.
        float skin=0.;
        for(int i=0;i<2;i++){
          vec2 g=q*(i==0?7.:15.)+float(i)*5.3,c=floor(g);
          float t=fract(time*(.07+.06*dice(c))+dice(c+3.3)),r=.30*smoothstep(0.,.75,t)*step(.55,dice(c+floor(time*.07)*0.+7.7)),l=length(fract(g)-.5);
          if(r>.02&&t<.96){float d=sqrt(max(0.,1.-l*l/(r*r)));h+=close*d*r*(i==0?.055:.028);skin=max(skin,smoothstep(.0,.25,d)*(1.-d)*close);}
        }
        n=relief(wp,n,h*(.35+.65*close));
        vec3 r=reflect(-eye,n);
        float rim=1.-max(0.,dot(n,eye)),sun=sunAt(wp,n),stem=smoothstep(.42,.62,noise2(vec2(atan(r.x,r.z)*5.1,2.)))*smoothstep(.75,.15,r.y);
        vec3 c=lambert(vec3(.017,.024,.016)+vec3(.030,.040,.018)*skin,n,sun,.9,.05);
        vec3 sky=mix(dayGround*.35,mix(daySky,dayAir,.35)*1.15,smoothstep(-.12,.55,r.y+.12*(noise2(r.xz*5.)-.5)))*(1.-.55*stem);
        // A film of oil: a little green, a little violet, never where one looks.
        vec3 oil=.5+.5*cos(6.283*(vec3(0.,.33,.62)+rim*1.6+.7*noise2(q*2.3+time*.02)));
        c+=sky*(.17+.80*rim*rim*rim)*mix(vec3(1.),oil,.28)+daySun*sun*2.2*pow(max(0.,dot(r,sunVector)),150.);
        c+=lamp.w*vec3(1.,.95,.84)*(.30*pow(max(0.,dot(n,eye)),130.)+.03*pow(max(0.,dot(n,eye)),9.))*smoothstep(.86,.985,-dot(eye,lamp.xyz));
        ownFace=n;
        gl_FragColor=vec4(pow(max(vec3(0.),exposed(c,wp)),vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`})
}
