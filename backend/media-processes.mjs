import {performance} from 'node:perf_hooks'

const processes=new Map()
const silenceLimit=120000
const killGrace=2000
export function supervise(child,stop){
 const entry={child,stop,started:performance.now(),activity:performance.now(),ending:false}
 processes.set(child,entry)
 const touch=()=>entry.activity=performance.now()
 const end=()=>{
  if(entry.ending)return
  entry.ending=true
  child.kill()
  entry.force=setTimeout(()=>{if(processes.has(child))child.kill('SIGKILL')},killGrace)
  entry.force.unref()
 }
 entry.timer=setInterval(()=>{
  if(performance.now()-entry.activity>silenceLimit)stop('FFmpeg không gửi tiến độ trong 120 giây.')
 },5000)
 entry.timer.unref()
 const dispose=()=>{
  clearInterval(entry.timer);clearTimeout(entry.force);processes.delete(child)
 }
 child.once('close',dispose)
 child.once('error',dispose)
 return {touch,end}
}
export function mediaProcesses(){
 const now=performance.now()
 return {active:processes.size,terminating:[...processes.values()].filter(x=>x.ending).length,
  stalled:[...processes.values()].filter(x=>now-x.activity>30000&&!x.ending).length}
}
export function stopMediaProcesses(){
 return Promise.all([...processes.values()].map(entry=>new Promise(resolve=>{
  const timer=setTimeout(resolve,killGrace+500)
  entry.child.once('close',()=>{clearTimeout(timer);resolve()})
  entry.stop('Máy chủ đang dừng.')
 })))
}
