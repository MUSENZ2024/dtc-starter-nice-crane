import type { ExecArgs } from "@medusajs/framework/types"
import { BUCKYDROP_MODULE } from "../modules/buckydrop"
import type BuckyDropModuleService from "../modules/buckydrop/service"

// MUSE "Birkenstock Boston Soft Footbed Suede - Taupe" (sizes 35-46, EU) -> 1688 offer 977174652974, colour "gray".
// Sizes match 1:1. Supplier data from BuckyDrop product/detail (2026-11-30): ALIBABA, CNY 89 per pair.
// Usage (on the backend that has the live products): npx medusa exec ./src/scripts/map-buckydrop-boston-taupe.ts
const VARIANTS: Record<string, string> = {
  "35": "variant_01M85J8Z3CTWM7X2CHHJQ5FDCH",
  "36": "variant_01M85J8Z3DEDS832ABWK3BNAXR",
  "37": "variant_01M85J8Z3DK25DQGXJ1B7796P3",
  "38": "variant_01M85J8Z3DREKS7XT4XDPKTDSE",
  "39": "variant_01M85J8Z3DRMTFP94AVYKPEN24",
  "40": "variant_01M85J8Z3DERHMMF7PS51PQC5J",
  "41": "variant_01M85J8Z3DEYMRWYXV9W637B4T",
  "42": "variant_01M85J8Z3DMK8AXB1H83E4D3ND",
  "43": "variant_01M85J8Z3E7ST0A732WS8K4RH1",
  "44": "variant_01M85J8Z3E0B2Z3EKXRXGGJA6A",
  "45": "variant_01M85J8Z3EA80CS8KFW1T5HBTH",
  "46": "variant_01M85J8Z3EZDHXXR8E72T2KDK5",
}
// gray, sizes 35..46 -> 5929536280585 .. 5929536280596 (consecutive in BuckyDrop's SKU list)
const SKU_BASE = 5929536280585

export default async function ({ container }: ExecArgs) {
  const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
  for (const [size, variantId] of Object.entries(VARIANTS)) {
    const row = {
      variant_id: variantId,
      platform: "ALIBABA",
      spu_code: "977174652974",
      sku_code: String(SKU_BASE + (Number(size) - 35)),
      product_link: "https://detail.1688.com/offer/977174652974.html",
      supplier_attribute: `gray / ${size}`,
      cost_cny: 89,
      active: true,
    }
    const [existing] = await svc.listBuckyDropVariantMaps({ variant_id: variantId })
    if (existing) await svc.updateBuckyDropVariantMaps({ id: existing.id, ...row })
    else await svc.createBuckyDropVariantMaps(row)
    console.log(`mapped ${size} -> ${row.sku_code}`)
  }
}
