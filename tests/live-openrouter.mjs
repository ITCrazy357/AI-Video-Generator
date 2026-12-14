// Manual opt-in only. This script never reads an API key or activates Live.
import fs from 'node:fs'
import {createRequire} from 'node:module'
import {strict as assert} from 'node:assert'
if(process.argv[2]!=='--manual-one')throw Error('Chỉ chạy riêng với --manual-one khi đã quyết định thử một lượt có phí.')
const url='http://127.0.0.1:4286'
const api=async(path,data)=>{
 const res=await fetch(url+'/'+path,{method:'POST',headers:{Origin:url,'Content-Type':'application/json'},body:JSON.stringify(data)})
 if(!res.ok)throw Error('Không mở được bài thử.')
 return res.json()
}
const {chromium}=createRequire(import.meta.url)(process.env.PW||'playwright-core')
const browser=await chromium.launch({channel:'chrome',headless:false})
try{
 const page=await browser.newPage()
 const doc=JSON.parse(fs.readFileSync(new URL('../examples/live/test-01.json',import.meta.url)))
 const {id}=await api('create',{doc})
 const v=await api('studio',{id,op:'get'})
 await api('studio',{id,rev:v.rev,op:'save',brief:{...v.studio.brief,duration:30,category:'Phim ngắn',genre:'Hài'},config:{...v.studio.config,maxTokens:3000,requests:1,budget:0.5}})
 await page.goto(url+'/studio.html?id='+id+'#settings')
 console.log('Nhập khóa trực tiếp trong Chrome, kiểm tra kết nối rồi tự bật Live. Chọn Ý tưởng và Tạo ý tưởng (3). Bạn có 10 phút.')
 page.on('dialog',async d=>{
  const {createInterface}=await import('node:readline/promises')
  const input=createInterface({input:process.stdin,output:process.stdout})
  try{
   const consent=await input.question(d.message()+' Gõ CO để xác nhận: ')
   if(consent==='CO')await d.accept()
   else await d.dismiss()
  }finally{input.close()}
 })
 const response=await page.waitForResponse(r=>r.url()===url+'/studio'&&r.request().postDataJSON()?.op==='generate',{timeout:600000})
 await response.finished()
 const result=await api('studio',{id,op:'get'})
 const [r]=result.usage
 assert.equal(r?.provider,'openrouter')
 console.log({status:r.status,model:r.model,tokens:r.total_tokens,costUSD:r.cost,project:id})
 assert.equal(result.usage.length,1)
 assert.equal(r.status,'DONE')
 assert.equal(r.step,'ideas')
 assert.equal(result.studio.ideas.length,3)
}finally{
 await Promise.allSettled(browser.contexts().map(async c=>{
  const p=c.pages()[0]
  if(!p)return
  const id=new URL(p.url()).searchParams.get('id')
  if(id)await c.request.post(url+'/studio',{headers:{Origin:url,'Content-Type':'application/json'},data:{id,op:'disconnect'}})
 }))
 await browser.close()
}
