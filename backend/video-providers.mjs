import {setTimeout as delay} from 'node:timers/promises'
import fs from 'node:fs'
import {atomic,fileOK,inspectVideo,renderImages} from './video-media.mjs'
import {check} from './errors.mjs'
import {local} from './storage.mjs'
import {hasFF} from './config.mjs'

export const cloudModes=['TEXT_TO_VIDEO','IMAGE_TO_VIDEO','FIRST_LAST_FRAME','REFERENCE_TO_VIDEO','VIDEO_TO_VIDEO','VIDEO_EXTENSION']
export const modes=['LOCAL_RENDER','MOCK_GENERATION','MANUAL_IMPORT',...cloudModes]
export const unavailable=['Google Veo','Kling AI','Seedance','Runway','Luma AI','MiniMax Hailuo','OpenRouter Video','ComfyUI','Wan','LTX-Video']
export const scenarios=['success','failed','timeout','rate-limit','invalid-key','credits','unavailable','download','corrupt','duplicate','unknown','interrupted','partial']
const common={
 firstFrame:true,lastFrame:true,multipleReferences:true,characterReferences:false,extension:false,
 seed:false,negative:false,nativeAudio:false,cameraControl:false,promptMax:30000,maxReferences:8,
 duration:{minFrames:1,maxFrames:14400},resolution:{min:144,max:1920},ratio:{min:.2,max:5},
 cancellation:true,progress:true,idempotency:true,pricing:'local'
}

export class VideoProvider {
 constructor(capabilities){this.capabilities=Object.freeze({...common,...capabilities})}
 getCapabilities(){return this.capabilities}
 validateConfiguration(){check(hasFF,'Cần FFmpeg để sản xuất video.')}
 validateInput(_shot,settings){this.validateConfiguration();check(settings.generation<=this.capabilities.duration.maxFrames,'Thời lượng tạo quá lớn.')}
 estimateCost(){return 0}
 normalizeResponse(result){return result}
 mapProviderError(error){return {message:error.message||'Lỗi xử lý.',unknown:error.unknown===true}}
 async submitGeneration(context){await context.render()}
 async getJobStatus(){return 'COMPLETED'}
 async cancelGeneration(controller){controller.abort()}
 async downloadResult(context){return context.original}
}
export class LocalFFmpegProvider extends VideoProvider{
 constructor(){super({modes:['LOCAL_RENDER'],model:'ffmpeg-7.1',maxConcurrent:2,cameraControl:'image-effects'})}
 async submitGeneration({destination,settings,images,signal,onFrame,publish,labels}){
  await renderImages(destination,settings,images,images.length?null:{...labels,name:'KHUNG HINH PLACEHOLDER'},{signal,onFrame,publish})
 }
}
export class MockVideoProvider extends VideoProvider{
 constructor(){super({modes:['MOCK_GENERATION'],model:'fixture-v1',maxConcurrent:3,pricing:'mock'})}
 async submitGeneration({destination,settings,images,labels,signal,onFrame,publish,retry}){
  await delay(settings.delay,undefined,{signal})
  const fault=settings.scenario
  const message={failed:'Mock thất bại',timeout:'Mock timeout', 'rate-limit':'Mock giới hạn lượt',
   'invalid-key':'Mock khóa không hợp lệ',credits:'Mock thiếu số dư',unavailable:'Mock dịch vụ không sẵn sàng',
   duplicate:'Mock có yêu cầu trùng',unknown:'Mock trạng thái chưa xác định',interrupted:'Mock gián đoạn'}
  if(!retry&&message[fault])throw Object.assign(Error(message[fault]),{unknown:['timeout','duplicate','unknown','interrupted'].includes(fault)})
  if(!retry&&fault==='partial'&&labels.shot%2===0)throw Error('Mock lỗi một phần batch.')
  if(!retry&&fault==='corrupt'){await atomic(destination,tmp=>fs.promises.writeFile(local(tmp),'Mock corrupt'),{publish});return}
  await renderImages(destination,settings,images,{...labels,name:'MOCK'},{signal,onFrame,publish})
 }
 async downloadResult(context){
  if(context.settings.scenario==='download'&&!context.retry)throw Error('Mock lỗi tải xuống.')
  return context.original
 }
}
export class ManualImportProvider extends VideoProvider{
 constructor(){super({modes:['MANUAL_IMPORT'],model:'manual',maxConcurrent:2,nativeAudio:true,firstFrame:false,lastFrame:false,multipleReferences:false,maxReferences:0})}
 validateInput(shot,settings,input){
  super.validateInput(shot,settings)
  check(input&&fileOK(input.file),'Chọn video hợp lệ đã nhập.')
  check(settings.hold||Math.round(input.meta.seconds/settings.speed*settings.fps)>=settings.frames+settings.trimIn,
   'Video có thể quá ngắn. Chọn video khác, giảm tốc hoặc bật giữ khung cuối.')
 }
 async submitGeneration(){check(false,'Video nhập được dùng trực tiếp từ kho.')}
 async downloadResult({input}){return input.file}
}
export const adapters={
 LOCAL_RENDER:new LocalFFmpegProvider(),
 MOCK_GENERATION:new MockVideoProvider(),
 MANUAL_IMPORT:new ManualImportProvider()
}
export const capabilities=()=>({
 modes:Object.fromEntries(Object.entries(adapters).map(([mode,p])=>[mode,p.getCapabilities()])),
 future:unavailable.map(name=>({name,state:'NOT_IMPLEMENTED'})),cloudModes,scenarios
})
export {inspectVideo}
