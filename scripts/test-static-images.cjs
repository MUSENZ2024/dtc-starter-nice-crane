const { test } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const vm = require("node:vm")
const { createRequire } = require("node:module")
const app = path.resolve(__dirname, "../apps/storefront")
const req = createRequire(path.join(app, "package.json"))
const { imageKey } = req("./src/lib/images/image-key.cjs")
const { getImgProps } = req("next/dist/shared/lib/get-img-props")
const { imageConfigDefault } = req("next/dist/shared/lib/image-config")
const source = "https://example.com/shoe%2Fblue.jpg"
const key = imageKey(source)
const fixture = { [key]: { version: "abc123", widths: [160, 480, 960, 1440] } }
const code = req("typescript").transpileModule(
  fs.readFileSync(path.join(app, "src/lib/images/static-loader.js"), "utf8"),
  { compilerOptions: { module: 1, target: 7, esModuleInterop: true } },
).outputText
const mod = { exports: {} }
vm.runInThisContext("(function(require,module,exports){" + code + "\n})")(
  (id) => (id === "./generated.json" ? fixture : { imageKey }),
  mod,
  mod.exports,
)
const loader = mod.exports.default

test("responsive image markup points only to prepared files, retaining priority and layout", () => {
  const { props } = getImgProps(
    {
      src: source,
      alt: "Blue shoe",
      fill: true,
      priority: true,
      sizes: "50vw",
    },
    {
      defaultLoader: loader,
      imgConf: { ...imageConfigDefault, loader: "custom" },
    },
  )
  assert.match(props.src, /\/images\/prebuilt\//)
  assert.match(props.srcSet, /480w|640w|750w/)
  assert.doesNotMatch(
    props.src + props.srcSet,
    /_next\/image|medusa-cdn|example\.com/,
  )
  assert.equal(props.style.position, "absolute")
  assert.equal(props.loading, undefined)
  assert.equal(props.alt, "Blue shoe")
})

test("new images remain visible without calling a paid fallback", () => {
  const fresh = "https://example.com/new-product.webp"
  const { props } = getImgProps(
    { src: fresh, alt: "New shoe", width: 300, height: 300 },
    {
      defaultLoader: loader,
      imgConf: { ...imageConfigDefault, loader: "custom" },
    },
  )
  assert.equal(props.src, fresh)
  assert.doesNotMatch(props.srcSet, /_next\/image|medusa-cdn/)
})

test("gallery requests use available widths without inventing unavailable files", () => {
  assert.match(loader({ src: source, width: 700 }), /-960\.webp$/)
  assert.match(loader({ src: source, width: 3840 }), /-1440\.webp$/)
  const literal = "/campaigns/already-small.webp"
  assert.equal(loader({ src: literal, width: 160 }), literal)
})
