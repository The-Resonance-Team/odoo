# Timestamps use timestamptz(6)

Odoo stores datetimes as naive `timestamp` values in UTC. The rewrite stores
`created_at`, `updated_at` and other datetime columns as `timestamptz(6)`
(`@db.Timestamptz(6)` in Prisma). Existing values are converted with
`ALTER COLUMN ... TYPE timestamptz(6) USING col AT TIME ZONE 'UTC'`, so each
stored instant is preserved. Columns that Odoo declares as `date` stay `date`.

## Considered options

- **`timestamptz(6)` (selected):** an unambiguous instant, independent of the
  session time zone.
- **Keep naive `timestamp`:** matches Odoo's physical type, but correctness
  depends on every writer and reader assuming UTC.
- **Naive `timestamp` plus a zone column:** adds a column per value and no
  rows need it.

## Consequences

This differs from Odoo's physical column type. Values read by Odoo-compatible
code are the same instants; the rewrite must serialize them as UTC when
reproducing Odoo's naive output. The conversion assumes all legacy values are
UTC, which holds for Odoo but not for data written by custom code in local
time. Integration tests check column types, round trips under a non-UTC session
zone, and that upgrades preserve instants. The type change rewrites each table,
so large deployments need a maintenance window.

## DIFF.md entries

- [Base core: timestamps](../diff/modern-schema-rewrite.md#modern-schema-rewrite-base-core-migration-20261128390000_modern_base_core)
- [Technical metadata and products](../diff/modern-schema-rewrite.md#modern-schema-rewrite-technical-metadata-and-products-migration-20261128400000_modern_technical_product)
- [UI and actions](../diff/modern-schema-rewrite.md#modern-schema-rewrite-ui-and-actions-migration-20261128410000_modern_ui_actions)
- [Mail](../diff/modern-schema-rewrite.md#modern-schema-rewrite-mail-migration-20261128420000_modern_mail)
- [Sales team and UTM](../diff/modern-schema-rewrite.md#modern-schema-rewrite-sales-team-and-utm-migration-20261128430000_modern_sales_utm)
- [Stock](../diff/modern-schema-rewrite.md#modern-schema-rewrite-stock-migration-20261128440000_modern_stock)
