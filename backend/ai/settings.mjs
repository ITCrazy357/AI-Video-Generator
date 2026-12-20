import {all,one,run,tx,now} from '../database.mjs'
import {check} from '../errors.mjs'
import {config} from '../config.mjs'
import {read} from '../repository.mjs'
import {inspect,hasProviderKey,videoPricing} from '../access.mjs'
import {sessionFor} from '../text/session.mjs'
import {catalog,modelFor,tasks} from './registry.mjs'
import {resolveModel,validateCapability} from './routing.mjs'
import {budgets,recentUsage,reviewMissingReference,saveBudget} from './ledger.mjs'
import {estimator} from './pricing.mjs'

const scopes=['APP','GROUP','PROJECT','SHOT']
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const activeProject=async project=>{
 check(uuid.test(project??''),'Dự án không hợp lệ.')
 check((await read(project)).status==='ACTIVE','Dự án chưa hoạt động.')
}
export const modelSettings=project=>all("SELECT * FROM ai_routing WHERE project='' OR project=? ORDER BY scope,task,target",project??'')

async function saveRouting(b){
 const {scope,task,revision}=b
 check(scopes.includes(scope)&&Object.hasOwn(tasks,task)&&Number.isInteger(revision)&&revision>=0,'Cấu hình định tuyến không hợp lệ.')
 const project=['PROJECT','SHOT'].includes(scope)?b.project:''
 if(project!=='')await activeProject(project)
 const group=tasks[task][0],target=scope==='SHOT'?b.shot:scope==='GROUP'?group:scope==='PROJECT'?project:''
 const taskKey=scope==='GROUP'?group:task
 if(scope==='SHOT')check(uuid.test(target??''),'Shot không hợp lệ.')
 const model=modelFor(b.model)
 check(model||b.model===null,'Model không có trong danh mục.')
 if(config.features.portfolioGuest)check(config.features.portfolioMode==='demo'&&scope==='APP'&&(!model||model.mode==='MOCK'),'Demo chỉ lưu lựa chọn Mock của phiên.',403)
 else if(config.mode!=='test'||config.localControl)check(!model||model.mode==='CLOUD','Chỉ cấu hình được OpenAI và Kling AI.',403)
 if(model)validateCapability(model,task)
 return tx(async()=>{
  const old=await one('SELECT revision FROM ai_routing WHERE project=? AND scope=? AND target=? AND task=?',project,scope,target,taskKey)
  check((old?.revision??0)===revision,'Cấu hình đã thay đổi ở tab khác.',409)
  // A cleared row keeps its revision, so a stale tab cannot recreate a superseded default.
  await run(`INSERT INTO ai_routing(project,scope,target,task,model,revision,updated) VALUES(?,?,?,?,?,?,?)
   ON CONFLICT(project,scope,target,task) DO UPDATE SET model=excluded.model,revision=excluded.revision,updated=excluded.updated`,
   project,scope,target,taskKey,model?.id??'',revision+1,now())
  return modelSettings(project)
 })
}

export function routeTask(rows,task,mode,{taskModel,shot,requirements}={}){
 const group=tasks[task]?.[0]
 const saved=(scope,target)=>rows.find(row=>row.scope===scope&&row.task===(scope==='GROUP'?group:task)&&
  (target===undefined||row.target===target)&&modelFor(row.model)?.mode===mode)?.model
 return resolveModel({task,mode,taskModel,shot:shot?saved('SHOT',shot):null,project:saved('PROJECT'),
  group:saved('GROUP',group),app:saved('APP'),requirements})
}

export async function aiSettings(b,key,client){
 check(!key,'Khóa chỉ được nhập ở nhóm cấu hình API.',403)
 const portfolio=config.features.portfolioGuest
 if(b.op==='catalog'){
  const value=catalog(portfolio)
  if(!portfolio&&(config.mode!=='test'||config.localControl)){
   value.providers=value.providers.filter(p=>p.mode==='CLOUD')
   value.models=value.models.filter(m=>m.mode==='CLOUD')
   value.tasks=Object.fromEntries(Object.entries(value.tasks).filter(([,v])=>['text','image','video'].includes(v[0])))
  }
  const text=inspect(client,'text')
  const models=value.models.map(m=>{
   const adapter=value.providers.find(p=>p.id===m.providerId)?.adapter
   const implemented=m.mode!=='CLOUD'||!!adapter
   const access=m.mode==='CLOUD'?inspect(client,m.category):text
   const selected=implemented&&m.mode==='CLOUD'&&m.providerId===access.provider&&m.providerModelId===access.model
   const ready=selected&&access.state==='READY'
   return {...m,implemented,keySaved:implemented&&m.mode==='CLOUD'&&hasProviderKey(client,m.providerId),
    ...(m.providerId==='kling'?{price:videoPricing(client)}:{}),
    connectionState:selected?(sessionFor(m.category,client)?.info.maintenance?'MAINTENANCE':access.state):null,modelAccess:selected?sessionFor(m.category,client)?.info.available??null:null,accountAccess:m.mode!=='CLOUD'?null:ready?'READY':'NOT_CONFIGURED',
    generatedInSession:ready&&sessionFor(m.category,client)?.generated===true}
  })
  return {...value,models,portfolio,portfolioMode:config.features.portfolioMode,
   providers:value.providers.map(p=>{
    const own=models.filter(m=>m.providerId===p.id)
    const verifiedModels=own.filter(m=>m.accountAccess==='READY').length
    return {...p,verifiedModels,documentedModels:own.filter(m=>m.verification==='PUBLIC_DOCS').length,
     connection:verifiedModels?'READY':p.mode==='MOCK'?'FIXTURE':p.mode==='LOCAL'?'LOCAL_IMPLEMENTATION':'NOT_CONFIGURED'}
   })}
 }
 if(b.op==='estimate'){
  if(!portfolio&&(config.mode!=='test'||config.localControl))
   check(!b.input?.simulate&&Object.values(b.input?.models||{}).every(id=>!id||modelFor(id)?.mode==='CLOUD'),'Chỉ dự toán OpenAI hoặc Kling AI.',403)
  return estimator(portfolio?{...b.input,simulate:true,models:{}}:b.input??{},portfolio?null:videoPricing(client))
 }
 if(b.op==='routing')return modelSettings(portfolio?null:b.project)
 if(b.op==='save-routing')return saveRouting(b)
 check(!portfolio,'Nhật ký và ngân sách dành cho kho Local.',403)
 if(b.op==='unresolved'||b.op==='review-missing'){
  check(config.features.localWorkspace&&client,'Mở phiên Local để đối soát.',403)
  await activeProject(b.project)
  return b.op==='unresolved'?recentUsage(b.project,false,true):reviewMissingReference(b)
 }
 if(b.op==='budgets'){await activeProject(b.project);return budgets(b.project)}
 if(b.op==='save-budget'){await activeProject(b.project);return saveBudget(b.project,b)}
 if(b.op==='history'||b.op==='errors')return recentUsage(b.project,b.op==='errors')
 check(false,'Thao tác quản lý AI không hợp lệ.',404)
}
