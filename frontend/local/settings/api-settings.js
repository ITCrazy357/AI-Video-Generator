import {access} from '../../common/ai-ui.js'
import {groups,providers} from '../../../shared/ai-contract.mjs'
import {enabledTabs,modelTabs,renderModelCenter} from './model-center.js'
import {renderTextTest} from './text-test.js'
const $=x=>document.querySelector(x),panel=$('main section')
const tabs={overview:'Tổng quan',...Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v[1]])),cost:'Chi phí và hạn mức'}
const links={
 openrouter:['https://openrouter.ai/settings/keys','https://openrouter.ai/settings/credits'],
 openai:['https://platform.openai.com/api-keys','https://platform.openai.com/settings/organization/billing/overview']
}
let models={}
let state,tab,busy=false
const node=(name,text,cls='')=>{const n=document.createElement(name);n.textContent=text;n.className=cls;return n}
function error(e){$('[role=alert]').textContent=e.message}
function back(){
 if(window.opener&&!window.opener.closed){
  window.opener.postMessage('kh-access-refresh',location.origin)
  window.opener.focus();window.close()
 }
 else location.assign('./')
}
$('#back').onclick=back
function summary(card,name,model,badge,hash){
 const row=node('div','','summary'),title=node(hash?'a':'b',name)
 if(hash)title.href='#'+hash
 title.append(node('small',model));row.append(title,node('span',badge,'badge'));card.append(row)
}
const shortcuts={overview:'Kết nối','text-testing':'Kiểm thử AI văn bản',estimator:'Dự toán chi phí'}
const extraGroups=[
 ['Dịch vụ AI',Object.keys(groups)],
 ['Quản lý model',['providers','registry','routing']],
 ['Chi phí và hoạt động',['budgets','cost','history','errors']]
]
function renderNavigation(navigation,active){
 const nav=$('#settingsNav')
 nav.replaceChildren()
 function link(id,title){
  const a=node('a',title)
  a.href='#'+id
  if(id===active)a.setAttribute('aria-current','page')
  return a
 }
 for(const [id,title] of Object.entries(shortcuts))if(navigation[id])nav.append(link(id,title))
 const more=node('details','','api-more'),toggle=node('summary','Nâng cao')
 if(!Object.hasOwn(shortcuts,active))toggle.classList.add('selected')
 const menu=node('div','','api-menu')
 for(const [title,ids] of extraGroups){
  const items=ids.filter(id=>navigation[id])
  if(!items.length)continue
  const list=node('div','')
  list.append(node('b',title))
  for(const id of items)list.append(link(id,navigation[id]))
  menu.append(list)
 }
 more.append(toggle,menu);nav.append(more)
 nav.onclick=e=>{if(e.target.closest('a'))more.open=false}
 nav.onkeydown=e=>{if(e.key==='Escape'&&more.open){more.open=false;toggle.focus()}}
 nav.onfocusout=e=>{if(!nav.contains(e.relatedTarget))more.open=false}
}
document.addEventListener('click',e=>{
 const menu=$('.api-more')
 if(menu&&!menu.contains(e.target))menu.open=false
})
function render(message=''){
 const navigation={overview:tabs.overview,...enabledTabs(state.portfolio),...(!state.portfolio?{'text-testing':'Kiểm thử AI văn bản'}:{}),
  ...Object.fromEntries(Object.entries(tabs).slice(1))}
 const [section,parameters]=location.hash.slice(1).split('?')
 const page=Object.hasOwn(navigation,section)?section:'overview'
 tab=page==='overview'&&!state.portfolio?'text':page
 $('[role=alert]').textContent=''
 const primary=Object.hasOwn(groups,tab)||tab==='overview'
 renderNavigation(navigation,primary?'overview':tab)
 const card=node('article','')
 card.append(node('h2',primary&&!state.portfolio?'Kết nối '+tabs[tab]:navigation[tab]))
 panel.replaceChildren(card)
 $('#back').textContent='Quay lại'
 if(tab==='text-testing'){renderTextTest(card,state).catch(error);return}
 if(Object.hasOwn(modelTabs,tab)){
  renderModelCenter(card,tab,state,new URLSearchParams(parameters).get('model'))
  return
 }
 if(state.portfolio){
  const demo=state.portfolioMode==='demo'
  card.append(node('p',demo?'Bản Demo dùng dữ liệu mô phỏng. Bạn có thể thử mà không cần nhập khóa.':'Xưởng công khai không nhận API key. Hãy mở ứng dụng Local để kết nối AI.'))
  const more=node('details','')
  more.append(node('summary','Xem các nhóm AI khác'))
  for(const x of state.entries.filter(x=>tab==='overview'||x.group===tab)){
   summary(tab==='overview'&&x.group!=='text'?more:card,tabs[x.group],x.mode==='mock'?'Mock':'Chưa chọn model',x.reason,x.group)
  }
  if(tab==='overview')card.append(more)
  else {const back=node('a','Về tổng quan');back.href='#overview';card.append(back)}
  return
 }
 if(tab==='cost'){
  card.append(node('p','Nhật ký trên máy, không cộng bản phục hồi. Chi phí chưa rõ không được tính là 0. Xem ngân sách từng dự án trong Xưởng → Cấu hình.'))
  for(const x of state.usage)summary(card,x.provider+' / '+x.model,x.requests+' lượt · '+x.unknown+' chưa rõ',x.cost===null?'Chưa rõ':x.cost.toFixed(5)+' USD')
  for(const x of state.entries)summary(card,tabs[x.group],balance(x),'Cấu hình →',x.group)
  return
 }
 const entry=state.entries.find(x=>x.group===tab)
 card.classList.add('api-setup')
 card.insertAdjacentHTML('beforeend',`
 <span class="badge" id="state"></span>
 <p class="intro" id="intro"></p>
 <div class="api-step">
  <h3>Chọn dịch vụ</h3>
  <div class="service-fields">
   <label>Chế độ<select id="mode"><option value="cloud">Cloud · Dùng API</option><option value="mock">Mock · Dùng thử</option><option value="local">Local · Trên máy</option></select></label>
   <label id="providerField">Nhà cung cấp<select id="provider"></select></label>
   <label id="modelField">Model<input id="model" list="choices" autocomplete="off" placeholder="Chọn hoặc nhập mã model"><datalist id="choices"></datalist></label>
  </div>
  <p id="support"></p>
 </div>
 <div class="api-step" id="credentials">
  <h3><label for="secret">API key</label></h3>
  <div class="password"><input id="secret" type="password" autocomplete="new-password" spellcheck="false" placeholder="Dán khóa của nhà cung cấp đã chọn"><button id="show" aria-controls="secret">Hiện</button></div>
  <div class="key-links"><small>Khóa chỉ được giữ trong phiên này.</small><a id="keys" target="_blank" rel="noopener noreferrer">Lấy API key</a></div>
  <label class="share-key"><input id="shared" type="checkbox"> Dùng chung khóa cho các nhóm cùng nhà cung cấp</label>
  <small id="sharing"></small>
 </div>
 <div class="api-step">
  <h3 id="actionTitle">Kiểm tra kết nối</h3>
  <p id="reason"></p><p id="message" role="status"></p>
  <div class="lineup"><button class="aiPrimary" id="test">Kiểm tra kết nối</button><button id="save">Lưu cấu hình</button><a id="continueTest" href="#text-testing">Thử tạo 3 ý tưởng →</a></div>
  <details id="management"><summary>Quản lý khóa và hạn mức</summary>
   <small id="balance"></small>
   <div class="lineup"><button id="replace">Thay đổi API key</button><button id="disconnect">Ngắt kết nối</button><button id="revoke">Thu hồi khóa chung</button><a id="billing" target="_blank" rel="noopener noreferrer">Thanh toán</a></div>
  </details>
 </div>`)
 $('#intro').textContent=tab==='text'?'Chỉ cần một nhà cung cấp để viết kịch bản. Các dịch vụ khác nằm trong Nâng cao.':'Cài đặt riêng cho nhóm này. Chọn Kết nối để quay về AI văn bản.'
 const mode=$('#mode'),provider=$('#provider'),model=$('#model'),key=$('#secret'),shared=$('#shared')
 const ready=entry.state==='READY'
 $('#state').textContent=ready?'READY':({MOCK:'Đang mô phỏng',LOCAL_READY:'Sẵn sàng',NOT_CONFIGURED:'Chưa kết nối',MISSING_API_KEY:'Thiếu khóa'})[entry.state]||'Cần kiểm tra'
 $('#state').dataset.ready=String(ready)
 $('#state').setAttribute('aria-label',entry.reason)
 $('#continueTest').hidden=!ready||tab!=='text'
 $('#balance').textContent=balance(entry)
 $('#message').textContent=message
 $('#reason').textContent=message===entry.reason||entry.state==='NOT_CONFIGURED'?'':entry.reason
 if(entry.allowed)$('#back').textContent='Quay lại và tiếp tục'
 mode.value=entry.mode
 function sharing(){
  $('#sharing').textContent=shared.checked?(state.shared.includes(provider.value)?'Có khóa chung. Để trống để dùng lại. Nhập khóa mới sẽ thay cho các nhóm dùng chung.':'Nhập khóa để tạo khóa chung.'):''
 }
 function reset(){
  key.value='';key.type='password';$('#show').textContent='Hiện'
  const cloud=mode.value==='cloud',p=provider.value
  shared.checked=entry.provider===p&&entry.shared
  $('#providerField').hidden=!cloud
  $('#modelField').hidden=mode.value==='mock'
  $('#credentials').hidden=$('#replace').hidden=$('#billing').hidden=!cloud
  $('#management').hidden=!entry.provider&&!cloud
  $('#disconnect').hidden=!entry.provider
  $('#test').hidden=!cloud&&mode.value==='mock'||cloud&&(!entry.implemented||!state.enabled)
  $('#save').classList.toggle('aiPrimary',$('#test').hidden)
  $('#save').textContent=$('#test').hidden?'Lưu cấu hình':'Chỉ lưu'
  $('#actionTitle').textContent=$('#test').hidden?'Lưu lựa chọn':'Kiểm tra kết nối'
  $('#secret').placeholder=entry.hasKey&&p===entry.provider?'Để trống để giữ khóa đã lưu':'Dán khóa '+(providers[p]||'')+' tại đây'
  $('#revoke').hidden=!entry.shared
  $('#choices').replaceChildren(...(tab==='text'?models[p]||[]:[]).map(x=>new Option(x,x)))
  model.value=entry.provider===p&&entry.model?entry.model:tab==='text'&&cloud?models[p]?.[0]??'':mode.value==='mock'?'mock':''
  model.disabled=mode.value==='mock'
  if(cloud){$('#keys').href=links[p][0];$('#billing').href=links[p][1]}
  const support=$('#support')
  if(mode.value==='mock')support.textContent=['text','image','video'].includes(tab)?'MOCK • Không gọi API, không phát sinh phí.':'Chưa hỗ trợ kết nối'
  else if(!cloud)support.textContent='Chỉ kiểm tra được danh mục trên máy. Chưa hỗ trợ tạo nội dung.'
  else if(!entry.implemented)support.textContent='Chưa hỗ trợ kết nối. Bạn chưa cần nhập khóa cho dịch vụ này.'
  else if(!state.enabled)support.textContent='Kết nối thật đang tắt. Để kiểm tra, mở Mo-kiem-thu-AI-van-ban.cmd rồi nhập khóa tại đó.'
  else support.textContent='Kiểm tra chỉ xác minh khóa và model. Mỗi lần tạo nội dung cần xác nhận riêng.'
  sharing()
 }
 function setup(){
  provider.replaceChildren(...(mode.value==='cloud'?['openai','openrouter']:[mode.value]).map(x=>new Option(providers[x],x)))
  if(entry.mode===mode.value&&entry.provider)provider.value=entry.provider
  reset()
 }
 setup();mode.onchange=setup;provider.onchange=reset;shared.onchange=sharing
 card.addEventListener('input',()=>{
  $('#state').dataset.ready='false';$('#continueTest').hidden=true
  $('#message').textContent=''
  $('#reason').textContent='';$('#balance').textContent='';$('#state').textContent='Chưa lưu'
  $('#back').textContent='Quay lại'
 })
 $('#show').onclick=()=>{key.type=key.type==='password'?'text':'password';$('#show').textContent=key.type==='password'?'Hiện':'Ẩn'}
 $('#replace').onclick=()=>{key.value='';key.type='password';$('#show').textContent='Hiện';key.focus()}
 async function submit(op,revoke=false){
  if(busy)return
  busy=true;card.inert=true
  const group=tab,secret=key.value.trim();key.value=''
  $('#message').textContent='Đang xử lý…'
  try{
   state=await access({op,group,mode:mode.value,provider:provider.value,model:model.value.trim(),shared:shared.checked,revoke},op==='disconnect'?'':secret)
   const result=state.entries.find(x=>x.group===group)
   if(!card.isConnected)return
   render(op==='save'?'Đã lưu cấu hình trong phiên.':op==='disconnect'?'Đã ngắt kết nối.':result.message)
  }catch(e){if(card.isConnected){$('#message').textContent=e.message;$('#message').className='failure'}}
  finally{busy=false;card.inert=false}
 }
 for(const op of ['save','test','disconnect'])$('#'+op).onclick=()=>submit(op)
 $('#revoke').onclick=()=>submit('disconnect',true)
 if(page!=='overview'&&mode.value==='cloud')key.focus({preventScroll:true})
}
function balance(x){return 'Số dư '+(x.credits==null?'chưa rõ':x.credits+' USD')+' · Hạn mức '+(x.limit==null?'chưa rõ':x.limit+' USD')}
async function load(){
 try{
  state=await access({op:'list'})
  const response=await fetch('./ai-settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'catalog'})})
  const catalog=response.ok?await response.json():{models:[]}
  models=Object.groupBy(catalog.models.filter(m=>m.category==='text'&&m.mode==='CLOUD'&&m.structured&&m.price&&
   !['DEPRECATED','DISABLED','UNAVAILABLE'].includes(m.availability)).map(m=>m),m=>m.providerId)
  models=Object.fromEntries(Object.entries(models).map(([provider,group])=>[provider,group.map(m=>m.providerModelId)]))
  render()
 }catch(e){error(e)}
}
window.onhashchange=()=>{if(state){render();window.scrollTo(0,0)}}
load()
