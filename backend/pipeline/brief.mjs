import {check} from '../errors.mjs'
import {normalizeOutput} from '../../shared/export-profile.mjs'
import {modes,reviewStages,stageKeys} from '../../shared/pipeline.mjs'

const strings={
 general:{title:160,idea:2000,goal:500,genre:120,topic:200,audience:160,platform:120,language:32},
 content:{summary:2000,message:500,storytelling:300,structure:400,humor:100,emotion:100,pacing:16,dialogueStyle:300,required:1000,avoid:1000},
 visual:{style:200,kind:80,palette:160,lighting:300,camera:300,cameraMotion:300,characterMotion:300,environment:500},
 audio:{voice:100,voiceLanguage:20,music:300,sfx:300,ambient:300}
}
export const isUuid=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value)
const object=value=>value&&typeof value==='object'&&!Array.isArray(value)
function text(value,limit){
 check(typeof value==='string'&&value.length<=limit&&!/(?:sk-[\w-]{6,}|Bearer\s+\S+|-----BEGIN [A-Z ]*PRIVATE KEY-----)/i.test(value),'Văn bản vượt giới hạn hoặc chứa dữ liệu giống khóa.')
 return value.trim()
}
function num(value,min,max,integer=false){
 check(Number.isFinite(value)&&value>=min&&value<=max&&(!integer||Number.isInteger(value)),'Giá trị số ngoài giới hạn.')
 return value
}
const pick=(value,choices)=>{check(choices.includes(value),'Lựa chọn không hợp lệ.');return value}
const boolean=value=>{check(typeof value==='boolean','Giá trị logic không hợp lệ.');return value}
const ref=value=>{check(value===null||isUuid(value),'Tham chiếu không hợp lệ.');return value}
const list=(values,validator,max)=>{
 check(Array.isArray(values)&&values.length<=max,'Danh sách ngoài giới hạn.')
 return [...new Set(values.map(validator))]
}
const fixed=(group,raw,fallback)=>Object.fromEntries(Object.entries(strings[group]).map(([key,limit])=>[key,text(raw[key]??fallback[key]??'',limit)]))
export function productionBrief(value={}){
 check(object(value),'Brief không hợp lệ.')
 for(const key of ['general','content','visual','audio','output','limits'])check(value[key]===undefined||object(value[key]),'Sai cấu trúc '+key)
 const {general:g={},content:c={},visual:v={},audio:a={},output:o={},limits:l={}}=value
 const output=o.profile==null?null:normalizeOutput(o.profile)
 check(o.profile==null||output,'Profile MP4 không hợp lệ.')
 const brief={
  version:1,general:{...fixed('general',g,{language:'Tiếng Việt'}),duration:num(g.duration??12,1,7200)},
  content:{...fixed('content',c,{pacing:'Normal'}),shotSeconds:num(c.shotSeconds??4,1,30),
   pacing:pick(c.pacing??'Normal',['Slow','Normal','Fast','Dynamic','Custom']),characters:num(c.characters??-1,-1,100,true)},
  visual:{...fixed('visual',v,{}),references:list(v.references??[],x=>{check(isUuid(x));return x},100)},
  audio:{...fixed('audio',a,{voiceLanguage:'vi'}),dialogue:pick(a.dialogue??'auto',['auto','yes','no']),
   narration:pick(a.narration??'yes',['auto','yes','no']),voiceMode:pick(a.voiceMode??'none',['none','mock','local']),
   subtitles:boolean(a.subtitles??true),musicAsset:ref(a.musicAsset??null),targetLufs:num(a.targetLufs??-16,-30,-8),
   requireAudio:boolean(a.requireAudio??false)},
  output:{ratio:pick(o.ratio??'16:9',['16:9','9:16','1:1']),fps:pick(o.fps??24,[24,25,30,50,60]),
   height:num(o.height??360,144,1080,true),profile:output,burnSubtitles:boolean(o.burnSubtitles??true)},
  limits:{budget:num(l.budget??0,0,100000),retries:num(l.retries??1,0,3,true),maxRegenerations:num(l.maxRegenerations??3,0,10,true),
   concurrency:num(l.concurrency??1,1,6,true),timeoutSeconds:num(l.timeoutSeconds??1800,30,14400,true),
   allowDraft:boolean(l.allowDraft??false),autoRepair:boolean(l.autoRepair??false)}
 }
 check(brief.output.height%2===0,'Chiều cao phải là số chẵn.')
 return brief
}
export function parseBrief(prompt){
 const raw=text(prompt,2000)
 const duration=raw.match(/(\d{1,4}(?:[.,]\d+)?)\s*(phút|minutes?|giây|seconds?)/iu)
 const count=raw.match(/(\d{1,2})\s*(?:nhân vật|characters?)/iu)
 const ratio=raw.match(/\b(?:16:9|9:16|1:1)\b/)?.[0]
 const fps=Number(raw.match(/\b(24|25|30|50|60)\s*fps\b/i)?.[1])||undefined
 const kind=raw.match(/\b(?:2D|3D|realistic)\b/i)?.[0]
 const platform=raw.match(/YouTube Shorts|TikTok|Facebook Reels|YouTube/i)?.[0]
 const genre=raw.match(/hoạt hình|phim ngắn|hài hước|giáo dục|quảng cáo|tài liệu|âm nhạc/iu)?.[0]
 const noDialogue=/không (?:có )?lời thoại|no dialog/iu.test(raw)
 const dialogue=noDialogue?'no':/lời thoại|dialogue/iu.test(raw)?'yes':'auto'
 return {parser:'RULES',brief:productionBrief({
  general:{title:raw.split(/[,.\n]/)[0].slice(0,120),idea:raw,genre,platform,
   duration:duration?Number(duration[1].replace(',','.'))*(/phút|minute/iu.test(duration[2])?60:1):undefined},
  content:{characters:count?Number(count[1]):-1},visual:{kind},audio:{dialogue,narration:noDialogue?'no':'yes'},
  output:{ratio:ratio??(platform&&/shorts|tiktok|reels/i.test(platform)?'9:16':undefined),fps,
   height:/full\s*hd|1080p/i.test(raw)?1080:undefined}
 })}
}
export function configuration(b){
 const brief=productionBrief(b.brief)
 const provider=pick(b.provider??'local',['local','mock','cloud'])
 const mode=pick(b.mode??'SEMI_AUTO',modes)
 const approvals=list(b.approvals??(mode==='SEMI_AUTO'?['SCRIPT_REVIEW','STORYBOARD_GENERATION']:[]),x=>pick(x,reviewStages),reviewStages.length)
 const input=b.input??{}
 check(object(input),'Tham chiếu đầu vào không hợp lệ.')
 const version=x=>x==null?null:num(x,1,1e9,true)
 return {brief,provider,mode,approvals,startAt:pick(b.startAt??'BRIEF_VALIDATION',stageKeys),
  input:{scriptRev:version(input.scriptRev),board:ref(input.board??null),boardVersion:version(input.boardVersion),
   sequence:ref(input.sequence??null),sequenceRevision:version(input.sequenceRevision),
   importedScript:input.importedScript??null,sourceText:text(input.sourceText??'',18000),
   videos:list(input.videos??[],x=>{check(isUuid(x),'ID media không hợp lệ.');return x},500)}}
}
export function estimateBrief(brief,provider,input={}){
 const {duration}=brief.general,shots=Math.ceil(duration/brief.content.shotSeconds),o=brief.output
 const scenes=input.importedScript?.scenes?.length??(input.sourceText?input.sourceText.split(/\r?\n/).filter(x=>x.trim()).length:null)??(provider==='mock'&&!input.board&&!input.scriptRev&&!input.sequence?Math.min(500,Math.max(1,Math.round(duration/brief.content.shotSeconds))):null)
 const generated=input.sequence?0:input.videos?.length??0
 const target=input.sequence?0:Math.max(0,shots-generated)
 return {scenes,shots:input.sequence?null:shots,duration,generationSeconds:input.sequence||generated?0:duration,images:0,videos:target,
  aiRequests:provider==='cloud'?null:0,estimatedCost:provider==='cloud'?null:0,diskBytes:o.profile?.control==='bitrate'?Math.ceil(duration*(o.profile.value*1e6+192000)/8):null}
}
