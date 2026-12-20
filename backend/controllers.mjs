import {audio} from './audio.mjs'
import {pipeline} from './pipeline/api.mjs'
import {timeline} from './timeline.mjs'
import {quality} from './quality.mjs'
import {production} from './video-production.mjs'
import {board} from './storyboard.mjs'
import {manage,guard} from './access.mjs'
import {aiSettings} from './ai/settings.mjs'
import {sample} from './samples.mjs'
import {library} from './library.mjs'
import {studio} from './text/workflow.mjs'
import {list,detail,history,read} from './repository.mjs'
import {change,assemble} from './services.mjs'
import {migrate} from './migration.mjs'
import {start,poll,reconcile} from './jobs.mjs'
import {snapshot,snapshots,restore,databaseBackup} from './recovery.mjs'
import {invoke} from './providers.mjs'
import {check} from './errors.mjs'
import {text} from './validators.mjs'
export const routes=new Map([
 ['timeline',timeline],['audio',audio],['quality',quality],['production',production],['board',board],['sample',sample],['library',library],['studio',studio],
 ['list',async b=>await list(text(b.q))],['get',async b=>await detail(b.id)],
 ...['create','save','rename','duplicate','archive','delete','restore','select'].map(op=>[op,async b=>await change(op,b)]),
 ['history',async b=>await history(b.id)],['script',async b=>await read(b.id,b.rev)],
 ['migrate',async b=>await migrate(b.raw)],['join',assemble],
 ['start',start],['poll',poll],['reconcile',reconcile],
 ['ideas',(b,k)=>invoke('ideas',b,k)],['write',(b,k)=>invoke('write',b,k)],
 ['snapshots',async b=>await snapshots(b.id)],['snapshot',async b=>await snapshot(b,false)],['backup',async b=>await snapshot(b,true)],
 ['recover',restore],['database-backup',databaseBackup]
])
export async function dispatch(path,b,key,client){
 if(path==='access'&&b)return manage(b,key,client)
 if(path==='ai-settings'&&b)return aiSettings(b,key,client)
 if(path==='pipeline'&&b)return pipeline(b,client)
 if(['start','poll'].includes(path)){
  const access=guard(client,'video',path==='start'?'generate':'poll')
  check(access.mode==='mock','Tạo và kiểm tra Kling trong bước Clip của dự án.',403)
 }
 if(['ideas','write'].includes(path))guard(client,'text',path==='ideas'?'ideas':'screenplay')
 check(routes.has(path)&&b&&typeof b==='object','Yêu cầu không hợp lệ.')
 if(!['sample','list','create','migrate','database-backup','ideas','write'].includes(path))check(typeof b.id==='string')
 if(path==='audio')return audio(b,client)
 if(path==='quality')return quality(b,client)
 if(path==='production')return production(b,client)
 if(path==='board')return await board(b,client)
 if(path==='studio')return studio(b,client,b.op==='connect'?key:undefined)
 return routes.get(path)(b)
}


