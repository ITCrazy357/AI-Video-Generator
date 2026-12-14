import {api,home,url} from './harness.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {plan} from '../shared/planning.mjs'
import {frameSignature} from '../shared/production.mjs'

export const production=(id,op,args={},status=200)=>api('production',{id,op,...args},status)
export const makeBoard=async(data,options,dependent=false,customize)=>{
 const doc=plan(data,data.scripts[0],options)
 doc.status='APPROVED'
 for(const shot of doc.shots)shot.status='APPROVED'
 if(dependent){
  for(let i=1;i<Math.min(doc.shots.length,3);i++){
   const prev=doc.shots[i-1],s=doc.shots[i]
   prev.last='layout';s.first='layout';s.depends={id:prev.id,hash:frameSignature(prev,'last')}
  }
 }
 customize?.(doc)
 const created=await api('board',{id:data.id,rev:data.rev,seq:data.seq,doc,op:'save'})
 return {id:data.id,board:doc.id,version:created.version,doc}
}
export const sample=async(index=0)=>{
 const {id}=await api('sample',{index})
 return api('board',{id,op:'list'})
}
export async function extended(durations){
 const {id,rev}=await sample(1)
 const {studio}=await api('script',{id,rev})
 const script=studio.script
 script.scenes=script.scenes.slice(0,durations.length)
 let start=0
 script.scenes.forEach((s,i)=>{Object.assign(s,{duration:durations[i],startTime:start,endTime:start+durations[i]});start+=durations[i]})
 script.totalDuration=start
 const r=await api('studio',{id,rev,op:'save',brief:{...studio.brief,duration:start},script})
 await api('studio',{id,rev:r.rev,op:'approve'})
 return api('board',{id,op:'list'})
}
export const args=b=>({board:b.board,version:b.version})
export const create=(b,opts={},status=200)=>production(b.id,'create',{...args(b),token:crypto.randomUUID(),...opts},status)
export const state=(b,batch)=>production(b.id,'state',{...args(b),batch})
export async function when(b,batch,predicate,timeout=180000){
 const deadline=Date.now()+timeout
 let s
 while(Date.now()<deadline){
  s=await state(b,batch)
  if(predicate(s))return s
  await delay(200)
 }
 throw Error('Timeout '+JSON.stringify(s?.jobs.map(j=>[j.status,j.error])).slice(0,1000))
}
export const complete=(b,batch,timeout)=>when(b,batch,s=>{
 const bad=s.jobs.find(j=>['FAILED','UNKNOWN'].includes(j.status))
 if(bad)throw Error(bad.status+' '+bad.stage+' '+bad.error)
 return s.jobs.length&&s.jobs.every(j=>j.status==='COMPLETED')
},timeout)
export async function upload(id,file,name,status=200){
 const r=await fetch(url+'/production-upload/'+id,{method:'POST',headers:{Origin:url,'Content-Type':'application/octet-stream','X-File-Name':encodeURIComponent(name)},body:fs.readFileSync(file)})
 const d=await r.json();assert.equal(r.status,status,d.error);return d
}
export function artifact(path,name){
 fs.mkdirSync('examples/phase06',{recursive:true})
 fs.copyFileSync(home+'/'+path,'examples/phase06/'+name)
}
