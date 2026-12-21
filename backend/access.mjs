import {randomUUID} from 'node:crypto'
import {currentCredential,sessionOnly,vaultAction,vaultStatus} from './ai/windows-vault.mjs'
import {probeLocal} from './local-access.mjs'
import {groups,decision,apiKeyRequired} from '../shared/ai-contract.mjs'
import {check,PublicError} from './errors.mjs'
import {all} from './database.mjs'
import {config} from './config.mjs'
import {drop,sessionFor,testConnection} from './text/session.mjs'
import {AsyncLocalStorage} from 'node:async_hooks'
import {klingPricing,moneyText} from './ai/pricing.mjs'
import {hostedModels,credit,trialNotice} from './ai/portfolio-credit.mjs'

const official=config.features.portfolioMode==='official'
const trial=official&&process.env.KH_TRIAL_CREDIT==='1'&&process.connected
const capabilities={text:'screenplay',image:'textToImage'}
const sponsored=Object.fromEntries(Object.entries(hostedModels).map(([g,model])=>[g,{model,provider:'openai',hosted:true}]))

const clients=new Map()
const pipelineMock=new AsyncLocalStorage()
const testMock=config.aiMode==='mock'&&(config.mode==='test'||config.features.portfolioGuest)
const providers=['openai','kling']
export const cloudEnabled=client=>config.localControl?scope(client).cloud:config.live
const available=group=>['text','image','video'].includes(group)
const mockModels={text:'fixture-v1',image:'canvas',video:'demo-4s'}
export function withPipelineMock(run,work){
 check(config.features.portfolioMode!=='official','Mock chỉ có trong Xưởng Local hoặc Demo.',403)
 const identity='pipeline-'+run
 return pipelineMock.run(identity,()=>work(identity))
}
function scope(client){
 if(!clients.has(client)){
  check(clients.size<512,'Quá nhiều phiên cục bộ.',429)
  clients.set(client,{configs:new Map(),shared:new Map(),privateText:new Map(),busy:new Set(),cloud:false,challenge:randomUUID()})
 }
 const user=clients.get(client)
 user.used=Date.now()
 return user
}
setInterval(()=>{
 for(const [id,user] of clients)if(!user.busy.size&&Date.now()-user.used>8*3600000){
  for(const group of ['text','image','video'])drop(group,id)
  clients.delete(id)
 }
},60000).unref()
export function hasProviderKey(client,provider){
 const user=scope(client)
 if(provider==='kling')return currentCredential(user.configs.get('video')?.key)
 return currentCredential(user.privateText.get(provider))||currentCredential(user.shared.get(provider))
}
export function videoPricing(client){
 const session=sessionFor('video',client)
 return session?.active&&inspect(client,'video').state==='READY'?session.pricing:null
}
export function inspect(client,group,capability){
 check(Object.hasOwn(groups,group),'Nhóm AI không hợp lệ.')
 if(group==='text'&&client&&pipelineMock.getStore()===client)
  return decision(group,'mock','mock',mockModels.text,capability===undefined||groups.text[2].includes(capability)?'MOCK':'MODEL_UNAVAILABLE')
 const user=scope(client),cfg=user.configs.get(group)
 const mode=cfg?.mode||(testMock&&mockModels[group]?'mock':'cloud')
 const provider=cfg?.provider||(mode==='mock'?'mock':'')
 const model=cfg?.model||(mode==='mock'?mockModels[group]:'')
 const result=(state,msg)=>{
  const access=decision(group,mode,provider,model,state,msg)
  if(config.localControl&&['NOT_CONFIGURED','MISSING_API_KEY'].includes(state))access.message=access.reason
  return access
 }
 if(capability!==undefined&&!groups[group][2].includes(capability))return result('MODEL_UNAVAILABLE','Chức năng chưa được hỗ trợ.')
 if(official){
  if(Object.hasOwn(hostedModels,group)&&(!capability||capabilities[group]===capability)){
   const state=trial?'READY':'MISSING_API_KEY'
   return {...decision(group,'cloud','openai',hostedModels[group],state,trial?'Kiểm tra hạn mức khi lập dự toán.':
    'OpenAI đang tạm ngưng. '+trialNotice(process.env.KH_TRIAL_STATUS)+' Bạn vẫn có thể tự viết kịch bản và tải ảnh lên.'),hosted:true}
  }
  return result('MISSING_API_KEY',apiKeyRequired)
 }
 if(mode==='local')return result(cfg.local?.state||'MODEL_UNAVAILABLE',cfg.local?.reason||'Chọn model và kiểm tra dịch vụ Local AI.')
 if(mode==='mock')return mockModels[group]&&!(group==='image'&&capability==='imageToImage')?result('MOCK'):result('PROVIDER_NOT_IMPLEMENTED')
 if(!cfg||!provider)return result('NOT_CONFIGURED')
 const key=cfg.shared?user.shared.get(provider):cfg.key
 if(!currentCredential(key))return result('MISSING_API_KEY')
 if(!available(group))return result('PROVIDER_NOT_IMPLEMENTED')
 if(!model)return result('MODEL_UNAVAILABLE','Chọn model trước khi kiểm tra.')
 if(cfg.failure)return result(cfg.failure)
 if(!cloudEnabled(client))return result('CONNECTION_ERROR','Kết nối Cloud đang tắt.')
 const session=sessionFor(group,client)
 if(!session||session.provider!==provider||session.model!==model)return result('NOT_CONFIGURED','Chưa kiểm tra khóa với model này.')
 const info=session.info
 if(info.state)return result(info.state,info.state==='QUOTA_EXCEEDED'?undefined:info.error)
 if(!info.ready||!session.key||key!==session.key)return result('CONNECTION_ERROR','Chưa xác minh kết nối.')
 if(group==='video'&&capability==='generate'&&!session.pricing)
  return result('MODEL_UNAVAILABLE','Trong Cài đặt, xác nhận đơn giá Kling theo giây và bật Live để tạo video.')
 if(['director','enhance'].includes(capability))return result('PROVIDER_NOT_IMPLEMENTED')
 return result('READY')
}
export function guard(client,group,capability){
 const access=inspect(client,group,capability)
 if(!access.allowed)throw Object.assign(new PublicError(access.message,403),{access})
 return access
}
async function overview(client){
 const user=scope(client)
 if(official){
  const allowance=trial?await credit().catch(()=>null):null
  return {portfolio:true,portfolioMode:'official',enabled:!!allowance,localControl:false,
   notice:allowance?undefined:trialNotice(trial?'LEDGER_UNAVAILABLE':process.env.KH_TRIAL_STATUS),
   entries:Object.keys(groups).map(group=>inspect(client,group)),session:allowance?.session,trial:allowance?.trial}
 }
 const entries=Object.keys(groups).map(group=>{
  const cfg=user.configs.get(group),info=sessionFor(group,client)?.info
  const access=inspect(client,group)
  const credential=cfg?.shared?user.shared.get(cfg.provider):cfg?.key
  const price=group==='video'?videoPricing(client):null
  return {...access,implemented:available(group),shared:!!cfg?.shared,hasKey:currentCredential(credential),
   persisted:currentCredential(credential)&&typeof credential!=='string',
   ...(group==='video'?{priceConfirmed:!!price,usdPerSecond:price?moneyText(price.rates[0].amount):null}:{}),
   active:access.state==='READY'&&!!(cfg?.active||sessionFor(group,client)?.active),authenticated:!!info?.authenticated,modelAccess:info?.available??null,
   generated:!!(cfg?.generated||sessionFor(group,client)?.generated),maintenance:!!info?.maintenance,credits:info?.credits??null,limit:info?.limit??null,checkedAt:cfg?.checkedAt??null}
 })
 const usage=await all("SELECT provider,model,count(*) requests,sum(cost) cost,count(*)-count(cost) unknown FROM usage_logs WHERE json_extract(meta,'$.copiedFrom') IS NULL GROUP BY provider,model")
 return {entries,usage,enabled:cloudEnabled(client),localControl:!!config.localControl,vault:await vaultStatus(),
  challenge:config.localControl?user.challenge:undefined,privateText:[...user.privateText.keys()].filter(id=>currentCredential(user.privateText.get(id))),portfolio:config.features.portfolioGuest,portfolioMode:config.features.portfolioMode,shared:[...user.shared.keys()].filter(id=>currentCredential(user.shared.get(id)))}
}
export async function manage(b,key,client){
 const {op,group}=b
 if(op==='check')return inspect(client,group,b.capability)
 check(client,'Tải lại trang để khởi tạo phiên.')
 if(op==='list')return await overview(client)
 check(!config.features.portfolioGuest,'Kết nối mô hình chưa được mở trên Portfolio.',403)
 check(Object.hasOwn(groups,group)&&['activate','disconnect','save','test','cloud','forget','restore','pause'].includes(op))
 const user=scope(client),old=user.configs.get(group)
 check(!user.busy.size,'Đang kiểm tra kết nối.',409)
 if(op==='activate'){
  check(config.localControl&&b.confirmed===true&&b.challenge===user.challenge&&old&&old.provider===b.provider&&old.model===b.model&&guard(client,group).state==='READY','Kiểm tra lại dịch vụ trước khi bật Live.',403)
  user.challenge=randomUUID()
  const session=sessionFor(group,client)
  if(group==='video'){
   check(!session.active,'Kiểm tra lại kết nối trước khi đổi giá.',409)
   session.pricing=klingPricing(b.usdPerSecond)
  }
  session.active=true
  return overview(client)
 }
 function revoke(provider,keepText=false){
  user.shared.delete(provider)
  for(const [g,c] of user.configs)if(c.shared&&c.provider===provider&&!(keepText&&g==='text')){drop(g,client);delete c.checkedAt}
 }
 const video=group==='video'
 if(['cloud','forget','restore','pause'].includes(op)||b.remember===true){
  check(config.localControl&&(group==='text'||video&&!['cloud','pause'].includes(op))&&b.confirmed===true&&b.challenge===user.challenge,'Xác nhận lại từ giao diện Local.',403)
  user.challenge=randomUUID()
 }else if(config.localControl&&(group==='text'||video)&&(key||op==='disconnect'))user.challenge=randomUUID()
 if(op==='cloud'||op==='pause'){
  check(op==='pause'||typeof b.enabled==='boolean','Chọn trạng thái kết nối.')
  if(op==='cloud')user.cloud=b.enabled
  for(const [g,c] of user.configs){drop(g,client);delete c.checkedAt;delete c.failure}
  return overview(client)
 }
 if(op==='forget'){
  check(b.provider===(video?'kling':'openai'))
  user.busy.add(group)
  try{
   if(b.onDisk===true)await vaultAction(b.provider,'remove')
   user.privateText.delete(b.provider)
   revoke(b.provider)
   for(const [g,c] of user.configs)if(c.provider===b.provider){
    drop(g,client)
    user.configs.set(g,{mode:'cloud',provider:c.provider,model:c.model})
   }
   return await overview(client)
  }finally{user.busy.delete(group)}
 }
 if(op==='disconnect'){
  if((group==='text'||video)&&b.provider)check(b.provider===old?.provider,'Kết nối đã thay đổi. Tải lại trang.',409)
  if(group==='text')user.privateText.delete(old?.provider)
  if(old?.shared&&(b.revoke===true||![...user.configs].some(([g,c])=>g!==group&&c.shared&&c.provider===old.provider)))revoke(old.provider)
  drop(group,client)
  user.configs.set(group,{mode:'cloud',provider:'',model:''})
  return await overview(client)
 }
 const {mode,provider,model}=b
 if(mode==='cloud')check(video?config.localControl&&provider==='kling'&&model==='kling-3.0'&&b.shared!==true:
  provider==='openai'&&(group==='text'&&model==='gpt-6.1-terra'||group==='image'&&model==='gpt-image-2.6-flare'),'Dịch vụ hoặc model không được hỗ trợ.',403)
 else check(config.mode==='test'&&!config.localControl,'Local chỉ dùng OpenAI và Kling AI.',403)
 check(['cloud','mock','local'].includes(mode))
 check(mode==='cloud'?providers.includes(provider):provider===mode)
 const shared=mode==='cloud'&&b.shared===true
 if(mode!=='mock')check(typeof model==='string'&&/^[a-zA-Z0-9_.:/-]{0,100}$/.test(model)&&!model.toLowerCase().includes('sk-')&&(!key||!model.includes(key)),'Tên model không hợp lệ.')
 check(!key||mode==='cloud'&&/^[!-~]{1,512}$/.test(key),'Khóa không hợp lệ.')
 check(!key||!key.startsWith('sk-or-'),'Khóa không đúng nhà cung cấp.')
 if(key&&!sessionOnly)check(config.localControl&&op==='save'&&b.remember===true,'Dùng Lưu khóa trong Cài đặt trên Windows.',403)
 if(op==='restore'||b.remember===true){
  check(mode==='cloud'&&(op==='restore'?!key&&b.remember!==true:!!key&&['save','test'].includes(op)),'Nhập khóa mới để ghi nhớ.')
  user.busy.add(group)
  try{
   if(op!=='restore')check(key.length>=8,'Nhập khóa API hợp lệ trong ô mật khẩu.')
   key=await vaultAction(provider,op==='restore'?'open':'save',key)
  }finally{user.busy.delete(group)}
 }
 const prior=old?.provider===provider?(old.shared?user.shared.get(provider):old.key):undefined
 const own=group==='text'?user.privateText.get(provider)||prior:old?.shared?undefined:prior
 const value=mode!=='cloud'?undefined:key||(shared?user.shared.get(provider)||own:own)
 const same=old?.provider===provider&&old.model===model&&currentCredential(value)&&value===prior
 if(value)check(currentCredential(value),'Khóa đã thay đổi. Mở và kiểm tra lại kết nối.',409)
 if(typeof value==='string')check(!model.includes(value),'Tên model không hợp lệ.')
 if(shared&&value){
  if(user.shared.has(provider)&&user.shared.get(provider)!==value)revoke(provider)
  user.shared.set(provider,value)
  if(group==='text')user.privateText.delete(provider)
 }else if(group==='text'&&value){
  if(user.shared.has(provider))revoke(provider,same)
  user.privateText.set(provider,value)
 }
 const next={mode,provider,model:mode==='mock'?mockModels[group]||'mock':model,shared,key:shared?undefined:value}
 if(op==='test'||!same)drop(group,client)
 if(sessionFor(group,client))next.checkedAt=old?.checkedAt
 user.configs.set(group,next)
 if(mode==='local'&&op==='test'){
  user.busy.add(group)
  try{next.local=await probeLocal(group,model)}finally{next.checkedAt=new Date().toISOString();user.busy.delete(group)}
 }
 if(mode==='cloud'&&op==='test'&&model&&value&&available(group)&&cloudEnabled(client)){
  user.busy.add(group)
  try{
   await testConnection({id:group,studio:{config:{timeout:10}}},next,client,value)
  }catch(e){
   drop(group,client)
   if(e instanceof PublicError&&e.status!==409){
    const state=e.message.includes('model')?'MODEL_UNAVAILABLE':'INVALID_API_KEY'
    next.failure=state
    const access=decision(group,mode,provider,model,state)
    throw Object.assign(new PublicError(access.message),{access})
   }
   throw e
  }finally{next.checkedAt=new Date().toISOString();user.busy.delete(group)}
 }
 return overview(client)
}

export function liveSession(client,group,capability){
 const access=guard(client,group,capability)
 if(trial&&access.hosted&&capability===capabilities[group])return sponsored[group]
 const session=sessionFor(group,client)
 check(config.localControl&&!config.features.portfolioGuest&&access.state==='READY'&&session?.active,'Cần kiểm tra kết nối và bật Live cho tác vụ này.',403)
 return session
}
