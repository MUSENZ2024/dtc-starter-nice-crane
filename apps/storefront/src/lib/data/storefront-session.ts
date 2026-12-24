"use server"

import { retrieveCartForRender as retrieveCart } from "@lib/data/cart-for-render"
import { PRODUCT_CANDIDATE_FIELDS } from "@lib/data/product-fields"
import { listProducts } from "@lib/data/products"
import { getRecommendedProducts } from "@lib/util/product-recommendations"
import { HttpTypes } from "@medusajs/types"
import { retrieveCustomer } from "@lib/data/customer"
import { listCartOptions } from "@lib/data/cart"

export async function getStorefrontSession() {
  const [cart, customer] = await Promise.all([
    retrieveCart().catch(() => null),
    retrieveCustomer().catch(() => null),
  ])
  const shippingOptionsPromise = cart
    ? listCartOptions()
        .then((result) => result.shipping_options)
        .catch(() => [])
    : []
  const countryCode =
    cart?.shipping_address?.country_code ??
    cart?.region?.countries?.[0]?.iso_2 ??
    "nz"
  const cartProductIds = new Set(
    cart?.items?.map((item) => item.product_id).filter(Boolean),
  )
  const addonProducts = cart?.items?.length
    ? await listProducts({
        countryCode,
        queryParams: { fields: PRODUCT_CANDIDATE_FIELDS, limit: 8 },
        // Drawer recommendations don't need live-to-the-second catalogue
        // data. This wrapper re-renders on every cart mutation (add,
        // update, remove), so fetching fresh every time was a major source
        // of add-to-cart latency.
        revalidateSeconds: 3600,
      })
        .then(({ response }) => {
          const productsById = new Map(
            response.products.map((product) => [product.id, product]),
          )
          const sourceProducts =
            cart.items
              ?.map((item) => {
                if (item.product_id && productsById.has(item.product_id)) {
                  return productsById.get(item.product_id)
                }

                return (item.product ?? item.variant?.product) as
                  | HttpTypes.StoreProduct
                  | undefined
              })
              .filter((product): product is HttpTypes.StoreProduct =>
                Boolean(product),
              ) ?? []

          return getRecommendedProducts({
            sourceProducts,
            candidates: response.products,
            excludeProductIds: cartProductIds,
            cartSubtotal: cart.subtotal ?? cart.item_subtotal ?? 0,
            limit: 2,
          })
        })
        .catch(() => [])
    : []

  const shippingOptions = await shippingOptionsPromise
  return { cart, customer, shippingOptions, addonProducts, countryCode }
}
