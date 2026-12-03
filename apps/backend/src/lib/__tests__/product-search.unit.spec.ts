import { toProductSearchDocument } from "../product-search-document"
import { resolveSearchProductIds } from "../product-search-events"

const product = (title: string, extra = {}) => ({ id: "prod_test", title, handle: "test", status: "published", ...extra })
const keywords = (title: string, extra = {}) => toProductSearchDocument(product(title, extra))!.keywords.split(" ")

test.each([
  ["Birkenstock Boston - Taupe", "birks"], ["Birkenstock Arizona - White", "slides"],
  ["The North Face Nuptse Jacket - Black", "northface"], ["The North Face Nuptse Jacket - Black", "tnf"],
  ["Adidas Samba OG", "addidas"], ["New Balance 9060", "nb"],
  ["Salomon XT-6", "sneakers"], ["Coach Tabby Shoulder Bag", "bags"],
  ["Cartier Panthère de Cartier Watch", "watches"], ["UGG Tasman", "slippers"],
])("indexes %s for %s", (title, query) => expect(keywords(title)).toContain(query))

test("combined category names do not turn clogs into slides or sandals into clogs", () => {
  const categories = [{ id: "cat", name: "Sandals & Clogs" }]
  expect(keywords("Birkenstock Boston", { categories })).not.toContain("slides")
  expect(keywords("Birkenstock Boston", { categories })).not.toContain("sandals")
  expect(keywords("Birkenstock Arizona", { categories })).not.toContain("clogs")
})
test("watches assigned to Bags retain their actual type", () => {
  const doc = toProductSearchDocument(product("Cartier Panthère Watch", { categories: [{ id: "cat", name: "Bags" }] }))!
  expect(doc.category_names).not.toContain("bags")
  expect(doc.keywords.split(" ")).not.toContain("bags")
})
test("a Nuptse vest is not described as a jacket", () => expect(keywords("The North Face Nuptse Vest")).not.toContain("jackets"))
test("does not invent brand-wide model aliases", () => {
  expect(keywords("New Balance 530")).not.toContain("9060")
  expect(keywords("Nike Dunk Low")).not.toContain("jordan")
})
test("excludes drafts and hidden service products", () => {
  expect(toProductSearchDocument(product("Nike Dunk", { status: "draft" }))).toBeNull()
  expect(toProductSearchDocument(product("Shipping Protection", { handle: "shipping-protection" }))).toBeNull()
})
test("indexes options, explicit attributes and SKU without exposing raw metadata", () => {
  const doc = toProductSearchDocument(product("New Label Coat", {
    metadata: { brand: "New Label", supplier_secret: "private" },
    options: [{ title: "Size", values: [{ value: "XL" }] }, { title: "Colour", values: [{ value: "Grey" }] }],
    variants: [{ sku: "MODEL-123" }], sales_channels: [{ id: "sc_1" }],
  }))!
  expect(doc.brand).toBe("New Label")
  expect(doc.sizes).toEqual(["XL"])
  expect(doc.colours).toEqual(["grey"])
  expect(doc.keywords).toContain("model 123")
  expect(doc.sales_channel_ids).toEqual(["sc_1"])
  expect(JSON.stringify(doc)).not.toContain("private")
})
test("resolves product event payloads containing arrays of ids", async () => {
  expect(await resolveSearchProductIds({ name: "product.updated", data: { id: ["p1", "p2"] } }, {} as never)).toEqual(["p1", "p2"])
})
test("deleted variants refresh their parent using soft-deleted records", async () => {
  const graph = jest.fn().mockResolvedValue({ data: [{ product_id: "p1" }] })
  expect(await resolveSearchProductIds({ name: "product-variant.deleted", data: { id: "v1" } }, { container: { query: { graph } } } as never)).toEqual(["p1"])
  expect(graph).toHaveBeenCalledWith(expect.objectContaining({ withDeleted: true, entity: "product_variant" }))
})
test("sales-channel deletion resolves more than 200 products", async () => {
  const all = Array.from({ length: 251 }, (_, i) => ({ id: `p${i}` }))
  const search = jest.fn().mockImplementation(({ pagination }) => Promise.resolve({ search_result: { hits: all.slice(pagination.skip, pagination.skip + pagination.take) } }))
  const ids = await resolveSearchProductIds({ name: "sales-channel.deleted", data: { id: "sc_1" } }, { container: { query: { search } } } as never)
  expect(ids).toHaveLength(251)
  expect(search).toHaveBeenCalledTimes(3)
})
test("deleted tags refresh old index matches even after join rows disappear", async () => {
  const graph = jest.fn().mockResolvedValue({ data: [] })
  const search = jest.fn().mockResolvedValue({ search_result: { hits: [{ id: "p1" }] } })
  expect(await resolveSearchProductIds({ name: "product-tag.deleted", data: { id: "tag1" } }, { container: { query: { graph, search } } } as never)).toEqual(["p1"])
  expect(search).toHaveBeenCalledWith(expect.objectContaining({ filters: { tag_ids: ["tag1"] } }))
})
