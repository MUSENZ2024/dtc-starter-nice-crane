"use server"

import { listProducts } from "./products"
import { getProductPrice } from "@lib/util/get-product-price"
import { isProductOutOfStock } from "@lib/util/product-availability"

/** Prices and availability come from the region-aware Store API, never guessed from a title. */
export async function getSearchProductPreviews(ids: string[], countryCode: string) {
  if (!Array.isArray(ids) || ids.length > 5 || ids.some(id => typeof id !== "string" || !/^prod_[a-zA-Z0-9_-]{1,200}$/.test(id))) return []
  if (!ids.length || !/^[a-z]{2}$/i.test(countryCode)) return []
  return (await listProducts({
    countryCode, revalidateSeconds: 0,
    queryParams: { id: ids, limit: ids.length,
      fields: "id,title,handle,status,thumbnail,*variants.calculated_price,+variants.inventory_quantity,+variants.manage_inventory,+variants.allow_backorder" },
  })).response.products.map(product => ({
    id: product.id, title: product.title ?? "MUSE product", href: `/products/${product.handle}`,
    image: product.thumbnail ?? undefined,
    price: getProductPrice({ product }).cheapestPrice?.calculated_price,
    soldOut: isProductOutOfStock(product),
  }))
}
