import { PRODUCT_CANDIDATE_FIELDS } from "@lib/data/product-fields"
import { listProducts } from "@lib/data/products"
import { getFulfilmentState } from "@lib/util/fulfilment-state"
import {
  getRecommendationCandidatePool,
  getRecommendedProducts,
} from "@lib/util/product-recommendations"
import { HttpTypes } from "@medusajs/types"
import { cache } from "react"
import CompleteTheFitCard from "./quick-add-card"
import FreeDeliveryMessage from "./free-delivery-message"

type Props = {
  product: HttpTypes.StoreProduct
  countryCode: string
}

const CANDIDATE_PAGE_SIZE = 50
const CANDIDATE_HYDRATION_LIMIT = 32
// Recommendation candidates can be reused between page refreshes. Cart writes
// still validate current prices and availability with Medusa.
const RECOMMENDATION_REVALIDATE_SECONDS = 60 * 60
const RECOMMENDATION_INDEX_FIELDS =
  "id,title,handle,status,subtitle"

// Cache by product rather than a different 32-ID combination for every page.
// A candidate shared by many outfits is downloaded once per market/cache TTL.
const getRecommendationProduct = cache(async (countryCode: string, id: string) =>
  listProducts({
    countryCode,
    queryParams: { fields: PRODUCT_CANDIDATE_FIELDS, id: [id], limit: 1 },
    revalidateSeconds: RECOMMENDATION_REVALIDATE_SECONDS,
  }).then(({ response }) => response.products[0]),
)

const listRecommendationIndex = async (countryCode: string) => {
  const queryParams = {
    fields: RECOMMENDATION_INDEX_FIELDS,
    limit: CANDIDATE_PAGE_SIZE,
    order: "id",
  }
  const firstPage = await listProducts({
    countryCode,
    queryParams,
    revalidateSeconds: RECOMMENDATION_REVALIDATE_SECONDS,
  })
  const pageCount = Math.ceil(
    firstPage.response.count / CANDIDATE_PAGE_SIZE
  )
  const remainingPages = await Promise.all(
    Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) =>
      listProducts({
        countryCode,
        pageParam: index + 2,
        queryParams,
        revalidateSeconds: RECOMMENDATION_REVALIDATE_SECONDS,
      }).then(({ response }) => response.products)
    )
  )

  return [firstPage.response.products, ...remainingPages].flat()
}

export default async function CompleteTheFit({ product, countryCode }: Props) {
  const productsResponse = await listRecommendationIndex(countryCode).catch(() => [])
  // Cart-specific shipping messaging hydrates from the private session in the browser.
  const cartSubtotal = 0
  const cartGap = null

  const candidatePool = getRecommendationCandidatePool({
    sourceProducts: [product],
    candidates: productsResponse,
    excludeProductIds: [product.id],
    cartSubtotal,
    limit: CANDIDATE_HYDRATION_LIMIT,
  })
  const hydratedCandidates: HttpTypes.StoreProduct[] = []
  // Bound cold-cache concurrency without changing the candidate pool or rank.
  for (let offset = 0; offset < candidatePool.length; offset += 8) {
    const batch = await Promise.all(
      candidatePool.slice(offset, offset + 8).map((candidate) =>
        getRecommendationProduct(countryCode, candidate.id).catch(() => undefined),
      ),
    )
    hydratedCandidates.push(...batch.filter((candidate): candidate is HttpTypes.StoreProduct => Boolean(candidate)))
  }
  const recommendations = getRecommendedProducts({
    sourceProducts: [product],
    candidates: hydratedCandidates,
    excludeProductIds: [product.id],
    cartSubtotal,
    limit: 4,
  })

  if (!recommendations.length) {
    return null
  }

  return (
    <section className="mx-auto max-w-[1320px] px-[18px] pt-6 small:px-8">
      <div className="mb-6 flex flex-col gap-2 small:flex-row small:items-end small:justify-between">
        <div>
          <h2 className="text-[24px] font-black tracking-[-0.03em] small:text-[34px]">
            Complete the fit
          </h2>
          <p className="mt-1 max-w-[620px] text-[12px] font-medium text-[#666] small:text-[13px]">
            Selected to pair with {product.title}
          </p>
        </div>
        <FreeDeliveryMessage initialCartGap={cartGap} />
      </div>

      <div className="grid grid-cols-2 gap-2.5 small:grid-cols-4 small:gap-4">
        {recommendations.map((recommendation, index) => (
          <CompleteTheFitCard
            key={recommendation.id}
            product={recommendation}
            countryCode={countryCode}
            deliveryLabel={getFulfilmentState(recommendation).deliveryLabel}
            priority={index < 2}
          />
        ))}
      </div>
    </section>
  )
}
