// Read-only acceptance check for local or hosted storefront caching.
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const origin = process.argv[2] || 'http://localhost:8016'
const requireEdge = process.argv.includes('--require-edge-hit')
const paths = ['/', '/products/asics-onitsuka-tiger-mexico-66-kill-bill', '/products/birkenstock-boston-soft-footbed-suede-taupe', '/faq']
async function read(path, cookie) {
  const start = performance.now()
  const response = await fetch(new URL(path, origin), {
    headers: cookie ? { cookie } : {}, redirect: 'manual',
    signal: AbortSignal.timeout(45000),
  })
  const html = await response.text()
  return {
    status: response.status, cacheControl: response.headers.get('cache-control'),
    edge: response.headers.get('cf-cache-status'), next: response.headers.get('x-nextjs-cache'),
    age: response.headers.get('age'), ms: Math.round(performance.now() - start),
    hash: createHash('sha256').update(html).digest('hex'), html,
  }
}
;(async () => {
  const report = []
  for (const path of paths) {
    await read(path)
    const guest = await read(path)
    assert.equal(guest.status, 200, path)
    if (path.startsWith('/products/')) assert(guest.html.includes('data-testid="product-container"'), `${path}: missing product content`)
    assert(!/:E\{\"digest\":/.test(guest.html), `${path}: streamed server render error`)
    const ttl = (guest.cacheControl || '').match(/s-maxage=(\d+)\b/)
    assert(ttl && Number(ttl[1]) <= 3600, `${path}: missing or excessive shared-cache freshness`)
    assert.doesNotMatch(guest.cacheControl, /private|no-store/, path)
    const shopperA = await read(path, '_medusa_cart_id=cache_probe_a; _medusa_jwt=cache_probe_a')
    const shopperB = await read(path, '_medusa_cart_id=cache_probe_b; _medusa_jwt=cache_probe_b')
    assert.equal(shopperA.hash, guest.hash, `${path}: shopper data entered public HTML`)
    assert.equal(shopperB.hash, guest.hash, `${path}: shopper data entered public HTML`)
    assert(!guest.html.includes('cache_probe_'))
    if (requireEdge) assert.equal(guest.edge, 'HIT', `${path}: expected CDN HIT`)
    report.push({ path, cacheControl: guest.cacheControl, edge: guest.edge, next: guest.next, age: guest.age, warmMs: guest.ms, identicalAcrossCookies: true })
  }
  for (const path of ['/cart', '/account', '/checkout', '/order/latest/confirmed']) {
    const response = await read(path)
    assert.match(response.cacheControl || '', /private|no-store/, path)
    assert.notEqual(response.edge, 'HIT', `${path}: private page cached by CDN`)
    report.push({ path, status: response.status, cacheControl: response.cacheControl, edge: response.edge })
  }
  console.log(JSON.stringify({ origin, passed: true, report }, null, 2))
})().catch(error => { console.error(error); process.exitCode = 1 })
