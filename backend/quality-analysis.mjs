import {audit} from '../shared/production.mjs'
import {read} from './repository.mjs'
import {load} from './library.mjs'
import {getBoard} from './board-store.mjs'
import {images} from './images.mjs'
import {one,all} from './database.mjs'
import {fileOK,sha256} from './video-media.mjs'
import {hash} from './video-plan.mjs'
import {check} from './errors.mjs'
import {inspectMedia,visualScan,detectorVersion,referenceFeatures,colorDistance,visualIssue,multiFrameDistance} from './quality-metrics.mjs'

export const groups=['technical','visual','temporal','metadata','cinematic','prompt','human']
export const categories=['INFO','WARNING','ERROR','CRITICAL']
export const checkKinds=['black','white','exposure','freeze','blur','color','motion','flicker','duplicate','continuity']
const sequence=['Cinematic','Animation','Documentary','Product Commercial','Educational','Social Media','Slideshow','Music Video','Silent Video','Custom']
const defaults={mode:'Standard',flatRatio:.94,dark:42,light:218,brightnessJump:46,freeze:1.4,freezeDelta:1.0,blur:20,color:.48,cut:58,
 minWidth:256,minHeight:144,expectedFPS:0,audio:'any',tolerance:.1,sampling:6,maxConcurrent:2,near:4,checks:checkKinds,
 severity:{},weights:{technical:4,visual:2,temporal:1,metadata:2,cinematic:1,human:2,prompt:0}}
export const presets=Object.fromEntries(sequence.map(name=>[name,{...defaults,
 ...(name==='Animation'?{blur:13,freeze:2}:name==='Slideshow'?{freeze:10}:name==='Music Video'?{cut:80,brightnessJump:62}:
 name==='Product Commercial'?{blur:32}:name==='Social Media'?{mode:'Quick'}:name==='Silent Video'?{audio:'silent'}:{})}]))
export function validateSettings(value={}){
 check(value&&typeof value==='object'&&!Array.isArray(value))
 const settings={...defaults,...value}
 const range={flatRatio:[.5,1],dark:[0,120],light:[140,255],brightnessJump:[5,240],freeze:[.25,60],freezeDelta:[0,12],blur:[0,2000],
  color:[0,1],cut:[5,250],minWidth:[0,8192],minHeight:[0,8192],expectedFPS:[0,120],tolerance:[.01,10],sampling:[1,24],maxConcurrent:[1,2],near:[.1,20]}
 for(const [k,v] of Object.entries(value))check(Object.hasOwn(defaults,k),'Tham số preset không hợp lệ.')
 for(const [k,[min,max]] of Object.entries(range))check(typeof settings[k]==='number'&&settings[k]>=min&&settings[k]<=max,'Kiểm tra '+k)
 check(['Quick','Standard','Deep'].includes(settings.mode)&&['any','required','silent'].includes(settings.audio))
 check(Array.isArray(settings.checks)&&settings.checks.every(x=>checkKinds.includes(x)))
 check(settings.severity&&typeof settings.severity==='object'&&Object.entries(settings.severity).every(([k,v])=>/^[A-Z_]{2,60}$/.test(k)&&categories.includes(v)))
 check(settings.weights&&typeof settings.weights==='object'&&Object.entries(settings.weights).every(([k,v])=>groups.includes(k)&&typeof v==='number'&&v>=0&&v<=10))
 return {...settings,checks:[...new Set(settings.checks)],weights:{...defaults.weights,...settings.weights}}
}
export async function projectPreset(project){
 const row=await one('SELECT name,settings FROM quality_presets WHERE project=? AND active=1',project)
 return row?{name:row.name,settings:validateSettings(JSON.parse(row.settings))}:{name:'Cinematic',settings:presets.Cinematic}
}
const warn=(type,category,actual,expected,action,severity='WARNING',source='TECHNICAL')=>({type,category,actual,expected,action,severity,source,method:source==='TECHNICAL'?'Metadata và giải mã':'Đối chiếu dữ liệu sản xuất'})
const tech=(...a)=>warn(a[0],'TECHNICAL',...a.slice(1))
const stableRef=(a)=>({id:a.id,version:a.version,observed:a.observed,fields:{...a.fields,...a.over},image:a.image})
async function continuity(target,project){
 if(!target.take||!target.board)return {checked:[],issues:[],tag:null,references:[]}
 const d=await getBoard(project,target.board,target.version)
 const data=await load(project),v=data.scripts.find(s=>s.rev===d?.script)
 const i=d?.shots.findIndex(s=>s.id===target.shot)??-1
 if(!v||i<0)return {checked:[],issues:[warn('SOURCE_MISSING','METADATA',null,target.board,'Chọn bản storyboard hợp lệ.','ERROR','METADATA')],tag:null,references:[]}
 const shot=d.shots[i],previous=d.shots[i-1],p=await read(project)
 const row=await one('SELECT doc FROM video_versions WHERE project=? AND id=?',project,target.take)
 const video=row&&JSON.parse(row.doc)
 const neighbors=previous&&await one('SELECT id,doc FROM video_versions WHERE project=? AND board=? AND version=? AND shot=? AND selected=1 AND archived=0',project,target.board,target.version,previous.id)
 const neighbor=neighbors&&JSON.parse(neighbors.doc)
 const examined=new Set(shot.assets.map(a=>a.id))
 const differentScene=previous?.scene!==shot.scene
 const warnings=audit(d,data,v.script,p.studio?.script||v.script).filter(z=>z.id===shot.id)
 const issues=warnings.map(w=>warn('STORYBOARD_'+w.msg.split(' ')[0].toUpperCase().replace(/[^A-Z]/g,''),/hướng|trục|Vị trí|Khung nối/.test(w.msg)?'CINEMATIC':'METADATA',w.detail||w.msg,w.msg,
  'Kiểm tra storyboard, tham chiếu hoặc ghi nhận thay đổi có chủ đích.',w.level==='BLOCKING'?'ERROR':w.level,'METADATA'))
 if(previous&&!differentScene){
  for(const asset of shot.assets){
   const before=previous.assets.find(a=>a.id===asset.id)
   if(!before)continue
   const fields=[...new Set([...Object.keys(before.fields),...Object.keys(asset.fields),...Object.keys(before.over),...Object.keys(asset.over)])]
   const left=stableRef(before).fields,right=stableRef(asset).fields
   for(const k of fields)if(/mặt|tóc|dáng|trang phục|phụ kiện|trạng thái|chủ nhân|thời tiết|thời điểm|ánh sáng|bố cục|vị trí/i.test(k)&&left[k]&&right[k]&&left[k]!==right[k]){
    issues.push(warn(asset.type==='prop'?'PROP_STATE_CHANGE':asset.type==='environment'?'ENVIRONMENT_CHANGE':'CHARACTER_APPEARANCE_CHANGE','METADATA',
     {asset:asset.name,field:k,value:right[k]},left[k],'Đối chiếu metadata hoặc ghi nhận ngoại lệ hình ảnh.','WARNING','METADATA'))
   }
  }
 }
 if(video?.parentTake){
  const parent=await one('SELECT id,doc FROM video_versions WHERE project=? AND board=? AND version=? AND shot=? AND selected=1 AND archived=0',project,target.board,target.version,video.parentShot)
  if(parent?.id!==video.parentTake)issues.push(warn('DEPENDENCY_OUTDATED','CINEMATIC',parent?.id??null,video.parentTake,'Xem lại take phụ thuộc khi thay take nguồn.','ERROR','METADATA'))
 }
 if(previous&&!differentScene&&previous.camera?.size==='Extreme Wide Shot'&&shot.camera?.size==='Extreme Close-up'){
  issues.push(warn('SHOT_SIZE_JUMP','CINEMATIC',shot.camera.size,previous.camera.size,'Xem điểm nối và diễn tiến thị giác.','INFO','METADATA'))
 }
 const links=[...new Set([shot.first,shot.last,...shot.refs,...shot.assets.map(a=>a.image)].filter(x=>x&&x!=='layout'))]
 const refs=(await images(project)).filter(r=>links.includes(r.image))
 const pixels=refs.map(r=>({...r,ok:data.images.some(x=>x.id===r.image&&x.ok)}))
 const tag=hash({shot,previous:previous&&{scene:previous.scene,assets:previous.assets,camera:previous.camera,layout:previous.layout,time:previous.time,lighting:previous.lighting},
  currentAssets:data.items.filter(a=>examined.has(a.id)).map(stableRef),issues,
  refs:pixels.map(({image,sha,ok})=>[image,sha,ok]),neighbor:neighbors?.id,neighborSha:neighbor?.processed.sha})
 const compareVisual=!differentScene&&previous&&previous.time===shot.time&&previous.lighting===shot.lighting&&previous.weather===shot.weather
 return {checked:['metadata',...(previous?['cinematic']:[])],issues,tag,references:pixels,neighbor:compareVisual?neighbor?.last:null,expectedFirst:shot.first,expectedLast:shot.last}
}
export async function currentTag(target,project){return (await continuity(target,project)).tag}
const typeCheck={BLACK:'black',WHITE:'white',UNDEREXPOSURE:'exposure',OVEREXPOSURE:'exposure',BRIGHTNESS_JUMP:'exposure',FREEZE:'freeze',BLUR:'blur',
 COLOR_SHIFT:'color',SCENE_CUT:'motion',MOTION_JUMP:'motion',FLICKER:'flicker',FADE_CANDIDATE:'black'}
export async function analysisInput(project,target,preset,signal){
 const meta=preset.checks.includes('continuity')?await continuity(target,project):{tag:null,checked:[],issues:[],references:[]}
 const neighbors=preset.checks.includes('duplicate')?(await one(`SELECT max(rowid) position FROM quality_items WHERE project=? AND state='COMPLETED'
  AND report IS NOT NULL AND json_extract(target,'$.file') IS NOT ?`,project,target.file))?.position:null
 const exists=fileOK(target.file)
 const sha=exists?await sha256(target.file):null
 signal?.throwIfAborted()
 return {sha,meta,fingerprint:sha&&hash({sha,version:detectorVersion,target,preset,metadata:meta.tag,neighbors})}
}
export async function analyze(project,target,preset,input,signal,progress){
 const ctx=input.meta
 const issues=[...ctx.issues],checks=['file','decode','integrity']
 const coverage={technical:checks,visual:[],temporal:[],metadata:ctx.checked.includes('metadata')?['assets','references','locked fields']:[],
  cinematic:ctx.checked.includes('cinematic')?['camera','shot dependency']:[],prompt:[],human:[]}
 const report={detectorVersion,meta:null,metrics:null,coverage,tag:ctx.tag,sha:input.sha}
 if(!input.sha){
  issues.push(tech('MISSING_MEDIA',null,'Video khả dụng','Chọn take hoặc nhập video.','CRITICAL'))
  return {report,issues}
 }
 let media
 try{media=await inspectMedia(target.file,signal)}catch(error){
  signal?.throwIfAborted()
  issues.push(tech('DECODE_ERROR',null,'Giải mã thành công','Thay tệp hỏng hoặc dùng take khác.','CRITICAL'))
  return {report,issues}
 }
 report.meta=media
 if(target.sha&&media.sha!==target.sha)issues.push(tech('HASH_MISMATCH',media.sha,target.sha,'Đối chiếu tệp gốc.','CRITICAL'))
 if(media.sha!==input.sha)issues.push(tech('HASH_CHANGED',media.sha,input.sha,'Video thay đổi trong quá trình phân tích.','CRITICAL'))
 const expected={...target.expected}
 if(preset.expectedFPS)expected.fps=preset.expectedFPS
 if(expected.fps){checks.push('fps');if(Math.abs(media.fps-expected.fps)>.05)issues.push(tech('FPS_MISMATCH',media.fps,expected.fps,'Chuẩn hóa FPS.','ERROR'))}
 if(expected.frames){checks.push('frame count');if(media.frames!==expected.frames)issues.push(tech('FRAME_COUNT',media.frames,expected.frames,'Kiểm tra trim và thời lượng shot.','ERROR'))}
 if(expected.seconds){checks.push('duration');if(Math.abs(media.duration-expected.seconds)>preset.tolerance)issues.push(tech('DURATION_MISMATCH',media.duration,expected.seconds,'Kiểm tra thời lượng dự kiến.','ERROR'))}
 checks.push('resolution')
 if(media.width<(expected.minWidth??preset.minWidth)||media.height<(expected.minHeight??preset.minHeight)||expected.width&&media.width!==expected.width||expected.height&&media.height!==expected.height){
  issues.push(tech('RESOLUTION_MISMATCH',[media.width,media.height],[expected.width??preset.minWidth,expected.height??preset.minHeight],'Xem bản nguồn hoặc chuẩn hóa kích thước.','ERROR'))
 }
 if(expected.ratio){
  checks.push('display ratio')
  const [h1,h2]=expected.ratio.split(':').map(Number),[a,b]=String(media.dar??media.width+':'+media.height).split(':').map(Number)
  if(Math.abs(a/b-h1/h2)>.025)issues.push(tech('ASPECT_RATIO',a/b,h1/h2,'Chọn crop hoặc pad.','WARNING'))
 }
 if(preset.audio==='required'){
  checks.push('audio');if(!media.audio)issues.push(tech('AUDIO_MISSING',null,'Luồng âm thanh','Nhập nguồn có âm thanh.','ERROR'))
 }
 if(preset.audio==='silent')checks.push('audio optional')
 if(media.rotation)issues.push(tech('ROTATION',media.rotation,0,'Kiểm tra hướng hiển thị.','INFO'))
 progress(.12)
 const visual=await visualScan(target.file,media,preset,signal,x=>progress(.12+x*.82))
 report.metrics=visual.metrics
 report.frames=visual.frames
 report.fingerprint=visual.fingerprint
 report.sampleMs=visual.elapsedMs
 report.samplesPerSecond=visual.samplesPerSecond
 report.first=visual.first;report.last=visual.last
 checks.push('timestamps')
 if(visual.metrics.vfrIndicator||media.timingUncertain)issues.push(tech('VFR_INDICATOR',true,'Timestamp đều nếu yêu cầu CFR','Kiểm tra video VFR hoặc chuẩn hóa FPS.'))
 if(visual.metrics.nonMonotonic)issues.push(tech('INVALID_TIMESTAMPS',true,false,'Đối chiếu thứ tự timestamp.','ERROR'))
 coverage.visual.push(...preset.checks.filter(k=>['black','white','exposure','blur','color'].includes(k)))
 coverage.temporal.push(...preset.checks.filter(k=>['freeze','motion','flicker'].includes(k)))
 issues.push(...visual.issues.filter(x=>preset.checks.includes(typeCheck[x.type])))
 if(ctx.references.length&&preset.checks.includes('color')){
  for(const ref of ctx.references.filter(x=>x.ok).slice(0,4)){
   const frame=ref.image===ctx.expectedLast?visual.last:visual.first
   const still=await referenceFeatures(ref.path,signal)
   const metric=colorDistance(frame,still)
   if(metric>=preset.color)issues.push(visualIssue('REFERENCE_COLOR_SHIFT',{reference:ref.image,distance:metric},preset.color,frame,frame,'So sánh màu với ảnh chuẩn và phong cách.','INFO'))
  }
  coverage.visual.push('reference comparison')
 }
 if(ctx.neighbor&&fileOK(ctx.neighbor)&&preset.checks.includes('color')){
  const prev=await referenceFeatures(ctx.neighbor,signal),distance=colorDistance(prev,visual.first)
  if(distance>=preset.color)issues.push(visualIssue('NEIGHBOR_COLOR_SHIFT',distance,preset.color,visual.first,visual.first,'So sánh khung trước và sau.','WARNING'))
  coverage.cinematic.push('adjacent frames')
 }
 if(preset.checks.includes('duplicate')){
  const peers=await all("SELECT id,report,target FROM quality_items WHERE project=? AND state='COMPLETED' AND report IS NOT NULL ORDER BY updated DESC LIMIT 50",project)
  const parsed=peers.map(p=>({p,r:JSON.parse(p.report),t:JSON.parse(p.target)})).filter(x=>x.t.file!==target.file&&x.r.sha&&x.r.meta)
  if(parsed.length)coverage.temporal.push('multi-frame duplicate')
  const exact=parsed.find(x=>x.r.sha===report.sha)
  if(exact)issues.push(warn('EXACT_DUPLICATE','TEMPORAL',exact.p.id,'SHA-256 khác','Xác nhận tái sử dụng có chủ đích.','WARNING','LOCAL'))
  else {
   for(const x of parsed){
    if(Math.abs(x.r.meta.seconds-media.seconds)>.15)continue
    const distance=multiFrameDistance(visual.fingerprint,x.r.fingerprint)
    if(distance!==null&&distance<=preset.near){
     issues.push(warn('NEAR_DUPLICATE','TEMPORAL',{item:x.p.id,distance},preset.near,'So sánh nhiều khung và xác nhận chủ đích.','WARNING','LOCAL'));break
    }
   }
  }
 }
 return {report,issues}
}
export function scores(report,findings,preset,approval){
 const coverage={...report?.coverage}
 if(['APPROVED','APPROVED_WITH_EXCEPTIONS','REJECTED','CHANGES_REQUESTED'].includes(approval))coverage.human=['manual disposition']
 const points={CRITICAL:55,ERROR:28,WARNING:10,INFO:0},output={}
 let sum=0,weights=0,checked=0
 for(const group of groups){
  const count=coverage[group]?.length||0
  const findingsHere=findings.filter(x=>{
   const category=['FREEZE','FLICKER','MOTION_JUMP','SCENE_CUT'].includes(x.issue.type)?'temporal':x.issue.category.toLowerCase()
   return x.issue.source!=='MOCK'&&category===group
  })
  const penalty=findingsHere.filter(x=>!['ACCEPTED','IGNORED','FIXED','OUTDATED'].includes(x.status)).map(x=>({type:x.issue.type,points:points[x.issue.severity]}))
  const value=!count?null:group==='human'?(['APPROVED','APPROVED_WITH_EXCEPTIONS'].includes(approval)?100:0):Math.max(0,100-penalty.reduce((n,x)=>n+x.points,0))
  if(value!==null){sum+=value*preset.weights[group];weights+=preset.weights[group];checked+=count}
  output[group]={value,count,penalty,state:count?'Đã kiểm tra':group==='prompt'?'Chưa có model hỗ trợ':'Chưa kiểm tra'}
 }
 return {groups:output,overall:weights?Math.round(sum/weights):null,coverage:{checked,groupsChecked:Object.values(output).filter(x=>x.count).length,groupsUnavailable:groups.length-Object.values(output).filter(x=>x.count).length}}
}

