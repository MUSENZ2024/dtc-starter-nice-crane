import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { BUCKYDROP_MODULE } from "../modules/buckydrop"
import type BuckyDropModuleService from "../modules/buckydrop/service"

// Maps the remaining Boston colours to 1688 offer 977174652974 (ALIBABA, CNY 89).
// SKU codes come from BuckyDrop Product Detail Query. MUSE sizes equal supplier sizes.
// NZ stock listings ship from NZ and are deliberately not mapped. Runs once during db:migrate.
const COLOURS: { handle: string; colour: string; skus: Record<string, string> }[] = [
  {
    handle: "birkenstock-boston-soft-footbed-leather-mocha",
    colour: "(Leather) Crazy Horse Brown",
    skus: {
      "35": "5929536280657",
      "36": "5929536280658",
      "37": "5929536280659",
      "38": "5929536280660",
      "39": "5929536280661",
      "40": "5929536280662",
      "41": "5929536280663",
      "42": "5929536280664",
      "43": "5929536280665",
      "44": "5929536280666",
      "45": "5929536280667",
      "46": "5929536280668",
    },
  },
  {
    handle: "birkenstock-boston-soft-footbed-suede-mocha",
    colour: "Mocha",
    skus: {
      "35": "5929536280573",
      "36": "5929536280574",
      "37": "5929536280575",
      "38": "5929536280576",
      "39": "5929536280577",
      "40": "5929536280578",
      "41": "5929536280579",
      "42": "5929536280580",
      "43": "5929536280581",
      "44": "5929536280582",
      "45": "5929536280583",
      "46": "5929536280584",
    },
  },
  {
    handle: "birkenstock-boston-black",
    colour: "black",
    skus: {
      "35": "5929536280681",
      "36": "5929536280682",
      "37": "5929536280683",
      "38": "5929536280684",
      "39": "5929536280685",
      "40": "5929536280686",
      "41": "5929536280687",
      "42": "5929536280688",
      "43": "5929536280689",
      "44": "5929536280690",
      "45": "5929536280691",
      "46": "5929536280692",
    },
  },
  {
    handle: "birkenstock-boston-olive",
    colour: "Army Green",
    skus: {
      "35": "5929536280693",
      "36": "5929536280694",
      "37": "5929536280695",
      "38": "5929536280696",
      "39": "5929536280697",
      "40": "5929536280698",
      "41": "5929536280699",
      "42": "5929536280700",
      "43": "5929536280701",
      "44": "5929536280702",
      "45": "5929536280703",
      "46": "5929536280704",
    },
  },
  {
    handle: "birkenstock-boston-oiled-leather-black",
    colour: "Matte black (leather).",
    skus: {
      "35": "5929536280669",
      "36": "5929536280670",
      "37": "5929536280671",
      "38": "5929536280672",
      "39": "5929536280673",
      "40": "5929536280674",
      "41": "5929536280675",
      "42": "5929536280676",
      "43": "5929536280677",
      "44": "5929536280678",
      "45": "5929536280679",
      "46": "5929536280680",
    },
  },
  {
    handle: "birkenstock-boston-pink",
    colour: "pink",
    skus: {
      "35": "6222019183164",
      "36": "6222019183165",
      "37": "6222019183163",
      "38": "6222019183155",
      "39": "6222019183166",
      "40": "6222019183156",
      "41": "6222019183157",
      "42": "6222019183158",
      "43": "6222019183159",
      "44": "6222019183160",
      "45": "6222019183161",
      "46": "6222019183162",
    },
  },
  {
    handle: "birkenstock-boston-soft-footbed-suede-sand",
    colour: "Sand color",
    skus: {
      "35": "5929536280549",
      "36": "5929536280550",
      "37": "5929536280551",
      "38": "5929536280552",
      "39": "5929536280553",
      "40": "5929536280554",
      "41": "5929536280555",
      "42": "5929536280556",
      "43": "5929536280557",
      "44": "5929536280558",
      "45": "5929536280559",
      "46": "5929536280560",
    },
  },
]

export default async function ({ container }: ExecArgs) {
  const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  for (const { handle, colour, skus } of COLOURS) {
    const { data } = await query.graph({
      entity: "product",
      fields: ["id", "variants.id", "variants.title"],
      filters: { handle },
    })
    const product = data[0]
    if (!product) {
      console.log(`buckydrop-colours ${handle} not found; nothing mapped`)
      continue
    }
    let count = 0
    for (const variant of product.variants ?? []) {
      if (!variant) continue
      const size = String(variant.title).trim()
      const sku = skus[size]
      if (!sku) {
        console.log(`buckydrop-colours ${handle} skipped ${variant.id} (title ${variant.title})`)
        continue
      }
      const row = {
        variant_id: variant.id,
        platform: "ALIBABA",
        spu_code: "977174652974",
        sku_code: sku,
        product_link: "https://detail.1688.com/offer/977174652974.html",
        supplier_attribute: `${colour} / ${size}`,
        cost_cny: 89,
        active: true,
      }
      const [existing] = await svc.listBuckyDropVariantMaps({ variant_id: variant.id })
      if (existing) await svc.updateBuckyDropVariantMaps({ id: existing.id, ...row })
      else await svc.createBuckyDropVariantMaps(row)
      count++
    }
    console.log(`buckydrop-colours mapped ${count}/12 for ${handle} -> ${colour}`)
  }
}
