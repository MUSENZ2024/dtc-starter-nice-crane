import { resolveParcelItems, allocateParcel } from "../buckydrop-tracking-matching"
import { trackingErrorMessage } from "../buckydrop-tracking-errors"
const line = { orderCode: "PO1", skuCode: "old-sku", bdSkuCode: "bd1", packageQuantity: 1 }
const po = [{ orderCode: "PO1", poOrderDetails: [{ ...line, productName: "Nuptse", specifications: "Pink / S" }] }]
const items = [{ id: "i1", variant_id: "v1", title: "Nuptse", variant_title: "Pink / S", quantity: 1 }]
describe("historical BuckyDrop parcel bindings", () => {
  it("recovers an old supplier SKU from the original MUSE purchase name", () => {
    expect(resolveParcelItems([line], po, items, [{ variant_id: "v1", sku_code: "new-sku" }]).items).toEqual([{ id: "i1", quantity: 1 }])
  })
  it("uses immutable line bindings after mapping changes", () => {
    expect(resolveParcelItems([line], po, items, [], [{ source: "PO1:bd1", item_id: "i1" }]).items[0].id).toBe("i1")
  })
  it("never assigns a parcel from another order or exceeds the purchased quantity", () => {
    expect(() => resolveParcelItems([{ ...line, orderCode: "OTHER" }], po, items, [])).toThrow(/verified/)
    expect(() => resolveParcelItems([{ ...line, packageQuantity: 2 }], po, items, [])).toThrow(/exceeds/)
  })
  it("does not guess among multiple sizes or products", () => {
    const choices = [{ ...items[0], variant_title: "M" }, { ...items[0], id: "i2", variant_title: "L" }]
    expect(() => resolveParcelItems([line], po, choices, [])).toThrow(/needs review/)
  })
  it("distinguishes two original products in one parcel even after both supplier SKUs change", () => {
    const p = [{ orderCode: "PO1", poOrderDetails: [{ ...line, productName: "Pink Boston" }, { ...line, skuCode: "taupe", bdSkuCode: "bd2", productName: "Taupe Boston" }] }]
    expect(resolveParcelItems([line, { ...line, skuCode: "taupe", bdSkuCode: "bd2" }], p,
      [{ ...items[0], title: "Pink Boston" }, { ...items[0], id: "i2", title: "Taupe Boston" }], []).items)
      .toEqual([{ id: "i1", quantity: 1 }, { id: "i2", quantity: 1 }])
  })
})
describe("parcel to Medusa fulfillment allocation", () => {
  const f = (id: string, ids: string[]) => ({ id, provider_id: "manual_manual", items: ids.map(line_item_id => ({ line_item_id, quantity: 1 })), labels: [] })
  it("allocates one parcel across two existing fulfillments (#1266)", () => {
    const plan = allocateParcel([{ id: "pink", quantity: 1 }, { id: "taupe", quantity: 1 }], [f("f1", ["pink"]), f("f2", ["taupe"])], "TRACK", "PG1", [])
    expect(plan.allocations).toHaveLength(2)
    expect(plan.create).toEqual([])
  })
  it("splits a combined manual fulfillment and keeps the unscanned item unshipped (#1327)", () => {
    const plan = allocateParcel([{ id: "taupe", quantity: 1 }], [f("f1", ["taupe", "khaki"])], "TRACK", "PG1", [])
    expect(plan.allocations[0].items).toEqual([{ id: "taupe", quantity: 1 }])
    expect(plan.allocations[0].remainder).toEqual([{ id: "khaki", quantity: 1 }])
  })
  it("does not split a booked external carrier fulfillment", () => {
    expect(() => allocateParcel([{ id: "taupe", quantity: 1 }], [{ ...f("f1", ["taupe", "khaki"]), provider_id: "external" }], "TRACK", "PG1", [])).toThrow(/manual/)
  })
  it("rejects existing conflicting tracking instead of reshipping", () => {
    const shipped = { ...f("f1", ["i1"]), shipped_at: "done", labels: [{ tracking_number: "OTHER" }] }
    expect(() => allocateParcel([{ id: "i1", quantity: 1 }], [shipped], "TRACK", "PG1", items)).toThrow(/conflicting/)
  })
  it("reconciles an already shipped matching tracking number without another shipment", () => {
    const shipped = { ...f("f1", ["i1"]), shipped_at: "done", labels: [{ tracking_number: "TRACK" }] }
    expect(allocateParcel([{ id: "i1", quantity: 1 }], [shipped], "TRACK", "PG1", items).allocations[0].alreadyShipped).toBe(true)
  })
  it("permits attaching a verified number to an already shipped unlabeled fulfillment", () => {
    const shipped = { ...f("f1", ["i1"]), shipped_at: "done" }
    expect(allocateParcel([{ id: "i1", quantity: 1 }], [shipped], "TRACK", "PG1", items).create).toEqual([])
  })
})
it("extracts real workflow errors rather than logging unknown error", () => {
  expect(trackingErrorMessage([{ error: { message: "Request frequency restricted" } }])).toBe("Request frequency restricted")
  expect(trackingErrorMessage(new Error("Connection failed"))).toBe("Connection failed")
})
