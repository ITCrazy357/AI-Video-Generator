import {afterCommit,one} from './database.mjs'
import {check} from './errors.mjs'
const observed=new Map()
const update='event: update\ndata: {}\n\n'
export const eventConnections=()=>[...observed.values()].reduce((n,set)=>n+set.size,0)
export function closeProjectEvents(){
 for(const set of observed.values())for(const {res} of set)res.end()
}
function send(client,body){
 if(client.res.destroyed||client.res.writableEnded)return
 if(client.blocked){client.pending||=body===update;return}
 if(!client.res.write(body)){
  client.blocked=true
  client.res.once('drain',client.drain)
 }
}
export function signalProject(project){
 afterCommit(project,()=>{
  for(const client of observed.get(project)||[])send(client,update)
 })
}
export async function stream(project,res){
 check(await one('SELECT 1 FROM projects WHERE id=?',project),'Không tìm thấy dự án.',404)
 const set=observed.get(project)||new Set()
 check(set.size<12,'Quá nhiều thẻ đang theo dõi.',429)
 const client={res,blocked:false,pending:false,drain(){
  client.blocked=false
  if(client.pending){client.pending=false;send(client,update)}
 }}
 observed.set(project,set);set.add(client)
 res.writeHead(200,{'Content-Type':'text/event-stream;charset=utf-8','Connection':'keep-alive','Cache-Control':'no-cache'})
 send(client,'retry: 2000\n'+update)
 const timer=setInterval(()=>send(client,': heartbeat\n\n'),15000)
 timer.unref()
 res.once('close',()=>{clearInterval(timer);res.off('drain',client.drain);set.delete(client);if(!set.size)observed.delete(project)})
}
