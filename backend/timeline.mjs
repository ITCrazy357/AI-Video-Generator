import {read} from './repository.mjs'
import {check} from './errors.mjs'
import {boardChoices} from './video-plan.mjs'
import {collectSources,getVersion,history,listing,newSequence,saveSequence,sequenceRow,sources,timelineQuality} from './timeline-store.mjs'
import {enqueueRender,renderAction,renders} from './timeline-queue.mjs'

export async function timeline(b){
 const p=read(b.id)
 if(b.op==='list')return {title:p.title,timelines:listing(b.id),boards:boardChoices(b.id),sources:sources(b.id)}
 if(b.op==='get'){
  const seq=sequenceRow(b.id,b.sequence)
  check(seq,'Timeline không thuộc dự án.',404)
  const version=getVersion(b.id,b.sequence,b.version)
  check(version,'Không tìm thấy phiên bản sửa.',404)
  const refs=collectSources(b.id,version.doc,false)
  const library=new Map(sources(b.id,seq).map(r=>[r.id,r]))
  for(const [id,source] of refs)if(!library.has(id))library.set(id,source)
  return {sequence:seq,...version,history:history(b.id,b.sequence),qc:await timelineQuality(b.id,seq,version.doc),
   sources:[...library.values()],renders:renders(b.id,b.sequence)}
 }
 if(b.op==='renders'){
  check(sequenceRow(b.id,b.sequence),'Timeline không thuộc dự án.',404)
  return {renders:renders(b.id,b.sequence)}
 }
 check(p.status==='ACTIVE','Dự án chưa hoạt động.')
 if(b.op==='create')return newSequence(b)
 if(b.op==='save')return saveSequence(b)
 if(b.op==='render')return enqueueRender(b)
 if(b.op==='job')return renderAction(b)
 if(b.op==='restore'){
  const old=getVersion(b.id,b.sequence,b.version)
  check(old,'Không tìm thấy phiên bản.')
  return saveSequence({...b,doc:old.doc})
 }
 check(false,'Thao tác Timeline không hợp lệ.')
}
