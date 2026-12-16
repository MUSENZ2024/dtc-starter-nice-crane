// Run before next build. Images become static deployment assets, never runtime
// transformations. No Admin access or product mutations are needed.
const fs = require("node:fs/promises")
const path = require("node:path")
const crypto = require("node:crypto")
const sharp = require("sharp")
const Medusa = require("@medusajs/js-sdk").default
const { loadEnvConfig } = require("@next/env")
const { imageKey } = require("../src/lib/images/image-key.cjs")
const root = path.resolve(__dirname, "..")
loadEnvConfig(root)
const output = path.join(root, "public/images/prebuilt")
const cache = path.join(root, ".next/cache/prebuilt-images-v1")
const manifestFile = path.join(root, "src/lib/images/generated.json")
const sizes = [160, 480, 960, 1440]
const manifest = {}
const sources = new Map()
const failures = []
let inputBytes = 0,
  outputBytes = 0,
  completed = 0
sharp.concurrency(1)

function add(source, local) {
  if (!source || /\.(svg|gif)(?:\?|$)/i.test(source)) return
  sources.set(source, local)
}

async function walk(directory) {
  const result = []
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    if (entry.name === "prebuilt") continue
    const file = path.join(directory, entry.name)
    if (entry.isDirectory()) result.push(...(await walk(file)))
    else result.push(file)
  }
  return result
}

async function catalogue() {
  const baseUrl =
    process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || process.env.MEDUSA_BACKEND_URL
  const publishableKey = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
  if (!baseUrl || !publishableKey)
    throw new Error(
      "Backend URL and publishable key are required to prepare catalogue images",
    )
  const sdk = new Medusa({ baseUrl, publishableKey })
  const request = sdk.client.fetch.bind(sdk.client)
  sdk.client.fetch = (url, init = {}) =>
    request(url, { ...init, signal: AbortSignal.timeout(60000) })
  let offset = 0,
    count = Infinity
  while (offset < count) {
    const result = await sdk.store.product.list({
      limit: 100,
      offset,
      fields: "id,thumbnail,*images",
    })
    count = result.count
    if (!result.products.length && offset < count)
      throw new Error("Incomplete image catalogue")
    for (const product of result.products) {
      add(product.thumbnail)
      for (const image of product.images || []) add(image.url)
    }
    offset += result.products.length
  }
  console.log(`Preparing images for ${count} published products`)
}

async function prepare(source, local) {
  const key = imageKey(source)
  // A collision must never silently display another product's photo.
  if (prepare.keys.has(key) && prepare.keys.get(key) !== source)
    throw new Error("Image key collision")
  prepare.keys.set(key, source)
  let buffer
  if (local) buffer = await fs.readFile(local)
  else {
    const original = path.join(cache, `${key}.source`)
    const headersFile = path.join(cache, `${key}.headers.json`)
    let validators = {}
    try {
      validators = JSON.parse(await fs.readFile(headersFile, "utf8"))
    } catch {}
    // Explicit local-only resume option. Normal builds always revalidate.
    if (process.env.STATIC_IMAGE_REUSE_SOURCE === "1" && !process.env.CI) {
      try {
        buffer = await fs.readFile(original)
      } catch {}
    }
    if (!buffer) {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const response = await fetch(source, {
            headers: validators,
            signal: AbortSignal.timeout(30000),
          })
          if (response.status === 304) {
            try {
              buffer = await fs.readFile(original)
              await sharp(buffer).metadata()
            } catch (error) {
              validators = {}
              throw error
            }
            break
          }
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          if (Number(response.headers.get("content-length")) > 30 * 1024 * 1024)
            throw new Error("Image too large")
          buffer = Buffer.from(await response.arrayBuffer())
          if (buffer.length > 30 * 1024 * 1024)
            throw new Error("Image too large")
          // Validate before saving so failed downloads never poison the cache.
          await sharp(buffer).metadata()
          await fs.writeFile(`${original}.tmp`, buffer)
          await fs.rename(`${original}.tmp`, original)
          const etag = response.headers.get("etag")
          const modified = response.headers.get("last-modified")
          await fs.writeFile(
            headersFile,
            JSON.stringify({
              ...(etag ? { "If-None-Match": etag } : {}),
              ...(modified ? { "If-Modified-Since": modified } : {}),
            }),
          )
          break
        } catch (error) {
          if (attempt === 2) throw error
        }
      }
    }
  }
  const metadata = await sharp(buffer).metadata()
  // Preserve animation instead of silently flattening it.
  if ((metadata.pages || 1) > 1) return
  const version = crypto
    .createHash("sha256")
    .update(buffer)
    .digest("hex")
    .slice(0, 12)
  const sourceWidth =
    metadata.autoOrient?.width ||
    ([5, 6, 7, 8].includes(metadata.orientation)
      ? metadata.height
      : metadata.width)
  const widths = [
    ...new Set(sizes.map((width) => Math.min(width, sourceWidth))),
  ].sort((a, b) => a - b)
  inputBytes += buffer.length
  for (const width of widths) {
    const name = `${key}-${version}-${width}.webp`
    const saved = path.join(cache, name)
    try {
      await fs.access(saved)
    } catch {
      const temporary = `${saved}.tmp`
      await sharp(buffer)
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 75, effort: 4 })
        .toFile(temporary)
      await fs.rename(temporary, saved)
    }
    await fs.copyFile(saved, path.join(output, name))
    outputBytes += (await fs.stat(saved)).size
  }
  manifest[key] = { version, widths }
  completed++
  if (completed % 100 === 0)
    console.log(`Prepared ${completed}/${sources.size} images`)
}
prepare.keys = new Map()

async function main() {
  await fs.mkdir(output, { recursive: true })
  await fs.mkdir(cache, { recursive: true })
  await catalogue()
  for (const file of await walk(path.join(root, "public"))) {
    if (/\.(png|jpe?g|webp|avif)$/i.test(file))
      add(
        "/" +
          path
            .relative(path.join(root, "public"), file)
            .split(path.sep)
            .join("/"),
        file,
      )
  }
  // Include remote review/editorial photos embedded in source, beyond catalogue.
  for (const file of await walk(path.join(root, "src"))) {
    if (!/\.(tsx?|json)$/.test(file) || file === manifestFile) continue
    const text = await fs.readFile(file, "utf8")
    for (const match of text.matchAll(
      /https:\/\/[^\s"'<>`\\]+?\.(?:jpe?g|png|webp|avif)(?:\?[^\s"'<>`\\]*)?/gi,
    ))
      add(match[0])
  }
  const queue = [...sources]
  const limit = Number(process.env.STATIC_IMAGE_LIMIT || 0)
  if (limit) queue.splice(limit)
  const workers = Math.min(
    16,
    Math.max(1, Number(process.env.STATIC_IMAGE_CONCURRENCY) || 6),
  )
  await Promise.all(
    Array.from({ length: workers }, async () => {
      while (queue.length) {
        const [source, local] = queue.shift()
        try {
          await prepare(source, local)
        } catch (error) {
          failures.push({ source, error: error.message })
        }
      }
    }),
  )
  // Broken legacy sources retain their original URL, never a paid fallback.
  // Fail on a broad outage rather than deploy a mostly unprepared catalogue.
  if (failures.length) {
    await fs.writeFile(
      path.join(cache, "failures.json"),
      JSON.stringify(failures, null, 2),
    )
    console.warn(
      `${failures.length} image sources unavailable; see .next/cache/prebuilt-images-v1/failures.json`,
    )
    if (failures.length > Math.max(10, sources.size * 0.02))
      throw new Error("Too many image failures to deploy")
  }
  if (!completed) throw new Error("No images prepared")
  await fs.writeFile(manifestFile, JSON.stringify(manifest))
  console.log(
    JSON.stringify({
      images: completed,
      inputBytes,
      outputBytes,
      variants: Object.values(manifest).reduce(
        (n, x) => n + x.widths.length,
        0,
      ),
    }),
  )
}
main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
