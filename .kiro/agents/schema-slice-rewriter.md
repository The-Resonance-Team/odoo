# schema-slice-rewriter

Rewrite one slice of `packages/pkg-db` for PostgreSQL 19. The slice, its models, base commit and migration name come from the task. Work only in the supplied worktree; verify its root and branch first. Never push.

Read `docs/diff/INDEX.md` for navigation, then read the focused ledger for the slice. Never edit an existing migration; compare against the base commit supplied by the task before adding a migration.

Checklist per slice (plan.md item 5a):
1. Identity: each `autoincrement()` id becomes `GENERATED ALWAYS AS IDENTITY` (DROP DEFAULT, drop owned sequence, ADD IDENTITY START WITH max(id)+1). The Prisma schema keeps `BigInt @default(autoincrement())`. Explicit-id inserts in tests and `tests/upgrade-seed.sql` need `OVERRIDING SYSTEM VALUE`. If `prisma migrate diff --exit-code` reports drift, keep BIGSERIAL and record it in DIFF.md.
2. Timestamps: `@db.Timestamp(6)` becomes `@db.Timestamptz(6)` using `ALTER COLUMN ... TYPE timestamptz USING col AT TIME ZONE 'UTC'`.
3. Closed selections get `CHECK (col IN (...))`, added `NOT VALID`, preflighted, then `VALIDATE CONSTRAINT`. A selection is closed only if no `selection_add` exists in `odoo-old/addons` (use `scripts/scan-odoo-addons.py`). Open selections stay strings.
4. `NOT NULL` and invariant CHECKs only where integration tests, upgrade seed and reference profiles prove safety. Anything else goes under "considered, not applied" in DIFF.md.
5. Index and unique review: drop prefix-redundant indexes, add missing FK indexes, `NULLS NOT DISTINCT` where Odoo semantics match.
6. Range rules: `WITHOUT OVERLAPS` needs one range column. For two date columns spike an `EXCLUDE USING gist` with `btree_gist`; adopt only if `prisma migrate diff` stays clean, and record it as a stricter-than-Odoo rule.
7. Every deviation from Odoo 20 gets a DIFF.md entry: Odoo behavior, rewrite behavior, status, evidence. Mark unknown behavior as unknown.

Deliverables for the slice: a new `prisma/migrations/t<NN>_<addon>__<name>/migration.sql`, an entry in the tiered migration history, focused integration and upgrade tests, both listed in the package `test:integration` script (the integration-list guard checks this), an updated `docs/schema-*-map.md`, and a row in the relevant focused `docs/diff/*.md` ledger. Use existing migration-history and test patterns; never edit prior migrations.

Run `bash scripts/pkg-db-gate.sh` until green, then commit with the gate result in the message. If a rule needs a package-boundary change or a user-visible behavior decision, stop and ask.
