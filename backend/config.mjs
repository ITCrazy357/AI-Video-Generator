import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'

export const root=fileURLToPath(new URL('../',import.meta.url))
if(process.env.NODE_ENV!=='test'){
 const file=path.join(root,'.env')
 if(fs.existsSync(file))process.loadEnvFile(file)
}
function invalid(name){throw new Error('Cấu hình không hợp lệ: '+name)}
function choice(env,name,values,fallback){
 const value=env[name]??fallback
 if(!values.includes(value))invalid(name)
 return value
}
function integer(env,name,fallback,min,max){
 const raw=env[name]??String(fallback),value=Number(raw)
 if(!/^\d+$/.test(raw)||!Number.isSafeInteger(value)||value<min||value>max)invalid(name)
 return value
}
function url(value,name,protocols){
 let result
 try{result=new URL(value)}catch{invalid(name)}
 if(!protocols.includes(result.protocol)||!result.hostname)invalid(name)
 return result
}
export function configuration(env){
 const mode=choice(env,'NODE_ENV',['development','test','production'],'development'),production=mode==='production'
 const appMode=choice(env,'APP_MODE',['local','demo','portfolio'],'local')
 const portfolioGuest=env.KH_PORTFOLIO_GUEST==='1'
 const portfolioMode=portfolioGuest?choice(env,'KH_PORTFOLIO_MODE',['official','demo'],'official'):null
 if(portfolioGuest&&(appMode!=='local'||mode!=='test'||!env.KH_GUEST_GATEWAY||!env.KH_HOME))invalid('KH_PORTFOLIO_GUEST')
 const features=Object.freeze({demoWorkspace:appMode==='demo',portfolioWorkspace:appMode==='portfolio',portfolioGuest,portfolioMode,
  localWorkspace:appMode==='local'&&!production,readinessOnly:appMode==='local'&&production})
 if(production&&env.NODE_TLS_REJECT_UNAUTHORIZED==='0')invalid('NODE_TLS_REJECT_UNAUTHORIZED')
 const host=choice(env,'HOST',production?['0.0.0.0','127.0.0.1','::1']:['127.0.0.1','::1'],production?'0.0.0.0':'127.0.0.1')
 const port=integer({...env,PORT:env.PORT??env.KH_PORT},'PORT',4286,portfolioGuest?0:1,65535)
 const bindHost=host.includes(':')?'['+host+']':host
 const publicWorkspace=features.demoWorkspace||features.portfolioWorkspace
 const renderOrigin=production&&publicWorkspace&&env.RENDER==='true'?env.RENDER_EXTERNAL_URL:''
 const publicValue=env.PUBLIC_ORIGIN||renderOrigin||(!production?'http://'+bindHost+':'+port:'')
 const publicUrl=url(publicValue,'PUBLIC_ORIGIN',['http:','https:'])
 if(production&&publicUrl.protocol!=='https:'&&!(publicWorkspace&&['127.0.0.1','[::1]','localhost'].includes(publicUrl.hostname)))invalid('PUBLIC_ORIGIN HTTPS')
 if(publicUrl.pathname!=='/'||publicUrl.search||publicUrl.hash||publicUrl.username||publicUrl.password)invalid('PUBLIC_ORIGIN')
 if(publicWorkspace){
  if(env.KH_TEXT_LIVE!==undefined&&env.KH_TEXT_LIVE!=='0')invalid('KH_TEXT_LIVE')
  if(env.MEDIA_WORKERS_ENABLED!==undefined&&env.MEDIA_WORKERS_ENABLED!=='0')invalid('MEDIA_WORKERS_ENABLED')
  if(env.DATABASE_DRIVER&&env.DATABASE_DRIVER!=='none')invalid('DATABASE_DRIVER')
  if(env.DATABASE_URL)invalid('DATABASE_URL')
  if(env.STORAGE_PROVIDER&&env.STORAGE_PROVIDER!=='public')invalid('STORAGE_PROVIDER')
  let repository=null
  if(env.PORTFOLIO_REPOSITORY_URL){
   const link=url(env.PORTFOLIO_REPOSITORY_URL,'PORTFOLIO_REPOSITORY_URL',['https:'])
   if(link.host!=='github.com'||link.username||link.password||link.search||link.hash||!/^\/[a-z\d_.-]+\/[a-z\d_.-]+\/?$/i.test(link.pathname))invalid('PORTFOLIO_REPOSITORY_URL')
   repository=link.href
  }
  return Object.freeze({appMode,features,mode,production,host,port,origin:publicUrl.origin,address:publicUrl.host,
   live:false,workers:false,autoBrowser:false,dbDriver:'none',storageProvider:'public',jsonLimit:4096,repository,
   maxGuests:features.portfolioWorkspace?integer(env,'KH_PORTFOLIO_MAX_GUESTS',3,1,6):0})
 }
 const dbDriver=choice(env,'DATABASE_DRIVER',['sqlite','postgres'],env.DATABASE_URL||production?'postgres':'sqlite')
 const databaseUrl=env.DATABASE_URL
 if(dbDriver==='postgres'){
  const pg=url(databaseUrl,'DATABASE_URL',['postgres:','postgresql:'])
  if(!pg.pathname.slice(1)||pg.pathname.includes('..'))invalid('DATABASE_URL')
  if(production&&pg.searchParams.get('sslmode')!=='verify-full')invalid('DATABASE_URL sslmode=verify-full')
 }
 const storageProvider=choice(env,'STORAGE_PROVIDER',['local','b2'],production?'b2':'local')
 if(production&&dbDriver!=='postgres')invalid('DATABASE_DRIVER')
 if(production&&storageProvider!=='b2')invalid('STORAGE_PROVIDER')
 if(!production&&storageProvider!=='local')invalid('STORAGE_PROVIDER chưa hỗ trợ ghi B2')
 if(storageProvider==='b2'){
  const endpoint=url(env.B2_ENDPOINT,'B2_ENDPOINT',['https:'])
  if(endpoint.username||endpoint.password||endpoint.search||endpoint.hash||endpoint.pathname!=='/')invalid('B2_ENDPOINT')
  for(const key of ['B2_BUCKET','B2_REGION','B2_KEY_ID','B2_APPLICATION_KEY'])if(!env[key]?.trim())invalid(key)
 }
 const live=choice(env,'KH_TEXT_LIVE',['0','1'],'0')==='1'
 if(portfolioGuest&&live)invalid('KH_TEXT_LIVE')
 const workers=choice(env,'MEDIA_WORKERS_ENABLED',['0','1'],production?'0':'1')==='1'
 if(production&&(live||workers))invalid(live?'KH_TEXT_LIVE':'MEDIA_WORKERS_ENABLED')
 const ffmpeg=env.FFMPEG_PATH||(process.platform==='win32'&&fs.existsSync(path.join(root,'ffmpeg.exe'))?path.join(root,'ffmpeg.exe'):'ffmpeg')
 const ffprobe=env.FFPROBE_PATH||env.KH_FFPROBE||(process.platform==='win32'&&fs.existsSync(path.join(root,'ffprobe.exe'))?path.join(root,'ffprobe.exe'):'ffprobe')
 const home=path.resolve(env.KH_HOME||root)
 return Object.freeze({appMode,features,mode,production,host,port,origin:publicUrl.origin,address:publicUrl.host,dbDriver,databaseUrl,storageProvider,ffmpeg,ffprobe,home,
  live,workers,localControl:features.localWorkspace&&!portfolioGuest&&publicUrl.origin==='http://'+bindHost+':'+port&&process.argv.includes('--local-launcher'),
  autoBrowser:!production&&mode!=='test'&&env.KHUNG_HINH_NO_BROWSER!=='1',
  mediaWorkers:integer(env,'MAX_MEDIA_WORKERS',production?1:6,1,6),dbPool:integer(env,'DATABASE_POOL_SIZE',production?2:4,1,12),
  autoMigrate:choice(env,'DATABASE_AUTO_MIGRATE',['0','1'],production?'0':'1')==='1',
  aiMode:portfolioGuest?(portfolioMode==='demo'?'mock':'cloud'):choice(env,'KH_AI_MODE',['mock','cloud'],'cloud'),
  videoDebug:!production&&env.KH_VIDEO_DEBUG==='1',qcDebug:!production&&env.KH_QC_DEBUG==='1',
  localCatalogPort:integer(env,'KH_LOCAL_CATALOG_PORT',0,0,65535),
  jsonLimit:integer(env,'MAX_JSON_BYTES',production?1048576:16000000,4096,16000000)})
}
export const config=configuration(process.env)
export const {home,port,host,address,origin,ffmpeg:ff}=config
export const real=false
export const hasFF=!config.features.demoWorkspace&&!config.features.portfolioWorkspace&&spawnSync(ff,['-version'],{windowsHide:true,timeout:5000,stdio:'ignore'}).status===0
if(config.features.readinessOnly&&!hasFF)invalid('FFMPEG_PATH')
