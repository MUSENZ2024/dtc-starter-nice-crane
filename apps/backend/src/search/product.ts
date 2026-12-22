import type { SearchTypes } from "@medusajs/framework/types"
import { hydrateSearchProducts } from "../lib/product-search-hydration"
import { defineSearchIndex, graphConsume, graphSeed, search } from "@medusajs/framework/utils"
import { toProductSearchDocument, type SearchProduct } from "../lib/product-search-document"
import { resolveSearchProductIds } from "../lib/product-search-events"

const fields = search.define({
  id: search.keyword().filterable(),
  status: search.keyword().filterable().retrievable(false),
  sales_channel_ids: search.keyword().array().filterable().retrievable(false),
  title: search.text().searchable({ weight: 5 }).sortable(),
  subtitle: search.text().searchable({ weight: 2 }),
  description: search.text().searchable({ weight: 1 }),
  handle: search.keyword().filterable(),
  thumbnail: search.keyword(),
  created_at: search.date().sortable(),
  brand: search.keyword().searchable({ weight: 4 }).filterable().facetable(),
  brand_key: search.keyword().filterable(),
  category_ids: search.keyword().array().filterable(),
  product_types: search.keyword().array().filterable().facetable(),
  category_names: search.keyword().array().searchable({ weight: 3 }).facetable(),
  collection_id: search.keyword().filterable(),
  tag_ids: search.keyword().array().filterable(),
  tag_values: search.keyword().array().searchable({ weight: 2 }),
  sizes: search.keyword().array().filterable().facetable(),
  colours: search.keyword().array().searchable({ weight: 2 }).filterable().facetable(),
  keywords: search.text().searchable({ weight: 2 }).retrievable(false),
})

const source = {
  fields: [
    "id", "title", "subtitle", "description", "handle", "thumbnail", "status", "created_at", "metadata",
    "collection.id", "collection.title", "collection.handle", "type.value",
  ],
  transform: async (products: SearchProduct[], context: SearchTypes.SearchIngestionContext) => (await hydrateSearchProducts(products, context.container.query)).flatMap(product => {
    const document = toProductSearchDocument(product)
    return document ? [document] : []
  }),
}

export const productIndex = defineSearchIndex({
  name: "product", entity: "product", fields,
  settings: { typo_tolerance: { enabled: true } },
  // New sizes (variant / option-value created) are not listened to: creating a
  // product emits one event per size, and re-indexing the product for each one
  // ran the backend out of memory. product.created already indexes every size.
  events: [
    "product.created", "product.updated", "product.deleted",
    "product-variant.updated", "product-variant.deleted",
    "product-option.created", "product-option.updated", "product-option.deleted",
    "product-option-value.updated", "product-option-value.deleted",
    "product-tag.updated", "product-tag.deleted", "product-category.updated", "product-category.deleted",
    "product-collection.updated", "product-collection.deleted", "product-type.updated", "product-type.deleted",
    "sales-channel.deleted",
  ],
  consume: graphConsume({ ...source, resolve_ids: resolveSearchProductIds, is_delete: event => event.name === "product.deleted" }),
  seed: graphSeed(source),
})
