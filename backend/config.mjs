import path from 'node:path'
import {fileURLToPath} from 'node:url'
import fs from 'node:fs'
import {spawnSync} from 'node:child_process'
export const root=fileURLToPath(new URL('../',import.meta.url))
export const home=path.resolve(process.env.KH_HOME||root)
export const port=Number(process.env.KH_PORT||4286)
export const address='127.0.0.1:'+port, origin='http://'+address
export const real=false // Paid video generation is disabled in Phase 03.1.
export const ff=fs.existsSync(path.join(root,'ffmpeg.exe'))?path.join(root,'ffmpeg.exe'):'ffmpeg'
export const hasFF=spawnSync(ff,['-version'],{windowsHide:true}).status===0

