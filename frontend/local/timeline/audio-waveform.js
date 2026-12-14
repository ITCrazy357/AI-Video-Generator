import {secondsAt,clipMix} from '../../../shared/audio-model.mjs'

export class Waveforms {
 constructor(request){
  Object.assign(this,{request,cache:new Map(),waiting:[],active:0})
  this.observer=new IntersectionObserver(rows=>{
   for(const entry of rows)if(entry.isIntersecting){
    this.observer.unobserve(entry.target)
    entry.target.waveRequest?.()
   }
  },{root:document.querySelector('#timelineScroll'),rootMargin:'0px 100px'})
 }
 get(source,start,duration,bins){
  const key=[source.id,source.sha,start,duration,bins].join(':')
  if(!this.cache.has(key)){
   const pending=new Promise((resolve,reject)=>{
    this.waiting.push({source,start,duration,bins,resolve,reject})
    this.next()
   }).catch(e=>{this.cache.delete(key);throw e})
   this.cache.set(key,pending)
   if(this.cache.size>160)this.cache.delete(this.cache.keys().next().value)
  }
  return this.cache.get(key)
 }
 next(){
  while(this.active<2&&this.waiting.length){
   const {source,start,duration,bins,resolve,reject}=this.waiting.shift()
   this.active++
   this.request({source:source.id,start,duration,bins}).then(resolve,reject).finally(()=>{this.active--;this.next()})
  }
 }
 show(el,source,start,duration,bins=120){
  const clock=performance.now()
  this.get(source,start,duration,bins).then(data=>{
   if(!el.isConnected)return
   const canvas=el
   canvas.width=bins;canvas.height=40
   const ctx=canvas.getContext('2d')
   ctx.clearRect(0,0,bins,40)
   ctx.fillStyle=getComputedStyle(el).color
   data.values.forEach((v,i)=>{const h=Math.max(1,v*38);ctx.fillRect(i,20-h/2,1,h)})
   el.dataset.waveMs=String(Math.round(performance.now()-clock))
  }).catch(e=>{el.title=e.message})
 }
 reset(){this.observer.disconnect()}
 clip(parent,doc,c,source){
  if(!source?.audio)return
  const el=document.createElement('canvas')
  el.className='clip-wave';el.setAttribute('aria-hidden','true')
  parent.append(el)
  const a=secondsAt(doc,c.trim),length=secondsAt(doc,c.length)*clipMix(c).speed
  const available=(source.samples48?source.samples48/48000:source.seconds)-a
  if(available<=0)return
  el.waveRequest=()=>this.show(el,source,a,Math.min(300,length,available),96)
  this.observer.observe(el)
 }
}
