import {check} from '../errors.mjs'
import {read} from '../repository.mjs'
import {board} from '../storyboard.mjs'
import {library} from '../library.mjs'
import {getVersion} from '../timeline-store.mjs'
import {getSource,available} from '../timeline-media.mjs'
import {stageKeys,reviewStages} from '../../shared/pipeline.mjs'
import {lengthOf} from '../../shared/timeline-model.mjs'
import {directory,fileOK,uuid} from '../video-media.mjs'
import {local} from '../storage.mjs'
import fs from 'node:fs/promises'

export const roughPath=(project,id)=>uuid(project)&&uuid(id)?directory(project)+'/exports/'+id+'.mp4':null
export async function listRoughCuts(project){
 const dir=local(directory(project)+'/exports'),files=await fs.readdir(dir,{withFileTypes:true}).catch(e=>{if(e.code==='ENOENT')return [];throw e})
 const rough=[]
 for(const f of files.filter(f=>f.isFile()&&f.name.endsWith('.mp4')&&uuid(f.name.slice(0,-4))).slice(0,150)){
  const info=await fs.stat(dir+'/'+f.name).catch(e=>{if(e.code!=='ENOENT')throw e})
  if(info?.size)rough.push({id:f.name.slice(0,-4),updated:info.mtime.toISOString()})
 }
 return rough.sort((a,b)=>b.updated.localeCompare(a.updated))
}

const choice=(condition,key,available)=>condition?{key,state:available?'AVAILABLE':'MISSING'}:null
export async function inspectIntake(project,settings){
 const {input,brief,provider,startAt}=settings
 const requested=structuredClone(input)
 const current=project?await read(project):null
 const needsProject=Boolean(input.scriptRev||input.board||input.sequence||input.rough||input.roughExport||input.videos.length||
  input.videoMap?.length||input.audio?.length||input.characters?.length||input.environments?.length||input.references?.length||
  brief.visual.references.length||brief.audio.musicAsset)
 const inventory=[]
 const list=(name,present,ok)=>inventory.push(choice(present,name,ok))
 const missing=[]
 if(needsProject&&!project)missing.push({key:'project',reason:'Chọn dự án chứa các đầu vào đã lưu.'})
 if(current&&current.status!=='ACTIVE')missing.push({key:'project',reason:'Cần dự án đang hoạt động.'})

 const hasBrief=Boolean(brief.general.idea||brief.general.topic||brief.content.summary)
 const hasScript=Boolean(input.importedScript||input.sourceText||input.shots?.length||input.scriptRev)
 if(current&&!requested.scriptRev&&!input.board&&!input.sequence&&!hasScript&&current.studio?.status==='APPROVED')
  requested.scriptRev=current.rev
 list('idea',hasBrief,hasBrief)
 list('brief',true,true)
 if(input.scriptRev&&current){
  const script=await read(project,input.scriptRev)
  list('script',true,Boolean(script.studio?.script))
 }else list('script',input.importedScript||input.sourceText||requested.scriptRev,true)
 let boardDoc=null,sequence=null
 if(project&&input.board){
  boardDoc=await board({id:project,op:'get',board:input.board,version:input.boardVersion??undefined})
  requested.boardVersion=boardDoc.version
  list('storyboard',true,['APPROVED','READY_FOR_GENERATION'].includes(boardDoc.status))
 }
 if(project&&input.sequence){
  sequence=await getVersion(project,input.sequence,input.sequenceRevision)
  if(sequence)requested.sequenceRevision=sequence.revision
  list('timeline',true,Boolean(sequence&&lengthOf(sequence.doc)>0))
 }
 if(input.shots?.length){
  const total=input.shots.reduce((n,s)=>n+s.frames,0)
  const sameLength=total===Math.round(brief.general.duration*brief.output.fps)
  list('shots',true,sameLength&&!input.sequence&&!input.rough&&!input.roughExport)
 }
 list('prompts',input.prompts?.length,Boolean(!input.sequence&&!input.rough&&!input.roughExport&&input.prompts?.every(p=>p.text)))
 if(project&&[input.characters,input.environments,input.references,brief.visual.references].some(x=>x?.length)){
  const data=await library({id:project,op:'get'})
  for(const [key,ids,type] of [['characters',input.characters,'character'],['environments',input.environments,'environment']]){
   if(ids?.length)list(key,true,ids.every(id=>data.items.some(x=>x.id===id&&x.type===type&&!x.archived)))
  }
  const references=[...new Set([...(input.references??[]),...brief.visual.references])]
  if(references.length)list('references',true,references.every(id=>data.images.some(x=>x.image===id&&x.ok)))
 }
 if(project){
  const videoIds=[...input.videos,...(input.videoMap??[]).map(x=>x.id)]
  const audioIds=[...(input.audio??[]).map(x=>x.id),...(brief.audio.musicAsset?[brief.audio.musicAsset]:[])]
  async function media(ids,kind,requireImport=false){
   if(!ids.length)return true
   const values=new Map()
   for(const id of new Set(ids))values.set(id,await getSource(project,id))
   return ids.every(id=>{
    const row=values.get(id)
    return available(row)&&row.kind===kind&&(!requireImport||row.origin==='import')
   })
  }
  if(videoIds.length)list('videos',true,await media(videoIds,'video',!input.sequence&&!input.rough&&!input.roughExport))
  if(audioIds.length)list('audio',true,await media(audioIds,'audio'))
  if(input.rough)list('rough',true,await media([input.rough],'video'))
  if(input.roughExport)list('rough-export',true,Boolean(fileOK(roughPath(project,input.roughExport))))
 }
 list('subtitles',input.subtitles,Boolean(input.subtitles?.text))
 list('render',brief.output.profile,true)
 for(const item of inventory.filter(x=>x?.state==='MISSING'))
  missing.push({key:item.key,reason:'Đầu vào chưa khả dụng hoặc sai điều kiện. Kiểm tra phiên bản, loại và thời lượng.'})
 const hasPicture=Boolean(input.sequence||input.rough||input.roughExport)
 const scriptReady=Boolean(hasScript||requested.scriptRev||input.board||hasPicture)
 if(!scriptReady&&!hasBrief&&provider==='mock'&&!(input.prompts?.length||input.characters?.length||input.environments?.length||input.references?.length||brief.general.title))
  missing.push({key:'idea',reason:'Nhập ý tưởng, tiêu đề hoặc đầu vào có thể dùng để lập kịch bản.'})
 if(!scriptReady&&provider!=='mock'&&!input.videos.length&&!input.videoMap?.length)
  missing.push({key:'script',reason:'Cần kịch bản, danh sách shot, Timeline hoặc clip đủ để dựng một bản Local.'})
 if(input.board&&input.shots?.length)missing.push({key:'shots',reason:'Chọn storyboard hoặc danh sách shot khi cấu trúc hai nguồn khác nhau.'})
 if([input.sequence,input.rough,input.roughExport].filter(Boolean).length>1)
  missing.push({key:'rough',reason:'Chọn một nguồn dựng hình làm mốc, Timeline hoặc rough cut.'})
 if(input.videos.length&&input.videoMap?.length)missing.push({key:'videos',reason:'Chọn danh sách clip tuần tự hoặc ánh xạ theo số shot.'})
 if(hasPicture&&input.videoMap?.length)missing.push({key:'videos',reason:'Ánh xạ theo shot cần một storyboard. Dùng danh sách clip để nối thêm vào bản dựng có sẵn.'})
 if(hasPicture&&(input.references?.length||input.characters?.length||input.environments?.length))
  missing.push({key:'picture',reason:'Hồ sơ và ảnh tham chiếu dùng khi lập storyboard. Thêm ảnh trực tiếp vào Timeline nếu đã chốt nguồn hình.'})
 const pictureReuse=hasPicture
 const skipped=new Set([
  ...(scriptReady||provider!=='mock'?['IDEA_GENERATION']:[]),
  ...(scriptReady?['SCRIPT_GENERATION']:[]),
  ...(pictureReuse?stageKeys.slice(stageKeys.indexOf('SCRIPT_REVIEW'),stageKeys.indexOf('TIMELINE_ASSEMBLY')):[]),
  ...(input.board?['ENTITY_EXTRACTION','CHARACTER_PLANNING','ENVIRONMENT_PLANNING']:[]),
  ...(input.characters?.length?['CHARACTER_PLANNING']:[]),
  ...(input.environments?.length?['ENVIRONMENT_PLANNING']:[])
 ])
 if(input.rough||input.roughExport)skipped.delete('ROUGH_CUT')
 const stages=stageKeys.map(key=>({key,action:skipped.has(key)?'REUSE':settings.approvals.includes(key)&&reviewStages.includes(key)?'CONFIRM':'RUN'}))
 return {input:requested,artifacts:inventory.filter(Boolean),missing,stages,requestedStart:startAt}
}
export function acceptedIntake(plan){
 const errors=plan.missing.map(x=>x.reason)
 check(!errors.length,[...new Set(errors)].join(' '))
 return plan.input
}
