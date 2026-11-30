import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { BUCKYDROP_MODULE } from "../modules/buckydrop"
import type BuckyDropModuleService from "../modules/buckydrop/service"

// Maps Onitsuka Tiger Mexico 66 colourways to Weidian item 7875757211
// ("[WZ Edition] Mexico 66 Link1", platform WD, CNY 100), a single listing
// that bundles many colourways under its own "style/color" codes. Those
// codes are Onitsuka's real style codes and are already embedded in most
// of our product handles (e.g. "...-1183c380-001"), which is how each
// product below was matched - confirmed via BuckyDrop Product Detail
// Query, not guessed from images. NZ stock clearance listings ship from
// NZ and are deliberately not mapped.
//
// The supplier has no discrete SKU for sizes 36.5 or 38.5 (not even
// bundled) - those two MUSE sizes are left unmapped. Sizes 36, 37 and 38
// only exist as a single bundled SKU ("36 37 37.5 38 Remarks placed
// order!"): all three MUSE variants map to that same SKU, with the exact
// size recorded in supplier_attribute so BuckyDrop operations staff can
// read it off productAttribute when they fulfil the batch SKU.
const SPU_CODE = "7875757211"
const PLATFORM = "WD"
const PRODUCT_LINK = "https://shop1813934671.v.weidian.com/item.html?itemID=7875757211"
const COST_CNY = 100

type SizeMap = Record<string, string>

// Per style/colour code: discrete-size SKUs, plus the shared bundle SKU for 36/37/38.
const CODES: Record<string, { sizes: SizeMap; bundleSku: string }> = {
  "1183C380-001": {
    bundleSku: "132132748957",
    sizes: { "39": "132137540691", "39.5": "132137758692", "40": "132132748959", "40.5": "132132748961", "41.5": "132132748963", "42": "132132748965", "42.5": "132132748967", "43.5": "132132748969", "44": "132132748971", "44.5": "132132748973", "45": "132132748975" },
  },
  "1183C380-700": {
    bundleSku: "132132748897",
    sizes: { "39": "132137540685", "39.5": "132137758686", "40": "132132748899", "40.5": "132132748901", "41.5": "132132748903", "42": "132132748905", "42.5": "132132748907", "43.5": "132132748909", "44": "132132748911", "44.5": "132132748913", "45": "132132748915" },
  },
  "1183A201-115": {
    bundleSku: "132132749117",
    sizes: { "39": "132137540707", "39.5": "132137758708", "40": "132132749119", "40.5": "132132749121", "41.5": "132132749123", "42": "132132749125", "42.5": "132132749127", "43.5": "132132749129", "44": "132132749131", "44.5": "132132749133", "45": "132132749135" },
  },
  "1183A201-118": {
    bundleSku: "132132749177",
    sizes: { "39": "132137540713", "39.5": "132137758714", "40": "132132749179", "40.5": "132132749181", "41.5": "132132749183", "42": "132132749185", "42.5": "132132749187", "43.5": "132132749189", "44": "132132749191", "44.5": "132132749193", "45": "132132749195" },
  },
  "1183A201-254": {
    bundleSku: "132132749097",
    sizes: { "39": "132137540705", "39.5": "132137758706", "40": "132132749099", "40.5": "132132749101", "41.5": "132132749103", "42": "132132749105", "42.5": "132132749107", "43.5": "132132749109", "44": "132132749111", "44.5": "132132749113", "45": "132132749115" },
  },
  "DL408-1684": {
    bundleSku: "132132748977",
    sizes: { "39": "132137540693", "39.5": "132137758694", "40": "132132748979", "40.5": "132132748981", "41.5": "132132748983", "42": "132132748985", "42.5": "132132748987", "43.5": "132132748989", "44": "132132748991", "44.5": "132132748993", "45": "132132748995" },
  },
  "1183B391-251": {
    bundleSku: "132132966946",
    sizes: { "39": "132137540729", "39.5": "132137758730", "40": "132132966948", "40.5": "132132966950", "41.5": "132132966952", "42": "132132966954", "42.5": "132132966956", "43.5": "132132966958", "44": "132132966960", "44.5": "132132966962", "45": "132132966964" },
  },
  "D508K-0190": {
    bundleSku: "132132749137",
    sizes: { "39": "132137540709", "39.5": "132137758710", "40": "132132749139", "40.5": "132132749141", "41.5": "132132749143", "42": "132132749145", "42.5": "132132749147", "43.5": "132132749149", "44": "132132749151", "44.5": "132132749153", "45": "132132749155" },
  },
  "DL408-1659": {
    bundleSku: "132132966886",
    sizes: { "39": "132137540723", "39.5": "132137758724", "40": "132132966888", "40.5": "132132966890", "41.5": "132132966892", "42": "132132966894", "42.5": "132132966896", "43.5": "132132966898", "44": "132132966900", "44.5": "132132966902", "45": "132132966904" },
  },
}

// handle -> style/colour code. "birch-peacoat" has no code in its handle but is
// confirmed as DL408-1659 by its own NZ-stock-clearance sibling listing.
const HANDLE_CODES: Record<string, string> = {
  "asics-onitsuka-tiger-mexico-66-1183c380-001": "1183C380-001",
  "asics-onitsuka-tiger-mexico-66-1183c380-700": "1183C380-700",
  "asics-onitsuka-tiger-mexico-66-1183a201-115": "1183A201-115",
  "asics-onitsuka-tiger-mexico-66-1183a201-118": "1183A201-118",
  "asics-onitsuka-tiger-mexico-66-1183a201-254": "1183A201-254",
  "asics-onitsuka-tiger-mexico-66-oatmeal-ginger-peach-1183a201-254": "1183A201-254",
  "asics-onitsuka-tiger-mexico-66-dl408-1684": "DL408-1684",
  "asics-onitsuka-tiger-mexico-66-1183b391-251": "1183B391-251",
  "asics-onitsuka-tiger-mexico-66-white-black-d508k-0190": "D508K-0190",
  "asics-onitsuka-tiger-mexico-66-birch-peacoat": "DL408-1659",
}

export default async function ({ container }: ExecArgs) {
  const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  let count = 0
  let skipped = 0
  for (const [handle, code] of Object.entries(HANDLE_CODES)) {
    const entry = CODES[code]
    const { data } = await query.graph({
      entity: "product",
      fields: ["id", "handle", "variants.id", "variants.title"],
      filters: { handle },
    })
    const product = data[0]
    if (!product) {
      console.log(`buckydrop-onitsuka-mexico-66-colours ${handle} not found; nothing mapped`)
      continue
    }
    for (const variant of product.variants ?? []) {
      if (!variant) continue
      const size = String(variant.title).trim()
      const isBundled = size === "36" || size === "37" || size === "38"
      const sku = isBundled ? entry.bundleSku : entry.sizes[size]
      if (!sku) {
        skipped++
        continue
      }
      const row = {
        variant_id: variant.id,
        platform: PLATFORM,
        spu_code: SPU_CODE,
        sku_code: sku,
        product_link: PRODUCT_LINK,
        supplier_attribute: isBundled
          ? `${code} / 36-37.5-38 batch - REMARK: ship size ${size}`
          : `${code} / ${size}`,
        cost_cny: COST_CNY,
        active: true,
      }
      const [existing] = await svc.listBuckyDropVariantMaps({ variant_id: variant.id })
      if (existing) await svc.updateBuckyDropVariantMaps({ id: existing.id, ...row })
      else await svc.createBuckyDropVariantMaps(row)
      count++
    }
  }
  console.log(`buckydrop-onitsuka-mexico-66-colours mapped ${count} variants across ${Object.keys(HANDLE_CODES).length} products (${skipped} skipped, e.g. 36.5/38.5)`)
}
