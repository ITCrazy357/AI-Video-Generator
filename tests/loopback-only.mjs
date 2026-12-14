// Entrypoint only for Phase 03.1 integration tests. Never forwards to the network.
import assert from 'node:assert/strict'
const fixture=process.argv[2]
assert.match(fixture,/^http:\/\/127\.0\.0\.1:\d+$/)
const transport=globalThis.fetch
globalThis.fetch=(url,opts)=>{
 const u=new URL(url)
 if(u.origin===fixture&&u.pathname==='/models'&&!opts.headers)return transport(url,opts)
 assert(['openrouter.ai','api.openai.com'].includes(u.hostname))
 return transport(fixture+u.pathname,opts)
}
process.env.KH_TEXT_LIVE='1' // Only after installing the loopback-only transport.
await import('../app.mjs')
