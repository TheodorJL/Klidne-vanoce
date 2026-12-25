// Words that cannot be said right now. Somebody else is talking, or the
// recording is still being decoded. They wait here instead of getting lost.
export function later({free,ready,load,play,now,most=4,patience=2.5}){
  const list=[]
  return {
    get busy(){return list.length>0},
    list,
    add(item,front=false){
      if(!item.id||list.some(i=>i.id===item.id)||!front&&list.length>=most)return false
      load(item.id);item={...item,wait:0,until:now()+(item.keep||60)}
      if(front)list.unshift(item);else list.push(item)
      return true
    },
    // One line at a time, and only once the last word has faded.
    step(dt){
      while(list.length&&(now()>list[0].until||list[0].still&&!list[0].still()))list.shift()
      const item=list[0]
      if(!item||!free())return
      item.wait+=dt
      if(!ready(item.id)&&item.wait<patience){load(item.id);return}
      list.shift();play(item)
    },
    clear(){list.length=0}
  }
}
// What is left of a talk that somebody broke off. A line that was mostly heard
// is not repeated. Whoever was on his knees has to begin again (null).
const finished={kneel:'kiss',collapse:'treat'}
export function remainder({steps,line,asking,acted=[]}){
  for(const act in finished)if(acted.includes(act)&&!acted.includes(finished[act]))return null
  const rest=[...(line&&line.left>line.total*.35?[line.id]:[]),...(asking?[asking]:[]),...steps]
  return rest.some(s=>typeof s==='string'||s.choose||s.line)?rest:[]
}
// A step of a talk is a line, a line said in a special way ({line}), a choice
// or something to do. Every line has to be decoded before its turn.
export const lineOf=step=>typeof step==='string'?step:step.line
export const linesOf=steps=>steps.flatMap(s=>s.choose?s.choose.flatMap(o=>linesOf(o.talk)):lineOf(s)||[])
