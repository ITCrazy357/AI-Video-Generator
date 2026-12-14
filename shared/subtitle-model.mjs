import {unitsAt,textStamp} from './audio-model.mjs'
const line=(a)=>String(a).padStart(2,'0')
export function subtitleTime(doc,frame,separator=','){
 const ms=unitsAt(doc,frame,1000),s=Math.floor(ms/1000)
 return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(line).join(':')+separator+String(ms%1000).padStart(3,'0')
}
function msAt(value){
 const m=/^(?:(\d{1,2}):)?(\d{2}):(\d{2})[.,](\d{3})$/.exec(value.trim())
 if(!m||+m[2]>=60||+m[3]>=60)throw Error('Mốc phụ đề không hợp lệ: '+value)
 return (((+(m[1]||0))*60+ +m[2])*60+ +m[3])*1000+ +m[4]
}
export function parseCues(input,doc,format='srt'){
 if(typeof input!=='string'||input.length>600000)throw Error('Văn bản phụ đề vượt giới hạn.')
 const normalized=input.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n').trim()
 const blocks=normalized.split(/\n[ \t]*\n/)
 if(format==='vtt'){
  if(!/^WEBVTT(?:\s|$)/.test(blocks.shift()||''))throw Error('Thiếu tiêu đề WEBVTT.')
 }
 const result=[]
 for(const block of blocks){
  if(!block.trim()||format==='vtt'&&/^(NOTE|STYLE|REGION)(?:\s|$)/.test(block))continue
  const rows=block.split('\n'),i=rows.findIndex(x=>x.includes('-->'))
  if(i<0||i>1)throw Error('Không tìm thấy mốc vào/ra của cue.')
  const [a,b]=rows[i].split(/\s*-->\s*/)
  const start=Math.round(msAt(a)*doc.fps/1000),end=Math.round(msAt(b.split(/\s+/)[0])*doc.fps/1000)
  const text=rows.slice(i+1).join('\n').trim()
  if(end<=start||!text||text.length>1200)throw Error('Cue trống, quá dài hoặc có mốc đảo chiều.')
  result.push({start,length:end-start,text,label:text.slice(0,100)})
  if(result.length>500)throw Error('Tối đa 500 cue.')
 }
 return result
}
export function subtitleTracks(doc,language){
 return doc.tracks.filter(t=>t.kind==='subtitle'&&!t.hidden&&(!language||t.language===language))
}
export function exportSubtitles(doc,format='srt',language){
 const cues=subtitleTracks(doc,language).flatMap(t=>t.clips).sort((a,b)=>a.start-b.start)
 const sep=format==='vtt'?'.':','
 const content=cues.map((c,i)=>[i+1,subtitleTime(doc,c.start,sep)+' --> '+subtitleTime(doc,c.start+c.length,sep),c.text.replace(/\r/g,'')].join('\n')).join('\n\n')
 return (format==='vtt'?'WEBVTT\n\n':'')+content+'\n'
}
export function subtitleWarnings(doc,pictureEnd){
 const notes=[],cues=new Map((doc.voiceCues||[]).map(c=>[c.id,c]))
 for(const t of subtitleTracks(doc)){
  let previous
  for(const c of [...t.clips].sort((a,b)=>a.start-b.start)){
   const end=c.start+c.length,textLength=[...c.text].length
   const check=(type,description)=>notes.push({id:c.id,track:t.id,type,description})
   if(c.start<0||c.length<=0)check('INVALID_RANGE','Mốc phụ đề âm hoặc đảo chiều.')
   if(pictureEnd&&end>pictureEnd)check('OUTSIDE_PICTURE','Cue vượt đoạn hình cuối.')
   if(previous&&previous.start+previous.length>c.start)check('OVERLAP','Cue chồng trong cùng track.')
   if(textLength/(c.length/doc.fps)>20||c.text.split('\n').some(line=>[...line].length>45))check('READING_SPEED','Cue quá dài hoặc cần chia dòng.')
   if(c.cue&&c.cueStamp!==textStamp(cues.get(c.cue)?.text||''))check('TEXT_CHANGED','Lời đọc đã đổi; giữ nguyên phụ đề và đối chiếu lại.')
   if(!previous||end>previous.start+previous.length)previous=c
  }
 }
 return notes
}
