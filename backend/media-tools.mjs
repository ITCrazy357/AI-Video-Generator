import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const tools = fileURLToPath(new URL('../tools/', import.meta.url))

// Resolve relative to the application, even when a worker uses a project as cwd.
export function mediaTools(env = process.env, directory = tools, platform = process.platform) {
 function bundled(name) {
  const exe = join(directory, name + '.exe')
  return platform === 'win32' && existsSync(exe) ? exe : name
 }
 return {
  ffmpeg: env.FFMPEG_PATH || bundled('ffmpeg'),
  ffprobe: env.FFPROBE_PATH || env.KH_FFPROBE || bundled('ffprobe')
 }
}
