import {icon} from './icons.js'
import {names} from './story.js'

// Subtitles, answers and tools of the Christmas expedition. Everything is
// plain text over the forest, the pictures stay in the forest itself.
const tints={stroj:'#8fe6ff',deda:'#ffd98a',houbar:'#c9e2a0',santa:'#ffb3a6',bezec:'#a9dcff',tomas:'#cfd6ff',klara:'#ffd0e4',pani:'#e3c8ff',hajny:'#bfe0c0',kluk:'#ffc9a0',babka:'#ff9f9f',vrana:'#9fc4ff',holub:'#b9d6f2'}
export const tools=[
  ['axe','X','axe','Sekera'],['ball','G','ball','Sněhová koule'],['shove','T','hand','Strčit'],['shout','F','shout','Zařvat'],['drink','V','flask','Slivovice'],
  ['fire','O','flame','Oheň'],['lamp','L','lamp','Čelovka'],['pee','Z','drop','Malá potřeba']
]
export function eveHud(forest,run){
  const root=document.createElement('div')
  root.id='eve'
  root.innerHTML=`
    <ul id="errands" aria-label="Úkoly"></ul>
    <div id="splat" aria-hidden="true"></div>
    <div id="stars" aria-hidden="true">${'<svg viewBox="-10 -10 20 20"><path d="M0-9 2.4-3 8.6-2.8 3.8 1.2 5.3 7.3 0 3.9-5.3 7.3-3.8 1.2-8.6-2.8-2.4-3Z"/></svg>'.repeat(5)}</div>
    <div id="words" aria-live="polite"><b></b><p></p></div>
    <article id="paper" hidden></article>
    <div id="veil" aria-hidden="true"><p></p></div>
    <div id="replies" role="group" aria-label="Odpověď" hidden></div>
    <div id="tools" role="toolbar" aria-label="Co umí Franta">${tools.map(([id,key,symbol,label])=>
      `<button data-tool="${id}" aria-label="${label}" title="${label} (${key})">${icon(symbol)}<kbd>${key}</kbd></button>`).join('')}</div>`
  forest.append(root)
  const $=q=>root.querySelector(q),words=$('#words'),replies=$('#replies'),errands=$('#errands'),veil=$('#veil'),paper=$('#paper')
  let options=null,last=''
  root.addEventListener('click',e=>{
    const tool=e.target.closest('[data-tool]'),answer=e.target.closest('[data-answer]')
    if(answer)answered(Number(answer.dataset.answer))
    else if(tool){run(tool.dataset.tool);tool.blur()}
    else if(e.target.closest('#paper'))paper.hidden=true
  })
  function flash(id){
    const n=$('#'+id)
    n.classList.remove('on');void n.offsetWidth;n.classList.add('on')
    if(id==='splat')n.style.setProperty('--turn',Math.random()*360+'deg')
  }
  function answered(i){
    if(!options||!options.labels[i])return false
    const {done}=options
    choose(null);done(i)
    return true
  }
  function choose(labels,done){
    options=labels&&{labels,done}
    replies.hidden=!labels
    replies.innerHTML=labels?labels.map((l,i)=>`<button data-answer="${i}"><kbd>${i+1}</kbd><span>${l}</span></button>`).join(''):''
  }
  return {
    root,choose,answered,
    get asking(){return !!options},
    // A snowball in the face, a rolling pin on the head.
    splat(){flash('splat')},stars(){flash('stars')},
    // Everything goes dark, sometimes with a few words in the dark.
    veil(on,text=[],seconds=1.4){
      veil.style.transitionDuration=seconds+'s';veil.classList.toggle('on',!!on)
      if(on)veil.firstElementChild.innerHTML=[].concat(text).map(t=>'<span>'+t+'</span>').join('')
    },
    // Something written in the snow, on a tree or in a diary.
    get reading(){return !paper.hidden},
    read(note){
      paper.hidden=!note
      if(note)paper.innerHTML=(note.title?'<h3>'+note.title+'</h3>':'')+[].concat(note.text).map(t=>'<p>'+t+'</p>').join('')
    },
    below(on){root.classList.toggle('below',on)},
    say(who,text){
      words.classList.toggle('on',!!text)
      if(!text)return
      words.firstElementChild.textContent=names[who]||''
      words.firstElementChild.style.color=tints[who]||'#fff'
      words.lastElementChild.textContent=text
    },
    errands(list){
      const html=list.map(({symbol,text,done,main})=>`<li class="${main?'main':done?'done':''}">${icon(done?'check':symbol)}<span>${text}</span></li>`).join('')
      if(html!==last)errands.innerHTML=last=html
    },
    active(id,on){root.querySelector(`[data-tool="${id}"]`)?.classList.toggle('active',!!on)},
    remove(){root.remove()}
  }
}
