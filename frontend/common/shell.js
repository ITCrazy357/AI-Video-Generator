import {workspaceProfile} from './ai-ui.js'

const links = [
 ['Không gian làm việc', [
  ['home','Trang chủ','./#dashboard','home'],
  ['projects','Dự án','./#projectBrowser','folder'],
  ['templates','Mẫu video','./#videoTemplates','film'],
  ['pipeline','Xưởng tự động','./pipeline.html','spark']
 ]],
 ['Công cụ dựng phim', [
  ['studio','Xưởng biên kịch','./studio.html','edit'],
  ['library','Nhân vật & tài sản','./library.html','folder'],
  ['storyboard','Storyboard','./storyboard.html','grid'],
  ['production','Sản xuất video','./video-production.html','film'],
  ['quality','Kiểm tra chất lượng','./quality.html','check'],
  ['timeline','Timeline Editor','./timeline.html','timeline'],
  ['audio','Âm thanh & phụ đề','./timeline.html#audioWorkspace','audio'],
  ['export','Trung tâm xuất','./timeline.html#export','export']
 ]],
 ['Cài đặt', [['settings','Quản lý API','./api-settings.html','settings']]]
]
const paths = {
 home:'M3 11l9-8 9 8v9H3z M9 20v-6h6v6', folder:'M3 6h7l2 2h9v12H3z',
 film:'M3 5h18v14H3z M7 5v14 M17 5v14 M3 10h4 M17 14h4 M10 9l4 3-4 3z',
 spark:'M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z',
 edit:'M4 17v3h3l13-13-3-3z M14 7l3 3', grid:'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',
 check:'M12 2l8 4v6c0 4-3 7-8 10-5-3-8-6-8-10V6z M8 12l3 3 5-6',
 timeline:'M3 4h18 M7 4v16 M11 9h8v4h-8z M3 16h11v4H3z',
 audio:'M3 12h3 M8 7v10 M12 3v18 M16 7v10 M20 10v4',
 export:'M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5',
 settings:'M4 7h16 M4 12h16 M4 17h16 M8 4v6 M15 9v6 M10 14v6',
 menu:'M4 6h16 M4 12h16 M4 18h16', collapse:'M16 5l-7 7 7 7',
 search:'M15 15l5 5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
 close:'M6 6l12 12 M18 6L6 18'
}
const logo = '<svg viewBox="0 0 34 34" fill="none" aria-hidden="true"><rect x="1" y="4" width="32" height="26" rx="7" stroke="currentColor" stroke-width="2"/><path d="M13 10L24 17L13 24Z" fill="currentColor"/><path d="M6 8V26M28 8V26" stroke="currentColor" stroke-width="2" stroke-dasharray="3 3"/></svg>'
const svg = icon => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[icon]+'"/></svg>'
const page = document.body.dataset.khPage
const top = document.querySelector('header')
const main = document.querySelector('[data-shell-content]') ?? document.querySelector('main')
const mobile = matchMedia('(max-width: 780px)')
let profile

function activeRoute() {
 if (page === 'home') return ({'#projectBrowser':'projects','#videoTemplates':'templates'})[location.hash] ?? page
 if (page === 'timeline') return ({'#audioWorkspace':'audio','#export':'export'})[location.hash] ?? page
 return page
}

function project() {
 const available = document.body.dataset.khProject ?? top.querySelector('select[id=projects],select[id=project]')?.value
 const found = available || new URLSearchParams(location.search).get('id')
 return /^[a-f0-9-]{36}$/i.test(found ?? '') ? found : ''
}

function target(key, path) {
 const url = new URL(path, location.href)
 const id = project()
 const sameHome = page === 'home' && ['home','projects','templates'].includes(key)
 const sameTimeline = page === 'timeline' && ['timeline','audio','export'].includes(key)
 if (sameHome || sameTimeline) {
  url.pathname = location.pathname
  url.search = location.search
  return url.href
 }
 if (id && key !== 'settings') url.searchParams.set('id',id)
 return url.href
}

function navigation(query = '', full = false) {
 const nav = document.createElement('nav')
 nav.className = 'kh-nav'
 nav.setAttribute('aria-label','Không gian làm việc')
 const selected = activeRoute()
 for (const [group, items] of links) {
  const tools = !full && items.some(([key]) => key === 'studio')
  const section = document.createElement(tools ? 'details' : 'section')
  const heading = document.createElement(tools ? 'summary' : 'h2')
  if (tools) {
   section.open = items.some(([key]) => key === selected)
   heading.title = group
   heading.setAttribute('aria-label',group)
   const name = document.createElement('span')
   name.className = 'kh-link-text'
   name.textContent = group
   heading.innerHTML = svg('timeline')
   heading.append(name)
  } else heading.textContent = group
  section.append(heading)
  for (const [key,label,path,icon] of items) {
   if (key === 'pipeline' && (!profile || profile?.portfolioMode === 'official')) continue
   if (!label.toLocaleLowerCase('vi').includes(query)) continue
   const a = document.createElement('a')
   a.href = target(key,path)
   if (key === 'settings' && page !== 'settings') {
    a.target = '_blank'
    a.rel = 'opener'
   }
   a.dataset.khRoute = key
   a.title = label
   a.setAttribute('aria-label',label)
   if (key === selected) a.setAttribute('aria-current','page')
   const name = document.createElement('span')
   name.className = 'kh-link-text'
   name.textContent = label
   a.innerHTML = svg(icon)
   a.append(name)
   a.addEventListener('click',() => { a.href = target(key,path) })
   section.append(a)
  }
  if (section.childElementCount > 1) nav.append(section)
 }
 return nav
}

function button(label,icon,showText = false) {
 const control = document.createElement('button')
 control.type = 'button'
 control.className = 'kh-btn kh-icon'
 control.setAttribute('aria-label',label)
 control.title = label
 control.innerHTML = svg(icon)
 if (showText) {
  const span = document.createElement('span')
  span.textContent = label
  control.append(span)
 }
 return control
}

function brand() {
 const home = document.createElement('a')
 home.className = 'kh-brand'
 home.href = './'
 home.setAttribute('aria-label','Khung Hình · Trang chủ')
 home.innerHTML = logo+'<span>Khung Hình</span>'
 home.addEventListener('click',() => { home.href = target('home','./') })
 return home
}

function setCompact(compact) {
 document.body.toggleAttribute('data-kh-compact',compact)
 collapse.setAttribute('aria-expanded',String(!compact))
 const label = compact ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'
 collapse.title = label
 collapse.setAttribute('aria-label',label)
 collapse.querySelector('span').textContent = label
}

const rail = document.createElement('aside')
rail.id = 'kh-rail'
rail.className = 'kh-rail'
rail.setAttribute('aria-label','Thanh bên')
const collapse = button('Thu gọn thanh bên','collapse',true)
collapse.className = 'kh-btn kh-collapse'
collapse.setAttribute('aria-controls',rail.id)
collapse.onclick = () => {
 const compact = !document.body.hasAttribute('data-kh-compact')
 setCompact(compact)
 try { localStorage.setItem('kh-sidebar-compact',String(compact)) } catch {}
}
const foot = document.createElement('div')
foot.className = 'kh-rail-foot'
foot.append(collapse)
rail.append(brand(),navigation(),foot)
document.body.prepend(rail)
try { setCompact(localStorage.getItem('kh-sidebar-compact') === 'true') } catch { setCompact(false) }

const drawer = document.createElement('dialog')
drawer.className = 'kh-drawer'
drawer.id = 'kh-drawer'
drawer.setAttribute('aria-label','Điều hướng')
const drawerHeading = document.createElement('div')
drawerHeading.className = 'kh-row kh-drawer-heading'
const dismiss = button('Đóng điều hướng','close')
dismiss.onclick = () => drawer.close()
drawerHeading.append(brand(),dismiss)
drawer.append(drawerHeading,navigation())
drawer.addEventListener('click',event => {
 if (event.target === drawer || event.target.closest('a')) drawer.close()
})
const toggle = button('Mở điều hướng','menu')
toggle.classList.add('kh-toggle')
toggle.setAttribute('aria-controls',drawer.id)
toggle.setAttribute('aria-expanded','false')
toggle.onclick = () => { drawer.showModal(); toggle.setAttribute('aria-expanded','true') }
drawer.addEventListener('close',() => toggle.setAttribute('aria-expanded','false'))
mobile.addEventListener('change',() => { if (!mobile.matches && drawer.open) drawer.close() })

const palette = document.createElement('dialog')
palette.className = 'kh-palette'
palette.setAttribute('aria-labelledby','kh-palette-title')
const paletteTitle = document.createElement('h2')
paletteTitle.id = 'kh-palette-title'
paletteTitle.textContent = 'Chuyển không gian làm việc'
const paletteHeading = document.createElement('div')
paletteHeading.className = 'kh-row kh-drawer-heading'
const closePalette = button('Đóng tìm màn hình','close')
closePalette.onclick = () => palette.close()
paletteHeading.append(paletteTitle,closePalette)
const search = document.createElement('input')
search.type = 'search'
search.placeholder = 'Tìm màn hình…'
search.setAttribute('aria-label','Tìm màn hình')
palette.append(paletteHeading,search,navigation())
function paletteSearch() {
 const nav = navigation(search.value.trim().toLocaleLowerCase('vi'),true)
 if (!nav.childElementCount) nav.textContent = 'Không tìm thấy màn hình.'
 palette.lastElementChild.replaceWith(nav)
}
search.addEventListener('input',paletteSearch)
search.addEventListener('keydown',event => {
 if (event.key === 'Escape') { event.preventDefault(); palette.close() }
 if (event.key === 'ArrowDown') { event.preventDefault(); palette.querySelector('a')?.focus() }
 if (event.key === 'Enter') { event.preventDefault(); palette.querySelector('a')?.click() }
})
palette.addEventListener('click',event => {
 if (event.target === palette || event.target.closest('a')) palette.close()
})
const command = button('Tìm màn hình (Ctrl+K)','search')
command.onclick = () => {
 search.value = ''
 paletteSearch()
 palette.showModal()
 search.focus()
}
palette.addEventListener('close',() => command.focus({preventScroll:true}))
window.addEventListener('keydown',event => {
 if (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey) && !document.querySelector('dialog[open]')) {
  event.preventDefault()
  command.click()
 }
})

const crumb = document.createElement('span')
crumb.className = 'kh-crumb'
crumb.textContent = links.flatMap(([,items]) => items).find(([key]) => key === page)?.[1] ?? 'Khung Hình'
const mode = document.createElement('span')
mode.className = 'kh-chip kh-mode'
mode.textContent = 'Đang kết nối'
top.prepend(toggle,crumb)
const steps = [
 ['settings','Kết nối AI','Chọn nhà cung cấp, lưu khóa và kiểm tra model. Có thể bỏ qua khi tự soạn hoặc dùng Mock.'],
 ['studio','Nhập ý tưởng','Nhập chủ đề, người xem và thời lượng. Chọn một ý tưởng làm nguồn cho kịch bản.'],
 ['studio','Phát triển kịch bản','Từ ý tưởng đã chọn, viết cảnh và lời thoại. Kiểm tra thời lượng rồi duyệt kịch bản.'],
 ['library','Xây dựng nhân vật và bối cảnh','Nhập mô tả và ảnh tham chiếu. Duyệt hồ sơ dùng chung cho các cảnh.'],
 ['storyboard','Tạo storyboard','Chia cảnh thành shot, gắn tài sản và duyệt bảng phân cảnh.'],
 ['production','Sản xuất video','Từ bảng đã duyệt, nhập clip hoặc tạo take Mock cho từng shot.'],
 ['quality','Kiểm tra và chỉnh sửa','Xem từng take, xử lý cảnh lỗi rồi chuyển bản chọn sang Timeline.'],
 ['audio','Lồng tiếng và âm thanh','Nhập bản thu, phối nhạc và đồng bộ phụ đề với bản dựng.'],
 ['export','Xuất video','Kiểm tra bản dựng, chọn cấu hình và xuất MP4 bằng FFmpeg.']
]
const help=button('Hướng dẫn 9 bước','timeline')
const guide=document.createElement('dialog')
guide.className='kh-dialog'
guide.setAttribute('aria-label','Hướng dẫn sản xuất')
help.onclick=()=>{
 const key=activeRoute()
 let i=steps.findIndex(([route])=>route===key)
 if(key==='studio'&&location.hash&&!['#ideas','#brief'].includes(location.hash))i=2
 if(key==='settings'&&location.hash.startsWith('#text-testing'))i=1
 if(key==='timeline')i=6
 if(key==='pipeline')i=1
 i=Math.max(i,0)
 const [,name,hint]=steps[i]
 const heading=document.createElement('h2'),detail=document.createElement('p'),cost=document.createElement('p')
 heading.textContent='Bước '+(i+1)+'/9 · '+name
 detail.textContent=hint
 cost.textContent='Thao tác trên máy và Mock không tính phí API. Tạo văn bản Cloud cần xác nhận chi phí riêng.'
 guide.replaceChildren(heading,detail,cost)
 if(steps[i+1]){
  const [next,label]=steps[i+1]
  const link=document.createElement('a')
  link.href=target(next,i===1?'./studio.html#script':links.flatMap(([,items])=>items).find(([k])=>k===next)[2])
  link.textContent='Tiếp theo · '+label+' →'
  link.onclick=()=>guide.close()
  guide.append(link)
 }
 const close=button('Đóng hướng dẫn','close')
 close.onclick=()=>guide.close()
 guide.append(close)
 guide.showModal()
}
document.body.append(guide)
top.append(mode,help,command)
if (main) {
 main.dataset.khMain = ''
 main.tabIndex = -1
 if (!main.id) main.id = 'kh-main'
 const skip = document.createElement('a')
 skip.className = 'kh-btn kh-skip'
 skip.href = '#'+main.id
 skip.textContent = 'Đến nội dung chính'
 skip.addEventListener('click',event => { event.preventDefault(); main.focus(); main.scrollIntoView() })
 document.body.prepend(skip)
}
document.body.append(drawer,palette)

function refreshNavigation() {
 rail.querySelector('nav').replaceWith(navigation())
 drawer.querySelector('nav').replaceWith(navigation())
}
window.addEventListener('hashchange',refreshNavigation)
workspaceProfile().then(value => {
 profile = value
 mode.textContent = value.portfolioMode === 'demo' ? 'Demo · Mock' : value.portfolioMode === 'official' ? 'Xưởng chỉnh sửa' : 'Local'
 refreshNavigation()
}).catch(() => { mode.textContent = 'Mất kết nối'; mode.dataset.tone = 'error' })
