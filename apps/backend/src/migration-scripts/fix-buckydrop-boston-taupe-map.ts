import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { BUCKYDROP_MODULE } from "../modules/buckydrop"
import type BuckyDropModuleService from "../modules/buckydrop/service"

// Corrects the first Boston Taupe mapping, which used another product's variant ids.
// Variants are now looked up in the database by exact product handle. Runs once during db:migrate.
const HANDLE = "birkenstock-boston-soft-footbed-suede-taupe"

const WRONG_IDS = [
  "variant_01M85J8Z3CTWM7X2CHHJQ5FDCH", "variant_01M85J8Z3DEDS832ABWK3BNAXR",
  "variant_01M85J8Z3DK25DQGXJ1B7796P3", "variant_01M85J8Z3DREKS7XT4XDPKTDSE",
  "variant_01M85J8Z3DRMTFP94AVYKPEN24", "variant_01M85J8Z3DERHMMF7PS51PQC5J",
  "variant_01M85J8Z3DEYMRWYXV9W637B4T", "variant_01M85J8Z3DMK8AXB1H83E4D3ND",
  "variant_01M85J8Z3E7ST0A732WS8K4RH1", "variant_01M85J8Z3E0B2Z3EKXRXGGJA6A",
  "variant_01M85J8Z3EA80CS8KFW1T5HBTH", "variant_01M85J8Z3EZDHXXR8E72T2KDK5",
]

// 1688 offer 977174652974, colour "gray": sizes 35..46 -> SKU 5929536280585..596 (ALIBABA, CNY 89).
const SKU_BASE = 5929536280585

export default async function ({ container }: ExecArgs) {
  const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  // 1. Always remove the wrong rows first.
  const wrong = await svc.listBuckyDropVariantMaps({ variant_id: WRONG_IDS })
  if (wrong.length) await svc.deleteBuckyDropVariantMaps(wrong.map((w) => w.id))
  console.log(`buckydrop-fix removed ${wrong.length} wrong mappings`)

  // 2. Map the real product's variants. Never fail the deploy if the product is absent.
  const { data } = await query.graph({
    entity: "product",
    fields: ["id", "title", "variants.id", "variants.title", "variants.sku"],
    filters: { handle: HANDLE },
  })
  const product = data[0]
  if (!product) {
    console.log(`buckydrop-fix product ${HANDLE} not found; nothing mapped`)
    return
  }
  let count = 0
  for (const variant of product.variants ?? []) {
    if (!variant) continue
    const size = Number(variant.title)
    if (!Number.isInteger(size) || size < 35 || size > 46) {
      console.log(`buckydrop-fix skipped ${variant.id} (title ${variant.title})`)
      continue
    }
    const row = {
      variant_id: variant.id,
      platform: "ALIBABA",
      spu_code: "977174652974",
      sku_code: String(SKU_BASE + (size - 35)),
      product_link: "https://detail.1688.com/offer/977174652974.html",
      supplier_attribute: `gray / ${size}`,
      cost_cny: 89,
      active: true,
    }
    const [existing] = await svc.listBuckyDropVariantMaps({ variant_id: variant.id })
    if (existing) await svc.updateBuckyDropVariantMaps({ id: existing.id, ...row })
    else await svc.createBuckyDropVariantMaps(row)
    console.log(`buckydrop-fix mapped ${variant.sku} ${variant.id} -> ${row.sku_code}`)
    count++
  }
  console.log(`buckydrop-fix mapped ${count} variants of ${product.title}`)
}
