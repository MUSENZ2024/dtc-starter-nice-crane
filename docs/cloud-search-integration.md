# MUSE Cloud Search integration

The dropdown and full results use `src/lib/search.ts` and Medusa's managed `/store/search` endpoint. The existing Launch plan supports this keyword/typo search; no plan or billing settings are changed. This integration does not enable embeddings or claim personalised AI search.

The product index derives brand, model/type aliases, colour and size terms from existing product records. It excludes unpublished and hidden service/demo products, declares sales-channel scope, and refreshes when products, variants, options, categories, tags, collections and types change. Model-specific typing prevents a broad "Sandals & Clogs" category from turning every sandal into a clog. Public search hits never return raw metadata or supplier information.

Autocomplete debounces input for 250 ms, renders matches before prices finish loading, rejects stale query responses, and hydrates up to five products with current region pricing/stock. A pricing failure leaves usable product links; a search failure shows a retry action. Both desktop and mobile results default to relevance. Search errors are not reported as zero results.

Search facet and price sorting paths read all matching identities rather than truncating at 100/200 products. They hydrate candidates in bounded groups before applying stock, size and price filters and pagination. Very broad queries with price or availability filters require more Store API reads than the default page-sized relevance path; checkout remains authoritative for purchasability. Keep an eye on latency and Cloud request usage as traffic grows.

## Validation

- Backend unit tests cover aliases, exclusion rules, taxonomy and related-record updates/deletions.
- `node --test scripts/test-product-search.cjs` covers relevance, pagination beyond 200 products, price/size/stock filters, request semantics and outages using mocked Store API responses.
- `node scripts/audit-product-search.cjs <snapshot.json> <report.json>` audits every supplied catalogue record. This checks the index projection, not Cloud ranking.
- `node scripts/verify-cloud-search.cjs <snapshot.json> <report.json>` verifies the deployed index contains every eligible snapshot product, excludes hidden/unpublished snapshot products, and serves the acceptance queries. It is read-only. Use a fresh catalogue snapshot when checking later.
- Local browser QA uses a local index projection plus real region-priced Store API hydration; this is not evidence of deployed Cloud ranking.

## Release

Deploy the backend index definition and storefront together through the existing Cloud pipeline. Verify Settings → Search reports the product index Ready, then run the live acceptance script. Index creation/reindexing consumes one write request per record. If the projection/aliases change later without a field-schema change, manually reindex the product index so existing documents receive the new enrichment.

The 4 December 2026 snapshot contains 918 records, 830 published and 829 eligible for discovery; the additional published record is Shipping Protection. All 829 eligible records project a brand, sizes and sales-channel membership. Some source categories are broad or incorrect (including Cartier watches assigned to Bags); enrichment improves discovery without mutating merchant catalogue records.
