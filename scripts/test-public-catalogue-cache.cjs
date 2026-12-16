const { test } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { createRequire } = require("node:module")
const ts = createRequire(path.resolve(__dirname, "../apps/storefront/package.json"))("typescript")

test("public catalogue SDK never reads cookies; private SDK keeps shopper locale", async () => {
  let cookieReads = 0
  const calls = []
  class Medusa {
    constructor() {
      this.client = { fetch: async (input, init) => { calls.push({ input, init }); return {} } }
    }
  }
  const source = fs.readFileSync(path.resolve(__dirname, "../apps/storefront/src/lib/config.ts"), "utf8")
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText
  const module = { exports: {} }
  new Function("require", "module", "exports", js)((name) => {
    if (name === "@medusajs/js-sdk") return Medusa
    if (name === "@lib/util/get-locale-header") return {
      getLocaleHeader: async () => { cookieReads++; return { "x-medusa-locale": "fr-FR" } },
    }
    throw new Error(`Unexpected import ${name}`)
  }, module, module.exports)
  await module.exports.publicSdk.client.fetch("/store/products", { next: { revalidate: 60 } })
  assert.equal(cookieReads, 0)
  assert.equal(calls[0].init.headers["x-medusa-locale"], "en-NZ")
  assert.equal(calls[0].init.headers.authorization, undefined)
  assert.equal(calls[0].init.next.revalidate, 60)
  await module.exports.sdk.client.fetch("/store/carts/cart_test", { cache: "no-store", headers: { authorization: "Bearer customer-test" } })
  assert.equal(cookieReads, 1)
  assert.equal(calls[1].init.headers["x-medusa-locale"], "fr-FR")
  assert.equal(calls[1].init.headers.authorization, "Bearer customer-test")
  assert.equal(calls[1].init.cache, "no-store")
})


test("public product paths bypass the locale rewrite while legacy links still redirect", () => {
  const source = fs.readFileSync(path.resolve(__dirname, "../apps/storefront/src/middleware.ts"), "utf8")
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const module = { exports: {} }
  const response = {
    next: () => ({ kind: "next" }),
    rewrite: url => ({ kind: "rewrite", pathname: url.pathname }),
    redirect: (url, status) => ({ kind: "redirect", pathname: url.pathname, status }),
  }
  new Function("require", "module", "exports", js)(() => ({ NextResponse: response }), module, module.exports)
  const request = pathname => ({ nextUrl: { pathname, clone: () => new URL(pathname, "https://musenz.com") } })
  assert.deepEqual(module.exports.middleware(request("/products/example")), { kind: "next" })
  assert.deepEqual(module.exports.middleware(request("/products")), { kind: "rewrite", pathname: "/nz/products" })
  assert.deepEqual(module.exports.middleware(request("/nz/products/example")), { kind: "redirect", pathname: "/products/example", status: 308 })
  assert.deepEqual(module.exports.middleware(request("/cart")), { kind: "rewrite", pathname: "/nz/cart" })
})
