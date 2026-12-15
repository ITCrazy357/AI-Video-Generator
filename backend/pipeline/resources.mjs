import fs from 'node:fs/promises'
import os from 'node:os'
import {performance} from 'node:perf_hooks'
import {config,home} from '../config.mjs'
import {all,databaseStats} from '../database.mjs'
import {eventConnections} from '../project-events.mjs'
import {mediaProcesses} from '../media-processes.mjs'
import {local} from '../storage.mjs'
import {MAX_MEDIA_WORKERS} from '../worker-runtime.mjs'

const temporary=/\.[a-f0-9-]{36}\.part\.[a-z0-9]{2,5}$/i
const staleAge=24*60*60*1000
const queueSQL="SELECT 'pipeline' AS kind,state,count(*) AS n FROM pipeline_stages WHERE state IN ('READY','RUNNING','BLOCKED','FAILED','UNKNOWN') GROUP BY state "+
 "UNION ALL SELECT 'video',status,count(*) FROM generation_jobs WHERE batch IS NOT NULL AND status NOT IN ('COMPLETED','CANCELLED') GROUP BY status "+
 "UNION ALL SELECT 'quality',state,count(*) FROM quality_items WHERE state NOT IN ('COMPLETED','CANCELLED') GROUP BY state "+
 "UNION ALL SELECT 'timeline',state,count(*) FROM timeline_renders WHERE state NOT IN ('COMPLETED','CANCELLED') GROUP BY state"

let previousCpu={time:performance.now(),sample:process.cpuUsage()}
let cached=null,inProgress
export function workspaceResources(){
 if(cached&&Date.now()-cached.at<5000)return cached
 inProgress??=sample().finally(()=>{inProgress=null})
 return inProgress
}
async function sample(){
 const [disk,queues,inventory]=await Promise.all([fs.statfs(home),all(queueSQL),storageInventory()])
 const now=performance.now(),cpu=process.cpuUsage(previousCpu.sample)
 const cpuCores=Math.max(0,(cpu.system+cpu.user)/Math.max(1,now-previousCpu.time)/1000)
 previousCpu={time:now,sample:process.cpuUsage()}
 const memory=process.memoryUsage(),ffmpeg=mediaProcesses()
 const busy=new Set(['RUNNING','VALIDATING','DOWNLOADING','VERIFYING','PROCESSING','CANCEL_REQUESTED'])
 const activeWorkers=queues.reduce((sum,row)=>sum+(busy.has(row.state)?row.n:0),0)
 const diskFree=disk.bavail*disk.bsize
 const warnings=[]
 if(diskFree<128*1024*1024)warnings.push('LOW_DISK')
 if(ffmpeg.stalled)warnings.push('MEDIA_NO_ACTIVITY')
 if(inventory.stale)warnings.push('STALE_TEMPORARY')
 if(!config.features.portfolioGuest&&(memory.rss>os.totalmem()/3||cpuCores>os.availableParallelism()*.85))warnings.push('HIGH_PROCESS_LOAD')
 cached={at:Date.now(),process:{rssBytes:memory.rss,heapBytes:memory.heapUsed,cpuCores,openResources:process.getActiveResourcesInfo().length},
  disk:{freeBytes:diskFree,...inventory},ffmpeg,queues,activeWorkers,maxMediaWorkers:MAX_MEDIA_WORKERS,
  sseConnections:eventConnections(),database:databaseStats(),warnings}
 return cached
}
async function storageInventory(){
 const folders=['storage'],counts={bytes:0,temporaryBytes:0,temporaryFiles:0,stale:0,sampled:false}
 let entries=0
 while(folders.length){
  const dir=await fs.opendir(local(folders.pop())).catch(e=>{if(e.code!=='ENOENT')throw e})
  if(!dir)continue
  for await(const file of dir){
   if(++entries>2500){counts.sampled=true;break}
   const name=file.parentPath+'/' + file.name
   if(file.isSymbolicLink())continue
   if(file.isDirectory()){folders.push('storage/'+name.slice(local('storage').length+1).replaceAll('\\','/'));continue}
   if(!file.isFile())continue
   const stat=await fs.lstat(name).catch(e=>{if(e.code!=='ENOENT')throw e})
   if(!stat?.isFile())continue
   counts.bytes+=stat.size
   if(temporary.test(file.name)){
    counts.temporaryFiles++;counts.temporaryBytes+=stat.size
    if(Date.now()-stat.mtimeMs>staleAge)counts.stale++
   }
  }
  if(counts.sampled)break
 }
 return counts
}
