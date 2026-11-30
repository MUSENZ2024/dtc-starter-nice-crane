import { Metadata } from "next"
import { notFound, redirect } from "next/navigation"

import { getCollectionByHandle, listCollections } from "@lib/data/collections"
import { listProducts } from "@lib/data/products"
import { emptyCollectionDestinations } from "@lib/util/collection-destinations"
import { listRegions } from "@lib/data/regions"
import { StoreCollection, StoreRegion } from "@medusajs/types"
import CollectionTemplate from "@modules/collections/templates"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"

type Props = {
  params: Promise<{ handle: string; countryCode: string }>
  searchParams: Promise<{
    page?: string
    sortBy?: SortOptions
  }>
}

export const PRODUCT_LIMIT = 12

export async function generateStaticParams() {
  const { collections } = await listCollections({
    fields: "id,title,handle",
  })

  if (!collections) {
    return []
  }

  const countryCodes = await listRegions().then(
    (regions: StoreRegion[]) =>
      regions
        ?.map((r) => r.countries?.map((c) => c.iso_2))
        .flat()
        .filter(Boolean) as string[]
  )

  const collectionHandles = collections.map(
    (collection: StoreCollection) => collection.handle
  )

  const staticParams = countryCodes
    ?.map((countryCode: string) =>
      collectionHandles.map((handle: string | undefined) => ({
        countryCode,
        handle,
      }))
    )
    .flat()

  return staticParams
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const collection = await getCollectionByHandle(params.handle)

  if (!collection) {
    notFound()
  }

  const collectionDescription =
    typeof collection.metadata?.seo_description === "string"
      ? collection.metadata.seo_description.trim()
      : ""
  const metadata = {
    title: { absolute: `${collection.title} | MUSE NZ` },
    description:
      collectionDescription ||
      `Shop the ${collection.title} collection at MUSE NZ. Discover affordable sneakers, shoes, outerwear and streetwear with tracked New Zealand delivery.`,
    robots: { index: true, follow: true },
    alternates: {
      canonical: `/collections/${params.handle}`,
    },
  } as Metadata

  return metadata
}

export default async function CollectionPage(props: Props) {
  const searchParams = await props.searchParams
  const params = await props.params
  const { sortBy, page } = searchParams

  const collection = await getCollectionByHandle(params.handle).then(
    (collection) => collection
  )

  if (!collection) {
    notFound()
  }

  const destination = emptyCollectionDestinations[params.handle]
  if (destination) {
    const { response } = await listProducts({
      countryCode: params.countryCode,
      queryParams: { collection_id: [collection.id], limit: 1, fields: "id,handle" },
    })
    if (response.count === 0) {
      const query = new URLSearchParams(destination.split("?")[1])
      if (page) query.set("page", page)
      if (sortBy) query.set("sortBy", sortBy)
      const suffix = query.toString()
      const prefix = params.countryCode === "nz" ? "" : `/${params.countryCode}`
      redirect(`${prefix}${destination.split("?")[0]}${suffix ? `?${suffix}` : ""}`)
    }
  }

  return (
    <CollectionTemplate
      collection={collection}
      page={page}
      sortBy={sortBy}
      countryCode={params.countryCode}
    />
  )
}
