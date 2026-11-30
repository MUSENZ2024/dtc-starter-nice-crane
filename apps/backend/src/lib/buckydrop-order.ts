import { MedusaError } from "@medusajs/framework/utils"

type Address = {
  first_name?: string | null
  last_name?: string | null
  address_1?: string | null
  address_2?: string | null
  city?: string | null
  province?: string | null
  postal_code?: string | null
  country_code?: string | null
  phone?: string | null
}

export type OrderForBuckyDrop = {
  id: string
  display_id?: number | null
  email?: string | null
  currency_code: string
  shipping_address?: Address | null
  items?:
    | {
        id: string
        title?: string | null
        product_title?: string | null
        variant_id?: string | null
        quantity: number
        unit_price: number | string
        thumbnail?: string | null
      }[]
    | null
}

export type VariantMapRow = {
  variant_id: string
  platform: string
  spu_code: string
  sku_code: string
  product_link?: string | null
  supplier_attribute?: string | null
  cost_cny: number | string | { toString(): string }
}

const COUNTRY_NAMES: Record<string, string> = { nz: "New Zealand", au: "Australia" }

// partnerOrderNo: <=32 chars, unique per account. Duplicates are rejected, never merged.
export const partnerOrderNoFor = (order: OrderForBuckyDrop) =>
  `MUSE-${order.display_id ?? order.id}`.slice(0, 32)

export function buildShopOrderPayload(
  order: OrderForBuckyDrop,
  maps: VariantMapRow[],
  opts: { logisticsServiceCode?: string } = {}
): Record<string, unknown> {
  const a = order.shipping_address
  if (!a?.address_1 || !a.city || !a.country_code || !a.first_name) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, `Order ${order.id} has an incomplete shipping address`)
  }
  if (!a.phone) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, `Order ${order.id} has no shipping phone (required by BuckyDrop)`)
  }
  const byVariant = new Map(maps.map((m) => [m.variant_id, m]))
  const items = order.items ?? []
  const missing = items.filter((i) => !i.variant_id || !byVariant.has(i.variant_id))
  if (missing.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Unmapped variants (no BuckyDrop SKU): ${missing.map((i) => i.variant_id ?? i.id).join(", ")}`
    )
  }
  const cc = a.country_code.toUpperCase()
  return {
    partnerOrderNo: partnerOrderNoFor(order),
    partnerOrderNoName: `MUSE order #${order.display_id ?? order.id}`.slice(0, 64),
    contactName: [a.first_name, a.last_name].filter(Boolean).join(" ").slice(0, 100),
    contactPhone: a.phone,
    email: order.email ?? undefined,
    country: COUNTRY_NAMES[a.country_code.toLowerCase()] ?? cc,
    countryCode: cc,
    // NZ addresses often have no province; BuckyDrop requires one, so use the region if set, else the city.
    province: a.province || a.city,
    city: a.city,
    detailAddress: [a.address_1, a.address_2].filter(Boolean).join(", ").slice(0, 500),
    postCode: a.postal_code ?? undefined,
    partnerSaleCurrency: order.currency_code.toUpperCase(),
    orderDeliveryLogistics: opts.logisticsServiceCode,
    productList: items.map((i) => {
      const m = byVariant.get(i.variant_id!)!
      return {
        productName: (i.product_title ?? i.title ?? "Item").slice(0, 500),
        productAttribute: m.supplier_attribute ?? undefined, // supplier's size/colour, NOT MUSE's
        productCount: i.quantity,
        productImage: i.thumbnail ?? undefined,
        skuCode: m.sku_code,
        spuCode: m.spu_code,
        platform: m.platform,
        productLink: m.product_link ?? undefined,
        productPrice: Number(m.cost_cny.toString()), // CNY yuan; BuckyDrop does NOT convert
        partnerSalePrice: Number(i.unit_price), // MUSE selling price, order currency, major units
      }
    }),
  }
}
