# Salomon supplier mappings

Verified against the three Weidian listings on 3 December 2026. The merchant confirmed the supplier-to-EU conversions, grouped-size remarks, and the Portabella OT size 37.5 → EU 37 1/3 exception.

- 38 colours use item `7839209462` (M version, CNY 200).
- Blue Mood Indigo `413949` uses item `7839274680` (M version, CNY 200).
- Almond Milk Portabella `475822` uses item `7877702709` (OT version, CNY 160).
- Standard-delivery products only: NZ-stock White is excluded.
- 631 of 640 variants are mapped. Colour `478614` only has the grouped 36–39 SKU and size 40 in the selected listing. Its nine larger variants remain unmapped; no substitute supplier is selected.
- The 234 grouped-size mappings include `REMARK:` and the individual supplier size. The existing order payload builder copies these into both `productAttribute` and `orderRemark`.
- Conversion uses the US men's size, checked against the MUSE SKU. Existing women's labels vary between a 1 and 1.5 offset and are not changed by this release.

`src/lib/data/salomon-supplier-mapping.json` contains the exact supplier SKU IDs. The deployment data migration `map-buckydrop-salomon-colours.ts` invokes `setup-salomon-supplier-mapping.ts` through a compensating workflow, validates all products and variants before writing, and reads every saved mapping back before reporting `buckydrop-salomon-mapping VERIFIED`. This production environment relies on Medusa's data migration path rather than a package predeploy hook. Repeating the setup leaves matching rows unchanged. The output includes counts, unavailable variant IDs, and a SHA-256 digest of the verified mapping plan.

Setup does not create supplier orders. The existing admin order action remains the mechanism for submitting an order to BuckyDrop.

Authenticated read-only audit: `GET /admin/buckydrop/salomon-mappings` compares every current variant mapping with the supplier manifest and returns coverage, mismatches, unsupported active sizes, and sample mappings. It performs no writes and exposes no customer records.

Validation: focused mapping/payload tests, repeat-run and rollback tests, a dry run against production variant IDs, TypeScript checking, and the backend build.
