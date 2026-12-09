import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { BUCKYDROP_MODULE } from "../modules/buckydrop"
import type BuckyDropModuleService from "../modules/buckydrop/service"
import type { MedusaContainer } from "@medusajs/framework/types"
export async function readAdrianHold(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
  const { data } = await query.graph({entity:"product",fields:["id","external_id","variants.id"],filters:{handle:"dr-martens-adrian-smooth-leather-tassel-loafers-black"},pagination:{take:1}})
  if (data.length !== 1 || data[0].external_id !== "SQUARESPACE-DRM-22209001") throw new Error("Adrian hold product identity mismatch")
  const maps = await svc.listBuckyDropVariantMaps({variant_id:(data[0].variants ?? []).filter(v=>!!v).map(v=>v!.id)}, {take:20})
  const selected = maps.filter(r=>r.platform === "WD" && r.spu_code === "4443047648")
  if (selected.length !== 11) throw new Error(`Expected 11 Adrian mappings to hold, found ${selected.length}`)
  return selected
}
