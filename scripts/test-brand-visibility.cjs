const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { createRequire } = require('node:module')
const root = path.resolve(__dirname, '../apps/storefront/src')
const ts = createRequire(path.resolve(__dirname, '../apps/storefront/package.json'))('typescript')
function loader(drafted = true, sdk = {}) {
  const modules = new Map()
  function load(file) {
    if (!path.extname(file)) file += '.ts'
    file = path.resolve(file)
    if (modules.has(file)) return modules.get(file).exports
    const module = { exports: {} }; modules.set(file, module)
    let source = fs.readFileSync(file, 'utf8')
    if (file.endsWith('/brand-visibility.ts')) source = source.replace('BIRKENSTOCK_DRAFTED = true', `BIRKENSTOCK_DRAFTED = ${drafted}`)
    const localRequire = name => {
      if (name === '@lib/config') return { publicSdk: sdk }
      if (name.startsWith('@lib/')) return load(path.join(root, 'lib', name.slice(5)))
      if (name.startsWith('.')) return load(path.resolve(path.dirname(file), name))
      return require(name)
    }
    const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2021 } }).outputText
    new Function('require', 'module', 'exports', js)(localRequire, module, module.exports)
    return module.exports
  }
  return file => load(path.join(root, file))
}
test('draft hides only Birkenstock facets, retaining other brands and lines', () => {
  const { buildDynamicTagFilters } = loader()('modules/store/utils/dynamic-filter-options.ts')
  const tags = ['birkenstock', 'birkenstock-boston', 'nike', 'nike-shox'].map((value, i) => ({ id: String(i), value, products: [{ id: 'p' + i }] }))
  const result = buildDynamicTagFilters(tags)
  assert.doesNotMatch(JSON.stringify(result), /birkenstock/i)
  assert.match(JSON.stringify(result), /nike/i)
})
test('draft hides nested brand categories but preserves shared sandals category', async () => {
  const { listCategories } = loader(true, { client: { fetch: async () => ({ product_categories: [{ id: 'footwear', name: 'Footwear', handle: 'footwear', category_children: [{ id: 'b', name: 'Birkenstock', handle: 'birkenstock' }, { id: 's', name: 'Sandals & Clogs', handle: 'footwear-sandals-clogs' }] }] }) } })('lib/data/categories.ts')
  const result = await listCategories()
  assert.deepEqual(result[0].category_children.map(c => c.id), ['s'])
})
test('campaign and help references return when draft setting is turned off', () => {
  for (const drafted of [true, false]) {
    const load = loader(drafted)
    const { wrappedPairs } = load('modules/home/components/wrapped/data.ts')
    assert.equal(wrappedPairs.length, drafted ? 4 : 5)
    for (const name of ['faq', 'terms']) {
      const html = load(`modules/content/muse-static-pages/${name}.html.ts`)[name + 'Html']
      assert.equal(/birkenstock/i.test(html), !drafted)
      assert.ok(html.length > 500)
    }
  }
})
