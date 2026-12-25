// Fixed views for the title, taken in the game itself: camera pose, hour of
// the evening, the horizontal crop on tall screens, how white the air is, and
// where smoke or steam rises (centre, radius and drift in the picture, bottom
// left origin, and the distance in metres it begins at).
export const scenes = [
  {id:'karel', name:'Karel na baru', pose:[8.4,-8.2,1,.16,.08,1.3], hour:1010, crop:76, snow:.85,
    rise:[[.46,.87,.25,.36,.006,.03,24],[.24,.5,.07,.12,.008,.022,12],[.75,.72,.08,.12,.006,.02,24]]},
  {id:'snehulak', name:'Sněhulák s kýblem', pose:[2.4,-.2,1.15,-.08,.03,1.3], hour:30, crop:74, snow:1,
    rise:[[.67,.82,.2,.32,.005,.022,24]]},
  {id:'stromek', name:'Stromek pro babku', pose:[-22.3,9.3,1.2,.12,.12,1.35], hour:560, crop:72, snow:1, rise:[]},
  {id:'soumrak', name:'Za šera', pose:[-1.5,-9.5,1.2,.12,.15,1], hour:1330, crop:72, snow:.62,
    rise:[[.63,.82,.2,.34,.005,.026,24]]}
]

export function titleAsset(id,part){
  return part==='poster'?id+'.webp':id+'-'+part
}

// Draw without replacement. At the boundary, only exclude the last shot
// from the first draw so all four still appear in the next round.
export function nextScene(state,rand=Math.random){
  const ids=scenes.map(s=>s.id)
  const last=state?.last
  const unseen=Array.isArray(state?.remaining)?ids.filter(id=>id!==last&&state.remaining.includes(id)):[]
  const pool=unseen.length?unseen:ids
  const choices=pool.filter(id=>id!==last)
  const pick=choices[Math.floor(rand()*choices.length)]
  return {last:pick,remaining:pool.filter(id=>id!==pick)}
}
