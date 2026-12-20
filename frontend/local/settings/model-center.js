export const modelTabs={
 providers:'Nhà cung cấp', registry:'Danh sách model', routing:'Cấu hình theo nhiệm vụ', budgets:'Ngân sách',
 estimator:'Dự toán chi phí', history:'Lịch sử sử dụng', errors:'Nhật ký lỗi'
}
const portfolioTabs=['providers','registry','routing','estimator']
export function enabledTabs(portfolio){return Object.fromEntries(Object.entries(modelTabs).filter(([id])=>!portfolio||portfolioTabs.includes(id)))}

const text=(tag,value,cls)=>{
 const element=document.createElement(tag)
 element.textContent=value??''
 if(cls)element.className=cls
 return element
}
const area=(cls,...children)=>{const el=text('div','',cls);el.append(...children);return el}
const labeled=(name,control)=>{const el=text('label',name);el.append(control);return el}
const select=items=>{const el=document.createElement('select');for(const [value,name] of items)el.add(new Option(name,value));return el}
const input=(type,value='',min,max)=>{
 const el=document.createElement('input')
 el.type=type;el.value=value
 if(min!==undefined){el.min=min;el.max=max;el.step='1'}
 return el
}
const button=(name,action)=>{const el=text('button',name);el.type='button';el.onclick=action;return el}
const price=value=>value==null?'Chưa có dữ liệu giá':
 (value/1_000_000_000).toLocaleString('vi',{minimumFractionDigits:2,maximumFractionDigits:9})+' USD'
const format=(n)=>n.toLocaleString('vi')
const stateLabel={
 INVALID_API_KEY:'Khóa không hợp lệ',QUOTA_EXCEEDED:'Hết hạn mức',RATE_LIMITED:'Quá nhiều yêu cầu',INSUFFICIENT_CREDITS:'Không đủ số dư',
 CONNECTION_ERROR:'Chưa kết nối',MODEL_UNAVAILABLE:'Model không khả dụng',DISABLED:'Đã tắt',MAINTENANCE:'Đang bảo trì',
 AVAILABLE:'Có trong kho',UNVERIFIED:'Quyền tài khoản chưa xác minh',DEPRECATED:'Đã thông báo ngừng',UNAVAILABLE:'Không khả dụng',
 FIXTURE:'Dữ liệu Mock',MOCK_FIXTURE:'Dự toán mô phỏng',PUBLIC_DOCS:'Có trong tài liệu',LOCAL_IMPLEMENTATION:'Xử lý trên máy',
 NOT_CONFIGURED:'Chưa cấu hình',READY:'Đã kiểm tra kết nối',UNKNOWN:'Chưa đối soát',RESERVED:'Đã giữ ngân sách',
 SUBMITTING:'Đang gửi',PENDING:'Đang chờ',SETTLED:'Đã ghi nhận',RELEASED:'Đã giải phóng',NOT_REQUESTED:'Không sử dụng'
}
async function request(route,body){
 const response=await fetch('./'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 const result=await response.json()
 if(!response.ok)throw Error(result.error)
 return result
}
const api=(op,params={})=>request('ai-settings',{op,...params})

function table(headers,rows,responsive=false){
 const head=document.createElement('thead'),body=document.createElement('tbody')
 const headings=document.createElement('tr')
 for(const title of headers){const cell=text('th',title);cell.scope='col';headings.append(cell)}
 head.append(headings)
 for(const row of rows){
  const line=document.createElement('tr')
  for(const [index,value] of row.entries()){
   const cell=text('td',value instanceof Node?'':value)
   if(value instanceof Node)cell.append(value)
   if(responsive)cell.dataset.label=headers[index]
   line.append(cell)
  }
  body.append(line)
 }
 const el=document.createElement('table');el.append(head,body)
 if(responsive){
  el.setAttribute('role','table')
  for(const node of el.querySelectorAll('thead, tbody, tr, th, td'))
   node.setAttribute('role',({THEAD:'rowgroup',TBODY:'rowgroup',TR:'row',TH:'columnheader',TD:'cell'})[node.tagName])
 }
 return area(responsive?'aiTableScroll aiResponsiveModels':'aiTableScroll',el)
}
function link(url){const el=text('a','Tài liệu chính thức');el.href=url;el.target='_blank';el.rel='noopener noreferrer';return el}
function providerList(card,registry,access){
 const rows=registry.providers.map(item=>{
  const entries=access.entries.filter(x=>x.provider===item.id)
  const checked=entries.map(x=>x.checkedAt).filter(Boolean).sort().at(-1)
  return [item.name,item.type,item.adapter?'Có adapter':'Chưa có adapter',stateLabel[item.connection],
   entries.some(x=>x.hasKey)||access.privateText?.includes(item.id)||access.shared?.includes(item.id)?'Đã lưu khóa':
    access.vault?.saved.includes(item.id)?'Đã ghi nhớ trên máy':'Chưa nhập',checked?new Date(checked).toLocaleString('vi'):'Chưa kiểm tra',
   registry.models.filter(model=>model.providerId===item.id).map(model=>model.category).filter((value,i,all)=>all.indexOf(value)===i).join(', ')||'—',
   item.mode==='CLOUD'&&item.documentedModels!=null?item.documentedModels+' / '+item.verifiedModels:'—',item.docs?link(item.docs):'—']
 })
 card.append(table(['Nhà cung cấp','Loại','Thực thi','Kết nối','API key','Lần kiểm tra','Nhóm','Model công bố / đã kết nối','Tài liệu'],rows))
}

function modelStatus(m){
 if(m.mode!=='CLOUD')return stateLabel[m.verification]
 if(m.implemented==null)return stateLabel[m.availability]+' · '+stateLabel[m.verification]
 const lifecycle=['DEPRECATED','UNAVAILABLE','DISABLED'].includes(m.availability)?stateLabel[m.availability]:null
 return [lifecycle,m.implemented?'Có adapter':'Chỉ có trong danh mục',
  m.keySaved&&'Đã lưu khóa',m.implemented&&(stateLabel[m.connectionState]||'Chưa xác minh kết nối'),
  m.modelAccess===true?'Có quyền truy cập model':m.modelAccess===false?'Không truy cập được model':null,
  !m.price&&'Chưa xác định chi phí',
  m.generatedInSession?'Đã tạo nội dung trong phiên':m.accountAccess==='READY'?'Chưa tạo nội dung trong phiên':null
 ].filter(Boolean).join(' · ')
}

function modelList(card,registry){
 const search=input('search'),category=select([['','Tất cả'],...[...new Set(registry.models.map(m=>m.category))].map(group=>[group,group])])
 const capability=select([['','Tất cả'],...[...new Set(registry.models.flatMap(m=>m.capabilities))].sort().map(value=>[value,value])])
 const cost=select([['','Mọi mức'],['known','Có giá công bố'],['unknown','Chưa có dữ liệu giá']])
 const resolution=select([['','Tất cả'],...[...new Set(registry.models.flatMap(m=>m.limits.resolutions??[]))].map(value=>[String(value),String(value)])])
 const sort=select([['name','Tên model'],['provider','Nhà cung cấp']])
 const results=area('');const selected=new Set()
 function detail(models){
  const dialog=document.createElement('dialog');dialog.className='kh-dialog';dialog.setAttribute('aria-label','Chi tiết model')
  dialog.append(text('h2',models.length>1?'So sánh model':'Chi tiết model'))
  for(const item of models){
   const limits=Object.entries(item.limits).map(([key,value])=>key+' '+(Array.isArray(value)?value.join(', '):value)).join(' · ')
   const rate=item.price?item.price.rates.map(row=>price(row.amount)+' / '+format(row.per)+' '+row.unit).join(' · '):price(null)
   dialog.append(text('h3',item.name+' · '+item.providerId),text('p',item.providerModelId+' · '+stateLabel[item.verification]),
    text('p',modelStatus(item)),text('p',item.capabilities.join(', ')),text('p',limits||'Giới hạn chưa xác minh'),text('p',rate))
   if(item.mode==='CLOUD')dialog.append(text('p','Chất lượng đầu ra cần được người dùng nghiệm thu riêng.'))
   if(item.docs)dialog.append(link(item.docs))
  }
  dialog.append(button('Đóng',()=>dialog.close()))
  dialog.onclose=()=>dialog.remove()
  document.body.append(dialog);dialog.showModal()
 }
 const compare=button('So sánh model',()=>detail(registry.models.filter(model=>selected.has(model.id))))
 function refresh(){
  const keyword=search.value.trim().toLowerCase()
  const rows=registry.models.filter(m=>(m.name+' '+m.providerModelId+' '+m.providerId).toLowerCase().includes(keyword)&&
   (!category.value||category.value===m.category)&&(!capability.value||m.capabilities.includes(capability.value))&&
   (!cost.value||(cost.value==='known')===Boolean(m.price))&&(!resolution.value||m.limits.resolutions?.map(String).includes(resolution.value)))
  rows.sort((a,b)=>sort.value==='provider'?a.providerId.localeCompare(b.providerId):a.name.localeCompare(b.name,'vi'))
  results.replaceChildren(...(rows.length?[table(['So sánh','Model','Nhóm và khả năng','Giá','Trạng thái','Thao tác'],rows.map(m=>{
   const choice=input('checkbox');choice.checked=selected.has(m.id);choice.setAttribute('aria-label','So sánh '+m.id)
   choice.onchange=()=>{if(choice.checked)selected.add(m.id);else selected.delete(m.id);compare.disabled=selected.size<2}
   const choose=text('a','Đặt mặc định');choose.href='#routing?model='+encodeURIComponent(m.id)
   return [choice,m.name+' · '+m.providerId,m.category+' · '+m.capabilities.join(', '),m.price?'Có giá công bố':m.mode==='CLOUD'?price(null):'0 USD API',
    modelStatus(m),area('lineup',button('Chi tiết',()=>detail([m])),
     ...(['DEPRECATED','UNAVAILABLE','DISABLED'].includes(m.availability)?[]:[choose]))]
  }),true)]:[text('p','Không có model phù hợp.','kh-empty')]))
  compare.disabled=selected.size<2
 }
 card.append(area('pairs',labeled('Tìm model',search),labeled('Nhóm nội dung',category),labeled('Khả năng',capability),
  labeled('Mức giá',cost),labeled('Độ phân giải',resolution),labeled('Sắp xếp',sort)),compare,results)
 for(const el of [search,category,capability,cost,resolution,sort])el.oninput=refresh
 refresh()
}

const projectPicker=async()=>select([['','Chọn dự án'],...(await request('list',{})).filter(p=>p.status==='ACTIVE').map(p=>[p.id,p.title])])
function status(card){const el=text('p','');el.setAttribute('role','status');card.append(el);return el}
function action(fn,message){return async()=>{try{await fn()}catch(e){message.textContent=e.message}}}
async function routing(card,registry,prefill){
 const portfolio=registry.portfolio
 const routingScopes=portfolio?[['APP','Ứng dụng']]:[['APP','Ứng dụng'],['GROUP','Nhóm'],['PROJECT','Dự án'],['SHOT','Shot']]
 const scope=select(routingScopes),project=portfolio?select([]):await projectPicker(),shot=input('text')
 const task=select(Object.entries(registry.tasks).map(([key,[,,name]])=>[key,name])),model=select([])
 const target=area('pairs',labeled('Phạm vi',scope),labeled('Nhiệm vụ',task)),
  context=area('pairs',labeled('Dự án',project),labeled('ID shot',shot))
 const note=text('p','')
 card.append(target,context,labeled('Model mặc định',model),note)
 const message=status(card)
 let loadVersion=0
 const canSave=()=>registry.portfolioMode!=='official'&&
  (!['PROJECT','SHOT'].includes(scope.value)||Boolean(project.value))&&(scope.value!=='SHOT'||Boolean(shot.value.trim()))
 const refresh=action(async()=>{
  const version=++loadVersion
  const [group,capability]=registry.tasks[task.value]
  context.hidden=!['PROJECT','SHOT'].includes(scope.value)
  shot.parentElement.hidden=scope.value!=='SHOT'
  save.disabled=true
  const current=await api('routing',{project:context.hidden?null:project.value||null})
  if(loadVersion!==version)return
  const entry=current.find(row=>row.scope===scope.value&&row.task===(scope.value==='GROUP'?group:task.value)&&
   (scope.value!=='SHOT'||row.target===shot.value.trim())&&(context.hidden||row.project===project.value))
  const list=registry.models.filter(m=>m.category===group&&m.capabilities.includes(capability)&&!['DEPRECATED','UNAVAILABLE','DISABLED'].includes(m.availability))
  model.replaceChildren(new Option('Theo mặc định cấp dưới',''),...list.map(m=>new Option(m.name+' · '+m.providerId,m.id)))
  const preferred=prefill??entry?.model
  prefill=null
  if(list.some(m=>m.id===preferred))model.value=preferred
  model.dataset.revision=entry?.revision??0
  note.textContent='Ưu tiên tác vụ, shot, dự án, nhóm, ứng dụng. Mỗi mặc định áp dụng trong cùng chế độ thực thi.'
  save.disabled=!canSave()
 },message)
 const suggested=registry.models.find(m=>m.id===prefill)
 if(suggested){
  task.value=Object.keys(registry.tasks).find(key=>registry.tasks[key][0]===suggested.category&&suggested.capabilities.includes(registry.tasks[key][1]))??task.value
 }
 for(const el of [scope,project,shot,task])el.onchange=refresh
 const save=button('Lưu lựa chọn model',async()=>{
  const version=loadVersion
  save.disabled=true
  try{
   await api('save-routing',{scope:scope.value,task:task.value,project:project.value,shot:shot.value.trim(),model:model.value||null,revision:Number(model.dataset.revision)})
   await refresh();message.textContent='Đã lưu lựa chọn model.'
  }catch(e){message.textContent=e.message}
  finally{if(version===loadVersion)save.disabled=!canSave()}
 })
 card.append(save)
 await refresh()
}

async function budgetPanel(card,registry){
 const project=await projectPicker(),scope=select([['PROJECT','Dự án'],['RUN','Lần sản xuất'],['STAGE','Công đoạn'],['SHOT','Shot'],['PROVIDER','Nhà cung cấp']])
 const target=input('text'),cap=input('text'),warn=input('number',80,0,100),parallel=input('number',1,1,32)
 const retries=input('number',0,0,30),regenerations=input('number',0,0,1000)
 target.setAttribute('list','budgetProviders')
 const list=document.createElement('datalist');list.id='budgetProviders';list.append(...registry.providers.filter(p=>p.mode==='CLOUD').map(p=>new Option(p.name,p.id)))
 const result=area('')
 const layout=area('pairs',labeled('Dự án',project),labeled('Phạm vi',scope),labeled('Đích (ID, ID lần chạy/CÔNG_ĐOẠN hoặc mã provider)',target),
  labeled('Giới hạn USD',cap),labeled('Cảnh báo (%)',warn),labeled('Số việc có phí đồng thời',parallel),
  labeled('Lượt thử lại tối đa',retries),labeled('Lượt tạo lại tối đa',regenerations))
 card.append(layout,list,result)
 const message=status(card)
 const load=action(async()=>{
  target.parentElement.hidden=scope.value==='PROJECT'
  const budgets=project.value?await api('budgets',{project:project.value}):[]
  const current=budgets.find(x=>x.scope===scope.value&&x.target===(scope.value==='PROJECT'?project.value:target.value.trim()))
  cap.dataset.revision=current?.revision??0
  if(current){
   cap.value=(current.cap/1_000_000_000).toFixed(9)
   warn.value=current.warn;parallel.value=current.parallel;retries.value=current.retries;regenerations.value=current.regenerations
  }else cap.value=''
  result.replaceChildren(budgets.length?table(['Phạm vi','Đích','Giới hạn','Đã giữ','Đã dùng','Còn lại'],
   budgets.map(x=>[x.scope,x.target,price(x.cap),price(x.held),price(x.spent),price(x.remaining)])):text('p','Chưa có ngân sách được đặt.'))
 },message)
 project.onchange=scope.onchange=target.onchange=load
 card.append(button('Lưu ngân sách',action(async()=>{
  await api('save-budget',{project:project.value,scope:scope.value,target:target.value.trim(),usd:cap.value.trim(),warn:+warn.value,
   parallel:+parallel.value,retries:+retries.value,regenerations:+regenerations.value,revision:Number(cap.dataset.revision)})
  await load();message.textContent='Đã lưu ngân sách.'
 },message)))
 await load()
}

const quantityFields={
 seconds:['Thời lượng timeline (giây)',12,7200],scenes:['Số scene',1,2000],shots:['Số shot',3,2000],aiShots:['Shot tạo bằng AI',3,2000],
 reuseShots:['Shot dùng media có sẵn',0,2000],providerSeconds:['Thời lượng clip provider (giây)',4,120],images:['Ảnh storyboard',0,10000],
 references:['Ảnh tham chiếu',0,10000],regenerations:['Lượt tạo lại dự kiến',0,4000],reservePercent:['Dự phòng (%)',10,100],
 inputTokens:['Token vào kịch bản',0,10000000],outputTokens:['Token ra kịch bản',0,10000000],cachedTokens:['Token cache',0,10000000],
 analysisInput:['Token vào phân tích',0,10000000],analysisOutput:['Token ra phân tích',0,10000000],
 characters:['Ký tự lời thoại',0,1000000],speechSeconds:['Giây giọng nói',0,7200],musicSeconds:['Giây nhạc',0,7200],
 sfxSeconds:['Giây hiệu ứng',0,7200],visionRequests:['Lượt Vision',0,10000],lipSyncSeconds:['Giây lip-sync',0,7200]
}
const priceGroups={text:['text','Kịch bản'],analysis:['text','Phân tích'],image:['image','Hình ảnh'],video:['video','Video'],
 speech:['audio','Giọng nói'],music:['music','Âm nhạc'],sfx:['sfx','Hiệu ứng'],vision:['vision','Vision'],lipSync:['lip-sync','Lip-sync']}
function estimatePanel(card,registry){
 const fields=Object.fromEntries(Object.entries(quantityFields).map(([key,[,value,max]])=>[key,input('number',value,0,max)]))
 const simulation=input('checkbox');simulation.checked=registry.portfolio;simulation.disabled=registry.portfolio
 const durations=input('text'),budget=input('text'),vnd=input('number','',1,1_000_000)
 const resolution=select([['','Chưa chọn'],['360p','360p'],['720p','720p'],['1080p','1080p'],['4K','4K']])
 const audio=input('checkbox')
 const choices=Object.fromEntries(Object.entries(priceGroups).map(([key,[category,label]])=>[key,labeled('Model '+label,
  select([['','Chưa chọn'],...registry.models.filter(m=>m.category===category).map(m=>[m.id,m.name+' · '+m.providerId])]))]))
 const advanced=document.createElement('details')
 advanced.append(text('summary','Model, âm thanh và khối lượng chi tiết'),
  area('pairs',...Object.entries(quantityFields).slice(6).map(([key,[label]])=>labeled(label,fields[key])),...Object.values(choices),
   labeled('Độ phân giải',resolution),labeled('Tạo âm thanh gốc',audio)))
 card.append(area('pairs',...Object.entries(quantityFields).slice(0,6).map(([key,[label]])=>labeled(label,fields[key])),
  labeled('Thời lượng từng shot (ngăn bằng dấu phẩy)',durations),labeled('Ngân sách USD',budget),labeled('Tỷ giá VND/USD nhập tay',vnd)),
  advanced,labeled('Dùng bảng giá fixture Mock',simulation))
 const result=area('');const message=status(card)
 async function calculate(compare){
  const base={...Object.fromEntries(Object.entries(fields).map(([key,el])=>[key,Number(el.value)])),simulate:simulation.checked,
   models:Object.fromEntries(Object.entries(choices).map(([key,label])=>[key,label.querySelector('select').value])),
   attributes:{resolution:resolution.value,audio:audio.checked}}
  if(durations.value.trim())base.shotSeconds=durations.value.split(',').map(s=>Number(s.trim()))
  if(budget.value)base.budget=budget.value.trim()
  if(vnd.value)base.vndPerUsd=Number(vnd.value)
  const chosen=await api('estimate',{input:base})
  const label=text('p',stateLabel[chosen.basis]??'Dự toán theo bảng giá công bố')
  const duration=text('p','Timeline '+format(chosen.timelineSeconds)+' giây · Provider '+format(chosen.generationSeconds)+' giây')
  const totals=text('p',(chosen.total==null?'Phần đã có giá '+price(chosen.subtotal)+' · ':'')+
   'Dự phòng '+price(chosen.reserve)+' · Tổng '+price(chosen.total)+
   (chosen.vnd==null?'':' · '+format(chosen.vnd)+' VND (người dùng nhập '+format(Number(vnd.value))+' VND/USD lúc '+new Date().toLocaleString('vi')+')')+(chosen.overBudget?' · Vượt ngân sách':''))
  result.replaceChildren(label,duration,table(['Hạng mục','Dự toán'],chosen.lines.map(r=>[priceGroups[r.id][1],price(r.amount)+(r.state==='PARTIAL'?' · chỉ tính đầu ra':'')])),totals)
  if(!compare)return
  const scenarios=[
   ['Toàn bộ video AI',base.shots,0,0],['Tiết kiệm · Kết hợp media',Math.ceil(base.shots*.2),Math.floor(base.shots*.8),0],
   ['Cân bằng · Kết hợp ảnh',Math.ceil(base.shots*.5),0,Math.floor(base.shots*.5)],
   ['Chất lượng cao · Thêm Vision',base.shots,0,0],['Chỉ tạo lại shot lỗi',0,base.shots,0]
  ]
  const rows=await Promise.all(scenarios.map(async([name,aiShots,reuseShots,images],i)=>{
   const result=await api('estimate',{input:{...base,aiShots,reuseShots,images:base.images+images,
    visionRequests:i===3?Math.max(base.shots,base.visionRequests):base.visionRequests}})
   return [name,result.generationSeconds,price(result.total)]
  }))
  result.append(text('p','Các phương án dùng cùng bảng giá. Chất lượng là cấu hình sản xuất, chưa có điểm benchmark.'),
   table(['Phương án','Giây provider','Dự toán'],rows))
 }
 card.append(area('lineup',button('Tính dự toán',action(()=>calculate(false),message)),button('So sánh phương án',action(()=>calculate(true),message))),result)
}

async function history(card,errors){
 const rows=await api(errors?'errors':'history')
 card.append(text('p','Nhật ký gateway có định danh yêu cầu và trạng thái chi phí. Chi phí cũ của Xưởng biên kịch nằm trong Chi phí và hạn mức.'))
 card.append(rows.length?table(['Cập nhật','Nhiệm vụ','Model','Trạng thái','Đã giữ','Thực tế','Hoàn trả','Mã lỗi','ID yêu cầu'],
  rows.map(r=>[r.updated,r.task,r.model,stateLabel[r.state]??r.state,price(r.reserved),price(r.actual),price(r.refunded),r.error_code??'—',r.id])):
  text('p','Chưa có yêu cầu trong nhật ký này.','kh-empty'))
}

export async function renderModelCenter(card,tab,access,prefill){
 card.setAttribute('aria-busy','true')
 const loading=text('p','Đang đọc danh mục trên máy…');card.append(loading)
 try{
  const registry=await api('catalog')
  loading.remove()
  if(tab==='providers')providerList(card,registry,access)
  if(tab==='registry')modelList(card,registry)
  if(tab==='routing')await routing(card,registry,prefill)
  if(tab==='budgets')await budgetPanel(card,registry)
  if(tab==='estimator')estimatePanel(card,registry)
  if(tab==='history'||tab==='errors')await history(card,tab==='errors')
 }catch(e){loading.textContent=e.message;card.append(loading)}
 finally{card.removeAttribute('aria-busy')}
}
