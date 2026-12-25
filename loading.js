import {DefaultLoadingManager} from './vendor/three.module.min.js'

// How much of the forest is ready. The share comes from files that arrived and
// parts that were built, so the number never moves on its own.
const heavy={'vrstva.webp':3.1,'listovi.webp':2.9,'lide.bin':2.4,'ground-n.jpg':2.3,'pohyby.bin':2.3,'needles.webp':2,'needles-n.webp':2,
  'forest.hdr':1.9,'bark-n.webp':1.8,'hands.bin':1.8,'ground.jpg':1.7,'les.bin':1.7,'ridged-n.webp':1.5,'bark.webp':1.1,'trail-n.webp':1,
  'ridged.webp':1,'gloves-n.jpg':.9,'letorosty.webp':.8,'mech.webp':.8,'mobile-listovi.webp':.8}
export const weight=file=>heavy[file]??.35
// People and animals follow once the trees stand. Sounds and title pictures
// load on their own and the forest does not wait for them.
const crowd=/^(lide|pohyby|kour)/,aside=/\.mp3$|^(hlasy|reakce|klid|zima|policie|roboti)|^(mobile-)?(karel|snehulak|stromek|soumrak)/
export const share={forest:45,trees:62,crowd:80}

export function progress(people=17){
  const files=new Map()
  let base=0,shown=0,show=null
  const name=url=>String(url).split(/[?#]/)[0].split('/').pop()
  const sum=(test,ready)=>{let n=0;for(const [file,done] of files)if(test(file))n+=weight(file)*(ready?done:1);return n}
  const forest=file=>!crowd.test(file),company=file=>crowd.test(file)
  function draw(){
    if(!show)return
    const total=sum(forest)
    let now=Math.max(base,total?share.forest*sum(forest,true)/total:0)
    if(base>=share.trees)now=Math.max(now,share.trees+(share.crowd-share.trees)*Math.min(1,sum(company,true)/people))
    // A file that joins late must not take back what has been shown.
    now=Math.min(99,Math.floor(now))
    if(now>shown)show(shown=now)
  }
  return {
    start(file){file=name(file);if(!aside.test(file)&&!files.has(file))files.set(file,0)},
    end(file){file=name(file);if(files.has(file)){files.set(file,1);draw()}},
    // Servers report the compressed size or none, so compare with the known one.
    part(file,bytes){file=name(file);if(files.get(file)<1){files.set(file,Math.min(.95,bytes/1e6/weight(file)));draw()}},
    open(render){base=shown=0;show=render;show(0);draw()},
    close(done){if(done)show?.(100);show=null},
    reach(percent){base=Math.max(base,percent);draw()}
  }
}

const loading=progress()
export const {open,close,part}=loading
for(const [event,note] of [['itemStart','start'],['itemEnd','end']]){
  const original=DefaultLoadingManager[event]
  DefaultLoadingManager[event]=url=>{loading[note](url);original(url)}
}
// Let the browser draw the new number before the next long piece of work.
// Hidden tabs draw no frames, so do not wait for one there.
export function reach(percent){
  loading.reach(percent)
  return new Promise(resolve=>{
    if(document.hidden){setTimeout(resolve,0);return}
    const late=setTimeout(resolve,80)
    requestAnimationFrame(()=>{clearTimeout(late);setTimeout(resolve,0)})
  })
}
