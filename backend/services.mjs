import {activeTimeline} from './timeline-queue.mjs'
import {hasTimeline} from './timeline-recovery.mjs'
import {projectActive} from './video-queue.mjs'
import {duplicateLibrary} from './recovery.mjs'
import {one,tx} from './database.mjs'
import {current,commit,create,edit,selectVersion,detail,pending} from './repository.mjs'
import {title} from './validators.mjs'
import {join} from './storage.mjs'
import {check} from './errors.mjs'
export function change(op,b){
 if(op==='duplicate'&&(one('SELECT 1 FROM library_versions WHERE project=?',b.id)||one('SELECT 1 FROM storyboard_versions WHERE project=?',b.id)||hasTimeline(b.id)))return duplicateLibrary(current(b,false))
 return tx(()=>{
  if(op==='create')return detail(create(b.doc,{retainJobs:true}).id)
  if(op==='save')return detail(edit(b).id)
  if(op==='select')return detail(selectVersion(b).id)
  const p=current(b,false)
  if(op==='duplicate')return detail(create({...p,title:p.title+' • Bản sao'},{trusted:true}).id)
  if(op==='rename')p.title=title(b.title)
  const status={archive:'ARCHIVED',delete:'DELETED',restore:'ACTIVE'}[op]
  if(status&&status!=='ACTIVE')check(!pending(p.id).length&&!projectActive(p.id)&&!activeTimeline(p.id),'Còn tác vụ cần đối soát.')
  check(status||op==='rename')
  return detail(commit(p.id,p,{status}).id)
 })
}
export async function assemble(b){
 const p=current(b)
 check(!pending(p.id).length,'Còn tác vụ đang chạy.')
 const final=await join(p)
 return tx(()=>detail(commit(p.id,{...current(b),final}).id))
}

