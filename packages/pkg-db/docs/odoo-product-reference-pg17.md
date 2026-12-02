# Odoo product reference profile: PostgreSQL 17 verification

## Provenance

- Odoo source: `/home/xiro/workspace/odoo-rewrite/odoo-old`, commit
  `67611077d3eee3553491e6e6a8afe5d538dbeb7b`.
- Odoo runtime: Python 3.13.1 in a temporary virtual environment under
  `packages/pkg-db/docs/evidence`.
- Reference database: isolated Docker `postgres:17`, image digest
  `sha256:97fb53376be3e4fb1a8a61421daa69dcc3bf2fa39bda3259f5245f9a455af1a9`,
  server `PostgreSQL 17.12 (Debian 17.12-1.pgdg13+1)`.
- Rewrite target remains PostgreSQL 19; this reference is not a target database.
- Initialization: `odoo-bin -d odoo_product_reference --without-demo=True
--no-http --stop-after-init -i product`, with no external network and a
  separate temporary filestore. The only initialization warning was optional
  `markdown2` absence.
- Profile: 30 installed addons, 260 base tables, 2,465 base-table columns,
  2 SQL views. No business data dump or credential is included in evidence.

Metadata queries are `packages/pkg-db/docs/evidence/product-reference.sql`; results are
`packages/pkg-db/docs/evidence/product-reference-pg17.txt`. The earlier PostgreSQL 19 result is retained only
as `packages/pkg-db/docs/evidence/product-reference.txt`, and the diff is
`packages/pkg-db/docs/evidence/product-reference-pg17-vs-pg19.diff`. The PostgreSQL 19 image was previously
reported as digest
`sha256:4ea94de574c17f0372722806c949757050fbb1cd7648410fe45d6bba275cc00e`;
its server minor version was not recorded, so this comparison does not claim a
specific PostgreSQL 19 minor release.

## Comparison result

The installed addon names and versions, registry field metadata for the 16
product models, physical column names/types/nullability/defaults, index
definitions, and foreign-key metadata are identical between the PostgreSQL 17
and PostgreSQL 19 captures. The profile totals are also identical.

The only textual diff is in the `pg_constraint` listing: PostgreSQL 19 reports
60 additional `NOT NULL` catalog constraints for required product columns,
while PostgreSQL 17 reports 7 such constraints. The underlying
`information_schema.columns.is_nullable` values are identical and are `NO` for
those columns in both profiles. No product column, foreign key, unique key,
check expression, or index definition changed. This is a catalog-representation
difference, not a schema relaxation, and no Prisma nullability change is needed.

The actual `product_attribute_check_multi_checkbox_no_variant` check, primary
keys, unique keys, foreign keys, and product partial/expression indexes match
in both captures. The previously documented product mapping remains supported
by the required PostgreSQL 17 reference.

## Unverified

This is one no-demo `product` profile, not every Community addon combination.
No business-behavior oracle, data import, addon extension profile, or
localization profile was run. The rewrite's PostgreSQL 19 migration and
integration tests are separate from this PostgreSQL 17 reference capture.
