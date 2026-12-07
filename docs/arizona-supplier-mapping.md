# Arizona supplier mappings

Confirmed by the merchant and verified against current supplier SKU data on 7 December 2026.

| MUSE product | Supplier colour | Weidian item | Cost CNY | MUSE EU sizes |
| --- | --- | --- | --- | --- |
| Mocha | Wine red | 7418417722 | 90 | 35–45 |
| White | white | 7418417722 | 90 | 35–45 |
| Taupe | Light coffee color (浅咖色; merchant called it Light coffee grey) | 7418417722 | 90 | 35–45 |
| Matte Black | Black skin | 7418417722 | 90 | 35–45 |
| Stone Khaki | Two word coffee oil wax, GX 2.0 version | 7878859830 | 120 | 34–46 |

All 57 existing variants use matching supplier EU sizes. The supplier's non-size option “One size too small” is not mapped. No new product sizes or NZ-stock sibling mappings are created.

The supplier manifest records exact colour IDs and SKU IDs. `map-buckydrop-arizona-colours.ts` runs the compensating mapping workflow through Medusa data migrations during Cloud deployment. It validates product identity, variant SKU and complete EU-size coverage before writes, then reads every saved mapping back. Repeating the workflow does not write matching rows. No supplier orders are created by setup.

Authenticated read-only production audit: `GET /admin/buckydrop/arizona-mappings`. This checks all expected supplier fields and active status and reports per-colour saved SKUs and EU sizes.

Validation includes exact supplier SKU and colour checks, production-variant dry run, payload size checks, idempotency and rollback tests, TypeScript checking, and the backend/admin build.
