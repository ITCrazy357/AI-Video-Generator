import {activeTimeline} from './timeline-queue.mjs'
import {hasTimeline} from './timeline-recovery.mjs'
import {projectActive} from './video-queue.mjs'
import {duplicateLibrary} from './recovery.mjs'
import {one,tx} from './database.mjs'
import {current,commit,create,edit,selectVersion,detail,pending} from './repository.mjs'
import {title} from './validators.mjs'
import {join} from './storage.mjs'
import {check} from './errors.mjs'
export async function change(op,b){
 return await tx(async ()=>{
  if(op==='duplicate'&&(await one('SELECT 1 FROM library_versions WHERE project=?',b.id)||await one('SELECT 1 FROM storyboard_versions WHERE project=?',b.id)||await hasTimeline(b.id)||(await current(b,false)).story))return duplicateLibrary(await current(b,false))
  if(op==='create')return await detail((await create(b.doc,{retainJobs:true})).id)
  if(op==='save')return await detail((await edit(b)).id)
  if(op==='select')return await detail((await selectVersion(b)).id)
  const p=await current(b,false)
  if(op==='duplicate')return await detail((await create({...p,title:p.title+' • Bản sao'},{trusted:true})).id)
  if(op==='rename')p.title=title(b.title)
  const status={archive:'ARCHIVED',delete:'DELETED',restore:'ACTIVE'}[op]
  if(status&&status!=='ACTIVE')check(!(await pending(p.id)).length&&!await projectActive(p.id)&&!await activeTimeline(p.id)&&
   !await one("SELECT id FROM ai_ledger WHERE project=? AND state IN ('SUBMITTING','PENDING') LIMIT 1",p.id),'Còn tác vụ cần đối soát.')
  check(status||op==='rename')
  return await detail((await commit(p.id,p,{status})).id)
 })
}
export async function assemble(b){
 const p=await current(b)
 check(!(await pending(p.id)).length,'Còn tác vụ đang chạy.')
 const final=await join(p)
 return await tx(async ()=>await detail((await commit(p.id,{...await current(b),final})).id))
}

