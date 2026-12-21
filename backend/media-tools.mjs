import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const tools = fileURLToPath(new URL('../tools/', import.meta.url))

// Resolve relative to the application, even when a worker uses a project as cwd.
export function mediaTools(env = process.env, directory = tools, platform = process.platform) {
 function bundled(name) {
  if (platform !== 'win32') return name
  const file = name + '.exe'
  return [join(directory, file), join(directory, '..', file)].find(p => existsSync(p)) || name
 }
 return {
  ffmpeg: env.FFMPEG_PATH || bundled('ffmpeg'),
  ffprobe: env.FFPROBE_PATH || env.KH_FFPROBE || bundled('ffprobe')
 }
}
