# pkg-db Main Audit (synced main)

Date: 2026-12-04
Branch audited: `main` @ `521fd19` (`feat(pkg-db): port the remaining tax tables and foreign keys (#126)`)
Status: read-only audit (no schema/test/runtime behavior changes)

## Why this audit exists

Previous local audit/work was based on a diverged/obsolete pre-sync branch and was preserved on `backup/pre-sync-main`. This audit is scoped to the current upstream codebase.

## Current codebase shape

- Prisma models: **525** files under `packages/pkg-db/prisma/models/**/*.prisma` (1,776 model blocks, 366 domain folders).
- Migrations: **504** migration dirs (+ lock), tiered history (`tests/migration-history.ts`, `migration-history-tier0-9.ts`, `migration-history-tier10.ts`), addon/tier guard (`tests/addon-tiers.test.ts`, `prisma/addons.json`).
- Tests: **141** files under `packages/pkg-db/tests/` (113 integration, 16 unit/contract, 11 helpers/support, 1 SQL fixture). The `test:integration` allowlist names 111 integration tests and omits `product-default-extra-price-upgrade.integration.ts` and `secret-ciphertext-upgrade.integration.ts`; the fail-closed integration-list test detects these omissions at this audited commit.
- Docs: `docs/diff/INDEX.md` + split `docs/diff/*`; 15 ADR files numbered 0001–0014, with duplicate number 0003 and no 0015 at this audited commit; pkg-db docs include schema maps/evidence/reference/comparison.

## Key findings

### Schema / parity / PG19

- **Naming split risk (high):** physical table naming differs across slices. The consolidated matrix and evidence are in `pkg-db-b5-naming-pg19.md`; do not mass-rename without a migration and compatibility plan.
- **Polymorphic refs (medium):** `res_model/res_id` style columns (mail/calendar/rating/import etc.) are indexed but cannot have DB FK integrity by design.
- **ORM-vs-SQL contract gap (medium):** many defaults/nullability semantics are ORM-only; selection CHECKs are in migrations, not Prisma schema.
- **Consistency positives:** BigInt identity + timestamptz conventions broadly used; partial/trigram indexes already used in places.
- **No mass reorder:** 525 files; ordering/format inconsistencies exist but mass rewrite is noisy/risky.

### Tests / scripts / CI

- **Harness duplication (medium):** 19 manual upgrade tests duplicate schema/history/reject plumbing; modern path exists (`modern-test-helpers.ts` + tiered migration history).
- **Client/env pattern drift (medium):** `tests/test-client.ts` mutates `process.env.DATABASE_URL` and is not used by integration tests; 29 Prisma integration tests repeat env-mutation/bootstrap.
- **Integration run contract:** `packages/pkg-db/package.json` runs explicit allowlist (111 files) with fail-closed guard `tests/integration-list.test.ts`.
- **CI-contract drift to reconcile (medium):** `ci-temp.test.ts`, `currency-ci.test.ts`, `partner-ci.test.ts`, `schema-gate.test.ts` appear stale vs current `.github/workflows/ci.yml` shape. Needs evidence-based reconciliation, not blind deletion.
- **Temporary codemods:** `scripts/dedupe-test-client.ts`, `scripts/move-db-docs.ts`, `scripts/resolve-evidence-refs.ts` marked temporary; confirm completion before removal.

### Docs / env / resources

- **Env mismatch (low/medium):** root `.env.example` lacks `SCHEMA_TEST_DATABASE_URL`, but `tests/test-database.ts` and `scripts/pkg-db-gate.sh` require/use it.
- **Snapshot provenance mismatch (medium):** docs claim sensitive snapshot dumps not included in public PR, but tracked `schema/snapshots/*` includes full/data dumps in this workspace; reconcile statement/evidence handling.
- **Package surface:** `addon-analytic/base/uom`, `pkg-currency`, `pkg-db`, `pkg-tax` generally coherent; `pkg-tax` has root `fiscal-position.ts`/`formula.ts` not exported (intent unclear).
- **Safe local cleanup candidates:** `.turbo/` caches/logs, `/tmp/odoo-pg-*`, `/tmp/odoo-ci-tmp` (only when no active run). No `.ruff_cache` found in workspace.

## Approved next batches

- **B1:** add `SCHEMA_TEST_DATABASE_URL` to `.env.example`; safe local cleanup after listing/confirmation.
- **B2:** reconcile CI-contract tests vs actual CI; review temporary codemods with evidence.
- **B3:** consolidate manual upgrade harnesses incrementally onto modern helpers/tiered history; resolve `test-client.ts` role.
- **B4:** docs/provenance SSOT reconciliation.
- **B5:** evidence-backed schema/PG19 optimizations (migration + DIFF/ADR when needed).

## Constraints

- No blind test deletion; keep/merge/quarantine with evidence.
- No migration history rewrite.
- No mass Prisma reorder across 525 files.
- Record observable Odoo differences in the relevant focused `docs/diff/*.md` ledger; `docs/diff/INDEX.md` is navigation only.
- Use workers for large tasks, subagents for small fixes; commit only after confirmation.
