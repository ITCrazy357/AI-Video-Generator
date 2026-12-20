import fs from 'node:fs'
import {resolve,extname,posix} from 'node:path'
import {root,config} from '../config.mjs'
import {local,clip} from '../storage.mjs'
import {productionFile} from '../video-media.mjs'
import {timelineFile} from '../timeline-media.mjs'
import {qualityFile} from '../quality.mjs'
import {pipelineFile} from '../pipeline/delivery.mjs'

const features={
 home:['index.html','ui.js','dashboard.css'],
 studio:['studio.html','studio.js','studio.css'],
 library:['library.html','library.js','library.css'],
 settings:['api-settings.html','api-settings.js','model-center.js','text-test.js','text-results.js','ai.css'],
 storyboard:['storyboard.html','storyboard.js','storyboard.css','board-pdf.js'],
 production:['video-production.html','video-production.js','video-production.css'],
 quality:['quality.html','quality.js','quality.css','quality-compare.js'],
 timeline:['timeline.html','timeline.js','timeline.css','audio-workspace.js','audio-workspace.css','audio-waveform.js'],
 pipeline:['pipeline.html','pipeline.js','pipeline.css','story.js','story.css','connections.js','projects.js','workspace.js']
}
const featureFiles=Object.entries(features).flatMap(([feature,files])=>files.map(file=>'frontend/local/'+feature+'/'+file))
const pageFiles=new Map(featureFiles.filter(file=>file.endsWith('.html')).map(file=>[posix.basename(file),file]))
export const pages=new Set(pageFiles.keys())
const publicFiles=new Set([
 ...featureFiles.filter(file=>!file.endsWith('.html')),
 ...['ai-ui.js','board-media.js','timeline-preview.js','demo-tour.js','demo-tour.css','design.css','shell.css','shell.js'].map(file=>'frontend/common/'+file),
 'frontend/local/demo-tour.js','shared/story.mjs',
 ...['ai-contract.mjs','creative.mjs','planning.mjs','camera.mjs','production.mjs','timeline-model.mjs','audio-model.mjs','subtitle-model.mjs','export-profile.mjs','pipeline.mjs'].map(file=>'shared/'+file)
])
const aliases=new Map([...publicFiles].map(file=>[posix.basename(file),file]))
const types={
 '.html':'text/html;charset=utf-8','.css':'text/css;charset=utf-8','.js':'text/javascript;charset=utf-8','.mjs':'text/javascript;charset=utf-8',
 '.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.wav':'audio/wav','.mp3':'audio/mpeg','.m4a':'audio/mp4','.aac':'audio/aac','.flac':'audio/flac','.ogg':'audio/ogg','.zip':'application/zip','.webm':'video/webm','.mov':'video/quicktime','.mkv':'video/x-matroska','.avi':'video/x-msvideo','.mp4':'video/mp4'
}
export function assetPath(name){
 const media=clip.test(name)||productionFile.test(name)||qualityFile.test(name)||timelineFile.test(name)||pipelineFile.test(name)
 if(media)return local(name)
 const file=pageFiles.get(name)||(publicFiles.has(name)?name:null)
 return file?resolve(root,file):null
}
export function serveAsset(req,res,name,send){
 if(pages.has(name)&&!config.features.portfolioGuest&&!(config.mode==='test'&&!config.localControl&&config.aiMode==='mock'))name='workspace.html'
 const target=aliases.get(name)
 if(target){res.writeHead(307,{Location:'/'+target});res.end();return}
 const file=name==='workspace.html'&&!config.features.portfolioGuest?resolve(root,'frontend/local/pipeline/workspace.html'):assetPath(name)
 const stat=file&&fs.statSync(file,{throwIfNoEntry:false})
 if(!stat?.isFile())return send({},404)
 const size=stat.size
 let start=0,end=size-1,status=200
 if(req.headers.range){
  const m=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range)
  start=m?Number(m[1]):-1
  end=m?.[2]?Math.min(Number(m[2]),end):end
  if(!m||!Number.isSafeInteger(start)||start>=size||end<start){
   res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return
  }
  status=206
  res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)
 }
 res.writeHead(status,{'Content-Type':types[extname(name)]||'application/octet-stream','Accept-Ranges':'bytes','Content-Length':end-start+1})
 if(req.method==='HEAD'||size===0){res.end();return}
 fs.createReadStream(file,{start,end}).on('error',()=>res.destroy()).pipe(res)
}
