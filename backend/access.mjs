import {probeLocal} from './local-access.mjs'
import {groups,decision,apiKeyRequired} from '../shared/ai-contract.mjs'
import {check,PublicError} from './errors.mjs'
import {all} from './database.mjs'
import {config} from './config.mjs'
import {drop,sessionFor,testConnection} from './text/session.mjs'
import {AsyncLocalStorage} from 'node:async_hooks'


const clients=new Map()
const pipelineMock=new AsyncLocalStorage()
const testMock=config.aiMode==='mock'
const enabled=config.live
const available=group=>group==='text'
const mockModels={text:'fixture-v1',image:'canvas',video:'demo-4s'}
export function withPipelineMock(run,work){
 check(config.features.portfolioMode!=='official','Mock chỉ có trong Xưởng Local hoặc Demo.',403)
 const identity='pipeline-'+run
 return pipelineMock.run(identity,()=>work(identity))
}
function scope(client){
 if(!clients.has(client))clients.set(client,{configs:new Map(),shared:new Map(),busy:new Set()})
 return clients.get(client)
}
export function inspect(client,group,capability){
 check(Object.hasOwn(groups,group),'Nhóm AI không hợp lệ.')
 if(group==='text'&&client&&pipelineMock.getStore()===client)
  return decision(group,'mock','mock',mockModels.text,capability===undefined||groups.text[2].includes(capability)?'MOCK':'MODEL_UNAVAILABLE')
 const user=scope(client),cfg=user.configs.get(group)
 const mode=cfg?.mode||(testMock&&mockModels[group]?'mock':'cloud')
 const provider=cfg?.provider||(mode==='mock'?'mock':'')
 const model=cfg?.model||(mode==='mock'?mockModels[group]:'')
 const result=(s,msg)=>decision(group,mode,provider,model,s,msg)
 if(capability!==undefined&&!groups[group][2].includes(capability))return result('MODEL_UNAVAILABLE','Chức năng chưa được hỗ trợ.')
 if(config.features.portfolioMode==='official')return result('MISSING_API_KEY',apiKeyRequired)
 if(mode==='local')return result(cfg.local?.state||'MODEL_UNAVAILABLE',cfg.local?.reason||'Chọn model và kiểm tra dịch vụ Local AI.')
 if(mode==='mock')return mockModels[group]&&!(group==='image'&&capability==='imageToImage')?result('MOCK'):result('PROVIDER_NOT_IMPLEMENTED')
 if(!cfg||!provider)return result('NOT_CONFIGURED')
 const key=cfg.shared?user.shared.get(provider):cfg.key
 if(!key)return result('MISSING_API_KEY')
 if(!available(group))return result('PROVIDER_NOT_IMPLEMENTED')
 if(!model)return result('MODEL_UNAVAILABLE','Chọn model trước khi kiểm tra.')
 if(cfg.failure)return result(cfg.failure)
 if(!enabled)return result('CONNECTION_ERROR','Kết nối Cloud đang tắt trên máy chủ ngoại tuyến.')
 const session=sessionFor(group,client)
 if(!session||session.provider!==provider||session.model!==model)return result('NOT_CONFIGURED','Chưa kiểm tra khóa với model này.')
 const info=session.info
 if(info.state)return result(info.state,info.state==='QUOTA_EXCEEDED'?undefined:info.error)
 if(!info.ready||!session.key||key!==session.key)return result('CONNECTION_ERROR','Chưa xác minh kết nối.')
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
 const entries=Object.keys(groups).map(group=>{
  const cfg=user.configs.get(group),info=sessionFor(group,client)?.info
  return {...inspect(client,group),implemented:available(group),shared:!!cfg?.shared,hasKey:!!(cfg?.shared?user.shared.get(cfg.provider):cfg?.key),
   credits:info?.credits??null,limit:info?.limit??null,checkedAt:cfg?.checkedAt??null}
 })
 const usage=await all("SELECT provider,model,count(*) requests,sum(cost) cost,count(*)-count(cost) unknown FROM usage_logs WHERE json_extract(meta,'$.copiedFrom') IS NULL GROUP BY provider,model")
 return {entries,usage,enabled,portfolio:config.features.portfolioGuest,portfolioMode:config.features.portfolioMode,shared:[...user.shared.keys()]}
}
export async function manage(b,key,client){
 const {op,group}=b
 if(op==='check')return inspect(client,group,b.capability)
 check(client,'Tải lại trang để khởi tạo phiên.')
 if(op==='list')return await overview(client)
 check(!config.features.portfolioGuest,'Kết nối mô hình chưa được mở trên Portfolio.',403)
 check(Object.hasOwn(groups,group)&&['disconnect','save','test'].includes(op))
 const user=scope(client),old=user.configs.get(group)
 check(!user.busy.size,'Đang kiểm tra kết nối.',409)
 function revoke(provider){
  user.shared.delete(provider)
  for(const [g,c] of user.configs)if(c.shared&&c.provider===provider)drop(g,client)
 }
 if(op==='disconnect'){
  if(old?.shared&&(b.revoke===true||![...user.configs].some(([g,c])=>g!==group&&c.shared&&c.provider===old.provider)))revoke(old.provider)
  drop(group,client)
  user.configs.set(group,{mode:'cloud',provider:'',model:''})
  return await overview(client)
 }
 const {mode,provider,model}=b
 check(['cloud','mock','local'].includes(mode))
 check(mode==='cloud'?['openrouter','openai'].includes(provider):provider===mode)
 const shared=mode==='cloud'&&b.shared===true
 if(mode!=='mock')check(typeof model==='string'&&/^[a-zA-Z0-9_.:/-]{0,100}$/.test(model)&&!model.toLowerCase().includes('sk-')&&(!key||!model.includes(key)),'Tên model không hợp lệ.')
 check(!key||mode==='cloud'&&/^[!-~]{1,512}$/.test(key),'Khóa không hợp lệ.')
 const value=mode!=='cloud'?undefined:key||(shared?user.shared.get(provider):old?.provider===provider&&!old.shared?old.key:undefined)
 if(old?.shared&&(!shared||old.provider!==provider)&&![...user.configs].some(([g,c])=>g!==group&&c.shared&&c.provider===old.provider))revoke(old.provider)
 if(key&&shared&&user.shared.has(provider)&&user.shared.get(provider)!==key)revoke(provider)
 if(shared&&key)user.shared.set(provider,key)
 const next={mode,provider,model:mode==='mock'?mockModels[group]||'mock':model,shared,key:shared?undefined:value}
 if(op==='test'||old?.provider!==provider||old.model!==next.model||old.shared!==shared||old.key!==next.key)drop(group,client)
 user.configs.set(group,next)
 if(mode==='local'&&op==='test'){
  user.busy.add(group)
  try{next.local=await probeLocal(group,model)}finally{next.checkedAt=new Date().toISOString();user.busy.delete(group)}
 }
 if(mode==='cloud'&&op==='test'&&model&&value&&available(group)&&enabled){
  user.busy.add(group)
  try{
   await testConnection({id:group,studio:{config:{timeout:10}}},next,client,value)
  }catch(e){
   drop(group,client)
   if(e instanceof PublicError){
    const state=e.message.includes('model')?'MODEL_UNAVAILABLE':'INVALID_API_KEY'
    next.failure=state
    const access=decision(group,mode,provider,model,state)
    throw Object.assign(new PublicError(access.message),{access})
   }
   throw e
  }finally{next.checkedAt=new Date().toISOString();user.busy.delete(group)}
 }
 return await overview(client)
}
