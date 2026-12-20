import {check} from '../errors.mjs'
import {catalogVersion,modelFor} from './registry.mjs'

// USD is stored as integer billionths. Round up once per quoted line.
export const usdScale=1_000_000_000
export const units=['imageInputToken','inputToken','outputToken','cachedToken','image','videoMs','videoClip','audioMs','character','request','credit']
export function safeMoney(value){
 check(Number.isSafeInteger(value)&&value>=0,'Số tiền ngoài phạm vi.')
 return value
}
export function usd(value){
 check(typeof value==='string'&&/^\d{1,7}(?:\.\d{1,9})?$/.test(value),'Nhập USD dạng thập phân, tối đa 9 số lẻ.')
 const [whole,fraction='']=value.split('.')
 return safeMoney(Number(BigInt(whole)*BigInt(usdScale)+BigInt(fraction.padEnd(9,'0'))))
}
export function moneyText(value){
 if(value==null)return 'Chưa có dữ liệu giá'
 const n=BigInt(safeMoney(value))
 const fraction=(n%BigInt(usdScale)).toString().padStart(9,'0').replace(/0+$/,'').padEnd(2,'0')
 return (n/BigInt(usdScale)).toString()+'.'+fraction
}
function roundUp(n,d){return (n+d-1n)/d}

// Pack units and cash balances do not have a universal USD conversion.
export function klingPricing(value){
 if(value==null||value==='')return null
 const amount=usd(value)
 check(amount>0&&Number.isSafeInteger(15*amount),'Kiểm tra lại đơn giá Kling theo USD mỗi giây.')
 return {source:'OPERATOR_CONFIRMED',version:catalogVersion+'-kling-720p-silent-'+amount,
  reference:'https://kling.ai/dev/pricing',units:['videoMs'],rates:[{unit:'videoMs',amount,per:1000}]}
}

export function quote(price,quantities,attributes={}){
 if(!price)return {state:'UNKNOWN',amount:null}
 let total=0n
 for(const unit of price.units){
  const qty=quantities[unit]
  check(Number.isSafeInteger(qty)&&qty>=0,'Thiếu hoặc sai đơn vị dự toán '+unit+'.')
  if(!qty)continue
  const candidates=price.rates.filter(item=>item.unit===unit&&Object.entries(item.when??{}).every(([key,value])=>attributes[key]===value))
   .sort((a,b)=>Object.keys(b.when??{}).length-Object.keys(a.when??{}).length)
  if(!candidates.length)return {state:'UNKNOWN',amount:null}
  const [rate,other]=candidates
  check(!other||Object.keys(rate.when??{}).length>Object.keys(other.when??{}).length,'Bảng giá có mức áp dụng trùng.')
  check(Number.isSafeInteger(rate.per)&&rate.per>0,'Đơn vị bảng giá không hợp lệ.')
  total+=roundUp(BigInt(qty)*BigInt(safeMoney(rate.amount)),BigInt(rate.per))
 }
 return {state:price.source==='FIXTURE'?'SIMULATED':price.coverage==='OUTPUT_ONLY'?'PARTIAL':'ESTIMATED',amount:safeMoney(Number(total))}
}

const fixturePrices={
 text:[['inputToken',120,1],['outputToken',450,1],['cachedToken',30,1]],
 analysis:[['inputToken',120,1],['outputToken',450,1],['cachedToken',30,1]],
 image:[['image',20_000_000,1]],video:[['videoMs',50_000_000,1000]],
 speech:[['character',10_000,1]],music:[['audioMs',5_000_000,1000]],sfx:[['audioMs',4_000_000,1000]],
 vision:[['request',10_000_000,1]],lipSync:[['audioMs',12_000_000,1000]]
}
const categories={text:'text',analysis:'text',image:'image',video:'video',speech:'audio',music:'music',sfx:'sfx',vision:'vision',lipSync:'lip-sync'}
export function estimator(input,videoPrice=null){
 const count=(key,fallback,max)=>{const n=input[key]??fallback;check(Number.isSafeInteger(n)&&n>=0&&n<=max,'Giá trị không hợp lệ: '+key);return n}
 const timeline=count('seconds',12,7200),shots=count('shots',3,2000),scenes=count('scenes',1,2000)
 check(timeline&&shots&&scenes,'Nhập thời lượng, số scene và số shot lớn hơn 0.')
 const regeneration=count('regenerations',0,4000),percent=count('reservePercent',0,100)
 const aiShots=count('aiShots',shots,shots),reuseShots=count('reuseShots',0,shots)
 check(aiShots+reuseShots<=shots,'Số shot AI và tái sử dụng vượt tổng số shot.')
 const clipSeconds=count('providerSeconds',4,120)
 check(clipSeconds>0,'Nhập thời lượng clip provider lớn hơn 0.')
 const unitSeconds=input.shotSeconds??Array(shots).fill(clipSeconds)
 check(Array.isArray(unitSeconds)&&unitSeconds.length===shots&&unitSeconds.every(x=>Number.isSafeInteger(x)&&x>0&&x<=120),'Thời lượng từng shot không hợp lệ.')
 const videoMs=(unitSeconds.slice(0,aiShots).reduce((sum,n)=>sum+Math.max(n,clipSeconds),0)+regeneration*clipSeconds)*1000
 const images=count('images',0,10000),references=count('references',0,10000),characters=count('characters',0,1_000_000)
 const textUsage={inputToken:count('inputTokens',0,10_000_000),outputToken:count('outputTokens',0,10_000_000),cachedToken:count('cachedTokens',0,10_000_000)}
 const usage={text:textUsage,analysis:{...textUsage,inputToken:count('analysisInput',0,10_000_000),outputToken:count('analysisOutput',0,10_000_000),cachedToken:0},
  image:{image:images+references,inputToken:count('imagePromptTokens',0,1000000),imageInputToken:count('imageInputTokens',references*4096,100000000),outputToken:count('imageOutputTokens',images*4096,100000000)},video:{videoMs,videoClip:aiShots+regeneration},speech:{character:characters,audioMs:count('speechSeconds',0,7200)*1000},
  music:{audioMs:count('musicSeconds',0,7200)*1000},sfx:{audioMs:count('sfxSeconds',0,7200)*1000},
  vision:{request:count('visionRequests',0,10000)},lipSync:{audioMs:count('lipSyncSeconds',0,7200)*1000}}
 const simulation=input.simulate===true
 for(const [key,name] of Object.entries(input.models??{}))check(Object.hasOwn(categories,key)&&(!name||modelFor(name)?.category===categories[key]),'Model dự toán không hợp lệ.')
 const lines=Object.entries(usage).map(([id,quantity])=>{
  const selected=input.models?.[id]
  const model=selected?modelFor(selected):null
  check(!selected||model?.category===categories[id],'Model dự toán không đúng nhóm '+id+'.')
  const rates=fixturePrices[id]
  const price=simulation?{source:'FIXTURE',units:rates.map(([unit])=>unit),rates:rates.map(([unit,amount,per])=>({unit,amount,per}))}:model?.price
  const amount=!Object.values(quantity).some(Boolean)?{state:'NOT_REQUESTED',amount:0}:
   !simulation&&model&&model.mode!=='CLOUD'?{state:'NO_API',amount:0}:
   quote(!simulation&&model?.providerId==='kling'?videoPrice:price,quantity,input.attributes)
  return {id,model:model?.id??null,quantity,...amount}
 })
 const subtotal=safeMoney(lines.reduce((total,line)=>total+(line.amount??0),0))
 const reserve=Number(roundUp(BigInt(subtotal)*BigInt(percent),100n))
 const total=lines.some(line=>line.amount===null||line.state==='PARTIAL')?null:safeMoney(subtotal+reserve)
 const fx=input.vndPerUsd
 check(fx==null||Number.isSafeInteger(fx)&&fx>0&&fx<=1_000_000,'Tỷ giá thủ công không hợp lệ.')
 const budget=input.budget==null?null:usd(input.budget)
 return {currency:'USD',basis:simulation?'MOCK_FIXTURE':'CATALOG',timelineSeconds:timeline,scenes,shots,aiShots,reuseShots,
  generationSeconds:videoMs/1000,lines,subtotal,reserve,total,budget,overBudget:budget==null||total==null?null:total>budget,
  vnd:fx==null||total==null?null:Number(roundUp(BigInt(total)*BigInt(fx),BigInt(usdScale))),vndSource:fx==null?null:'MANUAL'}
}
