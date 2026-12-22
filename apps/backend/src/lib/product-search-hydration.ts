import type { SearchProduct } from "./product-search-document"

type Query = { graph: (input: { entity: string; fields: string[]; filters: { id: string[] } }) => Promise<{ data: unknown[] }> }
// Keep independent to-many relations out of a single product read. Their joined
// rows multiply before hydration and can exhaust the worker on large catalogues.
export async function hydrateSearchProducts(products: SearchProduct[], query: Query): Promise<SearchProduct[]> {
  const result: SearchProduct[] = []
  for (let start = 0; start < products.length; start += 20) {
    const batch = products.slice(start, start + 20).map(product => ({ ...product }))
    const byId = new Map(batch.map(product => [product.id, product]))
    for (const fields of [
      ["sales_channels.id"], ["categories.id", "categories.name", "categories.handle"],
      ["tags.id", "tags.value"], ["options.title", "options.values.value"],
      ["variants.sku", "variants.title"],
    ]) {
      const { data } = await query.graph({ entity: "product", fields: ["id", ...fields], filters: { id: [...byId.keys()] } })
      for (const row of data as SearchProduct[]) {
        const product = byId.get(row.id)
        if (product) Object.assign(product, row)
      }
    }
    const missingThumbnails = batch.filter(product => !product.thumbnail).map(product => product.id)
    if (missingThumbnails.length) {
      const { data } = await query.graph({ entity: "product", fields: ["id", "images.url"], filters: { id: missingThumbnails } })
      for (const row of data as SearchProduct[]) {
        const product = byId.get(row.id)
        if (product) product.images = row.images
      }
    }
    result.push(...batch)
  }
  return result
}
