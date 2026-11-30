import { HttpTypes } from "@medusajs/types"

// A successful API request can retain a code without creating any savings.
// Confirm this code's adjustment rather than counting unrelated auto discounts.
export const hasAppliedPromotion = (cart: HttpTypes.StoreCart, code: string) => {
  const normalizedCode = code.trim().toLowerCase()
  if (!normalizedCode) return false
  const promotion = cart.promotions?.find(
    (item) => item.code?.trim().toLowerCase() === normalizedCode
  )
  const adjustments = [
    ...(cart.items ?? []).flatMap((item) => item.adjustments ?? []),
    ...(cart.shipping_methods ?? []).flatMap((method) => method.adjustments ?? []),
  ]
  return adjustments.some(
    (adjustment) =>
      adjustment.amount > 0 &&
      (adjustment.code?.trim().toLowerCase() === normalizedCode ||
        Boolean(promotion && adjustment.promotion_id === promotion.id))
  )
}
