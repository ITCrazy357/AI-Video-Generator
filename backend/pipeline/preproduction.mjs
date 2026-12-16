import fs from 'node:fs'
import {check} from '../errors.mjs'
import {read} from '../repository.mjs'
import {initial,studio} from '../text/workflow.mjs'
import {schemas,screenplay,factual} from '../text/schema.mjs'
import {inspect,withPipelineMock} from '../access.mjs'
import {board} from '../storyboard.mjs'
import {library} from '../library.mjs'
import {analyze,norm} from '../../shared/creative.mjs'
import {duration,plan,pin,shot} from '../../shared/planning.mjs'
import {manifest,savePrompt} from '../../shared/production.mjs'
import {home} from '../config.mjs'
import {tokenFor} from './store.mjs'
import {one} from '../database.mjs'
import {usageEntry} from '../ai/ledger.mjs'

export const done=output=>({state:'COMPLETED',output})
export const skip=(message,output={})=>({state:'SKIPPED',message,output})
export const blocked=message=>({state:'BLOCKED',message})
export const review=(output,message)=>({state:'WAITING_APPROVAL',output,message})
export const boardArgs=c=>c.outputs.STORYBOARD_GENERATION
export const hasPicture=c=>Boolean(c.settings.input.sequence||c.settings.input.rough||c.settings.input.roughExport)
const out=(c,key)=>c.outputs[key]
const blank=schema=>Object.fromEntries(Object.keys(schema.properties).map(k=>[k,'']))
function editorBrief(brief,p,source){
 const {general:g,visual:v,content:k,audio:a,output:o}=brief
 return {...initial(p).brief,title:g.title||p.title,topic:g.topic,idea:g.idea||k.summary,category:v.kind,genre:g.genre,platform:g.platform,audience:g.audience,
  duration:g.duration,aspect:o.ratio,style:[v.style,v.kind,v.lighting,v.palette].filter(Boolean).join(' · '),storytelling:k.storytelling,language:g.language,
  tone:k.humor,emotion:k.emotion,dialogue:a.dialogue,narration:a.narration,characters:k.characters,required:k.required,avoid:k.avoid,
  extra:[k.message,k.structure,k.dialogueStyle,v.cameraMotion,v.characterMotion].filter(Boolean).join('\n'),source}
}
function manualSource(source,b){
 const lines=source.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
 check(lines.length&&lines.length<=500,'Kịch bản TXT cần 1–500 dòng nội dung.')
 return {...blank(schemas.Screenplay),title:b.title,logline:b.idea,synopsis:b.idea,characters:[],locations:[],
  totalDuration:b.duration,factChecks:factual(b)?['Kiểm chứng nội dung thuộc chủ đề '+(b.topic||b.title)]:[],
  scenes:lines.map((action,i)=>{const startTime=b.duration*i/lines.length,endTime=b.duration*(i+1)/lines.length
   return {...blank(schemas.ScriptScene),sceneId:crypto.randomUUID(),sceneNumber:i+1,title:'Cảnh '+(i+1),action,visualDescription:action,
    startTime,endTime,duration:endTime-startTime,characters:[],dialogue:[],narration:{text:''},soundEffects:[]}
  })}
}
function fromShotList(rows,b,fps){
 const groups=new Map()
 for(const row of rows){
  const group=groups.get(row.scene)??[]
  group.push(row);groups.set(row.scene,group)
 }
 const ordered=[...groups.entries()].sort((a,b)=>a[0]-b[0])
 check(ordered.every(([key],index)=>key===index+1),'Cảnh trong danh sách shot phải bắt đầu từ 1 và liên tiếp.')
 const result=manualSource(ordered.map(([,group])=>group.map(s=>s.action||s.title||b.title).join(' · ')).join('\n'),b)
 let total=0
 result.scenes.forEach((scene,i)=>{
  const frames=ordered[i][1].reduce((sum,s)=>sum+s.frames,0)
  const startTime=total/fps;total+=frames
  Object.assign(scene,{startTime,endTime:total/fps,duration:frames/fps})
 })
 return result
}
function applyCreativeInput(c,doc,data,script){
 const input=c.settings.input
 if(input.shots?.length){
  const scenes=script.scenes
  check(input.shots.every((s,i,rows)=>scenes[s.scene-1]&&(!i||rows[i-1].scene<=s.scene)),'Danh sách shot sai thứ tự hoặc cảnh không tồn tại.')
  for(const [i,scene] of scenes.entries())
   check(input.shots.filter(s=>s.scene===i+1).reduce((n,s)=>n+s.frames,0)===duration(scene,doc.options),'Thời lượng shot sai so với cảnh kịch bản.')
  doc.shots=input.shots.map((row,i)=>{
   const item=shot(doc,scenes[row.scene-1],row.frames,data,i)
   if(row.title)item.title=row.title
   if(row.action)item.action=row.action
   return item
  })
 }
 const assets=new Set([...(input.characters??[]),...(input.environments??[])])
 const references=[...new Set([...(input.references??[]),...c.settings.brief.visual.references])]
 if(assets.size||references.length)for(const s of doc.shots){
  check(!s.locked,'Không thể bổ sung tham chiếu vào shot đã khóa.')
  for(const item of data.items.filter(x=>assets.has(x.id)))if(!s.assets.some(x=>x.id===item.id))s.assets.push(pin(item,doc,s,data))
  if(references.length)s.refs=[...new Set([...s.refs,...references])]
 }
 for(const row of input.prompts??[]){
  const s=doc.shots[row.shot-1]
  check(s,'Prompt chỉ định shot không tồn tại.')
  savePrompt(doc,s,script.scenes.find(scene=>scene.sceneId===s.scene),'video',row.text)
 }
}
async function generate(c,step,extras={}){
 return withPipelineMock(c.pipeline.id,async client=>{
  const permission=inspect(client,'text',step)
  check(permission.state==='MOCK','Quy trình này yêu cầu chọn Mock văn bản.',403)
  const p=await read(c.id)
  return studio({id:c.id,op:'generate',step,rev:p.rev,token:tokenFor(c.stage.id,c.stage.doc.generation,step),
   operation:tokenFor(c.stage.id,step,c.stage.doc.generation),expectedProvider:permission.provider,expectedModel:permission.model,...extras},client)
 })
}
function scriptInput(c){return c.settings.input.scriptRev??out(c,'BRIEF_VALIDATION')?.scriptRev}
async function approvedCloudText(c,step){
 const operation=tokenFor(c.stage.id,step,c.stage.doc.generation)
 const committed=await one("SELECT rev,id FROM usage_logs WHERE project=? AND operation=? AND step=? AND status='DONE'",c.id,operation,step)
 if(!committed)return null
 const charge=await usageEntry(committed.id)
 if(charge?.run_id!==c.pipeline.id)return null
 const value=await read(c.id,committed.rev)
 return {value,request:charge.id,actual:charge.actual,providerJob:charge.provider_job,billing:charge.state}
}
const needsApproval=(c,key)=>c.settings.approvals.includes(key)&&c.stage.doc.approval?.status!=='APPROVED'
async function approvedScript(c){
 const rev=out(c,'SCRIPT_REVIEW')?.rev
 const p=await read(c.id,rev)
 check(p.studio?.status==='APPROVED','Chọn bản kịch bản đã duyệt.',409)
 return {rev:p.rev,script:p.studio.script}
}
export const preproduction={
 async BRIEF_VALIDATION(c){
  const {input,brief,provider}=c.settings
  const disk=fs.statfsSync(home)
  if(disk.bavail*disk.bsize<64*1024*1024)return blocked('Cần ít nhất 64 MiB trống để bắt đầu. Giải phóng dung lượng và thử lại.')
  const p=await read(c.id)
  if(input.board){
   const existing=await board({id:c.id,op:'get',board:input.board,version:input.boardVersion??undefined})
   return done({scriptRev:existing.script})
  }
  if(input.scriptRev){await read(c.id,input.scriptRev);return done({scriptRev:input.scriptRev})}
  if(hasPicture(c)&&!input.sourceText&&!input.importedScript)return done({sequence:input.sequence,rough:input.rough})
  if(p.studio?.script)return blocked('Dự án đã có kịch bản. Hãy chỉ định revision hoặc dùng một dự án trống.')
  const premise=brief.general.idea||brief.general.topic||brief.content.summary||p.title
  const count=input.videos.length||Math.min(500,Math.max(1,Math.round(brief.general.duration/brief.content.shotSeconds)))
  const topic=brief.general.topic||brief.general.idea||p.title
  const seed=provider==='mock'&&!input.sourceText&&!input.importedScript?
   Array.from({length:count},(_,i)=>'Cảnh '+(i+1)+' · '+topic).join('\n'):input.sourceText
  const b=editorBrief(brief,p,seed)
  b.idea||=premise
  if(brief.content.characters>=0&&input.sourceText&&!input.importedScript)b.characters=-1
  const raw=input.importedScript||(input.sourceText?manualSource(input.sourceText,b):
   input.shots?.length?fromShotList(input.shots,b,brief.output.fps):
   provider==='local'&&(input.videos.length||input.videoMap?.length)?
    manualSource(Array.from({length:count},(_,i)=>'Cảnh '+(i+1)+' · '+premise).join('\n'),b):null)
  const s=raw&&screenplay(raw,b,false)
  const value=await studio({id:c.id,rev:p.rev,op:'save',brief:b,...(s?{script:s}:{})})
  return done({rev:value.rev,scriptRev:s?value.rev:null,source:s?'import':provider})
 },
 async IDEA_GENERATION(c){
  const mode=c.stage.doc.ai?.mode
  if(scriptInput(c)||hasPicture(c)||!['CLOUD','MOCK'].includes(mode)&&c.settings.provider!=='mock'||c.settings.brief.general.idea)return skip('Dùng dữ liệu đã cung cấp.')
  if(mode==='CLOUD'){
   const result=await approvedCloudText(c,'ideas')
   if(!result)return blocked('Xem dự toán và xác nhận gửi Text AI. Sau khi có kết quả, chọn tiếp tục.')
   const {value,...billing}=result
   return done({ideas:value.studio.ideas.slice(-3),rev:value.rev,source:'CLOUD',...billing})
  }
  const value=await generate(c,'ideas',{count:3})
  if(value.studio.ideas.length&&c.pipeline.mode==='FULL_AUTO'){
   await studio({id:c.id,op:'save',rev:value.rev,selected:[value.studio.ideas.at(-3).id]})
  }
  return done({ideas:value.studio.ideas.slice(-3),rev:value.rev,source:'MOCK',request:value.studio.origins?.ideas?.request})
 },
 async SCRIPT_GENERATION(c){
  const rev=scriptInput(c)
  if(rev){check((await read(c.id,rev)).studio?.script,'Không tìm thấy nội dung kịch bản.');return skip('Dùng kịch bản đã chọn.',{rev})}
  if(hasPicture(c))return skip('Dùng bản dựng đã có.')
  const mode=c.stage.doc.ai?.mode
  if(mode==='CLOUD'){
   const result=await approvedCloudText(c,'screenplay')
   if(!result?.value.studio?.script)return blocked('Xem dự toán và xác nhận gửi Text AI. Với video dài, chọn revision đã ghép từ Xưởng biên kịch.')
   const {value,...billing}=result
   return done({rev:value.rev,scenes:value.studio.script.scenes.length,source:'CLOUD',...billing})
  }
  if(c.settings.provider!=='mock'&&mode!=='MOCK')return blocked('Nhập kịch bản TXT/JSON hoặc chọn revision kịch bản đã có.')
  const s=await generate(c,'screenplay')
  return done({rev:s.rev,scenes:s.studio.script.scenes.length,source:'MOCK',request:s.studio.origins?.screenplay?.request})
 },
 async SCRIPT_REVIEW(c){
  const source=out(c,'SCRIPT_GENERATION').rev
  if(hasPicture(c)&&!source)return skip('Dùng bản dựng đã có.')
  const pinned=await read(c.id,source)
  const decided=c.stage.doc.approval?.status==='APPROVED'
  const p=decided&&!c.settings.input.scriptRev&&!c.settings.input.board?await read(c.id):pinned
  screenplay(p.studio.script,p.studio.brief)
  if(needsApproval(c,'SCRIPT_REVIEW')||p.studio.status!=='APPROVED'&&!decided&&
   (out(c,'SCRIPT_GENERATION')?.source==='CLOUD'||!(c.pipeline.doc.owned&&c.pipeline.mode==='FULL_AUTO')))
   return review({rev:p.rev},'Kiểm tra hoặc sửa kịch bản trong Xưởng biên kịch rồi xác nhận.')
  if(p.studio.status==='APPROVED')return done({rev:p.rev})
  check(!c.settings.input.scriptRev&&!c.settings.input.board,'Hãy duyệt revision trong Xưởng hoặc chọn bản đã duyệt.',409)
  const value=await studio({id:c.id,rev:p.rev,op:'approve'})
  return done({rev:value.rev})
 },
 async ENTITY_EXTRACTION(c){
  if(hasPicture(c))return skip('Dùng bản dựng đã có.')
  if(c.settings.input.board)return skip('Giữ tài sản đã ghim trong storyboard.')
  const version=await approvedScript(c)
  return done({items:analyze(version,null),rev:version.rev,source:'metadata'})
 },
 async CHARACTER_PLANNING(c){return saveAssets(c,'character')},
 async ENVIRONMENT_PLANNING(c){return saveAssets(c,'environment')},
 async STORYBOARD_GENERATION(c){
  if(hasPicture(c)){
   const {board:boardId,boardVersion}=c.settings.input
   return skip('Dùng bản dựng đã có.',boardId?{board:boardId,version:boardVersion}:{})
  }
  const current=await read(c.id),data=await board({id:c.id,op:'list'})
  const approved=out(c,'SCRIPT_REVIEW').rev,version=data.scripts.find(x=>x.rev===approved)
  check(version,'Không tìm thấy phiên bản kịch bản đã duyệt.')
  const input=c.settings.input,checkpoint=c.stage.doc.output||c.stage.doc.checkpoint
  let doc
  const supplements=input.characters?.length||input.environments?.length||input.prompts?.length||input.references?.length
  if(checkpoint?.board)doc=await board({id:c.id,op:'get',board:checkpoint.board})
  else if(input.board&&!supplements)doc=await board({id:c.id,op:'get',board:input.board,version:input.boardVersion??undefined})
  else{
   const {output:o,content:k}=c.settings.brief
   if(input.board){
    doc=await board({id:c.id,op:'get',board:input.board,version:input.boardVersion})
    doc={...doc,id:crypto.randomUUID(),version:0,title:doc.title+' · Bổ sung đầu vào',status:'PLANNED',trash:[]}
   }else{
    const min=Math.min(1,...(input.shots??[]).map(x=>x.frames/o.fps))
    const max=Math.max(8,k.shotSeconds,...(input.shots??[]).map(x=>x.frames/o.fps))
    doc=plan(data,version,{fps:o.fps,ratio:o.ratio,min,max,preferred:k.shotSeconds,clips:'',pacing:k.pacing},input.shots?.length?'manual':'local')
   }
   applyCreativeInput(c,doc,data,version.script)
   const value=await board({id:c.id,op:'save',rev:current.rev,seq:data.seq,doc})
   doc.version=value.version
  }
  const result={board:doc.id,version:doc.version,count:doc.shots.length}
  if(needsApproval(c,'STORYBOARD_GENERATION'))return review(result,'Xem storyboard trước khi sản xuất clip.')
  if(['APPROVED','READY_FOR_GENERATION'].includes(doc.status))return done(result)
  if(input.board&&!supplements)return blocked('Chọn storyboard đã duyệt.')
  doc.status='APPROVED'
  for(const shot of doc.shots)if(!shot.locked)shot.status='APPROVED'
  const saved=await board({id:c.id,op:'save',rev:current.rev,seq:data.seq,doc})
  return done({...result,version:saved.version})
 },
 async SHOT_PLANNING(c){
  if(hasPicture(c))return skip('Dùng bản dựng đã có.')
  const doc=await board({id:c.id,op:'get',...boardArgs(c)})
  return done({shots:doc.shots.map(s=>({id:s.id,scene:s.scene,frames:s.frames,depends:s.depends?.id??null}))})
 },
 async PROMPT_GENERATION(c){
  if(hasPicture(c))return skip('Dùng bản dựng đã có.')
  const m=await productionManifest(c)
  check(m.contentReady&&m.shots.every(s=>s.prompts.video.text.trim()),'Storyboard hoặc prompt chưa sẵn sàng.')
  return done({scriptRev:m.scriptVersion,shots:m.shots.map(s=>({id:s.id,prompt:s.prompts.video.text}))})
 },
 async REFERENCE_PREPARATION(c){
  if(hasPicture(c))return skip('Dùng bản dựng đã có.')
  const m=await productionManifest(c),ids=[...c.settings.brief.visual.references,...(c.settings.input.references??[])]
  check(ids.every(id=>m.images.some(i=>i.image===id)),'Ảnh yêu cầu chưa được gắn vào storyboard.')
  return done({images:m.images.map(i=>({id:i.image,sha:i.sha}))})
 }
}
async function saveAssets(c,type){
 if(hasPicture(c))return skip('Dùng bản dựng đã có.')
 if(c.settings.input.board)return skip('Giữ tài sản đã ghim trong storyboard.')
 const references=type==='character'?c.settings.input.characters:c.settings.input.environments
 if(references?.length){
  const data=await library({id:c.id,op:'get'})
  return skip('Dùng hồ sơ đã chọn.',{items:data.items.filter(x=>references.includes(x.id)).map(x=>({id:x.id,version:x.version,reused:true}))})
 }
 const p=await read(c.id)
 let data=await library({id:c.id,op:'get'})
 const saved=[]
 for(const item of out(c,'ENTITY_EXTRACTION').items.filter(x=>x.type===type)){
  const existing=data.items.find(x=>x.type===type&&!x.archived&&norm(x.name)===norm(item.name))
  if(existing){saved.push({id:existing.id,version:existing.version,reused:true});continue}
  data=await library({id:c.id,rev:p.rev,seq:data.seq,op:'save',item})
  saved.push({id:item.id,version:1,reused:false})
 }
 return done({items:saved})
}
export async function productionManifest(c){
 const args=boardArgs(c)
 const [d,data]=await Promise.all([board({id:c.id,op:'get',...args}),board({id:c.id,op:'list'})])
 const v=await approvedScript(c)
 return manifest(d,data,v.script)
}
