// Kiểm tra thủ công trên Demo công khai. Không đưa vào npm test ngoại tuyến.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { performance } from 'node:perf_hooks'

const origin = 'https://khung-hinh-portfolio.onrender.com'
const timings = []
async function request(path, expected, options = {}) {
  const start = performance.now()
  const response = await fetch(origin + path, {
    ...options, redirect: 'error', signal: AbortSignal.timeout(120_000)
  })
  const data = Buffer.from(await response.arrayBuffer())
  timings.push({ path, status: response.status, ms: Math.round(performance.now() - start) })
  assert.equal(response.status, expected, path)
  return { data, headers: response.headers }
}

async function json(path, options) {
  const { data, headers } = await request(path, 200, options)
  assert.match(headers.get('content-type') || '', /^application\/json/i, path)
  return JSON.parse(data.toString())
}

async function verify() {
  const ready = await json('/ready')
  assert.equal(ready.ok, true)
  assert.equal(ready.appMode, 'demo')
  const health = await json('/health')
  assert.equal(health.ok, true)
  assert.equal(health.appMode, 'demo')
  assert.equal(health.liveText, 'disabled')
  const config = await json('/demo/config')
  assert.equal(config.mode, 'demo')
  assert.equal(config.repository, 'https://github.com/ITCrazy357/AI-Video-Generator')
  const home = await request('/', 200)
  assert.match(home.data.toString(), /DEMO MODE/)
  assert.match(home.data.toString(), /frontend\/demo\/portfolio\.js/)
  if (process.argv.includes('--match')) {
    const script = await request('/frontend/demo/portfolio.js', 200)
    for (const [file, response] of [['portfolio.html', home], ['portfolio.js', script]]) {
      const local = await readFile(new URL('../frontend/demo/' + file, import.meta.url), 'utf8')
      const normalize = value => value.replaceAll('\r\n', '\n')
      assert.ok(normalize(response.data.toString()) === normalize(local),
        file + ' trên Render khác checkout hiện tại. Kiểm tra phiên bản đã deploy.')
    }
  }
  const samples = await json('/portfolio-media/samples.r1.json')
  assert.deepEqual(samples.map(s => s.key).sort(), ['product', 'train', 'water'])

  for (const name of ['train.r1.mp4', 'product.r1.mp4', 'water.r1.mp4', 'score.r1.m4a']) {
    const part = await request('/portfolio-media/' + name, 206, {
      headers: { Range: 'bytes=128-255', 'Accept-Encoding': 'identity' }
    })
    assert.equal(part.data.length, 128, name)
    const range = /^bytes 128-255\/(\d+)$/.exec(part.headers.get('content-range') || '')
    assert.ok(range && Number(range[1]) > 255, name)
    assert.match(part.headers.get('content-type') || '', name.endsWith('mp4') ? /^video\/mp4/ : /^audio\/mp4/)
  }

  // Chỉ gửi một yêu cầu tới Mock sau khi xác nhận đúng chế độ.
  const sample = samples[0]
  const mock = await json('/demo/mock', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ step: 'ideas', title: sample.title, idea: sample.idea, genre: sample.genre })
  })
  assert.equal(mock.mode, 'mock')
  assert.equal(mock.cost, 0)
  assert.equal(mock.result.ideas.length, 3)
}

try {
  await verify()
  console.log('PASS · Khung Hình Demo', origin)
} catch (error) {
  console.error(error.message, error.cause?.message || '')
  process.exitCode = 1
} finally {
  console.table(timings)
}
