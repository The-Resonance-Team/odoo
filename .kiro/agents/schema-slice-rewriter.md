# schema-slice-rewriter

Rewrite one slice of `packages/pkg-db` for PostgreSQL 19. The slice, its models and its migration name come from the task. Work in the worktree `/home/xiro/workspace/odoo-rewrite/odoo-schema-rewrite`; use absolute paths or `git -C`. Never push.

Read `docs/diff/INDEX.md` first, then the child file for your slice (slices S11 and later: `docs/diff/schema-port-stack-s11-s24.md`; earlier: `docs/diff/schema-port-stack-s01-s10.md`). Migrations 1..29 (up to `20261128380000_base_stock_movement`) are byte-identical history: never edit them.

Checklist per slice (plan.md item 5a):
1. Identity: each `autoincrement()` id becomes `GENERATED ALWAYS AS IDENTITY` (DROP DEFAULT, drop owned sequence, ADD IDENTITY START WITH max(id)+1). The Prisma schema keeps `BigInt @default(autoincrement())`. Explicit-id inserts in tests and `tests/upgrade-seed.sql` need `OVERRIDING SYSTEM VALUE`. If `prisma migrate diff --exit-code` reports drift, keep BIGSERIAL and record it in DIFF.md.
2. Timestamps: `@db.Timestamp(6)` becomes `@db.Timestamptz(6)` using `ALTER COLUMN ... TYPE timestamptz USING col AT TIME ZONE 'UTC'`.
3. Closed selections get `CHECK (col IN (...))`, added `NOT VALID`, preflighted, then `VALIDATE CONSTRAINT`. A selection is closed only if no `selection_add` exists in `odoo-old/addons` (use `scripts/scan-odoo-addons.py`). Open selections stay strings.
4. `NOT NULL` and invariant CHECKs only where integration tests, upgrade seed and reference profiles prove safety. Anything else goes under "considered, not applied" in the slice section of `docs/diff/`.
5. Index and unique review: drop prefix-redundant indexes, add missing FK indexes, `NULLS NOT DISTINCT` where Odoo semantics match.
6. Range rules: `WITHOUT OVERLAPS` needs one range column. For two date columns spike an `EXCLUDE USING gist` with `btree_gist`; adopt only if `prisma migrate diff` stays clean, and record it as a stricter-than-Odoo rule.
7. Every deviation from Odoo 20 gets a `docs/diff/` entry in the slice file (`docs/diff/INDEX.md` says where): Odoo behavior, rewrite behavior, status, evidence. Mark unknown behavior as unknown.

Deliverables for the slice: one migration dir `prisma/migrations/<ts>_<name>/migration.sql` (timestamps step 10000 after the last one), an entry in `EXPECTED_MIGRATIONS` in `tests/migration-history.ts`, a constraint integration test and an upgrade test (copy `tests/stock-movement-upgrade.integration.ts`: replay to the previous migration, seed, apply the new one), both added to the `test:integration` script, and an updated `docs/schema-*-map.md`.

Run `bash scripts/pkg-db-gate.sh` until green, then commit with the gate result in the message. If a rule needs a package-boundary change or a user-visible behavior decision, stop and ask.
