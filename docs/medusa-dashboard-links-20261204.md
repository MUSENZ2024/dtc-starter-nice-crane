# Dashboard links and Medusa v2.23.1

Replaces the Analytics and Marketing custom page entry points with Analytics dashboard and Email marketing links to the existing musenz.com dashboards. Medusa issues a signed grant valid for 60 seconds to an authenticated user; the destination exchanges it for an HttpOnly, Secure, SameSite=Strict cookie scoped to that dashboard API for eight hours. The URL fragment is removed before loading dashboard data. Direct visits retain the existing password screens and password authentication.

The release starts from production commit 53176fc378c9a98ebb7b4c3ca776890d008f4678 and includes only dashboard access and the coordinated Medusa dependency upgrade. Production dashboard content, predeploy scripts, marketing behaviour, supplier mappings and storefront changes are preserved.

## Upgrade

All Medusa 2.x packages are aligned to 2.23.1, UI to 4.3.1, and the admin React, Vite, query, router and translation dependencies to the released versions. Node >=22.22.0 is required; production currently uses 22.23.4. Multer types use Express 5 types. A cross-spawn 7.1.0 override resolves the critical audit finding (GHSA-ghv9-86vm-4v8m).

Cloud runs the existing migration/predeploy sequence. This version upgrades managed Redis workflow scheduling; rollback after startup requires restoring compatible Redis state rather than simply running the old application against migrated schedules.

## Validation

- Backend/admin and storefront production builds pass.
- Both workspace type checks pass.
- All 88 backend unit tests pass, including signed grant expiry, scope and tampering tests.
- `node scripts/test-dashboard-access.cjs` passes origin, session scope/expiry, cookie flags, authenticated user issuance, API proxy and password fallback checks.
- Production dependency audit passes the configured critical threshold; existing high/moderate/low advisories remain.

## Live verification

After rollout, open Medusa Admin and select Analytics dashboard or Email marketing. Confirm the selected dashboard loads without its password prompt. Open each destination directly in a fresh tab and confirm its password screen remains. Unauthenticated dashboard API and invalid handoff requests must return 401; foreign-origin handoff exchanges must return 403.
