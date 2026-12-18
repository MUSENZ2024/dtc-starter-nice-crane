# Cart recovery v2 — implementation and release checks

## Status

Implemented on `feature/cart-recovery-experiments-20261218`. Not deployed. Existing live recovery flow has not been modified. The new live-provider test endpoint is not available until this branch is deployed to a test environment; no test emails have been sent yet.

## Changes

- New campaigns have four steps at 0/24/48/72 hours from their first scheduled send. Delays between accepted sends are enforced, so a delayed job cannot send the remaining steps together.
- Stable recipient-level assignment independently selects a 30- or 60-minute inactivity threshold and mystery or explicit offer wording. Discovery runs every 15 minutes; actual first send is the first tick after the assigned threshold. Both arms use the same subsequent sequence and subjects.
- Assignments are stored in campaign snapshots and survive later cart refreshes. Actual offer exposure at each successful send is recorded for analysis. Original v1 campaigns retain their saved timings, renderers and three steps.
- Product images and names point to the same cart-specific recovery URL as the CTA in all v2 designed stages.
- The current MUSE header/nav and current marketing footer are retained. The footer contains locality, support, social, FAQ/track/shop, unsubscribe/privacy. No street address was added.
- Stage 2 sends `content.text` only and no HTML. Sender: `Melissa | Customer Relations <support@musenz.com>`. Replies go to the same support mailbox by standard From semantics. Provider preservation, verified-domain acceptance and actual receipt/reply routing remain inbox checks.
- No-offer variants are complete for both first-time and returning shoppers. No invented new discount, midnight cutoff or full-price reset claim.
- Only existing active, unused, unexpired eligible welcome issuances are used. Amount/currency/spend/exclusions/other promotions/recipient identity are checked from current data. Returning shoppers receive no new offer. No offer is created or increased.
- Existing cart-recipient eligibility is preserved. A signed recovery-specific unsubscribe token lets cart-only recipients opt out without joining the newsletter. Only when they explicitly unsubscribe is a pending preference record created, then marked unsubscribed with an opt-out event; no opt-in is invented. Known unsubscribed/suppressed profiles remain excluded.
- Current carts are loaded again at send time. Empty/completed/email-mismatched carts and purchases since abandonment stop sending. Renewed activity defers the event.

## Checkout restore

The storefront route now calls `POST /store/abandoned-carts/resume` through the Medusa SDK before setting the cart cookie. The backend validates that the random UUID token belongs to the cart and a sent event, within 30 days. No cart is restored for an absent/invalid/unsent/expired token or mismatched email.

The core workflows refresh cart pricing/tax/promotion adjustments and payment totals. Inventory is confirmed against the sales channel. Existing eligible welcome codes are applied without replacing unrelated discounts. Delivery is checked against current available shipping options. Recovery selects contact, shipping address, delivery or payment according to current saved prerequisites. Stock failures restore the selection to cart review; invalid/completed links do not replace the current bag. The cart page explains either case.

No account is logged in, no card data is restored, and no order/payment is submitted. Unsubmitted field edits cannot be recovered. Core payment-session behavior still needs live validation with the configured payment providers.

## Subjects

1. Your order is ready to ship
2. Re: cart #{actual cart reference}
3. Order status: incomplete
4. Should we keep this open?

Exact resource subject wording is retained. Factual “ready to ship” applicability is a release check, not a verified fulfillment promise established by this implementation.

## Live offer verification

Read-only production check at 2026-12-17T21:02:02Z confirmed the welcome offer is active: fixed NZ$20, minimum spend NZ$150, 120 hours after issuance, non-combinable. Recipient-specific eligibility and unexpired issuance are still rechecked at send/click time. No offer records were changed.

## Tests and reporting

`GET /admin/marketing/recovery-experiments` reports bounded campaign cohorts by timing/framing group, enrolled/first-sent/eligible-offer exposures and recorded recoveries/revenue. Up to 10,000 recent campaigns are included; a truncation flag is returned. This does not establish incremental lift or profit. Compare framing only among actual stage-3 offer exposures and account for the independently assigned timing factor. Do not pick a winner on opens; open tracking is only a secondary diagnostic.

Unit tests cover stable factorial assignments, correct timing and identical follow-up gaps, linked products, personal HTML notes with clean labelled links and text fallbacks, all no-offer stages, source subjects, unchanged offer value, offer eligibility failures, token validation, saved-progress restoration, delivery revalidation and payment refresh. Both backend and storefront builds are required before release.

## Actual inbox verification — outstanding

The user authorized test recipient and reply mailbox `support@musenz.com`. No other test recipients were provided. No Gmail/Outlook/Apple Mail rendering account/service or direct provider credentials are connected to this checkout.

An authenticated endpoint is prepared: `POST /admin/marketing/recovery-test`, body `{"confirmation":"SEND RECOVERY TESTS"}`. It sends four clearly marked synthetic no-offer messages only to support@musenz.com, using the configured email notification provider. It cannot send arbitrary recipients, issue discounts or use a customer's cart. Provider acceptance is returned separately from delivery. This endpoint does not run automatically.

After a test-environment release:
1. Send the controlled tests; inspect provider-stored bodies and headers.
2. Inspect raw MIME: stage 2 must contain a simple HTML note with labelled recovery/unsubscribe links plus a text/plain fallback. From must be Melissa | Customer Relations at support@musenz.com.
3. Open actual received messages at mobile/desktop sizes in Gmail, Outlook and Apple Mail. Separate mailboxes or configured client access are needed to claim those checks. Apple Mail is a client, not an email domain.
4. Reply to Melissa and confirm receipt at support@musenz.com. User confirmation of the intended address alone is not a completed delivery test.
5. Test real existing offer applicability and a genuine saved checkout in a controlled cart. Automated mocked tests do not prove production end-to-end behavior.

Do not activate customer sends or declare native inbox compatibility until those checks are recorded. No live sends, deployments or experiments have been started by the local build.
