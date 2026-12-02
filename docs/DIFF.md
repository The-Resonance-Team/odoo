# Differences from Odoo 20

The ledger moved to the folder [`docs/diff/`](diff/INDEX.md). Start at [`docs/diff/INDEX.md`](diff/INDEX.md): it lists each file with its scope, the packages it cites and its entry counts, and it says where new rows go. Add and read rows in the child files, not here.

This file stays so that old links keep working. The headings below keep the anchors that ADRs and schema reports link to; each points to the new location.

## Moved sections

### Addon set as schema (ADR 0006)

Now in [db-design.md](diff/db-design.md#addon-set-as-schema-adr-0006).

### Tenancy (ADR 0007)

Now in [db-design.md](diff/db-design.md#tenancy-adr-0007).

### Schema generation (ADR 0008)

Now in [db-design.md](diff/db-design.md#schema-generation-adr-0008).

### Tax design (ADRs 0010 to 0013)

Now in [tax.md](diff/tax.md).

### Modern schema rewrite: base core (migration `20261128390000_modern_base_core`)

Now in [modern-schema-rewrite.md](diff/modern-schema-rewrite.md#modern-schema-rewrite-base-core-migration-20261128390000_modern_base_core).

### Modern schema rewrite: technical metadata and products (migration `20261128400000_modern_technical_product`)

Now in [modern-schema-rewrite.md](diff/modern-schema-rewrite.md#modern-schema-rewrite-technical-metadata-and-products-migration-20261128400000_modern_technical_product).

### Modern schema rewrite: UI and actions (migration `20261128410000_modern_ui_actions`)

Now in [modern-schema-rewrite.md](diff/modern-schema-rewrite.md#modern-schema-rewrite-ui-and-actions-migration-20261128410000_modern_ui_actions).

### Modern schema rewrite: mail (migration `20261128420000_modern_mail`)

Now in [modern-schema-rewrite.md](diff/modern-schema-rewrite.md#modern-schema-rewrite-mail-migration-20261128420000_modern_mail).

### Modern schema rewrite: sales team and UTM (migration `20261128430000_modern_sales_utm`)

Now in [modern-schema-rewrite.md](diff/modern-schema-rewrite.md#modern-schema-rewrite-sales-team-and-utm-migration-20261128430000_modern_sales_utm).

### Modern schema rewrite: stock (migration `20261128440000_modern_stock`)

Now in [modern-schema-rewrite.md](diff/modern-schema-rewrite.md#modern-schema-rewrite-stock-migration-20261128440000_modern_stock).
