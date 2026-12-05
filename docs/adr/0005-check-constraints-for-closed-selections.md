# CHECK-constrained strings for closed selections

Odoo stores a selection field as `varchar` and validates it only in the ORM.
The rewrite keeps the column as `String` and adds `CHECK (col IN (...))` for
closed selections. A selection is closed when no addon in `odoo-old/addons`
uses `selection_add` for the field (scanner output from
`scripts/scan-odoo-addons.py --all`). Open selections stay plain `String` with
no CHECK. NULL stays allowed. Each CHECK is added `NOT VALID`, then validated in
the same migration after a preflight that fails loudly on violating rows.

## Considered options

- **CHECK on a string column (selected):** adding or removing a value is a
  constraint change, Prisma models the column as `String`, and it needs no
  generated enum type.
- **Native PostgreSQL enum (Prisma `enum`):** rejected. `ALTER TYPE` makes
  removing or renaming a value difficult, values cannot be extended by addon
  data without a migration, and the Prisma enum would force identifier-safe
  names where Odoo values are strings such as `'%H:%M:%S'` and `'[3,0]'`.
- **Lookup table with foreign key:** rejected for fixed lists. It adds a join
  and a table per selection.
- **ORM-only validation, as in Odoo:** keeps full compatibility, but the database
  accepts any string.

## Consequences

This is stricter than Odoo, which does not enforce selections in SQL, so rows
written by custom code with other values are now rejected. A new `selection_add`
in a later addon requires a migration that replaces the CHECK, and a selection
wrongly classified as closed breaks that addon. Prisma drift checks do not
verify CHECK expressions, so integration tests cover them. Open selections such
as `Partner.type`, `ProductTemplate.service_tracking` and `ActionServer.state`
are deliberately left unconstrained.

## DIFF.md entries

- [Base core: closed and open selections](../diff/modern-schema-rewrite.md#modern-schema-rewrite-base-core-migration-20261128390000_modern_base_core)
- [Technical metadata and products](../diff/modern-schema-rewrite.md#modern-schema-rewrite-technical-metadata-and-products-migration-20261128400000_modern_technical_product)
- [UI and actions](../diff/modern-schema-rewrite.md#modern-schema-rewrite-ui-and-actions-migration-20261128410000_modern_ui_actions)
- [Mail](../diff/modern-schema-rewrite.md#modern-schema-rewrite-mail-migration-20261128420000_modern_mail)
- [Stock](../diff/modern-schema-rewrite.md#modern-schema-rewrite-stock-migration-20261128440000_modern_stock)
