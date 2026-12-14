import {randomUUID as uid} from 'node:crypto'
import {all,run} from './database.mjs'
import {copy,digest,mkdir} from './storage.mjs'
import {check} from './errors.mjs'
import {currentTag} from './quality-analysis.mjs'

const pathFormat=/^storage\/[a-f0-9-]{36}\/quality\/evidence\/[a-f0-9-]{36}\/\d+\.jpg$/
export async function packQuality(project,folder){
 const runs=await all('SELECT * FROM quality_runs WHERE project=?',project)
 const items=await all('SELECT * FROM quality_items WHERE project=?',project)
 const issues=await all('SELECT i.* FROM quality_issues i JOIN quality_items q ON i.item=q.id WHERE q.project=?',project)
 const presets=await all('SELECT * FROM quality_presets WHERE project=?',project)
 const evidence=[...new Map(issues.filter(i=>i.evidence).map(i=>{const ev=JSON.parse(i.evidence);return [ev.file,ev]})).values()]
 const files=evidence.map((ev,i)=>{
  const {file,sha}=ev,name='quality-'+i+'.jpg'
  check(pathFormat.test(file)&&file.startsWith('storage/'+project+'/')&&digest(file)===sha,'Ảnh bằng chứng đã thay đổi.')
  if(folder){copy(file,folder+'/'+name);check(digest(folder+'/'+name)===sha,'Bản sao bằng chứng không khớp.')}
  return {file,sha,name}
 })
 return {project,runs,items,issues,presets,files}
}
export function verifyQuality(bundle,folder,project){
 if(!bundle)return 0
 check(bundle.project===project)
 for(const [i,file] of bundle.files.entries()){
  check(pathFormat.test(file.file)&&file.file.startsWith('storage/'+project+'/')&&file.name==='quality-'+i+'.jpg'&&/^[a-f0-9]{64}$/.test(file.sha))
  check(digest(folder?folder+'/'+file.name:file.file)===file.sha,'Ảnh bằng chứng sao lưu bị hỏng.')
 }
 return bundle.files.length
}
export async function restoreQuality(bundle,project,folder,production){
 if(!bundle)return
 const map=new Map(),fileMap=new Map(),presets=new Map()
 for(const row of [...bundle.runs,...bundle.items,...bundle.issues])map.set(row.id,uid())
 const ids=production?.ids??new Map(),vidFiles=production?.paths??new Map()
 for(const f of bundle.files){
  const [,index]=f.file.match(/(\d+)\.jpg$/)
  const owner=f.file.split('/').at(-2)
  check(map.has(owner))
  const dir='storage/'+project+'/quality/evidence/'+map.get(owner)
  mkdir(dir)
  const path=dir+'/'+index+'.jpg'
  copy(folder?folder+'/'+f.name:f.file,path)
  check(digest(path)===f.sha,'Ảnh khôi phục bị hỏng.');fileMap.set(f.file,path)
 }
 for(const r of bundle.runs){
  presets.set(r.id,JSON.parse(r.preset))
  await run('INSERT INTO quality_runs VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',map.get(r.id),project,r.board,r.version,ids.get(r.batch)||null,r.scope,uid(),r.request_hash,r.preset,'ARCHIVED',r.priority,r.created)
 }
 for(const r of bundle.items){
  const t=JSON.parse(r.target),report=JSON.parse(r.report)
  const hadVideo=!!t.file,hadTake=!!t.take
  for(const k of ['file','original','first','last','thumbnail'])if(t[k])t[k]=vidFiles.get(t[k])||null
  for(const k of ['take','batch','importId'])if(t[k])t[k]=ids.get(t[k])||null
  const keep=(!hadVideo||t.file)&&(!hadTake||t.take)
  if(report){
   const settings=presets.get(r.run).settings
   if(report.cacheFrom)report.cacheFrom=map.get(report.cacheFrom)||null
   if(t.take&&settings.checks.includes('continuity'))report.tag=await currentTag(t,project)
  }
  await run(`INSERT INTO quality_items(id,project,run,position,target,state,updated,attempts,progress,report,error,duration_ms,approval,review)
   VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,map.get(r.id),project,map.get(r.run),r.position,JSON.stringify(t),
   ['RUNNING','PENDING','CANCEL_REQUESTED'].includes(r.state)?'CANCELLED':r.state,r.updated,r.attempts,r.progress,report&&JSON.stringify(report),r.error,r.duration_ms,keep?r.approval:'NEEDS_REVIEW',r.review)
 }
 for(const r of bundle.issues){
  const issue=JSON.parse(r.issue),ev=JSON.parse(r.evidence)
  if(ev){
   ev.file=fileMap.get(ev.file)
   ev.sourceVersion=ids.get(ev.sourceVersion)||ev.sourceVersion
  }
  if(issue.type==='EXACT_DUPLICATE')issue.actual=map.get(issue.actual)||null
  if(issue.type==='NEAR_DUPLICATE'&&issue.actual?.item)issue.actual.item=map.get(issue.actual.item)||null
  await run('INSERT INTO quality_issues VALUES(?,?,?,?,?,?,?,?)',map.get(r.id),map.get(r.item),JSON.stringify(issue),r.status,r.notes,r.intent,r.updated,ev?.file?JSON.stringify(ev):null)
 }
 for(const r of bundle.presets)await run('INSERT INTO quality_presets VALUES(?,?,?,?)',project,r.name,r.settings,r.active)
}
