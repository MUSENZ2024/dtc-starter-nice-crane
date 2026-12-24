const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { createRequire } = require('node:module')
const root = path.resolve(__dirname, '..')
const ts = createRequire(path.join(root, 'apps/storefront/package.json'))('typescript')
function load(file, mocks = {}, cache = new Map()) {
  file = path.resolve(file)
  if (!path.extname(file)) file += '.ts'
  if (cache.has(file)) return cache.get(file).exports
  const mod = { exports: {} }; cache.set(file, mod)
  const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2021, esModuleInterop: true } }).outputText
  new Function('require', 'module', 'exports', js)(name => {
    if (name in mocks) return mocks[name]
    if (name.startsWith('@lib/')) return load(path.join(root, 'apps/storefront/src/lib', name.slice(5)), mocks, cache)
    if (name.startsWith('.')) return load(path.resolve(path.dirname(file), name), mocks, cache)
    return require(name)
  }, mod, mod.exports)
  return mod.exports
}
const { compactProductCard, compactProductCards } = load(path.join(root, 'apps/backend/src/api/middleware/compact-product-cards.ts'))
const { getProductPrice } = load(path.join(root, 'apps/storefront/src/lib/util/get-product-price.ts'))
const { getRecommendedProducts } = load(path.join(root, 'apps/storefront/src/lib/util/product-recommendations.ts'))
function product(id, amount = 160) {
  return { id, title: 'Grey Sneaker', handle: id, status: 'published', thumbnail: 'https://example.com/shoe.webp', metadata: { brand: 'Nike', colourway: 'grey' }, options: [{ id: 'size', title: 'Size' }], variants: [{ id: `variant_${id}`, manage_inventory: true, allow_backorder: false, inventory_quantity: 3, metadata: { nz_stock_quantity: 3 }, images: [{ id: 'image_1' }], options: [{ id: 'value_1', option_id: 'size', value: 'EU 40', option: { id: 'size', title: 'Size', metadata: { unused: 'x'.repeat(400) } }, metadata: { unused: 'x'.repeat(400) } }], calculated_price: { calculated_amount: amount, original_amount: 200, currency_code: 'nzd', raw_calculated_amount: { value: String(amount), precision: 20 }, calculated_price: { id: 'price_1', price_list_type: 'sale', min_quantity: null }, original_price: { id: 'price_2' } } }] }
}
test('compact responses preserve prices, stock, size matching, images, and recommendation order', () => {
  const originals = [product('shoe_a'), product('shoe_b', 120), product('shoe_c', 80), product('shoe_d', 170), product('shoe_e', 180)]
  originals[1].variants[0].inventory_quantity = 0
  const compact = originals.map(compactProductCard)
  originals.forEach((p, i) => {
    assert.deepEqual(getProductPrice({ product: p }).cheapestPrice, getProductPrice({ product: compact[i] }).cheapestPrice)
    const v = compact[i].variants[0]
    assert.equal(v.inventory_quantity, p.variants[0].inventory_quantity)
    assert.equal(v.options[0].option_id, 'size')
    assert.equal(v.options[0].option.title, 'Size')
    assert.equal(v.options[0].value, 'EU 40')
    assert.deepEqual(v.images, p.variants[0].images)
    assert.deepEqual(v.metadata, p.variants[0].metadata)
  })
  const rank = candidates => getRecommendedProducts({ sourceProducts: [product('source')], candidates, limit: 4 }).map(p => p.id)
  assert.deepEqual(rank(compact), rank(originals))
  assert.equal(rank(compact).length, 4)
  assert(!rank(compact).includes('shoe_b'), 'out-of-stock candidate must stay excluded')
  assert(Buffer.byteLength(JSON.stringify(compact)) < Buffer.byteLength(JSON.stringify(originals)) * 0.7)
})
test('response projection is opt-in and never rewrites errors', () => {
  for (const [view, status, projected] of [[undefined, 200, false], ['card', 200, true], ['detail', 200, true], ['card', 400, false]]) {
    const body = { products: [product('shoe')], count: 1 }; let sent, nextCalls = 0
    const res = { statusCode: status, json: value => { sent = value; return res }, vary() {} }
    compactProductCards({ headers: { 'x-muse-product-view': view } }, res, () => nextCalls++)
    res.json(body)
    assert.equal(nextCalls, 1)
    assert.equal(sent.count, 1)
    assert.equal(Boolean(sent.products[0].variants[0].calculated_price.raw_calculated_amount), !projected)
  }
})
test('detail lookup makes one request; finite ID filters do not fetch empty batches', async () => {
  const calls = []; const catalogue = [product('shoe_a'), product('shoe_b'), product('shoe_c')]
  const sdk = { client: { fetch: async (url, init) => {
    calls.push({ url, ...init }); const q = init.query
    let products = catalogue.filter(p => (!q.handle || p.handle === q.handle) && (!q.id || q.id.includes(p.id)))
    return { products: products.slice(q.offset, q.offset + q.limit), count: products.length }
  } } }
  const { listProducts } = load(path.join(root, 'apps/storefront/src/lib/data/products.ts'), {
    '@lib/config': { publicSdk: sdk }, './regions': { getRegion: async () => ({ id: 'reg_nz' }), retrieveRegion: async () => ({ id: 'reg_nz' }) },
    '@lib/search': {}, '@lib/util/fulfilment-state': {}, '@lib/util/sort-products': {},
  })
  const { PRODUCT_DETAIL_FIELDS, PRODUCT_CANDIDATE_FIELDS } = load(path.join(root, 'apps/storefront/src/lib/data/product-fields.ts'))
  const result = await listProducts({ countryCode: 'nz', queryParams: { handle: 'shoe_a', fields: PRODUCT_DETAIL_FIELDS } })
  assert.equal(result.response.products.length, 1)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].query.limit, 1)
  assert.equal(calls[0].next.revalidate, 3600)
  assert.equal(calls[0].headers['x-muse-product-view'], 'detail')
  calls.length = 0
  const many = await listProducts({ countryCode: 'nz', queryParams: { id: catalogue.map(p => p.id), fields: PRODUCT_DETAIL_FIELDS } })
  assert.equal(many.response.products.length, 3)
  assert.equal(calls.length, 2)
  assert.deepEqual(calls.map(c => c.query.limit), [2, 1])
  calls.length = 0
  await listProducts({ countryCode: 'nz', queryParams: { id: ['shoe_a'], fields: PRODUCT_CANDIDATE_FIELDS, limit: 1 }, revalidateSeconds: 3600 })
  assert.equal(calls[0].headers['x-muse-product-view'], 'card')
  assert.equal(calls[0].next.revalidate, 3600)
})
