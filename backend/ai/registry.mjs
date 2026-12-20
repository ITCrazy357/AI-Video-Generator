export const catalogVersion='2026-12-20.2'
export const tasks=Object.freeze({
 idea:['text','ideas','Ý tưởng'], script:['text','screenplay','Kịch bản'], analysis:['text','review','Phân tích kịch bản'],
 rewrite:['text','revision','Sửa kịch bản'], dialogue:['text','dialogue','Lời thoại'], direction:['text','direction','Định hướng'],
 outline:['text','outline','Dàn ý'], continuity:['text','continuity','Tính liên tục'],
 storyboard:['text','shots','Chỉ dẫn storyboard'], visualPrompt:['text','visualText','Prompt hình ảnh'],
 motionPrompt:['text','motionText','Prompt chuyển động'], character:['image','textToImage','Ảnh nhân vật'],
 characterText:['text','characters','Hồ sơ nhân vật'], environmentText:['text','environments','Hồ sơ bối cảnh'],
 shotText:['text','shots','Đề xuất cú máy'], chapterText:['text','chapter','Viết chương'],
 environment:['image','textToImage','Ảnh bối cảnh'], storyboardImage:['image','textToImage','Ảnh storyboard'],
 video:['video','generate','Tạo video'], speech:['audio','speech','Tổng hợp giọng nói'],
 transcribe:['audio','transcribe','Chép lời'], backgroundMusic:['music','music','Nhạc nền'],
 soundEffects:['sfx','ambient','Hiệu ứng và âm thanh nền'], vision:['vision','inspect','Kiểm tra hình ảnh'],
 lipSync:['lip-sync','sync','Đồng bộ khẩu hình']
})

const provider=(id,name,mode,type,docs,adapter=null)=>({id,name,mode,type,docs,adapter})
export const providers=[
 provider('mock','Mock','MOCK','fixture',null,'mock'),
 provider('local','FFmpeg','LOCAL','local',null,'local-media'),
 provider('openai','OpenAI','CLOUD','direct','https://developers.openai.com/api/docs/overview','openai'),
 provider('kling','Kling AI','CLOUD','direct','https://kling.ai/document-api/apiReference/model/imageToVideo','kling')
]
const mockText=['ideas','direction','outline','screenplay','dialogue','continuity','review','revision','director','enhance','characters','environments','shots','chapter','visualText','motionText']
const cloudText=mockText
// Keep the existing OpenAI price snapshot and operation identities across the video change.
const pricing=(reference,rates)=>({source:'PUBLIC_DOCS',version:'2026-12-20.1',reference,units:Object.keys(rates),rates:Object.entries(rates).map(([unit,amount])=>({unit,amount,per:1}))})
const model=(providerId,providerModelId,name,category,capabilities,attributes={})=>{
 const source=providers.find(row=>row.id===providerId)
 const mode=source.mode
 return {
  id:providerId+':'+providerModelId,providerId,providerModelId,upstream:providerId,name,category,capabilities,mode,
  availability:mode==='CLOUD'?'UNVERIFIED':'AVAILABLE',verification:mode==='MOCK'?'FIXTURE':mode==='LOCAL'?'LOCAL_IMPLEMENTATION':'PUBLIC_DOCS',
  accountAccess:mode==='CLOUD'?'NOT_CONFIGURED':null,docs:source.docs,price:null,limits:{},...attributes
 }
}
export const models=[
 model('mock','fixture-v1','Biên kịch Mock','text',mockText,{outputs:['json'],structured:true}),
 model('mock','canvas','Ảnh Canvas Mock','image',['textToImage'],{outputs:['image']}),
 model('mock','fixture-v1','Clip FFmpeg Mock','video',['generate','poll'],{id:'mock:shot-fixture-v1',outputs:['video'],async:true}),
 model('mock','tone','Giọng thử Mock','audio',['speech'],{outputs:['audio']}),
 model('mock','heuristic','Vision Mock','vision',['inspect'],{outputs:['json']}),
 model('local','ffmpeg','FFmpeg cục bộ','video',['normalize'],{outputs:['video']}),
 model('openai','gpt-6.1-terra','GPT-6.1 Terra','text',cloudText,{structured:true,limits:{context:1050000,maxOutput:128000},
  price:pricing('https://developers.openai.com/api/docs/models/gpt-6.1-terra',{inputToken:1250,outputToken:5000,cachedToken:50})}),
 model('openai','gpt-image-2.6-flare','GPT-Image-2.6 Flare','image',['textToImage','imageToImage'],{limits:{references:true},
  price:pricing('https://developers.openai.com/api/docs/models/gpt-image-2.6-flare',{inputToken:5000,imageInputToken:8000,outputToken:30000})}),
 model('kling','kling-3.0','Kling 3.0 · Ảnh thành video','video',['generate','poll'],{async:true,inputs:['text','image'],outputs:['video'],
  limits:{references:true,aspects:['9:16','16:9'],durations:Array.from({length:13},(_,i)=>i+3),resolutions:['720p']}})
]
export const modelFor=id=>models.find(item=>item.id===id)
export const mockFor=task=>models.find(model=>model.mode==='MOCK'&&model.category===tasks[task]?.[0]&&model.capabilities.includes(tasks[task]?.[1]))
export const profiles={
 ECONOMY:{label:'Tiết kiệm',reuse:true,allowStillMotion:false,priorities:['cost','reuse']},
 BALANCED:{label:'Cân bằng',reuse:true,allowStillMotion:false,priorities:['cost','references','latency']},
 QUALITY:{label:'Chất lượng cao',reuse:true,allowStillMotion:false,priorities:['references','resolution','review']},
 CUSTOM:{label:'Tùy chỉnh',reuse:false,allowStillMotion:false,priorities:[]}
}

export function catalog(fixtureOnly=false){
 return {
  version:catalogVersion,source:'PACKAGED',refresh:'OFFLINE_SNAPSHOT',verifiedOn:'2026-12-20',
  providers:providers.filter(row=>!fixtureOnly||row.mode==='MOCK'),
  models:models.filter(row=>!fixtureOnly||row.mode==='MOCK'),
  tasks,profiles
 }
}
