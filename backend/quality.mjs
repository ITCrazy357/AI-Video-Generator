import fs from 'node:fs'
import {randomUUID as uid} from 'node:crypto'
import {read} from './repository.mjs'
import {all,one,run,tx,now} from './database.mjs'
import {local} from './storage.mjs'
import {check} from './errors.mjs'
import {production} from './video-production.mjs'
import {boardChoices,hash} from './video-plan.mjs'
import {getBoard} from './board-store.mjs'
import {signalProject} from './project-events.mjs'
import {directory,uuid,fileOK,sha256} from './video-media.mjs'
import {zip} from './video-package.mjs'
import {itemOf,runOf,issuesOf,wake,queueAction} from './quality-queue.mjs'
import {presets,projectPreset,validateSettings,currentTag,scores} from './quality-analysis.mjs'
import {evidenceFrame} from './quality-metrics.mjs'
import {vision} from './quality-vision.mjs'

const s=JSON.stringify
const reviewStates=['OPEN','IN_REVIEW','CONFIRMED','ACCEPTED','IGNORED','FIXED','REOPENED','OUTDATED']
const dispositions=['APPROVED','APPROVED_WITH_EXCEPTIONS','REJECTED','CHANGES_REQUESTED','NEEDS_REVIEW']
const intents=['Hiệu ứng có chủ đích','Flashback','Nhảy thời gian','Giấc mơ','Đổi bối cảnh','Đổi dòng thời gian','Chuyển cảnh nghệ thuật','Tái sử dụng có chủ đích','Ngoại lệ kỹ thuật']
export const qcDir=(id)=>'storage/'+id+'/quality'
export const qualityFile=/^storage\/[a-f0-9-]{36}\/quality\/(?:evidence\/[a-f0-9-]{36}\/\d+\.jpg|exports\/[a-f0-9-]{36}\.zip)$/
const terminal=['COMPLETED','FAILED','CANCELLED']
const issueCounts=items=>items.reduce((a,x)=>{a[x.issue.severity]=(a[x.issue.severity]||0)+1;return a},{})
const notesValid=(notes,max=3000)=>typeof notes==='string'&&notes.length<=max&&!/sk-[\w-]{6,}|"(apiKey|credentials|authorization|password|secret)"\s*:/i.test(notes)
function roughs(id){
 const dir=directory(id)+'/exports'
 if(!fs.existsSync(local(dir)))return []
 return fs.readdirSync(local(dir)).filter(name=>/^[a-f0-9-]{36}\.mp4$/.test(name)).map(name=>{
  const file=dir+'/'+name
  return {file,updated:fs.statSync(local(file)).mtime.toISOString()}
 }).sort((a,b)=>b.updated.localeCompare(a.updated)).slice(0,100)
}
async function sourceBoard(b){
 check(uuid(b.board)&&Number.isInteger(b.version),'Chọn bảng và bản storyboard.')
 const board=await getBoard(b.id,b.board,b.version)
 check(board,'Không tìm thấy phiên bản storyboard.',404)
 return board
}
function expected(b){
 const value=b.expected||{}
 check(typeof value==='object'&&!Array.isArray(value)&&Object.entries(value).every(([k,v])=>({
  fps:Number.isFinite(v)&&v>0&&v<=120,frames:Number.isInteger(v)&&v>0&&v<=216000,
  seconds:Number.isFinite(v)&&v>0&&v<=7200,width:Number.isInteger(v)&&v>0&&v<=8192,
  height:Number.isInteger(v)&&v>0&&v<=8192,ratio:typeof v==='string'&&/^\d{1,5}:\d{1,5}$/.test(v)&&!v.endsWith(':0')
 })[k]),'Thông số kỳ vọng không hợp lệ.')
 return value
}
async function selectTargets(b){
 const force=b.force===true
 if(b.scope==='rough'){
  check(typeof b.file==='string'&&roughs(b.id).some(r=>r.file===b.file),'Chọn Rough Cut trong dự án.')
  let expectation=expected(b)
  if(b.board){
   const board=await sourceBoard(b),planned=board.shots.reduce((n,x)=>n+x.frames,0)
   expectation={fps:board.options.fps,frames:planned,ratio:board.options.ratio,seconds:planned/board.options.fps,...expectation}
  }
  return [{kind:'ROUGH',file:b.file,label:'Rough Cut',board:b.board??null,version:b.version??null,expected:expectation,force}]
 }
 if(b.scope==='import'){
  const row=await one('SELECT id,name,file,meta FROM video_imports WHERE project=? AND id=?',b.id,b.importId)
  check(row,'Video nhập không thuộc dự án.',404)
  return [{kind:'IMPORT',importId:row.id,file:row.file,label:row.name,sha:JSON.parse(row.meta).sha,expected:expected(b),force}]
 }
 const board=await sourceBoard(b)
 const take=b.take&&await one('SELECT * FROM video_versions WHERE project=? AND board=? AND version=? AND id=? AND archived=0',b.id,b.board,b.version,b.take)
 check(!b.take||take,'Video không thuộc bản storyboard.',404)
 if(b.batch)check(await one('SELECT 1 FROM generation_batches WHERE project=? AND id=? AND board=? AND version=?',b.id,b.batch,b.board,b.version),'Batch không thuộc storyboard.',404)
 check(b.shots===undefined||Array.isArray(b.shots)&&b.shots.length<=2000&&b.shots.every(id=>board.shots.some(x=>x.id===id)),'Danh sách shot không hợp lệ.')
 const rows=await all('SELECT * FROM video_versions WHERE project=? AND board=? AND version=? AND archived=0 AND '+(b.batch?'batch=?':'selected=1')+' ORDER BY created DESC',
  b.id,b.board,b.version,...(b.batch?[b.batch]:[]))
 const picked=new Map()
 for(const row of rows)if(!picked.has(row.shot)||row.selected)picked.set(row.shot,row)
 const shots=board.shots.filter(x=>(!b.scene||x.scene===b.scene)&&(!b.shots||b.shots.includes(x.id))&&(!take||take.shot===x.id)&&(!b.batch||picked.has(x.id)))
 return shots.map(x=>{
  const t=take||picked.get(x.id),data=t&&JSON.parse(t.doc),m=data?.processed
  return {kind:'TAKE',board:b.board,version:b.version,shot:x.id,scene:x.scene,label:x.title,batch:t?.batch||null,take:t?.id||null,
   wasSelected:!!t?.selected,file:data?.trimmed||null,original:data?.original||null,first:data?.first||null,last:data?.last||null,thumbnail:data?.thumbnail||null,
   sha:m?.sha??null,expected:{fps:board.options.fps,frames:x.frames,seconds:x.frames/board.options.fps,ratio:board.options.ratio,
    width:m?.width,height:m?.height},refs:[...new Set([x.first,x.last,...x.refs,...x.assets.map(a=>a.image)].filter(r=>r&&r!=='layout'))],force}
 })
}
const oldTargets=async (project,board,version)=>await all(`SELECT i.id,i.target,i.report,i.updated,r.preset FROM quality_items i JOIN quality_runs r ON r.id=i.run
 WHERE i.project=? AND i.state='COMPLETED' AND json_extract(i.target,'$.board')=? AND json_extract(i.target,'$.version')=? ORDER BY i.rowid DESC`,project,board,version)
const byTake=rows=>{
 const m=new Map()
 for(const row of rows){const t=JSON.parse(row.target);if(t.take&&!m.has(t.take))m.set(t.take,row)}
 return m
}
async function changedTargets(project,targets,preset){
 const prior=targets[0]?.board?byTake(await oldTargets(project,targets[0].board,targets[0].version)):new Map()
 const result=[]
 for(const t of targets){
  const old=prior.get(t.take)
  if(!old||hash(JSON.parse(old.preset).settings)!==hash(preset)||!fileOK(t.file)||await outdated(project,t,JSON.parse(old.report),preset))result.push(t)
 }
 return result
}
async function enqueue(b){
 check(uuid(b.token)&&['take','shots','scene','storyboard','batch','changed','rough','import'].includes(b.scope))
 check(b.priority===undefined||[0,1,2].includes(b.priority))
 const tag=hash(b)
 const before=await one('SELECT id,request_hash FROM quality_runs WHERE project=? AND token=?',b.id,b.token)
 if(before){check(before.request_hash===tag,'Mã đã dùng với dữ liệu khác.',409);return {id:before.id,repeated:true}}
 const saved=await projectPreset(b.id)
 const preset={name:saved.name,settings:validateSettings({...saved.settings,...b.settings})}
 const targets=await selectTargets(b)
 const selected=b.scope==='changed'?await changedTargets(b.id,targets,preset.settings):targets
 check(selected.length&&selected.length<=2000,'Không có media hoặc shot mới để kiểm tra.')
 const id=uid(),date=now()
 const result=await tx(async ()=>{
  const previous=await one('SELECT id,request_hash FROM quality_runs WHERE project=? AND token=?',b.id,b.token)
  if(previous){check(previous.request_hash===tag,'Mã đã dùng với dữ liệu khác.',409);return {id:previous.id,repeated:true}}
  check((await one('SELECT status FROM projects WHERE id=?',b.id))?.status==='ACTIVE','Dự án chưa hoạt động.')
  await run('INSERT INTO quality_runs VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',id,b.id,b.board||null,b.version||null,b.batch||null,b.scope,b.token,tag,s(preset),b.paused?'PAUSED':'RUNNING',b.priority??1,date)
  for(const [i,target] of selected.entries())await run("INSERT INTO quality_items(id,project,run,position,target,state,updated) VALUES(?,?,?,?,?,'PENDING',?)",
   uid(),b.id,id,i,s(target),date)
  return {id,total:selected.length}
 })
 signalProject(b.id);wake()
 return result
}
async function outdated(project,target,report,preset,recheck=true){
 if(!report)return false
 if(target.take){
  const take=await one('SELECT selected,archived FROM video_versions WHERE project=? AND id=?',project,target.take)
  if(!take||take.archived||target.wasSelected&&!take.selected)return true
 }
 if(target.file&&report.sha&&(!fileOK(target.file)||recheck&&await sha256(target.file)!==report.sha))return true
 return preset.checks.includes('continuity')&&await currentTag(target,project)!==report.tag
}
const unresolved=x=>!['ACCEPTED','IGNORED','FIXED','OUTDATED'].includes(x.status)
const technicalBlock=x=>x.issue.source==='TECHNICAL'&&['MISSING_MEDIA','DECODE_ERROR','HASH_MISMATCH','HASH_CHANGED'].includes(x.issue.type)
const technicalReady=(report,issues)=>!!report?.meta&&!issues.some(x=>technicalBlock(x)||unresolved(x)&&x.issue.source==='TECHNICAL'&&['ERROR','CRITICAL'].includes(x.issue.severity))
async function detail(project,id,withVerification=true){
 const row=await itemOf(project,id)
 check(row,'Không tìm thấy mục kiểm tra.',404)
 const preset=JSON.parse((await runOf(project,row.run)).preset)
 const target=JSON.parse(row.target),report=JSON.parse(row.report),issues=await issuesOf(id)
 const stale=row.state==='COMPLETED'&&await outdated(project,target,report,preset.settings,withVerification)
 const status=stale?'OUTDATED':row.state==='RUNNING'?'ANALYZING':row.approval
 const techReady=!stale&&technicalReady(report,issues)
 return {id:row.id,run:row.run,target,report,preset,issues,state:row.state,status,techReady,notes:row.review,
  metrics:scores(report,issues,preset.settings,status),attempts:row.attempts,durationMs:row.duration_ms,updated:row.updated}
}
async function savePreset(b){
 check(typeof b.name==='string'&&b.name.trim().length>0&&b.name.length<=60&&notesValid(b.name))
 const name=b.name.trim(),settings=validateSettings(b.value)
 await tx(async ()=>{
  await run('UPDATE quality_presets SET active=0 WHERE project=? AND active=1',b.id)
  await run('INSERT INTO quality_presets VALUES(?,?,?,1) ON CONFLICT(project,name) DO UPDATE SET settings=excluded.settings,active=1',b.id,name,s(settings))
 })
 return {name,settings}
}
async function findingsReview(b){
 check(Array.isArray(b.issues)&&b.issues.length&&b.issues.length<=2000&&reviewStates.includes(b.status)&&notesValid(b.notes??''))
 check(!b.intent||intents.includes(b.intent))
 check(!['ACCEPTED','IGNORED','FIXED'].includes(b.status)||b.notes?.trim()||b.intent,'Ghi lý do xử lý cảnh báo.')
 const ids=new Set()
 await tx(async ()=>{
  for(const id of b.issues){
   const row=await one('SELECT i.* FROM quality_issues i JOIN quality_items q ON q.id=i.item WHERE i.id=? AND q.project=?',id,b.id)
   check(row,'Cảnh báo không thuộc dự án.',404)
   check(!technicalBlock({issue:JSON.parse(row.issue)})||!['ACCEPTED','IGNORED','FIXED'].includes(b.status),'Lỗi media không thể bỏ qua hoặc đánh dấu đã sửa trên cùng tệp.')
   await run('UPDATE quality_issues SET status=?,notes=?,intent=?,updated=? WHERE id=?',b.status,b.notes||'',b.intent||null,now(),id)
   ids.add(row.item)
  }
  for(const item of ids)await run("UPDATE quality_items SET approval='NEEDS_REVIEW',updated=? WHERE id=? AND state='COMPLETED'",now(),item)
 })
 signalProject(b.id)
 return {ok:true}
}
async function approve(b){
 check(dispositions.includes(b.status)&&notesValid(b.notes??''))
 const ids=b.item?[b.item]:(await all('SELECT id,target FROM quality_items WHERE project=? AND run=?',b.id,b.run)).filter(x=>!b.scene||JSON.parse(x.target).scene===b.scene).map(x=>x.id)
 check(ids.length,'Chọn kết quả đã phân tích.')
 const views=[]
 for(const id of ids){
  const v=await detail(b.id,id)
  check(v.state==='COMPLETED'&&v.status!=='OUTDATED','Cần kết quả mới đã hoàn thành.')
  if(b.status.startsWith('APPROVED')){
   check(v.techReady,'Chưa đạt điều kiện kỹ thuật.')
   check(!v.issues.some(i=>unresolved(i)&&i.issue.severity!=='INFO'),'Hãy xử lý hoặc ghi nhận ngoại lệ trước khi duyệt.')
   const exceptions=v.issues.some(x=>x.status==='ACCEPTED'||x.status==='IGNORED')
   if(exceptions)check(b.status==='APPROVED_WITH_EXCEPTIONS'&&b.notes?.trim(),'Chọn duyệt có ngoại lệ và ghi lý do.')
  }
  views.push(v)
 }
 await tx(async ()=>{
  for(const v of views){
   const changed=await run('UPDATE quality_items SET approval=?,review=?,updated=? WHERE id=? AND updated=?',b.status,b.notes||'',now(),v.id,v.updated)
   check(changed.changes===1,'Kết quả đã được cập nhật ở tab khác.',409)
  }
 })
 signalProject(b.id);return {ok:true,count:views.length}
}
const inFlight=new Map()
async function evidence(b){
 const row=await itemOf(b.id,b.item)
 check(row?.state==='COMPLETED','Phân tích video trước khi lấy khung hình.')
 const t=JSON.parse(row.target),report=JSON.parse(row.report)
 check(report?.meta&&fileOK(t.file)&&await sha256(t.file)===report.sha,'Media đã đổi hoặc hỏng.')
 let issue
 if(b.issue){issue=(await issuesOf(row.id)).find(x=>x.id===b.issue);check(issue,'Cảnh báo không hợp lệ.')}
 const index=b.index??issue?.issue.from?.index??(Number.isFinite(b.time)?Math.round(b.time*report.meta.fps):0)
 check(Number.isInteger(index)&&index>=0&&index<report.meta.frames,'Frame nằm ngoài video.')
 const file=qcDir(b.id)+'/evidence/'+row.id+'/'+index+'.jpg'
 let value=inFlight.get(file)
 if(!value){
  check(inFlight.size<2,'Hai tác vụ khung hình đang chạy.',409)
  value=(fs.existsSync(local(file))?sha256(file).then(sha=>({file,sha,method:'cached'})):evidenceFrame(t.file,file,index)).finally(()=>inFlight.delete(file))
  inFlight.set(file,value)
 }
 const extracted=await value
 const timestamp=report.frames?.find(f=>f.index===index)?.time
 const result={...extracted,index,time:timestamp??index/report.meta.fps,timeEstimated:timestamp==null,sourceVersion:t.take||t.importId||report.sha}
 if(b.keep&&issue)await run('UPDATE quality_issues SET evidence=? WHERE id=?',s(result),issue.id)
 return result
}
async function handoff(b){
 const board=await sourceBoard(b),targets=await selectTargets({...b,scope:'storyboard',batch:undefined,shots:undefined,scene:undefined,take:undefined})
 const recent=byTake(await oldTargets(b.id,b.board,b.version))
 const result=[]
 for(const t of targets){
  const row=recent.get(t.take)
  const v=row&&await detail(b.id,row.id)
  const approval=v?.status
  const confirmed=v?.issues.filter(x=>x.status==='ACCEPTED'||x.status==='IGNORED').map(x=>({id:x.id,type:x.issue.type,notes:x.notes,intent:x.intent}))||[]
  const missing=!fileOK(t.file)
  const state=missing?'MISSING_VIDEO':approval==='OUTDATED'?'OUTDATED':!v?'NEEDS_REVIEW':!v.techReady?'NEEDS_REPAIR':
   ['APPROVED','APPROVED_WITH_EXCEPTIONS'].includes(approval)?'READY_FOR_TIMELINE':'NEEDS_REVIEW'
  result.push({shotId:t.shot,sceneId:t.scene,takeId:t.take,media:t.file,sha:v?.report.sha??t.sha??null,frames:t.expected.frames,qualityStatus:state,
   approval:approval||'NOT_CHECKED',analysisRunId:v?.run??null,issues:v?.issues.filter(x=>unresolved(x)&&x.issue.severity!=='INFO').map(x=>({id:x.id,type:x.issue.type,severity:x.issue.severity}))||[],
   exceptions:confirmed,technicalReady:!!v?.techReady,coverage:v?.metrics.coverage??null})
 }
 return {schemaVersion:'1.0',assemblyManifestVersion:'1.0',projectId:b.id,storyboardId:board.id,storyboardVersion:board.version,
  created:now(),reviewed:result.filter(x=>x.qualityStatus==='READY_FOR_TIMELINE').length,missingMedia:result.filter(x=>x.qualityStatus==='MISSING_VIDEO').map(x=>x.shotId),
  technicalReady:result.length>0&&result.every(x=>x.technicalReady),shots:result}
}
export async function roughQuality(project,shots){
 const warnings=[]
 for(const shot of shots){
  if(!shot.take)continue
  const row=await one("SELECT id FROM quality_items WHERE project=? AND state='COMPLETED' AND json_extract(target,'$.take')=? ORDER BY rowid DESC LIMIT 1",project,shot.take)
  if(!row)continue
  const v=await detail(project,row.id)
  check(!v.issues.some(technicalBlock),'Rough Cut có media hỏng ở shot '+shot.number+'. Chọn take khác.')
  if(!['APPROVED','APPROVED_WITH_EXCEPTIONS'].includes(v.status)||!v.techReady)warnings.push({shot:shot.shot,status:v.status,item:row.id})
 }
 return warnings
}
async function reportExport(b){
 const parent=await runOf(b.id,b.run)
 check(parent,'Không tìm thấy lượt phân tích.',404)
 const items=[]
 for(const {id} of await all('SELECT id FROM quality_items WHERE run=? ORDER BY position',b.run)){
  const v=await detail(b.id,id)
  if(v.report){
   delete v.report.fingerprint
   delete v.report.frames
   if(v.report.first)delete v.report.first.tiny
   if(v.report.last)delete v.report.last.tiny
  }
  items.push(v)
 }
 const findings=items.flatMap(x=>x.issues)
 return {schemaVersion:'1.0',title:(await read(b.id)).title,run:{...parent,preset:JSON.parse(parent.preset),request_hash:undefined,token:undefined},
  items,summary:{total:items.length,severity:issueCounts(findings),accepted:findings.filter(x=>['ACCEPTED','IGNORED'].includes(x.status)).length,
   elapsedMs:items.reduce((n,x)=>n+(x.durationMs??0),0)}}
}
async function repair(b){
 const t=await one('SELECT * FROM video_versions WHERE project=? AND id=? AND archived=0',b.id,b.take)
 check(t,'Không tìm thấy take để sửa.',404)
 const d=JSON.parse(t.doc),source=b.useOriginal===true?d.original:d.trimmed
 check(fileOK(source),'Video nguồn không còn.')
 const values=b.settings||{}
 check(typeof values==='object'&&!Array.isArray(values)&&Object.keys(values).every(k=>['height','speed','hold','fit','trimIn','brightness','contrast','saturation'].includes(k)))
 const old=await one('SELECT id FROM video_imports WHERE project=? AND file=?',b.id,source)
 const importId=old?.id||uid()
 if(!old)await run('INSERT INTO video_imports VALUES(?,?,?,?,?,?)',importId,b.id,now(),'Bản sửa • '+t.shot,source,s(source===d.original?d.input:d.processed))
 return production({op:'create',id:b.id,board:t.board,version:t.version,token:b.token,shots:[t.shot],
  shotSettings:{[t.shot]:{mode:'MANUAL_IMPORT',importId,height:d.processed.height,trimIn:0,withoutDependency:true,...values}}})
}
async function overview(b){
 const choices=await boardChoices(b.id)
 const runs=await all(`SELECT r.id,r.scope,r.state,r.board,r.version,r.batch,r.created,count(q.id) total,
  count(*) FILTER (WHERE q.state='COMPLETED') completed,count(*) FILTER (WHERE q.state='FAILED') failed,count(*) FILTER (WHERE q.state='RUNNING') active,count(*) FILTER (WHERE q.state='PENDING') pending,count(*) FILTER (WHERE q.state='CANCELLED') cancelled
  FROM quality_runs r LEFT JOIN quality_items q ON r.id=q.run WHERE r.project=? GROUP BY r.id ORDER BY r.created DESC LIMIT 100`,b.id)
 const imports=await all('SELECT id,name FROM video_imports WHERE project=? ORDER BY created DESC LIMIT 200',b.id)
 const batches=await all('SELECT id,board,version,created FROM generation_batches WHERE project=? ORDER BY created DESC LIMIT 100',b.id)
 return {boards:choices,runs,imports,batches,roughs:roughs(b.id),preset:await projectPreset(b.id),savedPresets:(await all('SELECT name,settings FROM quality_presets WHERE project=? ORDER BY name',b.id)).map(p=>({...p,settings:JSON.parse(p.settings)})),presets,intents}
}
async function runState(b){
 const parent=await runOf(b.id,b.run)
 check(parent,'Không tìm thấy lượt phân tích.',404)
 const rows=await all(`SELECT q.id,q.state,q.approval,q.duration_ms,q.progress,q.error,q.target,q.attempts,q.updated,
  json_extract(q.report,'$.meta.frames') frames,json_extract(q.report,'$.cacheFrom') cacheFrom,
  json_group_array(json_object('type',json_extract(i.issue,'$.type'),'severity',json_extract(i.issue,'$.severity'),'source',json_extract(i.issue,'$.source'))) FILTER (WHERE i.id IS NOT NULL) findings,
  count(*) FILTER (WHERE i.status IN ('CONFIRMED','ACCEPTED','IGNORED','FIXED')) reviewed,
  count(i.id) issues,
  count(*) FILTER (WHERE i.status IN ('OPEN','IN_REVIEW','CONFIRMED','REOPENED') AND json_extract(i.issue,'$.severity') IN ('ERROR','CRITICAL')) errors,
  count(*) FILTER (WHERE i.status IN ('OPEN','IN_REVIEW','CONFIRMED','REOPENED') AND json_extract(i.issue,'$.severity')='WARNING') warnings
  FROM quality_items q LEFT JOIN quality_issues i ON i.item=q.id WHERE q.run=? GROUP BY q.id ORDER BY q.position`,parent.id)
 const takes=await all('SELECT id,selected,archived FROM video_versions WHERE project=?',b.id),takeMap=new Map(takes.map(t=>[t.id,t]))
 const items=rows.map(r=>{
  const target=JSON.parse(r.target),t=takeMap.get(target.take)
  const stale=target.take&&(!t||t.archived||target.wasSelected&&!t.selected)
  return {...r,target,findings:JSON.parse(r.findings||'[]'),approval:stale?'OUTDATED':r.approval}
 })
 return {id:parent.id,state:parent.state,scope:parent.scope,created:parent.created,preset:JSON.parse(parent.preset),done:items.every(x=>terminal.includes(x.state)),items}
}
export async function quality(b,client){
 const p=await read(b.id)
 if(b.op==='overview')return {title:p.title,...await overview(b)}
 if(b.op==='state')return await runState(b)
 if(b.op==='detail')return detail(b.id,b.item)
 if(b.op==='report')return reportExport(b)
 if(b.op==='manifest')return handoff(b)
 if(b.op==='vision')return vision(client,b.mode,b.scenario)
 check(p.status==='ACTIVE','Dự án chưa hoạt động.')
 if(b.op==='enqueue')return enqueue(b)
 if(b.op==='queue')return await queueAction(b.id,b.run,b.action,b.item)
 if(b.op==='preset')return await savePreset(b)
 if(b.op==='findings')return await findingsReview(b)
 if(b.op==='approve')return approve(b)
 if(b.op==='evidence')return evidence(b)
 if(b.op==='repair')return repair(b)
 if(b.op==='zip'){
  const data=await reportExport(b)
  const entries=data.items.flatMap(v=>v.issues).flatMap(x=>{
   const f=JSON.parse(x.evidence)
   return f&&qualityFile.test(f.file)&&f.file.startsWith(qcDir(b.id)+'/')?[{name:x.id+'.jpg',file:f.file}]:[]
  })
  entries.unshift({name:'quality-report.json',text:s(data,null,2)})
  const file=qcDir(b.id)+'/exports/'+uid()+'.zip'
  await zip(file,entries);return {file,evidence:entries.length-1}
 }
 check(false,'Thao tác Kiểm tra chất lượng không hợp lệ.')
}
