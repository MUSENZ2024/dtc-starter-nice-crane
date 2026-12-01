## Reporting upgrade — 1 December 2026

The reporting work keeps Medusa Cloud as the sender. It does not send tests, activate flows, or change delivery providers.

New reporting surfaces:
- Reports → Tracking diagnostics: tracking prerequisites, real event counts and last-received timestamps, test/production counts, and separate configured versus connected provider states.
- Reports → Campaign comparison: latest ten campaigns, lifetime metrics, sort by revenue, sent volume, open/click rates, campaign drill-down and CSV export. The period filter applies to the period reports, not this comparison.
- Campaign overview: click-to-open rate, unsubscribe rate, NZD revenue per sent recipient, NZD average order value, observed proxy opens, and delivery coverage.
- Recipient activity: expandable event history (latest 100 events per recipient).
- Email activity: aggregate tracked performance matching filters, distinct from historical notification totals, and tracked message detail with event timeline and attributed orders.

Reporting corrections:
- Incomplete delivery evidence uses sent messages as the engagement denominator. Complete evidence requires a delivery or bounce outcome for every sent message. Delivery, bounce and complaint rates remain unavailable while coverage is incomplete.
- Engagement is not evidence of provider delivery. Historical clicked/opened statuses do not fabricate a delivery event.
- Recipient revenue and headline revenue include NZD only; a currency-separated breakdown is returned by the campaign report API. Currency amounts are never added together.
- Tests are excluded from production campaign metrics. Large results reaching the reporting cap expose a truncation warning.
- Proxy opens remain raw observed events; they are not labelled verified human engagement. Existing attribution remains promotion priority, otherwise seven-day click or one-day open. It has not been validated with a live purchase in this upgrade.

Provider ingestion:
`POST /marketing/provider-events` accepts exactly one internal `message_id` or Medusa `notification_id`. A trusted provider relay must resolve the notification id; a Cloud `email_...` id must not be assumed to equal a Medusa notification id. Supported normalized kinds remain `delivered`, `bounced` (permanent), and `complained`. The relay validates the upstream provider signature and sends a timestamped HMAC using `MUSE_EMAIL_EVENT_SECRET`.

Canonical signing body property order is `event_id`, optional `message_id`, optional `notification_id`, `kind`, `occurred_at`; calculate HMAC-SHA256 over `timestamp + '.' + JSON.stringify(validatedBody)`. Send `x-muse-timestamp` (Unix seconds) and `x-muse-signature` (hex). Timestamp tolerance is five minutes; implausibly future events are rejected. Retries reconcile state even when event storage succeeded before a temporary state-update failure. Duplicate event ids cannot be reassigned to another message or kind. Bounces and complaints suppress matching subscribers. Late delivery does not remove a bounce/complaint state.

### Medusa Cloud access check

Read-only Cloud UI inspection on 1 December confirmed that the existing Boston test email was delivered and its stored HTML contained signed MUSE tracking links. Cloud email tracking was enabled. The Cloud interface exposes email history and content previews; its Webhook endpoints page showed no configured endpoint. Available connector/CLI tools and the official webhook reference did not identify an email delivery/bounce/complaint API or webhook contract. This is an integration dependency, not proof that Medusa cannot provide one. Do not configure an infrastructure webhook endpoint as if it were an email event feed.

To finish the connection while keeping Medusa Cloud, obtain Medusa's supported email-event API/webhook contract and authentication, including how the Cloud email id correlates to the Medusa notification id. No secret alone completes that integration. The reporting receiver and diagnostics are ready locally; the provider connection remains pending separately from the reporting code release.

Validation: backend/storefront production builds passed; 24 targeted reporting, tracking and provider tests passed. Isolated browser fixtures covered desktop/mobile diagnostics, sorting, campaign drill-down data, recipient timelines, message detail and page overflow. Fixtures are illustrative, not production results. No campaign was sent or scheduled.
