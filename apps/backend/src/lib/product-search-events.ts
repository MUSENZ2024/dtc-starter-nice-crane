import type { SearchTypes } from "@medusajs/framework/types"

/** Related-record deletes refresh the parent product; only product.deleted removes a hit. */
export async function resolveSearchProductIds(
  event: { name: string; data: unknown },
  { container }: SearchTypes.SearchIngestionContext
) {
  const entries = (Array.isArray(event.data) ? event.data : [event.data]) as { id?: string | string[]; product_id?: string }[]
  const ids = Array.from(new Set(entries.flatMap(entry => entry?.id ? [entry.id].flat() : [])))
  const parentIds = entries.flatMap(entry => entry?.product_id ? [entry.product_id] : [])
  const entity = event.name.split(".")[0]
  if (entity === "product") return ids
  if (!ids.length) return parentIds
  const query = container.query
  const withDeleted = event.name.endsWith(".deleted")

  if (entity === "sales-channel") {
    const result: string[] = []
    for (let skip = 0; ; skip += 100) {
      const { search_result } = await query.search({
        entity: "product", fields: ["id"], filters: { sales_channel_ids: ids }, pagination: { take: 100, skip },
      })
      result.push(...search_result.hits.map(hit => hit.id))
      if (search_result.hits.length < 100) break
    }
    return result
  }

  const relations: Record<string, { entity: string; fields: string[]; pick: (row: any) => string[] }> = {
    "product-variant": { entity: "product_variant", fields: ["product_id"], pick: row => [row.product_id] },
    "product-option": { entity: "product_option", fields: ["product_id"], pick: row => [row.product_id] },
    "product-option-value": { entity: "product_option_value", fields: ["option.product_id"], pick: row => [row.option?.product_id] },
    "product-tag": { entity: "product_tag", fields: ["products.id"], pick: row => (row.products ?? []).map(p => p.id) },
    "product-category": { entity: "product_category", fields: ["products.id"], pick: row => (row.products ?? []).map(p => p.id) },
    "product-collection": { entity: "product_collection", fields: ["products.id"], pick: row => (row.products ?? []).map(p => p.id) },
    "product-type": { entity: "product_type", fields: ["products.id"], pick: row => (row.products ?? []).map(p => p.id) },
  }
  const relation = relations[entity]
  if (!relation) return parentIds
  const { data } = await query.graph({ entity: relation.entity, fields: relation.fields, filters: { id: ids }, withDeleted })
  const affectedIds = [...parentIds, ...data.flatMap(relation.pick)].filter(Boolean)
  // A delete may already have removed its join rows. The old index still knows
  // which products carried that tag/category/collection, so refresh those too.
  const indexedRelation = { "product-tag": "tag_ids", "product-category": "category_ids", "product-collection": "collection_id" }[entity]
  if (withDeleted && indexedRelation) {
    for (let skip = 0; ; skip += 100) {
      const { search_result } = await query.search({ entity: "product", fields: ["id"], filters: { [indexedRelation]: ids }, pagination: { skip, take: 100 } })
      affectedIds.push(...search_result.hits.map(hit => hit.id))
      if (search_result.hits.length < 100) break
    }
  }
  return Array.from(new Set(affectedIds))
}
