# Database documentation

This index describes schema, source evidence, and reproduction procedures. A mapped field or passing migration does not establish import support or Odoo behavior parity. The [project compatibility index](../../../docs/diff/INDEX.md) links to the focused records of current differences.

## Scope and inventories

- [Community schema scope](community-schema-scope.md) — source manifests and scope limits.
- [Historical base snapshot inventory](SCHEMA-INVENTORY.md) — point-in-time reference, not a current coverage report.
- [Core addon reference profile](odoo-reference-core.md).
- [PostgreSQL 17 reference profiles and tool](odoo-product-reference-pg17.md).

## Evidence and comparison

- [Sanitized reference evidence and reproduction](evidence/README.md).
- [Schema comparison tool and limits](comparison/README.md).

Historical snapshot artifacts are not sanitized references. Do not distribute them as documentation evidence; verify repository visibility and artifact handling before a public release. Use the sanitized evidence directory for shareable provenance.

## Storage map status

Maps record each slice at the time it landed; the model and migration files describe the current schema. Later work supersedes earlier omissions: tier padding and trigram indexes are covered by [S11 and Q4](../../../docs/diff/schema-port-stack-s11-s24.md), and formerly omitted tax tables/columns by [the tax ledger](../../../docs/diff/tax.md) and [tax map](schema-tax-map.md). Storage coverage does not establish import, authorization or behavioral parity.

## Storage maps

- [Foundation](schema-foundation-map.md)
- [Units of measure](schema-uom-map.md)
- [Product](schema-product-map.md)
- [Attachments](schema-attachment-map.md)
- [Sequences and product extensions](schema-sequences-product-extensions-map.md)
- [Technical metadata](schema-technical-metadata-map.md)
- [Actions](schema-actions-map.md)
- [Scheduled actions](schema-actions-map.md#scheduled-action-schema-coverage)
- [Views, reports, filters and exports](schema-ui-report-filter-export-map.md)
- [Embedded actions and defaults](schema-embedded-actions-defaults-map.md)
- [Mail](schema-mail-foundation-map.md)
- [Sales teams](schema-sales-team-map.md)
- [UTM](schema-utm-map.md)
- [Stock](schema-stock-map.md)
- [Kernel and platform (S1)](schema-kernel-platform-map.md)
- [Communication platform (S2)](schema-communication-platform-map.md)
- [Product catalog (S3)](schema-product-catalog-map.md)
- [Accounting and analytic (S4)](schema-accounting-analytic-map.md)
- [Inventory, procurement, manufacturing (S5)](schema-inventory-mrp-map.md)
- [Sales, CRM and point of sale (S6)](schema-sales-crm-pos-map.md)
- [People, projects and operations (S7)](schema-people-project-operations-map.md)
- [Website, marketing and events (S8)](schema-website-marketing-events-map.md)
- [Payment and delivery integrations (S9)](schema-payment-delivery-integrations-map.md)
- [Localization (S10)](schema-localization-map.md)
- [Purchase, MRP and stock accounting (S14)](schema-purchase-mrp-stock-accounting-map.md)
- [Sales (S15)](schema-sales-map.md)
- [Delivery and repair (S16)](schema-delivery-repair-map.md)
- [HR time, attendance and skills (S17)](schema-hr-time-skills-map.md)
- [Point of sale (S18)](schema-pos-map.md)
- [Website commerce (S19)](schema-website-commerce-map.md)
- [Website community and events (S20)](schema-website-community-events-map.md)
- [Vietnam localization (S21)](schema-l10n-vietnam-map.md)
- [European localization (S22)](schema-l10n-europe-map.md)
- [Americas localization (S23)](schema-l10n-americas-map.md)
- [Asia, Middle East, and Africa localization (S24)](schema-l10n-asia-middle-east-africa-map.md)
- [Philippines discount privilege follow-up](schema-l10n-ph-discount-privilege-map.md)
- [Tax schema](schema-tax-map.md)

## Stable rewrite database

The stable rewrite database is a separate PostgreSQL 19 instance for preserving
and inspecting the rewrite migration history. It is not the existing Odoo
database and contains no imported Odoo data. A separate Odoo 20 reference
profile is required for comparisons.

## Local instance

The local instance created for this work uses:

- Container: `odoo-rewrite-stable`
- Database: `odoo_rewrite_stable`
- Address: `127.0.0.1:55432`
- Named volume: `odoo-rewrite-stable-pg19-data`
- Credentials: `~/.config/odoo-rewrite/stable.env`, readable only by its owner

`docker-compose.stable.yml` overrides the normal Compose service so this
instance does not reuse the existing rewrite container, volume or port. Start
or inspect it from the repository root:

```sh
docker compose --project-name odoo-rewrite-stable \
  --env-file "$HOME/.config/odoo-rewrite/stable.env" \
  -f docker-compose.yml -f docker-compose.stable.yml up --detach --wait postgres
docker compose --project-name odoo-rewrite-stable \
  --env-file "$HOME/.config/odoo-rewrite/stable.env" \
  -f docker-compose.yml -f docker-compose.stable.yml ps
```

The credential file supplies `OD_STABLE_DB_USER` and
`OD_STABLE_DB_PASSWORD`. Do not print, copy into Git, or include their values
in comparison reports. The endpoint is bound to localhost, not all interfaces.

## Migration history and safety

At commit `e9f07de`, the database contained all 29 rewrite migrations. Their
stored Prisma checksums matched the corresponding files, and Prisma reported no
schema difference. Treat applied migration files as immutable: do not edit,
squash or replace them without a migration and recovery plan.

Use this database only for the explicitly intended stable workflow. Automated
tests, oracle captures, Prisma shadow databases and reset operations must use
separate disposable databases. Do not run `prisma migrate reset`,
`docker compose down --volumes`, `docker volume rm`, or equivalent destructive
commands against the stable instance. Applying later migrations requires an
explicit review and an appropriate backup and rollback plan.

A named volume survives container recreation; it is **not a backup**. No backup,
restore drill, high-availability setup or production readiness is established.

## Schema that is not ported as a Prisma table

This is the disposition of Odoo schema that the rewrite does not store as a
Prisma model or a CHECK. It is not a claim that the behavior is rejected. A
later service can enforce a rule the database does not.

## Left out on purpose

| Item | Why it is not a table | What to do |
| --- | --- | --- |
| Wizard and `TransientModel` tables | Scratch UI state, not business storage. | Do not create them. |
| `html_editor.converter.test` and `_sub` | Test fixtures. | Do not create them unless a later decision asks for a complete table-name parity set. |
| `hr_employee_category_res_users_rel`, `res_partner_bank_res_users_rel` | The missing-tables report names them. The live capture does not. | Do not invent the columns. Revisit only from a new catalog. |
| Customer `x_` fields, `ir.model` `CREATE TABLE`, analytic-plan fields generated at runtime | The selected design is static-first. | Do not emit a migration per runtime model. A regenerate step would be a separate decision. |
| `@api.constrains`, non-stored compute, non-stored related | No catalog column or constraint. | Enforce in the service that owns the behavior. Do not add a CHECK the Odoo catalog does not have. |
| Selections extended by `selection_add` or built in code | A closed CHECK rejects a value a later addon adds. | Leave the column open. Record the list if it is later verified as closed. |
| CHECK, unique, or exclusion that spans a sidecar and its owner | One constraint cannot span two tables. Prisma cannot declare it. ADR 0006 forbids moving the column onto the owner by default. | Leave it unenforced. A trigger is a separate decision. Do not merge the sidecar to make the constraint fit. |
| Odoo constraint and index names | They were not read from a live catalog. | Keep descriptive names. Do not guess the Odoo name. |
| Exact analytic GIN expression from `analytic.mixin.init()` | It is an ORM search helper over a jsonb path, not a declared field index. | A plain GIN on `account_payment_withholding_line.analytic_distribution` is ported. The regexp expression is not. |
| Tax computation, fiscal-position matching, cash basis, withholding calculation, cron, mail | A table does not implement the method. | `pkg-tax` computes in memory. Do not treat a migration as behavior parity. |
| Renaming older PascalCase tables to Odoo names | Needs a forward migration. It was not requested. | Leave the old names. New tables use `@@map`. |

## Ported instead of left blocked

The tax tables, their join tables, owner foreign keys (`fiscal_position_id` on
sale, purchase, the invoice, the POS order and preset, and the move-line tax
pointers), and localization columns on the tax tables are stored. Localization
columns are sidecars, not columns of `account_tax`. See `schema-tax-map.md`.
