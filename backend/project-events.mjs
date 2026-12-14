import {afterCommit,one} from './database.mjs'
import {check} from './errors.mjs'
const observed=new Map()
export function signalProject(project){
 afterCommit(project,()=>{
  for(const res of observed.get(project)||[])res.write('event: update\ndata: {}\n\n')
 })
}
export async function stream(project,res){
 check(await one('SELECT 1 FROM projects WHERE id=?',project),'Không tìm thấy dự án.',404)
 const set=observed.get(project)||new Set()
 check(set.size<12,'Quá nhiều thẻ đang theo dõi.',429)
 observed.set(project,set);set.add(res)
 res.writeHead(200,{'Content-Type':'text/event-stream;charset=utf-8','Connection':'keep-alive','Cache-Control':'no-cache'})
 res.write('retry: 2000\nevent: update\ndata: {}\n\n')
 const timer=setInterval(()=>res.write(': heartbeat\n\n'),15000)
 res.once('close',()=>{clearInterval(timer);set.delete(res);if(!set.size)observed.delete(project)})
}
