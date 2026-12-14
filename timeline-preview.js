import {end,ordered,lengthOf,timestamp} from './timeline-model.mjs'

export class TimelinePreview {
 constructor(ui,onFrame){
  this.ui=ui
  this.onFrame=onFrame
  this.nodes=new Map()
  this.frame=0
  this.playing=false
 }
 configure(doc,assets){
  this.doc=doc;this.assets=assets;this.frames=lengthOf(doc)
  this.visible=doc.tracks.filter(t=>!t.hidden).map(t=>({...t,clips:ordered(t)}))
  this.ui.monitor.style.aspectRatio=doc.width+'/'+doc.height
  this.seek(Math.min(this.frame,lengthOf(doc)))
 }
 get total(){return this.frames||0}
 pause(){
  this.playing=false;cancelAnimationFrame(this.animation)
  for(const n of this.nodes.values())n.media.pause?.()
  this.ui.play.textContent='Phát'
 }
 seek(frame,update=true){
  if(!this.doc)return
  this.frame=Math.max(0,Math.min(this.total,Math.floor(frame)))
  this.paint()
  this.ui.clock.textContent=timestamp(this.frame,this.doc.fps)
  this.ui.total.textContent='/ '+timestamp(this.total,this.doc.fps)
  if(update)this.onFrame(this.frame)
 }
 frameStep(frames){this.pause();this.seek(this.frame+frames)}
 toggle(){
  if(this.playing){this.pause();return}
  if(!this.total)return
  this.editView()
  if(this.frame>=this.total)this.seek(0)
  const start=performance.now()-this.frame*1000/this.doc.fps
  this.playing=true;this.ui.play.textContent='Tạm dừng'
  const tick=time=>{
   if(!this.playing)return
   const frame=Math.floor((time-start)*this.doc.fps/1000)
   if(frame!==this.frame)this.seek(frame)
   if(this.frame>=this.total)this.pause()
   else this.animation=requestAnimationFrame(tick)
  }
  this.animation=requestAnimationFrame(tick)
 }
 editView(){
  const v=this.ui.rendered
  if(!v.hidden){v.pause();v.hidden=true;v.removeAttribute('src');v.load()}
  this.ui.editPreview.hidden=true
 }
 playOutput(path){
  this.pause()
  const v=this.ui.rendered
  v.src='/'+path;v.hidden=false;this.ui.editPreview.hidden=false
  v.play().catch(()=>{})
 }
 layersAt(frame){
  const result=[]
  for(const t of this.visible){
   for(const c of t.clips){
    if(c.start>frame)break
    if(frame<end(c))result.push({clip:c,track:t})
   }
  }
  return result
 }
 node(item,asset){
  const c=item.clip
  let existing=this.nodes.get(c.id)
  if(existing?.path===asset.path)return existing
  if(existing){existing.media.pause?.();existing.media.remove()}
  const element=document.createElement(c.kind==='image'?'img':c.kind==='audio'?'audio':'video')
  element.className='layer';element.src='/'+asset.path
  if(element instanceof HTMLMediaElement){element.preload='auto';element.playsInline=true}
  else element.alt=c.label||asset.label
  this.ui.layers.append(element)
  existing={media:element,path:asset.path}
  this.nodes.set(c.id,existing)
  return existing
 }
 paint(){
  const captions=[],active=new Set()
  let missing=false,z=0
  for(const x of this.layersAt(this.frame)){
   const c=x.clip,offset=this.frame-c.start,asset=this.assets.get(c.source)
   if(c.kind==='subtitle'){captions.push(c.text);continue}
   if(!asset){missing=true;continue}
   const {media}=this.node(x,asset)
   active.add(c.id);media.style.zIndex=String(z++)
   const fadeIn=Math.max(c.transition,c.fadeIn)
   const alpha=Math.min(1,fadeIn?offset/fadeIn:1,c.fadeOut?(c.length-offset)/c.fadeOut:1)
   media.style.opacity=String(c.opacity*alpha);media.style.objectFit=c.fit==='crop'?'cover':'contain'
   if(media instanceof HTMLMediaElement){
    media.muted=c.muted||x.track.muted||!asset.audio
    media.volume=Math.max(0,Math.min(1,c.volume*alpha))
    const t=(c.trim+offset)/this.doc.fps
    const place=()=>{
     const tolerance=this.playing ? .18 : .50/this.doc.fps
     if(Math.abs(media.currentTime-t)>tolerance)media.currentTime=t
     if(this.playing&&media.paused)media.play().catch(()=>{})
     if(!this.playing&&!media.paused)media.pause()
    }
    if(media.readyState)place()
    else media.onloadedmetadata=place
   }
  }
  for(const [id,n] of this.nodes)if(!active.has(id)){
   n.media.pause?.();n.media.remove()
   this.nodes.delete(id)
  }
  this.ui.caption.textContent=captions.join('\n')
  this.ui.placeholder.hidden=!missing
 }
}
