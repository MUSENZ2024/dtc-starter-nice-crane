# BuckyDrop protection exclusion and two supplier mappings

Shipping protection is a MUSE service. The shared supplier payload builder excludes it before missing-SKU, quantity, and cost checks, even if an accidental supplier mapping exists. Identification uses the verified current product/variant IDs, canonical product handle, and exact historical title snapshots. Physical products still require active supplier mappings. Protection-only orders cannot generate empty purchase orders. The MUSE order and its protection charge are not changed.

Submission and `GET /admin/buckydrop/orders/:id/preview` share the same read-only preparation. The preview exposes supplier lines and excluded line IDs without returning customer contact/address fields and never submits or records an order. Mapping lookup explicitly fetches all physical variants rather than relying on the default page size.

Additional product mappings confirmed on 7 December 2026:

| MUSE product | Supplier option | Item | EU sizes | Cost CNY |
| --- | --- | --- | --- | --- |
| Boston Soft Footbed Suede — Faded Khaki | Baotou milk camel color (suede), 包头奶驼色（绒面） | 1688 979409081161 | 35–45 | 88 |
| Arizona — Mocha Leather | Wine red | Weidian 7418417722 | 35–45 | 90 |

The merchant explicitly confirmed milk camel suede after the current supplier label was checked. Cost uses the 1688 single-pair tier (88 CNY), not the `priceAmount: 1` SKU placeholder or volume-discount tiers. Existing NZ-stock siblings are excluded. No new product sizes are created.

The Cloud data migration runs the compensating mapping workflow and reads all 22 active rows back. `GET /admin/buckydrop/birkenstock-mappings` provides an authenticated read-only audit of these two products. The earlier Arizona and Salomon mappings remain outside this migration's scope.

Validation: protection identification and payload exclusion, mapped/unmapped protection, protection-only and unmapped physical orders, historical title snapshots, mapping pagination, submission dry-run and read-only preview, exact supplier SKU checks, repeated setup, rollback, TypeScript, backend/admin build, and production audits. No supplier orders are submitted as part of verification.
