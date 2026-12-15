export function comparison(popup,leftSources,rightSources){
 const element=(name,text)=>{const n=document.createElement(name);if(text)n.textContent=text;return n}
 const box=element('div');box.className='compare-vision'
 const line=()=>{const n=element('div');n.className='row';box.append(n);return n}
 const button=(row,text,fn)=>{const n=element('button',text);n.onclick=fn;row.append(n);return n}
 const pick=(row,opts,fn)=>{const n=element('select');for(const [key,text] of opts)n.add(new Option(text,key));n.onchange=()=>fn(n.value);row.append(n);return n}
 const range=(row,min,max,value,label)=>{
  const n=element('input');n.type='range';n.min=min;n.max=max;n.value=value;n.setAttribute('aria-label',label);row.append(n);return n
 }
 const find=(list,id)=>list.find(x=>x.id===id)
 let a,b,frame,stop=false,zoom=1,dx=0,dy=0,drag=null
 function set(which,src){
  if(!src)return
  const prior=which==='a'?a:b;prior?.pause?.();prior?.remove()
  const node=element(src.video?'video':'img');node.src='./'+src.path
  if(src.video){node.preload='auto';node.muted=true;node.playsInline=true;box.append(node)}
  if(which==='a')a=node;else b=node
 }
 const source=line()
 pick(source,leftSources.map(x=>[x.id,x.name]),id=>set('a',find(leftSources,id)))
 pick(source,rightSources.map(x=>[x.id,x.name]),id=>set('b',find(rightSources,id)))
 set('a',leftSources[0]);set('b',rightSources[0])
 const canvas=element('canvas');canvas.width=960;canvas.height=540;box.append(canvas)
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 const controls=line(),mode=pick(controls,[['side','Cạnh nhau'],['split','Vạch chia'],['overlay','Chồng ảnh'],['difference','Sai biệt'],['blink','Luân phiên']],()=>{})
 const ratio=range(controls,0,100,50,'Vị trí vạch hoặc độ mờ')
 const info=element('output');box.append(info)
 const clock=()=>('currentTime' in (a||{})?a.currentTime:'currentTime' in (b||{})?b.currentTime:0)
 const seek=t=>{for(const x of [a,b])if(x?.duration&&Number.isFinite(x.duration))x.currentTime=Math.max(0,Math.min(t,x.duration))}
 button(controls,'Phát / dừng',async()=>{
  const videos=[a,b].filter(x=>x?.play)
  if(videos.some(v=>!v.paused)){videos.forEach(v=>v.pause());return}
  seek(clock());await Promise.allSettled(videos.map(v=>v.play()))
 })
 const jumps=line()
 button(jumps,'−1 frame',()=>{a?.pause?.();b?.pause?.();seek(clock()-1/(leftSources[0]?.fps||24))})
 button(jumps,'+1 frame',()=>{a?.pause?.();b?.pause?.();seek(clock()+1/(leftSources[0]?.fps||24))})
 button(jumps,'Phóng to',()=>zoom=Math.min(5,zoom*1.25))
 button(jumps,'Thu nhỏ',()=>zoom=Math.max(.5,zoom/1.25))
 button(jumps,'Vừa khung',()=>{zoom=1;dx=dy=0})
 let sample=null
 function draw(v,x,y,w,h){
  const sw=v?.videoWidth||v?.naturalWidth,sh=v?.videoHeight||v?.naturalHeight
  if(!sw||!sh||v.readyState!==undefined&&v.readyState<2)return
  const k=Math.min(w/sw,h/sh)*zoom
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip()
  ctx.drawImage(v,x+(w-sw*k)/2+dx,y+(h-sh*k)/2+dy,sw*k,sh*k)
  ctx.restore()
 }
 function tick(t){
  if(stop)return
  const w=canvas.width,h=canvas.height
  const master=a?.play?a:b?.play?b:null
  if(master&&!master.paused&&a?.play&&b?.play&&a!==b&&b.duration){
   const delta=b.currentTime-a.currentTime
   if(Math.abs(delta)>.12&&a.currentTime<b.duration-.03)b.currentTime=a.currentTime
   else b.playbackRate=Math.max(.95,Math.min(1.05,1-delta*.5))
  }
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.fillStyle='#111318';ctx.fillRect(0,0,w,h)
  if(mode.value==='side'){draw(a,0,0,w/2,h);draw(b,w/2,0,w/2,h)}
  else if(mode.value==='blink')draw(t%1200<600?a:b,0,0,w,h)
  else{
   draw(a,0,0,w,h)
   ctx.save()
   if(mode.value==='split'){ctx.beginPath();ctx.rect(w*ratio.value/100,0,w,h);ctx.clip()}
   if(mode.value==='overlay')ctx.globalAlpha=ratio.value/100
   if(mode.value==='difference')ctx.globalCompositeOperation='difference'
   draw(b,0,0,w,h);ctx.restore()
  }
  const rgb=sample&&ctx.getImageData(sample.x,sample.y,1,1).data.slice(0,3)
  info.textContent=clock().toFixed(3)+' s'+(a?.play&&b?.play?' · Lệch '+Math.round(1000*Math.abs(a.currentTime-b.currentTime))+' ms':'')+
   (sample?' · Pixel preview '+sample.x+', '+sample.y+' · RGB '+[...rgb].join(', '):'')
  frame=requestAnimationFrame(tick)
 }
 canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)}
 canvas.onpointerup=()=>drag=null
 canvas.onpointermove=e=>{
  const bounds=canvas.getBoundingClientRect()
  sample={x:Math.max(0,Math.min(959,Math.floor((e.clientX-bounds.left)*960/bounds.width))),y:Math.max(0,Math.min(539,Math.floor((e.clientY-bounds.top)*540/bounds.height)))}
  if(drag){dx+=(e.clientX-drag.x)*960/bounds.width;dy+=(e.clientY-drag.y)*540/bounds.height;drag={x:e.clientX,y:e.clientY}}
 }
 popup.addEventListener('close',()=>{stop=true;cancelAnimationFrame(frame);a?.pause?.();b?.pause?.()},{once:true})
 frame=requestAnimationFrame(tick)
 return box
}
