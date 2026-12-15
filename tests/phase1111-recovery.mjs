import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {DatabaseSync} from 'node:sqlite'
import {api,boot,home,stop,url} from './harness.mjs'

const hook="process.on('message',message=>{if(message==='shutdown'){process.emit('SIGTERM');process.disconnect()}})"
const finish=()=>stop({graceful:true})
const bootGrace=()=>boot(home,['--import','data:text/javascript,'+encodeURIComponent(hook)])
const post=(op,options={})=>api('pipeline',{op,...options})
const stage=(result,key)=>result.stages.find(row=>row.stage===key)
const query=run=>post('get',{run})
async function until(run,test){
 for(let i=0;i<500;i++){
  const value=await query(run)
  if(test(value))return value
  if(!['RUNNING','COMPLETED'].includes(value.run.state))throw Error(JSON.stringify(value.stages.filter(x=>x.doc.message).map(x=>[x.stage,x.doc.message])))
  await delay(120)
 }
 throw Error('Recovery timeout')
}
try{
 await stop();await bootGrace()
 const config={token:crypto.randomUUID(),provider:'mock',mode:'FULL_AUTO',
  brief:{general:{title:'Dừng an toàn',topic:'Đổi cảnh',duration:12},output:{height:144},limits:{allowDraft:true}}}
 const record=await post('create',config)
 await post('start',{run:record.id,revision:1})
 const stream=await fetch(url+'/production-events/'+record.project)
 const reader=stream.body.getReader()
 await reader.read()
 const state=await until(record.id,s=>stage(s,'VIDEO_GENERATION').doc.checkpoint?.jobs?.some(j=>['RUNNING','VERIFYING','PROCESSING'].includes(j.state)))
 const batch=stage(state,'VIDEO_GENERATION').doc.checkpoint.job
 await finish()
 await reader.cancel().catch(()=>{})
 await bootGrace()
 const recovered=await until(record.id,s=>s.run.state==='COMPLETED')
 assert.equal(stage(recovered,'VIDEO_GENERATION').doc.output.batch,batch)
 assert.equal(stage(recovered,'FINAL_VERIFICATION').doc.output.frames,288)
 const db=new DatabaseSync(home+'/data/khung.sqlite',{readOnly:true})
 try{
  assert.equal(db.prepare('SELECT count(*) n FROM video_versions WHERE batch=?').get(batch).n,3)
  assert.equal(db.prepare('SELECT count(*) n FROM timeline_renders WHERE project=?').get(record.project).n,1)
 }finally{db.close()}
 console.log('PASS actual graceful SIGTERM handler, SSE closes, correct batch and one render after restart')
 await finish()
}finally{await stop()}
