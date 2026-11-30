import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { BUCKYDROP_MODULE } from "../modules/buckydrop"
import type BuckyDropModuleService from "../modules/buckydrop/service"

// Corrects map-buckydrop-puma-speedcat-pele.ts, which queried entity
// "product_variant" with a $like filter on sku - that matched nothing in
// production (confirmed via admin order #1270 still showing "Unmapped
// variants" after that script ran). Migration scripts run once and are
// never re-run, so this re-does the mapping under a new filename using
// the same product-handle lookup pattern as every other buckydrop script.
// Maps Puma Speedcat OG - Pele Yellow Black to Weidian item 7599774432
// (platform WD, single colourway "As shown", CNY 79). The variant SKU
// (e.g. MUSE-PUMA-398846-19-EU37.5) carries the EU size, which matches
// the supplier's own EU sizing directly.
const HANDLE = "puma-speedcat-og-pele-yellow-black"
const SKU_PREFIX = "MUSE-PUMA-398846-19-EU"
const PLATFORM = "WD"
const SPU_CODE = "7599774432"
const PRODUCT_LINK = "https://weidian.com/item.html?itemID=7599774432"
const COST_CNY = 79

const SKU_BY_SIZE: Record<string, string> = {
  "36": "126588702893",
  "36.5": "126588702895",
  "37": "126588702897",
  "38": "126588702899",
  "38.5": "126588702901",
  "39": "126588702903",
  "40": "126588702905",
  "40.5": "126588702907",
  "41": "126588920894",
  "42": "126588920896",
  "42.5": "126588920898",
  "43": "126588920900",
  "44": "126588920902",
  "44.5": "126588920904",
  "45": "126588920906",
}

export default async function ({ container }: ExecArgs) {
  const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "variants.id", "variants.sku", "variants.title"],
    filters: { handle: HANDLE },
  })
  const product = data[0]
  if (!product) {
    console.log(`buckydrop-fix-puma-speedcat-pele product ${HANDLE} not found; nothing mapped`)
    return
  }
  const variants = (product.variants ?? []).filter(
    (v): v is NonNullable<typeof v> => !!v && String(v.sku ?? "").startsWith(SKU_PREFIX)
  )
  if (!variants.length) {
    console.log(`buckydrop-fix-puma-speedcat-pele no variants matching ${SKU_PREFIX}* found on ${HANDLE}; nothing mapped`)
    return
  }

  let count = 0
  let skipped = 0
  for (const variant of variants) {
    if (!variant) continue
    const euSize = String(variant.sku).slice(SKU_PREFIX.length)
    const sku = SKU_BY_SIZE[euSize]
    if (!sku) {
      console.log(`buckydrop-fix-puma-speedcat-pele skipped ${variant.id} (sku ${variant.sku}, no EU${euSize} match)`)
      skipped++
      continue
    }
    const row = {
      variant_id: variant.id,
      platform: PLATFORM,
      spu_code: SPU_CODE,
      sku_code: sku,
      product_link: PRODUCT_LINK,
      supplier_attribute: `As shown / ${euSize}`,
      cost_cny: COST_CNY,
      active: true,
    }
    const [existing] = await svc.listBuckyDropVariantMaps({ variant_id: variant.id })
    if (existing) await svc.updateBuckyDropVariantMaps({ id: existing.id, ...row })
    else await svc.createBuckyDropVariantMaps(row)
    count++
  }
  console.log(`buckydrop-fix-puma-speedcat-pele mapped ${count}/${variants.length} variants (${skipped} skipped)`)
}
