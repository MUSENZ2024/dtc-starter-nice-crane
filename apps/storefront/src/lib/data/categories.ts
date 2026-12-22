import { publicSdk as sdk } from "@lib/config"
import { isDraftedBrandContent } from "@lib/util/brand-visibility"
import { HttpTypes } from "@medusajs/types"

const CATEGORY_LIST_FIELDS =
  "*category_children, products.id, products.status, *parent_category, *parent_category.parent_category"
const CATEGORY_DETAIL_FIELDS =
  "*category_children, products.id, products.status"

const hideDraftCategoryProducts = (
  categories: HttpTypes.StoreProductCategory[]
): HttpTypes.StoreProductCategory[] =>
  categories.filter((category) => !isDraftedBrandContent(category.name, category.handle)).map((category) => ({
    ...category,
    category_children: category.category_children
      ? hideDraftCategoryProducts(category.category_children)
      : category.category_children,
    products: category.products?.filter((product) => {
      const status = (product as HttpTypes.StoreProduct & { status?: string })
        .status

      return status ? status === "published" : true
    }),
  }))

export const listCategories = async (query?: Record<string, unknown>) => {
  const limit = query?.limit || 100

  return sdk.client
    .fetch<{ product_categories: HttpTypes.StoreProductCategory[] }>(
      "/store/product-categories",
      {
        query: {
          fields: CATEGORY_LIST_FIELDS,
          limit,
          ...query,
        },
        next: { revalidate: 300 },
        cache: "force-cache",
      }
    )
    .then(({ product_categories }) =>
      hideDraftCategoryProducts(product_categories)
    )
}

export const getCategoryByHandle = async (categoryHandle: string[]) => {
  const handle = `${categoryHandle.join("/")}`

  return sdk.client
    .fetch<HttpTypes.StoreProductCategoryListResponse>(
      `/store/product-categories`,
      {
        query: {
          fields: CATEGORY_DETAIL_FIELDS,
          handle,
        },
        next: { revalidate: 300 },
        cache: "force-cache",
      }
    )
    .then(
      ({ product_categories }) =>
        hideDraftCategoryProducts(product_categories)[0]
    )
}
