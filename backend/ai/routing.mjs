import {check,PublicError} from '../errors.mjs'
import {modelFor,mockFor,profiles,tasks} from './registry.mjs'

export function selectionError(code,message,status=422){
 return Object.assign(new PublicError(message,status),{code})
}

export function validateCapability(model,task,requirements={}){
 const group=tasks[task]
 if(!group||model.category!==group[0]||!model.capabilities.includes(group[1]))
  throw selectionError('UNSUPPORTED_CAPABILITY','Model không hỗ trợ nhiệm vụ đã chọn.')
 if(['DISABLED','UNAVAILABLE','DEPRECATED'].includes(model.availability))
  throw selectionError('PROVIDER_UNAVAILABLE','Model đã ngừng hoặc không khả dụng.')
 if(requirements.referenceImages>0&&model.limits.references!==true)
  throw selectionError('UNSUPPORTED_CAPABILITY','Chưa xác nhận model hỗ trợ ảnh tham chiếu.')
 for(const [key,field,label] of [['aspect','aspects','tỷ lệ'],['seconds','durations','thời lượng'],['resolution','resolutions','độ phân giải'],['fps','fps','tốc độ khung hình']]){
  if(requirements[key]==null)continue
  if(!model.limits[field]?.includes(requirements[key])){
   const hint=key==='seconds'?' Kiểm tra một thời lượng khác hoặc chia shot.':''
   throw selectionError('UNSUPPORTED_CAPABILITY','Model chưa xác nhận hỗ trợ '+label+' đã chọn.'+hint)
  }
 }
 return model
}

export function resolveModel({task,mode,taskModel,shot,project,group,app,requirements,catalog=modelFor}){
 check(Object.hasOwn(tasks,task)&&['MOCK','LOCAL','CLOUD'].includes(mode),'Nhiệm vụ hoặc chế độ AI không hợp lệ.')
 const source=[['TASK',taskModel],['SHOT',shot],['PROJECT',project],['GROUP',group],['APP',app]].find(([,id])=>id)
 const model=source?catalog(source[1]):mode==='MOCK'?mockFor(task):null
 if(!model)throw selectionError('NOT_CONFIGURED','Chọn model cho nhiệm vụ này.')
 if(model.mode!==mode)throw selectionError('PROVIDER_UNAVAILABLE','Model thuộc chế độ khác. Hãy chọn lại cấu hình.')
 validateCapability(model,task,requirements)
 return {
  task,source:source?.[0]??'APP',model:model.id,provider:model.providerId,
  providerModel:model.providerModelId,mode,verification:model.verification,pricing:model.price
 }
}

export function validateProfile(profile){
 check(Object.hasOwn(profiles,profile),'Cấu hình chất lượng không hợp lệ.')
 return profile
}
