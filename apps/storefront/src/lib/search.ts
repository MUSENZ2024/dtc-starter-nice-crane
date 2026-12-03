import { sdk } from "./config"

export const PRODUCT_SEARCH_INDEX = "product"
export const normalizeProductQuery = (query: string) => query.normalize("NFKC").replace(/[\u0000-\u001f\u007f]/g, " ").trim().replace(/\s+/g, " ").slice(0, 200)
export type ProductSearchHit = { id: string; title: string; handle: string; thumbnail?: string; brand?: string; brand_key?: string }
export type ProductSearchResult = {
  hits: { id: string; document: ProductSearchHit }[]
  metadata: { count: number; skip?: number; take?: number }
}
export type ProductSearchFilters = { categoryIds?: string[]; collectionIds?: string[]; tagGroups?: string[][]; colourTagIds?: string[] }

// Explicit product-type intent constrains broad descriptions and mixed legacy categories.
const productTypeIntents: [RegExp, string[]][] = [
  [/\b(slides?)\b/i, ["slide"]], [/\b(sandals?)\b/i, ["sandal"]],
  [/\b(clogs?|mules?)\b/i, ["clog"]], [/\b(boots?)\b/i, ["boot"]],
  [/\b(slippers?)\b/i, ["slipper"]], [/\b(sneakers?|trainers?|runners?)\b/i, ["sneaker"]],
  [/\b(loafers?)\b/i, ["loafer"]],
  [/\b(jackets?|coats?|parkas?)\b/i, ["jacket"]], [/\b(vests?|gilets?)\b/i, ["vest"]],
  [/\b(puffers?)\b/i, ["puffer"]], [/\b(hoodies?)\b/i, ["hoodie"]],
  [/\b(bags?|handbags?|totes?)\b/i, ["bag"]], [/\b(watches?|timepieces?)\b/i, ["watch"]],
  [/\b(sunglasses?|eyewear)\b/i, ["sunglass"]], [/\b(wallets?|cardholders?)\b/i, ["wallet"]],
]

export function buildProductSearchRequest(query: string, take: number, skip: number, filters: ProductSearchFilters = {}) {
  const conditions: Record<string, unknown>[] = []
  for (const [pattern, types] of productTypeIntents) if (pattern.test(query)) conditions.push({ product_types: types })
  if (filters.categoryIds?.length) conditions.push({ category_ids: filters.categoryIds })
  if (filters.collectionIds?.length) conditions.push({ collection_id: filters.collectionIds })
  for (const group of filters.tagGroups ?? []) if (group.length) conditions.push({ tag_ids: group })
  if (filters.colourTagIds?.length) conditions.push({ tag_ids: filters.colourTagIds })
  return {
    entity: PRODUCT_SEARCH_INDEX,
    fields: ["id", "title", "handle", "thumbnail", "brand", "brand_key"],
    filters: { q: normalizeProductQuery(query), ...(conditions.length ? { $and: conditions } : {}) },
    pagination: { take: Math.min(100, Math.max(1, take)), skip: Math.max(0, skip) },
    search_options: { match_strategy: "last" as const, typo_tolerance: true },
  }
}

/** Shared by the live dropdown and full results. No broad 'any term' fallback. */
export async function searchProductIndex(query: string, take = 12, skip = 0, filters: ProductSearchFilters = {}): Promise<ProductSearchResult> {
  if (!normalizeProductQuery(query)) return { hits: [], metadata: { count: 0 } }
  const response = await sdk.client.fetch<{ results: ProductSearchResult[] }>("/store/search", {
    method: "POST", body: buildProductSearchRequest(query, take, skip, filters), cache: "no-store",
  })
  const result = response.results?.[0]
  if (!result || !Array.isArray(result.hits) || !Number.isFinite(result.metadata?.count)) throw new Error("Invalid product search response")
  return result
}

/** Read all matching identities for price/size/stock filtering, without a 100/200-item cap. */
export async function searchAllProductIds(query: string, filters: ProductSearchFilters = {}) {
  const ids: string[] = []
  const seen = new Set<string>()
  for (let skip = 0; ; skip += 100) {
    const result = await searchProductIndex(query, 100, skip, filters)
    if (result.hits.some(hit => seen.has(hit.id))) throw new Error("Product search changed during pagination; please retry")
    result.hits.forEach(hit => seen.add(hit.id))
    ids.push(...result.hits.map(hit => hit.id))
    if (skip + result.hits.length >= result.metadata.count) break
    if (!result.hits.length) throw new Error("Product search pagination stopped before the end")
  }
  return Array.from(new Set(ids))
}
