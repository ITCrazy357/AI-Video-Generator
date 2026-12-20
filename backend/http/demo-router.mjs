import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {join,extname,posix} from 'node:path'
import {config,root} from '../config.mjs'
import {readJSON,sendJSON,handleError} from './request.mjs'
import {check} from '../errors.mjs'
import {CreativeBrief,brief,screenplay} from '../text/schema.mjs'
import {MockTextProvider} from '../text/mock.mjs'

const mime={
 '.html':'text/html;charset=utf-8','.css':'text/css;charset=utf-8','.js':'text/javascript;charset=utf-8',
 '.mjs':'text/javascript;charset=utf-8','.json':'application/json;charset=utf-8','.mp4':'video/mp4','.m4a':'audio/mp4','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png'
}
const publicFiles=[
 ...(config.features.portfolioWorkspace?[
  'frontend/local/pipeline/workspace.js','frontend/local/pipeline/projects.js','frontend/local/pipeline/story.css',
  'frontend/common/ai-ui.js','frontend/local/settings/ai.css','shared/ai-contract.mjs',
  'shared/portfolio-starters.mjs','frontend/demo/media/tu-tien.r1.png'
 ]:[]),
 'frontend/demo/portfolio.css','frontend/demo/portfolio.js','frontend/common/timeline-preview.js',
 'frontend/common/demo-tour.js','frontend/common/demo-tour.css','frontend/common/design.css','frontend/demo/entry.css',
 ...['creative.mjs','planning.mjs','timeline-model.mjs','audio-model.mjs','subtitle-model.mjs'].map(file=>'shared/'+file)
]
const aliases=new Map(publicFiles.map(file=>['/'+posix.basename(file),'/'+file]))
const allowed=[
 ['/','frontend/demo/portfolio.html'],
 ...publicFiles.map(file=>['/'+file,file]),
 ...['samples.r1.json','train.r1.mp4','product.r1.mp4','water.r1.mp4','score.r1.m4a','train.r1.jpg','timeline-workspace.r1.webp']
  .map(file=>['/portfolio-media/'+file,'frontend/demo/media/'+file])
]
const maxPublicBytes=8*1024*1024
let publicBytes=0
const assets=new Map(allowed.map(([url,file])=>{
 const path=join(root,file)
 const stat=fs.lstatSync(path)
 if(!stat.isFile()||publicBytes+stat.size>maxPublicBytes)throw Error('Tài nguyên Demo không hợp lệ.')
 const bytes=fs.readFileSync(path)
 publicBytes+=bytes.length
 if(!bytes.length||publicBytes>maxPublicBytes)throw Error('Tài nguyên Demo không hợp lệ.')
 const etag='"'+createHash('sha256').update(bytes).digest('hex')+'"'
 return [url,{bytes,type:mime[extname(file)],etag,immutable:url.startsWith('/portfolio-media/'),media:/\.(mp4|m4a)$/.test(file)}]
}))
const mock=new MockTextProvider()
export function isPreviewAsset(path){
 return path==='/preview'||path==='/demo/config'||path==='/demo/mock'||path==='/ai.css'&&aliases.has(path)||path!=='/'&&assets.has(path)
}
const rates=new Map()
const windowMs=60000
function limit(ip){
 const now=Date.now(),old=rates.get(ip)
 if(old&&now<old.until){
  check(old.count<30,'Vui lòng chờ một phút trước khi tạo tiếp.',429)
  old.count++
  return
 }
 if(rates.size>=1024){
  for(const [key,value] of rates)if(now>=value.until)rates.delete(key)
  check(rates.size<1024,'Demo đang bận, vui lòng thử lại.',429)
 }
 rates.set(ip,{count:1,until:now+windowMs})
}
function asset(req,res,a){
 const {bytes,type,etag,media,immutable}=a
 const size=bytes.length
 res.setHeader('Content-Type',type)
 res.setHeader('ETag',etag)
 res.setHeader('Cache-Control',immutable?'public, max-age=86400':'no-cache')
 if(media)res.setHeader('Accept-Ranges','bytes')
 const range=media&&req.headers.range&&(!req.headers['if-range']||req.headers['if-range']===etag)?req.headers.range:null
 if(!range&&req.headers['if-none-match']?.split(/,\s*/).includes(etag)){res.writeHead(304);res.end();return}
 let start=0,end=size-1
 if(range){
  const m=/^bytes=(\d*)-(\d*)$/.exec(range)
  if(m&&m[1]){start=+m[1];if(m[2])end=Math.min(end,+m[2])}
  else if(m&&Number.isSafeInteger(+m[2])&&+m[2]>0)start=Math.max(0,size-+m[2])
  else start=-1
  if(!Number.isSafeInteger(start)||start<0||start>=size||end<start){
   res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return
  }
  res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)
 }
 res.writeHead(range?206:200,{'Content-Length':end-start+1})
 res.end(req.method==='HEAD'?undefined:bytes.subarray(start,end+1))
}
async function generate(req){
 const input=await readJSON(req)
 check(input&&typeof input==='object'&&Object.keys(input).every(k=>['step','title','idea','genre'].includes(k)))
 const {step,title,idea,genre}=input
 check(['ideas','screenplay'].includes(step)&&typeof title==='string'&&title.trim().length>0&&title.length<=80&&
  typeof idea==='string'&&idea.trim().length>0&&idea.length<=500&&['Điện ảnh','Quảng cáo','Giáo dục','Tự do'].includes(genre),'Kiểm tra tiêu đề, ý tưởng và thể loại.')
 const b=brief({...Object.fromEntries(Object.keys(CreativeBrief.properties).map(k=>[k,''])),title:title.trim(),idea:idea.trim(),genre,
  aspect:'16:9',language:'Tiếng Việt',dialogue:'auto',narration:'auto',duration:12,creativity:65,characters:genre==='Điện ảnh'?2:0})
 const {content}=await mock.generate({step,ctx:{brief:b,prior:[],selected:[],count:3},prompt:{messages:[]},config:{maxTokens:8000}})
 const data=JSON.parse(content)
 if(step==='screenplay')screenplay(data,b)
 return {mode:'mock',cost:0,result:data}
}
export async function handleRequest(req,res){
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()')
 res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; media-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; object-src 'none'")
 res.setHeader('Cache-Control','no-store')
 const send=(data,status)=>sendJSON(res,data,status)
 const requested=req.url?.split('?')[0],read=['GET','HEAD'].includes(req.method)
 const path=requested==='/preview'&&config.features.portfolioWorkspace?'/':requested
 try{
  if(read&&path==='/health')return send({ok:true,appMode:'demo',liveText:'disabled'})
  if(read&&path==='/ready')return send({ok:true,appMode:'demo'})
  check(req.headers.host===config.address,'Host không hợp lệ.',400)
  if(read&&aliases.has(path)){res.writeHead(307,{Location:aliases.get(path)});res.end();return}
  if(read&&assets.has(path))return asset(req,res,assets.get(path))
  if(read&&path==='/demo/config')return send({mode:'demo',repository:config.repository})
  if(req.method==='POST'&&path==='/demo/mock'){
   check(req.headers.origin===config.origin&&!req.headers['x-key']&&!req.headers.authorization&&
    req.headers['content-type']==='application/json','Yêu cầu Demo không hợp lệ.',403)
   limit(req.socket.remoteAddress)
   return send(await generate(req))
  }
  return send({error:'Đường dẫn không có trong Demo.'},404)
 }catch(error){
  if(error.status===429)res.setHeader('Retry-After','60')
  return handleError(res,error)
 }
}
