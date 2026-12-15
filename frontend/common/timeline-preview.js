import {end,ordered,lengthOf,timestamp} from '../../shared/timeline-model.mjs'
import {audioPlan,dbGain,duckValue,envelopeValue,rate,secondsAt,unitsAt} from '../../shared/audio-model.mjs'
import {subtitleTracks} from '../../shared/subtitle-model.mjs'

export class TimelinePreview {
 constructor(ui,onFrame,{primeVideo=false}={}){
  Object.assign(this,{ui,onFrame,primeVideo,nodes:new Map(),frame:0,playing:false})
 }
 configure(doc,assets){
  this.doc=doc;this.assets=assets;this.frames=lengthOf(doc)
  this.visible=doc.tracks.filter(t=>!t.hidden).map(t=>({...t,clips:ordered(t)}))
  this.plan=audioPlan(doc,assets)
  this.sound=new Map(this.plan.clips.map(c=>[c.id,c]))
  this.ui.monitor.style.aspectRatio=doc.width+'/'+doc.height
  this.seek(Math.min(this.frame,this.frames))
 }
 get total(){return this.frames||0}
 pauseMedia(){
  for(const {media} of this.nodes.values())media.pause?.()
 }
 waitForMedia(){
  if(!this.primeVideo){this.pauseMedia();return}
  for(const {media,active} of this.nodes.values()){
   if(active&&media instanceof HTMLVideoElement&&media.readyState<2&&!media.error){
    media.muted=true
    if(media.paused)void media.play().catch(()=>{})
   }else media.pause?.()
  }
 }
 pause(){
  this.playing=false;cancelAnimationFrame(this.animation)
  this.pauseMedia();this.baseWall=null
  this.ui.play.textContent='Phát'
 }
 position(frame,update=true){
  this.frame=Math.max(0,Math.min(this.total,Math.floor(frame)))
  this.ui.clock.textContent=timestamp(this.frame,this.doc.fps)
  this.ui.total.textContent='/ '+timestamp(this.total,this.doc.fps)
  if(update)this.onFrame(this.frame)
 }
 status(value){
  this.ui.clock.dataset.buffering=String(value)
  this.ui.clock.title=value?'Đang nạp hình và âm thanh':''
 }
 seek(frame,update=true){
  if(!this.doc)return
  this.pauseMedia()
  this.position(frame,update)
  this.baseWall=null
  this.seekStart=performance.now()
  this.ui.clock.removeAttribute('data-seek-ready-ms')
  const token=this.seekToken=(this.seekToken||0)+1
  const ready=()=>{
   if(token!==this.seekToken||this.playing)return
   const ok=this.paint(this.frame,true)
   this.status(!ok)
   if(ok)this.ui.clock.dataset.seekReadyMs=String(Math.round(performance.now()-this.seekStart))
   else if(performance.now()-this.seekStart<10000)requestAnimationFrame(ready)
  }
  ready()
 }
 frameStep(frames){this.pause();this.seek(this.frame+frames)}
 toggle(){
  if(this.playing){this.pause();return}
  if(!this.total)return
  this.editView()
  if(this.frame>=this.total)this.seek(0)
  try{
   if(globalThis.AudioContext){
    this.context??=new AudioContext()
    void this.context.resume().catch(()=>{})
   }
  }catch{}
  this.playing=true
  this.baseWall=null
  this.ui.play.textContent='Tạm dừng'
  const tick=time=>{
   if(!this.playing)return
   const next=this.baseWall===null?this.frame:Math.min(this.total,this.baseFrame+Math.floor((time-this.baseWall)/1000/secondsAt(this.doc,1)))
   const ready=this.paint(next,this.baseWall===null)
   this.status(!ready)
   if(!ready){this.waitForMedia();this.baseWall=null;this.position(next)}
   else{
    if(this.baseWall===null){this.baseWall=time;this.baseFrame=next}
    this.position(next)
    for(const n of this.nodes.values())if(n.active&&n.media instanceof HTMLMediaElement&&n.media.paused&&!n.media.error){
     n.media.play().catch(()=>{})
    }
   }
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
  v.src='./'+path;v.hidden=false;this.ui.editPreview.hidden=false
  v.play().catch(()=>{})
 }
 layersAt(frame){
  const result=[],captionTracks=subtitleTracks(this.doc,this.doc.subtitle?.language)
  for(const t of this.visible){
   if(t.kind==='subtitle'&&!captionTracks.some(x=>x.id===t.id))continue
   for(const c of t.clips){
    if(c.start>frame)break
    if(frame<end(c))result.push({clip:c,track:t})
   }
  }
  return result
 }
 dispose(n){
  n.media.pause?.();n.media.remove()
  n.source?.disconnect();n.gain?.disconnect();n.pan?.disconnect()
  if(n.media instanceof HTMLMediaElement){n.media.removeAttribute('src');n.media.load()}
 }
 node(c,asset){
  let n=this.nodes.get(c.id)
  if(n?.path===asset.path)return n
  if(n)this.dispose(n)
  const media=document.createElement(c.kind==='image'?'img':c.kind==='audio'?'audio':'video')
  media.className='layer';media.hidden=true
  if(media instanceof HTMLMediaElement){media.preload='auto';media.playsInline=true;media.muted=true}
  else media.alt=c.label||asset.label
  media.src='./'+asset.path
  this.ui.layers.append(media)
  n={media,path:asset.path,active:false}
  this.nodes.set(c.id,n)
  return n
 }
 mix(n,row,now){
  const {media}=n
  if(!row){media.muted=true;return}
  const offset=now-row.start
  const fade=Math.max(0,Math.min(1,row.fadeIn?offset/row.fadeIn:1,row.fadeOut?(row.end-now)/row.fadeOut:1))
  const duck=['music','ambient'].includes(row.role)?duckValue(this.plan,now):1
  const gain=row.volume*fade*envelopeValue(row.automation,offset)*dbGain(this.plan.master.gainDb)*duck
  media.muted=false
  if(this.context&&this.context.state==='running'){
   if(!n.gain){
    n.source=this.context.createMediaElementSource(media)
    n.gain=this.context.createGain();n.pan=this.context.createStereoPanner()
    n.source.connect(n.gain).connect(n.pan).connect(this.context.destination)
   }
   media.volume=1
   n.gain.gain.setTargetAtTime(gain,this.context.currentTime,.012)
   n.pan.pan.setTargetAtTime(row.pan,this.context.currentTime,.012)
  }else media.volume=Math.min(1,gain)
 }
 place(n,target,strict,playing){
  const m=n.media
  if(m.error)return true
  if(m.readyState<1)return false
  if(Number.isFinite(m.duration))target=Math.min(target,Math.max(0,m.duration-.001))
  const tolerance=strict?secondsAt(this.doc,.6):.17
  if(!m.seeking&&Math.abs(m.currentTime-target)>tolerance){
   m.currentTime=target
   return !strict&&playing&&m.readyState>=2
  }
  return m.readyState>=2&&!m.seeking
 }
 paint(frame,strict=false){
  const captions=[],active=new Set(),keep=new Set()
  const now=unitsAt(this.doc,frame)
  let missing=false,z=0,ready=true
  for(const item of this.layersAt(frame)){
   const c=item.clip,offset=frame-c.start,asset=this.assets.get(c.source),row=this.sound.get(c.id)
   if(c.kind==='subtitle'){captions.push(c.text);continue}
   if(c.kind==='placeholder'||!asset){missing=true;continue}
   if(c.kind==='audio'&&!row)continue
   const n=this.node(c,asset),m=n.media
   active.add(c.id);keep.add(c.id);n.active=true
   m.hidden=false;m.style.zIndex=String(z++)
   const fadeIn=Math.max(c.transition,c.fadeIn)
   const a=Math.min(1,fadeIn?offset/fadeIn:1,c.fadeOut?(c.length-offset)/c.fadeOut:1)
   m.style.opacity=String(c.opacity*a);m.style.objectFit=c.fit==='crop'?'cover':'contain'
   if(m instanceof HTMLMediaElement){
    this.mix(n,row,now)
    m.playbackRate=row?.speed||1
    let target=secondsAt(this.doc,c.trim+offset)
    if(c.kind==='audio'){
     const since=(now-row.start)*row.speed/rate,source=row.sourceStart/rate
     const loop=Math.max(.001,(asset.samples48?asset.samples48/rate:asset.seconds)-source)
     target=source+(row.loop?since%loop:since)
    }
    if(!this.place(n,target,strict,this.playing&&!m.paused))ready=false
    if(m.error)missing=true
   }else if(!m.complete)ready=false
  }
  const upcoming=[]
  for(const t of this.visible)for(const c of t.clips){
   if(c.start>frame+2*this.doc.fps)break
   if(c.start>frame&&['video','audio','image'].includes(c.kind)&&(c.kind!=='audio'||this.sound.has(c.id)))upcoming.push(c)
  }
  for(const c of upcoming.sort((a,b)=>a.start-b.start).slice(0,2)){
   const asset=this.assets.get(c.source)
   if(asset){this.node(c,asset);keep.add(c.id)}
  }
  for(const [id,n] of this.nodes)if(!active.has(id)){
   n.active=false;n.media.hidden=true;n.media.pause?.()
   if(!keep.has(id)){this.dispose(n);this.nodes.delete(id)}
  }
  this.ui.caption.textContent=captions.join('\n')
  const style=this.doc.subtitle
  this.ui.caption.style.fontSize=style?({small:'2.8cqw',normal:'3.5cqw',large:'4.3cqw'})[style.size]:''
  this.ui.caption.style.top=style?.position==='top'?style.safe+'%':''
  this.ui.caption.style.bottom=style?.position==='bottom'?style.safe+'%':style?.position==='top'?'auto':''
  this.ui.placeholder.hidden=!missing
  return ready
 }
}

