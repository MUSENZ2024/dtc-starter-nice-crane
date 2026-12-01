import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { BUCKYDROP_MODULE } from "../modules/buckydrop"
import type BuckyDropModuleService from "../modules/buckydrop/service"

// fix-buckydrop-puma-speedcat-pele-map.ts left EU37.5 unmapped (confirmed via
// admin order #1270 still showing "Unmapped variants" after that script ran).
// Checked the supplier listing directly (BuckyDrop Product Detail Query,
// Weidian 7599774432): it has no 37.5 size at all - sizes jump 36, 36.5, 37,
// 38, 38.5. So there is no SKU to map this variant to; the nearest available
// size is EU37, used here as a substitute with a remark so BuckyDrop
// operations staff know to ship the 37 and the customer was sized for 37.5.
const HANDLE = "puma-speedcat-og-pele-yellow-black"
const SKU_PREFIX = "MUSE-PUMA-398846-19-EU"
const PLATFORM = "WD"
const SPU_CODE = "7599774432"
const PRODUCT_LINK = "https://weidian.com/item.html?itemID=7599774432"
const COST_CNY = 79
const MISSING_SIZE = "37.5"
const SUBSTITUTE_SKU = "126588702897" // EU37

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
    console.log(`buckydrop-fix-puma-speedcat-pele-size-375 product ${HANDLE} not found; nothing mapped`)
    return
  }
  const variant = (product.variants ?? []).find(
    (v) => !!v && v.sku === `${SKU_PREFIX}${MISSING_SIZE}`
  )
  if (!variant) {
    console.log(`buckydrop-fix-puma-speedcat-pele-size-375 no ${SKU_PREFIX}${MISSING_SIZE} variant found on ${HANDLE}; nothing mapped`)
    return
  }

  const row = {
    variant_id: variant.id,
    platform: PLATFORM,
    spu_code: SPU_CODE,
    sku_code: SUBSTITUTE_SKU,
    product_link: PRODUCT_LINK,
    supplier_attribute: `As shown / 37 - REMARK: customer ordered EU37.5, no supplier size; shipping EU37`,
    cost_cny: COST_CNY,
    active: true,
  }
  const [existing] = await svc.listBuckyDropVariantMaps({ variant_id: variant.id })
  if (existing) await svc.updateBuckyDropVariantMaps({ id: existing.id, ...row })
  else await svc.createBuckyDropVariantMaps(row)
  console.log(`buckydrop-fix-puma-speedcat-pele-size-375 mapped variant ${variant.id} to substitute EU37 SKU`)
}
