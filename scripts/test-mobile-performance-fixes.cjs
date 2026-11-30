const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {createRequire} = require('node:module');
const app=path.resolve(__dirname,'../apps/storefront');
const req=createRequire(path.join(app,'package.json'));
const ts=req('typescript');
function load(file,stubs={}) {
  const mod={exports:{}};
  const code=ts.transpileModule(fs.readFileSync(path.join(app,'src',file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInThisContext('(function(require,module,exports){'+code+'\n})')((id)=>id in stubs?stubs[id]:req(id),mod,mod.exports);
  return mod.exports;
}
(async()=>{
const helpers=load('lib/util/collection-destinations.ts');
const {hasAppliedPromotion}=load('lib/util/applied-promotion.ts');
assert.equal(hasAppliedPromotion({promotions:[{id:'p',code:'WELCOME'}],items:[{adjustments:[{code:'WELCOME',amount:20}]}]},' welcome '),true);
assert.equal(hasAppliedPromotion({promotions:[{id:'p',code:'WELCOME'}],items:[{adjustments:[{code:'DUO',amount:30}]}]},'WELCOME'),false);
assert.equal(hasAppliedPromotion({promotions:[{id:'p',code:'WELCOME'}],items:[{adjustments:[{code:'WELCOME',amount:0}]}]},'WELCOME'),false);
assert.equal(hasAppliedPromotion({promotions:[{id:'p',code:'SHIP'}],shipping_methods:[{adjustments:[{promotion_id:'p',amount:7}]}]},'SHIP'),true);
assert.equal(hasAppliedPromotion({},'WELCOME'),false);
let calls=[];
const collections=load('lib/data/collections.ts',{'@lib/util/collection-destinations':helpers,'@lib/config':{sdk:{client:{fetch:async(url,opts)=>{calls.push(opts);return {collections:opts.query?.handle?[]:[{id:'c',handle:'\tnz-stock'}]}}}}}});
assert.equal((await collections.listCollections()).collections[0].handle,'nz-stock');
assert.equal((await collections.getCollectionByHandle('nz-stock')).id,'c');
let collectionCount=0;
const route=load('app/[countryCode]/(main)/collections/[handle]/page.tsx',{
 'next/navigation':{notFound:()=>{throw Error('404')},redirect:(url)=>{throw Object.assign(Error(url),{redirect:url})}},
 '@lib/data/collections':{getCollectionByHandle:async()=>({id:'c',title:'Sale'}),listCollections:async()=>({collections:[]})},
 '@lib/data/products':{listProducts:async()=>({response:{count:collectionCount,products:[]}})},
 '@lib/util/collection-destinations':helpers,'@lib/data/regions':{listRegions:async()=>[]},'@modules/collections/templates':{default:()=>null}
});
for(const [handle,destination] of Object.entries(helpers.emptyCollectionDestinations)){
 await assert.rejects(route.default({params:Promise.resolve({handle,countryCode:'nz'}),searchParams:Promise.resolve({})}),e=>e.redirect===destination);
}
collectionCount=1;
assert(await route.default({params:Promise.resolve({handle:'sale',countryCode:'nz'}),searchParams:Promise.resolve({})}));
collectionCount=0;
await assert.rejects(route.default({params:Promise.resolve({handle:'sale',countryCode:'au'}),searchParams:Promise.resolve({})}),e=>e.redirect==='/au/clearance');
const sitemap=load('app/sitemap.ts',{
 '@lib/data/categories':{listCategories:async()=>[{handle:'boots'}]},
 '@lib/data/collections':{listCollections:async()=>({collections:[{id:'empty',handle:'sale'},{id:'full',handle:'\tnz-stock'}]})},
 '@lib/data/products':{listProducts:async({queryParams:q})=>({response:{count:q.collection_id?.[0]==='empty'?0:1,products:q.collection_id?[]:[{handle:'shoe'}]}})},
 '@lib/util/env':{getBaseURL:()=> 'https://musenz.com'},'@lib/util/collection-destinations':helpers
});
const urls=(await sitemap.default()).map(x=>x.url);
assert(!urls.includes('https://musenz.com/collections/sale'));
assert(urls.includes('https://musenz.com/collections/nz-stock'));
assert(urls.every(u=>!/[\t\n ]/.test(u)));
console.log('PASS: applied-discount verification, shipping savings, unrelated/zero discounts, legacy handle lookup, four empty-collection redirects, populated sitemap entries and clean URLs');
})().catch(e=>{console.error(e);process.exit(1)});
