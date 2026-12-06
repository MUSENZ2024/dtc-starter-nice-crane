const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { createRequire } = require('node:module')
const root = path.resolve(__dirname, '..')
const req = createRequire(path.join(root, 'apps/storefront/package.json'))
const ts = req('typescript')
const file = path.join(root, 'apps/storefront/src/app/api/email-fonts/[font]/route.ts')
function load(fetch) {
  const module = { exports: {} }
  const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  vm.runInNewContext(js, { module, exports: module.exports, fetch, Response, Set })
  return font => module.exports.GET(new Request('https://musenz.com/api/email-fonts/' + font), { params: Promise.resolve({ font }) })
}

test('serves every licensed font with exact bytes, MIME and CORS', async () => {
  for (const name of ['barlow-400.woff', 'barlow-600.woff', 'barlow-700.woff', 'barlow-condensed-700.woff', 'Barlow-OFL.txt']) {
    const bytes = fs.readFileSync(path.join(root, 'apps/storefront/public/email-fonts', name))
    const get = load(async (url, options) => {
      assert.equal(url, 'https://musenz.com/email-fonts/' + name)
      assert.equal(options.next.revalidate, 86400)
      return new Response(bytes)
    })
    const response = await get(name.endsWith('.woff') ? name.slice(0, -5) : 'license')
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('access-control-allow-origin'), '*')
    assert.equal(response.headers.get('content-type'), name.endsWith('.woff') ? 'font/woff' : 'text/plain; charset=utf-8')
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes)
  }
})
test('rejects unknown names and paths without fetching', async () => {
  const get = load(() => { throw Error('must not fetch') })
  for (const name of ['unknown.woff', '../.env', 'https://example.com/font.woff']) assert.equal((await get(name)).status, 404)
})
test('returns a clean error when the public asset is unavailable', async () => {
  const get = load(async () => new Response('missing', { status: 404 }))
  assert.equal((await get('barlow-400.woff')).status, 502)
})
test('returns a clean error on upstream network failure', async () => {
  const get = load(async () => { throw Error('network failure') })
  assert.equal((await get('barlow-400.woff')).status, 502)
})
