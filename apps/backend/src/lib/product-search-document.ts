/** Search-only enrichment. Never write inferred taxonomy back to the catalogue. */
export type SearchProduct = {
  id: string
  title?: string | null
  subtitle?: string | null
  description?: string | null
  handle?: string | null
  thumbnail?: string | null
  status?: string
  created_at?: string | Date
  metadata?: Record<string, unknown> | null
  tags?: { id: string; value: string }[]
  categories?: { id: string; name: string; handle?: string }[]
  collection?: { id: string; title?: string; handle?: string } | null
  type?: { value?: string } | null
  images?: { url?: string }[]
  options?: { title?: string; values?: { value?: string }[] }[]
  variants?: { sku?: string | null; title?: string | null }[]
  sales_channels?: { id: string }[]
}

export const normalizeSearchText = (value: string) => value
  .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^\p{L}\p{N}.]+/gu, " ").trim().replace(/\s+/g, " ")

const unique = (values: (string | null | undefined)[]) =>
  Array.from(new Set(values.filter((v): v is string => Boolean(v?.trim())).map(v => v!.trim())))

// Brand aliases are separate from product concepts: Birkenstock does not imply slides.
const brands: [string, RegExp, string][] = [
  ["Onitsuka Tiger", /\bonitsuka\b/, "onitsuka tiger onitsukatiger onitsuka tigers"],
  ["The North Face", /\bnorth\s*face\b|\btnf\b/, "the north face northface tnf"],
  ["Dr. Martens", /\bdr\.? martens\b|\bdoc martens\b/, "dr martens doc martens docs"],
  ["Birkenstock", /\bbirkenstock\b|\bbirks\b/, "birkenstock birkenstocks birks birk berkenstock"],
  ["New Balance", /\bnew balance\b/, "new balance newbalance nb"],
  ["Adidas", /\badidas\b/, "adidas addidas adiddas"],
  ["Nike", /\bnike\b/, "nike"],
  ["Jordan", /\bjordan\b/, "jordan jordans air jordan aj"],
  ["ASICS", /\basics\b/, "asics asic"],
  ["Salomon", /\bsalomon\b/, "salomon solomon"],
  ["UGG", /\bugg\b/, "ugg uggs"],
  ["Timberland", /\btimberland\b/, "timberland timberlands timbs"],
  ["Louis Vuitton", /\blouis vuitton\b|\blv\b/, "louis vuitton louisvuitton lv"],
  ["The Row", /\bthe row\b/, "the row therow"],
  ["Comme des Garçons", /\bcomme des garcons\b|\bcdg\b/, "comme des garcons cdg"],
  ...["Coach", "Balenciaga", "Cartier", "Rolex", "Veja", "Converse", "Vans", "Puma", "Crocs", "Chanel", "Prada", "Gucci", "Dior", "Celine", "Hermes", "Miu Miu", "Loewe", "Bottega Veneta", "Alexander McQueen", "Golden Goose", "Rick Owens", "Skechers", "Hoka", "Oakley", "New Era"].map(name =>
    [name, new RegExp(`\\b${normalizeSearchText(name)}\\b`), normalizeSearchText(name)] as [string, RegExp, string]),
]

const concepts: [RegExp, string][] = [
  [/\b(sneakers?|trainers?|runners?|9060|2002r|1906r|990|550|530|dunks?|jordan|air force|air max|shox|samba|gazelle|campus|spezial|handball|mexico 66|gel kayano|gel nyc|gel quantum|gel 1130|gel lyte|xt 6|xt6|xt 4|xt4|speedcross|campo|v 10|chuck taylor|all star)\b/, "sneaker sneakers trainer trainers runner runners shoe shoes footwear"],
  [/\b(slides?|sandals?|arizona|madrid|gizeh|mayari|milano|kyoto|zermatt|adilette|yeezy slide)\b/, "sandal sandals shoe shoes footwear"],
  [/\b(slides?|arizona|madrid|kyoto|adilette|yeezy slide)\b/, "slide slides"],
  [/\b(clogs?|boston)\b/, "clog clogs mule mules shoe shoes footwear"],
  [/\b(slippers?|tasman|tazz|scuffette|disquette)\b/, "slipper slippers shoe shoes footwear"],
  [/\b(boots?|ultra mini|classic mini|classic short|classic tall|timberland)\b/, "boot boots shoe shoes footwear"],
  [/\b(loafers?|adrian|mary jane|derby|derbies|oxfords?|naples)\b/, "loafer loafers dress shoe shoes footwear"],
  [/\b(jackets?|coats?|parkas?|puffers?|nuptse|baltro|outerwear)\b/, "jacket jackets coat coats parka parkas outerwear apparel clothing"],
  [/\b(puffers?|nuptse|baltro)\b/, "puffer puffers padded down"],
  [/\b(vests?|gilets?)\b/, "vest vests gilet gilets outerwear apparel clothing"],
  [/\b(hoodies?|hooded)\b/, "hoodie hoodies sweatshirt sweatshirts apparel clothing"],
  [/\b(t shirts?|tees?)\b/, "t shirt shirts tee tees tshirt tshirts apparel clothing"],
  [/\b(sweatshirts?|sweaters?|knitwear)\b/, "sweatshirt sweatshirts sweater sweaters knitwear apparel clothing"],
  [/\b(shorts?)\b/, "short shorts apparel clothing"],
  [/\b(pants?|trousers?|joggers?|sweatpants)\b/, "pant pants trouser trousers apparel clothing"],
  [/\b(bags?|handbags?|totes?|boulogne|neverfull|tabby|teri|pochette|speedy|bumbag)\b/, "bag bags handbag handbags accessories"],
  [/\b(watches?|datejust|land dweller|panthere|submariner|santos|tank)\b/, "watch watches timepiece timepieces accessories"],
  [/\b(caps?|hats?|beanies?)\b/, "hat hats cap caps headwear accessories"],
  [/\b(sunglasses?|eyewear)\b/, "sunglass sunglasses eyewear accessories"],
  [/\b(wallets?|cardholders?)\b/, "wallet wallets cardholder cardholders accessories"],
]

const hiddenHandles = new Set(["shorts", "sweatpants", "sweatshirt", "t-shirt", "shipping-protection"])

export function toProductSearchDocument(product: SearchProduct) {
  if (product.status !== "published" || hiddenHandles.has(product.handle?.toLowerCase() ?? "") ||
      /^(medusa (shorts|sweatpants|sweatshirt|t-shirt)|shipping protection)$/i.test(product.title?.trim() ?? "")) return null

  const tags = product.tags ?? []
  const tagged = (prefix: string) => tags.map(tag => tag.value.match(new RegExp(`^${prefix}[:/](.+)$`, "i"))?.[1]).filter(Boolean) as string[]
  const metadataText = (key: string) => typeof product.metadata?.[key] === "string" ? product.metadata[key] as string : ""
  const identity = normalizeSearchText(unique([
    product.title, product.handle, product.type?.value,
    ...product.categories?.map(c => c.name) ?? [],
    ...tags.map(t => t.value), metadataText("brand"),
  ]).join(" "))
  const matchedBrands = brands.filter(([, pattern]) => pattern.test(identity))
  // Prefer the title/explicit brand over legacy parent-brand tags (e.g. ASICS on Onitsuka).
  const titleBrand = brands.find(([, pattern]) => pattern.test(normalizeSearchText(product.title ?? "")))?.[0]
  const brand = metadataText("brand") || tagged("brand")[0]?.replace(/-/g, " ") || titleBrand || matchedBrands[0]?.[0] || ""
  const options = product.options ?? []
  const optionValues = (pattern: RegExp) => unique(options.filter(o => pattern.test(o.title ?? "")).flatMap(o => o.values?.map(v => v.value) ?? []))
  const colours = unique([...tagged("(?:colour|color)"), ...optionValues(/colou?r/i), metadataText("colour"), metadataText("color")]).map(normalizeSearchText)
  const sizes = optionValues(/size/i)
  const primaryIdentity = normalizeSearchText([product.title, product.type?.value].filter(Boolean).join(" "))
  // Combined categories ("Sandals & Clogs") must not label every sandal as a clog.
  // Prefer the actual model/title; use categories only when the product has no recognised type.
  const primaryConcepts = concepts.filter(([pattern]) => pattern.test(primaryIdentity))
  const selectedConcepts = primaryConcepts.length ? primaryConcepts : concepts.filter(([pattern]) => pattern.test(identity))
  const conceptTerms = selectedConcepts.map(([, terms]) => terms).filter(terms =>
    !(/\b(vest|gilet)\b/.test(primaryIdentity) && terms.startsWith("jacket ")))
  const categoryNames = conceptTerms.length ? unique(conceptTerms.flatMap(terms => terms.split(" "))) : product.categories?.map(c => c.name) ?? []
  const productTypes = unique(conceptTerms.map(terms => terms.startsWith("t shirt ") ? "t-shirt" : terms.split(" ")[0]))
  const aliases = unique([
    ...matchedBrands.map(([, , aliases]) => aliases),
    ...conceptTerms,
    sizes.length ? "size sizes" : "",
    /\bxt 6\b/.test(primaryIdentity) ? "xt6" : "",
    /\bxt 4\b/.test(primaryIdentity) ? "xt4" : "",
    /\bair force 1\b/.test(primaryIdentity) ? "af1 airforce1" : "",
    ...colours,
    /\bgrey\b/.test(identity + " " + colours.join(" ")) ? "gray grey" : "",
    /\bgray\b/.test(identity + " " + colours.join(" ")) ? "grey gray" : "",
    /\bnz stock\b/.test(normalizeSearchText(product.collection?.title ?? "") + " " + identity) ? "nz stock auckland fast shipping local stock" : "",
    /\b(clearance|sale|on sale)\b/.test(identity + " " + normalizeSearchText(product.collection?.title ?? "")) ? "sale clearance discount markdown" : "",
    metadataText("model"), metadataText("style_code"),
  ])

  return {
    id: product.id, title: product.title ?? "", subtitle: product.subtitle ?? "",
    description: (product.description ?? "").replace(/<[^>]*>/g, " "),
    handle: product.handle ?? "", thumbnail: product.thumbnail || product.images?.find(i => i.url)?.url || "",
    status: product.status, created_at: product.created_at,
    sales_channel_ids: product.sales_channels?.map(c => c.id) ?? [],
    brand, brand_key: normalizeSearchText(brand).replace(/ /g, "-"),
    category_ids: product.categories?.map(c => c.id) ?? [],
    category_names: categoryNames,
    collection_id: product.collection?.id ?? "",
    tag_ids: tags.map(t => t.id), tag_values: tags.map(t => t.value),
    sizes, colours, product_types: productTypes,
    // Raw metadata and supplier data are deliberately never returned in search hits.
    keywords: normalizeSearchText(unique([primaryIdentity, ...aliases, ...sizes, ...options.flatMap(o => o.values?.map(v => v.value) ?? []), ...product.variants?.flatMap(v => [v.sku, v.title]) ?? []]).join(" ")),
  }
}
