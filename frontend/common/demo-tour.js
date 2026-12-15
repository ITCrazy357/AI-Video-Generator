const element=(tag,cls,text='')=>Object.assign(document.createElement(tag),{className:cls,textContent:text})
const clamp=(number,min,max)=>Math.max(min,Math.min(max,number))

export function createDemoTour({steps,trigger,prepare=()=>true,onClose=()=>{}}){
 const style=element('link','')
 style.rel='stylesheet';style.href=new URL('./demo-tour.css',import.meta.url)
 const ready=new Promise(resolve=>{style.onload=()=>resolve(true);style.onerror=()=>resolve(false)})
 document.head.append(style)
 const dialog=element('dialog','demo-tour')
 dialog.setAttribute('aria-labelledby','demo-tour-title')
 dialog.setAttribute('aria-describedby','demo-tour-description')
 const ring=element('div','demo-tour-ring'),card=element('section','demo-tour-card')
 ring.hidden=true;ring.setAttribute('aria-hidden','true')
 const count=element('span','demo-tour-count'),title=element('h2','',''),description=element('p','')
 title.id='demo-tour-title';title.tabIndex=-1;description.id='demo-tour-description'
 const actions=element('div','demo-tour-actions'),close=element('button','','Đóng'),prev=element('button','','Quay lại'),next=element('button','','Tiếp theo')
 actions.append(close,prev,next);card.append(count,title,description,actions);dialog.append(ring,card);document.body.append(dialog)
 let index=0,frame=0,target=null,canScroll=false,opener,originScroll

 function locate(){
  frame=0
  const found=typeof steps[index].target==='function'?steps[index].target():document.querySelector(steps[index].target)
  if(found!==target){if(target)observer.unobserve(target);target=found;if(target)observer.observe(target);canScroll=true}
  if(canScroll&&target?.getClientRects().length){
   target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});canScroll=false
  }
  const width=window.innerWidth,height=window.innerHeight,pad=12,gap=14
  const box=target?.getBoundingClientRect()
  const visible=box&&box.width&&box.height&&box.bottom>0&&box.top<height&&box.right>0&&box.left<width
  const {width:cardWidth,height:cardHeight}=card.getBoundingClientRect()
  let x=(width-cardWidth)/2,y=(height-cardHeight)/2
  dialog.toggleAttribute('data-spotlight',!!visible);ring.hidden=!visible
  if(visible){
   const left=clamp(box.left-6,4,width-4),right=clamp(box.right+6,4,width-4)
   const top=clamp(box.top-6,4,height-4),bottom=clamp(box.bottom+6,4,height-4)
   Object.assign(ring.style,{left:`${left}px`,top:`${top}px`,width:`${right-left}px`,height:`${bottom-top}px`})
   x=left
   if(bottom+gap+cardHeight<=height-pad)y=bottom+gap
   else if(top-gap-cardHeight>=pad)y=top-gap-cardHeight
   else if(right+gap+cardWidth<=width-pad){x=right+gap;y=top}
   else if(left-gap-cardWidth>=pad){x=left-gap-cardWidth;y=top}
   else y=top>(height-bottom)?pad:height-pad-cardHeight
  }
  card.style.left=`${clamp(x,pad,width-cardWidth-pad)}px`
  card.style.top=`${clamp(y,pad,height-cardHeight-pad)}px`
 }
 function layout(){if(dialog.open&&!frame)frame=requestAnimationFrame(locate)}
 const observer=new ResizeObserver(layout)
 const changes=new MutationObserver(records=>{if(records.some(record=>!dialog.contains(record.target)))layout()})
 async function show(step){
  if(!await ready)return
  if(!prepare(steps[step],step))return
  index=step;canScroll=true
  const {heading,body}=steps[index]
  count.textContent=`Bước ${index+1} / ${steps.length}`
  title.textContent=heading;description.textContent=body
  prev.disabled=index===0;next.textContent=index===steps.length-1?'Hoàn tất':'Tiếp theo'
  if(!dialog.open){
   opener=document.activeElement
   originScroll=window.scrollY
   dialog.showModal()
   changes.observe(document.body,{childList:true,subtree:true})
   observer.observe(card)
   window.addEventListener('resize',layout)
   window.addEventListener('scroll',layout,true)
  }
  locate();title.focus({preventScroll:true})
 }
 trigger.addEventListener('click',()=>show(0))
 close.onclick=()=>dialog.close()
 prev.onclick=()=>show(index-1)
 next.onclick=()=>index===steps.length-1?dialog.close():show(index+1)
 dialog.onclose=()=>{
  cancelAnimationFrame(frame);frame=0;target=null
  observer.disconnect();changes.disconnect()
  window.removeEventListener('resize',layout);window.removeEventListener('scroll',layout,true)
  onClose()
  const focus=opener instanceof HTMLElement&&opener!==document.body&&opener.isConnected?opener:trigger
  focus.focus({preventScroll:true})
  window.scrollTo({top:originScroll,behavior:'instant'})
 }
 return {show}
}
