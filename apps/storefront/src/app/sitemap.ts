import { listCategories } from "@lib/data/categories"
import { listCollections } from "@lib/data/collections"
import { listProducts } from "@lib/data/products"
import { normalizeCatalogueHandle } from "@lib/util/collection-destinations"
import { getBaseURL } from "@lib/util/env"
import { MetadataRoute } from "next"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getBaseURL()
  const staticPaths = [
    "",
    "/store",
    "/wrapped",
    "/clearance",
    "/faq",
    "/privacy",
    "/terms",
    "/track",
  ]
  const entries: MetadataRoute.Sitemap = staticPaths.map((path) => ({
    url: `${baseUrl}${path}`,
    changeFrequency: path === "" || path === "/store" ? "daily" : "monthly",
    priority: path === "" ? 1 : path === "/store" ? 0.9 : 0.5,
  }))

  const [categories, collectionsResult] = await Promise.all([
    listCategories({ limit: 100 }).catch(() => []),
    listCollections({ limit: "100" }).catch(() => ({
      collections: [],
      count: 0,
    })),
  ])

  // Empty collections are not useful search landing pages. Identity-only
  // requests avoid loading variants/prices just to check membership.
  const populatedCollections = await Promise.all(
    collectionsResult.collections.map(async (collection) => {
      const { response } = await listProducts({
        countryCode: "nz",
        queryParams: { collection_id: [collection.id], limit: 1, fields: "id,handle" },
      })
      return response.count > 0 ? collection : null
    })
  )

  entries.push(
    ...categories
      .filter((category) => category.handle)
      .map((category) => ({
        url: `${baseUrl}/categories/${encodeURIComponent(normalizeCatalogueHandle(category.handle!))}`,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
    ...populatedCollections
      .filter((collection): collection is NonNullable<typeof collection> => Boolean(collection?.handle))
      .map((collection) => ({
        url: `${baseUrl}/collections/${encodeURIComponent(normalizeCatalogueHandle(collection.handle!))}`,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      }))
  )

  const firstPage = await listProducts({
    countryCode: "nz",
    queryParams: { limit: 100, fields: "handle,updated_at" },
  }).catch(() => ({
    response: { products: [], count: 0 },
    nextPage: null,
  }))
  const pageCount = Math.ceil(firstPage.response.count / 100)
  const remainingPages = await Promise.all(
    Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) =>
      listProducts({
        countryCode: "nz",
        pageParam: index + 2,
        queryParams: { limit: 100, fields: "handle,updated_at" },
      }).then(({ response }) => response.products)
    )
  ).catch(() => [])
  const products = [
    ...firstPage.response.products,
    ...remainingPages.flat(),
  ]

  entries.push(
    ...products
      .filter((product) => product.handle)
      .map((product) => ({
        url: `${baseUrl}/products/${encodeURIComponent(normalizeCatalogueHandle(product.handle!))}`,
        lastModified: product.updated_at
          ? new Date(product.updated_at)
          : undefined,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      }))
  )

  return entries
}
