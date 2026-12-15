import {find} from '../../shared/creative.mjs'
import {ratio,summary,timeline} from '../../shared/planning.mjs'
import {signature} from '../../shared/production.mjs'
export function download(name,blob){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob instanceof Blob?blob:new Blob([blob],{type:'text/plain;charset=utf-8'}));a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
export const png=c=>new Promise((ok,no)=>c.toBlob(x=>x?ok(x):no(Error('Không tạo được PNG.'))))
export const tc=(t,fps)=>[Math.floor(t/fps/3600),Math.floor(t/fps/60)%60,Math.floor(t/fps)%60,t%fps].map(x=>String(x).padStart(2,'0')).join(':')
export const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
const pictures=new Map(),thumbs=new Map()
async function picture(id,r){
 if(!r||r==='layout')return
 const k=id+'/'+r
 if(!pictures.has(k)){
  const img=new Image();img.src='./reference/'+k
  pictures.set(k,img.decode().then(()=>img).catch(()=>null))
  if(pictures.size>6)pictures.delete(pictures.keys().next().value)
 }
 return pictures.get(k)
}
function draw(g,img,x,y,w,h){
 const scale=Math.min(w/img.width,h/img.height)
 g.drawImage(img,x+(w-img.width*scale)/2,y+(h-img.height*scale)/2,img.width*scale,img.height*scale)
}
function arrow(g,x,y,angle,length,color){
 g.save();g.translate(x,y);g.rotate(angle*Math.PI/180);g.strokeStyle=color;g.lineWidth=3
 g.beginPath();g.moveTo(0,0);g.lineTo(length,0);g.lineTo(length-8,-6);g.moveTo(length,0);g.lineTo(length-8,6);g.stroke();g.restore()
}
function marker(g,r,prop){
 g.fillStyle='#18212a'
 if(prop){g.fillRect(-r*.34,-r*.38,r*.68,r*.76);g.strokeStyle='#fee3b2';g.strokeRect(-r*.34,-r*.38,r*.68,r*.76);return}
 g.beginPath();g.arc(0,-r*.29,r*.16,0,Math.PI*2);g.fill()
 g.beginPath();g.moveTo(-r*.25,r*.36);g.lineTo(-r*.19,-r*.07);g.quadraticCurveTo(0,-r*.2,r*.19,-r*.07);g.lineTo(r*.25,r*.36);g.fill()
}
function placeholder(g,w,h,s){
 const bg=g.createLinearGradient(0,0,w,h)
 const warm=s.camera.size.includes('Wide')||s.camera.size.includes('Establish')
 bg.addColorStop(0,warm?'#485869':'#2a5361');bg.addColorStop(1,warm?'#e7af75':'#8ba7a5')
 g.fillStyle=bg;g.fillRect(0,0,w,h)
 g.fillStyle='#10192342'
 for(let j=0;j<7;j++)g.fillRect(j*w/6,h*(.25+.18*Math.sin(j+2)),w/8,h)
 g.fillStyle='#14192380';g.fillRect(0,h*.71,w,h*.3)
 if(s.layout.layers.length)return
 const actors=s.assets.filter(a=>a.type==='character'||a.type==='prop').slice(0,5)
 actors.forEach((a,i)=>{
  g.save();g.translate(w*(i+1)/(actors.length+1),h*.56)
  marker(g,Math.min(w/actors.length,h)*(warm?.55:.94)*(a.type==='prop'?.45:1),a.type==='prop')
  g.restore()
 })
}
function caption(g,x,y,text,max,bg='#101113db',color='#fff'){
 g.font='600 19px Segoe UI, Arial';g.fillStyle=bg;g.fillRect(x,y-23,Math.min(g.measureText(text).width,max)+20,32)
 g.fillStyle=color;g.fillText(text,x+10,y,max)
}
export async function paint(c,id,s,{design=false,selected,frame='first',label='',subtitle='',mock=false}={}){
 const w=c.width,h=c.height,scale=Math.max(w,h)/960
 const temp=canvas(w,h),g=temp.getContext('2d'),layout=s.layout
 const ref=design?'layout':s[frame]||(!layout.layers.length&&!layout.background?s.refs[0]||s.assets.find(a=>a.image)?.image:'layout')
 const img=await picture(id,ref),background=await picture(id,layout.background)
 g.fillStyle='#0b0c0d';g.fillRect(0,0,w,h)
 if(img)draw(g,img,0,0,w,h)
 else{
  if(background)draw(g,background,0,0,w,h);else placeholder(g,w,h,s)
  for(const l of layout.layers){
   const r=l.scale*Math.min(w,h),x=l.x*w,y=l.y*h
   g.save();g.translate(x,y);g.rotate(l.angle*Math.PI/180)
   const image=await picture(id,l.image)
   if(image)draw(g,image,-r/2,-r/2,r,r);else marker(g,r,find(s.assets,l.asset)?.type==='prop')
   if(design&&selected===l.id){g.strokeStyle='#ffca82';g.lineWidth=3;g.strokeRect(-r/2,-r/2,r,r)}
   g.restore()
   if(l.look!=='')arrow(g,x,y-r*.25,+l.look,r*.37,'#ffe49d')
   if(l.move!=='')arrow(g,x,y+r*.35,+l.move,r*.52,'#89ffe4')
   g.save();g.scale(scale,scale);caption(g,Math.max(0,x/scale-42),y/scale+r/scale*.42,l.name,Math.min(w/scale*.5,220));g.restore()
  }
 }
 if(design){
  g.strokeStyle='#ffffff88';g.lineWidth=1
  if(layout.grid)for(const f of [1/3,2/3]){g.beginPath();g.moveTo(w*f,0);g.lineTo(w*f,h);g.moveTo(0,h*f);g.lineTo(w,h*f);g.stroke()}
  if(layout.safe){g.setLineDash([7,6]);g.strokeStyle='#ffdf94';g.strokeRect(w*.08,h*.77,w*.84,h*.15);g.setLineDash([])}
  if(s.camera.movement!=='Static')arrow(g,w*.5,h*.15,/Left|Out|Back/.test(s.camera.movement)?180:/Up/.test(s.camera.movement)?-90:/Down/.test(s.camera.movement)?90:0,w*.16,'#ffca82')
 }
 g.scale(scale,scale)
 const width=w/scale,height=h/scale
 caption(g,12,36,mock?'MOCK':img?'THAM CHIẾU':layout.layers.length||background?'PHÁC THẢO':'PLACEHOLDER',width-42,'#121315de','#ffca82')
 if(label)caption(g,12,height-18,label,width-44)
 if(subtitle)caption(g,12,height-60,subtitle,width-44)
 c.getContext('2d').drawImage(temp,0,0)
 return c
}
export function surface(d,px=960){
 const r=ratio(d.options.ratio)
 return canvas(Math.round(px*Math.min(1,r)),Math.round(px/Math.max(1,r)))
}
const lazy=new IntersectionObserver(entries=>{
 for(const e of entries)if(e.isIntersecting){lazy.unobserve(e.target);e.target.loadThumb()}
})
export function thumbnail(d,id,s){
 const c=surface(d,440)
 c.loadThumb=async()=>{
  const k=signature([id,s.id,s.layout,s.first,s.refs,s.assets,s.camera,d.options.ratio])
  if(thumbs.has(k))c.getContext('2d').drawImage(thumbs.get(k),0,0)
  else{await paint(c,id,s);thumbs.set(k,c);if(thumbs.size>48)thumbs.delete(thumbs.keys().next().value)}
 }
 lazy.observe(c);return c
}
export const resetThumbs=()=>lazy.disconnect()
export function csv(d){
 const rows=timeline(d)
 const esc=x=>{let v=String(x??'');if(/^[=+@\-\t\r]/.test(v))v="'"+v;return '"'+v.replaceAll('"','""')+'"'}
 return '\ufeff'+[['No','Shot ID','Scene','Title','In','Out','Frames','FPS','Generation frames','Trim In','Trim Out','Size','Angle','Movement','Lens','Action','Dialogue','Narration','Status'],...d.shots.map((s,i)=>{
  const t=rows[i],c=s.camera
  return [i+1,s.id,s.scene,s.title,tc(t.start,d.options.fps),tc(t.end,d.options.fps),s.frames,d.options.fps,t.generation,t.trimIn,t.trimOut,c.size,c.angle,c.movement,c.lens,s.action,s.dialogue,s.narration,s.status]
 })].map(x=>x.map(esc).join(',')).join('\r\n')
}
// Each JPEG is a page XObject. Byte offsets refer to the actual binary bytes.
async function assemblePDF(pages){
 const worker=new Worker(new URL('../local/storyboard/board-pdf.js',import.meta.url))
 try{
  return await new Promise((resolve,reject)=>{
   worker.onmessage=e=>resolve(e.data)
   worker.onerror=()=>reject(Error('Không thể ghép trang PDF.'))
   worker.postMessage(pages,pages.map(page=>page.buffer))
  })
 }finally{worker.terminate()}
}
export async function sheets(d,id,asPDF,progress){
 const pages=[],rows=timeline(d),fps=d.options.fps
 for(let i=0;i<d.shots.length;i+=6){
  const c=canvas(1684,1190),g=c.getContext('2d')
  g.fillStyle='#faf8f3';g.fillRect(0,0,1684,1190)
  function line(t,x,y,size,max,color='#17191b'){g.fillStyle=color;g.font='600 '+size+'px Segoe UI, Arial';g.fillText(t,x,y,max)}
  line('KHUNG HÌNH   /   STORYBOARD     •     '+d.title,56,62,32,1250)
  line('v'+d.version+'    /    '+fps+' FPS    /    '+d.options.ratio,1320,62,23,310)
  for(const [j,s] of d.shots.slice(i,i+6).entries()){
   const x=56+j%3*532,y=108+Math.floor(j/3)*502,t=rows[i+j]
   const img=await paint(surface(d),id,s)
   g.fillStyle='#14151a';g.fillRect(x,y,508,286)
   draw(g,img,x,y,508,286)
   line(String(i+j+1).padStart(3,'0')+'    '+s.title,x,y+326,25,496)
   line(tc(t.start,fps)+'    •    '+(s.frames/fps).toFixed(2)+' s    •    '+s.camera.size,x,y+360,20,498,'#765130')
   line(s.camera.angle+'   /   '+s.camera.movement+'   /   '+s.camera.lens,x,y+393,19,498)
   const words=s.action.split(/\s+/);let a=''
   while(words.length&&g.measureText(a+words[0]).width<492)a+=words.shift()+' '
   line(a,x,y+429,18,496);line(words.join(' ').slice(0,65),x,y+454,18,496)
  }
  line('PHÁC THẢO TIỀN KỲ      /      '+d.status,56,1144,20,1200)
  line((i/6+1)+'  /  '+Math.ceil(d.shots.length/6),1500,1144,21,120)
  if(asPDF)pages.push(new Uint8Array(await (await new Promise(ok=>c.toBlob(ok,'image/jpeg',.91))).arrayBuffer()))
  else download('Storyboard-'+(i/6+1)+'.png',await png(c))
  progress('Trang '+(i/6+1))
  await new Promise(r=>setTimeout(r,10))
 }
 if(asPDF)download('Storyboard.pdf',await assemblePDF(pages))
}
export async function movie(d,id,api,progress){
 const {token,width,height}=await api({op:'animatic',board:d.id,version:d.version})
 for(const [index,s] of d.shots.entries()){
  const img=await paint(canvas(width,height),id,s,{label:'ANIMATIC • XEM TRƯỚC   /   '+(index+1)+'   '+s.title,subtitle:s.dialogue||s.narration})
  const frame=img.toDataURL('image/jpeg',.92).split(',')[1]
  await api({op:'animatic',token,index,frame})
  progress('Chuẩn bị '+(index+1)+' / '+d.shots.length)
 }
 progress('FFmpeg đang dựng và kiểm tra…')
 return api({op:'animatic',token})
}
