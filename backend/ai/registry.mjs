export const catalogVersion='2026-12-16.1'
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
 provider('local','FFmpeg / Windows Speech','LOCAL','local',null,'local-media'),
 provider('openrouter','OpenRouter','CLOUD','gateway','https://openrouter.ai/docs/api/api-reference/models/list-all-models-and-their-properties','legacy-text'),
 provider('openai','OpenAI','CLOUD','direct','https://developers.openai.com/api/docs/overview','legacy-text'),
 provider('google','Google Gemini / Veo','CLOUD','direct','https://ai.google.dev/gemini-api/docs/video'),
 provider('anthropic','Anthropic','CLOUD','direct','https://platform.claude.com/docs/en/api/overview'),
 provider('byteplus','BytePlus ModelArk','CLOUD','direct','https://docs.byteplus.com/en/docs/modelark/create-video-generation-task-api'),
 provider('kling','Kling AI','CLOUD','direct','https://klingai.com/global/dev/document-api/apiReference/model/textToVideo'),
 provider('minimax','MiniMax','CLOUD','direct','https://platform.minimax.io/docs/api-reference/video-generation-t2v'),
 provider('alibaba','Alibaba Cloud Model Studio','CLOUD','gateway','https://help.aliyun.com/en/model-studio/wan3-video-generation-api-reference'),
 provider('elevenlabs','ElevenLabs','CLOUD','direct','https://elevenlabs.io/docs/api-reference/text-to-speech/convert')
]
const mockText=['ideas','direction','outline','screenplay','dialogue','continuity','review','revision','director','enhance','characters','environments','shots','chapter','visualText','motionText']
const cloudText=mockText
const textPrice={
 source:'PUBLIC_DOCS',version:catalogVersion,reference:'https://openrouter.ai/openai/gpt-4.1-mini',units:['inputToken','outputToken','cachedToken'],
 rates:[{unit:'inputToken',amount:400,per:1},{unit:'outputToken',amount:1600,per:1},{unit:'cachedToken',amount:100,per:1}]
}
const terraDocs='https://developers.openai.com/api/docs/models/gpt-6.1-terra'
const nanoRouter='https://openrouter.ai/openai/gpt-5.4-nano'
const nanoPrice=reference=>({source:'PUBLIC_DOCS',version:'13.2-2026-12-16',reference,units:textPrice.units,
 rates:[{unit:'inputToken',amount:200,per:1},{unit:'outputToken',amount:1250,per:1},{unit:'cachedToken',amount:20,per:1}]})
const omniVideoPrice={
 source:'PUBLIC_DOCS',coverage:'OUTPUT_ONLY',version:catalogVersion,reference:'https://aistudio.google.com/docs/pricing#gemini-omni-1.2-flash',units:['videoMs'],
 rates:Object.entries({'360p':1931,'720p':5792,'1080p':8688,'4K':17376}).map(([resolution,tokens])=>
  ({unit:'videoMs',amount:tokens*12_000,per:1000,when:{resolution}}))
}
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
 model('local','windows-speech','Windows Speech','audio',['speech'],{outputs:['audio']}),
 model('openrouter','openai/gpt-4.1-mini','GPT-4.1 mini','text',cloudText,{upstream:'openai',family:'GPT-4.1',structured:true,
  price:textPrice,inputs:['text','image'],outputs:['text'],docs:textPrice.reference}),
 model('openai','gpt-4.1-mini','GPT-4.1 mini trực tiếp','text',cloudText,{family:'GPT-4.1',structured:true,availability:'DEPRECATED',
  limits:{context:1047576,maxOutput:32768},docs:'https://developers.openai.com/api/docs/models/gpt-4.1-mini'}),
 model('openrouter','openai/gpt-5.4-nano','GPT-5.4 nano','text',cloudText,{upstream:'openai',family:'GPT-5.4',structured:true,
  price:nanoPrice(nanoRouter),limits:{context:400000},inputs:['text'],outputs:['text'],docs:nanoRouter}),
 model('openai','gpt-6.1-terra','GPT-6.1 Terra trực tiếp','text',cloudText,{family:'GPT-6.1',structured:true,
  price:{...nanoPrice(terraDocs),rates:[{unit:'inputToken',amount:1250,per:1},{unit:'outputToken',amount:5000,per:1},{unit:'cachedToken',amount:50,per:1}]},
  limits:{context:1050000},inputs:['text'],outputs:['text'],docs:terraDocs}),
 model('google','gemini-omni-1.2-flash','Gemini Omni 1.2 Flash','video',['generate','poll'],{async:true,inputs:['text','image'],outputs:['video','audio'],
  limits:{references:true,durations:Array.from({length:13},(_,i)=>i+3),resolutions:['360p','720p','1080p','4K']},
  price:omniVideoPrice,docs:'https://aistudio.google.com/docs/video'}),
 model('google','veo-3.1-generate-preview','Veo 3.1 Preview (Gemini API)','video',['generate'],{availability:'UNAVAILABLE'}),
 model('minimax','MiniMax-Hailuo-2.3','MiniMax Hailuo 2.3','video',['generate','poll'],{async:true,inputs:['text'],outputs:['video']}),
 model('alibaba','wan3.0-video-prime','Wan 3.0 Prime','video',['generate','poll'],{async:true,outputs:['video']}),
 model('elevenlabs','eleven_multilingual_v2','Eleven Multilingual v2','audio',['speech'],{inputs:['text'],outputs:['audio']})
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
  version:catalogVersion,source:'PACKAGED',refresh:'OFFLINE_SNAPSHOT',verifiedOn:'2026-12-16',
  providers:providers.filter(row=>!fixtureOnly||row.mode==='MOCK'),
  models:models.filter(row=>!fixtureOnly||row.mode==='MOCK'),
  tasks,profiles
 }
}
