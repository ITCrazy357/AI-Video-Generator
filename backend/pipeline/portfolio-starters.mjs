import fs from 'node:fs'
import {join,basename} from 'node:path'
import {config,root} from '../config.mjs'
import {check} from '../errors.mjs'
import {tx} from '../database.mjs'
import {create,list} from '../repository.mjs'
import {receiveTimeline} from '../timeline-media.mjs'
import {starters} from '../../shared/portfolio-starters.mjs'
import {fromProject,scene} from '../../shared/story.mjs'
import {storyAction} from './story.mjs'

const ids=new Map()
export const resolveStarter=id=>ids.get(id)??id

export async function prepareStarters(){
 check(config.features.portfolioMode==='official'&&(await list()).length===0,'Chỉ tạo mẫu trong phiên khách mới.')
 for(const item of [...starters].reverse()){
  const project=await tx(()=>create({title:item.title,ratio:'9:16',count:3,secs:4,audio:false,shots:[]}))
  if(item.preview){
   const file=join(root,item.preview)
   const req=fs.createReadStream(file)
   req.headers={'x-file-name':basename(file),'content-length':String(fs.statSync(file).size)}
   const image=await receiveTimeline(project.id,req)
   const shot={...scene(item.line),visual:item.visual,image:image.id,accepted:true}
   const story={...fromProject(project),duration:4,step:item.step,approved:true,scenes:[shot],silent:true}
   await storyAction({action:'save',id:project.id,rev:project.rev,title:item.title,story})
  }
  ids.set(item.id,project.id)
 }
}
