const node=(tag,value='')=>{const el=document.createElement(tag);el.textContent=value;return el}
const label=(parent,title,value)=>{
 const text=Array.isArray(value)?value.filter(Boolean).map(x=>x.name||x).join(', '):value
 if(!text||typeof text!=='string')return
 const p=node('p')
 if(title)p.append(node('strong',title+' · '))
 p.append(text);parent.append(p)
}
function jump(title,file,id,section=''){
 const el=node('a',title)
 el.href='./'+file+'.html?id='+encodeURIComponent(id)+section
 return el
}
function section(parent,title,caption,idea=false){
 const box=node('div')
 box.className='result-card'+(idea?' idea':'')
 box.append(node('small',caption),node('h3',title))
 parent.append(box)
 return box
}
const lineup=()=>{const el=node('div');el.className='lineup';return el}

export function contentFor(s,step,sceneId,chapter){
 if(step==='ideas')return s.ideas.slice(-3)
 if(['screenplay','revision','dialogue'].includes(step))return s.proposal?.script||s.script
 if(step==='chapter')return s.intelligence?.chapters?.items?.[chapter]
 const target=['characters','environments'].includes(step)?'project':sceneId
 return s.intelligence?.proposals?.[step+':'+target]?.data||s[step]
}
function describe(parent,value,title){
 if(!value)return
 if(Array.isArray(value)){for(const item of value)describe(parent,item,title);return}
 if(typeof value==='string'){label(parent,title,value);return}
 if(typeof value!=='object')return
 const names={name:'Tên',description:'Mô tả',prompt:'Gợi ý',title:'Tiêu đề',summary:'Tóm tắt',action:'Hành động',beats:'Diễn biến',location:'Bối cảnh',appearance:'Ngoại hình',camera:'Máy quay',lighting:'Ánh sáng',notes:'Ghi chú',text:'Nội dung'}
 for(const [key,child] of Object.entries(value))if(!/^(id|sceneId|request|model|provider|template|revision)$/.test(key))describe(parent,child,names[key]||'')
}
export function renderResults(parent,view,step,data,{action,save,prepare}){
 parent.replaceChildren()
 if(!data||Array.isArray(data)&&!data.length)return
 const {studio:s,id}=view
 const caption=view.title+' · Bản '+view.rev
 const protectedDraft=s.status==='APPROVED'||!!s.proposal||s.locked.length>0
 if(step==='ideas'){
  for(const idea of data){
   const selected=s.selected.includes(idea.id)
   const box=section(parent,idea.title,selected?'Đã chọn · '+caption:caption,true)
   label(box,'',idea.synopsis||idea.logline)
   label(box,'Nhân vật',idea.characters)
   label(box,'Bối cảnh',idea.locations||idea.setting)
   label(box,'Điểm hấp dẫn',idea.hook||idea.usp)
   const tools=lineup()
   box.append(tools)
   if(protectedDraft){
    tools.append(jump('Xem bản đã bảo vệ trong Xưởng','studio',id))
    continue
   }
   const choose=async develop=>{
    if(!selected||s.selected.length!==1)await save({selected:[idea.id]})
    if(develop)await prepare('script')
   }
   const edit=action('Chỉnh sửa',()=>{
    const title=node('input'),summary=node('textarea')
    title.value=idea.title;summary.value=idea.logline
    title.setAttribute('aria-label','Tiêu đề ý tưởng')
    summary.setAttribute('aria-label','Tóm tắt ý tưởng')
    tools.replaceChildren(title,summary,action('Lưu bản nháp',async()=>{
     const updated={...idea,title:title.value.trim(),logline:summary.value.trim()}
     if(idea.synopsis)updated.synopsis=description.value.trim()
     await save({ideas:s.ideas.map(x=>x.id===idea.id?updated:x)})
    }))
    const description=node('textarea')
    if(idea.synopsis){
     description.setAttribute('aria-label','Nội dung')
     description.value=idea.synopsis
     tools.insertBefore(description,tools.lastChild)
    }
    title.focus()
   })
   tools.append(action('Chọn ý tưởng',()=>choose(false)),edit,action('Phát triển thành kịch bản',()=>choose(true)))
  }
 }else if(['screenplay','revision','dialogue'].includes(step)){
  const box=section(parent,data.title,(s.proposal?'Đề xuất chờ duyệt · ':'')+caption)
  label(box,'',data.summary||data.synopsis||data.logline)
  label(box,'Nhân vật',data.characters);label(box,'Địa điểm',data.locations)
  if(data.totalDuration)label(box,'Thời lượng dự kiến',data.totalDuration+' giây')
  for(const scene of data.scenes){
   box.append(node('h4',[scene.sceneNumber,scene.title,scene.duration&&scene.duration+' giây'].filter(Boolean).join(' · ')))
   label(box,'',scene.action);label(box,'Lời dẫn',scene.narration?.text)
   for(const line of scene.dialogue||[])label(box,line.speaker,line.line)
  }
  const tools=lineup()
  tools.append(jump(s.proposal?'Xem và duyệt đề xuất':'Chỉnh sửa và lưu bản nháp','studio',id,'#script'),
   jump('Nhân vật và bối cảnh','library',id),jump('Storyboard','storyboard',id))
  if(!s.proposal)tools.append(action('Tạo nhân vật',()=>prepare('characters')))
  box.append(tools)
 }else{
  const box=section(parent,'Nội dung đã lưu',caption)
  describe(box,data)
  box.append(jump('Tiếp tục trong Xưởng','studio',id))
 }
 const more=lineup()
 more.append(action('Tạo phiên bản khác',()=>prepare()))
 parent.append(more)
}
