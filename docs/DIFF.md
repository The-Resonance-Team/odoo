# Differences from Odoo 20

The canonical compatibility ledger is [`docs/diff/`](diff/INDEX.md). This page preserves historical heading anchors; update the focused ledger files instead.

## Implemented or current

Current content: [Implemented or current](diff/foundation-storage.md#implemented-or-current).

### Scheduled-action storage

Current content: [Scheduled-action storage](diff/foundation-storage.md#scheduled-action-storage).

### Base action storage

Current content: [Base action storage](diff/foundation-storage.md#base-action-storage).

### UI, report-paper-format, filter, and export storage

Current content: [UI, report-paper-format, filter, and export storage](diff/foundation-storage.md#ui-report-paper-format-filter-and-export-storage).

### Embedded-action and default-value storage

Current content: [Embedded-action and default-value storage](diff/foundation-storage.md#embedded-action-and-default-value-storage).

### Mail foundation storage

Current content: [Mail foundation storage](diff/foundation-storage.md#mail-foundation-storage).

### Notification, activity, and mail role storage

Current content: [Notification, activity, and mail role storage](diff/foundation-storage.md#notification-activity-and-mail-role-storage).

### Sales-team storage

Current content: [Sales-team storage](diff/foundation-storage.md#sales-team-storage).

### UTM storage

Current content: [UTM storage](diff/foundation-storage.md#utm-storage).

### Stock location and lot storage

Current content: [Stock location and lot storage](diff/foundation-storage.md#stock-location-and-lot-storage).

### Base sequences and product extensions

Current content: [Base sequences and product extensions](diff/foundation-storage.md#base-sequences-and-product-extensions).

### Attachment and product-document storage

Current content: [Attachment and product-document storage](diff/foundation-storage.md#attachment-and-product-document-storage).

### Technical metadata storage

Current content: [Technical metadata storage](diff/foundation-storage.md#technical-metadata-storage).

### Product catalog storage

Current content: [Product catalog storage](diff/foundation-storage.md#product-catalog-storage).

### Unit of measure storage

Current content: [Unit of measure storage](diff/currency-uom.md#unit-of-measure-storage).

### Pure unit conversion and rounding

Current content: [Pure unit conversion and rounding](diff/currency-uom.md#pure-unit-conversion-and-rounding).

### Pure currency-rate selection and unrounded conversion

Current content: [Pure currency-rate selection and unrounded conversion](diff/currency-uom.md#pure-currency-rate-selection-and-unrounded-conversion).

### Role metadata and precision

Current content: [Role metadata and precision](diff/modern-schema-rewrite.md#role-metadata-and-precision).

### SQL naming and country-code check

Current content: [SQL naming and country-code check](diff/modern-schema-rewrite.md#sql-naming-and-country-code-check).

### Modern schema rewrite: base core (migration `20261128390000_modern_base_core`)

Current content: [Modern schema rewrite: base core (migration `20261128390000_modern_base_core`)](diff/modern-schema-rewrite.md#modern-schema-rewrite-base-core-migration-20261128390000_modern_base_core).

### Modern schema rewrite: technical metadata and products (migration `20261128400000_modern_technical_product`)

Current content: [Modern schema rewrite: technical metadata and products (migration `20261128400000_modern_technical_product`)](diff/modern-schema-rewrite.md#modern-schema-rewrite-technical-metadata-and-products-migration-20261128400000_modern_technical_product).

### Modern schema rewrite: UI and actions (migration `20261128410000_modern_ui_actions`)

Current content: [Modern schema rewrite: UI and actions (migration `20261128410000_modern_ui_actions`)](diff/modern-schema-rewrite.md#modern-schema-rewrite-ui-and-actions-migration-20261128410000_modern_ui_actions).

### Modern schema rewrite: mail (migration `20261128420000_modern_mail`)

Current content: [Modern schema rewrite: mail (migration `20261128420000_modern_mail`)](diff/modern-schema-rewrite.md#modern-schema-rewrite-mail-migration-20261128420000_modern_mail).

### Modern schema rewrite: sales team and UTM (migration `20261128430000_modern_sales_utm`)

Current content: [Modern schema rewrite: sales team and UTM (migration `20261128430000_modern_sales_utm`)](diff/modern-schema-rewrite.md#modern-schema-rewrite-sales-team-and-utm-migration-20261128430000_modern_sales_utm).

### Modern schema rewrite: stock (migration `20261128440000_modern_stock`)

Current content: [Modern schema rewrite: stock (migration `20261128440000_modern_stock`)](diff/modern-schema-rewrite.md#modern-schema-rewrite-stock-migration-20261128440000_modern_stock).

### Port stack: slice S1, kernel and platform (migrations `t00_base__*` to `t3_*`)

Current content: [Port stack: slice S1, kernel and platform (migrations `t00_base__*` to `t3_*`)](diff/schema-port-stack-s01-s10.md#port-stack-slice-s1-kernel-and-platform-migrations-t00_base__-to-t3_).

### Port stack: slice S2, communication platform (migrations `t02_resource__*` to `t8_*`)

Current content: [Port stack: slice S2, communication platform (migrations `t02_resource__*` to `t8_*`)](diff/schema-port-stack-s01-s10.md#port-stack-slice-s2-communication-platform-migrations-t02_resource__-to-t8_).

### Port stack: slice S3, product catalog (migrations `t02_barcodes__*`, `t03_barcodes_gs1_nomenclature__*`, `t05_product__*`)

Current content: [Port stack: slice S3, product catalog (migrations `t02_barcodes__*`, `t03_barcodes_gs1_nomenclature__*`, `t05_product__*`)](diff/schema-port-stack-s01-s10.md#port-stack-slice-s3-product-catalog-migrations-t02_barcodes__-t03_barcodes_gs1_nomenclature__-t05_product__).

### Port stack: slice S4, accounting and analytic (migrations `t05_analytic__*`, `t08_account__*`, nine `t9_*` sidecar and link migrations)

Current content: [Port stack: slice S4, accounting and analytic (migrations `t05_analytic__*`, `t08_account__*`, nine `t9_*` sidecar and link migrations)](diff/schema-port-stack-s01-s10.md#port-stack-slice-s4-accounting-and-analytic-migrations-t05_analytic__-t08_account__-nine-t9_-sidecar-and-link-migrations).

### Port stack: slice S5, inventory, procurement, manufacturing (migrations `t05_maintenance__*`, `t08_stock__*`, `t09_mrp__*`, `t09_purchase__*` and four `t9_*` sidecar migrations)

Current content: [Port stack: slice S5, inventory, procurement, manufacturing (migrations `t05_maintenance__*`, `t08_stock__*`, `t09_mrp__*`, `t09_purchase__*` and four `t9_*` sidecar migrations)](diff/schema-port-stack-s01-s10.md#port-stack-slice-s5-inventory-procurement-manufacturing-migrations-t05_maintenance__-t08_stock__-t09_mrp__-t09_purchase__-and-four-t9_-sidecar-migrations).

### Port stack: slice S6, sales, CRM, point of sale (migrations `t08_crm__*`, `t08_im_livechat__*`, `t08_payment_custom__*`, `t09_loyalty__*`, `t09_point_of_sale__*` and two `t9_*` sidecar migrations)

Current content: [Port stack: slice S6, sales, CRM, point of sale (migrations `t08_crm__*`, `t08_im_livechat__*`, `t08_payment_custom__*`, `t09_loyalty__*`, `t09_point_of_sale__*` and two `t9_*` sidecar migrations)](diff/schema-port-stack-s01-s10.md#port-stack-slice-s6-sales-crm-point-of-sale-migrations-t08_crm__-t08_im_livechat__-t08_payment_custom__-t09_loyalty__-t09_point_of_sale__-and-two-t9_-sidecar-migrations).

### Port stack: slice S7, people, projects, operations (migrations `t05_fleet__*`, `t05_gamification__*`, `t05_lunch__*`, `t08_hr__*`, `t08_project__*`, `t09_hr_*__*` and other `t6` to `t9` sidecar migrations)

Current content: [Port stack: slice S7, people, projects, operations (migrations `t05_fleet__*`, `t05_gamification__*`, `t05_lunch__*`, `t08_hr__*`, `t08_project__*`, `t09_hr_*__*` and other `t6` to `t9` sidecar migrations)](diff/schema-port-stack-s01-s10.md#port-stack-slice-s7-people-projects-operations-migrations-t05_fleet__-t05_gamification__-t05_lunch__-t08_hr__-t08_project__-t09_hr___-and-other-t6-to-t9-sidecar-migrations).

### Port stack: slice S8, website, marketing, events (migrations `t01_social_media__*`, `t05_link_tracker__*`, `t08_event__*`, `t08_mass_mailing__*`, `t08_survey__*`, `t08_website__*`, `t09_event_*__*`, `t09_marketing_card__*` and other `t9` sidecar migrations)

Current content: [Port stack: slice S8, website, marketing, events (migrations `t01_social_media__*`, `t05_link_tracker__*`, `t08_event__*`, `t08_mass_mailing__*`, `t08_survey__*`, `t08_website__*`, `t09_event_*__*`, `t09_marketing_card__*` and other `t9` sidecar migrations)](diff/schema-port-stack-s01-s10.md#port-stack-slice-s8-website-marketing-events-migrations-t01_social_media__-t05_link_tracker__-t08_event__-t08_mass_mailing__-t08_survey__-t08_website__-t09_event___-t09_marketing_card__-and-other-t9-sidecar-migrations).

### Port stack: slice S9, payment and delivery integrations (migrations `t08_payment_*__sidecars` and `t09_account_qr_code_emv__sidecars`)

Current content: [Port stack: slice S9, payment and delivery integrations (migrations `t08_payment_*__sidecars` and `t09_account_qr_code_emv__sidecars`)](diff/schema-port-stack-s01-s10.md#port-stack-slice-s9-payment-and-delivery-integrations-migrations-t08_payment___sidecars-and-t09_account_qr_code_emv__sidecars).

### Port stack: slice S10, localization (migrations `t01_l10n_fr__sidecars`, `t03_l10n_us__county` and 16 `t09_l10n_*`)

Current content: [Port stack: slice S10, localization (migrations `t01_l10n_fr__sidecars`, `t03_l10n_us__county` and 16 `t09_l10n_*`)](diff/schema-port-stack-s01-s10.md#port-stack-slice-s10-localization-migrations-t01_l10n_fr__sidecars-t03_l10n_us__county-and-16-t09_l10n_).

### Planned PostgreSQL 19 syntax

Current content: [Planned PostgreSQL 19 syntax](diff/modern-schema-rewrite.md#planned-postgresql-19-syntax).

## Approved target differences

Current content: [Approved target differences](diff/approved-targets.md#approved-target-differences).

## Database design decisions

Current content: [Database design decisions](diff/db-design.md#database-design-decisions).

### Addon set as schema (ADR 0006)

Current content: [Addon set as schema (ADR 0006)](diff/db-design.md#addon-set-as-schema-adr-0006).

### Tenancy (ADR 0007)

Current content: [Tenancy (ADR 0007)](diff/db-design.md#tenancy-adr-0007).

### Localization

Current content: [Localization](diff/db-design.md#localization).

### Prisma version

Current content: [Prisma version](diff/db-design.md#prisma-version).

### Consolidation

Current content: [Consolidation](diff/db-design.md#consolidation).

### Schema generation (ADR 0008)

Current content: [Schema generation (ADR 0008)](diff/db-design.md#schema-generation-adr-0008).

### Live capture

Current content: [Live capture](diff/db-design.md#live-capture).

### Tax design (ADRs 0010 to 0013)

Current content: [Tax design (ADRs 0010 to 0013)](diff/tax.md#tax-design-adrs-0010-to-0013).

### Open points

Current content: [Open points](diff/open-points.md#open-points).

## Scope and open decisions

Current content: [Scope and open decisions](diff/open-points.md#scope-and-open-decisions).

## Compatibility decisions to verify

Current content: [Compatibility decisions to verify](diff/open-points.md#compatibility-decisions-to-verify).

### Port stack: slice S11, tier padding and exact Odoo physical names (migrations `t00_` to `t09_` renamed, 6 new `*__odoo_column_names`)

Current content: [Port stack: slice S11, tier padding and exact Odoo physical names (migrations `t00_` to `t09_` renamed, 6 new `*__odoo_column_names`)](diff/schema-port-stack-s11-s24.md#port-stack-slice-s11-tier-padding-and-exact-odoo-physical-names-migrations-t00_-to-t09_-renamed-6-new-__odoo_column_names).

### Port stack: Q4 pg_trgm and trigram indexes (migrations `t00_base__pg_trgm` and nine `*__trigram_indexes`)

Current content: [Port stack: Q4 pg_trgm and trigram indexes (migrations `t00_base__pg_trgm` and nine `*__trigram_indexes`)](diff/schema-port-stack-s11-s24.md#port-stack-q4-pg_trgm-and-trigram-indexes-migrations-t00_base__pg_trgm-and-nine-__trigram_indexes).

### Port stack: Q2 secrets encrypted at the application layer (migrations `*__z_secret_ciphertext`, ADR 0009)

Current content: [Port stack: Q2 secrets encrypted at the application layer (migrations `*__z_secret_ciphertext`, ADR 0009)](diff/schema-port-stack-s11-s24.md#port-stack-q2-secrets-encrypted-at-the-application-layer-migrations-__z_secret_ciphertext-adr-0009).

### Port stack: slice S14, purchase-mrp-stock-accounting (migrations `t10_` to `t14_`, 16 addons)

Current content: [Port stack: slice S14, purchase-mrp-stock-accounting (migrations `t10_` to `t14_`, 16 addons)](diff/schema-port-stack-s11-s24.md#port-stack-slice-s14-purchase-mrp-stock-accounting-migrations-t10_-to-t14_-16-addons).

### Port stack: slice S15, sales (migrations `t10_` to `t14_`, 20 addons)

Current content: [Port stack: slice S15, sales (migrations `t10_` to `t14_`, 20 addons)](diff/schema-port-stack-s11-s24.md#port-stack-slice-s15-sales-migrations-t10_-to-t14_-20-addons).

### Port stack: slice S16, delivery-repair (migrations `t11_` and `t12_`, 5 addons)

Current content: [Port stack: slice S16, delivery-repair (migrations `t11_` and `t12_`, 5 addons)](diff/schema-port-stack-s11-s24.md#port-stack-slice-s16-delivery-repair-migrations-t11_-and-t12_-5-addons).

### Port stack: slice S17, hr-time-skills (migrations `t10_`, `t11_` and `t14_`, 10 addons)

Current content: [Port stack: slice S17, hr-time-skills (migrations `t10_`, `t11_` and `t14_`, 10 addons)](diff/schema-port-stack-s11-s24.md#port-stack-slice-s17-hr-time-skills-migrations-t10_-t11_-and-t14_-10-addons).

### Port stack: slice S18, pos (migrations `t10_`, `t11_` and `t12_`, 29 addons)

Current content: [Port stack: slice S18, pos (migrations `t10_`, `t11_` and `t12_`, 29 addons)](diff/schema-port-stack-s11-s24.md#port-stack-slice-s18-pos-migrations-t10_-t11_-and-t12_-29-addons).

### Port stack: slice S19, website-commerce (migrations `t10_` to `t14_`, 15 addons)

Current content: [Port stack: slice S19, website-commerce (migrations `t10_` to `t14_`, 15 addons)](diff/schema-port-stack-s11-s24.md#port-stack-slice-s19-website-commerce-migrations-t10_-to-t14_-15-addons).

### Port stack: slice S20, website-community-events (migrations `t10_` to `t15_`, 17 addons)

Current content: [Port stack: slice S20, website-community-events (migrations `t10_` to `t15_`, 17 addons)](diff/schema-port-stack-s11-s24.md#port-stack-slice-s20-website-community-events-migrations-t10_-to-t15_-17-addons).

### Port stack: slice S21, l10n-vietnam (migrations `t10_` to `t12_`, 4 addons)

Current content: [Port stack: slice S21, l10n-vietnam (migrations `t10_` to `t12_`, 4 addons)](diff/schema-port-stack-s11-s24.md#port-stack-slice-s21-l10n-vietnam-migrations-t10_-to-t12_-4-addons).

### Port stack: slice S22, l10n-europe (migrations `t10_` to `t13_`, 51 addons)

Current content: [Port stack: slice S22, l10n-europe (migrations `t10_` to `t13_`, 51 addons)](diff/schema-port-stack-s11-s24.md#port-stack-slice-s22-l10n-europe-migrations-t10_-to-t13_-51-addons).

### Port stack: slice S23, l10n-americas (migrations `t10_` to `t13_`, 14 addons)

Current content: [Port stack: slice S23, l10n-americas (migrations `t10_` to `t13_`, 14 addons)](diff/schema-port-stack-s11-s24.md#port-stack-slice-s23-l10n-americas-migrations-t10_-to-t13_-14-addons).

### Port stack: slice S24, l10n-asia-middle-east-africa (migrations `t10_` to `t13_`, 45 addons)

Current content: [Port stack: slice S24, l10n-asia-middle-east-africa (migrations `t10_` to `t13_`, 45 addons)](diff/schema-port-stack-s11-s24.md#port-stack-slice-s24-l10n-asia-middle-east-africa-migrations-t10_-to-t13_-45-addons).

### Tax schema tables

Current content: [Tax schema tables](diff/tax.md#tax-schema-tables).

### Tax schema columns

Current content: [Tax schema columns](diff/tax.md#tax-schema-columns).
