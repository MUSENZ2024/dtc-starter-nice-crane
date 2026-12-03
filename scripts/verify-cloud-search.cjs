#!/usr/bin/env node
// Read-only post-deployment acceptance. Uses the same request builder as both storefront surfaces.
// node scripts/verify-cloud-search.cjs <catalogue-snapshot.json> <report.json>
const fs=require('node:fs'),path=require('node:path'),{createRequire}=require('node:module')
const repo=path.resolve(__dirname,'..'),req=createRequire(path.join(repo,'apps/storefront/package.json')),ts=req('typescript')
const env=path.join(repo,'apps/storefront/.env.local')
if(fs.existsSync(env))for(const line of fs.readFileSync(env,'utf8').split('\n')){const m=line.match(/^([A-Z_0-9]+)=(.*)$/);if(m&&!process.env[m[1]])process.env[m[1]]=m[2].replace(/^['"]|['"]$/g,'')}
const sdk=new (req('@medusajs/js-sdk').default)({baseUrl:process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL,publishableKey:process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY})
function load(file,imports){const m={exports:{}};new Function('exports','require','module',ts.transpileModule(fs.readFileSync(path.join(repo,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2021}}).outputText)(m.exports,name=>imports?.[name]??require(name),m);return m.exports}
const {buildProductSearchRequest,searchProductIndex}=load('apps/storefront/src/lib/search.ts',{'./config':{sdk}})
const {toProductSearchDocument}=load('apps/backend/src/lib/product-search-document.ts')
;(async()=>{
 const snapshot=JSON.parse(fs.readFileSync(process.argv[2],'utf8'))
 const expected=snapshot.products.flatMap(p=>toProductSearchDocument(p)?[p.id]:[])
 const indexed=[]
 for(let skip=0;;skip+=100){const body={...buildProductSearchRequest('',100,skip),filters:{}};const r=(await sdk.client.fetch('/store/search',{method:'POST',body})).results[0];indexed.push(...r.hits.map(h=>h.id));if(skip+r.hits.length>=r.metadata.count)break;if(!r.hits.length)throw new Error('Index pagination stopped early')}
 const checks=[]
 for(const query of ['birks','berkenstock','northface','tnf','addidas','slides','jackets','nb 9060','nike black','salomon','bags','watches']){
  try{const r=await searchProductIndex(query,20);const titles=r.hits.map(h=>h.document.title);const forbidden=query==='slides'?titles.some(t=>/\bboston\b/i.test(t)):query==='jackets'?titles.some(t=>/\bvest\b/i.test(t)):false;checks.push({query,count:r.metadata.count,passed:r.metadata.count>0&&!forbidden,titles:titles.slice(0,5)})}catch(e){checks.push({query,passed:false,error:e.message})}
 }
 const missing=expected.filter(id=>!indexed.includes(id)),hidden=snapshot.products.filter(p=>!toProductSearchDocument(p)&&indexed.includes(p.id)).map(p=>p.id)
 const report={checked_at:new Date().toISOString(),indexedCount:indexed.length,expectedSnapshotCount:expected.length,missing,unexpectedHiddenProducts:hidden,checks,passed:!missing.length&&!hidden.length&&checks.every(c=>c.passed)}
 fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1
})().catch(e=>{console.error(e.message);process.exitCode=1})
