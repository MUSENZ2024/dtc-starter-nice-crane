type StripePaymentMessagingProps = {
  amount: number
  currency: string
  countryCode: string
}

// Product browsing must not mount Stripe Elements just to display messaging.
// The checkout owns payment-method eligibility and the actual Stripe session.
export default function StripePaymentMessaging({ amount }: StripePaymentMessagingProps) {
  if (amount <= 0) return null

  return (
    <p className="text-[13px] text-muse-text-muted">
      Available payment options are shown at checkout.
    </p>
  )
}
