import { getRemainingItemQuantities, getShipmentItemQuantities } from "../shipment-email-items"

describe("shipment email items", () => {
  it("uses only the line items and quantities in the current fulfillment", () => {
    expect(Object.fromEntries(getShipmentItemQuantities([{ line_item_id: "local", quantity: 1 }]))).toEqual({ local: 1 })
  })

  it("shows an unshipped order line as still to come", () => {
    const remaining = getRemainingItemQuantities({
      orderItems: [{ id: "local", quantity: 1 }, { id: "standard", quantity: 1 }],
      fulfillments: [
        { id: "ful_local", shipped_at: "2026-09-17T08:00:00.000Z", items: [{ line_item_id: "local", quantity: 1 }] },
        { id: "ful_standard", shipped_at: null, items: [{ line_item_id: "standard", quantity: 1 }] },
      ],
      currentFulfillmentId: "ful_local",
    })
    expect(Object.fromEntries(remaining)).toEqual({ standard: 1 })
  })

  it("does not call an item remaining after its later shipment", () => {
    const remaining = getRemainingItemQuantities({
      orderItems: [{ id: "local", quantity: 1 }, { id: "standard", quantity: 1 }],
      fulfillments: [
        { id: "ful_local", shipped_at: "2026-09-17T08:00:00.000Z", items: [{ line_item_id: "local", quantity: 1 }] },
        { id: "ful_standard", shipped_at: null, items: [{ line_item_id: "standard", quantity: 1 }] },
      ],
      currentFulfillmentId: "ful_standard",
    })
    expect(Object.fromEntries(remaining)).toEqual({})
  })
  it("counts every fulfillment in a parcel even when the order snapshot is stale", () => {
    expect(Object.fromEntries(getRemainingItemQuantities({
      orderItems: [{ id: "taupe", quantity: 1 }, { id: "black", quantity: 1 }],
      fulfillments: [
        { id: "a", shipped_at: null, items: [{ line_item_id: "taupe", quantity: 1 }] },
        { id: "b", shipped_at: null, items: [{ line_item_id: "black", quantity: 1 }] },
      ], currentFulfillmentId: "a", currentFulfillmentIds: ["a", "b"],
    }))).toEqual({})
  })
  it("ignores canceled fulfillments and uses the current order line quantity", () => {
    expect(Object.fromEntries(getRemainingItemQuantities({
      orderItems: [{ id: "taupe", quantity: 2, detail: { quantity: 1 } }, { id: "black", quantity: 1 }],
      fulfillments: [
        { id: "a", shipped_at: "done", items: [{ line_item_id: "taupe", quantity: 1 }] },
        { id: "canceled", canceled_at: "done", shipped_at: "done", items: [{ line_item_id: "black", quantity: 1 }] },
      ], currentFulfillmentId: "a",
    }))).toEqual({ black: 1 })
  })

})
