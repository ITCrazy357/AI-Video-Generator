import {gzipSync} from 'node:zlib'
import {all,one,run} from './database.mjs'
import {check} from './errors.mjs'
import {copy,digest,mkdir} from './storage.mjs'
import {timelineDir,timelineFile,timelineFileOK} from './timeline-media.mjs'
import {unpack} from './timeline-store.mjs'

export const hasTimeline=async project=>await one('SELECT 1 FROM timeline_sequences WHERE project=? UNION SELECT 1 FROM timeline_media WHERE project=?',project,project)
export async function packTimelines(project,folder){
 const sequences=await all('SELECT * FROM timeline_sequences WHERE project=?',project)
 const versions=(await all('SELECT * FROM timeline_versions WHERE project=?',project)).map(v=>({...v,doc:Buffer.from(v.doc).toString('base64')}))
 const jobs=await all('SELECT * FROM timeline_renders WHERE project=?',project)
 const media=await all('SELECT * FROM timeline_media WHERE project=?',project)
 const files=[...new Set([...media.flatMap(m=>{
  const d=JSON.parse(m.doc);return [m.file,d.original].filter(Boolean)
 }),...jobs.filter(j=>j.state==='COMPLETED').flatMap(j=>{
  const d=JSON.parse(j.result);return [j.file,...Object.values(d?.files||{}).map(x=>x.file)].filter(Boolean)
 })])].map((file,i)=>{
  check(timelineFileOK(file)&&file.startsWith(timelineDir(project)+'/'),'Thiếu tệp Timeline.')
  const sha=digest(file),name='timeline-'+i+'.bin'
  if(folder){copy(file,folder+'/'+name);check(digest(folder+'/'+name)===sha,'Hash sao lưu Timeline không khớp.')}
  return {file,name,sha}
 })
 return {project,sequences,versions,jobs,media,files}
}
export function verifyTimelines(bundle,folder,project){
 if(!bundle)return 0
 check(bundle.project===project,'Sai nguồn bản sao Timeline.')
 for(const [i,f] of bundle.files.entries()){
  check(timelineFile.test(f.file)&&f.file.startsWith(timelineDir(project)+'/')&&f.name==='timeline-'+i+'.bin'&&/^[a-f0-9]{64}$/.test(f.sha),'Sai đường dẫn Timeline.')
  check(digest(folder?folder+'/'+f.name:f.file)===f.sha,'Hash tệp Timeline không khớp.')
 }
 return bundle.files.length
}
export async function restoreTimelines(bundle,id,folder,production){
 if(!bundle)return
 const seqIds=new Map(),mediaIds=new Map(),paths=new Map()
 for(const item of bundle.files){
  const file=timelineDir(id)+item.file.slice(timelineDir(bundle.project).length)
  mkdir(file.slice(0,file.lastIndexOf('/')));copy(folder?folder+'/'+item.name:item.file,file)
  check(digest(file)===item.sha,'Sao chép media Timeline không khớp SHA.')
  paths.set(item.file,file)
 }
 for(const m of bundle.media){
  const key=crypto.randomUUID();mediaIds.set(m.id,key)
  const data=JSON.parse(m.doc)
  if(data.original)data.original=paths.get(data.original)
  if(data.originalSource)data.originalSource=production?.ids.get(data.originalSource)||null
  await run('INSERT INTO timeline_media VALUES(?,?,?,?,?,?,?)',key,id,m.kind,m.name,paths.get(m.file),JSON.stringify(data),m.created)
 }
 for(const r of bundle.sequences){
  const key=crypto.randomUUID();seqIds.set(r.id,key)
  await run('INSERT INTO timeline_sequences VALUES(?,?,?,?,?,?,?)',key,id,r.board,r.board_version,r.created,r.updated,r.revision)
 }
 for(const v of bundle.versions){
  const doc=unpack(Buffer.from(v.doc,'base64'))
  for(const cue of doc.voiceCues||[])for(const take of cue.takes){
   take.media=mediaIds.get(take.media)||production?.ids.get(take.media)
   check(take.media,'Bản sao thiếu take giọng.')
  }
  for(const track of doc.tracks)for(const clip of track.clips)if(clip.source){
   const newId=mediaIds.get(clip.source)||production?.ids.get(clip.source)
   check(newId,'Bản phục hồi Timeline thiếu nguồn media.')
   clip.source=newId
  }
  await run('INSERT INTO timeline_versions VALUES(?,?,?,?,?,?)',id,seqIds.get(v.sequence),v.revision,v.created,v.title,gzipSync(JSON.stringify(doc)))
 }
 for(const j of bundle.jobs){
  const result=JSON.parse(j.result),file=paths.get(j.file)||null
  if(result){result.file=file;for(const v of Object.values(result.files||{}))v.file=paths.get(v.file)}
  const state=['COMPLETED','FAILED','CANCELLED'].includes(j.state)?j.state:'CANCELLED'
  await run(`INSERT INTO timeline_renders(id,project,sequence,revision,token,request_hash,request,state,
   progress,attempts,created,updated,file,result,error) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
   crypto.randomUUID(),id,seqIds.get(j.sequence),j.revision,crypto.randomUUID(),j.request_hash,j.request,state,
   j.progress,j.attempts,j.created,j.updated,file,result?JSON.stringify(result):null,j.error)
 }
 return mediaIds
}
