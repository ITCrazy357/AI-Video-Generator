import {stageKeys} from '../../shared/pipeline.mjs'
import {check} from '../errors.mjs'
import {catalogVersion,modelFor,tasks} from './registry.mjs'
import {modelSettings,routeTask} from './settings.mjs'
import {validateProfile} from './routing.mjs'
import {promptVersion} from '../text/prompts.mjs'

const stageTasks={IDEA_GENERATION:'idea',SCRIPT_GENERATION:'script',VIDEO_GENERATION:'video',VOICE_PRODUCTION:'speech'}

export function requestedAI(input={}){
 check(input&&typeof input==='object'&&!Array.isArray(input),'Cấu hình AI không hợp lệ.')
 const profile=validateProfile(input.profile??'BALANCED')
 const textMode=input.textMode??null
 check(textMode==null||['MOCK','CLOUD'].includes(textMode),'Chế độ văn bản không hợp lệ.')
 const overrides=input.models??{}
 check(overrides&&typeof overrides==='object'&&!Array.isArray(overrides)&&
  Object.entries(overrides).every(([key,model])=>Object.values(stageTasks).includes(key)&&modelFor(model)),'Chọn model trong danh mục cho công đoạn được hỗ trợ.')
 return {profile,...(textMode?{textMode}:{}),models:Object.fromEntries(Object.entries(overrides).sort(([a],[b])=>a.localeCompare(b)))}
}

export async function pipelineModels(project,settings,ai){
 const rows=await modelSettings(project)
 const stages=Object.fromEntries(stageKeys.map(stage=>{
  const task=stageTasks[stage]
  const voice=settings.brief.audio.voiceMode
  const isText=stage==='IDEA_GENERATION'||stage==='SCRIPT_GENERATION'
  const enabled=task&&(stage==='VOICE_PRODUCTION'?['mock','local'].includes(voice):
   stage==='VIDEO_GENERATION'||settings.provider==='mock'||isText&&ai.textMode!=null)
  if(!enabled)return [stage,{needsAI:false,mode:'LOCAL',task:null,selection:null,estimatedCost:0}]
  const mode=stage==='VOICE_PRODUCTION'?voice.toUpperCase():isText&&ai.textMode?ai.textMode:settings.provider.toUpperCase()
  const choice=ai.models[task]
  const selection=mode==='LOCAL'&&!choice?{
   task,mode,provider:'local',model:stage==='VOICE_PRODUCTION'?'local:windows-speech':'local:ffmpeg',source:'APP',pricing:null
  }:routeTask(rows,task,mode,{taskModel:choice})
  check(selection.mode!=='CLOUD'||isText&&selection.pricing,'Pipeline chỉ mở Cloud cho văn bản có dữ liệu giá.',403)
  return [stage,{needsAI:selection.mode!=='LOCAL',mode,task,group:tasks[task][0],capability:tasks[task][1],selection,
   ...(isText?{promptVersion:promptVersion(tasks[task][1])}:{}),estimatedCost:selection.mode==='CLOUD'?null:0}]
 }))
 for(const task of Object.keys(ai.models))check(Object.values(stages).some(stage=>stage.task===task),'Lựa chọn model không áp dụng cho cấu hình sản xuất này.')
 return {version:catalogVersion,profile:ai.profile,textMode:ai.textMode,models:ai.models,stages}
}
