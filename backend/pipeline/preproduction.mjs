import fs from 'node:fs'
import {check} from '../errors.mjs'
import {read} from '../repository.mjs'
import {initial,studio} from '../text/workflow.mjs'
import {schemas,screenplay,factual} from '../text/schema.mjs'
import {inspect,manage} from '../access.mjs'
import {board} from '../storyboard.mjs'
import {library} from '../library.mjs'
import {analyze,norm} from '../../shared/creative.mjs'
import {plan} from '../../shared/planning.mjs'
import {manifest} from '../../shared/production.mjs'
import {config,home} from '../config.mjs'
import {tokenFor} from './store.mjs'

export const done=output=>({state:'COMPLETED',output})
export const skip=(message,output={})=>({state:'SKIPPED',message,output})
export const blocked=message=>({state:'BLOCKED',message})
export const review=(output,message)=>({state:'WAITING_APPROVAL',output,message})
export const boardArgs=c=>c.outputs.STORYBOARD_GENERATION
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
async function generate(c,step,extras={}){
 const client='pipeline-'+c.pipeline.id
 if(!config.features.portfolioGuest&&inspect(client,'text').state!=='MOCK')
  await manage({op:'save',group:'text',mode:'mock',provider:'mock'},null,client)
 const permission=inspect(client,'text',step)
 check(permission.state==='MOCK','Quy trình này yêu cầu chọn Mock văn bản.',403)
 const p=await read(c.id)
 return studio({id:c.id,op:'generate',step,rev:p.rev,token:tokenFor(c.stage.id,c.stage.doc.generation,step),
  operation:tokenFor(c.stage.id,step,c.stage.doc.generation),expectedProvider:permission.provider,expectedModel:permission.model,...extras},client)
}
function scriptInput(c){return c.settings.input.scriptRev??out(c,'BRIEF_VALIDATION')?.scriptRev}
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
  if(input.sequence)return done({sequence:input.sequence})
  if(input.board){
   const existing=await board({id:c.id,op:'get',board:input.board,version:input.boardVersion??undefined})
   return done({scriptRev:existing.script})
  }
  if(input.scriptRev){await read(c.id,input.scriptRev);return done({scriptRev:input.scriptRev})}
  if(p.studio?.script)return blocked('Dự án đã có kịch bản. Hãy chỉ định revision hoặc dùng một dự án trống.')
  check(brief.general.idea||brief.general.topic||input.sourceText||input.importedScript,'Nhập chủ đề, ý tưởng hoặc kịch bản.')
  const count=Math.min(500,Math.max(1,Math.round(brief.general.duration/brief.content.shotSeconds)))
  const topic=brief.general.topic||brief.general.idea||p.title
  const seed=provider==='mock'&&!input.sourceText&&!input.importedScript?
   Array.from({length:count},(_,i)=>'Cảnh '+(i+1)+' · '+topic).join('\n'):input.sourceText
  const b=editorBrief(brief,p,seed)
  if(brief.content.characters>=0&&input.sourceText&&!input.importedScript)b.characters=-1
  const raw=input.importedScript||(provider!=='mock'&&input.sourceText?manualSource(input.sourceText,b):null)
  const s=raw&&screenplay(raw,b,false)
  const value=await studio({id:c.id,rev:p.rev,op:'save',brief:b,...(s?{script:s}:{})})
  return done({rev:value.rev,scriptRev:s?value.rev:null,source:s?'import':provider})
 },
 async IDEA_GENERATION(c){
  if(scriptInput(c)||c.settings.input.sequence||c.settings.provider!=='mock')return skip('Dùng dữ liệu đã cung cấp.')
  const value=await generate(c,'ideas',{count:3})
  if(value.studio.ideas.length&&c.pipeline.mode==='FULL_AUTO'){
   await studio({id:c.id,op:'save',rev:value.rev,selected:[value.studio.ideas.at(-3).id]})
  }
  return done({ideas:value.studio.ideas.slice(-3),rev:value.rev,source:'MOCK'})
 },
 async SCRIPT_GENERATION(c){
  if(c.settings.input.sequence)return skip('Dùng Timeline đã có.')
  const rev=scriptInput(c)
  if(rev){check((await read(c.id,rev)).studio?.script,'Không tìm thấy nội dung kịch bản.');return skip('Dùng kịch bản đã chọn.',{rev})}
  if(c.settings.provider!=='mock')return blocked('Nhập kịch bản TXT/JSON hoặc chọn revision kịch bản đã có.')
  const s=await generate(c,'screenplay')
  return done({rev:s.rev,scenes:s.studio.script.scenes.length,source:'MOCK'})
 },
 async SCRIPT_REVIEW(c){
  if(c.settings.input.sequence)return skip('Dùng Timeline đã có.')
  const source=out(c,'SCRIPT_GENERATION').rev
  const pinned=await read(c.id,source)
  const decided=c.stage.doc.approval?.status==='APPROVED'
  const p=decided&&!c.settings.input.scriptRev&&!c.settings.input.board?await read(c.id):pinned
  screenplay(p.studio.script,p.studio.brief)
  if(needsApproval(c,'SCRIPT_REVIEW')||p.studio.status!=='APPROVED'&&!decided&&!(c.pipeline.doc.owned&&c.pipeline.mode==='FULL_AUTO'))
   return review({rev:p.rev},'Kiểm tra hoặc sửa kịch bản trong Xưởng biên kịch rồi xác nhận.')
  if(p.studio.status==='APPROVED')return done({rev:p.rev})
  check(!c.settings.input.scriptRev&&!c.settings.input.board,'Hãy duyệt revision trong Xưởng hoặc chọn bản đã duyệt.',409)
  const value=await studio({id:c.id,rev:p.rev,op:'approve'})
  return done({rev:value.rev})
 },
 async ENTITY_EXTRACTION(c){
  if(c.settings.input.sequence)return skip('Dùng Timeline đã có.')
  if(c.settings.input.board)return skip('Giữ tài sản đã ghim trong storyboard.')
  const version=await approvedScript(c)
  return done({items:analyze(version,null),rev:version.rev,source:'metadata'})
 },
 async CHARACTER_PLANNING(c){return saveAssets(c,'character')},
 async ENVIRONMENT_PLANNING(c){return saveAssets(c,'environment')},
 async STORYBOARD_GENERATION(c){
  if(c.settings.input.sequence)return skip('Dùng Timeline đã có.')
  const current=await read(c.id),data=await board({id:c.id,op:'list'})
  const approved=out(c,'SCRIPT_REVIEW').rev,version=data.scripts.find(x=>x.rev===approved)
  check(version,'Không tìm thấy phiên bản kịch bản đã duyệt.')
  const input=c.settings.input,checkpoint=c.stage.doc.output||c.stage.doc.checkpoint
  let doc
  if(input.board)doc=await board({id:c.id,op:'get',board:input.board,version:input.boardVersion??undefined})
  else if(checkpoint?.board)doc=await board({id:c.id,op:'get',board:checkpoint.board})
  else{
   const {output:o,content:k}=c.settings.brief
   doc=plan(data,version,{fps:o.fps,ratio:o.ratio,min:1,max:Math.max(8,k.shotSeconds),preferred:k.shotSeconds,clips:'',pacing:k.pacing})
   const value=await board({id:c.id,op:'save',rev:current.rev,seq:data.seq,doc})
   doc.version=value.version
  }
  const result={board:doc.id,version:doc.version,count:doc.shots.length}
  if(needsApproval(c,'STORYBOARD_GENERATION'))return review(result,'Xem storyboard trước khi sản xuất clip.')
  if(['APPROVED','READY_FOR_GENERATION'].includes(doc.status))return done(result)
  if(input.board)return blocked('Chọn storyboard đã duyệt.')
  doc.status='APPROVED'
  for(const shot of doc.shots)if(!shot.locked)shot.status='APPROVED'
  const saved=await board({id:c.id,op:'save',rev:current.rev,seq:data.seq,doc})
  return done({...result,version:saved.version})
 },
 async SHOT_PLANNING(c){
  if(c.settings.input.sequence)return skip('Dùng Timeline đã có.')
  const doc=await board({id:c.id,op:'get',...boardArgs(c)})
  return done({shots:doc.shots.map(s=>({id:s.id,scene:s.scene,frames:s.frames,depends:s.depends?.id??null}))})
 },
 async PROMPT_GENERATION(c){
  if(c.settings.input.sequence)return skip('Dùng Timeline đã có.')
  const m=await productionManifest(c)
  check(m.contentReady&&m.shots.every(s=>s.prompts.video.text.trim()),'Storyboard hoặc prompt chưa sẵn sàng.')
  return done({scriptRev:m.scriptVersion,shots:m.shots.map(s=>({id:s.id,prompt:s.prompts.video.text}))})
 },
 async REFERENCE_PREPARATION(c){
  if(c.settings.input.sequence)return skip('Dùng Timeline đã có.')
  const m=await productionManifest(c),ids=c.settings.brief.visual.references
  check(ids.every(id=>m.images.some(i=>i.image===id)),'Ảnh yêu cầu chưa được gắn vào storyboard.')
  return done({images:m.images.map(i=>({id:i.image,sha:i.sha}))})
 }
}
async function saveAssets(c,type){
 if(c.settings.input.sequence)return skip('Dùng Timeline đã có.')
 if(c.settings.input.board)return skip('Giữ tài sản đã ghim trong storyboard.')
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
