import {createHash,randomUUID} from 'node:crypto'
import {guard,cloudEnabled} from '../access.mjs'
import {config} from '../config.mjs'
import {check,PublicError} from '../errors.mjs'
import {sessionFor} from '../text/session.mjs'
import {request} from '../text/adapters.mjs'
import {openRouterChat} from '../openrouter.mjs'
import {budgets,usageEntry,settle} from './ledger.mjs'
import {modelFor,tasks} from './registry.mjs'
import {resolveModel} from './routing.mjs'
import {modelSettings,routeTask} from './settings.mjs'
import {quote,usd,usdScale} from './pricing.mjs'
import {executeMetered,submitTextAdapter} from './gateway.mjs'

const sessions=new WeakMap()
const ttl=5*60*1000
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const reference=(x,key)=>typeof x==='string'&&/^[a-z0-9._:/-]{1,150}$/i.test(x)&&!x.includes(key)&&!/^sk-/i.test(x)?x:null
const tokens=x=>Number.isSafeInteger(x)&&x>=0?x:null
const cash=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&Number.isSafeInteger(Math.ceil(x*usdScale))?Math.ceil(x*usdScale):null
const stepTask={ideas:'idea',direction:'direction',outline:'outline',screenplay:'script',dialogue:'dialogue',continuity:'continuity',review:'analysis',
 revision:'rewrite',director:'storyboard',enhance:'visualPrompt',motion:'motionPrompt',characters:'characterText',environments:'environmentText',shots:'shotText',chapter:'chapterText'}
export function activateText(client,provider,model,validateOnly=false){
 const access=guard(client,'text')
 const session=sessionFor('text',client)
 check(access.state==='READY'&&session?.info.ready&&session.provider===provider&&session.model===model,'Kiểm tra kết nối trước khi bật Live.',403)
 check(modelFor(provider+':'+model)?.price,'Chưa có dữ liệu giá cho model đã chọn.',422)
 if(!validateOnly)session.active=true
}
function connected(client,step){
 const task=stepTask[step]
 check(task,'Nhiệm vụ AI văn bản không hợp lệ.')
 const access=guard(client,'text',tasks[task][1])
 const session=sessionFor('text',client)
 check(cloudEnabled(client)&&!config.features.portfolioGuest&&access.state==='READY'&&session?.active&&session.info.ready&&session.key,
  'Cần xác nhận bật Live trong phiên này.',403)
 return {access,session,task}
}
export async function textQuote({client,project,revision,step,count,prompt,options,token,operation,model,runId,stage,shot,pinned},approve){
 const {access,session,task}=connected(client,step)
 const selectedId=access.provider+':'+access.model
 const rows=await modelSettings(project)
 let selection
 try{selection=routeTask(rows,task,'CLOUD',{taskModel:model,shot})}
 catch(error){if(error.code!=='NOT_CONFIGURED'||model)throw error;selection=resolveModel({task,mode:'CLOUD',taskModel:selectedId})}
 check(selection.model===selectedId,'Model định tuyến khác model đã kết nối. Chọn và xác minh model trước.',409)
 check(!pinned||pinned.model===selection.model&&hash(pinned.pricing)===hash(selection.pricing),
  'Bảng giá hoặc model đã thay đổi kể từ khi tạo lần sản xuất.',409)
 const price=selection.pricing
 check(price,'Chưa có dữ liệu giá.',422)
 check(!JSON.stringify(prompt.messages).includes(session.key),'Dữ liệu gửi chứa thông tin nhạy cảm.',422)
 let priceLimit
 if(access.provider==='openrouter'){
  const {price:rates}=session.info
  check(rates,'Chưa xác minh giá của model trên kết nối này.',422)
  const declared=Object.fromEntries(price.rates.map(r=>[r.unit,r.amount/r.per]))
  check(cash(rates.input)<=declared.inputToken&&cash(rates.output)<=declared.outputToken,
   'Giá nhà cung cấp đã thay đổi. Cần kiểm tra danh mục trước khi chạy.',422)
  priceLimit={prompt:declared.inputToken/1000,completion:declared.outputToken/1000}
 }
 const estimatedInput=Math.ceil(Buffer.byteLength(JSON.stringify([prompt.messages,prompt.schema]))/3)+64
 const maxInput=Buffer.byteLength(JSON.stringify([prompt.messages,prompt.schema]))+256
 const maxOutput=options.maxTokens
 const limit=modelFor(selection.model).limits
 check(maxInput<=100000&&maxInput+maxOutput<=(limit.context??200000)&&maxOutput<=(limit.maxOutput??12000),
  'Đầu vào vượt giới hạn. Hãy chia kịch bản thành phần nhỏ.',422)
 const maximum=quote(price,{inputToken:maxInput,outputToken:maxOutput,cachedToken:0}).amount
 const estimate=quote(price,{inputToken:estimatedInput,outputToken:maxOutput,cachedToken:0}).amount
 const policies=await budgets(project)
 const matches={PROJECT:project,PROVIDER:selection.provider,SHOT:shot,RUN:runId,STAGE:runId&&stage?runId+'/'+stage:null}
 const active=policies.filter(policy=>matches[policy.scope]===policy.target)
 const remaining=active.some(policy=>policy.scope==='PROJECT')?Math.min(...active.map(policy=>policy.remaining)):null
 check(remaining!=null&&maximum<=remaining,'BUDGET BLOCKED • Thiết lập ngân sách dự án hoặc giảm chiều dài yêu cầu.',409)
 check(token&&operation,'Thiếu mã xác nhận.')
 const inputHash=hash([project,revision,task,prompt.name,prompt.version,prompt.messages,prompt.schema,options,selection,runId,stage,shot])
 const key=hash([inputHash,token,operation,maximum])
 let offers=sessions.get(session)
 if(!offers){offers=new Map();sessions.set(session,offers)}
 for(const [k,offer] of offers)if(offer.expires<Date.now())offers.delete(k)
 if(approve){
  const offer=offers.get(key)
  check(offer&&offer.code===approve,'Xác nhận hết hạn hoặc dữ liệu đã thay đổi. Xem dự toán lại.',409)
  offers.delete(key)
  return {access,session,selection,task,priceLimit,inputHash,estimate,maximum,quantities:{inputToken:maxInput,outputToken:maxOutput,cachedToken:0}}
 }
 if(offers.size>=32)offers.delete(offers.keys().next().value)
 const nonce=randomUUID()
 offers.set(key,{code:nonce,expires:Date.now()+ttl})
 const projectBudget=active.find(policy=>policy.scope==='PROJECT')
 return {nonce,count:step==='ideas'?count:1,credits:session.info.credits,held:projectBudget.held,spent:projectBudget.spent,
  unresolved:projectBudget.unresolved,projectRemaining:projectBudget.remaining,provider:selection.provider,model:selection.providerModel,task,template:prompt.name,version:prompt.version,
  estimatedInput,maxInput,maxOutput,estimate,maximum,remaining,warning:active.some(p=>(p.cap-p.remaining+maximum)*100>=p.cap*p.warn),
  messages:prompt.messages,outputSchema:prompt.schema}
}
function receipt(selection,result,key){
 const usage=result.usage??{}
 const input=tokens(usage.prompt_tokens),output=tokens(usage.completion_tokens),total=tokens(usage.total_tokens)
 const cache=tokens(usage.prompt_tokens_details?.cached_tokens)
 const isRouter=selection.provider==='openrouter'
 const charged=isRouter?cash(usage.cost):null
 const computed=!isRouter&&input!=null&&output!=null&&cache!=null&&cache<=input?
  quote(selection.pricing,{inputToken:input-cache,outputToken:output,cachedToken:cache}).amount:null
 return {actual:charged,job:isRouter?reference(result.generationId,key):reference(result.requestId,key),
  receipt:{providerRequest:reference(result.requestId,key),generationId:reference(result.generationId,key),
   model:reference(result.providerModel,key)??selection.providerModel,input,output,total,cache,
   computedUpperCharge:computed,costSource:charged==null?null:'PROVIDER_REPORTED'}}
}
export async function submitText(quote,requestData,prompt,options,signal,validate){
 const result=await executeMetered({...requestData,selection:quote.selection,task:quote.task,inputHash:quote.inputHash,quantities:quote.quantities},{
  authorize:()=>{check(quote.session.active&&quote.session.key&&quote.session.info.ready,'Kết nối đã hết hạn.',403)},
  signal,
  submit:async()=>{
   let raw,contentError
   try{
    raw=await submitTextAdapter(quote.access,{config:{...options,provider:quote.access.provider,model:quote.access.model,priceLimit:quote.priceLimit},
     prompt,session:quote.session,signal})
   }catch(error){
    if(!error.receipt)throw error
    raw=error.receipt
    contentError=error
   }
   if(!contentError){
    try{await validate(raw.content)}catch(error){contentError=error}
   }
   const evidence=receipt(quote.selection,raw,quote.session.key)
   evidence.receipt.contentStatus=contentError?'FAILED':'VALIDATED'
   return {...evidence,code:contentError?'CONTENT_INVALID':null,output:{error:contentError}}
  }
 })
 if(result.repeated)throw new PublicError('Yêu cầu đã được ghi nhận. Xem lịch sử.',409)
 if(result.result.error)throw result.result.error
 return result.entry
}
export async function lookUpText(client,project,token){
 const entry=await usageEntry(token)
 check(entry?.project===project&&entry.mode==='CLOUD'&&entry.provider==='openrouter'&&entry.state==='UNKNOWN','Không tìm thấy giao dịch OpenRouter cần đối soát.',404)
 const {session,access}=connected(client,'ideas')
 const snapshot=JSON.parse(entry.snapshot)
 check(access.provider===entry.provider&&snapshot.providerModel===access.model&&entry.provider_job,
  'Cần đúng phiên kết nối, model và mã generation đã ghi.',409)
 const origin=openRouterChat.replace(/\/chat\/completions$/,'')
 const {data}=await request(origin+'/generation?id='+encodeURIComponent(entry.provider_job),session.key,AbortSignal.any([session.controller.signal,AbortSignal.timeout(10000)]))
 const amount=cash(data?.total_cost)
 check(data?.id===entry.provider_job&&amount!==null,'Provider chưa trả bằng chứng chi phí phù hợp.',409)
 const confirmed={actual:amount,state:'SETTLED',confirmed:true,providerJob:entry.provider_job,receipt:{costSource:'PROVIDER_REPORTED'}}
 const result=await settle(token,confirmed)
 return {id:result.id,state:result.state,actual:result.actual}
}
export async function recordTextInvoice(client,project,token,dollars,providerReference){
 const {session,access}=connected(client,'ideas')
 const entry=await usageEntry(token)
 const receipt=entry?JSON.parse(entry.snapshot).receipt:{}
 check(entry?.project===project&&entry.mode==='CLOUD'&&entry.provider===access.provider&&entry.state==='UNKNOWN'&&
  reference(providerReference,session.key)&&[entry.provider_job,receipt?.providerRequest,receipt?.generationId].includes(providerReference),
  'Mã trên hóa đơn phải khớp giao dịch đã ghi.',409)
 const result=await settle(token,{state:'SETTLED',actual:usd(dollars),confirmed:true,receipt:{costSource:'OPERATOR_INVOICE'}})
 return {id:result.id,state:result.state,actual:result.actual}
}
