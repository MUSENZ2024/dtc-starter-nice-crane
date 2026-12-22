import { hydrateSearchProducts } from "../product-search-hydration"

it("loads independent relation groups separately and preserves search content", async () => {
  const row = { id: "p1", sales_channels: [{ id: "sc" }], categories: [{ id: "cat", name: "Shoes" }], tags: [{ id: "t", value: "new" }], options: [{ title: "Size", values: [{ value: "40" }] }], variants: [{ title: "40", sku: "SKU" }] }
  const graph = jest.fn(async ({ fields }: any) => ({ data: [Object.fromEntries([['id', row.id], ...Object.entries(row).filter(([key]) => key !== 'id' && fields.some((f: string) => f.startsWith(key + '.')))])] }))
  const products = await hydrateSearchProducts([{ id: "p1", title: "Shoes", thumbnail: "image.jpg" }], { graph })
  expect(products[0]).toMatchObject(row)
  expect(products[0].thumbnail).toBe("image.jpg")
  for (const [input] of graph.mock.calls as any) {
    expect(new Set(input.fields.filter((f: string) => f !== "id").map((f: string) => f.split('.')[0])).size).toBe(1)
  }
  expect(graph.mock.calls).toHaveLength(5)
})

it("bounds relation reads and only loads fallback images where needed", async () => {
  const graph = jest.fn(async () => ({ data: [] }))
  await hydrateSearchProducts(Array.from({ length: 45 }, (_, i) => ({ id: `p${i}`, thumbnail: i === 0 ? null : "image" })), { graph })
  expect(graph.mock.calls).toHaveLength(16)
  for (const [input] of graph.mock.calls as any) expect(input.filters.id.length).toBeLessThanOrEqual(20)
})
