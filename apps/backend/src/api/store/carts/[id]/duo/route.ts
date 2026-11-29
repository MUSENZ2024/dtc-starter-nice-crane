import { MedusaStoreRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { addBirkenstockDuoWorkflow } from "../../../../../workflows/add-birkenstock-duo"

export const PostStoreDuoSchema = z.object({ model: z.enum(["Boston"]), variant_ids: z.array(z.string().min(1)).length(2), request_id: z.string().uuid() })
export type PostStoreDuo = z.infer<typeof PostStoreDuoSchema>
export async function POST(req: MedusaStoreRequest<PostStoreDuo>, res: MedusaResponse) {
  const { result } = await addBirkenstockDuoWorkflow(req.scope).run({ input: { ...req.validatedBody, cart_id: req.params.id, sales_channel_ids: req.publishable_key_context?.sales_channel_ids ?? [] } })
  res.status(200).json(result)
}
