const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { createRequire } = require('node:module')
const root = path.resolve(__dirname, '..')
const backendRequire = createRequire(path.join(root, 'apps/backend/package.json'))
const storefrontRequire = createRequire(path.join(root, 'apps/storefront/package.json'))
const ts = backendRequire('typescript')
const { NextRequest } = storefrontRequire('next/server')
const cache = new Map()
function load(relative) {
  const filename = path.join(root, relative)
  if (cache.has(filename)) return cache.get(filename).exports
  const module = { exports: {} }
  cache.set(filename, module)
  const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2021 } }).outputText
  const localRequire = name => name.startsWith('.') ? load(path.relative(root, path.resolve(path.dirname(filename), name + '.ts'))) : storefrontRequire(name)
  vm.runInThisContext('(function(require,module,exports){' + code + '\n})', { filename })(localRequire, module, module.exports)
  return module.exports
}
async function main() {
  process.env.JWT_SECRET = 'handoff-test-only'
  process.env.MUSE_ANALYTICS_GATE_PASSWORD = 'analytics-test-only'
  process.env.MUSE_MARKETING_GATE_PASSWORD = 'marketing-test-only'
  process.env.MUSE_ANALYTICS_MEDUSA_KEY = 'test-key'
  process.env.MUSE_MARKETING_MEDUSA_KEY = 'test-key'
  const sessions = load('apps/storefront/src/lib/dashboard-session.ts')
  const grants = load('apps/backend/src/lib/dashboard-access.ts')
  const admin = load('apps/backend/src/api/admin/dashboard-access/route.ts')
  const responseStub = () => ({ statusCode: 200, setHeader() {}, status(code) { this.statusCode = code; return this }, json(body) { this.body = body; return this } })
  const denied = responseStub()
  await admin.GET({ query: { dashboard: 'analytics' }, auth_context: { actor_type: 'api-key', actor_id: 'key_test' } }, denied)
  assert.equal(denied.statusCode, 403)
  const allowed = responseStub()
  await admin.GET({ query: { dashboard: 'marketing' }, auth_context: { actor_type: 'user', actor_id: 'user_test' } }, allowed)
  assert.equal(allowed.statusCode, 200)
  const destination = new URL(allowed.body.url)
  assert.equal(destination.origin + destination.pathname, 'https://musenz.com/marketing')
  assert.equal(grants.verifyDashboardGrant(new URLSearchParams(destination.hash.slice(1)).get('medusa'), 'marketing'), true)
  const exchange = load('apps/storefront/src/app/api/dashboard-session/route.ts')
  const analytics = load('apps/storefront/src/app/api/analytics/route.ts')
  const marketing = load('apps/storefront/src/app/api/marketing/[...path]/route.ts')
  const token = sessions.createDashboardSession('analytics')
  const req = (cookie, header = 'medusa-session') => new NextRequest('https://musenz.com/api/analytics', { headers: { cookie: `muse_analytics_medusa=${cookie}`, 'x-gate-token': header } })
  assert.equal(sessions.hasDashboardSession(req(token), 'analytics'), true)
  assert.equal(sessions.hasDashboardSession(req(token), 'marketing'), false)
  assert.equal(sessions.hasDashboardSession(req(token + 'x'), 'analytics'), false)
  const now = Date.now
  Date.now = () => now() + 8 * 60 * 60_000 + 1
  assert.equal(sessions.hasDashboardSession(req(token), 'analytics'), false)
  Date.now = now
  assert.equal((await analytics.GET(req(''))).status, 401)
  assert.equal((await marketing.GET(new NextRequest('https://musenz.com/api/marketing/control'), { params: Promise.resolve({ path: ['control'] }) })).status, 401)
  const originalFetch = global.fetch
  let calls = 0
  global.fetch = async (_url, init) => {
    calls++
    assert.equal(init.redirect, 'manual') // Compatible with Cloudflare's existing deployment settings.
    const body = JSON.parse(init.body)
    return new Response(JSON.stringify({ dashboard: body.dashboard }), { status: grants.verifyDashboardGrant(body.token, body.dashboard) ? 200 : 401 })
  }
  const post = (dashboard, token, origin = 'https://musenz.com') => exchange.POST(new NextRequest('https://musenz.com/api/dashboard-session', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify({ dashboard, token }) }))
  assert.equal((await post('analytics', 'invalid', 'https://attacker.example')).status, 403)
  assert.equal(calls, 0)
  assert.equal((await post('analytics', 'invalid')).status, 401)
  assert.equal((await post('marketing', grants.createDashboardGrant('analytics', 'user_test'))).status, 401)
  const success = await post('analytics', grants.createDashboardGrant('analytics', 'user_test'))
  assert.equal(success.status, 200)
  const cookie = success.headers.get('set-cookie')
  for (const flag of ['HttpOnly', 'Secure', 'SameSite=strict', 'Path=/api/analytics']) assert.ok(cookie.includes(flag), flag)
  global.fetch = async () => new Response(JSON.stringify({ sales: {} }), { status: 200 })
  assert.equal((await analytics.GET(req(token))).status, 200)
  assert.equal((await analytics.GET(req(token, 'wrong-password'))).status, 401)
  assert.equal((await analytics.GET(req('', 'analytics-test-only'))).status, 200)
  global.fetch = originalFetch
  console.log('Dashboard access checks passed: scoped sessions, tampering, expiry, origin checks, verified handoff, cookie flags, proxy authentication and password fallback.')
}
main().catch(error => { console.error(error); process.exitCode = 1 })
