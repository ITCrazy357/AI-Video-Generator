import fs from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {validate} from './validators.mjs'
import {local,hash,mkdir} from './storage.mjs'
import {create,read,pending} from './repository.mjs'
import {one,run,tx,now} from './database.mjs'
import {check} from './errors.mjs'
export async function migrate(raw){
 check(typeof raw==='string'&&!/sk-or-[\w-]+|"(api[_-]?key|x-key|authorization|key)"\s*:/i.test(raw),'Bản cũ có thể chứa khóa. Không lưu.')
 const checksum=hash(raw)
 mkdir('data/legacy')
 const file=local('data/legacy/'+checksum+'.json')
 if(!fs.existsSync(file))fs.writeFileSync(file,raw,{flag:'wx',flush:true})
 check(hash(fs.readFileSync(file))===checksum,'Sao lưu dữ liệu cũ thất bại.')
 const data=JSON.parse(raw)
 check(Array.isArray(data?.projects)&&data.projects.length,'Dữ liệu cũ không hợp lệ.')
 const docs=data.projects.map(validate),key=hash(JSON.stringify(docs))
 return await tx(async ()=>{
  const prior=await one('SELECT ids FROM legacy_imports WHERE hash=?',key)
  if(prior)return {ids:JSON.parse(prior.ids),repeated:true,checksum}
  const ids=[]
  for(const doc of docs){
   const {id}=await create(doc,{legacy:true,retainJobs:true})
   const result=await read(id)
   for(const job of await pending(id))result.shots.find(s=>s.id===job.scene).job=job.external
   check(isDeepStrictEqual(validate(result),doc),'Đối chiếu dữ liệu cũ thất bại.')
   ids.push(id)
  }
  await run('INSERT INTO legacy_imports VALUES(?,?,?)',key,JSON.stringify(ids),now())
  return {ids,index:data.index,checksum}
 })
}
