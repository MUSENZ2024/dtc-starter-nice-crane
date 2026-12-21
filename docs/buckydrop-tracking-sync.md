# BuckyDrop tracking sync

Tracking is released only after the same international number has been observed for at least 24 hours, parcel detail reports shipped/completed, and dated carrier history contains a physical acceptance or movement scan. Labels, electronic pre-advice, manifests, predicted events, missing dates and unknown descriptions do not qualify. A replacement number resets the waiting period. Existing first-observation dates are preserved during upgrades.

Medusa receives exactly `https://musenz.com/track`. The label URL placeholder is `#`; it does not expose a supplier shipping document.

## Reliability repair

- Read requests are serialized per API account with at least two seconds between starts. Short-window rate limits, transport errors and server errors receive bounded exponential backoff. Purchase writes are never automatically retried. Daily-quota failures pause further reads in that worker for an hour.
- A batch lock prevents overlapping scheduled/recovery runs. Order and integration-record locks serialize original and exchange purchases, notification dispatch and acknowledgements. Workflow error arrays are unpacked into actionable saved reasons instead of “unknown error”.
- Parcel lines are scoped to the verified BuckyDrop partner order and original/exchange purchase. The original purchase's MUSE product name, SKU and size evidence resolve older mappings without changing current catalogue supplier mappings. Unambiguous bindings are retained per purchase. New original and exchange submissions retain their exact item-to-supplier-SKU bindings.
- One parcel may cover several Medusa fulfillments. One combined, unlabeled, unshipped **manual** fulfillment may be split through Medusa's native cancellation/creation workflows into a scanned parcel and an unshipped remainder. Stock location, shipping option, quantities and metadata are preserved. External carrier bookings, conflicting labels and genuinely ambiguous items are held for review.
- All individual shipment events suppress customer notifications. After every associated fulfillment is safely shipped, one parcel notification is journaled. The subscriber verifies the canonical shipped items and tracking, combines the items for that parcel, and uses a stable notification-provider idempotency key. Delivery failures retry; provider-accepted notices are acknowledged in the journal. Fulfillments already manually shipped with that same tracking are reconciled without another email.

The sync runs hourly at minute 17. A lightweight minute job only dispatches/retries already-verified shipment notifications; it makes no BuckyDrop API calls. Every batch logs counts for checked, synced, waiting, held and failed records. Each parcel's reason and last error remain available in the authenticated admin audit.

## Operations

`BUCKYDROP_TRACKING_SYNC_ENABLED=true` enables syncing. The authenticated `GET /admin/buckydrop/tracking-sync?limit=20&offset=0` endpoint returns a complete summary plus paginated records. It requires a Medusa admin session/token and reveals no customer addresses or supplier credentials.

The one-off `BUCKYDROP_TRACKING_REPAIR_ON_DEPLOY=true` switch enables the one-time Cloud data migration reconciliation. It uses the same 24-hour/physical-scan checks. Customer notices are deferred until the new worker is running, then drained from the journal. Turn the switch back off after verifying the release. The package predeploy hook is not invoked by this Cloud environment; recovery is wired through `src/migration-scripts/reconcile-buckydrop-tracking-v2.ts`. Routine deploys leave the switch off.

The integration needs a saved order association. Missing supplier-side orders, canceled orders, unknown purchase outcomes, genuinely ambiguous historical lines or conflicting manual tracking are surfaced rather than guessed. API availability is not a shipment signal. No product purchasing, supplier substitution or customer refund is performed by the tracking sync.
