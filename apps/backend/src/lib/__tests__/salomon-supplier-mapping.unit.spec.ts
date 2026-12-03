import { planSalomonMappings, SALOMON_SUPPLIER_PRODUCTS } from "../salomon-supplier-mapping"
import { buildShopOrderPayload } from "../buckydrop-order"

const mensSizes = [4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11, 11.5]
export const products = SALOMON_SUPPLIER_PRODUCTS.map((p) => ({
  id: `product-${p.code}`, handle: p.handle, external_id: `yupoo-salomon-xt6-${p.code}`,
  variants: mensSizes.map((size) => ({
    id: `${p.code}-${size}`, title: `M ${size} / W ${size + 1}`, sku: `SALOMON-XT6-${p.code}-${size}`,
  })),
}))

describe("Salomon supplier mapping", () => {
  it("maps all 40 colours, excludes NZ stock, and leaves unavailable 478614 sizes unmapped", () => {
    const { rows, skipped } = planSalomonMappings([...products, {
      id: "nz-stock", handle: "salomon-xt-6-white-nz-stock", external_id: "NZSTOCK-SALOMON-XT6-412529-WHITE", variants: [],
    }])
    expect(rows).toHaveLength(631)
    expect(skipped).toHaveLength(9)
    expect(new Set(skipped.map((s) => s.code))).toEqual(new Set(["478614"]))
    expect(rows.some((r) => r.variant_id === "nz-stock")).toBe(false)
    expect(rows.filter((r) => r.supplier_attribute.includes("REMARK:"))).toHaveLength(234)
  })

  it("keeps 474506 and 491314 separate and uses the exact Black Silver M11 SKU", () => {
    const { rows } = planSalomonMappings(products)
    expect(rows.find((r) => r.variant_id === "474506-11")).toMatchObject({
      spu_code: "7839209462", sku_code: "131501406455",
      supplier_attribute: "474506 / M version / supplier size 45 (EU 45 1/3)",
    })
    expect(rows.find((r) => r.variant_id === "491314-11")?.sku_code).not.toBe("131501406455")
  })

  it("uses the separate listing for Blue Mood Indigo and discrete OT sizes for Portabella", () => {
    const { rows } = planSalomonMappings(products)
    expect(rows.find((r) => r.variant_id === "413949-4")).toMatchObject({ spu_code: "7839274680", sku_code: "131501497808" })
    const ot = rows.find((r) => r.variant_id === "475822-5")!
    expect(ot.spu_code).toBe("7877702709")
    expect(ot.cost_cny).toBe(160)
    expect(ot.supplier_attribute).toBe("475822 / OT version / supplier size 37.5 (EU 37 1/3)")
    expect(ot.sku_code).not.toBe(rows.find((r) => r.variant_id === "475822-4")?.sku_code)
  })

  it("sends exact grouped size remarks at both order and line level", () => {
    const { rows } = planSalomonMappings(products)
    const small = rows.filter((r) => ["474506-6", "474506-6.5"].includes(r.variant_id))
    expect(small[0].sku_code).toBe(small[1].sku_code)
    const payload = buildShopOrderPayload({
      id: "test", currency_code: "nzd",
      shipping_address: { first_name: "Test", address_1: "Test address", city: "Auckland", country_code: "nz" },
      items: small.map((r) => ({ id: r.variant_id, variant_id: r.variant_id, quantity: 1, unit_price: 170 })),
    }, small)
    expect(payload.orderRemark).toContain("REMARK: 474506 ship size 38.5 (EU 38 2/3)")
    expect(payload.orderRemark).toContain("REMARK: 474506 ship size 39 (EU 39 1/3)")
    expect((payload.productList as { productAttribute: string }[])[0].productAttribute).toContain("REMARK:")
  })

  it("fails closed on missing products, inconsistent US sizes, or a wrong colour code", () => {
    expect(() => planSalomonMappings(products.slice(1))).toThrow("Expected one")
    const wrong = structuredClone(products)
    wrong[0].variants[0].title = "M 4 / W 6"
    expect(() => planSalomonMappings(wrong)).toThrow("Unrecognized")
    wrong[0].external_id = "yupoo-salomon-xt6-474506"
    expect(() => planSalomonMappings(wrong)).toThrow("code mismatch")
  })

  it("uses US men's size when an existing listing displays a 1.5 women's offset", () => {
    const existing = structuredClone(products)
    const product = existing.find((p) => p.external_id === "yupoo-salomon-xt6-475822")!
    product.variants[2].title = "M 5 / W 6.5"
    expect(planSalomonMappings(existing).rows.find((r) => r.variant_id === "475822-5")?.supplier_attribute)
      .toContain("supplier size 37.5 (EU 37 1/3)")
  })
})
