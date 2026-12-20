import {guard} from '../access.mjs'
import {tx} from '../database.mjs'
import {textProviders} from '../providers.mjs'
import {reserve,beginSubmit,settle} from './ledger.mjs'
import {selectionError} from './routing.mjs'

export const authorizeAI=guard

// Existing text execution keeps its approved Phase 03 wire contract and usage log.
export async function executeText(access,request){
 if(access.provider!=='mock')throw selectionError('NOT_CONFIGURED','Văn bản Cloud cần luồng dự toán và xác nhận.',403)
 return textAdapter(access,request)
}
function textAdapter(access,request){
 if(!access.allowed||access.provider!==request.config.provider||access.model!==request.config.model)
  throw selectionError('PROVIDER_UNAVAILABLE','Quyền hoặc model đã thay đổi.',403)
 const adapter=textProviders[access.provider]
 if(!adapter)throw selectionError('NOT_IMPLEMENTED','Chưa có adapter thực thi.')
 return adapter.generate(request)
}

export function submitTextAdapter(access,request){return textAdapter(access,request)}

// Commit the hold and the exclusive claim together, before any provider I/O.
export async function executeMetered(request,{authorize,submit,validate,signal}){
 await authorize(request.selection)
 if(typeof submit!=='function')throw selectionError('NOT_IMPLEMENTED','Chưa có adapter thực thi.')
 signal?.throwIfAborted()
 const hold=await tx(async()=>{
  if(request.story)await authorize(request.selection)
  const reserved=await reserve(request)
  if(reserved.repeated)return reserved
  signal?.throwIfAborted()
  if(!await beginSubmit(request.token))throw selectionError('CLAIM_FAILED','Không thể nhận quyền gửi.',409)
  return reserved
 })
 if(hold.repeated)return hold
 const snapshot=JSON.parse(hold.entry.snapshot)
 const selection={...request.selection,providerModel:snapshot.providerModel,pricing:snapshot.pricing}
 let result
 try{
  result=await submit({idempotencyKey:request.token,selection,signal})
  if(!result||typeof result!=='object'||result.pending===true&&!result.job||
   result.actual!=null&&(!Number.isSafeInteger(result.actual)||result.actual<0))throw Error('Invalid adapter response')
  await validate?.(result)
 }catch(error){
  // Only an adapter's affirmative proof that provider did not accept may release funds.
  await settle(request.token,error?.notAccepted===true?
   {state:'RELEASED',confirmed:true,code:'REJECTED'}:{state:'UNKNOWN',code:'SUBMIT_UNCERTAIN'})
  if(error?.notAccepted===true&&error.state)throw error
  const cause=selectionError(error?.notAccepted===true?'REQUEST_REJECTED':'UNKNOWN_EXECUTION',
   error?.notAccepted===true?'Nhà cung cấp từ chối yêu cầu.':'Chưa rõ trạng thái, cần đối soát trước khi gửi lại.',409)
  if(error?.unknown===true){cause.message=error.message+' Chưa rõ chi phí, cần đối soát.';cause.state=error.state}
  throw cause
 }
 const outcome={providerJob:result.job,receipt:result.receipt,
  ...(result.pending===true?{state:'PENDING'}:result.actual==null?{state:'UNKNOWN',code:'BILLING_UNCERTAIN'}:
   {state:'SETTLED',actual:result.actual,code:result.code})}
 let entry
 try{entry=await settle(request.token,outcome)}catch(error){
  if(error.status!==400&&error.code!=='DUPLICATE_PROVIDER_RECEIPT')throw error
  await settle(request.token,{state:'UNKNOWN',code:'INVALID_BILLING_RESPONSE'})
  throw selectionError('UNKNOWN_EXECUTION','Dữ liệu đối soát không hợp lệ. Chưa thể gửi lại.',409)
 }
 return {entry,repeated:false,warnings:hold.warnings,result:result.output}
}
