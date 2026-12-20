import {createHash} from 'node:crypto'
import {read} from './repository.mjs'
import {check} from './errors.mjs'
import {config} from './config.mjs'
import {guard} from './access.mjs'
import {getBoard} from './board-store.mjs'
import {collectSources,getVersion,sequenceRow,timelineQuality} from './timeline-store.mjs'
import {available,getSource} from './timeline-media.mjs'
import {renders} from './timeline-queue.mjs'
import {audioCapabilities,sourceSamples} from './audio-engine.mjs'
import {extractAudio,inspectAudio,waveform} from './audio-media.mjs'
import {makeMockVoice} from './audio-voice.mjs'
import {audioPlan,cueFields,ratioOf,rate,textStamp,unitsAt} from '../shared/audio-model.mjs'
import {subtitleWarnings} from '../shared/subtitle-model.mjs'
import {lengthOf} from '../shared/timeline-model.mjs'
import {sha256} from './video-media.mjs'

const fingerprint=d=>createHash('sha256').update(JSON.stringify(d)).digest('hex')
const uuidFor=value=>{
 const h=fingerprint(value)
 return h.slice(0,8)+'-'+h.slice(8,12)+'-4'+h.slice(13,16)+'-8'+h.slice(17,20)+'-'+h.slice(20,32)
}
async function saved(b){
 const seq=await sequenceRow(b.id,b.sequence)
 const old=seq&&await getVersion(b.id,b.sequence,b.revision)
 check(old,'Không tìm thấy phiên bản Timeline.',404)
 return {seq,...old}
}
async function suggestions(id,seq,doc,lang){
 const board=seq.board&&await getBoard(id,seq.board,seq.board_version)
 if(!board)return []
 const shots=new Map(board.shots.map(s=>[s.id,s]))
 return doc.tracks.filter(t=>t.kind==='video'&&!t.hidden).flatMap(t=>t.clips.flatMap(c=>{
  const shot=shots.get(c.shot)
  if(!shot)return []
  const dialogue=(shot.dialogue||'').split('\n').filter(x=>x.trim()).map(line=>{
   const i=line.indexOf('•')
   return {role:'dialogue',speaker:i===-1?'Nhân vật':line.slice(0,i).trim(),text:i===-1?line.trim():line.slice(i+1).trim()}
  })
  const narration=shot.narration?.trim()
  if(narration)dialogue.push({role:'narration',speaker:'Lời dẫn',text:narration})
  return dialogue.filter(x=>x.text).slice(0,c.length).map((item,index,rows)=>{
   const key=[seq.board,c.id,item.role,index]
   const offset=Math.floor(index*c.length/rows.length),boundary=Math.floor((index+1)*c.length/rows.length)
   return cueFields({...item,id:uuidFor(key),text:item.text.slice(0,1600),speaker:item.speaker.slice(0,100),
    caption:item.text.slice(0,1200),timing:'estimated',stamp:textStamp(item.text),emotion:shot.emotion?.slice(0,100)||'',
    frame:c.start+offset,frames:boundary-offset,shot:c.shot,picture:c.id,lang})
  })
 })).slice(0,500)
}
async function manifest(b,snapshot,verify=false){
 const {revision,doc,seq}=snapshot
 const assets=await collectSources(b.id,doc,false)
 for(const c of doc.voiceCues||[])for(const t of c.takes)if(!assets.has(t.media))assets.set(t.media,await getSource(b.id,t.media))
 const sources=await Promise.all([...assets].map(async ([id,a])=>{
  if(!a)return {id,missing:true}
  const missing=!available(a),intact=verify&&!missing?(await sha256(a.path))===a.sha:null
  const originalIntact=verify&&a.original?(await sha256(a.original).catch(()=>null))===a.originalSha:null
  return {id,kind:a.kind,label:a.label,shot:a.shot??null,board:a.board??null,boardVersion:a.version??null,sha256:a.sha,path:a.path,original:a.original??null,originalSha:a.originalSha??null,
   originalSource:a.originalSource??null,origin:a.origin??null,samples48:a.audio?sourceSamples(a):null,missing,intact,originalIntact}
 }))
 const output=(await renders(b.id,b.sequence)).filter(r=>r.revision===revision&&r.state==='COMPLETED').map(r=>({
  id:r.id,request:r.request,file:r.file,metadata:r.result
 }))
 return {format:'khung-hinh-audio-v1',project:b.id,sequence:seq.id,revision,created:snapshot.created,fingerprint:fingerprint(doc),
  audioRate:rate,fpsRatio:ratioOf(doc),frames:lengthOf(doc),samples:unitsAt(doc,lengthOf(doc)),
  document:doc,sources,plan:audioPlan(doc,assets),subtitles:subtitleWarnings(doc),outputs:output,
  handoff:{board:seq.board,version:seq.board_version,qc:await timelineQuality(b.id,seq,doc)}}
}
export async function audio(b,client){
 const project=await read(b.id)
 if(b.op==='voice'&&(config.mode!=='test'||b.mode!=='mock'))check(false,'Hãy nhập giọng đọc từ tệp âm thanh.',403)
 if(b.op==='voice'&&b.mode==='mock'&&config.features.portfolioMode==='official')guard(client,'audio','speech')
 if(b.op==='capabilities')return {rate,voices:[],filters:await audioCapabilities(),network:false,offline:true}
 // Legacy clients can still request the old route. Enforce access, then refuse locally.
 if(b.op==='cloud'){
  const retired={tts:['audio','speech'],stt:['audio','transcribe'],music:['music','music'],lip:['lip-sync','sync']}
  check(Object.hasOwn(retired,b.operation),'Tác vụ AI không hợp lệ.')
  guard(client,...retired[b.operation])
  check(false,'Hãy nhập tệp âm thanh hoặc phụ đề từ bên ngoài.',403)
 }
 if(b.op==='waveform')return await waveform(b)
 if(b.op==='inspect')return inspectAudio(b)
 if(b.op==='extract'){
  check(project.status==='ACTIVE','Dự án chưa hoạt động.')
  return extractAudio(b)
 }
 const snapshot=await saved(b)
 if(b.op==='suggest'){
  const lang=typeof b.lang==='string'&&/^[a-zA-Z0-9-]{1,16}$/.test(b.lang)?b.lang:'vi'
  return {cues:await suggestions(b.id,snapshot.seq,snapshot.doc,lang)}
 }
 if(b.op==='manifest')return manifest(b,snapshot)
 if(b.op==='verify-manifest'){
  const supplied=b.manifest
  check(supplied?.format==='khung-hinh-audio-v1'&&supplied.project===b.id&&supplied.sequence===b.sequence&&supplied.revision===snapshot.revision&&
   supplied.fingerprint===fingerprint(snapshot.doc)&&fingerprint(supplied.document??null)===supplied.fingerprint,'Manifest khác dự án hoặc phiên bản đã lưu.',409)
  const verified=await manifest(b,snapshot,true)
  const identity=m=>m.sources.map(a=>[a.id,a.sha256??null,a.originalSha??null]).sort(([a],[b])=>a.localeCompare(b))
  check(Array.isArray(supplied.sources)&&supplied.sources.every(a=>typeof a?.id==='string')&&
   fingerprint(identity(supplied))===fingerprint(identity(verified)),'Danh sách checksum trong manifest không khớp.',409)
  return verified
 }
 if(b.op==='voice'){
  check(project.status==='ACTIVE','Dự án chưa hoạt động.')
  const cue=(snapshot.doc.voiceCues||[]).find(c=>c.id===b.cue)
  check(cue?.text.trim(),'Hãy lưu câu thoại có nội dung trước.')
  return makeMockVoice(b,cue)
 }
 check(false,'Thao tác âm thanh không hợp lệ.')
}
