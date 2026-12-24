import { getBostonColours, isStandardBoston } from "@lib/data/boston"
import { Metadata } from "next"
import { notFound } from "next/navigation"
import { cache } from "react"
import { PRODUCT_DETAIL_FIELDS } from "@lib/data/product-fields"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import ProductTemplate from "@modules/products/templates"
import { getBaseURL } from "@lib/util/env"
import { getProductPrice } from "@lib/util/get-product-price"
import { getFulfilmentState } from "@lib/util/fulfilment-state"
import MetaViewContentTracker from "@modules/analytics/components/meta-view-content-tracker"

type Props = {
  params: Promise<{ countryCode: string; handle: string }>
}

const getProductByHandle = cache(async (countryCode: string, handle: string) =>
  listProducts({
    countryCode,
    queryParams: { handle, fields: PRODUCT_DETAIL_FIELDS },
  }).then(({ response }) => response.products[0])
)

// Generate on demand, then refresh at most once a minute. No catalogue-wide build crawl.
// Fail closed if a future change introduces cookies or uncached reads.
export const dynamic = "error"
export const dynamicParams = true
export const revalidate = 3600
export async function generateStaticParams() {
  return []
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const { handle } = params
  const region = await getRegion(params.countryCode)

  if (!region) {
    notFound()
  }

  const product = await getProductByHandle(params.countryCode, handle)

  if (!product) {
    notFound()
  }

  const seoTitle = typeof product.metadata?.seo_title === "string" ? product.metadata.seo_title.trim() : ""
  const metaDescription = typeof product.metadata?.meta_description === "string" ? product.metadata.meta_description.trim() : ""
  const description =
    metaDescription || product.description ||
    `Shop ${product.title} at MUSE NZ. Affordable sneakers, shoes and streetwear with tracked delivery across New Zealand.`

  return {
    title: seoTitle ? { absolute: seoTitle } : product.title,
    description,
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    alternates: {
      canonical: `/products/${handle}`,
    },
    openGraph: {
      type: "website",
      url: `/products/${handle}`,
      title: seoTitle || `${product.title} | MUSE NZ`,
      description,
      images: product.thumbnail ? [product.thumbnail] : [],
    },
    twitter: {
      card: "summary_large_image",
      title: seoTitle || `${product.title} | MUSE NZ`,
      description,
      images: product.thumbnail ? [product.thumbnail] : [],
    },
  }
}

export default async function ProductPage(props: Props) {
  const params = await props.params
  const region = await getRegion(params.countryCode)

  if (!region) {
    notFound()
  }

  const pricedProduct = await getProductByHandle(params.countryCode, params.handle)

  if (!pricedProduct) {
    notFound()
  }

  // Match the actual Standard Delivery handles; NZ Stock keeps its own PDP.
  const bostonColours = isStandardBoston(pricedProduct)
    ? await getBostonColours(params.countryCode)
    : undefined
  const displayProduct = bostonColours?.find(colour => colour.product?.id === pricedProduct.id)?.product ?? pricedProduct

  const images = pricedProduct.images
  const galleryImages = images?.length
    ? images
    : pricedProduct.thumbnail
      ? [
          {
            id: `${pricedProduct.id}-thumbnail`,
            url: pricedProduct.thumbnail,
            rank: 0,
          },
        ]
      : []
  const { cheapestPrice } = getProductPrice({ product: pricedProduct })
  const fulfilment = getFulfilmentState(pricedProduct)
  const deliveryDays =
    fulfilment.kind === "nz-stock"
      ? { minValue: 1, maxValue: 3 }
      : { minValue: 13, maxValue: 16 }
  const inStock =
    pricedProduct.variants?.some(
      (variant) =>
        !variant.manage_inventory ||
        variant.allow_backorder ||
        (variant.inventory_quantity ?? 0) > 0
    ) ?? false
  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: pricedProduct.title,
    description: pricedProduct.description || pricedProduct.title,
    image: pricedProduct.images?.map((image) => image.url).filter(Boolean),
    sku: pricedProduct.variants?.[0]?.sku || pricedProduct.id,
    brand: {
      "@type": "Brand",
      name:
        (pricedProduct.metadata?.brand as string | undefined) ||
        pricedProduct.collection?.title ||
        "MUSE NZ",
    },
    url: `${getBaseURL()}/products/${params.handle}`,
    offers: cheapestPrice
      ? {
          "@type": "Offer",
          price: cheapestPrice.calculated_price_number,
          priceCurrency: cheapestPrice.currency_code.toUpperCase(),
          availability: `https://schema.org/${inStock ? "InStock" : "OutOfStock"}`,
          itemCondition: "https://schema.org/NewCondition",
          url: `${getBaseURL()}/products/${params.handle}`,
          seller: {
            "@id": `${getBaseURL()}/#organization`,
          },
          shippingDetails: {
            "@type": "OfferShippingDetails",
            shippingDestination: {
              "@type": "DefinedRegion",
              addressCountry: "NZ",
            },
            deliveryTime: {
              "@type": "ShippingDeliveryTime",
              transitTime: {
                "@type": "QuantitativeValue",
                ...deliveryDays,
                unitCode: "DAY",
              },
            },
          },
        }
      : undefined,
  }
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: getBaseURL(),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Shop",
        item: `${getBaseURL()}/store`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: pricedProduct.title,
        item: `${getBaseURL()}/products/${params.handle}`,
      },
    ],
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([productJsonLd, breadcrumbJsonLd]),
        }}
      />
      <MetaViewContentTracker
        contentId={pricedProduct.id}
        contentName={pricedProduct.title}
        currency={cheapestPrice?.currency_code ?? region.currency_code ?? "nzd"}
        value={cheapestPrice?.calculated_price_number ?? 0}
      />
      <ProductTemplate
        product={displayProduct}
        bostonColours={bostonColours}
        region={region}
        countryCode={params.countryCode}
        images={galleryImages}
      />
    </>
  )
}
