const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { createRequire } = require('node:module')
const root = path.resolve(__dirname, '..')
const app = path.join(root, 'apps/storefront')
const req = createRequire(path.join(app, 'package.json'))
const ts = req('typescript')
const states = new Map()
function compile(file, imports, globals = {}) {
  const module = { exports: {} }
  const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2021 } }).outputText
  vm.runInNewContext(js, { module, exports: module.exports, require: id => imports[id] || req(id), ...globals })
  return module.exports
}
function setup(source, status = 'idle') {
  const calls = []
  const sdk = { client: { fetch: async (...args) => { calls.push(args); return { status: 'subscribed' } } } }
  const store = { getItem: key => states.get(key) || null, setItem: (key, value) => states.set(key, value) }
  const client = compile(path.join(app, 'src/modules/marketing/lib/client.ts'), { '@lib/config': { sdk } }, { sessionStorage: store, crypto: require('node:crypto').webcrypto })
  const seeds = ['Taylor', 'taylor@example.invalid', status, 'everything']
  const component = compile(path.join(app, 'src/modules/marketing/components/newsletter-form/index.tsx'), {
    react: { useState: () => [seeds.shift(), () => {}] },
    'next/navigation': { useParams: () => ({ countryCode: 'nz' }) },
    '../../lib/client': client,
  }, { localStorage: store }).default
  return { form: component({ source }), calls }
}
function nodes(element) {
  if (!element || typeof element !== 'object') return []
  return [element, ...[element.props?.children].flat().flatMap(nodes)]
}
for (const source of ['footer_signup', 'homepage_drop_access', 'campaign_landing_page']) {
  test(source + ' submits name and consent through the shared welcome signup API', async () => {
    const { form, calls } = setup(source)
    const inputs = nodes(form).filter(x => x.type === 'input')
    const name = inputs.find(x => x.props.id === source + '-first-name')
    assert(name)
    assert.equal(name.props.required, true)
    assert.equal(name.props.autoComplete, 'given-name')
    await form.props.onSubmit({ preventDefault() {} })
    assert.equal(calls.length, 1)
    const [endpoint, options] = calls[0]
    assert.equal(endpoint, '/store/marketing/subscribe')
    assert.equal(options.method, 'POST')
    assert.equal(options.body.email, 'taylor@example.invalid')
    assert.equal(options.body.first_name, 'Taylor')
    assert.equal(options.body.source, source)
    assert.equal(options.body.consent_version, '2026-07-21-v1')
    assert.equal(options.body.country_code, 'NZ')
    assert.equal(typeof options.body.session_id, 'string')
  })
}
test('preference changes preserve first name and signup source', async () => {
  const { form, calls } = setup('footer_signup', 'success')
  const footwear = nodes(form).find(x => x.type === 'button' && x.props.children === 'Footwear')
  await footwear.props.onClick()
  assert.equal(calls[0][1].body.first_name, 'Taylor')
  assert.equal(calls[0][1].body.source, 'footer_signup')
  assert.equal(calls[0][1].body.preference, 'footwear')
})
