import {scenes,nextScene,titleAsset} from './title-scenes.js'
import {mobile,texturePath,setTitlePoster} from './mobile.js'
import {random} from './ecology.js'
import * as T from './vendor/three.module.min.js'

// The camera never moves. Keep the photographed forest at its full 4K
// resolution and add only what a photograph lacks: snow and rising smoke.
const screen=`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`
const picture=`
  varying vec2 v;
  uniform sampler2D plate,depthMap;
  uniform vec2 crop,span;
  uniform float seconds,weight,windStrength;
  uniform vec4 place[RISING];
  uniform vec3 drift[RISING];
  void main(){
    vec2 uv=crop+v*span;
    // Explicit gradients keep the outlines of the branches free of seams.
    vec2 dx=dFdx(uv),dy=dFdy(uv);
    vec3 rgb=textureGrad(plate,uv,dx,dy).rgb;
    float far=texture2D(depthMap,uv).r*40.;
    for(int i=0;i<RISING;i++){
      vec2 q=(uv-place[i].xy)/place[i].zw;
      float amount=(1.-smoothstep(.35,1.,length(q)))*smoothstep(drift[i].z,drift[i].z+2.,far);
      if(amount<=0.)continue;
      // Two copies slide upwards half a turn apart. Each one jumps back to
      // the start while it is invisible.
      vec2 way=drift[i].xy*(1.+vec2(.8,0.)*windStrength);
      way.x+=.35*drift[i].y*sin(uv.y*21.-seconds*.5+float(i)*2.);
      float a=fract(seconds*.09+float(i)*.37),b=fract(a+.5);
      vec2 first=uv-way*(a-.5)*amount,second=uv-way*(b-.5)*amount;
      // A branch in front stays where it is and is never smeared.
      if(texture2D(depthMap,first).r*40.<drift[i].z)first=uv;
      if(texture2D(depthMap,second).r*40.<drift[i].z)second=uv;
      rgb=mix(textureGrad(plate,first,dx,dy).rgb,textureGrad(plate,second,dx,dy).rgb,abs(2.*a-1.));
    }
    gl_FragColor=vec4(rgb,weight);
  }`

// Flakes live in the picture itself: place across it and distance in metres.
const falling=`
  uniform float seconds,windStrength,height;
  uniform vec2 crop,span;
  attribute vec2 seed;
  varying float distanceZ,blur;
  varying vec2 spot;
  void main(){
    float z=position.z,phase=seed.x*6.283;
    float t=seconds*(.75+.5*seed.y)/z;
    // Gusts are carried by the changing phase, never by a jump in place.
    vec2 p=position.xy+vec2(.115*t+.018/z*sin(seconds*(.7+seed.y)+phase),-.43*t);
    p.x+=windStrength*.05/z;
    spot=vec2(fract(p.x)*1.1-.05,fract(p.y)*1.1-.05);
    distanceZ=z;
    float r=height*.0098*(.6+.8*seed.y)/z;
    blur=smoothstep(2.4,.8,z);
    gl_PointSize=clamp(r*(1.+1.4*blur),height*.0022,height*.04)/span.y;
    gl_Position=vec4((spot-crop)/span*2.-1.,0.,1.);
  }`
const flake=`
  uniform sampler2D depthMap;
  uniform float weight,snow;
  varying float distanceZ,blur;
  varying vec2 spot;
  void main(){
    if(distanceZ>texture2D(depthMap,spot).r*40.)discard;
    float r=length(gl_PointCoord-.5)*2.;
    float a=(1.-smoothstep(mix(.35,.05,blur),1.,r))*mix(.95,.42,blur)*(1.-.35*smoothstep(4.,14.,distanceZ));
    gl_FragColor=vec4(vec3(.97,.98,1.)*mix(.72,1.,snow),a*weight*mix(.7,1.,snow));
  }`
function snowfall(){
  const rnd=random(2412),points=[],seeds=[]
  for(let i=0;i<900;i++){
    points.push(rnd(),rnd(),.8+13*rnd()**1.25)
    seeds.push(rnd(),rnd())
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setAttribute('seed',new T.Float32BufferAttribute(seeds,2))
  return geometry
}

const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve))

function createTitle(canvas){
  const images=new T.ImageBitmapLoader().setOptions({imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'})
  const textures=new Map(),views=new Map()
  let disposed=false,compiling
  async function readTexture(name,path){
    const tex=new T.Texture(await images.loadAsync(path))
    tex.needsUpdate=true
    if(name.endsWith('hloubka.webp')){
      tex.generateMipmaps=false
      tex.minFilter=tex.magFilter=T.NearestFilter
    }
    return tex
  }
  function texture(name,compact){
    const path=texturePath(name,compact)
    if(!textures.has(path))textures.set(path,readTexture(name,path).catch(error=>{
      textures.delete(path)
      throw error
    }))
    return textures.get(path)
  }
  async function maps(id,compact){
    const [plate,depthMap]=await Promise.all(['poster','hloubka.webp'].map(part=>texture(titleAsset(id,part),compact)))
    return {plate,depthMap}
  }
  const renderer=new T.WebGLRenderer({canvas,powerPreference:'low-power',depth:false})
  renderer.autoClear=false
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const plane=new T.PlaneGeometry(2,2),flakes=snowfall()
  const maxWidth=mobile?1536:3840
  function resize(){
    const ratio=Math.min(devicePixelRatio,maxWidth/innerWidth,2160/innerHeight)
    const w=Math.ceil(innerWidth*ratio),h=Math.ceil(innerHeight*ratio)
    if(w!==canvas.width||h!==canvas.height)renderer.setSize(w,h,false)
  }
  function prepare(shot,{plate,depthMap}){
    const rise=shot.rise.length?shot.rise:[[0,0,.001,.001,0,0,99]]
    const uniforms={
      plate:{value:plate},depthMap:{value:depthMap},seconds:{value:0},windStrength:{value:0},weight:{value:1},
      snow:{value:shot.snow},height:{value:1},crop:{value:new T.Vector2()},span:{value:new T.Vector2()},
      place:{value:rise.map(r=>new T.Vector4(...r))},drift:{value:rise.map(r=>new T.Vector3(...r.slice(4)))}
    }
    const common={uniforms,transparent:true,depthWrite:false,depthTest:false}
    const scene=new T.Scene()
    scene.add(new T.Mesh(plane,new T.ShaderMaterial({...common,vertexShader:screen,fragmentShader:picture,defines:{RISING:rise.length}})))
    scene.add(new T.Points(flakes,new T.ShaderMaterial({...common,vertexShader:falling,fragmentShader:flake})))
    for(const child of scene.children)child.frustumCulled=false
    scene.children[1].renderOrder=1
    return {
      draw(seconds,weight,gust=0){
        uniforms.windStrength.value=gust
        uniforms.seconds.value=seconds
        uniforms.weight.value=weight
        uniforms.height.value=canvas.height
        // Match the cover crop of the initial poster, including portrait screens.
        const ratio=canvas.width/canvas.height*9/16
        const span=uniforms.span.value.set(Math.min(1,ratio),Math.min(1,1/ratio))
        uniforms.crop.value.set((1-span.x)*shot.crop/100,(1-span.y)*.5)
        renderer.render(scene,camera)
      },
      // Compile ahead of time. Never write the upcoming view to the visible
      // canvas during the current shot.
      async warm(assets){
        compiling=renderer.compileAsync(scene,camera)
        await Promise.all([compiling,upload(assets)])
      },
      sharpen(maps){
        // Only the first desktop shot used these compact GPU textures.
        for(const key of ['plate','depthMap']){
          uniforms[key].value.dispose()
          uniforms[key].value=maps[key]
        }
      },
      dispose(){for(const child of scene.children)child.material.dispose()}
    }
  }
  // Decode off the main thread and spread uploads over several frames.
  const uploaded=new WeakSet()
  let uploads=Promise.resolve()
  function upload(maps){
    // The desktop upgrade and the next shot can finish together.
    const task=uploads.then(async()=>{
      for(const tex of Object.values(maps)){
        if(disposed)return
        if(uploaded.has(tex))continue
        renderer.initTexture(tex)
        uploaded.add(tex)
        tex.image.close()
        await nextFrame()
      }
    })
    uploads=task.catch(()=>{})
    return task
  }
  async function load(id,opening=false){
    if(views.has(id))return views.get(id)
    const shot=scenes.find(s=>s.id===id)
    const assets=await maps(id,opening||mobile)
    if(disposed)return
    const view=prepare(shot,assets)
    try{await view.warm(assets)}
    catch(error){view.dispose();throw error}
    if(disposed){view.dispose();return}
    views.set(id,view)
    return view
  }
  async function sharpen(id){
    if(mobile)return
    const full=await maps(id,false)
    await upload(full)
    if(!disposed)views.get(id).sharpen(full)
  }
  async function dispose(){
    disposed=true
    images.abort()
    for(const pending of textures.values())pending.then(tex=>{
      tex.dispose()
      tex.image.close()
    },()=>{})
    // Three polls the program handles until compileAsync settles.
    await compiling?.catch(()=>{})
    for(const view of views.values())view.dispose()
    for(const resource of [plane,flakes,renderer])resource.dispose()
    renderer.forceContextLoss()
  }
  return {resize,load,sharpen,dispose}
}

const hold=12,fade=3
export function livingTitle(layer,load,store,onReady,create=createTitle){
  if(!layer)return {enter(){},frame(){},showPoster(){}}
  const poster=layer.parentElement.querySelector('#poster')
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  let state,canvas,live,current,incoming,next,failed=false,previous=0,elapsed=0,age=0
  function ready(){
    onReady?.()
    onReady=null
  }
  function select(selection){
    state=selection
    store('title',state)
    layer.dataset.scene=state.last
  }
  function showPoster(image=poster){
    setTitlePoster(image,state.last,path=>T.DefaultLoadingManager.resolveURL(path),failed)
  }
  function enter(selection=nextScene(load('title',state))){
    stop()
    failed=false
    select(selection)
    showPoster()
  }
  function start(){
    const surface=document.createElement('canvas')
    canvas=surface
    layer.append(surface)
    surface.addEventListener('webglcontextlost',fallback)
    live=create(surface)
    live.load(state.last,true).then(view=>{
      if(canvas===surface)current=view
    }).catch(error=>{if(canvas===surface)fallback(error)})
  }
  function queueNext(){
    const surface=canvas
    incoming=nextScene(state)
    live.load(incoming.last).then(view=>{
      if(canvas===surface)next=view
    }).catch(error=>{
      if(canvas!==surface)return
      // Keep playing the current shot. Retry only after another hold.
      console.warn('Další pohled do lesa se nepodařilo načíst.',error)
      incoming=null
      elapsed=0
    })
  }
  function stop(){
    layer.classList.remove('ready')
    canvas?.removeEventListener('webglcontextlost',fallback)
    canvas?.remove()
    live?.dispose()
    canvas=live=current=incoming=next=null
    previous=elapsed=age=0
  }
  function fallback(error){
    failed=true
    stop()
    showPoster()
    ready()
    console.warn('Úvodní obrazovka použije snímek lesa.',error)
  }
  function frame(now,visible,paused,gust){
    if(!visible||reduce.matches){
      if(visible&&reduce.matches)ready()
      if(canvas){
        stop()
        if(visible)showPoster()
      }
      return
    }
    if(paused||document.hidden||failed){previous=0;return}
    if(!canvas){
      try{start()}catch(error){fallback(error)}
    }
    if(!current||(previous&&now-previous<1000/30-1))return
    const dt=previous?Math.min(.2,(now-previous)/1000):0
    elapsed+=dt
    age+=dt
    previous=now
    try{
      live.resize()
      current.draw(age,1,gust)
      if(!layer.classList.contains('ready')){
        layer.classList.add('ready')
        const active=live
        active.sharpen(state.last).catch(error=>{
          if(live===active)console.warn('Úvodní obrazovka zůstane v nižším rozlišení.',error)
        })
        queueNext()
        ready()
      }
      if(elapsed<hold)return
      if(!incoming)queueNext()
      if(!next){elapsed=hold;return}
      const t=Math.min(1,(elapsed-hold)/fade)
      next.draw(elapsed-hold,t*t*(3-2*t),gust)
      if(t>=.5&&state!==incoming)select(incoming)
      if(t===1){
        current=next
        incoming=next=null
        age=elapsed-hold
        elapsed=0
        queueNext()
      }
    }catch(error){fallback(error)}
  }
  return {enter,frame,showPoster}
}
