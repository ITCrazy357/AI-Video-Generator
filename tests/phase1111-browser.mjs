import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {boot,stop,url} from './harness.mjs'
import {setTimeout as delay} from 'node:timers/promises'

assert(process.env.PW,'Đặt PW trỏ tới playwright-core.')
const {chromium}=createRequire(import.meta.url)(process.env.PW)
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const context=await browser.newContext({viewport:{width:1366,height:850}})
 const page=await context.newPage()
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url+'/pipeline.html')
 await page.locator('#title').fill('Kiểm tra giao diện Phase 11.11')
 await page.locator('#idea').fill('Mở đầu bằng hình ảnh buổi sớm.')
 await page.locator('#duration').fill('4')
 await page.locator('#draft').check()
 await page.getByRole('button',{name:'Kiểm tra đầu vào'}).click()
 await page.locator('#intakePlan').getByText('Ý tưởng · Có sẵn').waitFor()
 await page.getByRole('button',{name:'Lưu lần sản xuất'}).click()
 await page.getByRole('button',{name:'Bắt đầu',exact:true}).waitFor()
 const project=await page.locator('#project').inputValue()
 const run=await page.locator('#runs').inputValue()
 const direct=url+'/pipeline.html?id='+project+'&run='+run
 await page.getByRole('button',{name:'Bắt đầu',exact:true}).click()
 const tab=await context.newPage()
 await tab.goto(direct)
 await tab.locator('#runStatus').getByText(/Đang chạy|Hoàn tất/).waitFor()
 await tab.reload()
 await tab.locator('#runStatus').getByText(/Đang chạy|Hoàn tất/).waitFor()
 await page.locator('#idea').fill('Bản nháp đang nhập giữa các sự kiện.')
 // The production worker may be midway through FFmpeg. A stale stream reconnects after boot.
 await stop()
 await delay(250)
 await boot()
 await page.getByText(/Hoàn tất · 100%/).waitFor({timeout:70000})
 assert.equal(await page.locator('#idea').inputValue(),'Bản nháp đang nhập giữa các sự kiện.')
 await tab.getByText(/Hoàn tất · 100%/).waitFor({timeout:15000})
 await page.locator('#resources summary').click()
 await page.locator('#resourceStats').getByText(/kết nối DB/).waitFor()
 assert.deepEqual(errors,[])
 await tab.close()
 await page.close()
 const stats=await fetch(url+'/pipeline',{method:'POST',headers:{Origin:url,'Content-Type':'application/json'},body:'{"op":"resources"}'}).then(r=>r.json())
 assert(stats.sseConnections<=2)
 console.log('PASS Chrome preflight, two tabs, reload, reconnect after backend restart, unsaved text and resource monitor')
}finally{await browser.close();await stop()}
