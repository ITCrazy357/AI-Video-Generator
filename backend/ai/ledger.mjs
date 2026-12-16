import {createHash} from 'node:crypto'
import {all,one,run,tx,now} from '../database.mjs'
import {check} from '../errors.mjs'
import {stageKeys} from '../../shared/pipeline.mjs'
import {providers,tasks} from './registry.mjs'
import {quote,safeMoney,usd} from './pricing.mjs'
import {selectionError} from './routing.mjs'

const id=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const reference=/^[a-z0-9._:/-]{1,160}$/i
const unsettled=['RESERVED','SUBMITTING','PENDING','UNKNOWN']
const scopes=['PROJECT','RUN','STAGE','SHOT','PROVIDER']
const columns={RUN:'run_id',STAGE:"(run_id || '/' || stage)",SHOT:'shot',PROVIDER:'provider'}
const conflicts=()=>selectionError('BUDGET_EXCEEDED','Vượt ngân sách hoặc giới hạn của phạm vi đã đặt.',409)
const rowFor=token=>one('SELECT * FROM ai_ledger WHERE id=?',token)
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
const providerId=value=>providers.some(provider=>provider.id===value)
const bounded=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max

export function budgetTarget(project,scope,target){
 check(id.test(project??'')&&scopes.includes(scope),'Phạm vi ngân sách không hợp lệ.')
 if(scope==='PROJECT')return project
 const [runId,stage]=String(target).split('/')
 const valid=scope==='PROVIDER'?providerId(target):scope==='STAGE'?target===runId+'/'+stage&&id.test(runId)&&stageKeys.includes(stage):id.test(target??'')
 check(valid,'Đích ngân sách không hợp lệ.')
 return target
}
function filters(project,scope,target){
 return scope==='PROJECT'?['project=?',[project]]:['project=? AND '+columns[scope]+'=?',[project,target]]
}
async function totals(project,scope,target){
 const [where,args]=filters(project,scope,target)
 const totals=await one(`SELECT COALESCE(SUM(CASE WHEN state IN ('RESERVED','SUBMITTING','PENDING','UNKNOWN') THEN reserved ELSE 0 END),0) held,
  COALESCE(SUM(CASE WHEN state='SETTLED' THEN actual-refunded ELSE 0 END),0) spent,
  COUNT(CASE WHEN state IN ('RESERVED','SUBMITTING','PENDING','UNKNOWN') THEN 1 END) pending
  FROM ai_ledger WHERE mode='CLOUD' AND `+where,...args)
 return totals
}
export async function budgets(project){
 budgetTarget(project,'PROJECT')
 const policies=await all('SELECT * FROM ai_budgets WHERE project=? ORDER BY scope,target',project)
 return Promise.all(policies.map(async policy=>{
  const amounts=await totals(project,policy.scope,policy.target)
  return {...policy,...amounts,remaining:Math.max(0,policy.cap-amounts.held-amounts.spent)}
 }))
}
export async function saveBudget(project,b){
 const {scope,revision}=b,target=budgetTarget(project,scope,b.target)
 const cap=usd(b.usd),warn=b.warn??80,parallel=b.parallel??1,retries=b.retries??0,regenerations=b.regenerations??0
 check([['warn',warn,0,100],['parallel',parallel,1,32],['retries',retries,0,30],['regenerations',regenerations,0,1000]]
  .every(([,value,min,max])=>bounded(value,min,max)),'Giới hạn ngân sách không hợp lệ.')
 return tx(async()=>{
  const prior=await one('SELECT revision FROM ai_budgets WHERE project=? AND scope=? AND target=?',project,scope,target)
  check((prior?.revision??0)===revision,'Ngân sách đã thay đổi ở tab khác.',409)
  const amount=await totals(project,scope,target)
  if(amount.held+amount.spent>cap||amount.pending>parallel)throw conflicts()
  await run(`INSERT INTO ai_budgets(project,scope,target,cap,warn,parallel,retries,regenerations,revision,updated)
   VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(project,scope,target) DO UPDATE SET
   cap=excluded.cap,warn=excluded.warn,parallel=excluded.parallel,retries=excluded.retries,
   regenerations=excluded.regenerations,revision=excluded.revision,updated=excluded.updated`,
   project,scope,target,cap,warn,parallel,retries,regenerations,revision+1,now())
  return budgets(project)
 })
}

export async function reserve(request){
 const {token,project,runId=null,stage=null,shot=null,operation,task,selection,inputHash,quantities,attributes={},retry=0,regeneration=0}=request
 check([token,project,operation].every(value=>id.test(value??''))&&(!runId||id.test(runId))&&(!shot||id.test(shot))&&
  (!stage||stageKeys.includes(stage)&&runId)&&Object.hasOwn(tasks,task)&&/^[a-f0-9]{64}$/i.test(inputHash),'Yêu cầu giữ ngân sách không hợp lệ.')
 check(selection.task===task&&['MOCK','CLOUD','LOCAL'].includes(selection.mode)&&providerId(selection.provider)&&reference.test(selection.model),'Model giữ ngân sách không hợp lệ.')
 check(bounded(retry,0,30)&&bounded(regeneration,0,1000),'Lượt xử lý không hợp lệ.')
 const paid=selection.mode==='CLOUD'
 const snapshot={pricing:selection.pricing,providerModel:selection.providerModel,retry,regeneration}
 // Quote prices are intentionally outside the identity. An accepted token keeps its original snapshot.
 const fingerprint=hash([project,runId,stage,shot,operation,task,selection.model,selection.mode,inputHash,retry,regeneration])
 return tx(async()=>{
  const prior=await rowFor(token)
  if(prior){
   check(prior.fingerprint===fingerprint,'Token đã dùng cho yêu cầu khác.',409)
   return {entry:prior,repeated:true,warnings:[]}
  }
  const billing=paid?quote(selection.pricing,quantities,attributes):{state:'ESTIMATED',amount:0}
  const estimate=billing.amount
  if(estimate==null||paid&&(billing.state!=='ESTIMATED'||!['PUBLIC_DOCS','PROVIDER_VERIFIED'].includes(selection.pricing.source)))
   throw selectionError('PRICE_UNKNOWN','Chưa có dữ liệu giá')
  const warnings=[]
  if(paid){
   const sameOperation=await one(`SELECT state FROM ai_ledger WHERE project=? AND operation=? AND task=?
    AND state<>'RELEASED' LIMIT 1`,project,operation,task)
   if(sameOperation)throw selectionError(unsettled.includes(sameOperation.state)?'UNKNOWN_EXECUTION':'DUPLICATE_OPERATION',
    'Thao tác đã có yêu cầu khác. Kiểm tra lịch sử trước khi tiếp tục.',409)
   const targets={PROJECT:project,RUN:runId,STAGE:stage?runId+'/'+stage:null,SHOT:shot,PROVIDER:selection.provider}
   const policies=(await all('SELECT * FROM ai_budgets WHERE project=?',project)).filter(p=>targets[p.scope]===p.target)
   if(!policies.some(p=>p.scope==='PROJECT'))throw conflicts()
   for(const policy of policies){
    const {held,spent,pending}=await totals(project,policy.scope,policy.target)
    const next=safeMoney(held+spent+estimate)
    if(next>policy.cap||pending>=policy.parallel||retry>policy.retries||regeneration>policy.regenerations)throw conflicts()
    if(BigInt(next)*100n>=BigInt(policy.cap)*BigInt(policy.warn))warnings.push(policy.scope)
   }
  }
  const stamp=now()
  await run(`INSERT INTO ai_ledger(id,project,run_id,stage,shot,operation,task,provider,model,mode,fingerprint,reserved,
   state,snapshot,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,'RESERVED',?,?,?)`,
   token,project,runId,stage,shot,operation,task,selection.provider,selection.model,selection.mode,fingerprint,
   estimate,JSON.stringify(snapshot),stamp,stamp)
  return {entry:await rowFor(token),repeated:false,warnings}
 })
}
export async function beginSubmit(token){
 const claim=await run("UPDATE ai_ledger SET state='SUBMITTING',updated=? WHERE id=? AND state='RESERVED'",now(),token)
 return claim.changes===1
}
export async function settle(token,{state,actual=null,refunded=0,providerJob=null,code=null,confirmed=false,receipt}){
 const next=['PENDING','UNKNOWN','SETTLED','RELEASED']
 check(next.includes(state)&&(!providerJob||reference.test(providerJob)&&!/^sk-/i.test(providerJob))&&
  (!code||/^[A-Z_0-9]{1,50}$/.test(code)),'Trạng thái đối soát không hợp lệ.')
 check(state==='SETTLED'?safeMoney(actual)===actual&&safeMoney(refunded)<=actual:actual===null&&refunded===0,'Số tiền đối soát không hợp lệ.')
 return tx(async()=>{
  const prior=await rowFor(token)
  check(prior,'Không tìm thấy giao dịch.',404)
  if(prior.state===state&&prior.actual===actual&&prior.refunded===refunded&&(!providerJob||prior.provider_job===providerJob))return prior
  check(!providerJob||!prior.provider_job||prior.provider_job===providerJob,'Mã tác vụ không khớp.',409)
  if(providerJob&&await one('SELECT id FROM ai_ledger WHERE provider=? AND provider_job=? AND id<>? LIMIT 1',prior.provider,providerJob,token))
   throw selectionError('DUPLICATE_PROVIDER_RECEIPT','Mã provider đã xuất hiện ở yêu cầu khác.',409)
  const refund=prior.state==='SETTLED'&&state==='SETTLED'&&confirmed&&actual===prior.actual&&refunded>prior.refunded
  check(refund||unsettled.includes(prior.state)&&prior.state!=='RESERVED'&&
   (prior.state!=='UNKNOWN'||confirmed&&['SETTLED','RELEASED'].includes(state))&&
   (state!=='RELEASED'||confirmed),'Cần bằng chứng đối soát trước khi kết thúc giao dịch.',409)
  const snapshot=JSON.parse(prior.snapshot)
  if(receipt)snapshot.receipt={...snapshot.receipt,...receipt}
  await run('UPDATE ai_ledger SET state=?,actual=?,refunded=?,provider_job=?,error_code=?,evidence_code=?,snapshot=?,updated=? WHERE id=?',
   state,actual,refunded,providerJob??prior.provider_job,code,confirmed?'CONFIRMED':null,JSON.stringify(snapshot),now(),token)
  return rowFor(token)
 })
}
export async function expireSubmissions(before){
 return run("UPDATE ai_ledger SET state='UNKNOWN',error_code='WORKER_INTERRUPTED',updated=? WHERE state='SUBMITTING' AND updated<=?",now(),before)
}
export const usageEntry=rowFor
export async function markContent(token,status){
 check(['FAILED','VALIDATED','COMMITTED'].includes(status),'Trạng thái nội dung không hợp lệ.')
 return tx(async()=>{
  const row=await rowFor(token)
  if(!row)return
  const snapshot=JSON.parse(row.snapshot)
  snapshot.receipt={...snapshot.receipt,contentStatus:status}
  await run('UPDATE ai_ledger SET snapshot=?,updated=? WHERE id=?',JSON.stringify(snapshot),now(),token)
 })
}
export async function recentUsage(project,errors=false){
 if(project)budgetTarget(project,'PROJECT')
 const filters=[...(project?['project=?']:[]),...(errors?["(error_code IS NOT NULL OR state='UNKNOWN')"]:[])]
 const where=filters.length?' WHERE '+filters.join(' AND '):''
 const rows=await all('SELECT id,project,run_id,stage,task,provider,model,mode,reserved,actual,refunded,state,error_code,updated,provider_job,snapshot FROM ai_ledger'+
  where+' ORDER BY updated DESC,id DESC LIMIT 100',...(project?[project]:[]))
 return rows.map(({snapshot,...row})=>({...row,receipt:JSON.parse(snapshot).receipt??null}))
}
