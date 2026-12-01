import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { BUCKYDROP_MODULE } from "../modules/buckydrop"
import type BuckyDropModuleService from "../modules/buckydrop/service"

// Maps Nuptse Jacket colours to 1688 offer 1059745448531 (ALIBABA, CNY 190).
// Each of the 13 "nuptse-jacket-*" colour-page products carries the full
// Colour x Size variant matrix, so the SKU map is keyed by variant title
// ("<colour> / <size>"), not by product handle. SKU codes come from
// BuckyDrop Product Detail Query. MUSE sizes run one size UP from the Asia
// supplier size (MUSE XS = supplier S, MUSE S = supplier M, ...), see
// MUSE_TO_SUPPLIER_SIZE. MUSE XXL has no supplier equivalent (no XXXL), so it
// is deliberately not mapped. Runs on every deploy via predeploy and upserts
// by variant_id, so existing rows are corrected in place.
// NOTE: "Navy blue" -> supplier "Dark blue" and "Baby Blue" -> supplier
// "Azure" are inferred matches (no literal "navy blue"/"sky blue" SKU
// exists on this offer) - confirm before relying on these for orders.
const HANDLE_PREFIX = "nuptse-jacket-"
const SPU_CODE = "1059745448531"
const PRODUCT_LINK = "https://detail.1688.com/offer/1059745448531.html"
const COST_CNY = 190

const COLOUR_SKUS: Record<string, Record<string, string>> = {
  Black: { XS: "6102054473654", S: "6102054473655", M: "6102054473656", L: "6102054473657", XL: "6102054473658", XXL: "6102054473659" },
  "White & Black": { XS: "6102054473630", S: "6102054473631", M: "6102054473632", L: "6102054473633", XL: "6102054473634", XXL: "6102054473635" },
  "Navy blue": { XS: "6102054473642", S: "6102054473643", M: "6102054473644", L: "6102054473645", XL: "6102054473646", XXL: "6102054473647" },
  "Dark Green": { XS: "6102054473690", S: "6102054473691", M: "6102054473692", L: "6102054473693", XL: "6102054473694", XXL: "6102054473695" },
  Purple: { XS: "6102054473744", S: "6102054473745", M: "6102054473746", L: "6102054473747", XL: "6102054473748", XXL: "6102054473749" },
  Blue: { XS: "6102054473636", S: "6102054473637", M: "6102054473638", L: "6102054473639", XL: "6102054473640", XXL: "6102054473641" },
  Brown: { XS: "6102054473696", S: "6102054473697", M: "6102054473698", L: "6102054473699", XL: "6102054473700", XXL: "6102054473701" },
  Orange: { XS: "6102054473750", S: "6102054473751", M: "6102054473752", L: "6102054473753", XL: "6102054473754", XXL: "6102054473755" },
  Olive: { XS: "6102054473684", S: "6102054473685", M: "6102054473686", L: "6102054473687", XL: "6102054473688", XXL: "6102054473689" },
  Pink: { XS: "6102054473648", S: "6102054473649", M: "6102054473650", L: "6102054473651", XL: "6102054473652", XXL: "6102054473653" },
  Grey: { XS: "6102054473708", S: "6102054473709", M: "6102054473710", L: "6102054473711", XL: "6102054473712", XXL: "6102054473713" },
  "Baby Blue": { XS: "6102054473726", S: "6102054473727", M: "6102054473728", L: "6102054473729", XL: "6102054473730", XXL: "6102054473731" },
  "Cream & White": { XS: "6266188430237", S: "6266188430240", M: "6266188430243", L: "6266188430246", XL: "6266188430249", XXL: "6266188430252" },
}

// MUSE is always one size up from the supplier: MUSE XS -> supplier S, etc.
const MUSE_TO_SUPPLIER_SIZE: Record<string, string> = {
  XXS: "XS", XS: "S", S: "M", M: "L", L: "XL", XL: "XXL",
}

// Supplier colour name sent as supplierAttribute, matched to the store colour above.
const SUPPLIER_COLOUR_NAME: Record<string, string> = {
  Black: "black",
  "White & Black": "white",
  "Navy blue": "Dark blue",
  "Dark Green": "Dark green",
  Purple: "purple",
  Blue: "Royal blue",
  Brown: "Entirely mocha brown",
  Orange: "Orange",
  Olive: "Matcha green",
  Pink: "pink",
  Grey: "Graphite gray",
  "Baby Blue": "Azure",
  "Cream & White": "Double splicing white",
}

export default async function ({ container }: ExecArgs) {
  const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "variants.id", "variants.title"],
    filters: { handle: { $like: `${HANDLE_PREFIX}%` } },
  })

  if (!products.length) {
    console.log(`buckydrop-nuptse-jacket-colours no products matching ${HANDLE_PREFIX}* found; nothing mapped`)
    return
  }

  let count = 0
  let skipped = 0
  for (const product of products) {
    for (const variant of product.variants ?? []) {
      if (!variant) continue
      const [colour, size] = String(variant.title).split(" / ").map((s) => s.trim())
      const supplierSize = MUSE_TO_SUPPLIER_SIZE[size]
      const sku = supplierSize ? COLOUR_SKUS[colour]?.[supplierSize] : undefined
      if (!sku) {
        skipped++
        continue
      }
      const row = {
        variant_id: variant.id,
        platform: "ALIBABA",
        spu_code: SPU_CODE,
        sku_code: sku,
        product_link: PRODUCT_LINK,
        supplier_attribute: `${SUPPLIER_COLOUR_NAME[colour]} / ${supplierSize}`,
        cost_cny: COST_CNY,
        active: true,
      }
      const [existing] = await svc.listBuckyDropVariantMaps({ variant_id: variant.id })
      if (existing) await svc.updateBuckyDropVariantMaps({ id: existing.id, ...row })
      else await svc.createBuckyDropVariantMaps(row)
      count++
    }
  }
  console.log(`buckydrop-nuptse-jacket-colours mapped ${count} variants across ${products.length} products (${skipped} skipped, e.g. XXL)`)
}
