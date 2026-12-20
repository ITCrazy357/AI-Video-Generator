import assert from 'node:assert/strict'
const base=process.env.KH_FIXTURE_134
assert.equal(process.env.NODE_ENV,'test')
process.argv.push('--local-launcher')
assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/)
const transport=globalThis.fetch
globalThis.fetch=(url,opts)=>{
 const u=new URL(url)
 assert.equal(u.protocol,'https:')
 assert.equal(opts.redirect,'error')
 assert(['api.openai.com','api-singapore.klingai.com','p2-kling.klingai.com'].includes(u.host))
 if(u.hostname==='p2-kling.klingai.com')assert(!opts.headers)
 return transport(base+u.pathname+u.search,opts)
}
