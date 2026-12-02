# Snapshot artifacts — ticket #5

Point-in-time evidence for [`SCHEMA-INVENTORY.md`](../../packages/pkg-db/docs/SCHEMA-INVENTORY.md). These files describe the
**verified temporary** Odoo Server 20.0 database `odoo_schema_temp` (PostgreSQL 17.10, localhost:5433,
`-i base --without-demo=1`, 16 installed modules). They are not production code and are not a generated
Prisma Client.

## Provenance

- `odoo_schema_temp-schema.sql` — `pg_dump --schema-only`.
- `odoo_schema_temp-data-warnings.log` — 14 `pg_dump` warnings about circular foreign keys; retained as
  schema-restore evidence.
- `catalog.sql` / `catalog.txt` — read-only `information_schema` and `pg_catalog` queries and their output.
- `view-definitions.txt` — `pg_get_viewdef` for the two SQL views.
- `prisma/schema.prisma` — output of `prisma db pull` with Prisma 7.10.1.
- `prisma/prisma.config.ts` — v7 config; the database URL is supplied by the environment.
- `prisma/db-pull.log` — unedited introspection warnings.
- `prisma/migrations/20261128060000_init_snapshot/migration.sql` — Prisma-generated baseline, hand-edited
  for inheritance, check constraints, views, expression index, `NULLS NOT DISTINCT`, and comments. The
  migration was verified by `prisma migrate deploy` on a throwaway database; `migrate diff
--from-migrations --to-schema --exit-code` returned 0. All throwaway databases were dropped.

Data-bearing and full snapshot dumps (`odoo_schema_temp-data.sql`, `odoo_schema_temp-full.sql`,
`odoo_schema_temp-full.dump`) were removed from public history during B-1 remediation. Public evidence is
schema/catalog-only; do not reintroduce credential-bearing or row-data artifacts.

See `CHECKSUMS.sha256` for integrity. Credentials are intentionally not stored here.

## Refresh rule

Regenerate only from a freshly verified temporary Odoo 20.0 snapshot; never from an existing database.
Update `SCHEMA-INVENTORY.md` and the checksums in the same commit. Do not hand-edit the Prisma introspection
output or retained dumps — hand edits belong in the migration file only.
