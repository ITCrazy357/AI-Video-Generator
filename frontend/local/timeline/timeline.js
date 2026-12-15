import {aspects,cadences,presets,presetOutput,normalizeOutput,outputPlan} from '../../../shared/export-profile.mjs'
import {clip,dissolve,end,exportSRT,lengthOf,locate,move,ordered,parseSRT,remove,snap,split,timestamp,track,trim,uid,validate} from '../../../shared/timeline-model.mjs'
import {AudioWorkspace} from './audio-workspace.js'
import {floorFrame,fpsLabel,rateChoices,roles} from '../../../shared/audio-model.mjs'
import {TimelinePreview} from '../../common/timeline-preview.js'
import {workspaceProfile} from '../../common/ai-ui.js'

const $=id=>document.getElementById(id),params=new URLSearchParams(location.search)
const ui=Object.fromEntries(['monitor','layers','caption','placeholder','rendered','play','clock','total','editPreview'].map(id=>[id,$(id)]))
const preview=new TimelinePreview(ui,movePlayhead)
const modes={video:'Video',audio:'Âm thanh',subtitle:'Phụ đề',image:'Ảnh',placeholder:'Thiếu video'}
const renderStates={PENDING:'Đang chờ',RUNNING:'Đang xuất',COMPLETED:'Hoàn tất',FAILED:'Lỗi',CANCEL_REQUESTED:'Đang hủy',CANCELLED:'Đã hủy'}
const qualityNames={READY_FOR_TIMELINE:'Đã duyệt',NEEDS_REVIEW:'Cần xem lại',NEEDS_REPAIR:'Cần sửa',MISSING_VIDEO:'Thiếu video',OUTDATED:'Take đã cũ'}
let project=params.get('id'),sequence=params.get('sequence'),library,doc,rev,qc={},selected,selectedTrack,jobState=[],savedFingerprint=''
let undo=[],redo=[],dirty=false,saveTimer,pending,events,jobPending=false,renderKey
const media=new Map()
const audio=new AudioWorkspace($('audioWorkspace'),{api,modify,flush,notice,download,setLibrary,media,render:renderWav,mp4:exportDialog,
 state:()=>({project,sequence,doc,rev,selected,frame:preview.frame}),seek:frame=>{preview.pause();preview.editView();preview.seek(frame)},pause:()=>preview.pause()})
const trackOrder={subtitle:0,video:1,audio:2}
const node=(name,cls,...kids)=>{
 const x=document.createElement(name);x.className=cls;x.append(...kids.filter(k=>k!=null));return x
}
const div=(cls,...kids)=>node('div',cls,...kids),row=(...kids)=>div('row',...kids),p=txt=>node('p','',txt),small=txt=>node('small','',txt)
const label=(name,x)=>node('label','',name,x),pill=txt=>node('span','pill',txt)
const safely=fn=>async e=>{try{await fn(e)}catch(error){notice(error.message||error)}}
function button(text,fn,cls=''){
 const b=node('button',cls,text);b.onclick=safely(fn);return b
}
function input(type,value){
 const x=node('input','');x.type=type
 if(type==='checkbox')x.checked=!!value;else x.value=value??''
 return x
}
function select(options,value,fn){
 const x=node('select','')
 for(const [v,t] of options)x.add(new Option(t,v))
 if(value!=null)x.value=value
 if(fn)x.onchange=safely(()=>fn(x.value))
 return x
}
const link=(text,path,download)=>{
 const a=node('a','',text);a.href='./'+path
 if(download)a.download=download
 return a
}
const nowText=iso=>new Date(iso).toLocaleString('vi',{dateStyle:'short',timeStyle:'short'})
function notice(text){
 const toast=$('toast');toast.textContent=text;toast.hidden=false;clearTimeout(toast.timer)
 toast.timer=setTimeout(()=>toast.hidden=true,6200)
 const msg=$('dialogError');if(msg)msg.textContent=text
}
function modal(title,...kids){
 const d=$('dialog'),error=div('err','');error.id='dialogError'
 d.replaceChildren(row(node('h2','',title),div('spacer'),button('Đóng',()=>d.close())),error,...kids)
 if(!d.open)d.showModal()
}
function download(name,body,mime){
 const a=node('a','')
 a.href=URL.createObjectURL(new Blob([body],{type:mime}));a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
async function api(op,body={},route='timeline'){
 const res=await fetch('./'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:project,op,...body})})
 const result=await res.json()
 if(!res.ok)throw Object.assign(Error(result.error),{status:res.status,access:result.access})
 return result
}
const snapshot=()=>JSON.stringify(doc),draftKey=()=>['timeline-draft',project,sequence].join(':')
function markDirty(){
 dirty=snapshot()!==savedFingerprint
 $('sync').textContent=dirty?'Đang chờ lưu…':'✓ Đã lưu v'+rev
 clearTimeout(saveTimer)
 if(dirty){
  try{sessionStorage.setItem(draftKey(),JSON.stringify({rev,doc}))}catch{}
  saveTimer=setTimeout(safely(flush),650)
 }else sessionStorage.removeItem(draftKey())
}
async function flush(){
 clearTimeout(saveTimer)
 if(pending)await pending
 if(!dirty||!doc||!sequence)return
 const current=snapshot()
 $('sync').textContent='Đang lưu…'
 pending=api('save',{sequence,revision:rev,doc}).then(result=>{
  rev=result.revision;savedFingerprint=JSON.stringify(result.doc)
  dirty=snapshot()!==current
  if(dirty){markDirty();return}
  doc=result.doc
  $('sync').textContent='✓ Đã lưu v'+rev
  sessionStorage.removeItem(draftKey())
 }).catch(error=>{
  $('sync').replaceChildren('Chưa lưu · '+error.message,' ',
   button('Tải JSON bản nháp',()=>download('Timeline-Nhap.json',snapshot(),'application/json')),
   button('Tải lại',()=>{if(confirm('Đã giữ bản nháp chưa lưu?')){sessionStorage.removeItem(draftKey());dirty=false;location.reload()}}))
  throw error
 }).finally(()=>pending=null)
 await pending
}
function modify(fn){
 if(!doc)throw Error('Tạo bản dựng trước.')
 preview.pause()
 const before=snapshot()
 const draft=structuredClone(doc)
 fn(draft);validate(draft)
 if(JSON.stringify(draft)===before)return
 doc=draft;undo.push(before);if(undo.length>60)undo.shift()
 redo=[]
 markDirty();draw()
}
function travel(from,to){
 if(!from.length||!doc)return
 const next=JSON.parse(from.at(-1));validate(next)
 preview.pause()
 to.push(snapshot());from.pop();doc=next
 markDirty();draw()
}
function route(id){
 const x=new URLSearchParams({id:project})
 if(id)x.set('sequence',id)
 return '?'+x
}
function navigation(row){
 const query=new URLSearchParams({id:project})
 if(row?.board){query.set('board',row.board);query.set('version',row.board_version)}
 $('production').href='./video-production.html?'+query
 $('quality').href='./quality.html?'+query
}
function setLibrary(entries){
 for(const asset of entries)media.set(asset.id,asset)
 drawMedia()
}
function px(){return +( $('zoom').value)/Math.max(1,doc?.fps??24)}
function trackLabelWidth(){
 return $('timelineContent').querySelector('.head')?.getBoundingClientRect().width||145
}
function movePlayhead(frame){
 const el=$('playhead')
 if(el)el.style.left='calc(var(--trackLabel) + '+frame*px()+'px)'
}
function limits(asset,timeline=doc){
 if(asset.kind==='audio'&&asset.samples48)return floorFrame(timeline,asset.samples48)
 return asset.kind==='image'?Infinity:Math.round((asset.frames&&asset.fps?asset.frames/asset.fps:asset.seconds)*timeline.fps)
}
function applyField(id,fn){
 modify(d=>{
  const a=locate(d,id)
  if(!a||a.track.locked)throw Error('Track đang khóa.')
  fn(a.clip,a.track,d)
  const s=media.get(a.clip.source)
  if(s&&a.clip.trim+a.clip.length>limits(s,d))throw Error('Phần sử dụng vượt thời lượng nguồn.')
 })
}
function choose(id,trackId){
 selected=id;selectedTrack=trackId
 for(const b of $('timelineContent').querySelectorAll('.timeline-clip'))b.classList.toggle('selected',b.dataset.clip===id)
 for(const h of $('timelineContent').querySelectorAll('.head[data-track]'))h.classList.toggle('active',h.dataset.track===trackId)
 drawInspector();buttons();audio.draw()
}
function addMedia(asset,targetId,at){
 if(!doc)throw Error('Tạo bản dựng trước.')
 const kind=asset.kind==='audio'?'audio':'video'
 const id=uid()
 modify(d=>{
  let target=d.tracks.find(t=>t.id===targetId&&t.kind===kind&&!t.locked)||d.tracks.find(t=>t.kind===kind&&!t.locked)
  if(!target){target=track(kind,modes[kind]);d.tracks.push(target)}
  const start=at===undefined?(kind==='audio'?preview.frame:Math.max(preview.frame,...target.clips.map(end))):at
  const frames=asset.kind==='image'?Math.round(3*d.fps):Math.max(1,limits(asset,d))
  target.clips.push(clip(asset.kind,start,frames,{id,source:asset.id,shot:asset.shot||null,label:asset.label.slice(0,160)}))
  selectedTrack=target.id;selected=id
 })
}
function drawMedia(){
 const q=$('search').value.trim().toLowerCase()
 const list=[...media.values()].filter(x=>!x.archived&&(!q||x.label.toLowerCase().includes(q)))
 $('media').replaceChildren(...(list.length?list.slice(0,250).map(asset=>{
  let thumb
  if(asset.thumb||asset.kind==='image'){
   thumb=node('img','');thumb.src='./'+(asset.thumb||asset.path);thumb.loading='lazy';thumb.alt=''
  }else thumb=node('span','icon',asset.kind==='audio'?'Âm':'MP4')
  const entry=div('asset',thumb,div('',node('strong','',asset.label),small(modes[asset.kind]+(asset.seconds?' · '+asset.seconds+' s':''))),
   button('＋',()=>addMedia(asset,selectedTrack)))
  entry.draggable=true
  entry.ondragstart=e=>{e.dataTransfer.setData('application/x-khung-media',asset.id);e.dataTransfer.effectAllowed='copy'}
  return entry
 }):[small('Nhập media hoặc tạo bản dựng từ storyboard.')]))
}
function drawInspector(){
 const a=doc&&locate(doc,selected)
 if(!a){
  const t=doc?.tracks.find(t=>t.id===selectedTrack)
  $('inspector').replaceChildren(...(t?[p(t.label),row(button('Đổi tên track',()=>renameTrack(t.id)),button('Xóa track',()=>dropTrack(t.id)))]:
   [small('Chọn clip hoặc track trong timeline.')]))
  return
 }
 const c=a.clip,s=media.get(c.source),info=qc[c.id]||(c.shot?Object.values(qc).find(x=>x.shotId===c.shot&&x.takeId===c.source):null)
 const edit=(k,fn)=>value=>applyField(c.id,x=>x[k]=fn?fn(value):value)
 const number=(name,key,min,max,step=1)=>{
  const el=input('number',c[key]);el.min=min;el.max=max;el.step=step;el.disabled=a.track.locked
  el.onchange=safely(()=>{if(!el.checkValidity()||el.value==='')throw Error('Kiểm tra '+name+'.');return edit(key,Number)(el.value)})
  return label(name,el)
 }
 const name=input('text',c.label);name.maxLength=160;name.disabled=a.track.locked;name.onchange=safely(()=>edit('label')(name.value))
 const visual=['video','image','placeholder'].includes(c.kind)
 const trackList=doc.tracks.filter(t=>t.kind===a.track.kind&&!t.locked)
 const go=select(trackList.map(t=>[t.id,t.label]),a.track.id,id=>modify(d=>{move(d,c.id,id,c.start);selectedTrack=id}))
 const original=node('textarea','');original.value=c.text;original.maxLength=1200;original.disabled=a.track.locked
 original.onchange=safely(()=>edit('text')(original.value))
 const fit=select([['pad','Giữ tỷ lệ, thêm viền'],['crop','Cắt kín khung']],c.fit,edit('fit'));fit.disabled=a.track.locked
 const muted=input('checkbox',c.muted);muted.disabled=a.track.locked;muted.onchange=safely(()=>edit('muted',Boolean)(muted.checked))
 const replacement=select([['','Chọn media thay thế'],...[...media.values()].filter(m=>!m.archived&&
  (visual?m.kind==='video'||m.kind==='image':m.kind==='audio'||m.audio)).map(m=>[m.id,m.label])],'',id=>{
   const r=media.get(id);if(!r)return
   applyField(c.id,x=>{x.source=r.id;x.kind=visual?r.kind:'audio';x.trim=0;x.shot=x.shot||r.shot||null})
  })
 replacement.disabled=a.track.locked
 const fields=[
  row(pill(modes[c.kind]),info?pill(qualityNames[info.qualityStatus]||info.qualityStatus):null,a.track.locked?pill('Đã khóa'):null),
  label('Tên clip',name),div('pairs',number('Bắt đầu (frame)','start',0,doc.fps*7200),number('Số frame dùng','length',1,doc.fps*7200)),
  c.source&&c.kind!=='image'?number('In nguồn (frame)','trim',0,doc.fps*7200):null,
  s?small((s.width?s.width+'×'+s.height+' · ':'')+(s.fps?s.fps+' FPS · ':'')+(s.seconds||'Ảnh')+(s.seconds?' s':'')):null,
  label('Track',go),visual?label('Căn hình',fit):null,c.kind==='subtitle'?label('Văn bản',original):label('Thay media',replacement),
  c.kind!=='subtitle'?div('pairs',number('Fade đầu','fadeIn',0,c.length-1),number('Fade cuối','fadeOut',0,c.length-1)):null,
  visual?number('Độ mờ lớp','opacity',0,1,.05):null,
  s?.audio?row(number('Âm lượng','volume',0,2,.05),node('label','toggle',muted,'Tắt tiếng clip')):null,
  row(button('Tới đầu clip',()=>{preview.pause();preview.seek(c.start)}),button('Nhân bản',()=>modify(d=>{
   const a=locate(d,c.id);if(a.track.locked)throw Error('Track đang khóa.')
   const clone={...a.clip,id:uid(),start:Math.max(...a.track.clips.map(end)),transition:0}
   a.track.clips.push(clone);selected=clone.id
  }))),
  visual&&c.kind!=='placeholder'?row(button('Hòa tan với clip trước',()=>{
   const length=input('number',c.transition||Math.round(doc.fps/2));length.min=0;length.max=120
   modal('Chuyển cảnh hòa tan',p('Đặt clip này chồng lên clip trước theo số frame. Các clip sau trên track dịch cùng khoảng.'),label('Số frame hòa tan. Nhập 0 để bỏ.',length),
    button('Áp dụng',()=>{modify(d=>dissolve(d,c.id,+length.value));$('dialog').close()},'accent'))
  })):null
 ]
 $('inspector').replaceChildren(...fields.filter(v=>v!=null))
}
function renameTrack(id){
 const old=doc.tracks.find(t=>t.id===id)
 const field=input('text',old.label);field.maxLength=80
 modal('Đổi tên track',label('Tên',field),button('Đổi tên',()=>{
  modify(d=>d.tracks.find(t=>t.id===id).label=field.value.trim());$('dialog').close()
 }))
}
function dropTrack(id){
 modify(d=>{
  const t=d.tracks.find(t=>t.id===id)
  if(t.locked||t.clips.length)throw Error('Mở khóa và dời clip ra trước khi xóa track.')
  d.tracks=d.tracks.filter(t=>t.id!==id)
  if(selectedTrack===id)selectedTrack=d.tracks[0]?.id
 })
}
function setTrack(id,action){
 modify(d=>{
  const index=d.tracks.findIndex(t=>t.id===id),t=d.tracks[index]
  if(action==='up'||action==='down'){
   const step=action==='up'?1:-1
   let next=index+step
   while(d.tracks[next]&&d.tracks[next].kind!==t.kind)next+=step
   if(next<0||next>=d.tracks.length)return
   ;[d.tracks[next],d.tracks[index]]=[d.tracks[index],d.tracks[next]]
  }else t[action]=!t[action]
 })
}
function frameFrom(e,element){return Math.max(0,Math.round((e.clientX-element.getBoundingClientRect().left)/px()))}
function snapFrame(candidate,track,id=null){
 if(!$('snap').checked)return candidate
 const targets=[0,preview.frame,...doc.markers.map(m=>m.frame),...track.clips.filter(c=>c.id!==id).flatMap(c=>[c.start,end(c)])]
 return Math.max(0,snap(candidate,targets,Math.max(1,Math.round(8/px()))))
}
function dragClip(el,e,c,t,space){
 if(t.locked||e.button!==0)return
 const side=e.target.dataset.side
 const initial=e.clientX
 let changed=false,delta=0
 const code=e.pointerId
 el.setPointerCapture(code)
 function drag(ev){
  delta=Math.round((ev.clientX-initial)/px())
  if(Math.abs(ev.clientX-initial)>3)changed=true
  if(changed){
   if(side==='end')el.style.width=Math.max(5,(c.length+delta)*px())+'px'
   else el.style.transform='translateX('+delta*px()+'px)'
  }
 }
 function finish(ev){
  el.removeEventListener('pointermove',drag)
  el.removeEventListener('pointerup',finish)
  el.removeEventListener('lostpointercapture',cancel)
  if(!changed)return
  const trackArea=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('.track-space')
  const to=!side&&(trackArea&&doc.tracks.find(tr=>tr.id===trackArea.dataset.track))||t
  try{
   if(side){
    const frame=snapFrame(Math.max(0,(side==='start'?c.start:end(c))+delta),t,c.id)
    modify(d=>trim(d,c.id,side,frame))
   }else{
    const frame=snapFrame(Math.max(0,c.start+delta),to,c.id)
    modify(d=>{move(d,c.id,to.id,frame);selectedTrack=to.id})
   }
  }catch(error){notice(error.message);drawTimeline()}
 }
 function cancel(){
  el.removeEventListener('pointermove',drag);el.removeEventListener('pointerup',finish);drawTimeline()
 }
 el.addEventListener('pointermove',drag)
 el.addEventListener('pointerup',finish)
 el.addEventListener('lostpointercapture',cancel,{once:true})
}
function drawTimeline(){
 const content=$('timelineContent'),keep=$('timelineScroll').scrollLeft
 audio.wave.reset()
 content.replaceChildren()
 if(!doc){content.append(p('Tạo bản dựng để thêm clip vào timeline.'));return}
 const enough=Math.max(lengthOf(doc)+doc.fps*2,doc.fps*8)
 content.style.width='calc(var(--trackLabel) + '+Math.max(500,enough*px())+'px)'
 const step=+( $('zoom').value)<65?5:+$('zoom').value>220?0.5:1
 content.style.setProperty('--division',step*doc.fps*px()+'px')
 const ruler=div('ruler'),head=div('head',node('strong','','Thời gian'))
 ruler.onclick=e=>{preview.pause();preview.editView();preview.seek(frameFrom(e,ruler))}
 const maxTicks=Math.min(1500,Math.ceil(enough/(doc.fps*step))+1)
 for(let i=0;i<maxTicks;i++){
  const frame=Math.round(i*doc.fps*step)
  const tick=node('span','tick',timestamp(frame,doc.fps));tick.style.left=frame*px()+'px';ruler.append(tick)
 }
 for(const marker of doc.markers){
  const btn=button(marker.label,e=>{e.stopPropagation();preview.pause();preview.seek(marker.frame);renameMarker(marker)},'timeline-marker')
  btn.dataset.marker=marker.id;btn.style.left=marker.frame*px()+'px';ruler.append(btn)
 }
 content.append(div('line ruler-line',head,ruler))
 for(const t of [...doc.tracks].reverse().sort((a,b)=>trackOrder[a.kind]-trackOrder[b.kind])){
  const title=div('head'+(selectedTrack===t.id?' active':''),node('strong','',t.label),
   row(button(t.hidden?'Hiện':'Ẩn',()=>setTrack(t.id,'hidden')),button(t.muted?'Bật':'Tắt',()=>setTrack(t.id,'muted')),
    button(t.locked?'Mở':'Khóa',()=>setTrack(t.id,'locked')),button('↑',()=>setTrack(t.id,'up')),button('↓',()=>setTrack(t.id,'down'))))
  title.dataset.track=t.id;title.onclick=e=>{if(!e.target.closest('button'))choose(null,t.id)}
  const lane=div('track-space');lane.dataset.track=t.id;lane.dataset.locked=String(t.locked)
  lane.onclick=e=>{if(!e.target.closest('.timeline-clip')){choose(null,t.id);preview.pause();preview.seek(frameFrom(e,lane))}}
  lane.ondragover=e=>{if(!t.locked&&e.dataTransfer.types.includes('application/x-khung-media'))e.preventDefault()}
  lane.ondrop=safely(e=>{
   e.preventDefault();const item=media.get(e.dataTransfer.getData('application/x-khung-media'))
   if(item){
    const expected=item.kind==='audio'?'audio':'video'
    if(t.kind!==expected)throw Error('Thả media vào track '+modes[expected]+'.')
    addMedia(item,t.id,snapFrame(frameFrom(e,lane),t))
   }
  })
  for(const c of ordered(t)){
   const status=qc[c.id]?.qualityStatus
   const cbtn=button('',()=>{choose(c.id,t.id);preview.pause();preview.editView();preview.seek(c.start)},'timeline-clip'+(c.id===selected?' selected':''))
   cbtn.dataset.clip=c.id;cbtn.dataset.kind=c.kind;cbtn.style.left=c.start*px()+'px';cbtn.style.width=c.length*px()+'px'
   cbtn.title=(c.label||modes[c.kind])+' · '+c.length+' frame'+(status?' · '+qualityNames[status]:'')
   cbtn.append(node('strong','',c.label||modes[c.kind]),small(c.length+'f'+(status?' · '+qualityNames[status]:'')))
   if(c.kind==='audio')audio.wave.clip(cbtn,doc,c,media.get(c.source))
   if(c.transition){const shade=div('transition-zone');shade.style.width=c.transition*px()+'px';cbtn.append(shade)}
   for(const [name,which] of [['left','start'],['right','end']]){
    const handle=node('span','trim-handle '+name);handle.dataset.side=which;cbtn.append(handle)
   }
   cbtn.onpointerdown=e=>dragClip(cbtn,e,c,t,lane)
   lane.append(cbtn)
  }
  content.append(div('line',title,lane))
 }
 const line=div('playhead');line.id='playhead';content.append(line)
 movePlayhead(preview.frame);$('timelineScroll').scrollLeft=keep
}
function renameMarker(marker){
 const field=input('text',marker.label);field.maxLength=100
 modal('Marker • '+timestamp(marker.frame,doc.fps),field,row(button('Lưu tên',()=>{
  modify(d=>d.markers.find(m=>m.id===marker.id).label=field.value.trim());$('dialog').close()
 }),button('Xóa marker',()=>{modify(d=>d.markers=d.markers.filter(m=>m.id!==marker.id));$('dialog').close()})))
}
function buttons(){
 const active=!!doc,a=active&&locate(doc,selected)
 $('audioToggle').disabled=!active
 for(const id of ['save','history','settings','srt','export','addTrack','mark','play','prev','next','home','end'])$(id).disabled=!active
 for(const id of ['split','delete','ripple'])$(id).disabled=!a||a.track.locked
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length
}
function draw(){
 $('title').textContent=doc?.title||'Timeline Editor'
 $('settingsInfo').textContent=doc?doc.width+' × '+doc.height+' · '+fpsLabel(doc)+' FPS · '+doc.tracks.length+' track':'Chọn dự án và tạo bản dựng.'
 buttons();drawTimeline();drawInspector()
 if(doc)preview.configure(doc,media)
 audio.draw()
}
async function loadSequence(id){
 sequence=id
 if(!id){draw();return}
 const data=await api('get',{sequence})
 rev=data.revision;doc=data.doc;qc=data.qc;jobState=data.renders;savedFingerprint=snapshot()
 selectedTrack=doc.tracks.find(t=>t.kind==='video')?.id
 navigation(data.sequence)
 setLibrary(data.sources)
 $('sync').textContent='✓ Đã lưu v'+rev
 try{
  const draft=JSON.parse(sessionStorage.getItem(draftKey()))
  if(draft?.doc&&draft.rev===rev){validate(draft.doc);doc=draft.doc;markDirty()}
  else if(draft?.doc&&draft.rev!==rev)$('sync').append(' · ',button('Tải nháp từ phiên bản cũ',()=>download('Timeline-Nhap.json',JSON.stringify(draft.doc,null,2),'application/json')))
 }catch{}
 draw();jobs()
}
async function uploads(files){
 for(const f of files){
  $('sync').textContent='Đang nhập '+f.name+'…'
  try{
   const response=await fetch('./timeline-upload/'+project,{method:'POST',headers:{'Content-Type':'application/octet-stream','X-File-Name':encodeURIComponent(f.name)},body:f})
   const value=await response.json()
   if(!response.ok)throw Error(value.error)
   if(!value.kind){value.kind='video';value.label=value.name;value.path=value.file;Object.assign(value,value.meta)}
   setLibrary([value])
  }catch(error){notice(f.name+' · '+error.message)}
 }
 $('sync').textContent=doc?(dirty?'Có bản nháp':'✓ Đã lưu v'+rev):''
 $('files').value=''
}
function configure(){
 const name=input('text',doc.title);name.maxLength=160
 const choices=[...rateChoices];if(!choices.some(([n,d])=>n/d===doc.fps))choices.push(doc.fpsRatio||[doc.fps,1])
 const fps=select(choices.map(([n,d])=>[n+'/'+d,d===1?n+' FPS':n+'/'+d+' FPS']),fpsLabel(doc))
 const width=input('number',doc.width),height=input('number',doc.height)
 modal('Thiết lập bản dựng',label('Tên',name),div('pairs',label('Chiều rộng',width),label('Chiều cao',height),label('FPS',fps)),
  p('Đổi FPS quy đổi các mốc frame theo giây. Nên kiểm tra lại phần trim và chuyển cảnh sau khi đổi.'),
  button('Áp dụng',()=>{
   modify(d=>{
    const ratio=fps.value.split('/').map(Number),next=ratio[0]/ratio[1]
    if(next!==d.fps){
     const scale=x=>Math.round(x*next/d.fps)
     for(const t of d.tracks){
      if(t.locked&&t.clips.length)throw Error('Mở khóa track trước khi đổi FPS.')
      for(const c of t.clips){
       const to=scale(end(c))
       c.start=scale(c.start);c.length=to-c.start;c.trim=scale(c.trim)
       c.fadeIn=scale(c.fadeIn);c.fadeOut=scale(c.fadeOut);c.transition=scale(c.transition)
       if(c.mix)c.mix.automation=c.mix.automation.map(x=>({frame:scale(x.frame),db:x.db}))
      }
     }
     for(const m of d.markers)m.frame=scale(m.frame)
     for(const c of d.voiceCues||[]){
      if(c.takes.some(t=>t.locked))throw Error('Mở khóa take trước khi đổi FPS.')
      c.frames=Math.max(1,scale(c.frames));c.frame=scale(c.frame)
      for(const t of c.takes){t.in=scale(t.in);t.frames=Math.max(1,scale(t.frames))}
     }
    }
    d.title=name.value;d.width=+width.value;d.height=+height.value;d.fps=next
    if(ratio[1]===1)delete d.fpsRatio;else d.fpsRatio=ratio
   })
   $('dialog').close()
  },'accent'))
}
async function showHistory(){
 await flush()
 const latest=await api('get',{sequence})
 modal('Phiên bản Timeline',...latest.history.map(v=>row(pill('v'+v.revision),v.title,small(nowText(v.created)),
  button('Mở JSON',async()=>{
   const x=await api('get',{sequence,version:v.revision})
   download('Timeline-v'+v.revision+'.json',JSON.stringify(x.doc,null,2),'application/json')
  }),
  v.revision!==rev?button('Khôi phục thành bản mới',()=>{
   if(!confirm('Tạo phiên bản mới từ v'+v.revision+'?'))return
   return safely(async()=>{await api('restore',{sequence,revision:rev,version:v.revision});undo=[];redo=[];await loadSequence(sequence);$('dialog').close()})()
  }):null)))
}
function subtitles(){
 const field=node('textarea','');field.placeholder='Dán nội dung SRT hoặc chọn tệp.'
 const file=input('file','');file.accept='.srt,text/plain'
 file.onchange=safely(async()=>{if(file.files[0])field.value=await file.files[0].text()})
 modal('Phụ đề',row(button('Tạo caption tại playhead',()=>{
  const body=node('textarea','')
  modal('Caption',label('Nội dung',body),button('Thêm caption',()=>{
   modify(d=>{
    let t=d.tracks.find(t=>t.id===selectedTrack&&t.kind==='subtitle'&&!t.locked)||d.tracks.find(t=>t.kind==='subtitle'&&!t.locked)
    if(!t){t=track('subtitle','Phụ đề');d.tracks.push(t)}
    const c=clip('subtitle',preview.frame,d.fps*3,{label:body.value.slice(0,100),text:body.value})
    t.clips.push(c);selected=c.id;selectedTrack=t.id
   })
   $('dialog').close()
  },'accent'))
 }),button('Tải SRT',()=>download('Timeline.srt','\ufeff'+exportSRT(doc),'application/x-subrip;charset=utf-8'))),
  file,field,button('Nhập vào track phụ đề mới',()=>{
   modify(d=>{const t=track('subtitle','Phụ đề nhập');t.clips=parseSRT(field.value,d.fps);d.tracks.push(t);selectedTrack=t.id})
   $('dialog').close()
  }))
}
async function newDialog(){
 const title=input('text','');title.placeholder='Tên bản dựng'
 const hinted=params.get('board')+'/'+params.get('version')
 const picker=select([['','Timeline trống'],...library.boards.map(b=>[b.board+'/'+b.version,b.title+' · v'+b.version])],
  library.boards.some(b=>b.board+'/'+b.version===hinted)?hinted:'')
 modal('Tạo bản dựng',label('Tên',title),label('Nguồn storyboard',picker),
  p('Nạp theo thứ tự shot, giữ take đã chọn và trạng thái QC. Shot thiếu vẫn có khung giữ chỗ.'),
  button('Tạo bản dựng',async()=>{
   await flush()
   const [board,version]=picker.value.split('/')
   const result=await api('create',{title:title.value||undefined,...(board?{board,version:+version}:{})})
   location.assign(route(result.id))
  },'accent'))
}
function newTrack(){
 const kind=select([['video','Video / ảnh'],['audio','Âm thanh'],['subtitle','Phụ đề']],'video')
 const name=input('text','')
 modal('Thêm track',label('Loại',kind),label('Tên',name),button('Thêm',()=>{
  modify(d=>{const a=track(kind.value,name.value.trim()||modes[kind.value]);d.tracks.push(a);selectedTrack=a.id})
  $('dialog').close()
 }))
}
function editMarker(){
 modify(d=>d.markers.push({id:uid(),frame:preview.frame,label:'Mốc '+(d.markers.length+1)}))
}
function jobAction(id,action){return api('job',{job:id,action}).then(refreshJobs)}
function jobs(){
 $('jobs').replaceChildren(...(jobState.length?jobState.map(item=>{
  const r=item.result,sound=item.request.audio,previewButton=r&&item.file&&button(sound?'Nghe WAV':'Xem MP4',()=>{audio.stopAudition();preview.playOutput(item.file)})
  const files=sound&&r?.files?Object.entries(r.files).filter(([role])=>role!=='master').map(([role,stem])=>link(roles[role]||role,stem.file,'Timeline-v'+item.revision+'-'+role+'.wav')):[]
  const status=item.state==='RUNNING'?Object.assign(node('progress',''),{value:item.progress}):null
  return div('job',pill(renderStates[item.state]||item.state),small('v'+item.revision+(item.request.preview?' · Xem trước':'')+' · '+nowText(item.created)),
   status,r?small(sound?r.samples+' mẫu/kênh · '+(r.loudness?.lufs??'—')+' LUFS · '+(r.loudness?.truePeak??'—')+' dBTP':r.width+'×'+r.height+' · '+r.frames+' frame · '+Number(r.seconds.toFixed(3))+' s'):null,item.error?small(item.error):null,
   r?.encoder?pill((r.draft?'Nháp':'Đã xuất')+' · '+r.encoder+(r.fallback?' · GPU không khả dụng':'')+' · '+r.fpsRatio.join('/')+' FPS'):null,
   r?.meta?.bytes?small((r.meta.bytes/1048576).toFixed(2)+' MiB'):null,
   r?.encoder?button('Thông số JSON',()=>receipt(item)):null,
   previewButton,item.file?link(sound?'Tải WAV':'Tải MP4',item.file,'Timeline-v'+item.revision+(r?.encoder?(r.draft?'-nhap':'')+'-'+r.width+'x'+r.height+'-'+item.id.slice(0,8):'')+(sound?'.wav':'.mp4')):null,...files,
   ['PENDING','RUNNING'].includes(item.state)?button('Hủy',()=>jobAction(item.id,'cancel')):null,
   ['FAILED','CANCELLED'].includes(item.state)?button('Thử lại',()=>jobAction(item.id,'retry')):null)
 }):[small('Chưa có tác vụ xuất.')]))
}
async function refreshJobs(){
 if(!sequence||jobPending)return
 jobPending=true
 try{jobState=(await api('renders',{sequence})).renders;jobs()}finally{jobPending=false}
}
async function renderWav(options){
 await flush()
 const settings={sequence,revision:rev,...options}
 const signature=JSON.stringify(settings)
 if(renderKey?.signature!==signature)renderKey={signature,token:uid()}
 await api('render',{...settings,token:renderKey.token})
 renderKey=null;await refreshJobs()
 $('jobs').scrollIntoView({block:'nearest'})
}
function exportPanel(quick){
 const preset=select([['original','Theo Timeline'],...Object.entries(presets).map(([id,p])=>[id,p.title+' · '+p.aspect]),['custom','Tùy chỉnh']],'original')
 const size=select([['720','HD · 720p'],['1080','Full HD · 1080p'],['1440','QHD · 1440p (2K)'],['2160','4K UHD · 2160p']],'1080')
 const aspect=select(aspects.map(x=>[x,x]),doc.width===doc.height?'1:1':doc.width>doc.height?'16:9':'9:16')
 const fit=select([['contain','Giữ trọn, thêm viền'],['crop','Cắt giữa, lấp đầy']])
 const fps=select([['source','Gốc · '+fpsLabel(doc)],...cadences.map(x=>[x,x.replace(/\/1$/,'')])])
 const codec=select([['h264','H.264'],['hevc','H.265 / HEVC']])
 const control=select([['crf','Chất lượng (CRF)'],['bitrate','Bitrate mục tiêu']])
 const value=input('number',19),unit=node('span','')
 const encoder=select([['cpu','CPU'],['auto','Ưu tiên GPU']])
 const fields={size,aspect,fit,fps,codec,control,value,encoder}
 const grid=div('export-grid',label('Độ phân giải',size),label('Tỷ lệ khung',aspect),label('Bố cục',fit),
  label('FPS',fps),label('Codec video',codec),label('Bộ mã hóa',encoder),
  label('Điều khiển chất lượng',control),label(unit,value))
 const info=node('output','export-info'),hint=small('')
 const basic=div('export-basic')
 for(const [id,description] of [['youtube','YouTube · ngang'],['tiktok','TikTok · dọc'],['reels','Facebook Reels · dọc'],['square','Video vuông'],['custom','Tùy chỉnh']]){
  const option=button(description,()=>{preset.value=id;preset.onchange()})
  option.dataset.preset=id
  basic.append(option)
 }
 const ratioPreview=div('export-ratio',node('span','','Tỷ lệ'))
 const advanced=node('details','export-advanced')
 advanced.append(node('summary','','Thiết lập nâng cao'),grid,hint)
 const panel=div('export-panel',label('Cấu hình xuất',preset),basic,ratioPreview,info,advanced)
 const read=()=>Object.fromEntries(Object.entries(fields).map(([key,input])=>[key,key==='value'?input.valueAsNumber:input.value]))
 function update(){
  grid.hidden=preset.value==='original'||quick.checked
  preset.disabled=quick.checked
  advanced.hidden=grid.hidden
  ratioPreview.hidden=quick.checked
  for(const option of basic.children){option.disabled=quick.checked;option.setAttribute('aria-pressed',option.dataset.preset===preset.value)}
  const shape=preset.value==='original'?(doc.width===doc.height?'1:1':doc.width>doc.height?'16:9':'9:16'):aspect.value
  ratioPreview.dataset.aspect=shape
  ratioPreview.firstElementChild.textContent=shape
  if(grid.hidden)info.textContent=doc.width+' × '+doc.height+' · '+fpsLabel(doc)+' · '+lengthOf(doc)+' frame'
  const crf=control.value==='crf'
  encoder.disabled=crf
  if(crf)encoder.value='cpu'
  unit.textContent=crf?'CRF · 14–32 (thấp hơn, nét hơn)':'Mbps · 1–100'
  value.min=crf?14:1;value.max=crf?32:100
  if(grid.hidden)return
  const profile=read(),plan=outputPlan(doc,lengthOf(doc),profile)
  const estimate=crf?'':' · khoảng '+((profile.value+.192)*plan.seconds/8).toFixed(1)+' MB'
  info.textContent=normalizeOutput(profile)?plan.width+' × '+plan.height+' · '+plan.frames+' frame · '+plan.seconds.toFixed(3)+' s'+estimate:'Kiểm tra lại giá trị '+unit.textContent
  const notes=[]
  if(doc.width*plan.height!==doc.height*plan.width)notes.push(fit.value==='crop'?'Hai mép hình có thể bị cắt.':'Thêm viền đen để giữ toàn bộ hình.')
  if(codec.value==='hevc')notes.push('Một số trình duyệt không phát được HEVC.')
  if(crf)notes.push('Chọn bitrate để dùng GPU.')
  if(encoder.value==='auto')notes.push('Dùng CPU nếu máy không vượt qua thử nghiệm GPU.')
  if(size.value==='2160')notes.push('4K cần thêm RAM và thời gian xử lý.')
  hint.textContent=notes.join(' ')
 }
 preset.onchange=()=>{
  if(Object.hasOwn(presets,preset.value)){
   for(const [k,v] of Object.entries(presetOutput(preset.value)))fields[k].value=v
  }
  if(preset.value==='custom')advanced.open=true
  update()
 }
 grid.oninput=e=>{
  preset.value='custom'
  if(e.target===control)value.value=control.value==='crf'?19:10
  update()
 }
 quick.onchange=update
 update()
 return {panel,apply(settings){
  if(grid.hidden)return
  const output=normalizeOutput(read())
  if(!output){value.focus();throw Error('Hãy nhập số nguyên trong khoảng cho phép.')}
  settings.output=output
 }}
}
function receipt(item){
 const r=item.result
 const manifest={version:1,sequence:item.sequence,revision:item.revision,job:item.id,completed:item.updated,
  draft:r.draft,qcWarnings:r.qcWarnings,missing:item.request.missing,output:item.request.output,
  encoder:r.encoder,fallback:r.fallback,frames:r.frames,fpsRatio:r.fpsRatio,width:r.width,height:r.height,
  seconds:r.seconds,sourceSeconds:r.sourceSeconds,audioSamples:r.audioSamples,audio:r.meta.audio,
  subtitles:r.burnSubtitles,language:item.request.language,bytes:r.meta.bytes,sha256:r.meta.sha}
 download('Export-v'+item.revision+'-'+item.id+'.json',JSON.stringify(manifest,null,2),'application/json')
}
async function exportDialog(){
 const burn=input('checkbox',true),draft=input('checkbox',false),quick=input('checkbox',false)
 const advanced=library.advancedExport?exportPanel(quick):null
 const language=select([['','Tất cả track hiện'],...audio.languages().map(x=>[x,x])],doc.subtitle?.language||'')
 modal('Xuất MP4',p('Xuất từ phiên bản đã lưu. Thay đổi ở đây chỉ áp dụng cho tệp MP4 này.'),
  advanced?.panel,node('label','toggle',burn,'Ghi phụ đề lên hình'),label('Ngôn ngữ phụ đề',language),node('label','toggle',quick,'Bản xem trước nhẹ'),
  node('label','toggle',draft,'Xác nhận xuất nháp khi còn video thiếu hoặc take chưa duyệt'),
  row(button('Xuất JSON',()=>download('Timeline.json',JSON.stringify(doc,null,2),'application/json')),
   button('Đưa vào hàng đợi',async e=>{
    const click=e.currentTarget;click.disabled=true
    try{
     await flush()
     const settings={sequence,revision:rev,allowDraft:draft.checked,burnSubtitles:burn.checked,preview:quick.checked,language:language.value||null}
     advanced?.apply(settings)
     const signature=JSON.stringify(settings)
     if(renderKey?.signature!==signature)renderKey={signature,token:uid()}
     await api('render',{...settings,token:renderKey.token})
     renderKey=null;$('dialog').close();await refreshJobs();$('jobs').scrollIntoView({block:'nearest'})
    }finally{click.disabled=false}
   },'accent')))
}
async function boot(){
 const {portfolioMode}=await workspaceProfile()
 audio.official=portfolioMode==='official'
 if(portfolioMode)document.querySelector('header .pill').textContent=audio.official?'XƯỞNG CHỈNH SỬA':'DEMO · MOCK'
 const projects=(await api('list',{},'list')).filter(x=>x.status==='ACTIVE')
 if(!projects.some(x=>x.id===project))project=projects[0]?.id
 $('project').replaceChildren(...projects.map(x=>new Option(x.title,x.id)))
 $('project').value=project||''
 $('project').onchange=safely(async()=>{await flush();location.assign('?id='+$('project').value)})
 if(!project){buttons();$('new').disabled=true;$('import').disabled=true;return}
 library=await api('list')
 const selected=library.timelines.find(t=>t.id===sequence)||(!params.has('board')?library.timelines[0]:library.timelines.find(t=>t.board===params.get('board')&&t.board_version===+params.get('version')))
 sequence=selected?.id
 $('sequences').replaceChildren(new Option('Chọn bản dựng',''),...library.timelines.map(t=>new Option(t.title+' · v'+t.revision,t.id)))
 $('sequences').value=sequence||''
 $('sequences').onchange=safely(async()=>{await flush();location.assign(route($('sequences').value))})
 navigation(selected);setLibrary(library.sources)
 $('new').onclick=safely(newDialog)
 $('save').onclick=safely(flush);$('undo').onclick=safely(()=>travel(undo,redo));$('redo').onclick=safely(()=>travel(redo,undo))
 $('history').onclick=safely(showHistory);$('settings').onclick=safely(configure)
 $('srt').onclick=safely(subtitles);$('export').onclick=safely(exportDialog)
 $('addTrack').onclick=safely(newTrack);$('mark').onclick=safely(editMarker)
 $('split').onclick=safely(()=>modify(d=>{selected=split(d,selected,preview.frame).id}))
 for(const id of ['delete','ripple'])$(id).onclick=safely(()=>modify(d=>{remove(d,selected,id==='ripple');selected=null}))
 $('zoom').oninput=drawTimeline
 $('fitTimeline').onclick=()=>{
  if(!doc)return
  const available=$('timelineScroll').clientWidth-parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--trackLabel'))-12
  const seconds=Math.max(lengthOf(doc)+doc.fps*2,doc.fps*8)/doc.fps
  if(seconds>0){$('zoom').value=Math.floor(available/seconds);drawTimeline();$('timelineScroll').scrollLeft=0}
 }
 $('play').onclick=()=>{audio.stopAudition();preview.toggle()};$('prev').onclick=()=>preview.frameStep(-1);$('next').onclick=()=>preview.frameStep(1)
 $('home').onclick=()=>{preview.pause();preview.seek(0)};$('end').onclick=()=>{preview.pause();preview.seek(preview.total)}
 $('editPreview').onclick=()=>preview.editView()
 $('full').onclick=safely(()=>$('monitor').requestFullscreen())
 $('import').onclick=()=>$('files').click()
 $('files').onchange=safely(()=>uploads($('files').files))
 $('search').oninput=drawMedia
 $('dropMedia').ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();$('dropMedia').classList.add('drag')}}
 $('dropMedia').ondragleave=()=>$('dropMedia').classList.remove('drag')
 $('dropMedia').ondrop=safely(e=>{e.preventDefault();$('dropMedia').classList.remove('drag');return uploads(e.dataTransfer.files)})
 events=new EventSource('./production-events/'+project)
 events.addEventListener('update',()=>refreshJobs().catch(()=>{}))
 setInterval(()=>refreshJobs().catch(()=>{}),4500)
 window.addEventListener('beforeunload',event=>{if(dirty||pending){event.preventDefault();event.returnValue=true}})
 window.addEventListener('pagehide',()=>events.close())
 window.addEventListener('keydown',e=>{
  if(!doc||e.defaultPrevented||document.querySelector('dialog[open]')||e.target.closest?.('input,select,textarea,button,a,[contenteditable],[role=separator]'))return
  const modifier=e.ctrlKey||e.metaKey
  if(e.key==='Escape'&&document.body.hasAttribute('data-timeline-focus'))$('timelineFocus').click()
  if(e.code==='Space'){e.preventDefault();audio.stopAudition();preview.toggle()}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();preview.frameStep(e.key==='ArrowLeft'?-1:1)}
  if(e.key.toLowerCase()==='s'&&selected&&!modifier)$('split').click()
  if(e.key.toLowerCase()==='m'&&!modifier){e.preventDefault();$('mark').click()}
  if(e.key==='Delete'&&selected)$('delete').click()
  if(modifier&&e.key.toLowerCase()==='z'){e.preventDefault();(e.shiftKey?$('redo'):$('undo')).click()}
  if(modifier&&e.key.toLowerCase()==='y'){e.preventDefault();$('redo').click()}
  if(modifier&&e.key.toLowerCase()==='s'){e.preventDefault();$('save').click()}
 })
 if(matchMedia('(max-width:650px)').matches)$('inspectPanel').open=false
 await loadSequence(sequence)
 if(params.has('audio'))audio.open(true)
 const jump=()=>{
  if(location.hash==='#audioWorkspace'){audio.open(true);$('audioWorkspace').scrollIntoView()}
  if(location.hash==='#export'){
   $('exportHistory').open=true
   $('exportHistory').scrollIntoView()
   if(doc)$('export').click()
  }
 }
 window.addEventListener('hashchange',jump)
 jump()
}
for(const [key,panelId] of [['media','timelineMedia'],['inspector','inspectPanel']]){
 const workspace=$('workspace'),panel=$(panelId),toggle=$(key+'Toggle'),divider=$(key+'Divider')
 const limits={min:165,max:420}
 const change=value=>{
  const fitted=Math.max(limits.min,Math.min(limits.max,value))
  workspace.style.setProperty('--kh-'+key+'-width',fitted+'px')
  divider.setAttribute('aria-valuenow',Math.round(fitted))
 }
 divider.setAttribute('aria-valuemin',limits.min)
 divider.setAttribute('aria-valuemax',limits.max)
 change(key==='media'?230:260)
 toggle.onclick=()=>{
  panel.hidden=!panel.hidden
  workspace.toggleAttribute('data-hide-'+key,panel.hidden)
  toggle.setAttribute('aria-expanded',!panel.hidden)
  if(!panel.hidden&&key==='inspector')panel.open=true
 }
 divider.onkeydown=event=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return
  event.preventDefault()
  const direction=(event.key==='ArrowLeft'?-1:1)*(key==='media'?1:-1)
  change(event.key==='Home'?limits.min:event.key==='End'?limits.max:Number(divider.getAttribute('aria-valuenow'))+direction*12)
 }
 divider.onpointerdown=event=>{
  if(event.button!==0)return
  divider.setPointerCapture(event.pointerId)
  const start=event.clientX,basis=panel.getBoundingClientRect().width
  divider.onpointermove=move=>change(basis+(move.clientX-start)*(key==='media'?1:-1))
 }
 divider.onlostpointercapture=()=>{divider.onpointermove=null}
}
$('timelineFocus').onclick=()=>{
 const active=document.body.toggleAttribute('data-timeline-focus')
 $('timelineFocus').setAttribute('aria-pressed',active)
 $('timelineFocus').textContent=active?'Thoát tập trung':'Tập trung'
}
boot().catch(error=>{notice(error.message);buttons()})
