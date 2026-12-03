#!/usr/bin/env node
// Read-only catalogue audit. Usage: node scripts/audit-product-search.cjs snapshot.json output.json
const fs = require('node:fs')
const path = require('node:path')
const { createRequire } = require('node:module')
const ts = createRequire(path.resolve(__dirname, '../apps/backend/package.json'))('typescript')
const source = path.resolve(__dirname, '../apps/backend/src/lib/product-search-document.ts')
const compiled = ts.transpileModule(fs.readFileSync(source, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2021 } }).outputText
const m = { exports: {} }; new Function('exports', 'require', 'module', compiled)(m.exports, require, m)
const { toProductSearchDocument, normalizeSearchText } = m.exports
const snapshot = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
const products = snapshot.products
const documents = products.flatMap(product => { const document = toProductSearchDocument(product); return document ? [document] : [] })
const tokens = document => normalizeSearchText([document.title, document.subtitle, document.description, document.brand, document.keywords, ...document.category_names, ...document.tag_values].join(' ')).split(' ')
const match = (document, query) => normalizeSearchText(query).split(' ').every(term => tokens(document).includes(term))
const queries = ['slides', 'sandals', 'birks', 'berkenstock', 'northface', 'tnf', 'jackets', 'puffers', 'addidas', 'nb 9060', 'sneakers', 'boots', 'clogs', 'bags', 'watches', 'sunglasses', 'hoodies', 'salomon', 'onitsuka', 'nike black', 'nz stock', 'fast shipping', 'sale']
const report = {
  snapshotDate: snapshot.captured_at, sourceRecords: products.length, published: products.filter(p => p.status === 'published').length,
  indexed: documents.length, excluded: products.filter(p => !toProductSearchDocument(p)).map(p => ({ id: p.id, title: p.title, status: p.status })),
  missingBrand: documents.filter(d => !d.brand).map(d => ({ id: d.id, title: d.title })),
  missingSizes: documents.filter(d => !d.sizes.length).map(d => ({ id: d.id, title: d.title })),
  noSalesChannel: documents.filter(d => !d.sales_channel_ids.length).map(d => ({ id: d.id, title: d.title })),
  titleCoverageFailures: documents.filter(d => !normalizeSearchText(d.title).split(' ').every(term => tokens(d).includes(term))).map(d => d.id),
  queryCoverage: queries.map(query => { const matches = documents.filter(d => match(d, query)); return { query, count: matches.length, examples: matches.slice(0, 4).map(d => d.title) } }),
  // Explicitly a projection audit, not a claim about Cloud relevance or typo ranking.
  checks: { slidesExcludeBoston: !documents.some(d => /\bboston\b/i.test(d.title) && match(d, 'slides')), noUnpublishedDocuments: documents.every(d => d.status === 'published') },
}
fs.writeFileSync(process.argv[3], JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({ ...report, excluded: report.excluded.length, missingBrand: report.missingBrand, missingSizes: report.missingSizes.length, queryCoverage: report.queryCoverage.map(({ query, count }) => ({query, count})) }, null, 2))
