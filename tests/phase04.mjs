import assert from 'node:assert/strict'
import fs from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {execFileSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {createHash} from 'node:crypto'
import {api,home,url,stop,boot} from './harness.mjs'
import {analyze,blank,context,find,effective,audit,buildPrompt,MockImageProvider,norm} from '../shared/creative.mjs'
const {chromium}=createRequire(import.meta.url)(process.env.PW||'playwright-core')
const browser=await chromium.launch({channel:'chrome'})
let count=0
const ok=s=>console.log(++count,'PASS',s)
const get=id=>api('library',{id,op:'get'})
const clone=structuredClone
const ref=d=>({id:d.id,rev:d.rev,seq:d.seq})
try{
 const dir=home+'/upgrade';fs.mkdirSync(dir+'/data',{recursive:true})
 const path=dir+'/data/khung.sqlite'
 let db=new DatabaseSync(path)
 for(const v of ['001','002'])db.exec(fs.readFileSync('backend/migrations/'+v+'.sql','utf8'))
 db.exec("pragma user_version=2; INSERT INTO projects VALUES('old','old','ACTIVE',1,'a','a'); INSERT INTO scripts VALUES('old',1,'{}','a')")
 db.close()
 execFileSync(process.execPath,['backend/database.mjs'],{env:{...process.env,KH_HOME:dir}})
 db=new DatabaseSync(path);assert.equal(db.prepare('pragma user_version').get().user_version,10);assert.equal(db.prepare('select title from projects').get().title,'old');db.close()
 const backup=fs.readdirSync(dir+'/data/backups').find(x=>x.endsWith('.sqlite'))
 assert(backup.startsWith('pre-v2'));db=new DatabaseSync(dir+'/data/backups/'+backup);assert.equal(db.prepare('pragma user_version').get().user_version,2);db.close()
 ok('v2 migration, pre-upgrade backup and legacy data')
 const ids=[]
 for(let index=0;index<5;index++)ids.push((await api('sample',{index})).id)
 const id=ids[0]
 let d=await get(id)
 const save=async(item,extra={},status=200)=>{
  const next=await api('library',{...ref(d),op:'save',item,...extra},status)
  if(status===200)d=next
  return next
 }
 const version=d.scripts[0],key=context(version.rev,version.script.scenes[0]),second=context(version.rev,version.script.scenes[1])
 assert.equal((await get(ids[1])).items.filter(a=>a.type==='character').length,0)
 const duplicate=clone(version);duplicate.script.characters.push(' LAM ')
 const suggestions=analyze(duplicate)
 assert.equal(suggestions.filter(a=>a.type==='character').length,2)
 assert(suggestions.some(a=>a.type==='environment'&&a.links.length))
 assert.equal(norm('  LAM '),'lam')
 ok('5 sample projects, structured extraction and duplicate detection')
 for(const type of ['character','environment','prop','costume','style']){
  const a=blank(type,'Test '+type,version.rev)
  await save(a);const x=()=>clone(find(d.items,a.id))
  await save({...x(),archived:true});assert(x().archived)
  await save({...x(),archived:false,name:'Mới'});assert(!x().archived);assert.equal(d.history[a.id].length,3)
  ok(type+' create, edit, archive, restore, history')
 }
 const character=d.items.find(a=>a.name==='Minh').id
 const current=()=>clone(find(d.items,character))
 const locked=current();locked.fields['Màu chính']='đỏ';await save(locked,{},400)
 const bad=current();bad.links[0].over['Màu chính']='đỏ';await save(bad,{},400)
 const altered=current();altered.links[0].over['Màu tóc']='Nâu';altered.links[0].version=1
 altered.links[0].over['Trang phục']=d.items.find(a=>a.type==='costume'&&a.name==='Mới').id
 await save(altered)
 assert.equal(effective(current(),key,d)['Màu tóc'],'Nâu')
 assert.notEqual(effective(current(),key,d)['Trang phục'],effective(current(),second,d)['Trang phục'])
 assert.equal(effective(current(),second,d)['Màu tóc'],undefined)
 assert(audit(d,version).some(s=>s.includes('ghim')))
 ok('Locked edits and overrides rejected, scene costume, version pin and isolation')
 const prop=clone(d.items.find(a=>a.type==='prop'))
 prop.links[1].over['Trạng thái']='Vỡ';await save(prop)
 assert(audit(d,version).some(x=>x.includes('cần xác nhận')))
 prop.version++;prop.links[1].intent=JSON.stringify(['Nguyên vẹn','Vỡ']);await save(prop)
 assert(!audit(d,version).some(x=>x.includes('cần xác nhận')))
 const base=clone(d.items.find(a=>a.type==='environment'));base.fields['Bố cục']='Chữ L';await save(base)
 const variant=blank('environment','Ban đêm');variant.fields['Bản gốc']=base.id;await save(variant)
 assert.equal(effective(variant,key,d)['Bố cục'],'Chữ L')
 ok('Prop continuity acknowledgement and environment inheritance')
 const p=buildPrompt(d,current(),key,'Chân dung','Cận','Ấm')
 assert(p.text.includes('KHÓA')&&p.text.includes('Cinematic')&&p.text.includes('Sân ga'))
 const withPrompt=current();withPrompt.prompts.push(p);await save(withPrompt)
 const mock=new MockImageProvider();assert(!mock.capabilities.inpainting&&mock.mock)
 ok('Neutral prompt sources, history and mock capabilities')
 const page=await browser.newPage({viewport:{width:1366,height:940},acceptDownloads:true})
 page.setDefaultTimeout(5500)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.abort())
 const site=url+'/library.html?id='+id
 await page.goto(url+'/studio.html?id='+id+'#settings')
 await page.getByText('Biên kịch ngoại tuyến').waitFor()
 assert.equal(await page.locator('#providerKey').count(),0)
 await page.locator('#nav').getByText('Kịch bản',{exact:true}).click()
 await page.getByRole('button',{name:'Tài sản cảnh',exact:true}).nth(1).click()
 await page.waitForURL('**#mapping')
 await page.getByText('Toa tàu',{exact:true}).first().waitFor()
 assert.equal(await page.locator('main select').nth(1).inputValue(),'S02')
 ok('Offline studio and approved scene deep link')
 await page.goto(site)
 const photos=await page.evaluate(()=>['png','jpeg','webp'].map((ext,i)=>{
  const c=document.createElement('canvas');c.width=320;c.height=360
  const g=c.getContext('2d');g.fillStyle=['#15444c','#895737','#404168'][i];g.fillRect(0,0,320,360)
  g.fillStyle='#efc586';g.beginPath();g.arc(160,150,76,0,2*Math.PI);g.fill()
  g.fillStyle='#ffffff';g.font='bold 23px Arial';g.fillText('MOCK  /  0'+(i+1),94,304)
  return {name:'MOCK.'+ext,data:c.toDataURL('image/'+ext).split(',')[1]}
 }))
 const upload=(file,status=200,replace)=>save(current(),{op:'upload',view:'Chính diện',file,replace},status)
 for(const file of photos)await upload(file)
 assert.equal(d.images.length,3)
 for(const [i,r] of d.images.entries()){
  assert.equal(r.width,320);assert.equal(r.height,360)
  assert.equal(r.sha,createHash('sha256').update(Buffer.from(photos[i].data,'base64')).digest('hex'))
  assert.equal((await fetch(url+'/reference/'+id+'/'+r.id)).status,200)
 }
 ok('PNG JPEG WebP decode, sizes, filesystem, SHA-256 and preview')
 await upload({...photos[0],name:'bad.jpg'},400)
 await upload({name:'bad.png',data:photos[0].data.slice(0,60)},400)
 await upload({name:'bad.png',data:'A'.repeat(11184816)},400)
 assert.equal((await get(id)).images.length,3)
 ok('Fake extension, truncated file and oversized payload rejected')
 const first=current().refs[0].id
 const light=await api('snapshot',ref(d))
 await upload(photos[1],200,first)
 assert.notEqual(current().refs[0].id,first)
 const original=await api('recover',{id,snapshot:light.id})
 assert.equal(find((await get(original.id)).items,character).refs[0].id,first)
 ok('Image replacement retains old revision, lightweight recovery')
 const copy=await api('duplicate',ref(d)),other=await get(copy.id)
 assert.notEqual(other.images[0].path,d.images[0].path)
 await api('library',{...ref(other),op:'save',item:{...find(other.items,character),name:'Changed'}})
 assert.equal((await get(id)).items.find(a=>a.id===character).name,'Minh')
 await api('library',{...ref(await get(ids[1])),op:'save',item:{...blank('character','Foreign'),refs:current().refs}},400)
 const fresh=await get(ids[2])
 const reused=await api('library',{...ref(fresh),op:'reuse',from:id,profile:character,version:current().version})
 assert.equal(reused.items.at(-1).refs.length,3);assert(!reused.items.at(-1).links.length)
 assert(reused.images.every(r=>r.ok&&r.path.includes(ids[2])))
 ok('Explicit cross-project reuse copies references without source links')
 ok('Project duplicate, independent paths and cross-project isolation')
 const full=await api('backup',ref(d))
 const file=home+'/'+d.images[1].path
 fs.renameSync(file,file+'.missing')
 assert(!(await get(id)).images[1].ok)
 const recovered=await get((await api('recover',{id,snapshot:full.id})).id)
 assert(recovered.images.every(x=>x.ok));assert.deepEqual(recovered.items,d.items)
 fs.renameSync(file+'.missing',file)
 ok('Missing file, full backup and restore including image history')
 await stop();await boot()
 assert.equal((await get(id)).seq,d.seq)
 db=new DatabaseSync(home+'/data/khung.sqlite')
 assert.equal(db.prepare('pragma integrity_check').get().integrity_check,'ok');assert.equal(db.prepare('pragma foreign_key_check').all().length,0);db.close()
 ok('Restart, integrity and foreign keys')
 const folder='examples/phase04';fs.mkdirSync(folder,{recursive:true})
 const button=(tab,name)=>tab.getByRole('button',{name,exact:true})
 const open=async tab=>{
  await tab.goto(site+'#character');await tab.reload()
  await tab.locator('.card').filter({hasText:'Minh'}).getByText('Mở hồ sơ').click()
 }
 const otherTab=await browser.newPage()
 await open(otherTab);await open(page)
 await page.getByLabel('Tên hồ sơ').fill('Minh QA')
 await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('✓ Đã lưu'))
 await otherTab.getByLabel('Tên hồ sơ').fill('Lỗi')
 await otherTab.getByRole('alert').waitFor()
 assert.match(await otherTab.getByRole('alert').innerText(),/tab khác/)
 await otherTab.close({runBeforeUnload:false})
 await page.reload();await page.getByText('Minh QA',{exact:true}).waitFor()
 ok('Browser autosave, multi-tab conflict and reload')
 await page.locator('.card').filter({hasText:'Minh QA'}).getByText('Mở hồ sơ').click()
 await page.locator('dialog input[type=file]').first().setInputFiles({name:'Local.png',mimeType:'image/png',buffer:Buffer.from(photos[0].data,'base64')})
 await page.waitForFunction(()=>document.querySelectorAll('dialog .card').length===4)
 await page.screenshot({path:folder+'/inspector.png'})
 await button(page,'Character Sheet').click()
 // Decoding the source images and drawing the sheet precedes the download.
 const exportSheet=button(page,'Xuất PNG')
 await exportSheet.waitFor({state:'visible',timeout:20000})
 const [result]=await Promise.all([page.waitForEvent('download',{timeout:20000}),exportSheet.click()])
 assert.equal(await result.failure(),null)
 await result.saveAs(folder+'/sheet.png')
 const png=fs.readFileSync(folder+'/sheet.png')
 assert.equal(png.toString('ascii',1,4),'PNG')
 assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1440,1620])
 await button(page,'Đóng').click()
 ok('Browser upload and PNG character sheet export')
 const modules=['home','character','costume','environment','prop','style','images','mapping','audit','prompts','samples']
 for(const [w,h] of [[1366,940],[390,844]]){
  await page.setViewportSize({width:w,height:h})
  for(const [i,k] of modules.entries()){
   await page.locator('nav button').nth(i).click()
   if(k==='home'){
    const colors=await page.evaluate(()=>[document.body,...document.querySelectorAll('.hero button')].map(e=>[getComputedStyle(e).backgroundColor,getComputedStyle(e).color]))
    assert.deepEqual(colors,[['rgb(17, 19, 24)','rgb(245, 242, 236)'],['rgb(255, 202, 130)','rgb(35, 24, 13)'],['rgb(37, 38, 43)','rgb(245, 242, 236)']])
    await button(page,'Phân tích').click()
   }
   if(k==='prompts'){await button(page,'Tạo hình ảnh').click();await page.locator('main canvas').waitFor()}
   await page.evaluate(()=>Promise.all([...document.images].map(x=>x.decode())))
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),k+' overflow '+w)
   assert(await page.evaluate(()=>[...document.querySelectorAll('nav button')].every(x=>x.scrollWidth<=x.clientWidth+1)),k+' menu collision '+w)
   await page.screenshot({path:folder+'/'+k+(w===390?'-mobile':'')+'.png',fullPage:true})
  }
  ok('11 modules, Mock canvas and no horizontal overflow '+w)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close();await stop()}
