# BuckyDrop tracking release

Customer tracking is released only when all conditions are true:

- The same international `traceNo` has been observed on the associated parcel for at least 24 hours.
- Parcel detail reports `pkgNormalStatus=3` (shipped) or `4` (completed).
- International logistics history contains a dated physical carrier scan. Electronic pre-advice, manifests, label creation, missing timestamps and unknown scan descriptions do not qualify.

If there is no qualifying scan after 24 hours, the parcel keeps waiting. There is no timeout that bypasses this rule. Scan descriptions use a conservative English/Chinese allowlist; unfamiliar descriptions need review rather than automatic release.

The tracking URL saved to Medusa is exactly `https://musenz.com/track`. The label URL is `#`; the customer's tracking page is not a shipping-label document.

The hourly job runs at minute 17. Missing historical attachment timestamps are never invented: the delay starts when this integration first observes the number, making initial backfill conservative. A replacement number resets its waiting period before release. Previously synchronized parcels are not automatically rewritten.

## Scope and matching

Only orders already linked through `buckydrop_shop_order` are considered. Manually created BuckyDrop orders without that association need linking before they can sync. Each parcel's PO references, source SKU and parcel quantity must map unambiguously to Medusa items. Consolidated parcels are filtered to the current order's POs. Split parcels are processed separately. Ambiguous mappings and overlaps with existing manual fulfillments are held for review.

After eligibility, the job reuses an exact unshipped fulfillment or creates one using Medusa's core fulfillment workflow. It then creates the shipment with the tracking label and enables the existing shipment notification. It never purchases products or submits a new BuckyDrop order. Fulfillment creation itself suppresses notifications.

State lives in the existing integration record's `tracking` JSON (`version: 1`, per-parcel first observation, release reason and successful fulfillment checkpoint); no schema migration is needed. The workflow serializes automatic sync runs per integration record. Native shipped fulfillment labels and parcel metadata allow recovery if shipment succeeds before the integration checkpoint is saved. Successful parcels are retained if another parcel fails.

## Activation and validation

The job is off unless `BUCKYDROP_TRACKING_SYNC_ENABLED=true`; BuckyDrop credentials must also be configured. These local changes do not deploy or enable it.

Before activation, validate an actual linked order's returned parcel/PO/SKU association and physical scan wording with the live account. Review API quota against the number of open linked orders: the hourly job reads order details, then parcel detail and logistics for each unsynchronized parcel. Do not run manual shipment updates concurrently with a sync of the same order. API failures and missing/unknown fields hold release and are logged without triggering shipment.

Verify: label-only parcel stays pending; a scanned parcel under 24 hours stays pending; a scanned parcel over 24 hours attaches the exact MUSE URL and sends one shipment event; rerunning creates no duplicate shipment; split parcels release independently; canceled or ambiguous orders stay held.
