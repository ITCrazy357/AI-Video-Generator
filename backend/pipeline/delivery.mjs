import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {read} from '../repository.mjs'
import {board} from '../storyboard.mjs'
import {getVersion} from '../timeline-store.mjs'
import {quality} from '../quality.mjs'
import {local} from '../storage.mjs'
import {sha256} from '../video-media.mjs'
import {zip} from '../video-package.mjs'
import {check} from '../errors.mjs'
import {config} from '../config.mjs'
import {exportSubtitles} from '../../shared/subtitle-model.mjs'
import {done,productionManifest,boardArgs} from './preproduction.mjs'
import {verifyFile} from './media-stages.mjs'
import {digest,tokenFor} from './store.mjs'

export const pipelineFile=/^storage\/[a-f0-9-]{36}\/pipeline\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.zip$/
export const deliveryParts=['video','script','storyboard','shots','prompts','subtitles','audio','quality','report']
const asJson=(name,data)=>({name,text:JSON.stringify(data,null,2)})
const csv=s=>'"'+String(s??'').replaceAll('"','""')+'"'
const safeFiles=value=>{
 if(Array.isArray(value))return value.map(safeFiles)
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value)
  .filter(([key])=>!['lease','token','request','request_hash','source','original','media','file','path','thumbnail','thumb','temporary'].includes(key))
  .map(([key,item])=>[key,safeFiles(item)]))
 if(typeof value==='string')return value.replace(/(?:[a-z]:[\\/]|\\\\|\/(?:home|root|Users|tmp|var)\/)[^\s"<>|]*/gi,'[đường dẫn cục bộ]')
  .replace(/(?:sk-[\w-]{6,}|Bearer\s+\S+)/gi,'[đã ẩn]')
 return value
}
export async function delivery(c,parts=deliveryParts){
 const report=c.outputs.FINAL_VERIFICATION
 await verifyFile(report.file,report.sha)
 if(c.settings.input.sequence&&c.settings.startAt==='FINAL_RENDER'&&c.stage&&c.pipeline.doc.storyExport)
  return done({file:report.file,sha:report.sha,verified:true})
 const final=c.outputs.FINAL_RENDER
 const {doc}=await getVersion(c.id,final.sequence,final.revision)
 const scriptInfo=parts.includes('script')&&c.outputs.SCRIPT_REVIEW?.rev?await read(c.id,c.outputs.SCRIPT_REVIEW.rev):null
 const script=scriptInfo?.studio.script
 const m=boardArgs(c)?.board&&parts.some(x=>['storyboard','shots','prompts'].includes(x))?await productionManifest(c):null
 const qualityReport=parts.includes('quality')&&c.outputs.QUALITY_CONTROL?.run?await quality({id:c.id,op:'report',run:c.outputs.QUALITY_CONTROL.run}):null
 const entries=[]
 if(parts.includes('video'))entries.push({name:'video.mp4',file:report.file})
 if(parts.includes('script')&&script)entries.push(asJson('script.json',safeFiles(script)),
  {name:'script.txt',text:safeFiles(script.scenes.map(s=>s.sceneNumber+' · '+s.title+'\n'+s.action+'\n'+s.narration.text+'\n'+s.dialogue.map(d=>d.speaker+' · '+d.line).join('\n')).join('\n\n'))})
 if(parts.includes('storyboard')&&m){
  const layout=await board({id:c.id,op:'get',...boardArgs(c)})
  entries.push(asJson('storyboard.json',safeFiles(layout)),asJson('production-manifest.json',safeFiles(m)))
 }
 if(parts.includes('shots')&&m)entries.push({name:'shots.csv',text:'shot,title,frames\n'+m.shots.map(s=>[s.number,csv(safeFiles(s.title)),s.frames].join(',')).join('\n')})
 if(parts.includes('prompts')&&m)entries.push(asJson('prompts.json',safeFiles(m.shots.map(s=>({id:s.id,prompts:s.prompts})))))
 if(parts.includes('subtitles')){
  const srt=exportSubtitles(doc,'srt')
  if(srt.trim())entries.push({name:'subtitles.srt',text:safeFiles(srt)},{name:'subtitles.vtt',text:safeFiles(exportSubtitles(doc,'vtt'))})
 }
 const mix=c.outputs.AUDIO_MIXING
 if(parts.includes('audio')&&mix?.file&&mix.file.endsWith('.wav')){
  for(const [role,stem] of Object.entries(mix.files??{})){
   if(!/^[a-z-]{1,30}$/.test(role))continue
   await verifyFile(stem.file,stem.sha)
   entries.push({name:'audio/'+role+'.wav',file:stem.file})
  }
 }
 if(parts.includes('quality')&&qualityReport)entries.push(asJson('quality.json',safeFiles(qualityReport)))
 if(parts.includes('report'))entries.push(asJson('production.json',safeFiles({run:c.pipeline.id,project:c.id,mode:c.pipeline.mode,estimate:c.pipeline.doc.estimate,
  providerMode:c.settings.provider,videoAdapter:c.outputs.VIDEO_GENERATION?.source,stages:Object.keys(c.outputs),revision:final.revision})),
  asJson('cost.json',{estimatedApi:c.pipeline.doc.estimate?.estimatedCost??null,actualApi:Object.values(c.pipeline.doc.ai?.stages??{}).some(s=>s.mode==='CLOUD')||c.pipeline.doc.ai?.textMode==='CLOUD'?null:0,currency:'USD'}))
 const thumb=c.outputs.VIDEO_GENERATION?.shots?.[0]?.thumb
 if(parts.includes('video')&&thumb&&fs.statSync(local(thumb),{throwIfNoEntry:false})?.size)entries.push({name:'thumbnail.jpg',file:thumb})
 entries.push(asJson('export.json',safeFiles(report)))
 const size=()=>entries.reduce((bytes,e)=>bytes+(e.file?fs.statSync(local(e.file)).size:Buffer.byteLength(e.text)),0)
 const limit=(config.features.portfolioGuest?16:240)*1024*1024
 const excluded=[]
 // Keep the master and all original stems on disk. Never trim a custom package.
 if(c.stage&&!config.features.portfolioGuest&&size()>limit){
  for(let i=entries.length-1;i>=0;i--){
   const {name}=entries[i]
   if(name.startsWith('audio/')&&name!=='audio/master.wav'){
    excluded.push(name)
    entries.splice(i,1)
   }
  }
 }
 check(size()<=limit,'Gói bàn giao vượt giới hạn. Bỏ bớt thành phần.')
 const checks=[]
 for(const entry of entries){
  c.signal?.throwIfAborted()
  checks.push({name:entry.name,sha256:entry.file?await sha256(entry.file):createHash('sha256').update(entry.text).digest('hex')})
 }
 check(checks.find(x=>x.name==='video.mp4')?.sha256===report.sha||!parts.includes('video'),'MP4 thay đổi khi đóng gói.')
 entries.push(asJson('manifest.json',{version:1,project:c.id,run:c.pipeline.id,files:checks,excluded,exportFingerprint:digest(report)}))
 const packageId=c.stage?tokenFor(c.stage.id,c.stage.doc.generation,'delivery'):tokenFor(c.pipeline.id,checks)
 const archive='storage/'+c.id+'/pipeline/'+c.pipeline.id+'/'+packageId+'.zip'
 await zip(archive,entries,{signal:c.signal,publish:c.publishFile})
 c.signal?.throwIfAborted()
 return done({file:archive,sha:await sha256(archive),bytes:fs.statSync(local(archive)).size,entries:checks,excluded})
}
