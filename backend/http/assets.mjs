import fs from 'node:fs'
import {resolve,extname} from 'node:path'
import {root} from '../config.mjs'
import {local,clip} from '../storage.mjs'
import {productionFile} from '../video-media.mjs'
import {timelineFile} from '../timeline-media.mjs'
import {qualityFile} from '../quality.mjs'

export const pages=new Set(['index.html','studio.html','library.html','api-settings.html','storyboard.html','video-production.html','quality.html','timeline.html'])
const scripts=new Set([
 'ui.js','studio.js','library.js','creative.mjs','ai-contract.mjs','ai-ui.js','api-settings.js','storyboard.js',
 'planning.mjs','camera.mjs','production.mjs','board-media.js','board-pdf.js','video-production.js','quality.js','quality-compare.js','timeline.js','timeline-model.mjs','timeline-preview.js','audio-model.mjs','subtitle-model.mjs','audio-workspace.js','audio-waveform.js'
])
const styles=new Set(['studio.css','library.css','ai.css','storyboard.css','video-production.css','quality.css','timeline.css','audio-workspace.css'])
const types={
 '.html':'text/html;charset=utf-8','.css':'text/css;charset=utf-8','.js':'text/javascript;charset=utf-8','.mjs':'text/javascript;charset=utf-8',
 '.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.wav':'audio/wav','.mp3':'audio/mpeg','.m4a':'audio/mp4','.aac':'audio/aac','.flac':'audio/flac','.ogg':'audio/ogg','.zip':'application/zip','.webm':'video/webm','.mov':'video/quicktime','.mkv':'video/x-matroska','.avi':'video/x-msvideo','.mp4':'video/mp4'
}
export function assetPath(name){
 const media=clip.test(name)||productionFile.test(name)||qualityFile.test(name)||timelineFile.test(name)
 if(media)return local(name)
 if(pages.has(name)||scripts.has(name)||styles.has(name))return resolve(root,name)
 return null
}
export function serveAsset(req,res,name,send){
 const file=assetPath(name)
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
