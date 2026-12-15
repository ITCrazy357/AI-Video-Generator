import {config} from './config.mjs'
import {read} from './repository.mjs'
import {check} from './errors.mjs'
import {boardChoices} from './video-plan.mjs'
import {collectSources,getVersion,history,listing,newSequence,saveSequence,sequenceRow,sources,timelineQuality} from './timeline-store.mjs'
import {enqueueRender,renderAction,renders} from './timeline-queue.mjs'

export async function timeline(b){
 const p=await read(b.id)
 if(b.op==='list')return {advancedExport:config.appMode==='local'&&!config.features.portfolioGuest,title:p.title,timelines:await listing(b.id),boards:await boardChoices(b.id),sources:await sources(b.id)}
 if(b.op==='get'){
  const seq=await sequenceRow(b.id,b.sequence)
  check(seq,'Timeline không thuộc dự án.',404)
  const version=await getVersion(b.id,b.sequence,b.version)
  check(version,'Không tìm thấy phiên bản sửa.',404)
  const refs=await collectSources(b.id,version.doc,false)
  const library=new Map((await sources(b.id,seq)).map(r=>[r.id,r]))
  for(const [id,source] of refs)if(!library.has(id))library.set(id,source)
  return {sequence:seq,...version,history:await history(b.id,b.sequence),qc:await timelineQuality(b.id,seq,version.doc),
   sources:[...library.values()],renders:await renders(b.id,b.sequence)}
 }
 if(b.op==='renders'){
  check(await sequenceRow(b.id,b.sequence),'Timeline không thuộc dự án.',404)
  return {renders:await renders(b.id,b.sequence)}
 }
 check(p.status==='ACTIVE','Dự án chưa hoạt động.')
 if(b.op==='create')return newSequence(b)
 if(b.op==='save')return await saveSequence(b)
 if(b.op==='render')return enqueueRender(b)
 if(b.op==='job')return await renderAction(b)
 if(b.op==='restore'){
  const old=await getVersion(b.id,b.sequence,b.version)
  check(old,'Không tìm thấy phiên bản.')
  return await saveSequence({...b,doc:old.doc})
 }
 check(false,'Thao tác Timeline không hợp lệ.')
}
