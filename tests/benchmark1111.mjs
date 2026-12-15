import fs from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {performance} from 'node:perf_hooks'
import {claimQuery,expiredQuery,historyQuery,ordered} from '../backend/pipeline/queries.mjs'

const read=name=>fs.readFileSync(new URL('../backend/migrations/'+name,import.meta.url),'utf8')
const expiry='2026-12-15T12:00:00.000Z'
const db=new DatabaseSync(':memory:')
const summarize=data=>{
 const ordered=[...data].sort((a,b)=>a-b)
 return {median:+ordered[Math.ceil(ordered.length*.5)-1].toFixed(3),p95:+ordered[Math.ceil(ordered.length*.95)-1].toFixed(3)}
}
const time=(stmt,args)=>{
 const samples=[]
 for(let i=0;i<120;i++){
  const start=performance.now()
  stmt.all(...args)
  if(i>=20)samples.push(performance.now()-start)
 }
 return summarize(samples)
}
const oldRuns="SELECT * FROM pipeline_runs WHERE state='RUNNING' ORDER BY updated LIMIT 40"
const oldStages='SELECT * FROM pipeline_stages WHERE run_id=? ORDER BY position'
const count=500
try{
 db.exec('CREATE TABLE projects(id TEXT PRIMARY KEY,status TEXT NOT NULL)')
 db.exec(read('008.sql'))
 const project=db.prepare("INSERT INTO projects VALUES(?,'ACTIVE')")
 const run=db.prepare('INSERT INTO pipeline_runs VALUES(?,?,?,?,?,?,?,?,?,?)')
 const stage=db.prepare("INSERT INTO pipeline_stages(id,run_id,stage,position,state,doc,expires) VALUES(?,?,?,?,?,'{}',?)")
 const event=db.prepare("INSERT INTO pipeline_events VALUES(?,?,?,'COMPLETED','evidence',?)")
 db.exec('BEGIN')
 for(let i=0;i<count;i++){
  const id='run-'+i,p='project-'+i,started=i<count-1&&i>=count-50
  project.run(p)
  run.run(id,p,id,'benchmark','FULL_AUTO',started||i===count-1?'RUNNING':'COMPLETED',1,'{}',expiry,expiry)
  for(const [pos,key] of ordered.entries()){
   const state=i===count-1?'PENDING':started?(pos===0?'RUNNING':'PENDING'):'COMPLETED'
   stage.run(id+'-'+key,id,key,pos,state,state==='RUNNING'?'2026-12-15T12:01:00.000Z':null)
   for(let n=0;n<3;n++)event.run(id+'-'+pos+'-'+n,id,key,expiry)
  }
 }
 db.exec('COMMIT; ANALYZE')
 function suite(label){
  for(const [key,sql,args] of [['expiry',expiredQuery,[expiry]],['history',historyQuery,['run-0']],['claim',claimQuery,[expiry]]])
   console.log(JSON.stringify({kind:label,key,runs:count,...time(db.prepare(sql),args),explain:db.prepare('EXPLAIN QUERY PLAN '+sql).all(...args).map(x=>x.detail)}))
 }
 const scan=db.prepare(oldRuns),stages=db.prepare(oldStages),before=[]
 for(let i=0;i<120;i++){
  const start=performance.now()
  for(const run of scan.all())if(!stages.all(run.id).some(x=>x.state==='RUNNING'))break
  if(i>=20)before.push(performance.now()-start)
 }
 console.log(JSON.stringify({kind:'old-candidate-scan',runs:count,picked:false,...summarize(before)}))
 suite('before-indexes')
 db.exec(read('009.sql'));db.exec('ANALYZE')
 suite('after-indexes')
 console.log(JSON.stringify({kind:'scheduler',candidate:db.prepare(claimQuery).get(expiry)?.run_id}))
}finally{db.close()}
