# Size and colour exchanges through BuckyDrop

## Staff workflow

1. Open a delivered order in Medusa Admin. In Summary, choose **Create Exchange**.
2. Choose the returned item under Inbound and the replacement product variant (size and colour) under Outbound. Set quantities, return location and shipping, then confirm the exchange.
3. In the order's BuckyDrop panel, find **Size & colour exchanges**. Click **Preview replacement** for that exchange.
4. Check supplier size/colour, SKU, CNY cost, quantity and the autofilled customer address. Edit the order's shipping address first if the destination needs changing, then preview again.
5. Handle any customer payment difference and your return policy in Medusa. Click **Submit replacement** and confirm the supplier purchase.

Only outbound replacement items are purchased. Original items and shipping protection are excluded. Active supplier mappings must exist for every physical replacement variant; missing mappings block the preview and purchase. Different colours represented by separate products can be selected through Medusa's normal outbound product picker.

## Purchase and tracking records

Each exchange gets one BuckyDrop purchase record and a stable `MUSE-X-…` reference of at most 32 characters. Multiple exchanges can belong to the same order. The original purchase retains its original reference and separate status. Signed webhooks update the same shared supplier records, while the existing tracking worker scopes parcel matching to the original or replacement lines. Existing carrier-scan and delay rules still apply.

The preview fingerprint must match the freshly prepared purchase at submission time. A database claim is inserted before calling BuckyDrop; unique exchange and partner references prevent concurrent requests from making two purchases. Supplier submission is irreversible and the claim is deliberately not deleted on workflow compensation.

If a record says `submitting`, `unknown` or `failed`, automatic resubmission is blocked. Search the partner reference in BuckyDrop and reconcile its actual state before taking further purchasing action. A lost response or backend crash must not trigger a second purchase. Do not delete the record as a retry shortcut. Supplier cancellations and Medusa exchange cancellations remain separate actions; canceling a Medusa exchange does not cancel an already submitted BuckyDrop purchase.

## API

- `GET /admin/buckydrop/orders/:id/exchanges`: exchange replacement lines and supplier status.
- `POST /admin/buckydrop/orders/:id/exchanges/:exchange_id/submit` with `{ "dryRun": true }`: read-only preview and fingerprint.
- Same POST with `{ "fingerprint": "<preview fingerprint>" }`: real supplier purchase.

All endpoints require Medusa Admin authentication. Submission checks ownership, confirmation, cancellation, mapping and current preview contents on the server.

## Deployment and validation

Build and deploy the backend together with `Migration20261217010000`; the existing predeploy migration command applies it. It adds nullable exchange/payload columns and replaces the per-order uniqueness rule with one original purchase per order plus one purchase per exchange. Existing purchase rows remain original purchases. Rollback intentionally refuses to discard exchange purchase records.

Validation performed locally:

- Production backend and Admin build.
- Focused exchange, submission, tracking and shipping-protection tests.
- Migration on disposable PostgreSQL, followed by real Medusa module/query verification of replacement SKU/address autofill, original item exclusion, null-filtered original lookup and database duplicate rejection.

For an isolated integration run, create a local PostgreSQL database named `muse_exchange_test`, set `DATABASE_URL` to it, configure local placeholder provider credentials, run `pnpm --dir apps/backend exec medusa db:migrate`, then `pnpm --dir apps/backend exec medusa exec ./src/scripts/verify-buckydrop-exchanges-local.ts`. The verifier refuses non-local databases and never calls a supplier API. Recreate the disposable database before repeating it.

For manual Admin verification, start `pnpm --dir apps/backend dev`, open `http://localhost:9000/app`, and follow the staff workflow above using a test order. Browser rendering and a paid BuckyDrop purchase still require a separate acceptance check. No customer exchange or supplier purchase was created during implementation.
