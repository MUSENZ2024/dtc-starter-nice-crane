import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { resumeAbandonedCheckoutWorkflow } from "../../../../workflows/resume-abandoned-checkout"
import type { PostStoreAbandonedCartClick } from "../click/route"
export async function POST(req: MedusaRequest<PostStoreAbandonedCartClick>, res: MedusaResponse) {
  const { result } = await resumeAbandonedCheckoutWorkflow(req.scope).run({ input: req.validatedBody })
  res.setHeader("Cache-Control", "no-store")
  res.json(result)
}
