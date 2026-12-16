const { test, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { createRequire } = require('node:module')
const root = path.resolve(__dirname, '../apps/storefront/src')
const ts = createRequire(path.resolve(__dirname, '../apps/storefront/package.json'))('typescript')
let catalogue, searchIds, failSearch, calls
const sdk = { client: { fetch: async (route, args) => {
  calls.push({route, args})
  if (route === '/store/search') {
    if (failSearch) throw new Error('search offline')
    const { take, skip } = args.body.pagination
    return { results: [{ hits: searchIds.slice(skip, skip + take).map(id => ({ id, document: { id, title: id, handle: id, brand: 'Nike' } })), metadata: { count: searchIds.length } }] }
  }
  assert.equal(route, '/store/products')
  assert.equal(args.query.q, undefined, 'must not re-run the query through basic product search')
  const q = args.query
  let products = catalogue.filter(p => !q.id || q.id.includes(p.id))
  if (q.collection_id) products = products.filter(p => q.collection_id.includes(p.collection?.id))
  const count = products.length
  products = products.slice(q.offset ?? 0, (q.offset ?? 0) + q.limit)
  return { products, count }
} } }
const modules = new Map()
function load(file) {
  if (!path.extname(file)) file += '.ts'
  file = path.resolve(file)
  if (modules.has(file)) return modules.get(file).exports
  const module = {exports:{}}; modules.set(file,module)
  const localRequire = name => {
    if (name === '@lib/config' || name === './config') return {sdk, publicSdk: sdk}
    if (name === './cookies') return {getAuthHeaders: async()=>({})}
    if (name === './regions') return {getRegion: async()=>({id:'reg_nz'}), retrieveRegion: async()=>({id:'reg_nz'})}
    if (name.includes('fulfilment-state')) return {getFulfilmentState: p=>({kind:p.collection?.id==='nz'?'nz-stock':'standard-delivery'})}
    if (name.startsWith('@lib/')) return load(path.join(root,'lib',name.slice(5)))
    if (name.startsWith('.')) return load(path.resolve(path.dirname(file),name))
    return require(name)
  }
  const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2021}}).outputText
  new Function('require','module','exports',js)(localRequire,module,module.exports)
  return module.exports
}
const {listProductsFiltered}=load(path.join(root,'lib/data/products.ts'))
const {buildProductSearchRequest,normalizeProductQuery,searchAllProductIds}=load(path.join(root,'lib/search.ts'))
beforeEach(()=>{
  catalogue=Array.from({length:260},(_,i)=>({id:`p${i}`,title:`Nike ${i}`,handle:`nike-${i}`,status:'published',thumbnail:'test.jpg',tags:[],collection:{id:i%2?'nz':'standard'},variants:[{manage_inventory:true,allow_backorder:false,inventory_quantity:5,calculated_price:{calculated_amount:i+1},options:[{value:'42',option:{title:'Size'}}]}]}))
  searchIds=catalogue.map(p=>p.id);failSearch=false;calls=[]
})
test('relevance page 22 returns late matches, keeps index order and total',async()=>{
  const result=await listProductsFiltered({countryCode:'nz',filters:{q:'nike',page:22,limit:12}})
  assert.equal(result.total,260);assert.deepEqual(result.products.map(p=>p.id),searchIds.slice(252));assert.equal(result.hasMore,false)
  assert.equal(calls.filter(c=>c.route==='/store/search').length,1)
})
test('price sorting covers all 260 matches before pagination',async()=>{
  const result=await listProductsFiltered({countryCode:'nz',filters:{q:'nike',sortBy:'price_desc',limit:12}})
  assert.equal(result.total,260);assert.equal(result.products[0].id,'p259');assert.equal(result.products[11].id,'p248')
  assert.equal(calls.filter(c=>c.route==='/store/search').length,3)
})
test('size and price facets include late matches and exclude sold-out sizes',async()=>{
  catalogue[259].variants[0].inventory_quantity=0
  const result=await listProductsFiltered({countryCode:'nz',filters:{q:'nike',sizes:['42'],priceMin:250,sortBy:'relevance'}})
  assert.equal(result.total,10);assert.equal(result.products.at(-1).id,'p258')
})
test('ships-soonest never appends unrelated NZ stock products',async()=>{
  searchIds=['p0','p1']
  const result=await listProductsFiltered({countryCode:'nz',filters:{q:'nike',sortBy:'ships_soonest',nz_stock_collection_id:'nz'}})
  assert.deepEqual(result.products.map(p=>p.id),['p1','p0'])
})
test('all-match pagination handles empty results without hydrating the catalogue',async()=>{
  searchIds=[]
  const result=await listProductsFiltered({countryCode:'nz',filters:{q:'unmatched',sortBy:'price_desc'}})
  assert.equal(result.total,0);assert.equal(calls.filter(c=>c.route==='/store/products').length,0)
})
test('search outages remain errors rather than reporting zero results',async()=>{
  failSearch=true
  await assert.rejects(()=>listProductsFiltered({countryCode:'nz',filters:{q:'nike'}}),/search offline/)
})
test('shared request keeps brands/categories/collections conjunctive',()=>{
  const request=buildProductSearchRequest(' northface   black ',12,0,{categoryIds:['jackets'],collectionIds:['nz'],tagGroups:[['nike','adidas'],['sale']],colourTagIds:['black']})
  assert.deepEqual(request.filters, {q:'northface black',$and:[{category_ids:['jackets']},{collection_id:['nz']},{tag_ids:['nike','adidas']},{tag_ids:['sale']},{tag_ids:['black']}]})
  assert.deepEqual(request.search_options,{match_strategy:'last',typo_tolerance:true})
})
test('normalises controls and bounds query length while retaining Unicode',()=>{
  assert.equal(normalizeProductQuery('  café\n  shoes  '),'café shoes')
  assert.equal(normalizeProductQuery('a'.repeat(500)).length,200)
})
test('blank queries make no search request',async()=>{
  assert.deepEqual(await searchAllProductIds('   '),[]);assert.equal(calls.length,0)
})
test('explicit product-type intent prevents matches from broad descriptions',()=>{
  assert.deepEqual(buildProductSearchRequest('birkenstock slides',5,0).filters.$and,[{product_types:['slide']}])
  assert.deepEqual(buildProductSearchRequest('jackets black',5,0).filters.$and,[{product_types:['jacket']}])
})
