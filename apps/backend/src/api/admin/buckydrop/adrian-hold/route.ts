import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { readAdrianHold } from "../../../../lib/adrian-hold"
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const rows = await readAdrianHold(req.scope)
  res.json({verified:rows.every(r=>!r.active),held:rows.filter(r=>!r.active).length,active:rows.filter(r=>r.active).length,variants:rows.map(r=>({variant_id:r.variant_id,sku_code:r.sku_code,active:r.active}))})
}
