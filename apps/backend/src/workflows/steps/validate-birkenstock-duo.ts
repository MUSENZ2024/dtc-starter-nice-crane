import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { MedusaError, QueryContext } from "@medusajs/framework/utils"
import { DUO_PROMOTION_CODES, duoModelForHandle, type DuoModel } from "../../lib/birkenstock-duo"

export type AddDuoInput = { cart_id: string; model: DuoModel; variant_ids: string[]; request_id: string; sales_channel_ids: string[] }
export const validateBirkenstockDuoStep = createStep("validate-birkenstock-duo", async (input: AddDuoInput, { container }) => {
  const query = container.resolve("query")
  const { data: carts } = await query.graph({ entity: "cart", fields: ["id", "currency_code", "region_id", "sales_channel_id", "completed_at", "items.id", "items.metadata"], filters: { id: input.cart_id } })
  const cart = carts[0]
  if (!cart || cart.completed_at || !input.sales_channel_ids.includes(cart.sales_channel_id!)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "This cart is unavailable. Refresh and try again.")
  if (cart.currency_code !== "nzd" || input.variant_ids.length !== 2) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose two pairs priced in NZD.")
  const existing = cart.items?.filter(item => item?.metadata?.duo_request_id === input.request_id) ?? []
  if (existing.length) return new StepResponse({ alreadyAdded: true, items: [] as { variant_id: string; quantity: number; metadata: Record<string, string> }[] })
  const { data: promotions } = await query.graph({ entity: "promotion", fields: ["id", "status", "is_automatic"], filters: { code: DUO_PROMOTION_CODES[input.model] } })
  if (!promotions.some(promotion => promotion.status === "active" && promotion.is_automatic)) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "The Duo offer is not available yet. Please choose Single or try again later.")
  const { data: variants } = await query.graph({
    entity: "variant", fields: ["id", "product.id", "product.handle", "product.status", "product.subtitle", "calculated_price.*"],
    filters: { id: [...new Set(input.variant_ids)] },
    context: { calculated_price: QueryContext({ region_id: cart.region_id!, currency_code: cart.currency_code }) },
  })
  const pricedVariants = variants as Array<(typeof variants)[number] & { calculated_price?: { calculated_amount?: number } }>
  for (const id of input.variant_ids) {
    const variant = pricedVariants.find(item => item.id === id)
    if (!variant || variant.product?.status !== "published" || duoModelForHandle(variant.product.handle ?? "") !== input.model || /nz stock|clearance/i.test(variant.product.subtitle ?? "") || Number(variant.calculated_price?.calculated_amount) !== 150) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose two available Standard Delivery pairs from this offer.")
  }
  // Prices and inventory are resolved by Medusa, never accepted from the browser.
  // Identical selections are represented by one line with quantity two.
  const quantities = new Map<string, number>()
  input.variant_ids.forEach(id => quantities.set(id, (quantities.get(id) ?? 0) + 1))
  return new StepResponse({ alreadyAdded: false, items: [...quantities].map(([variant_id, quantity]) => ({ variant_id, quantity, metadata: { duo_model: input.model, duo_request_id: input.request_id } })) })
})
