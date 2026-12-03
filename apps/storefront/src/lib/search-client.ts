import { createInstantSearchAdapter } from "@medusajs/instantsearch-adapter"
import { sdk } from "./config"
import { buildProductSearchRequest } from "./search"

import { PRODUCT_SEARCH_INDEX } from "./search"
export { PRODUCT_SEARCH_INDEX } from "./search"

export const { searchClient } = createInstantSearchAdapter({
  // The adapter intentionally exposes the small SDK fetch surface it needs;
  // Medusa's fetch generics are wider than that structural contract.
  sdk: sdk as never,
  path: "/store/search",
  placeholderSearch: false,
  indexSpecificSearchParameters: {
    [PRODUCT_SEARCH_INDEX]: {
      fields: ["id", "title", "handle", "thumbnail"],
    },
  },
  additionalSearchParameters: {
    search_options: buildProductSearchRequest("", 12, 0).search_options,
  },
})
