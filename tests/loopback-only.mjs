// Provider integration test entrypoint. It only forwards to the loopback fixture.
import assert from 'node:assert/strict'
const fixture=process.argv[2]
assert.match(fixture,/^http:\/\/127\.0\.0\.1:\d+$/)
const transport=globalThis.fetch
globalThis.fetch=(url,opts)=>{
 const u=new URL(url)
 if(u.origin===fixture&&u.pathname==='/models'&&!opts.headers)return transport(url,opts)
 assert(['api.openai.com'].includes(u.hostname))
 return transport(fixture+u.pathname+u.search,opts)
}
process.env.KH_TEXT_LIVE=process.argv.includes('--local-launcher')?'0':'1' // Only after installing the loopback-only transport.
process.env.NODE_ENV='test'
await import('../app.mjs')
