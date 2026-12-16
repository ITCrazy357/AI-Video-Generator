import {access} from '../../common/ai-ui.js'
import {groups,providers} from '../../../shared/ai-contract.mjs'
import {enabledTabs,modelTabs,renderModelCenter} from './model-center.js'
import {renderTextTest} from './text-test.js'
const $=x=>document.querySelector(x),panel=$('section')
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
 }else if(history.length>1)history.back()
 else location.assign('./')
}
$('#back').onclick=back
function summary(card,name,model,badge,hash){
 const row=node('div','','summary'),title=node(hash?'a':'b',name)
 if(hash)title.href='#'+hash
 title.append(node('small',model));row.append(title,node('span',badge,'badge'));card.append(row)
}
function render(message=''){
 const navigation={overview:tabs.overview,...enabledTabs(state.portfolio),...(!state.portfolio?{'text-testing':'Kiểm thử AI văn bản'}:{}),
  ...Object.fromEntries(Object.entries(tabs).slice(1))}
 const [section,parameters]=location.hash.slice(1).split('?')
 tab=Object.hasOwn(navigation,section)?section:'overview'
 $('[role=alert]').textContent=''
 $('#settingsNav').replaceChildren()
 for(const [key,title] of Object.entries(navigation)){
  const a=node('a',title,key===tab?'active':'')
  a.href='#'+key
  if(key===tab)a.setAttribute('aria-current','page')
  $('#settingsNav').append(a)
 }
 $('#settingsNav').scrollLeft=$('#settingsNav .active').offsetLeft-$('#settingsNav').offsetLeft
 const card=node('article','');card.append(node('h2',navigation[tab]));panel.replaceChildren(card)
 $('#back').textContent='Quay lại'
 if(tab==='text-testing'){renderTextTest(card,state).catch(error);return}
 if(Object.hasOwn(modelTabs,tab)){
  renderModelCenter(card,tab,state,new URLSearchParams(parameters).get('model'))
  return
 }
 if(state.portfolio){
  const demo=state.portfolioMode==='demo'
  card.append(node('p',demo?'Bản Demo dùng dữ liệu mô phỏng.':'Các chức năng AI cần API key và model. Bản công khai hiện chưa mở kết nối và chưa nhận API key.'))
  for(const x of state.entries.filter(x=>tab==='overview'||x.group===tab))summary(card,tabs[x.group],x.mode==='mock'?'Mock':'Chưa chọn model',x.reason,x.group)
  return
 }
 if(tab==='overview'){
  card.append(node('p','Mỗi nhóm dùng cấu hình riêng trong phiên trình duyệt này. Chỉ kiểm tra kết nối khi bạn yêu cầu.'))
  for(const x of state.entries)summary(card,tabs[x.group],(providers[x.provider]||'Cloud')+' · '+(x.model||'Chưa chọn model'),!x.implemented&&x.mode==='cloud'?'Chưa hỗ trợ kết nối':x.reason,x.group)
  return
 }
 if(tab==='cost'){
  card.append(node('p','Nhật ký trên máy, không cộng bản phục hồi. Chi phí chưa rõ không được tính là 0. Xem ngân sách từng dự án trong Xưởng → Cấu hình.'))
  for(const x of state.usage)summary(card,x.provider+' / '+x.model,x.requests+' lượt · '+x.unknown+' chưa rõ',x.cost===null?'Chưa rõ':x.cost.toFixed(5)+' USD')
  for(const x of state.entries)summary(card,tabs[x.group],balance(x),'Cấu hình →',x.group)
  return
 }
 const entry=state.entries.find(x=>x.group===tab)
 card.insertAdjacentHTML('beforeend',`
 <div class="lineup"><span class="badge" id="state"></span><small id="balance"></small></div>
 <p id="message" role="status"></p><p id="reason"></p>
 <label>Chế độ<select id="mode"><option value="cloud">Cloud</option><option value="local">Local</option><option value="mock">MOCK · Chỉ dành cho kiểm thử</option></select></label>
 <div class="pairs"><label>Nhà cung cấp<select id="provider"></select></label><label>Model<input id="model" list="choices" autocomplete="off" placeholder="Nhập mã model"><datalist id="choices"></datalist></label></div>
 <div id="credentials"><label for="secret">API key</label><div class="password"><input id="secret" type="password" autocomplete="new-password" spellcheck="false" placeholder="Chỉ lưu trong RAM phiên này"><button id="show">Hiện</button></div>
 <label><input id="shared" type="checkbox"> Dùng chung khóa với các nhóm được phép của cùng nhà cung cấp</label>
 <p id="sharing"></p><div class="lineup"><a id="keys" target="_blank" rel="noopener noreferrer">Quản lý khóa ↗</a><a id="billing" target="_blank" rel="noopener noreferrer">Thanh toán / nạp tiền ↗</a></div></div>
 <p id="support"></p><div class="lineup"><button id="test">Kiểm tra kết nối</button><button class="aiPrimary" id="save">Lưu cấu hình</button></div>
 <div class="lineup"><button id="replace">Thay đổi API key</button><button id="disconnect">Ngắt kết nối</button><button id="revoke">Thu hồi khóa chung</button></div>
 <small>Đóng phiên máy chủ sẽ xóa khóa. Không gửi lại tác vụ sau khi cấu hình.</small>`)
 const mode=$('#mode'),provider=$('#provider'),model=$('#model'),key=$('#secret'),shared=$('#shared')
 $('#state').textContent=entry.state
 $('#balance').textContent=balance(entry)
 $('#message').textContent=message
 $('#reason').textContent=message===entry.reason?'':entry.reason
 if(entry.allowed)$('#back').textContent='Quay lại và tiếp tục'
 mode.value=entry.mode
 function sharing(){
  $('#sharing').textContent=shared.checked?(state.shared.includes(provider.value)?'Có khóa chung. Để trống để dùng lại. Nhập khóa mới sẽ thay cho các nhóm dùng chung.':'Nhập khóa để tạo khóa chung.'):'Khóa riêng chỉ dùng cho nhóm này.'
 }
 function reset(){
  key.value='';key.type='password';$('#show').textContent='Hiện'
  const cloud=mode.value==='cloud',p=provider.value
  shared.checked=entry.provider===p&&entry.shared
  $('#credentials').hidden=$('#replace').hidden=!cloud
  $('#revoke').hidden=!entry.shared
  $('#choices').replaceChildren(...(tab==='text'?models[p]||[]:[]).map(x=>new Option(x,x)))
  model.value=entry.provider===p?entry.model:tab==='text'&&cloud?models[p]?.[0]??'':mode.value==='mock'?'mock':''
  model.disabled=mode.value==='mock'
  if(cloud){$('#keys').href=links[p][0];$('#billing').href=links[p][1]}
  $('#support').textContent=mode.value==='mock'?(['text','image','video'].includes(tab)?'MOCK • Không gọi API, không phát sinh phí.':'Chưa hỗ trợ kết nối'):mode.value==='local'?'Kiểm tra danh mục qua KH_LOCAL_CATALOG_PORT. Chưa hỗ trợ kết nối để tạo nội dung.':!entry.implemented?'Chưa hỗ trợ kết nối':!state.enabled?'Máy chủ ngoại tuyến. Kết nối thật đang tắt.':'Chỉ kiểm tra xác thực và model, không tạo nội dung.'
  sharing()
 }
 function setup(){
  provider.replaceChildren(...(mode.value==='cloud'?['openrouter','openai']:[mode.value]).map(x=>new Option(providers[x],x)))
  if(entry.mode===mode.value&&entry.provider)provider.value=entry.provider
  reset()
 }
 setup();mode.onchange=setup;provider.onchange=reset;shared.onchange=sharing
 card.addEventListener('input',()=>{
  $('#message').textContent='Thay đổi chưa được kiểm tra.'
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
   render(op==='save'?'Đã lưu cấu hình trong phiên.':op==='disconnect'?'Đã ngắt kết nối.':result.message)
  }catch(e){$('#message').textContent='';error(e)}
  finally{busy=false;card.inert=false}
 }
 for(const op of ['save','test','disconnect'])$('#'+op).onclick=()=>submit(op)
 $('#revoke').onclick=()=>submit('disconnect',true)
 if(mode.value==='cloud')key.focus({preventScroll:true})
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
window.onhashchange=()=>{if(state)render()}
load()
