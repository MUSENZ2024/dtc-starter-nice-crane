# MUSE exchange email flow

The flow starts on Medusa's `order.exchange_created` event, emitted when an exchange is **confirmed**, not when its draft is opened or the supplier order is submitted.

| Email | Trigger |
| --- | --- |
| Exchange confirmed | Immediately after confirmation in Medusa |
| Replacement preparing | Confirmation time + 24 hours; checked every five minutes |
| Replacement shipped | Replacement parcel released by the existing BuckyDrop tracking sync |
| Arrived in NZ | BuckyDrop tracking supplies physical NZ destination/arrival evidence for the replacement parcel |

There is no return-received step. The email layout uses the current order email header, font, colours, dark-mode support, item rows, buttons and footer components. It shows only replacement items and their selected size/colour, with original-order and exchange references. It does not repeat the original purchase/payment total.

The existing BuckyDrop rule still applies before shipping: a number must have been observed for 24 hours and have a real carrier scan. NZ arrival does not fire merely because the replacement is shipped, because a label exists, or because the original order arrived. Non-NZ destinations receive no NZ arrival message. If shipping has already progressed before preparing is due, the stale preparing message is skipped instead of sending a backwards update.

Each exchange has its own flow row; each stage/parcel has a unique delivery claim and notification idempotency key. Split shipments get their own shipped/arrival messages containing that parcel's replacement items. Cancellation stops future messages. Completed flows stop polling. The ordinary shipped and NZ-arrival email handlers exclude replacement fulfillments, preventing duplicate normal-order messages.

Email sends use the existing tracked-email pipeline and appear under `exchange_confirmed`, `exchange_preparing`, `exchange_shipped` and `exchange_arrived_nz` in the email history. The order's exchange panel displays the schedule and stage status. Provider acceptance can be recovered after a checkpoint failure without resending. Failed or uncertain email attempts are held for review, not blindly retried on every cron tick; inspect the notification/email history before any manual recovery.

Only newly confirmed exchanges enroll through the subscriber. Deployment does not backfill historical exchanges or send retrospective customer mail. Opening a draft does not enroll it. Preparing is timed from the exchange confirmation timestamp, not the original order date or the supplier submission date.

## Verification

- Production backend/Admin build.
- Focused tests for exact timing, cancellations, event replay, provider failure, original-email routing, parcel arrival evidence and purchase/tracking regressions.
- Disposable PostgreSQL migration and real Medusa workflow rehearsal with synthetic order/exchange data, stubbed notification and BuckyDrop providers, rendered email bodies and persisted per-stage records.
- Browser inspection of static HTML previews.

To render previews without sending: `pnpm --dir apps/backend exec medusa exec ./src/scripts/preview-exchange-emails.ts` (with local development provider configuration). Files are written to `output/exchange-email-previews`.

The integration verifier `src/scripts/verify-exchange-email-flow-local.ts` refuses anything except the disposable local `muse_exchange_test` database. Configure a local backend URL and JWT secret for tracked-link rendering, apply migrations, then execute it with `medusa exec`. Both outbound providers are stubbed. No customer email or paid supplier request is part of this verification.
