import {gzipSync,gunzipSync} from 'node:zlib'
import {all,one,run,tx,now} from './database.mjs'
import {check,PublicError} from './errors.mjs'
import {getBoard} from './board-store.mjs'
import {clip,defaults,validate,isId} from '../shared/timeline-model.mjs'
import {getSource,listSources,sourceFrames} from './timeline-media.mjs'
import {production} from './video-production.mjs'
import {quality} from './quality.mjs'
import {clipMix,sourceDemand,baseMix,defaultMixer} from '../shared/audio-model.mjs'
import {sourceSamples} from './audio-engine.mjs'
import {signalProject} from './project-events.mjs'

const pack=d=>gzipSync(JSON.stringify(d))
export const unpack=data=>JSON.parse(gunzipSync(data))
export const sequenceRow=async (project,id)=>await one('SELECT * FROM timeline_sequences WHERE project=? AND id=?',project,id)
export async function getVersion(project,sequence,revision){
 const row=await one('SELECT * FROM timeline_versions WHERE project=? AND sequence=? AND (CAST(? AS BIGINT) IS NULL OR revision=?) ORDER BY revision DESC LIMIT 1',project,sequence,revision??null,revision??null)
 return row&&{revision:row.revision,created:row.created,doc:unpack(row.doc)}
}
export async function listing(project){
 return await all(`SELECT s.*,v.title FROM timeline_sequences s JOIN timeline_versions v ON v.project=s.project AND v.sequence=s.id AND v.revision=s.revision
 WHERE s.project=? ORDER BY s.updated DESC`,project)
}
export function checked(doc){
 try{return validate(doc)}catch(e){throw new PublicError(e.message)}
}
export async function collectSources(project,doc,strict=true){
 const ids=new Map()
 for(const track of doc.tracks)for(const c of track.clips){
  if(!c.source)continue
  if(!ids.has(c.source))ids.set(c.source,await getSource(project,c.source))
  const r=ids.get(c.source)
  check(r,'Nguồn media không thuộc dự án.',404)
  if(!strict)continue
  check(c.kind===r.kind||c.kind==='audio'&&r.audio,'Loại clip khác media.')
  if(c.kind==='audio'){
   const mix=clipMix(c),samples=sourceSamples(r),inPoint=Math.round(c.trim*48000/doc.fps)
   check(mix.loop?(inPoint<samples&&samples-inPoint<=48000*60):sourceDemand(c,doc)<=samples+(r.samples48==null?Math.ceil(48000/doc.fps):1),
    'Clip vượt thời lượng media: '+(c.label||r.label))
  }else check(c.trim+c.length<=sourceFrames(r,doc.fps),'Clip vượt thời lượng media: '+(c.label||r.label))
 }
 return ids
}
const insertVersion=async (id,sequence,rev,doc,date)=>await run('INSERT INTO timeline_versions VALUES(?,?,?,?,?,?)',id,sequence,rev,date,doc.title,pack(doc))
const activeProject=async id=>await one("SELECT 1 FROM projects WHERE id=? AND status='ACTIVE'",id)
export async function newSequence(b){
 let doc=defaults(b.title||'Bản dựng mới')
 let sourceBoard=null,sourceVersion=null
 if(b.board){
  const storyboard=await getBoard(b.id,b.board,b.version)
  check(storyboard&&['APPROVED','READY_FOR_GENERATION'].includes(storyboard.status),'Chọn bản storyboard đã duyệt.')
  const args={id:b.id,board:b.board,version:storyboard.version}
  const assembly=await production({...args,op:'assembly'})
  const fps=storyboard.options.fps
  const resolution=assembly.shots.find(x=>x.width&&x.height)
  const [w,h]=storyboard.options.ratio.split(':').map(Number)
  const height=resolution?.height??(w<h?640:360),width=resolution?.width??Math.max(144,Math.round(height*w/h/2)*2)
  doc=defaults(b.title||storyboard.title,fps,width,height)
  let cursor=0
  for(const s of assembly.shots){
   const spec=storyboard.shots.find(x=>x.id===s.shot)
   doc.tracks[0].clips.push(clip(s.take?'video':'placeholder',cursor,s.frames,{shot:s.shot,label:spec?.title||'Shot '+s.number,source:s.take}))
   cursor+=s.frames
  }
  sourceBoard=b.board;sourceVersion=storyboard.version
 }
 checked(doc);await collectSources(b.id,doc)
 const id=crypto.randomUUID(),date=now()
 await tx(async ()=>{
  check(await activeProject(b.id),'Dự án chưa hoạt động.')
  await run('INSERT INTO timeline_sequences VALUES(?,?,?,?,?,?,1)',id,b.id,sourceBoard,sourceVersion,date,date)
  await insertVersion(b.id,id,1,doc,date)
 })
 signalProject(b.id)
 return {id,revision:1,doc}
}
const keys=(o,list)=>Object.fromEntries(list.map(k=>[k,o[k]]))
export function sealSequence(raw){
 checked(raw)
 const doc=keys(raw,['schemaVersion','title','fps','width','height'])
 if(raw.fpsRatio)doc.fpsRatio=raw.fpsRatio
 if(raw.master)doc.master=keys({...baseMix,...raw.master},Object.keys(baseMix))
 if(raw.subtitle)doc.subtitle=keys(raw.subtitle,['size','position','safe','language'])
 if(raw.voiceCues)doc.voiceCues=raw.voiceCues.map(c=>({...keys(c,['id','text','caption','speaker','notes','emotion','lang','voice','pauseMs','stamp','role','timing','frame','frames','shot','picture','take']),takes:c.takes.map(t=>keys(t,['id','media','label','source','stamp','approval','locked','in','frames','created']))}))
 doc.tracks=raw.tracks.map(t=>({...keys(t,['id','kind','label','muted','hidden','locked']),
  ...(t.language?{language:t.language}:{}),...(t.mixer?{mixer:keys({...defaultMixer,...t.mixer},['role','gainDb','pan','solo'])}:{}),
  clips:t.clips.map(c=>({...keys(c,['id','kind','start','length','trim','label','source','shot','text','fit','volume','muted','opacity','fadeIn','fadeOut','transition']),
   ...(c.mix?{mix:{...keys(clipMix(c),['gainDb','pan','speed','loop','anchor','picture']),automation:clipMix(c).automation.map(k=>keys(k,['frame','db']))}}:{}),
   ...(c.cue?{cue:c.cue,cueStamp:c.cueStamp||''}:{})}))}))
 doc.markers=raw.markers.map(m=>keys(m,['id','frame','label']))
 check(!/sk-[\w-]{6,}/i.test(JSON.stringify(doc)),'Timeline chứa dữ liệu giống khóa.')
 return doc
}
export async function saveSequence(b){
 check(isId(b.sequence)&&Number.isInteger(b.revision)&&b.revision>0)
 const doc=sealSequence(b.doc)
 const date=now(),rev=await tx(async ()=>{
  check(await activeProject(b.id),'Dự án chưa hoạt động.')
  const row=await sequenceRow(b.id,b.sequence)
  check(row,'Timeline không thuộc dự án.',404)
  check(row.revision===b.revision,'Timeline đã thay đổi ở tab khác. Tải JSON bản nháp hoặc mở phiên bản mới.',409)
  await collectSources(b.id,doc)
  for(const cue of doc.voiceCues||[])for(const take of cue.takes)check((await getSource(b.id,take.media))?.kind==='audio','Take thoại không thuộc dự án.',404)
  const before=(await getVersion(b.id,b.sequence,row.revision)).doc
  for(const old of before.voiceCues||[]){
   const locked=old.takes.filter(t=>t.locked)
   if(!locked.length)continue
   const cur=(doc.voiceCues||[]).find(c=>c.id===old.id)
   check(cur,'Câu có take khóa. Mở khóa trước khi xóa.')
   for(const take of locked){
    const next=cur.takes.find(t=>t.id===take.id)
    check(next&&JSON.stringify({...next,locked:false})===JSON.stringify({...take,locked:false}),'Take đang khóa. Mở khóa trước khi sửa.')
    if(old.take===take.id)check(cur.take===old.take,'Mở khóa take đã chọn trước khi thay.')
   }
  }
  for(const t of before.tracks.filter(t=>t.locked)){
   const next=doc.tracks.find(a=>a.id===t.id)
   check(next&&JSON.stringify(next.clips)===JSON.stringify(t.clips),'Mở khóa và lưu track trước khi chỉnh clip.')
  }
  if(JSON.stringify(before)===JSON.stringify(doc))return row.revision
  await insertVersion(b.id,b.sequence,row.revision+1,doc,date)
  await run('UPDATE timeline_sequences SET revision=?,updated=? WHERE project=? AND id=?',row.revision+1,date,b.id,b.sequence)
  return row.revision+1
 })
 signalProject(b.id)
 return {revision:rev,doc}
}
export async function timelineQuality(project,row,doc){
 if(!row.board)return {}
 const manifest=await quality({id:project,op:'manifest',board:row.board,version:row.board_version})
 const map=new Map(manifest.shots.map(x=>[x.shotId,x]))
 const result={}
 for(const t of doc.tracks.filter(t=>t.kind==='video'&&!t.hidden))for(const c of t.clips){
  const entry=c.shot&&map.get(c.shot)
  if(!entry)continue
  result[c.id]=c.kind==='placeholder'?{...entry,qualityStatus:'MISSING_VIDEO'}:
   c.source!==entry.takeId?{...entry,qualityStatus:'OUTDATED'}:entry
 }
 return result
}
export async function sources(project,row){
 const library=await listSources(project,row?.board,row?.board_version)
 if(!row?.board)return library
 const doc=await getBoard(project,row.board,row.board_version)
 const shots=new Map(doc?.shots.map((shot,i)=>[shot.id,[shot.title,i+1]])||[])
 return library.map(r=>{
  const s=shots.get(r.shot)
  return s?{...r,label:String(s[1]).padStart(3,'0')+' · '+s[0]+(r.selected?' · Take chính':' · '+r.id.slice(0,6))}:r
 })
}
export async function history(project,sequence){
 return await all('SELECT revision,created,title FROM timeline_versions WHERE project=? AND sequence=? ORDER BY revision DESC LIMIT 100',project,sequence)
}
