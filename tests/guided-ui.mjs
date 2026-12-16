import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {groups} from '../shared/ai-contract.mjs'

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
  await page.locator('.kh-mode').filter({hasText:'Local'}).waitFor()
  assert.deepEqual(await page.locator('.dash-step span').allTextContents(),['1','2','3'])
  await page.click('#quickGuide summary')
  assert.equal(await page.locator('#quickGuide li:visible').count(),5)
  await fits()
  await page.click('#quickGuide summary')
  assert(!await page.isVisible('#newGenre'))
  await page.selectOption('#newMode','MANUAL')
  assert.match(await page.textContent('#nextHint'),/Xưởng biên kịch/)
  await fits()
  const nav=width>780?'.kh-rail':'.kh-drawer'
  if(width<=780)await page.click('.kh-toggle')
  assert(!await page.isVisible(nav+' [data-kh-route="studio"]'))
  await page.click(nav+' summary')
  assert.equal(await page.locator(nav+' details a:visible').count(),8)
  await fits()
  await page.goto(url+'/api-settings.html')
  await page.waitForSelector('#secret')
  assert.equal(await page.locator('#settingsNav a:visible').count(),3)
  assert.equal(await page.inputValue('#provider'),'openai')
  assert.equal(await page.getAttribute('#secret','type'),'password')
  assert.equal(await page.locator('.api-step:visible').count(),3)
  await page.fill('#secret','temporary-input')
  await page.selectOption('#provider','openrouter')
  assert.equal(await page.inputValue('#secret'),'')
  await page.selectOption('#mode','mock')
  assert.equal(await page.locator('.api-step:visible').count(),2)
  assert(!await page.isVisible('#credentials'))
  await page.click('.api-more summary')
  await page.waitForSelector('.api-menu')
  await fits()
  await page.keyboard.press('Escape')
  assert(!await page.isVisible('.api-menu'))
  for(const [group,[,title]] of Object.entries(groups)){
   await page.click('.api-more summary')
   await page.click('.api-menu a[href="#'+group+'"]')
   await page.getByRole('heading',{name:'Kết nối '+title,exact:true}).waitFor()
   assert(!await page.isVisible('.api-menu'))
   await fits()
  }
  await page.click('#settingsNav a[href="#text-testing"]')
  await page.waitForSelector('.test-setup select')
  assert.equal(await page.locator('.test-setup .api-step').count(),3)
  await page.getByLabel('Bài thử').selectOption('chapter')
  assert(await page.getByLabel('Chương số').isVisible())
  await page.getByLabel('Bài thử').selectOption('ideas')
  assert(!await page.getByLabel('Chương số').isVisible())
  await fits()
  console.log('PASS',width,'px · Home, navigation, API groups, text test')
 }
 assert.deepEqual(mutations,[])
 await page.goto(url+'/pipeline.html')
 await page.waitForSelector('.wizard-step .wizard-hint')
 for(let i=0;i<6;i++){
  await page.locator('#wizardSteps button').nth(i).click()
  assert((await page.textContent('.wizard-step:not([hidden]) .wizard-hint')).startsWith('Bước '+(i+1)+'/6'))
  await fits()
 }
 await page.locator('#wizardSteps button').nth(4).click()
 await page.selectOption('#provider','mock')
 await page.selectOption('#textMode','CLOUD')
 await page.locator('#wizardSteps button').nth(5).click()
 assert(!/0 USD/.test(await page.textContent('#briefSummary')))
 assert.deepEqual(errors,[])
 console.log('PASS Six steps and mixed Cloud text + Mock video, no implicit configuration')
}finally{
 await browser.close()
 await stop()
}
