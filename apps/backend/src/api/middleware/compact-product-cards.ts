import type { MedusaRequest, MedusaResponse, MedusaNextFunction } from "@medusajs/framework/http"

type RecordValue = Record<string, any>

// Run after Medusa has calculated prices and sales-channel inventory. Only
// remove redundant nested fields; do not recalculate price or stock here.
export function compactProductCard(product: RecordValue) {
  return {
    ...product,
    variants: product.variants?.map((variant: RecordValue) => ({
      ...variant,
      ...(variant.options && {
        options: variant.options.map((option: RecordValue) => ({
          value: option.value,
          id: option.id,
          option_id: option.option_id,
          ...(option.option && { option: { id: option.option.id, title: option.option.title } }),
        })),
      }),
      ...(variant.calculated_price && {
        calculated_price: {
          calculated_amount: variant.calculated_price.calculated_amount,
          original_amount: variant.calculated_price.original_amount,
          currency_code: variant.calculated_price.currency_code,
          calculated_price: {
            price_list_type: variant.calculated_price.calculated_price?.price_list_type,
          },
        },
      }),
    })),
  }
}

export function compactProductCards(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) {
  // Opt-in contract for this storefront. Other API consumers remain untouched.
  if (["card", "detail"].includes(String(req.headers["x-muse-product-view"]))) {
    const json = res.json.bind(res)
    res.json = (body: RecordValue) => json(
      res.statusCode < 400 && Array.isArray(body?.products)
        ? { ...body, products: body.products.map(compactProductCard) }
        : body,
    )
    res.vary("x-muse-product-view")
  }
  next()
}
