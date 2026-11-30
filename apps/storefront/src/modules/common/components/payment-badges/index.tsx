"use client"

import { visa, mastercard, amex, applepay, gpay, afterpay, klarna } from "assets/performance/brand"

type PaymentBadgesProps = {
  className?: string
  include?: string[]
  variant?: "flat" | "tile"
}

const badges = [
  { src: visa, alt: "Visa" },
  { src: mastercard, alt: "Mastercard" },
  { src: amex, alt: "American Express" },
  { src: applepay, alt: "Apple Pay" },
  { src: gpay, alt: "Google Pay" },
  { src: afterpay, alt: "Afterpay" },
  { src: klarna, alt: "Klarna" },
]

export default function PaymentBadges({
  className = "",
  include,
  variant = "flat",
}: PaymentBadgesProps) {
  const visibleBadges = include
    ? badges.filter((badge) => include.includes(badge.alt))
    : badges

  return (
    <div
      className={`flex flex-wrap items-center justify-center gap-2.5 ${className}`}
    >
      {visibleBadges.map((badge) => (
        <span
          key={badge.alt}
          className={
            variant === "tile"
              ? "flex h-[22px] w-[38px] items-center justify-center overflow-hidden rounded border border-muse-border bg-white"
              : "flex h-[28px] w-[48px] items-center justify-center overflow-hidden"
          }
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={badge.src.src}
            width={badge.src.width}
            height={badge.src.height}
            decoding="async"
            alt={badge.alt}
            className="h-full w-full object-contain"
            loading="lazy"
          />
        </span>
      ))}
    </div>
  )
}
