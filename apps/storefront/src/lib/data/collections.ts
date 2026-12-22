"use server"

import { publicSdk as sdk } from "@lib/config"
import { normalizeCatalogueHandle } from "@lib/util/collection-destinations"
import { isDraftedBrandContent } from "@lib/util/brand-visibility"
import { HttpTypes } from "@medusajs/types"

export const retrieveCollection = async (id: string) => {
  return await sdk.client
    .fetch<{ collection: HttpTypes.StoreCollection }>(
      `/store/collections/${id}`,
      {
        next: { revalidate: 300 },
        cache: "force-cache",
      }
    )
    .then(({ collection }) => isDraftedBrandContent(collection.title, collection.handle) ? null : collection)
}

export const listCollections = async (
  queryParams: Record<string, string> = {}
): Promise<{ collections: HttpTypes.StoreCollection[]; count: number }> => {
  const query = {
    // Collection selectors and route generation only need identity fields.
    // Fetching *products made this shared response exceed Next's 2 MB cache
    // limit, turning a supposedly cached lookup into repeated network work.
    fields: "id,title,handle",
    limit: "100",
    offset: "0",
    ...queryParams,
  }

  return await sdk.client
    .fetch<{ collections: HttpTypes.StoreCollection[]; count: number }>(
      "/store/collections",
      {
        query,
        next: { revalidate: 300 },
        cache: "force-cache",
      }
    )
    .then(({ collections }) => ({
      collections: collections.filter((collection) => !isDraftedBrandContent(collection.title, collection.handle)).map((collection) => ({
        ...collection,
        handle: collection.handle ? normalizeCatalogueHandle(collection.handle) : collection.handle,
      })),
      count: collections.length,
    }))
}

export const getCollectionByHandle = async (
  handle: string
): Promise<HttpTypes.StoreCollection | null> => {
  if (isDraftedBrandContent(handle)) return null
  const normalizedHandle = normalizeCatalogueHandle(handle)
  const collection = await sdk.client
    .fetch<HttpTypes.StoreCollectionListResponse>(`/store/collections`, {
      query: { handle: normalizedHandle, fields: "id,title,handle" },
      next: { revalidate: 300 },
      cache: "force-cache",
    })
    .then(({ collections }) => collections[0] || null)

  if (collection) return collection

  // Resolve legacy records whose stored handle contains leading whitespace.
  // Their IDs remain unchanged; links and public URLs use the clean handle.
  const { collections } = await listCollections()
  return collections.find((candidate) => candidate.handle === normalizedHandle) || null
}
