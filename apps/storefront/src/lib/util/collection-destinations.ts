// Legacy merchandising collections can be empty even when the catalogue has
// relevant products. Only use these destinations after confirming emptiness.
export const emptyCollectionDestinations: Record<string, string> = {
  sale: "/clearance",
  "new-arrivals": "/store?sortBy=created_at",
  "best-sellers": "/store?sortBy=best_sellers",
  "winter-drop": "/categories/outerwear",
}

export const normalizeCatalogueHandle = (handle: string) => handle.trim()
