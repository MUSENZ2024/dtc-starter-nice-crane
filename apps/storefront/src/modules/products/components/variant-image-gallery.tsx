"use client"

import { useSearchParams } from "next/navigation"
import { ComponentProps } from "react"
import { HttpTypes } from "@medusajs/types"
import ImageGallery from "./image-gallery"

export default function VariantImageGallery({
  variants,
  ...props
}: ComponentProps<typeof ImageGallery> & {
  variants: HttpTypes.StoreProductVariant[]
}) {
  const params = useSearchParams()
  const selected = variants.find((variant) => variant.id === params.get("v_id"))
  const ids = new Set(selected?.images?.map((image) => image.id))
  const images = ids.size
    ? props.images.filter((image) => ids.has(image.id))
    : props.images
  return (
    <ImageGallery {...props} images={images.length ? images : props.images} />
  )
}
