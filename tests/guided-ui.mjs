import assert from 'node:assert/strict'
import {createRequire} from 'node:module'


process.env.KH_TEST_AI_MODE='cloud'
const {url,stop}=await import('./harness.mjs')
const {chromium}=createRequire(import.meta.url)(process.env.PW||'playwright-core')
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({reducedMotion:'reduce'})
 page.setDefaultTimeout(6500)
 const errors=[],mutations=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',request=>{
  if(request.url()===url+'/access'&&request.postDataJSON().op!=='list')mutations.push(request.postDataJSON().op)
 })
 const fits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),page.url())
 for(const width of [1366,768,390,360]){
  await page.setViewportSize({width,height:844})
  await page.goto(url)
  await page.locator('nav a').first().waitFor()
  assert.deepEqual(await page.locator('nav a').allTextContents(),['Dự án','Tạo video','Cài đặt'])
  await fits()
  await page.keyboard.press('Control+k')
  assert.equal(await page.locator('#palette a:visible').count(),3)
  await page.keyboard.press('Escape')
  await page.locator('nav a').nth(1).click()
  await page.locator('[data-key=source]').waitFor()
  assert.deepEqual(await page.locator('.steps b').allTextContents(),['1','2','3','4'])
  await page.locator('[data-key=source]').fill('Đây là lời đọc.')
  await page.locator('[data-do=split]').click()
  await page.locator('[data-do=approve]').click()
  await page.locator('[data-do=skip]').waitFor()
  await fits()
  const id=new URL(page.url()).searchParams.get('id')
  await page.locator('nav a').last().click()
  await page.waitForSelector('#key')
  assert.equal(await page.getAttribute('#key','type'),'password')
  assert.equal(await page.locator('#provider,#settingsNav,.test-setup').count(),0)
  await page.fill('#key','temporary-input')
  await page.reload()
  await page.waitForSelector('#key')
  assert.equal(await page.inputValue('#key'),'')
  await fits()
  await page.getByRole('link',{name:'Quay lại dự án'}).click()
  await page.locator('[data-do=skip]').click()
  await page.locator('[data-do=capcut]').click()
  await page.locator('[data-do=zip]').waitFor()
  assert.equal(new URL(page.url()).searchParams.get('id'),id)
  await fits()
  console.log('PASS',width,'px · Dự án, Tạo video, Cài đặt, quay lại và xuất')
 }
 assert.deepEqual(mutations,[])
 assert.deepEqual(errors,[])
 console.log('PASS Four local steps and isolated connections, no implicit configuration')
}finally{
 await browser.close()
 await stop()
}
