import ProductPage, { generateMetadata as productMetadata } from "../../../[countryCode]/(main)/products/[handle]/page"

type Props = { params: Promise<{ handle: string }> }

// Match the public URL directly so on-demand ISR is also used for products
// added after a deployment. Rewriting a missing locale segment prevents
// Next.js from matching its prerender manifest for unbuilt product paths.
export const dynamic = "error"
export const dynamicParams = true
export const revalidate = 3600
export async function generateStaticParams() {
  return []
}

const marketProps = (props: Props) => ({
  params: props.params.then(params => ({ ...params, countryCode: "nz" })),
})

export async function generateMetadata(props: Props) {
  return productMetadata(marketProps(props))
}

export default function PublicProductPage(props: Props) {
  return ProductPage(marketProps(props))
}
