# Shox supplier mappings

Weidian item `7875768529`, BD 1 version, CNY 140. Supplier colour IDs, SKU IDs and size availability were read on 7 December 2026. The merchant supplied MUSE size-chart screenshots and explicitly selected only the ten code-confirmed colourways for deployment.

| MUSE colour | Style code | Supplier option | Current mapped variants |
| --- | --- | --- | --- |
| Velvet Brown Denim Turquoise | IB4340-200 | IB4340-200 | 10 |
| Pink Foam | HV2520-001 | HV2520-001 | 6 |
| Viotech | CI7691-001 | CI7691-001 | 7 |
| Metallic Silver Wolf Grey | HQ4049-001 | HQ4049-001 | 10 |
| Black Playful Pink | IH4485-001 | IH4485-001 | 6 |
| Black University Gold | AV3595-013 | AV3595-013 | 10 |
| White Platinum | AV3595-102 | AV3595-102 | 10 |
| Speed Red | BV1127-600 | BV1127-600 | 10 |
| Triple Black | AR3566-002 | AR 3566-002 Pure black (colour ID 9) | 10 |
| White Metallic Silver Max Orange | AR3566-100 | AR3566-100 (colour ID 29) | 10 |

Reused-code options for Triple Black and White Metallic Silver Max Orange were resolved by comparing the supplier and current MUSE photos. Three additional photo-based candidates with conflicting supplier codes — Khaki Ironstone Off Noir, Volt Fire Red and Black Green Strike — remain excluded at the merchant's instruction. NZ-stock products are excluded.

## Size conversion

| MUSE US men's | MUSE US women's | Supplier EU |
| --- | --- | --- |
| 4 | 5.5 | 36 |
| 5 | 6.5 | 37.5 |
| 5.5 | 7 | 38 |
| 6.5 | 8 | 39 |
| 7 | 8.5 | 40 |
| 8 | 9.5 | 41 |
| 8.5 | 10 | 42 |
| 9.5 | 11 | 43 |
| 10 | 11.5 | 44 |
| 11 | 12.5 | 45 |

Legacy MUSE SKU suffix 37 is rounded and must not be used as the supplier size: M5/W6.5 orders EU37.5. Only existing MUSE variants are mapped; supplier EU46 does not create a new variant.

Pink Foam and Black Playful Pink have supplier sizes only through EU41, leaving four larger MUSE variants each unmapped. Viotech starts at EU39, leaving three smaller MUSE variants unmapped. Total: 89 mappings, 11 explicit size gaps, no substitutions.

Deployment runs `map-buckydrop-shox-colours.ts` through Medusa data migrations. A compensating workflow validates all products and variants before writing, upserts exact supplier mappings idempotently, and reads every row back. `GET /admin/buckydrop/shox-mappings` is an authenticated read-only audit. Setup never submits supplier orders.

Validation covers the US-to-EU chart, exact SKU IDs, duplicate supplier-code selection, missing sizes, NZ-stock exclusion, payload and shipping-protection behavior, repeat runs, rollback, TypeScript, backend/admin build and production readback.
