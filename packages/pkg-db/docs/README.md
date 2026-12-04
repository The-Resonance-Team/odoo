# Database documentation

These documents describe storage and source evidence. A mapped field does not
establish import support or Odoo behavior parity. The project-wide compatibility
ledger remains in [`docs/DIFF.md`](../../../docs/DIFF.md).

Tax tables skipped by earlier slices are no longer blocked by the Prisma rule on
statutory configuration; see [ADR 0010](../../../docs/adr/0010-odoo-shaped-tax-storage.md).

## Scope and reference profiles

- [Community schema scope](community-schema-scope.md)
- [Base snapshot inventory](SCHEMA-INVENTORY.md)
- [Schema rewrite report](schema-rewrite-report.md)
- [Core addon reference profile](odoo-reference-core.md)
- [Product reference profile](odoo-product-reference-pg17.md)

The historical snapshot artifacts in `schema/snapshots/` include sensitive full/data dumps (temporary password hashes and an Odoo database secret). They are not sanitized evidence and must not be published in public PRs or shared broadly; claims based on unavailable local artifacts cannot be independently reproduced.

## Storage maps

- [Foundation](schema-foundation-map.md)
- [Units of measure](schema-uom-map.md)
- [Product](schema-product-map.md)
- [Attachments](schema-attachment-map.md)
- [Sequences and product extensions](schema-sequences-product-extensions-map.md)
- [Technical metadata](schema-technical-metadata-map.md)
- [Actions](schema-actions-map.md)
- [Scheduled actions](schema-cron-map.md)
- [Views, reports, filters and exports](schema-ui-report-filter-export-map.md)
- [Embedded actions and defaults](schema-embedded-actions-defaults-map.md)
- [Mail](schema-mail-foundation-map.md)
- [Sales teams](schema-sales-team-map.md)
- [UTM](schema-utm-map.md)
- [Stock](schema-stock-map.md)
- [Kernel and platform (slice S1)](schema-kernel-platform-map.md)
- [Communication platform (slice S2)](schema-communication-platform-map.md)
- [Product catalog (slice S3)](schema-product-catalog-map.md)
- [Accounting and analytic (slice S4)](schema-accounting-analytic-map.md)
- [Inventory, procurement, manufacturing (slice S5)](schema-inventory-mrp-map.md)
- [Sales, CRM and point of sale (slice S6)](schema-sales-crm-pos-map.md)
- [People, projects and operations (slice S7)](schema-people-project-operations-map.md)
- [Website, marketing and events (slice S8)](schema-website-marketing-events-map.md)
- [Payment and delivery integrations (slice S9)](schema-payment-delivery-integrations-map.md)
- [Localization (slice S10)](schema-localization-map.md)
- [Purchase, MRP and stock accounting (slice S14)](schema-purchase-mrp-stock-accounting-map.md)
- [Sales (slice S15)](schema-sales-map.md)
- [Delivery and repair (slice S16)](schema-delivery-repair-map.md)
- [HR time, attendance and skills (slice S17)](schema-hr-time-skills-map.md)
- [Point of sale (slice S18)](schema-pos-map.md)
- [Website commerce (slice S19)](schema-website-commerce-map.md)
- [Website community and events (slice S20)](schema-website-community-events-map.md)
- [Vietnam localization (slice S21)](schema-l10n-vietnam-map.md)
- [European localization (slice S22)](schema-l10n-europe-map.md)
- [Americas localization (slice S23)](schema-l10n-americas-map.md)
- [Asia, Middle East and Africa localization (slice S24)](schema-l10n-asia-middle-east-africa-map.md)
- [Philippines discount privilege (S24 follow-up)](schema-l10n-ph-discount-privilege-map.md)
