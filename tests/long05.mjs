import {api} from './harness.mjs'
export async function longScript(){
 const {id}=await api('sample',{index:1})
 const {rev}=await api('board',{id,op:'list'})
 const {studio}=await api('script',{id,rev})
 const script=studio.script
 script.totalDuration=300
 script.scenes.forEach((s,i)=>Object.assign(s,{duration:150,startTime:i*150,endTime:(i+1)*150}))
 const r=await api('studio',{id,rev,op:'save',brief:{...studio.brief,duration:300},script})
 await api('studio',{id,rev:r.rev,op:'approve'})
 return api('board',{id,op:'list'})
}
