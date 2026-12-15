import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {api,fixtureWrite,stop} from './harness.mjs'

const post=(op,body={})=>api('pipeline',{op,...body})
async function render(index){
 const {id}=await post('create',{token:crypto.randomUUID(),provider:'mock',mode:'FULL_AUTO',brief:{
  general:{title:'Mẫu ETA '+index,topic:'Bản ghi lịch sử',duration:4},audio:{subtitles:false},output:{height:144},
  limits:{allowDraft:true}
 }})
 await post('start',{run:id,revision:1})
 for(let i=0;i<240;i++){
  const r=await post('get',{run:id})
  if(r.run.state==='COMPLETED')return r
  assert.equal(r.run.state,'RUNNING',JSON.stringify(r.events.slice(0,3)))
  await delay(120)
 }
 throw Error('Timeout')
}
try{
 const legacy=await render(0)
 for(const s of legacy.stages){
  delete s.doc.measuredMs
  delete s.doc.activeBaseMs
  await fixtureWrite("UPDATE pipeline_stages SET doc=?, started='2024-01-01T00:00:00.000Z' WHERE id=?",
   JSON.stringify(s.doc),s.id)
 }
 const first=await render(1),second=await render(2)
 assert.equal(first.run.doc.etaEvaluation,null)
 assert.equal(second.run.doc.etaEvaluation,null)
 const third=await render(3)
 const eta=await post('eta',{run:third.run.id})
 assert(eta.evaluation?.predictedMs>0&&eta.evaluation.predictedMs<60000)
 assert(eta.evaluation.actualMs>0&&eta.renderFps>0)
 assert.equal(eta.evaluation.errorMs,eta.evaluation.actualMs-eta.evaluation.predictedMs)
 console.log(JSON.stringify({model:'measured activity only',...eta.evaluation,renderFps:eta.renderFps}))
}finally{await stop()}
