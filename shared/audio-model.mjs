export const rate=48000
export const roles=Object.freeze({original:'Âm gốc',dialogue:'Thoại',narration:'Lời dẫn',dubbing:'Lồng tiếng',music:'Nhạc',sfx:'Hiệu ứng',ambient:'Môi trường'})
export const voiceRoles=['dialogue','narration','dubbing']
export const dbGain=db=>10**(db/20)
export const ratioOf=doc=>doc.fpsRatio||[doc.fps,1]
export const fpsLabel=doc=>ratioOf(doc).join('/')
export const secondsAt=(doc,frame)=>{const [num,den]=ratioOf(doc);return frame*den/num}
export function unitsAt(doc,frame,units=rate){
 const [num,den]=ratioOf(doc),n=BigInt(num),f=BigInt(frame)*BigInt(den)*BigInt(units)
 if(f<0)return -Number((-2n*f+n)/(2n*n))
 return Number((2n*f+n)/(2n*n))
}
export function ceilFrame(doc,samples,units=rate){
 if(!Number.isFinite(samples)||samples<0)return null
 return Math.ceil(samples/units/secondsAt(doc,1)-1e-9)
}
export function floorFrame(doc,samples,units=rate){
 if(!Number.isFinite(samples)||samples<0)return null
 return Math.floor(samples/units/secondsAt(doc,1)+1e-9)
}
export const textStamp=text=>{
 let x=2166136261
 for(const c of text)x=Math.imul(x^c.codePointAt(0),16777619)
 return (x>>>0).toString(16)
}
export const baseMix={gainDb:0,ceilingDb:-1.5,normalize:false,target:-16,duck:false,duckDb:-12,attackMs:120,releaseMs:340}
export const defaultMixer={gainDb:0,pan:0,solo:false}
export const mixerOf=t=>({...defaultMixer,...t.mixer,role:t.mixer?.role||(t.kind==='video'?'original':'ambient')})
export const clipMix=c=>({gainDb:0,pan:0,speed:1,loop:false,anchor:'time',picture:null,automation:[],...c.mix})
const bound=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b
const integer=(x,a,b)=>Number.isInteger(x)&&bound(x,a,b)
const uid=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x)
const small=(x,n)=>typeof x==='string'&&x.length<=n
const bool=x=>typeof x==='boolean'
function check(ok,msg){if(!ok)throw Error(msg)}
export const rateChoices=[[24,1],[25,1],[30,1],[50,1],[60,1],[24000,1001],[30000,1001],[60000,1001]]
export function verifyAudioDocument(doc){
 if(doc.fpsRatio){
  const r=doc.fpsRatio
  check(Array.isArray(r)&&r.length===2&&integer(r[0],1,120000)&&integer(r[1],1,1001)&&Math.abs(doc.fps-r[0]/r[1])<1e-8,'FPS phân số không hợp lệ.')
 }
 if(doc.master){
  const m={...baseMix,...doc.master}
  check(bound(m.gainDb,-60,18)&&bound(m.ceilingDb,-12,0)&&bound(m.target,-30,-8)&&bool(m.normalize)&&bool(m.duck)&&
   bound(m.duckDb,-36,-1)&&integer(m.attackMs,5,3000)&&integer(m.releaseMs,5,5000),'Thiết lập master không hợp lệ.')
 }
 if(doc.subtitle){
  const a=doc.subtitle
  check(['small','normal','large'].includes(a.size)&&['bottom','top'].includes(a.position)&&integer(a.safe,4,20)&&(!a.language||small(a.language,16)&&/^[a-zA-Z0-9-]+$/.test(a.language)),'Định dạng phụ đề không hợp lệ.')
 }
 for(const t of doc.tracks){
  if(t.language)check(small(t.language,16)&&/^[a-zA-Z0-9-]+$/.test(t.language),'Mã ngôn ngữ không hợp lệ.')
  if(t.mixer){
   const m=mixerOf(t)
   check(t.kind!=='subtitle'&&Object.hasOwn(roles,m.role)&&bound(m.gainDb,-60,18)&&bound(m.pan,-1,1)&&bool(m.solo),'Thông số track âm thanh không hợp lệ.')
  }
  for(const c of t.clips){
   if(c.mix){
    const m=clipMix(c)
    check(bound(m.gainDb,-60,18)&&bound(m.pan,-1,1)&&bound(m.speed,.75,1.35)&&bool(m.loop)&&
     ['time','picture'].includes(m.anchor)&&(m.anchor==='time'?m.picture===null:uid(m.picture))&&Array.isArray(m.automation)&&m.automation.length<=32,'Thông số clip âm thanh không hợp lệ.')
    if(c.kind!=='audio')check(m.speed===1&&!m.loop,'Tốc độ và loop chỉ áp dụng cho clip âm thanh.')
    if(m.anchor==='picture')check(doc.tracks.some(t=>t.kind==='video'&&t.clips.some(x=>x.id===m.picture)),'Liên kết hình của clip không hợp lệ.')
    let p=-1
    for(const k of m.automation){
     check(integer(k.frame,0,c.length-1)&&k.frame>p&&bound(k.db,-60,18),'Keyframe âm lượng phải tăng dần trong clip.')
     p=k.frame
    }
   }
   if(c.cue!==undefined)check(uid(c.cue)&&['audio','subtitle'].includes(c.kind),'ID liên kết thoại không hợp lệ.')
   if(c.cueStamp!==undefined)check(small(c.cueStamp,24),'Dấu văn bản không hợp lệ.')
  }
 }
 const list=doc.voiceCues??[]
 check(Array.isArray(list)&&list.length<=500,'Tối đa 500 câu thoại.')
 const seen=new Set()
 for(const c of list){
  const max=Math.round(7200*doc.fps)
  check(uid(c.id)&&!seen.has(c.id)&&small(c.text,1600)&&small(c.caption,1200)&&small(c.speaker,100)&&small(c.notes,500)&&small(c.emotion,100)&&small(c.lang,16)&&
   small(c.voice,100)&&integer(c.pauseMs,0,30000)&&small(c.stamp,100)&&voiceRoles.includes(c.role)&&
   ['manual','estimated','model'].includes(c.timing)&&integer(c.frame,0,max)&&integer(c.frames,1,max)&&c.frame+c.frames<=max&&
   (c.shot===null||small(c.shot,100))&&(c.picture===null||uid(c.picture))&&Array.isArray(c.takes)&&c.takes.length<=50,'Dữ liệu câu thoại không hợp lệ.')
  seen.add(c.id)
  const available=new Set()
  for(const t of c.takes){
   check(uid(t.id)&&!available.has(t.id)&&uid(t.media)&&small(t.label,120)&&['recorded','imported','local','mock'].includes(t.source)&&
    small(t.stamp,24)&&['draft','reviewed','approved','rejected'].includes(t.approval)&&bool(t.locked)&&integer(t.in,0,1000000)&&
    integer(t.frames,1,1000000)&&small(t.created,40),'Dữ liệu take giọng không hợp lệ.')
   available.add(t.id)
  }
  check(c.take===null||available.has(c.take),'Take được chọn không thuộc câu thoại.')
 }
 for(const t of doc.tracks)for(const c of t.clips)if(c.cue!==undefined)check(seen.has(c.cue),'Clip tham chiếu câu thoại bị thiếu.')
}
export function cueFields(value={}){
 return {id:crypto.randomUUID(),text:'',caption:'',speaker:'Lời dẫn',notes:'',emotion:'',lang:'vi',voice:'',pauseMs:0,stamp:'',
  role:'narration',timing:'manual',frame:0,frames:72,shot:null,picture:null,takes:[],take:null,...value}
}
export function sourceDemand(c,doc){
 const m=clipMix(c)
 return m.loop?null:unitsAt(doc,c.trim)+Math.round((unitsAt(doc,c.start+c.length)-unitsAt(doc,c.start))*m.speed)
}
export function mergeRegions(ranges){
 const out=[]
 for(const r of [...ranges].sort((a,b)=>a.start-b.start)){
  const last=out.at(-1)
  if(last&&r.start<=last.end)last.end=Math.max(last.end,r.end)
  else out.push({...r})
 }
 return out
}
export function audioPlan(doc,sourceMap){
 const audibleTracks=doc.tracks.filter(t=>!t.hidden&&!t.muted&&t.kind!=='subtitle')
 const solo=audibleTracks.some(t=>mixerOf(t).solo)
 const master={...baseMix,...doc.master}
 const result=[]
 for(const t of audibleTracks){
  const track=mixerOf(t)
  if(solo&&!track.solo)continue
  const clips=[...t.clips].sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id))
  for(const [i,c] of clips.entries()){
   const asset=sourceMap.get(c.source),mix=clipMix(c)
   if(!asset?.audio||c.muted||c.volume===0)continue
   const start=unitsAt(doc,c.start),end=unitsAt(doc,c.start+c.length),sourceStart=unitsAt(doc,c.trim)
   const fadeIn=unitsAt(doc,c.start+Math.max(c.fadeIn,c.transition))-start
   const fadeOut=end-unitsAt(doc,c.start+c.length-Math.max(c.fadeOut,clips[i+1]?.transition||0))
   result.push({id:c.id,track:t.id,source:c.source,role:track.role,start,end,sourceStart,sourceEnd:sourceStart+Math.round((end-start)*mix.speed),
    volume:c.volume*dbGain(track.gainDb+mix.gainDb),pan:Math.max(-1,Math.min(1,track.pan+mix.pan)),speed:mix.speed,loop:mix.loop,
    fadeIn,fadeOut,picture:mix.picture,anchor:mix.anchor,automation:mix.automation.map(k=>({sample:unitsAt(doc,c.start+k.frame)-start,db:k.db}))})
  }
 }
 const clean=result.filter(c=>!result.some(other=>other.picture===c.id&&sourceMap.get(other.source)?.originalSource===c.source))
 const regions=mergeRegions(clean.filter(x=>voiceRoles.includes(x.role)&&x.volume>.001).map(x=>({start:x.start,end:x.end})))
 return {rate,master,clips:clean,regions}
}
export function envelopeValue(points,sample){
 if(!points.length)return 1
 const next=points.findIndex(p=>p.sample>sample)
 if(next===0)return dbGain(points[0].db)
 if(next<0)return dbGain(points.at(-1).db)
 const a=points[next-1],b=points[next],r=(sample-a.sample)/(b.sample-a.sample)
 return dbGain(a.db+(b.db-a.db)*r)
}
export function duckValue(plan,sample){
 if(!plan.master.duck||!plan.regions.length)return 1
 const attack=rate*plan.master.attackMs/1000,release=rate*plan.master.releaseMs/1000
 let depth=0
 for(const x of plan.regions){
  if(sample<x.start)depth=Math.max(depth,1-(x.start-sample)/attack)
  else if(sample<x.end)depth=1
  else depth=Math.max(depth,1-(sample-x.end)/release)
 }
 return 1-(1-dbGain(plan.master.duckDb))*depth
}
export function moveLinked(doc,picture,delta){
 if(!delta)return
 for(const t of doc.tracks)for(const c of t.clips)if(c.mix?.anchor==='picture'&&c.mix.picture===picture){
  check(!t.locked,'Clip bám hình nằm trên track khóa.')
  c.start+=delta
 }
 for(const cue of doc.voiceCues||[])if(cue.picture===picture)cue.frame+=delta
}
export function splitLinked(doc,picture,newPicture,cut){
 for(const t of doc.tracks)for(const c of t.clips)if(c.mix?.anchor==='picture'&&c.mix.picture===picture&&c.start>=cut){
  check(!t.locked,'Clip bám hình nằm trên track khóa.')
  c.mix.picture=newPicture
 }
 for(const cue of doc.voiceCues||[])if(cue.picture===picture&&cue.frame>=cut)cue.picture=newPicture
}
export function unlinkPicture(doc,picture){
 for(const t of doc.tracks)for(const c of t.clips)if(c.mix?.anchor==='picture'&&c.mix.picture===picture){
  check(!t.locked,'Clip bám hình nằm trên track khóa.')
  c.mix={...c.mix,anchor:'time',picture:null}
 }
 for(const cue of doc.voiceCues||[])if(cue.picture===picture)cue.picture=null
}
