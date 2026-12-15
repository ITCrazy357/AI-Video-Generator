import {clip,end,locate,track,uid} from '../../../shared/timeline-model.mjs'
import {baseMix,clipMix,cueFields,floorFrame,mixerOf,roles,textStamp,voiceRoles} from '../../../shared/audio-model.mjs'
import {exportSubtitles,parseCues,subtitleWarnings} from '../../../shared/subtitle-model.mjs'
import {notify} from '../../common/ai-ui.js'
import {Waveforms} from './audio-waveform.js'

function node(tag,text='',...children){
 const el=document.createElement(tag)
 if(text)el.textContent=text
 el.append(...children.filter(Boolean))
 return el
}
const row=(...children)=>Object.assign(node('div','',...children),{className:'audio-row'})
const grid=(...children)=>Object.assign(node('div','',...children),{className:'audio-grid'})
const field=(name,control)=>{control.setAttribute('aria-label',name);return node('label',name,control)}
const input=(type,value,options={})=>Object.assign(document.createElement('input'),{type,...(type==='checkbox'?{checked:value}:{value}),...options})
const select=(choices,value)=>Object.assign(node('select','',...choices.map(([a,b])=>new Option(b,a))),{value})
const area=(value,rows=3)=>Object.assign(document.createElement('textarea'),{value,rows})
const checked=(name,value)=>field(name,input('checkbox',value))
const number=(value,min,max,step=1)=>input('number',value,{min,max,step,required:true})
const language=lang=>select([['vi','Tiếng Việt'],['en','English'],['ja','日本語'],['ko','한국어'],['zh','中文'],['fr','Français'],['es','Español'],...(!['vi','en','ja','ko','zh','fr','es'].includes(lang)&&lang?[[lang,lang]]:[])],lang)
const listOf=(root,id)=>root.querySelector('#'+id)
const approvals={draft:'Nháp',reviewed:'Đã xem',approved:'Đã duyệt',rejected:'Từ chối'}
const origins={recorded:'Thu âm',imported:'Nhập tệp',local:'Windows Speech',mock:'Tín hiệu MOCK'}

export class AudioWorkspace {
 constructor(host,hooks){
  Object.assign(this,{host,hooks,tab:'voice',cue:null,lang:'vi',pick:null,filter:'',cap:null})
  this.wave=new Waveforms(args=>this.api('waveform',args))
  this.tabs=[['voice','Lời thoại & take'],['mixer','Bộ trộn'],['caption','Phụ đề'],['export','Xuất & bàn giao']]
  this.toggle=document.querySelector('#audioToggle')
  this.toggle.onclick=()=>{this.open(this.host.hidden);if(!this.host.hidden)this.host.scrollIntoView({block:'nearest'})}
  window.addEventListener('pagehide',()=>this.captureStop())
 }
 get doc(){return this.hooks.state().doc}
 api(op,values={}){return this.hooks.api(op,values,'audio')}
 button(label,action,cls=''){
  const b=Object.assign(node('button',label),{type:'button',className:cls})
  b.onclick=async()=>{
   b.disabled=true
   try{await action()}catch(e){if(e.access)notify(e.access,label);else this.hooks.notice(e.message)}
   finally{b.disabled=false}
  }
  return b
 }
 form(content,save){
  const submit=node('button','Lưu thay đổi');submit.className='accent'
  const f=node('form','',content,submit)
  f.onsubmit=e=>{e.preventDefault();try{save()}catch(err){this.hooks.notice(err.message)}}
  return f
 }
 open(value){
  this.host.hidden=!value
  this.toggle.setAttribute('aria-expanded',String(value))
  if(value){
   this.draw()
   if(!this.cap)this.api('capabilities').then(c=>{this.cap=c;if(!this.capture&&!this.host.hidden&&this.tab==='voice'&&!document.activeElement?.matches('#audioWorkspace input,#audioWorkspace textarea,#audioWorkspace select'))this.draw()})
    .catch(e=>this.hooks.notice(e.message))
  }else {this.captureStop();this.stopAudition();this.host.replaceChildren()}
 }
 stopAudition(){for(const player of this.host.querySelectorAll('audio'))player.pause()}
 draw(){
  if(this.host.hidden)return
  this.captureStop();this.stopAudition()
  if(!this.doc){this.host.replaceChildren(node('p','Tạo bản dựng để làm việc với âm thanh.'));return}
  this.host.replaceChildren(row(node('h2','Âm thanh & Phụ đề'),...this.tabs.map(([id,label])=>{
   const b=this.button(label,()=>{if(id!==this.tab)this.captureStop();this.tab=id;this.draw()},id===this.tab?'accent':'')
   b.setAttribute('aria-pressed',String(id===this.tab));return b
  }),this.button('Đóng',()=>this.open(false))),this[this.tab]())
 }
 snapshot(){
  return {sequence:this.hooks.state().sequence,revision:this.hooks.state().rev}
 }
 change(fn){this.hooks.modify(fn)}
 saveCue(id,fn){this.change(d=>fn(d.voiceCues.find(c=>c.id===id),d))}
 addCue(){
  const {frame}=this.hooks.state()
  const cue=cueFields({frame:Math.min(frame,Math.max(0,Math.floor(7200*this.doc.fps)-1)),frames:Math.max(1,Math.min(Math.round(this.doc.fps*3),Math.round(7200*this.doc.fps)-frame)),lang:this.lang})
  this.cue=cue.id
  this.change(d=>(d.voiceCues??=[]).push(cue))
 }
 async suggest(){
  await this.hooks.flush()
  const {cues}=await this.api('suggest',{...this.snapshot(),lang:this.lang})
  if(!cues.length)throw Error('Bản dựng chưa có câu từ storyboard đã duyệt.')
  const kept=new Set((this.doc.voiceCues||[]).map(c=>c.id))
  this.change(d=>(d.voiceCues??=[]).push(...cues.filter(c=>!kept.has(c.id)).slice(0,500-(d.voiceCues?.length||0))))
  this.hooks.notice('Đã thêm gợi ý mới với mốc ước lượng.')
 }
 voice(){
  const filter=Object.assign(input('search',this.filter,{placeholder:'Tìm lời hoặc người nói'}),{onchange:e=>{this.filter=e.target.value;this.draw()}})
  const lang=language(this.lang);lang.onchange=()=>{this.lang=lang.value;this.draw()}
  const cues=this.doc.voiceCues||[],cue=cues.find(c=>c.id===this.cue)
  const list=node('div','',...cues.filter(c=>(c.speaker+' '+c.text).toLowerCase().includes(this.filter.toLowerCase())).map(c=>{
   const take=c.takes.find(x=>x.id===c.take),badge=c.timing==='estimated'?' · Ước lượng':''
   const title=c.frame+'f · '+c.speaker+' · '+(c.text.slice(0,62)||'Câu mới')+badge+(take?' · '+approvals[take.approval]:'')
   return this.button(title,()=>{this.captureStop();this.cue=c.id;this.hooks.seek(c.frame);this.draw()},c.id===this.cue?'accent':'')
  }))
  list.className='audio-list'
  const aside=node('section','',row(this.button('＋ Câu thoại',()=>this.addCue()),this.button('Gợi ý từ storyboard',()=>this.suggest())),row(filter,field('Ngôn ngữ câu mới',lang)),list)
  return grid(aside,cue?this.cueEditor(cue):node('p','Chọn một câu để sửa, thu âm hoặc nghe take.'))
 }
 cueEditor(c){
  const text=area(c.text),caption=area(c.caption),speaker=input('text',c.speaker,{maxLength:100,required:true})
  const notes=area(c.notes,2),emotion=input('text',c.emotion,{maxLength:100})
  const role=select(voiceRoles.map(r=>[r,roles[r]]),c.role),lang=language(c.lang)
  const frame=number(c.frame,0,500000),frames=number(c.frames,1,500000),pause=number(c.pauseMs,0,30000)
  const matches=(this.cap?.voices||[]).filter(v=>v.lang.split('-')[0].toLowerCase()===c.lang.split('-')[0].toLowerCase())
  const voice=select([['','Chọn giọng Windows'],...matches.map(v=>[v.name,v.name])],matches.some(v=>v.name===c.voice)?c.voice:'')
  const f=this.form(node('div','',row(field('Người nói',speaker),field('Vai',role),field('Ngôn ngữ',lang)),
   field('Lời đọc',text),field('Phụ đề riêng',caption),row(field('Sắc thái',emotion),field('Nghỉ sau câu (ms)',pause)),
   field('Ghi chú',notes),row(field('Vào (frame)',frame),field('Độ dài (frame)',frames),field('Giọng Windows',voice))),()=>{
   this.saveCue(c.id,x=>Object.assign(x,{speaker:speaker.value,role:role.value,lang:lang.value,text:text.value,caption:caption.value,
    emotion:emotion.value,notes:notes.value,pauseMs:+pause.value,frame:+frame.value,frames:+frames.value,voice:voice.value,timing:'manual'}))
  })
  const speed=number(0,-5,5)
  const voiceAction=mode=>async()=>{
   await this.hooks.flush()
   const media=await this.api('voice',{...this.snapshot(),cue:c.id,mode,voice:voice.value,speed:+speed.value,confirmMock:mode==='mock'})
   this.addTake(c,media,mode)
  }
  const skip=node('span',matches.length?'':'Chưa có giọng Windows phù hợp ngôn ngữ. Có thể thu âm hoặc nhập take.')
  const local=this.button('Tạo take Windows',voiceAction('local'));local.disabled=!matches.length
  const split=this.button('Tách tại đầu phát',()=>this.splitCue(c))
  const merge=this.button('Gộp với câu kế tiếp',()=>this.mergeCue(c))
  const takeEdit=this.takeEditor(c)
  return node('section','',node('h3',c.speaker),f,
   row(split,merge,this.button('Xóa câu',()=>this.deleteCue(c))),
   row(field('Tốc độ đọc Windows',speed),local,this.official?null:this.button('Tạo tín hiệu MOCK',voiceAction('mock')),skip),takeEdit)
 }
 splitCue(c){
  const offset=this.hooks.state().frame-c.frame
  if(offset<=0||offset>=c.frames)throw Error('Đặt đầu phát bên trong câu.')
  if(c.takes.some(t=>t.locked))throw Error('Mở khóa take trước khi tách câu.')
  const ratio=offset/c.frames
  const cut=value=>{const words=value.split(/\s+/);const at=Math.round(words.length*ratio);return [words.slice(0,at).join(' '),words.slice(at).join(' ')]}
  const [a,b]=cut(c.text),[ca,cb]=cut(c.caption)
  this.saveCue(c.id,(x,d)=>{
   d.voiceCues.push(cueFields({...x,id:uid(),text:b,caption:cb,frame:x.frame+offset,frames:x.frames-offset,takes:[],take:null,timing:'manual'}))
   Object.assign(x,{text:a,caption:ca,frames:offset,timing:'manual'})
  })
 }
 mergeCue(c){
  const next=[...this.doc.voiceCues].sort((a,b)=>a.frame-b.frame).find(x=>x.frame>c.frame&&x.role===c.role&&x.lang===c.lang)
  if(!next)throw Error('Không có câu kế tiếp cùng vai và ngôn ngữ.')
  if([c,next].some(x=>x.takes.some(t=>t.locked)))throw Error('Mở khóa take trước khi gộp câu.')
  this.saveCue(c.id,(x,d)=>{
   for(const t of d.tracks)for(const cl of t.clips)if(cl.cue===next.id){
    if(t.locked)throw Error('Có liên kết trên track đang khóa.')
    cl.cue=x.id
   }
   Object.assign(x,{text:[x.text,next.text].filter(Boolean).join(' '),caption:[x.caption,next.caption].filter(Boolean).join('\n'),
    frames:Math.max(x.frame+x.frames,next.frame+next.frames)-x.frame,takes:[...x.takes,...next.takes],timing:'manual'})
   d.voiceCues=d.voiceCues.filter(y=>y.id!==next.id)
  })
 }
 deleteCue(c){
  if(c.takes.some(t=>t.locked))throw Error('Mở khóa take trước khi xóa câu.')
  this.saveCue(c.id,(x,d)=>{
   for(const t of d.tracks)for(const item of t.clips)if(item.cue===x.id){
    if(t.locked)throw Error('Có liên kết trên track đang khóa.')
    delete item.cue;delete item.cueStamp
   }
   d.voiceCues=d.voiceCues.filter(y=>y.id!==x.id)
   this.cue=null
  })
 }
 async upload(blob,name,recorded=false,stream=0){
  const response=await fetch('./audio-upload/'+this.hooks.state().project,{method:'POST',body:blob,
   headers:{'Content-Type':'application/octet-stream','X-File-Name':encodeURIComponent(name),'X-Voice-Recorded':recorded?'1':'0','X-Audio-Stream':String(stream)}})
  const data=await response.json()
  if(!response.ok)throw Error(data.error)
  this.hooks.setLibrary([data]);return data
 }
 addTake(c,asset,source=asset.origin||'imported'){
  this.hooks.setLibrary([asset])
  const frames=floorFrame(this.doc,asset.samples48??Math.round(asset.seconds*48000))
  if(!frames)throw Error('Take ngắn hơn một frame.')
  const id=uid();this.pick=id
  this.saveCue(c.id,x=>{
   x.takes.push({id,media:asset.id,label:asset.label.slice(0,120),source,stamp:asset.stamp??textStamp(x.text),
    approval:'draft',locked:false,in:0,frames,created:new Date().toISOString()})
  })
 }
 takeEditor(c){
  const source=select([['','Chọn audio trong Media'],...[...this.hooks.media.values()].filter(a=>a.kind==='audio').map(a=>[a.id,a.label])],'')
  const file=input('file','',{accept:'audio/*,.webm,.m4a,.aac'})
  const take=select([['','Chọn take để nghe'],...c.takes.map(t=>[t.id,t.label+' · '+approvals[t.approval]+(t.locked?' · Khóa':'')])],
   c.takes.some(t=>t.id===this.pick)?this.pick:c.take||'')
  take.onchange=()=>{this.captureStop();this.pick=take.value;this.draw()}
  const use=c.takes.find(t=>t.id===take.value)
  const content=node('section','',node('h4','Thu âm và phiên bản take'),
   row(field('Tệp thoại',file),this.button('Nhập thành take',async()=>{if(!file.files.length)throw Error('Chọn tệp thoại.');this.addTake(c,await this.upload(file.files[0],file.files[0].name))})),
   row(field('Audio có sẵn',source),this.button('Thêm take',()=>{const a=this.hooks.media.get(source.value);if(!a)throw Error('Chọn audio.');this.addTake(c,a)})),
   this.recorder(c),field('Phiên bản',take),use?this.takeDetails(c,use):null)
  return content
 }
 takeDetails(c,u){
  const player=Object.assign(document.createElement('audio'),{controls:true,preload:'none'})
  const audition=t=>()=>{const a=this.hooks.media.get(t.media);if(!a)throw Error('Take thiếu media.');this.hooks.pause();player.src='./'+a.path;return player.play()}
  const compare=select([['','Chọn take B'],...c.takes.filter(t=>t.id!==u.id).map(t=>[t.id,t.label])],'')
  const approval=select([['draft','Nháp'],['reviewed','Đã xem'],['approved','Duyệt take'],['rejected','Từ chối']],u.approval)
  const trim=number(u.in,0,u.in+u.frames-1),duration=number(u.frames,1,u.in+u.frames)
  const speed=number(1,.75,1.35,.01)
  const fit=node('p',u.frames>c.frames?'Take '+u.frames+'f vượt mốc '+c.frames+'f. Chỉnh vào/ra, tốc độ hoặc độ dài câu trước khi đặt.':u.frames+'f · '+origins[u.source])
  const outdated=u.stamp!==textStamp(c.text)?node('p','Văn bản đã đổi sau khi tạo take. Phiên bản được giữ để đối chiếu.'):null
  return node('div','',fit,outdated,player,row(this.button('Nghe A',audition(u)),field('Take B',compare),this.button('Nghe B',()=>{
   const b=c.takes.find(t=>t.id===compare.value);if(b)return audition(b)()
  })),
  row(field('Duyệt take',approval),field('Vào nguồn (frame)',trim),field('Độ dài take (frame)',duration),
   this.button('Lưu take',()=>this.saveCue(c.id,x=>{
    const t=x.takes.find(z=>z.id===u.id);if(t.locked)throw Error('Mở khóa take trước khi sửa.')
    const a=this.hooks.media.get(t.media),max=floorFrame(this.doc,a?.samples48??Math.round(a?.seconds*48000))
    if(!max||+trim.value<0||+duration.value<1||+trim.value+ +duration.value>max)throw Error('Trim take vượt nguồn.')
    Object.assign(t,{approval:approval.value,in:+trim.value,frames:+duration.value})
   })),this.button(u.locked?'Mở khóa take':'Khóa take',()=>this.saveCue(c.id,x=>{x.takes.find(t=>t.id===u.id).locked=!u.locked}))),
  row(field('Tốc độ đặt (giữ cao độ)',speed),this.button('Đặt take lên Timeline',()=>this.placeTake(c,u,+speed.value),'accent')))
 }
 placeTake(c,u,speed){
  if(!Number.isFinite(speed)||speed<.75||speed>1.35)throw Error('Tốc độ từ 0,75 đến 1,35.')
  const frames=Math.floor(u.frames/speed+1e-9)
  if(frames<1||frames>c.frames)throw Error('Take chưa vừa mốc câu. Chỉnh trim, tốc độ hoặc độ dài câu.')
  this.saveCue(c.id,(x,d)=>{
   const previous=x.takes.find(t=>t.id===x.take)
   if(previous?.locked&&previous.id!==u.id)throw Error('Mở khóa take đang dùng trước khi thay.')
   const current=d.tracks.flatMap(t=>t.clips.filter(k=>k.kind==='audio'&&k.cue===x.id).map(k=>({track:t,clip:k})))
   if(current.some(k=>k.track.locked))throw Error('Clip take đang ở track khóa.')
   for(const k of current)k.track.clips=k.track.clips.filter(z=>z.id!==k.clip.id)
   let t=d.tracks.find(t=>t.kind==='audio'&&t.language===x.lang&&t.mixer?.role===x.role&&!t.locked)
   if(!t){t=track('audio',roles[x.role]+' · '+x.lang);t.mixer={...mixerOf(t),role:x.role};t.language=x.lang;d.tracks.push(t)}
   t.clips.push(clip('audio',x.frame,frames,{source:u.media,trim:u.in,label:x.speaker,cue:x.id,cueStamp:u.stamp,
    mix:{...clipMix({}),speed,anchor:x.picture?'picture':'time',picture:x.picture}}))
   x.take=u.id
  })
 }
 recorder(c){
  const label=node('output','Micro đang tắt'),level=node('meter');level.min=0;level.max=1
  const player=Object.assign(document.createElement('audio'),{controls:true,hidden:true})
  let blob=null,href=null
  const clear=()=>{if(href)URL.revokeObjectURL(href);href=null;player.hidden=true;blob=null}
  const cancel=this.button('Hủy / thu lại',()=>{this.captureStop();clear();label.value='Micro đang tắt'})
  const stop=this.button('Dừng thu',()=>{
   const session=this.capture
   if(session?.recorder?.state==='recording')session.recorder.stop()
  })
  const start=this.button('Bật micro và thu',async()=>{
   this.captureStop();clear();this.hooks.pause()
   if(!navigator.mediaDevices?.getUserMedia||!globalThis.MediaRecorder)throw Error('Trình duyệt thiếu chức năng thu. Dùng nhập take.')
   const session={cancelled:false,dispose:clear};this.capture=session
   try{
    const stream=await navigator.mediaDevices.getUserMedia({audio:true})
    session.stream=stream
    if(session.cancelled){stream.getTracks().forEach(t=>t.stop());return}
    const ac=new AudioContext();session.context=ac
    const meter=ac.createAnalyser();ac.createMediaStreamSource(stream).connect(meter)
    const view=new Uint8Array(meter.fftSize)
    const vu=()=>{if(session.cancelled)return;meter.getByteTimeDomainData(view);level.value=view.reduce((a,b)=>Math.max(a,Math.abs(b-128)),0)/128;session.animation=requestAnimationFrame(vu)}
    vu()
    for(let n=3;n>0;n--){label.value='Bắt đầu sau '+n+'…';await new Promise(r=>setTimeout(r,1000));if(session.cancelled)return}
    const mr=new MediaRecorder(stream);session.recorder=mr
    const chunks=[]
    mr.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
    mr.onstop=()=>{
     stream.getTracks().forEach(t=>t.stop());void ac.close().catch(()=>{});cancelAnimationFrame(session.animation);clearTimeout(session.limit);level.value=0
     if(session.cancelled)return
     blob=new Blob(chunks,{type:mr.mimeType});href=URL.createObjectURL(blob);player.src=href;player.hidden=false;label.value='Đã thu. Nghe lại rồi lưu take.'
    }
    mr.start();label.value='Đang thu âm';session.limit=setTimeout(()=>{if(mr.state==='recording')mr.stop()},300000)
   }catch(e){this.captureStop();label.value='Micro chưa cấp quyền hoặc không khả dụng. Có thể nhập take.';throw Error(label.value)}
  })
  return node('div','',row(start,stop,cancel,level,label),player,this.button('Lưu bản thu thành take',async()=>{
   if(!blob?.size)throw Error('Chưa có bản thu.')
   const name='Take-'+Date.now()+(blob.type.includes('ogg')?'.ogg':blob.type.includes('mp4')?'.m4a':'.webm')
   const a=await this.upload(blob,name,true);this.captureStop();this.addTake(c,a,'recorded')
  }))
 }
 captureStop(){
  const s=this.capture
  if(!s)return
  this.capture=null;s.cancelled=true
  if(s.recorder?.state==='recording')s.recorder.stop()
  s.stream?.getTracks().forEach(t=>t.stop());void s.context?.close().catch(()=>{})
  cancelAnimationFrame(s.animation);clearTimeout(s.limit);s.dispose?.()
 }

 assetTools(){
  const entries=[...this.hooks.media.values()].filter(a=>a.audio)
  const source=select([['','Chọn nguồn để nghe hoặc đo'],...entries.map(a=>[a.id,a.label])],'')
  const file=input('file','',{accept:'audio/*,video/*,.mkv,.aac,.m4a'})
  const stream=number(0,0,15)
  const chart=Object.assign(node('canvas'),{className:'audio-wave-large'})
  const result=node('output')
  const pick=()=>{const a=this.hooks.media.get(source.value);if(!a)throw Error('Chọn nguồn audio.');return a}
  source.onchange=()=>{if(source.value){const a=pick();this.wave.show(chart,a,0,Math.min(300,a.seconds),320)}}
  return node('section','',node('h3','Nguồn âm thanh'),
   row(field('Tệp audio hoặc video',file),field('Luồng audio (từ 0)',stream),this.button('Nhập âm thanh',async()=>{
    if(!file.files.length)throw Error('Chọn tệp.')
    const a=await this.upload(file.files[0],file.files[0].name,false,+stream.value)
    this.draw();this.hooks.notice('Đã nhập '+a.label+' · '+(a.streams?.length||1)+' luồng.')
   })),
   row(field('Nguồn',source),this.button('Đo LUFS / dBTP',async()=>{
    const a=await this.api('inspect',{source:pick().id})
    result.value=(a.loudness?.lufs??'Không đo được')+' LUFS · '+(a.loudness?.truePeak??'—')+' dBTP'+
     (a.streams?.length?' · '+a.streams.map((s,i)=>i+' '+s.info).join(' · '):'')
   }),this.button('Tách khỏi clip hình',async()=>{
    const selected=locate(this.doc,this.hooks.state().selected)
    const src=selected?.clip.kind==='video'&&this.hooks.media.get(selected.clip.source)
    if(!src?.audio)throw Error('Chọn clip video có audio trên Timeline.')
    const asset=await this.api('extract',{source:src.id,stream:+stream.value})
    this.hooks.setLibrary([asset])
    this.change(d=>{
     let t=d.tracks.find(t=>t.kind==='audio'&&t.mixer?.role==='original'&&!t.locked)
     if(!t){t=track('audio','Âm gốc tách');t.mixer={...mixerOf(t),role:'original'};d.tracks.push(t)}
     const c=selected.clip
     const found=d.tracks.some(x=>x.clips.some(k=>k.mix?.picture===c.id&&this.hooks.media.get(k.source)?.originalSource===c.source))
     if(found)throw Error('Clip hình đã có âm tách.')
     const frames=Math.min(c.length,floorFrame(d,asset.samples48)-c.trim)
     if(frames<1)throw Error('Luồng audio không phủ điểm vào của hình.')
     t.clips.push(clip('audio',c.start,frames,{source:asset.id,trim:c.trim,label:asset.label,mix:{...clipMix({}),anchor:'picture',picture:c.id}}))
    })
   })),chart,result)
 }
 mixer(){
  const d=this.doc,p=this.hooks.state().selected,chosen=p?locate(d,p):null
  const out=node('div','',this.assetTools())
  const tracks=node('div','',...d.tracks.filter(t=>t.kind!=='subtitle').map(t=>this.trackMixer(t)))
  tracks.className='audio-list audio-mix-tracks'
  out.append(grid(node('section','',node('h3','Track'),tracks),node('section','',this.masterMixer(),chosen&&chosen.track.kind!=='subtitle'?this.clipMixer(chosen):node('p','Chọn clip hình hoặc âm thanh để chỉnh gain, fade và liên kết.'))))
  return out
 }
 trackMixer(t){
  const m=mixerOf(t),role=select(Object.entries(roles),m.role),gain=number(m.gainDb,-60,18,.1),pan=number(m.pan,-1,1,.05)
  const solo=checked('Solo',m.solo),mute=checked('Tắt tiếng',t.muted),lock=checked('Khóa',t.locked)
  return this.form(node('div','',node('strong',t.label),row(field('Vai',role),field('Gain dB',gain),field('Pan',pan),solo,mute,lock)),()=>{
   this.change(d=>{
    const x=d.tracks.find(x=>x.id===t.id)
    Object.assign(x,{mixer:{role:role.value,gainDb:+gain.value,pan:+pan.value,solo:solo.lastElementChild.checked},muted:mute.lastElementChild.checked,locked:lock.lastElementChild.checked})
   })
  })
 }
 clipMixer({clip:c,track:t}){
  const m=clipMix(c),gain=number(m.gainDb,-60,18,.1),pan=number(m.pan,-1,1,.05),speed=number(m.speed,.75,1.35,.01)
  const loop=checked('Loop',m.loop),fadeIn=number(c.fadeIn,0,c.length),fadeOut=number(c.fadeOut,0,c.length)
  const pictures=this.doc.tracks.filter(t=>t.kind==='video').flatMap(t=>t.clips).filter(x=>x.id!==c.id)
  const anchor=select([['','Cố định theo thời gian'],...pictures.map(x=>[x.id,x.label||'Hình '+x.start+'f'])],m.picture||'')
  const keys=area(m.automation.map(k=>k.frame+' '+k.db).join('\n'),2)
  keys.placeholder='Ví dụ 0 -12, mỗi cặp frame/dB một dòng'
  return this.form(node('div','',node('h3',c.label||'Clip đã chọn'),
   row(field('Gain dB',gain),field('Pan',pan),field('Fade vào (f)',fadeIn),field('Fade ra (f)',fadeOut),
    c.kind==='audio'?field('Tốc độ',speed):null,c.kind==='audio'?loop:null),field('Bám theo hình',anchor),field('Keyframe gain (frame dB)',keys),c.kind==='audio'?this.button('Crossfade tới clip chồng',()=>this.crossfade(c,t)):null),()=>{
   const automation=keys.value.split('\n').filter(x=>x.trim()).map(line=>{const [frame,db]=line.trim().split(/\s+/).map(Number);return {frame,db}})
   this.change(d=>{
    const x=locate(d,c.id)
    if(!x||t.locked)throw Error('Track đang khóa.')
    x.clip.mix={...m,gainDb:+gain.value,pan:+pan.value,speed:+speed.value,loop:loop.lastElementChild.checked,
     picture:anchor.value||null,anchor:anchor.value?'picture':'time',automation}
    x.clip.fadeIn=+fadeIn.value;x.clip.fadeOut=+fadeOut.value
   })
  })
 }
 crossfade(c,t){
  this.change(d=>{
   const lane=d.tracks.find(x=>x.id===t.id)
   if(lane.locked)throw Error('Track đang khóa.')
   const a=lane.clips.find(x=>x.id===c.id)
   const b=[...lane.clips].sort((x,y)=>x.start-y.start).find(x=>x.start>a.start&&x.start<end(a)&&end(x)>end(a))
   if(!b)throw Error('Kéo clip tiếp theo chồng lên đuôi clip này trước.')
   const overlap=end(a)-b.start
   if(a.fadeIn+overlap>=a.length||b.fadeOut+overlap>=b.length)throw Error('Vùng chồng quá dài so với fade đang có.')
   a.fadeOut=overlap;b.fadeIn=overlap
  })
 }
 masterMixer(){
  const m={...baseMix,...this.doc.master}
  const g=number(m.gainDb,-60,18,.1),ceiling=number(m.ceilingDb,-12,0,.1),norm=checked('Chuẩn hóa LUFS',m.normalize),target=number(m.target,-30,-8,.1)
  const duck=checked('Hạ nhạc theo vùng thoại',m.duck),depth=number(m.duckDb,-36,-1,.1),attack=number(m.attackMs,5,3000),release=number(m.releaseMs,5,5000)
  return this.form(node('div','',node('h3','Master'),row(field('Gain dB',g),field('Trần dBTP',ceiling),norm,field('Đích LUFS',target)),
   row(duck,field('Mức hạ dB',depth),field('Vào (ms)',attack),field('Ra (ms)',release)),
   node('p','Preview dùng gain, pan, fade và vùng hạ nhạc. Xuất WAV để nghe chuẩn hóa, limiter và đổi tốc độ qua FFmpeg.')),()=>{
    this.change(d=>{d.master={gainDb:+g.value,ceilingDb:+ceiling.value,normalize:norm.lastElementChild.checked,target:+target.value,
     duck:duck.lastElementChild.checked,duckDb:+depth.value,attackMs:+attack.value,releaseMs:+release.value}})
   })
 }
 captionsTrack(d,lang){
  let t=d.tracks.find(t=>t.kind==='subtitle'&&t.language===lang&&!t.locked)
  if(!t){t=track('subtitle','Phụ đề · '+lang);t.language=lang;d.tracks.push(t)}
  return t
 }
 caption(){
  const languageChoice=language(this.lang);languageChoice.onchange=()=>{this.lang=languageChoice.value;this.draw()}
  const file=input('file','',{accept:'.srt,.vtt'})
  const d=this.doc
  const style=d.subtitle||{size:'normal',position:'bottom',safe:8}
  const size=select([['small','Nhỏ'],['normal','Vừa'],['large','Lớn']],style.size)
  const position=select([['bottom','Dưới'],['top','Trên']],style.position),safe=number(style.safe,4,20)
  const previewLanguage=select([['','Tất cả track hiện'],...this.languages().map(lang=>[lang,lang])],style.language||'')
  const shift=number(0,-500000,500000)
  const picEnd=Math.max(0,...d.tracks.filter(t=>t.kind==='video'&&!t.hidden).flatMap(t=>t.clips.map(end)))
  const warnings=subtitleWarnings(d,picEnd),selected=this.hooks.state().selected
  const labels=new Map(d.tracks.flatMap(t=>t.clips.map(c=>[c.id,{c,t}])))
  const active=labels.get(this.captionId||selected)
  const tools=row(field('Ngôn ngữ phụ đề',languageChoice),field('Tệp SRT / VTT UTF-8',file),this.button('Nhập phụ đề',async()=>{
   const f=file.files[0];if(!f)throw Error('Chọn SRT hoặc VTT.')
   const data=parseCues(await f.text(),this.doc,f.name.toLowerCase().endsWith('.vtt')?'vtt':'srt')
   this.change(x=>this.captionsTrack(x,this.lang).clips.push(...data.map(s=>clip('subtitle',s.start,s.length,{text:s.text,label:s.label}))))
  }),this.button('Tạo từ mốc câu',()=>this.change(x=>{
   const list=(x.voiceCues||[]).filter(c=>c.lang===this.lang&&c.caption.trim())
   if(!list.length)throw Error('Chưa có câu với phụ đề và ngôn ngữ đã chọn.')
   const used=new Set(x.tracks.filter(t=>t.kind==='subtitle').flatMap(t=>t.clips.map(c=>c.cue)))
   const t=this.captionsTrack(x,this.lang)
   t.clips.push(...list.filter(c=>!used.has(c.id)).map(c=>clip('subtitle',c.frame,c.frames,{text:c.caption,label:c.caption.slice(0,100),
    cue:c.id,cueStamp:textStamp(c.text),mix:{...clipMix({}),picture:c.picture,anchor:c.picture?'picture':'time'}})))
  })))
  const list=node('div','',...d.tracks.filter(t=>t.kind==='subtitle'&&(t.language||'vi')===this.lang).flatMap(t=>t.clips.map(c=>
   this.button(c.start+'f · '+c.text.slice(0,100)+(warnings.some(w=>w.id===c.id)?' ⚠':''),
    ()=>{this.captionId=c.id;this.hooks.seek(c.start);this.draw()}))))
  list.className='audio-list'
  const timings=this.form(row(field('Kích cỡ',size),field('Vị trí',position),field('Vùng an toàn (%)',safe),field('Ngôn ngữ xem trước',previewLanguage)),
   ()=>this.change(x=>{x.subtitle={size:size.value,position:position.value,safe:+safe.value,language:previewLanguage.value}}))
  return node('div','',tools,timings,row(field('Dịch theo ngôn ngữ (frame)',shift),this.button('Dịch nhóm cue',()=>{
   const step=+shift.value
   if(!Number.isInteger(step))throw Error('Nhập số frame nguyên.')
   this.change(x=>{
    const tracks=x.tracks.filter(t=>t.kind==='subtitle'&&(t.language||'vi')===this.lang)
    if(tracks.some(t=>t.locked&&t.clips.length))throw Error('Nhóm có track khóa.')
    for(const t of tracks)for(const c of t.clips)c.start+=step
   })
  }),...['srt','vtt'].map(format=>this.button('Tải '+format.toUpperCase(),()=>{
   const scoped={...d,tracks:d.tracks.map(t=>t.kind==='subtitle'&&!t.language?{...t,language:'vi'}:t)}
   this.hooks.download('Phu-de-'+this.lang+'.'+format,exportSubtitles(scoped,format,this.lang),format==='vtt'?'text/vtt':'application/x-subrip')
  }))),
  grid(node('section','',list,node('ul','',...warnings.map(w=>node('li',((labels.get(w.id)?.c.start)??0)+'f · '+w.description)))),
   active?.t.kind==='subtitle'?this.captionEdit(active.c,active.t):node('p','Chọn cue để chỉnh mốc hoặc nội dung.')))
 }
 captionEdit(c,t){
  const text=area(c.text),start=number(c.start,0,500000),length=number(c.length,1,500000)
  const apply=fn=>this.change(d=>{
   const v=locate(d,c.id)
   if(!v||v.track.locked)throw Error('Track đang khóa.')
   fn(v.clip,v.track,d)
  })
  return node('div','',this.form(node('div','',row(field('Mốc đầu (frame)',start),field('Độ dài (frame)',length)),field('Nội dung',text)),()=>{
   apply((x,_t,d)=>{
    x.start=+start.value;x.length=+length.value;x.text=text.value
    if(x.cue)x.cueStamp=textStamp(d.voiceCues.find(k=>k.id===x.cue)?.text||'')
   })
  }),row(this.button('Tách cue tại đầu phát',()=>apply((x,track)=>{
   const at=this.hooks.state().frame-x.start
   if(at<=0||at>=x.length)throw Error('Đặt đầu phát bên trong cue.')
   const words=x.text.split(/\s+/),l=Math.round(words.length*at/x.length),a=words.slice(0,l).join(' '),b=words.slice(l).join(' ')
   if(!a||!b)throw Error('Cue quá ngắn để chia chữ.')
   const other={...x,id:uid(),start:x.start+at,length:x.length-at,text:b};x.length=at;x.text=a
   track.clips.push(other)
  })),this.button('Gộp cue kế tiếp',()=>apply((x,track)=>{
   const after=[...track.clips].sort((a,b)=>a.start-b.start).find(y=>y.start>x.start)
   if(!after)throw Error('Không có cue kế tiếp.')
   x.length=Math.max(end(x),end(after))-x.start;x.text+='\n'+after.text
   if(x.cue!==after.cue){delete x.cue;delete x.cueStamp}
   track.clips=track.clips.filter(k=>k.id!==after.id)
  })),this.button(t.hidden?'Hiện track':'Ẩn track',()=>this.change(d=>{d.tracks.find(z=>z.id===t.id).hidden=!t.hidden}))))
 }
 languages(){return [...new Set(this.doc?.tracks.filter(t=>t.kind==='subtitle').map(t=>t.language||'vi'))]}
 export(){
  const output=node('output')
  const file=input('file','',{accept:'.json,application/json'})
  const cloud=select([['tts','Tạo giọng'],['stt','Nhận dạng lời'],['music','Nhạc AI'],['lip','Đồng bộ môi']],'tts')
  return node('div','',node('p','WAV 48 kHz dùng chung mốc 0 và chiều dài. Các nhóm ở trước xử lý master.'),
   row(this.button('Xuất WAV tổng',()=>this.hooks.render({audio:true,stems:false}),'accent'),
    this.button('Xuất WAV tổng và từng vai',()=>this.hooks.render({audio:true,stems:true})),
    this.button('Xuất MP4',()=>this.hooks.mp4()),this.button('Tải Audio Mix Manifest',async()=>{
     await this.hooks.flush()
     const manifest=await this.api('manifest',this.snapshot())
     this.hooks.download('Audio-Mix-Manifest-v'+manifest.revision+'.json',JSON.stringify(manifest,null,2),'application/json')
    })),
   row(field('Audio Mix Manifest',file),this.button('Đọc lại và kiểm tra nguồn',async()=>{
    const f=file.files[0];if(!f||f.size>12e6)throw Error('Chọn manifest JSON dưới 12 MB.')
    const manifest=JSON.parse(await f.text())
    const verified=await this.api('verify-manifest',{sequence:this.snapshot().sequence,revision:manifest.revision,manifest})
    output.value='Đã kiểm tra v'+verified.revision+' · '+verified.samples+' mẫu/kênh · '+verified.sources.filter(x=>x.missing||x.intact===false||x.originalIntact===false).length+' nguồn thiếu hoặc sai hash.'
    const old=listOf(this.host,'rebuildAudio');old?.remove()
    const rebuild=this.button('Tái dựng WAV từ v'+verified.revision,()=>this.hooks.render({audio:true,stems:true,revision:verified.revision}))
    rebuild.id='rebuildAudio';output.after(rebuild)
   })),output,
   row(field('Quyền AI',cloud),this.button('Kiểm tra quyền AI',()=>this.api('cloud',{operation:cloud.value}))))
 }
}

