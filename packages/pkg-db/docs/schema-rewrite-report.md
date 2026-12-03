# Schema rewrite report

This report records the schema rewrite on branch `schema-rewrite` (migrations
`20261128390000` to `20261128440000`) and a source scan of all 632 production
addon candidates against the final schema. It states storage coverage only.
A mapped field does not establish import support, authorization, or Odoo
behavior parity; the ledger of differences is [`docs/DIFF.md`](../../../docs/DIFF.md).
No snapshot data is quoted here.

## 1. Summary and verification evidence

- Six migrations rewrite 6 slices (89 `id` columns moved to identity, `timestamp` to `timestamptz`, closed selections to CHECK, foreign-key indexes added and redundant indexes dropped in each slice). The 29 earlier migrations are unchanged (`git diff 792cc02 -- packages/pkg-db/prisma/migrations` is empty for them).
- Scanner run: `python3 scripts/scan-odoo-addons.py --all --production --odoo-old <odoo-old>` returns **632** addons in manifest dependency order (670 manifests minus 36 test-only, the translation-development tool `test_translation_mode`, and the non-installable `iot_drivers`; classification in [community-schema-scope.md](community-schema-scope.md)).
- Scan totals over the 632 addons: 889 model definitions, 2358 extension declarations, 8502 stored fields, of which **646** (7.6%) have a same-named column or a verbatim entry in [`odoo-name-map.json`](odoo-name-map.json) on a Prisma-backed model, and **7856** do not.
- Gate results recorded by the slice steps (`scripts/pkg-db-gate.sh`, throwaway `postgres:19.0` container, each run green): `bun --filter @odoo/pkg-db generate`, `bun fmt --check`, `bun lint`, `bun lint:boundaries`, `bun check`, `prisma migrate deploy`, `prisma migrate diff --from-migrations --to-schema --exit-code` (no drift), `test:integration`, `test`. Identity pilot: `Currency.id` as `GENERATED ALWAYS AS IDENTITY` shows no Prisma 7.10.1 drift on PostgreSQL 19.0.
- PG19 syntax check (this step, `postgres:19.0` Debian build): `ALTER TABLE ... ALTER CONSTRAINT ... ENFORCED` on a `CHECK ... NOT ENFORCED` constraint and `INSERT ... ON CONFLICT (id) DO SELECT RETURNING *` both execute. They are not used in any migration.

## 2. Rewrites per slice

All entries live in [`docs/DIFF.md`](../../../docs/DIFF.md) with Odoo behavior, rewrite behavior, status, and evidence. "Identity" means `GENERATED ALWAYS AS IDENTITY` (Prisma schema stays `BigInt @default(autoincrement())`).

| Slice | Migration | Models and files | Identity | timestamptz | Closed CHECKs | jsonb object CHECKs | Other constraints | Indexes | DIFF.md anchor |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 base core | `20261128390000_modern_base_core` | identity, locale, banking, partners, access_rules, metadata, base_sequences | yes (slices 1-2: 46 ids) | yes (slices 1-2: 92 columns) | Country, Currency, Language, RecordSequence, ModelMetadata, ModelFieldMetadata | none | `Country.code` CHECK validated; `RecordSequenceDateRange` EXCLUDE gist + `date_from <= date_to`; `CurrencyRate` unique already NULLS NOT DISTINCT | FK indexes added on User, Country, CurrencyRate, ClearingLabel, PartnerBankAccount, Company, Partner, ProductCategory, ProductTemplate; 4 redundant dropped (slices 1-2) | [base core](../../../docs/DIFF.md#modern-schema-rewrite-base-core-migration-20261128390000_modern_base_core) |
| 2 technical and product | `20261128400000_modern_technical_product` | technical_metadata, attachments, units, products, product_pricing | yes | yes | ProductTemplate.type, ProductAttribute.create_variant/display_type, ProductPricelistItem.applied_on/base/compute_price | none | `NOT NULL` considered, not applied | see slice 1 | [technical metadata and products](../../../docs/DIFF.md#modern-schema-rewrite-technical-metadata-and-products-migration-20261128400000_modern_technical_product) |
| 3 UI and actions | `20261128410000_modern_ui_actions` | actions, cron, defaults, embedded_actions, filters_exports, menus, views, report_paperformat | 16 tables | yes | Action.binding_type, ActionWindow/Url/Client.target, ActionServer (3 columns), ActionTodo.state, CronJob.interval_type, View.mode, ReportPaperFormat.orientation | Action, ActionReport, EmbeddedAction, Menu, View.arch_db | ADR 0002 facet invariant not applied (cross-table, service-deferred) | 1 dropped, 2 added | [UI and actions](../../../docs/DIFF.md#modern-schema-rewrite-ui-and-actions-migration-20261128410000_modern_ui_actions) |
| 4 mail | `20261128420000_modern_mail` | mail, mail_activity, mail_notification, mail_relations | 8 tables | yes | MailActivityType (4 columns), MailMail.failure_type, MailNotification.notification_status | MailMessageSubtype, MailActivityType | `MailMail.state` and message/notification types stay open | 3 dropped, 5 added | [mail](../../../docs/DIFF.md#modern-schema-rewrite-mail-migration-20261128420000_modern_mail) |
| 5 sales team and UTM | `20261128430000_modern_sales_utm` | sales_team, utm | 8 tables | yes | none (no closed selections) | SalesTeam, CrmTag, UtmCampaign, UtmStage, UtmTag | none | 3 FK indexes added | [sales team and UTM](../../../docs/DIFF.md#modern-schema-rewrite-sales-team-and-utm-migration-20261128430000_modern_sales_utm) |
| 6 stock | `20261128440000_modern_stock` | stock, stock_warehouse, stock_quant, stock_movement | 11 tables | yes | StockLocation.usage, StockWarehouse steps, StockStorageCategory, StockPackageType, StockPickingType (3), StockPicking.move_type, StockMove.procure_method | StockPickingType.name | Quant `NULLS NOT DISTINCT` not applied (Odoo has no quant unique key; marked unknown); float8 dimensions and numeric quantities unchanged | 2 dropped, 24 added | [stock](../../../docs/DIFF.md#modern-schema-rewrite-stock-migration-20261128440000_modern_stock) |

Open selections stay `String` with no CHECK where an addon extends them
(`selection_add` in `odoo-old/addons`) or where the plan keeps state and
priority open (for example `StockPickingType.code`, mail and stock `state`).
A future addon that extends a closed selection must drop that CHECK in its own
migration.

## 3. PostgreSQL 18 and 19 features

Target is PostgreSQL 19 (`postgres:19.0`). Status: adopted (in a migration), evaluated and not adopted, planned (recorded in DIFF.md, not in a migration), or skipped.

| Feature | Version | Status | Reason |
| --- | --- | --- | --- |
| `GENERATED ALWAYS AS IDENTITY` | 10 | Adopted | Pilot shows no Prisma 7.10.1 drift; blocks accidental explicit ids. Tests insert fixed ids with `OVERRIDING SYSTEM VALUE`. |
| `timestamptz(6)` for timestamps | all | Adopted | Odoo stores naive UTC; converted with `AT TIME ZONE 'UTC'`. |
| CHECK added `NOT VALID`, then `VALIDATE CONSTRAINT` after a preflight | 9.4 | Adopted | Fails loudly on bad rows; short lock during add. |
| `NULLS NOT DISTINCT` unique | 15 | Adopted (foundation) / evaluated elsewhere | Used where Odoo SQL treats NULL as equal (`CurrencyRate`). Not added to quants: Odoo has no such key. |
| `EXCLUDE USING gist` with `btree_gist` on date range | 9.2 | Adopted | `RecordSequenceDateRange` overlap rule. Stricter than Odoo (no overlap check there); recorded in DIFF.md. |
| `jsonb_typeof(col) = 'object'` CHECK | 9.4 | Adopted | Translated-field dictionaries on selected columns. |
| CHECK `NOT ENFORCED` (PG18) | 18 | Evaluated, not adopted | `Country.code` must keep enforcing new rows; no rule needs documentation without enforcement. |
| `WITHOUT OVERLAPS` temporal keys (PG18) | 18 | Evaluated, not adopted | Needs one range column; `RecordSequenceDateRange` has two date columns and `CurrencyRate` a single point date. |
| `ALTER TABLE ... ALTER CONSTRAINT ... [NOT] ENFORCED` for CHECK | 19 | Planned | Would let a migration stage a constraint as `NOT ENFORCED`, backfill, then enforce. Parses on `postgres:19.0`. Not in a migration. |
| `INSERT ... ON CONFLICT ... DO SELECT` | 19 | Planned | Would return the existing row on conflict without a no-op update, for get-or-create paths such as external ids. Parses on `postgres:19.0`. Prisma 7.10.1 cannot emit it; would need raw SQL. |
| Virtual generated columns (PG18) | 18 | Skipped | Not evaluated against Prisma 7.10.1 drift. Odoo computed stored fields are written by service code, and a virtual column is not stored. |
| `uuidv7()` (PG18) | 18 | Skipped | All 89 ids are `BigInt`; Odoo import keeps integer ids. |
| `MERGE` (`RETURNING` since 17) | 15 | Skipped | No write path exists yet to justify it. |
| SQL/JSON (`JSON_TABLE`, `JSON_QUERY`) | 17 | Skipped | No query needs it; JSON fields are stored whole. |

"Skipped" means no use case in the current schema, not a rejection of the feature. The PG19 entries are in the DIFF.md section "Planned PostgreSQL 19 syntax".

## 4. Addon coverage (632 production addons)

Method and limits:

- Source: `scripts/scan-odoo-addons.py --all --production`, Python `ast` over `odoo-old/addons/<name>/models/*.py` (and `odoo-old/odoo/addons/base`). Rows follow manifest dependency order.
- "Models" is `definitions/extensions` declared by that addon. A model name can be extended by many addons.
- "Stored fields" excludes non-stored computed and related fields and one2many. Many2many relation tables are not in the field count.
- "Mapped" means the field belongs to an Odoo model that has a Prisma model in [`odoo-name-map.json`](odoo-name-map.json) and its name is in that map, equals a column name, or is `create_date`/`write_date` (`created_at`/`updated_at`). This is a name match, not a check of type, constraint or behavior. Models mapped by several addons are counted for every addon that declares fields on them.
- "Constraints on backed / unbacked models" counts `_sql_constraints`, `models.Constraint`, `UniqueIndex` and `Index` declarations by whether the declaring model has a Prisma model. Individual constraints are **not** verified one by one; treat the first number as an upper bound on mapped constraints.
- Status: `partial` has some mapped fields; `unmapped` has stored fields and none mapped; `no stored fields` declares models but no stored fields; `no models` has no model files (data, views, or assets only).
- Families are a name-based grouping made for this table. Counts differ from [community-schema-scope.md](community-schema-scope.md) because that document's per-addon lists are not in the repository.

Totals by family:

| Family | Addons (this table) | Addons (scope doc) | Definitions | Extensions | Stored fields | Mapped | Unmapped | Constraints on backed models | Constraints on unbacked models |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Foundation | 38 | 30 | 176 | 97 | 880 | 226 | 654 | 24 | 46 |
| Communication platform | 25 | 31 | 104 | 93 | 677 | 109 | 568 | 13 | 57 |
| Product catalog | 6 | 8 | 20 | 24 | 177 | 114 | 63 | 8 | 0 |
| Accounting and analytic | 25 | 16 | 84 | 102 | 854 | 0 | 854 | 1 | 46 |
| Payment and delivery integrations | 55 | 27 | 10 | 142 | 355 | 0 | 355 | 0 | 6 |
| Other platform and integrations | 15 | 34 | 58 | 44 | 381 | 4 | 377 | 0 | 4 |
| People, projects and operations | 73 | 45 | 93 | 311 | 1313 | 3 | 1310 | 2 | 70 |
| Sales, CRM and point of sale | 40 | 91 | 46 | 158 | 498 | 11 | 487 | 3 | 32 |
| Website, marketing and events | 79 | 79 | 147 | 290 | 1198 | 20 | 1178 | 10 | 40 |
| Localization | 237 | 237 | 94 | 840 | 1278 | 0 | 1278 | 0 | 38 |
| Inventory, procurement and manufacturing | 39 | 34 | 57 | 257 | 891 | 159 | 732 | 14 | 17 |
| **Total** | 632 | 632 | 889 | 2358 | 8502 | 646 | 7856 | 75 | 356 |

Status counts: unmapped: 377, no stored fields: 176, no models: 51, partial: 24, fully mapped fields (behavior not verified): 4.

| # | Addon | Family | Depends | Models (def/ext) | Stored fields | Mapped | Unmapped | Constraints (backed) | Constraints (unbacked) | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | base | Foundation | - | 116/2 | 582 | 221 | 361 | 24 | 27 | partial |
| 2 | web | Foundation | base | 2/14 | 10 | 0 | 10 | 0 | 1 | unmapped |
| 3 | base_setup | Foundation | base, web | 1/3 | 18 | 0 | 18 | 0 | 0 | unmapped |
| 4 | onboarding | Foundation | web | 4/0 | 23 | 0 | 23 | 0 | 3 | unmapped |
| 5 | bus | Foundation | base, web | 8/3 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 6 | web_tour | Foundation | web | 2/2 | 13 | 0 | 13 | 0 | 1 | unmapped |
| 7 | html_editor | Foundation | base, bus, web | 15/7 | 14 | 0 | 14 | 0 | 0 | unmapped |
| 8 | mail | Communication platform | base, base_setup, bus, web_tour, html_editor | 49/16 | 341 | 103 | 238 | 13 | 24 | partial |
| 9 | uom | Product catalog | base | 1/1 | 7 | 6 | 1 | 1 | 0 | partial |
| 10 | product | Product catalog | base, mail, uom | 19/8 | 151 | 108 | 43 | 7 | 0 | partial |
| 11 | analytic | Accounting and analytic | base, mail, uom | 7/3 | 37 | 0 | 37 | 0 | 0 | unmapped |
| 12 | auth_signup | Foundation | base_setup, mail, web | 0/4 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 13 | base_address_extended | Foundation | web | 1/2 | 9 | 0 | 9 | 0 | 0 | unmapped |
| 14 | http_routing | Foundation | web | 0/3 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 15 | portal | Foundation | auth_signup, base_address_extended, html_editor, http_routing, mail, web | 2/9 | 12 | 0 | 12 | 0 | 0 | unmapped |
| 16 | resource | Foundation | base, web | 5/2 | 47 | 0 | 47 | 0 | 5 | unmapped |
| 17 | digest | Foundation | mail, portal, resource | 2/2 | 13 | 0 | 13 | 0 | 0 | unmapped |
| 18 | account | Accounting and analytic | base_setup, onboarding, product, analytic, portal, digest | 39/34 | 579 | 0 | 579 | 0 | 36 | unmapped |
| 19 | account_check_printing | Accounting and analytic | account | 0/5 | 12 | 0 | 12 | 0 | 0 | unmapped |
| 20 | account_debit_note | Accounting and analytic | account | 0/2 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 21 | account_edi | Accounting and analytic | account | 2/5 | 9 | 0 | 9 | 0 | 2 | unmapped |
| 22 | certificate | Accounting and analytic | base_setup | 2/0 | 23 | 0 | 23 | 0 | 0 | unmapped |
| 23 | account_edi_proxy_client | Accounting and analytic | account, certificate | 1/1 | 10 | 0 | 10 | 0 | 2 | unmapped |
| 24 | account_edi_ubl_cii | Accounting and analytic | account | 15/7 | 9 | 0 | 9 | 1 | 0 | unmapped |
| 25 | fleet | Accounting and analytic | base, mail | 11/3 | 121 | 0 | 121 | 0 | 5 | unmapped |
| 26 | account_fleet | Accounting and analytic | fleet, account | 0/6 | 5 | 0 | 5 | 0 | 0 | unmapped |
| 27 | payment | Payment and delivery integrations | onboarding, portal | 5/6 | 76 | 0 | 76 | 0 | 2 | unmapped |
| 28 | account_payment | Accounting and analytic | account, payment | 0/7 | 5 | 0 | 5 | 0 | 0 | unmapped |
| 29 | payment_custom | Payment and delivery integrations | payment | 0/2 | 4 | 0 | 4 | 0 | 1 | unmapped |
| 30 | account_payment_custom | Accounting and analytic | account_payment, payment_custom | 0/4 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 31 | account_payment_interco | Accounting and analytic | account_payment | 0/3 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 32 | account_peppol | Accounting and analytic | account_edi_proxy_client, account_edi_ubl_cii | 2/9 | 24 | 0 | 24 | 0 | 0 | unmapped |
| 33 | account_qr_code_emv | Accounting and analytic | account | 0/1 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 34 | account_qr_code_sepa | Accounting and analytic | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 35 | account_tax_python | Accounting and analytic | account | 0/1 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 36 | account_test | Accounting and analytic | account | 1/0 | 5 | 0 | 5 | 0 | 0 | unmapped |
| 37 | account_update_tax_tags | Accounting and analytic | account | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 38 | api_doc | Foundation | web | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 39 | attachment_indexation | Foundation | web | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 40 | auth_ldap | Foundation | base, base_setup | 1/3 | 11 | 0 | 11 | 0 | 0 | unmapped |
| 41 | auth_oauth | Foundation | base, web, base_setup, auth_signup | 1/3 | 17 | 0 | 17 | 0 | 1 | unmapped |
| 42 | auth_passkey | Foundation | base_setup, web | 2/2 | 6 | 0 | 6 | 0 | 1 | unmapped |
| 43 | auth_passkey_portal | Foundation | auth_passkey, portal | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 44 | auth_password_policy | Foundation | base_setup, web | 0/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 45 | auth_password_policy_portal | Foundation | auth_password_policy, portal | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 46 | auth_password_policy_signup | Foundation | auth_password_policy, auth_signup | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 47 | auth_totp | Foundation | web | 2/2 | 4 | 0 | 4 | 0 | 1 | unmapped |
| 48 | auth_totp_mail | Foundation | auth_totp, mail | 0/4 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 49 | auth_timeout | Foundation | auth_totp, auth_totp_mail, auth_passkey, bus | 0/5 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 50 | auth_totp_portal | Foundation | portal, auth_totp | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 51 | barcodes | Other platform and integrations | web | 2/2 | 10 | 0 | 10 | 0 | 0 | unmapped |
| 52 | barcodes_gs1_nomenclature | Other platform and integrations | barcodes, uom | 0/3 | 7 | 0 | 7 | 0 | 0 | unmapped |
| 53 | iap | Communication platform | web, base_setup | 4/1 | 18 | 0 | 18 | 0 | 2 | unmapped |
| 54 | iap_mail | Communication platform | iap, mail | 1/0 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 55 | phone_validation | Communication platform | base, mail | 3/4 | 3 | 0 | 3 | 0 | 1 | unmapped |
| 56 | sms | Communication platform | base, iap_mail, mail, phone_validation | 3/9 | 25 | 4 | 21 | 0 | 2 | partial |
| 57 | base_automation | Foundation | base, digest, resource, mail, sms | 1/2 | 20 | 1 | 19 | 0 | 0 | partial |
| 58 | base_geolocalize | Foundation | base_setup | 2/2 | 6 | 0 | 6 | 0 | 0 | unmapped |
| 59 | base_import | Foundation | web | 2/2 | 7 | 0 | 7 | 0 | 0 | unmapped |
| 60 | base_import_module | Foundation | web | 1/3 | 8 | 0 | 8 | 0 | 0 | unmapped |
| 61 | base_install_request | Foundation | mail | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 62 | base_report_paper_muncher | Foundation | base_setup | 0/1 | 1 | 1 | 0 | 0 | 0 | fully mapped fields (behavior not verified) |
| 63 | base_report_wkhtmltox | Foundation | - | 0/1 | 1 | 1 | 0 | 0 | 0 | fully mapped fields (behavior not verified) |
| 64 | base_sparse_field | Foundation | base | 1/2 | 9 | 0 | 9 | 0 | 0 | unmapped |
| 65 | spreadsheet | Other platform and integrations | bus, web, portal | 1/5 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 66 | spreadsheet_dashboard | Other platform and integrations | spreadsheet | 4/0 | 17 | 0 | 17 | 0 | 0 | unmapped |
| 67 | board | People, projects and operations | spreadsheet_dashboard | 1/0 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 68 | calendar | Communication platform | base, mail | 9/8 | 80 | 1 | 79 | 0 | 7 | partial |
| 69 | calendar_sms | Communication platform | calendar, sms | 0/3 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 70 | cloud_storage | Other platform and integrations | base_setup, mail | 0/4 | 5 | 0 | 5 | 0 | 0 | unmapped |
| 71 | cloud_storage_azure | Other platform and integrations | cloud_storage | 0/2 | 7 | 0 | 7 | 0 | 0 | unmapped |
| 72 | cloud_storage_google | Other platform and integrations | cloud_storage | 0/2 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 73 | cloud_storage_migration | Other platform and integrations | cloud_storage | 1/2 | 10 | 0 | 10 | 0 | 0 | unmapped |
| 74 | web_hierarchy | Foundation | web | 0/3 | 2 | 2 | 0 | 0 | 0 | fully mapped fields (behavior not verified) |
| 75 | contacts | People, projects and operations | base_address_extended, mail, web_hierarchy | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 76 | sales_team | Sales, CRM and point of sale | base, mail | 3/1 | 12 | 11 | 1 | 1 | 0 | partial |
| 77 | utm | Website, marketing and events | base, web | 6/1 | 18 | 14 | 4 | 4 | 0 | partial |
| 78 | crm | Sales, CRM and point of sale | base_setup, base_install_request, sales_team, mail, calendar, resource, utm, web_tour, contacts, digest, phone_validation | 7/11 | 101 | 0 | 101 | 0 | 5 | unmapped |
| 79 | iap_crm | Sales, CRM and point of sale | crm, iap_mail | 0/1 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 80 | crm_iap_enrich | Sales, CRM and point of sale | iap_crm, iap_mail | 0/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 81 | crm_iap_mine | Sales, CRM and point of sale | iap_crm, iap_mail | 6/1 | 24 | 0 | 24 | 0 | 4 | unmapped |
| 82 | im_livechat | Communication platform | mail, digest, utm, phone_validation | 9/13 | 71 | 0 | 71 | 0 | 16 | unmapped |
| 83 | crm_livechat | Sales, CRM and point of sale | crm, im_livechat | 0/5 | 4 | 0 | 4 | 0 | 1 | unmapped |
| 84 | mail_plugin | Communication platform | digest, web, contacts | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 85 | crm_mail_plugin | Sales, CRM and point of sale | crm, mail_plugin | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 86 | sale | Sales, CRM and point of sale | sales_team, account_payment, utm | 3/18 | 120 | 0 | 120 | 1 | 6 | unmapped |
| 87 | sale_management | Sales, CRM and point of sale | sale, digest | 2/4 | 32 | 0 | 32 | 1 | 3 | unmapped |
| 88 | sale_service | Sales, CRM and point of sale | sale_management | 0/1 | 1 | 0 | 1 | 0 | 1 | unmapped |
| 89 | rating | Communication platform | mail | 3/2 | 20 | 0 | 20 | 0 | 3 | unmapped |
| 90 | portal_rating | Communication platform | portal, rating | 0/3 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 91 | project | People, projects and operations | analytic, base_setup, mail, portal_rating, resource, web, web_tour, digest | 11/11 | 114 | 0 | 114 | 2 | 7 | unmapped |
| 92 | project_account | People, projects and operations | account, project | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 93 | sale_project | People, projects and operations | sale_management, sale_service, project_account | 0/12 | 20 | 1 | 19 | 0 | 0 | partial |
| 94 | crm_sale_project | People, projects and operations | sale_project, crm | 0/3 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 95 | crm_sms | Sales, CRM and point of sale | crm, sms | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 96 | data_recycle | People, projects and operations | mail | 2/0 | 20 | 0 | 20 | 0 | 1 | unmapped |
| 97 | delivery | Payment and delivery integrations | sale, payment_custom | 4/8 | 39 | 0 | 39 | 0 | 3 | unmapped |
| 98 | event | Website, marketing and events | barcodes, base_setup, digest, mail, phone_validation, portal, utm | 16/4 | 136 | 0 | 136 | 0 | 3 | unmapped |
| 99 | event_booth | Website, marketing and events | event | 3/2 | 14 | 0 | 14 | 0 | 0 | unmapped |
| 100 | event_product | Website, marketing and events | event, product, account | 0/6 | 5 | 1 | 4 | 0 | 0 | partial |
| 101 | event_sale | Website, marketing and events | event_product, sale_management | 0/6 | 9 | 0 | 9 | 0 | 0 | unmapped |
| 102 | event_booth_sale | Website, marketing and events | event_booth, event_sale | 1/8 | 15 | 1 | 14 | 0 | 1 | partial |
| 103 | event_crm | Website, marketing and events | event, crm | 2/4 | 14 | 0 | 14 | 0 | 1 | unmapped |
| 104 | event_crm_sale | Website, marketing and events | event_crm, event_sale | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 105 | event_sms | Website, marketing and events | event, sms | 0/4 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 106 | maintenance | People, projects and operations | mail | 6/1 | 64 | 0 | 64 | 0 | 1 | unmapped |
| 107 | fleet_maintenance | People, projects and operations | fleet, maintenance | 0/2 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 108 | gamification | People, projects and operations | mail | 8/1 | 84 | 0 | 84 | 0 | 1 | unmapped |
| 109 | sale_crm | Sales, CRM and point of sale | sale, crm | 0/3 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 110 | gamification_sale_crm | People, projects and operations | gamification, sale_crm | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 111 | google_account | Communication platform | base_setup | 1/0 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 112 | google_address_autocomplete | Website, marketing and events | web | 0/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 113 | google_calendar | Communication platform | google_account, calendar | 5/6 | 23 | 0 | 23 | 0 | 0 | unmapped |
| 114 | google_gmail | Communication platform | mail | 3/2 | 9 | 0 | 9 | 0 | 0 | unmapped |
| 115 | google_recaptcha | Website, marketing and events | base_setup | 0/2 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 116 | resource_mail | Other platform and integrations | resource, mail | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 117 | hr | People, projects and operations | auth_signup, base_setup, digest, phone_validation, resource_mail, web_hierarchy | 12/16 | 243 | 1 | 242 | 0 | 9 | partial |
| 118 | hr_address_extended | People, projects and operations | hr, base_address_extended | 0/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 119 | hr_work_entry | People, projects and operations | hr | 4/7 | 48 | 0 | 48 | 0 | 5 | unmapped |
| 120 | hr_attendance | People, projects and operations | hr, hr_work_entry, barcodes, base_geolocalize | 2/10 | 49 | 0 | 49 | 0 | 1 | unmapped |
| 121 | hr_calendar | People, projects and operations | hr, calendar | 0/3 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 122 | hr_calendar_google | People, projects and operations | hr_calendar, google_calendar | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 123 | hr_expense | People, projects and operations | account, web_tour, hr | 2/18 | 45 | 0 | 45 | 0 | 0 | unmapped |
| 124 | hr_fleet | People, projects and operations | hr, fleet | 0/9 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 125 | hr_gamification | People, projects and operations | gamification, hr | 0/5 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 126 | hr_holidays | People, projects and operations | hr_work_entry, hr_calendar, resource | 7/19 | 131 | 0 | 131 | 0 | 11 | unmapped |
| 127 | hr_holidays_attendance | People, projects and operations | hr_attendance, hr_holidays | 0/10 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 128 | hr_livechat | People, projects and operations | hr, im_livechat | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 129 | hr_maintenance | People, projects and operations | hr, maintenance | 0/6 | 6 | 0 | 6 | 0 | 0 | unmapped |
| 130 | hr_presence | People, projects and operations | hr, hr_holidays, sms | 0/6 | 10 | 0 | 10 | 0 | 0 | unmapped |
| 131 | hr_recruitment | People, projects and operations | hr, calendar, utm, attachment_indexation, web_tour, digest | 10/14 | 95 | 0 | 95 | 0 | 5 | unmapped |
| 132 | hr_skills | People, projects and operations | hr | 8/4 | 37 | 0 | 37 | 0 | 2 | unmapped |
| 133 | hr_recruitment_skills | People, projects and operations | hr_skills, hr_recruitment | 1/2 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 134 | hr_recruitment_sms | People, projects and operations | hr_recruitment, sms | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 135 | survey | People, projects and operations | auth_signup, http_routing, mail, web_tour, gamification, digest | 5/6 | 123 | 0 | 123 | 0 | 21 | unmapped |
| 136 | hr_recruitment_survey | People, projects and operations | survey, hr_recruitment | 0/4 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 137 | hr_skills_event | People, projects and operations | hr_skills, event | 0/2 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 138 | social_media | People, projects and operations | base | 0/1 | 8 | 0 | 8 | 0 | 0 | unmapped |
| 139 | html_builder | Website, marketing and events | html_editor | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 140 | website | Website, marketing and events | digest, web, html_editor, http_routing, portal, social_media, auth_signup, mail, google_recaptcha, utm, html_builder | 35/28 | 187 | 0 | 187 | 0 | 3 | unmapped |
| 141 | website_mail | Website, marketing and events | website, mail | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 142 | website_partner | Website, marketing and events | website | 1/1 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 143 | website_profile | People, projects and operations | html_editor, website_partner, gamification | 1/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 144 | website_slides | Website, marketing and events | portal_rating, website, website_mail, website_profile, digest | 11/13 | 120 | 0 | 120 | 0 | 9 | unmapped |
| 145 | hr_skills_slides | People, projects and operations | hr_skills, website_slides | 0/5 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 146 | hr_skills_survey | People, projects and operations | hr_skills, survey | 0/3 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 147 | hr_timesheet | People, projects and operations | hr, analytic, project, uom | 1/15 | 35 | 0 | 35 | 0 | 0 | unmapped |
| 148 | hr_timesheet_attendance | People, projects and operations | hr_timesheet, hr_attendance | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 149 | iot_webserial | Other platform and integrations | web | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 150 | l10n_fr | Localization | base | 0/2 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 151 | l10n_fr_account | Localization | account, account_edi_ubl_cii, l10n_fr | 0/13 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 152 | l10n_be | Localization | account, account_edi_ubl_cii | 0/7 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 153 | l10n_din5008 | Localization | account | 0/4 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 154 | l10n_de | Localization | l10n_din5008, account, account_edi_ubl_cii | 0/10 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 155 | l10n_nl | Localization | account, account_edi_ubl_cii | 0/5 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 156 | l10n_au | Localization | account | 0/4 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 157 | l10n_account_withholding_tax | Localization | account | 2/6 | 24 | 0 | 24 | 0 | 0 | unmapped |
| 158 | point_of_sale | Other platform and integrations | resource, product, account, barcodes_gs1_nomenclature, html_editor, digest, phone_validation, google_address_autocomplete, base_report_wkhtmltox, iot_webserial | 47/11 | 288 | 1 | 287 | 0 | 4 | partial |
| 159 | l10n_account_withholding_tax_pos | Localization | l10n_account_withholding_tax, point_of_sale | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 160 | l10n_gcc_invoice | Localization | account | 0/5 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 161 | l10n_ae | Localization | account, l10n_gcc_invoice | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 162 | l10n_gcc_pos | Localization | point_of_sale, l10n_gcc_invoice | 0/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 163 | l10n_ae_pos | Localization | l10n_gcc_pos, l10n_ae | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 164 | l10n_ae_ubl_pint | Localization | account_edi_ubl_cii, account_peppol, l10n_ae | 2/10 | 24 | 0 | 24 | 0 | 1 | unmapped |
| 165 | l10n_anz_ubl_pint | Localization | account_edi_ubl_cii | 1/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 166 | l10n_latam_invoice_document | Localization | account, account_debit_note | 1/5 | 11 | 0 | 11 | 0 | 2 | unmapped |
| 167 | l10n_ar | Localization | l10n_latam_invoice_document, account | 2/18 | 32 | 0 | 32 | 0 | 4 | unmapped |
| 168 | l10n_ar_pos | Localization | l10n_ar, point_of_sale | 1/3 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 169 | stock | Inventory, procurement and manufacturing | product, barcodes_gs1_nomenclature, digest | 22/12 | 360 | 154 | 206 | 14 | 5 | partial |
| 170 | stock_account | Inventory, procurement and manufacturing | stock, account | 1/17 | 34 | 0 | 34 | 0 | 0 | unmapped |
| 171 | l10n_ar_stock | Localization | l10n_ar, stock_account | 0/3 | 9 | 0 | 9 | 0 | 0 | unmapped |
| 172 | website_payment | Payment and delivery integrations | website, account_payment, portal | 0/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 173 | website_sale | Website, marketing and events | website, sale, website_payment, website_mail, portal_rating, digest, delivery, html_builder | 17/25 | 156 | 2 | 154 | 6 | 2 | partial |
| 174 | l10n_ar_website_sale | Localization | website_sale, l10n_ar | 0/3 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 175 | l10n_latam_check | Localization | account | 1/6 | 12 | 0 | 12 | 0 | 1 | unmapped |
| 176 | l10n_ar_withholding | Localization | l10n_ar, l10n_latam_check, l10n_account_withholding_tax | 3/6 | 16 | 0 | 16 | 0 | 0 | unmapped |
| 177 | l10n_at | Localization | account, account_edi_ubl_cii, l10n_din5008 | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 178 | l10n_bd | Localization | account, l10n_account_withholding_tax | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 179 | l10n_be_pos | Localization | point_of_sale, l10n_be, account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 180 | pos_restaurant | Sales, CRM and point of sale | point_of_sale | 4/8 | 29 | 0 | 29 | 0 | 1 | unmapped |
| 181 | l10n_be_pos_restaurant | Localization | pos_restaurant, l10n_be | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 182 | pos_sale | Sales, CRM and point of sale | point_of_sale, sale_management | 2/10 | 9 | 0 | 9 | 0 | 0 | unmapped |
| 183 | l10n_be_pos_sale | Localization | pos_sale, l10n_be | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 184 | l10n_syscohada | Localization | account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 185 | l10n_bf | Localization | l10n_syscohada, account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 186 | l10n_bg | Localization | account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 187 | l10n_bg_ledger | Localization | l10n_bg | 0/2 | 5 | 0 | 5 | 0 | 0 | unmapped |
| 188 | l10n_bh | Localization | account, l10n_gcc_invoice | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 189 | l10n_bh_pos | Localization | l10n_gcc_pos, l10n_bh | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 190 | l10n_bj | Localization | l10n_syscohada, account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 191 | l10n_bo | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 192 | l10n_br | Localization | account, account_qr_code_emv, l10n_latam_invoice_document | 1/10 | 13 | 0 | 13 | 0 | 2 | unmapped |
| 193 | l10n_br_sales | Localization | l10n_br, sale | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 194 | l10n_br_website_sale | Localization | l10n_br, website_sale | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 195 | l10n_ca | Localization | account | 0/5 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 196 | l10n_cd | Localization | l10n_syscohada, account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 197 | l10n_cf | Localization | l10n_syscohada, account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 198 | l10n_cg | Localization | l10n_syscohada, account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 199 | l10n_ch | Localization | account, account_edi_ubl_cii, l10n_din5008 | 0/7 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 200 | l10n_ch_pos | Localization | l10n_ch, point_of_sale | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 201 | l10n_ci | Localization | l10n_syscohada, account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 202 | l10n_cl | Localization | contacts, l10n_latam_invoice_document, uom, account | 0/10 | 11 | 0 | 11 | 0 | 0 | unmapped |
| 203 | l10n_cm | Localization | l10n_syscohada, account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 204 | l10n_cn | Localization | base, account | 1/7 | 20 | 0 | 20 | 0 | 0 | unmapped |
| 205 | l10n_co | Localization | account_debit_note, account | 0/2 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 206 | l10n_co_pos | Localization | l10n_co, point_of_sale | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 207 | l10n_cr | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 208 | l10n_cy | Localization | account, account_edi_ubl_cii | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 209 | l10n_cz | Localization | account, account_edi_ubl_cii | 1/5 | 9 | 0 | 9 | 0 | 1 | unmapped |
| 210 | l10n_din5008_expense | Localization | l10n_din5008, hr_expense | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 211 | purchase | Inventory, procurement and manufacturing | account | 3/14 | 104 | 0 | 104 | 0 | 2 | unmapped |
| 212 | l10n_din5008_purchase | Localization | l10n_din5008, purchase | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 213 | sale_stock | Inventory, procurement and manufacturing | sale, stock_account | 1/15 | 18 | 0 | 18 | 0 | 0 | unmapped |
| 214 | repair | Inventory, procurement and manufacturing | sale_stock, sale_management | 4/12 | 49 | 2 | 47 | 0 | 1 | partial |
| 215 | l10n_din5008_repair | Localization | l10n_din5008, repair | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 216 | l10n_din5008_sale | Localization | l10n_din5008, sale | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 217 | l10n_din5008_stock | Localization | l10n_din5008, stock | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 218 | l10n_dk | Localization | account, account_edi_proxy_client, account_edi_ubl_cii | 3/8 | 19 | 0 | 19 | 0 | 0 | unmapped |
| 219 | l10n_dk_fik | Localization | l10n_dk | 0/2 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 220 | l10n_do | Localization | account, l10n_latam_invoice_document | 0/4 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 221 | l10n_dz | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 222 | l10n_ec | Localization | base, account_debit_note, l10n_latam_invoice_document, account | 1/8 | 14 | 0 | 14 | 0 | 0 | unmapped |
| 223 | l10n_ec_sale | Localization | l10n_ec, sale | 0/2 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 224 | l10n_ee | Localization | account, account_edi_ubl_cii | 0/3 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 225 | l10n_eg | Localization | account, l10n_account_withholding_tax | 0/4 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 226 | l10n_eg_edi_eta | Localization | l10n_eg | 4/11 | 30 | 0 | 30 | 0 | 1 | unmapped |
| 227 | l10n_eg_edi_pos | Localization | point_of_sale, l10n_eg_edi_eta | 0/4 | 15 | 0 | 15 | 0 | 0 | unmapped |
| 228 | l10n_es | Localization | account, account_edi_ubl_cii | 0/11 | 13 | 0 | 13 | 0 | 0 | unmapped |
| 229 | l10n_es_edi_facturae | Localization | certificate, l10n_es | 1/8 | 16 | 0 | 16 | 0 | 0 | unmapped |
| 230 | l10n_es_edi_sii | Localization | certificate, l10n_es | 1/7 | 10 | 0 | 10 | 0 | 1 | unmapped |
| 231 | l10n_es_edi_tbai | Localization | l10n_es, certificate | 1/7 | 17 | 0 | 17 | 0 | 0 | unmapped |
| 232 | l10n_es_edi_tbai_pos | Localization | l10n_es_edi_tbai, point_of_sale | 0/3 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 233 | l10n_es_edi_verifactu | Localization | l10n_es, certificate | 2/8 | 18 | 0 | 18 | 0 | 1 | unmapped |
| 234 | l10n_es_edi_verifactu_pos | Localization | l10n_es_edi_verifactu, point_of_sale | 0/5 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 235 | l10n_es_pos | Localization | point_of_sale, l10n_es | 0/5 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 236 | l10n_es_stock | Localization | l10n_es, stock | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 237 | l10n_es_stock_batch | Localization | l10n_es_stock | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 238 | l10n_es_website_sale | Localization | l10n_es, website_sale | 0/5 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 239 | l10n_es_website_sale_id_type | Localization | l10n_es_website_sale | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 240 | l10n_et | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 241 | l10n_eu_account_vies | Localization | account | 0/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 242 | l10n_eu_oss | Localization | account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 243 | l10n_fi | Localization | account, account_edi_ubl_cii | 0/3 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 244 | l10n_fi_sale | Localization | l10n_fi, sale | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 245 | l10n_fr_facturx_chorus_pro | Localization | account, account_edi_ubl_cii, l10n_fr_account | 0/2 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 246 | l10n_fr_hr_holidays | Localization | hr_holidays | 0/4 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 247 | l10n_fr_payment | Localization | l10n_fr, payment | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 248 | l10n_fr_pdp | Localization | l10n_fr_account, account_peppol, iap | 3/14 | 41 | 0 | 41 | 0 | 1 | unmapped |
| 249 | l10n_fr_pdp_penalty_rate | Localization | l10n_fr_pdp | 1/4 | 5 | 0 | 5 | 0 | 1 | unmapped |
| 250 | l10n_fr_pdp_pos | Localization | l10n_fr_pdp, point_of_sale | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 251 | l10n_fr_pos_cert | Localization | l10n_fr_account, point_of_sale | 1/6 | 16 | 0 | 16 | 0 | 0 | unmapped |
| 252 | l10n_ga | Localization | l10n_syscohada, account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 253 | l10n_gcc_invoice_stock_account | Localization | l10n_gcc_invoice, stock_account | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 254 | l10n_ge | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 255 | l10n_gf | Localization | l10n_fr_account, account | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 256 | l10n_gn | Localization | l10n_syscohada, account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 257 | l10n_gp | Localization | l10n_fr_account, account | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 258 | l10n_gq | Localization | l10n_syscohada, account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 259 | l10n_gr | Localization | account, account_edi_ubl_cii | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 260 | l10n_gr_edi | Localization | account_edi_ubl_cii, l10n_gr | 3/9 | 40 | 0 | 40 | 0 | 0 | unmapped |
| 261 | l10n_gr_edi_delivery_note | Localization | l10n_gr_edi, stock, sale, sale_stock | 0/4 | 17 | 0 | 17 | 0 | 0 | unmapped |
| 262 | l10n_gr_edi_e_invoo | Localization | account_edi_proxy_client, l10n_gr_edi | 0/5 | 10 | 0 | 10 | 0 | 1 | unmapped |
| 263 | l10n_gr_edi_e_invoo_bridge | Localization | l10n_gr_edi, l10n_gr_edi_e_invoo | 0/4 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 264 | l10n_gt | Localization | account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 265 | l10n_gw | Localization | l10n_syscohada, account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 266 | l10n_hk | Localization | account_qr_code_emv, account | 0/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 267 | l10n_hn | Localization | base, account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 268 | l10n_hr | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 269 | l10n_hr_edi | Localization | l10n_hr, account_edi_ubl_cii | 4/11 | 44 | 0 | 44 | 0 | 0 | unmapped |
| 270 | l10n_hr_kuna | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 271 | l10n_hu | Localization | account | 0/3 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 272 | l10n_hu_edi | Localization | account_debit_note, l10n_hu | 0/9 | 20 | 0 | 20 | 0 | 0 | unmapped |
| 273 | l10n_id | Localization | account | 1/3 | 10 | 0 | 10 | 0 | 0 | unmapped |
| 274 | l10n_id_efaktur_coretax | Localization | l10n_id | 3/5 | 21 | 0 | 21 | 0 | 0 | unmapped |
| 275 | l10n_id_pos | Localization | l10n_id, point_of_sale | 0/3 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 276 | link_tracker | Website, marketing and events | utm, mail | 3/2 | 13 | 0 | 13 | 0 | 1 | unmapped |
| 277 | pos_self_order | Sales, CRM and point of sale | pos_restaurant, http_routing, link_tracker, google_address_autocomplete, base_geolocalize | 3/20 | 37 | 0 | 37 | 0 | 0 | unmapped |
| 278 | l10n_id_pos_self_order_qris | Localization | pos_self_order, l10n_id_pos | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 279 | l10n_ie | Localization | account, account_edi_ubl_cii | 0/3 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 280 | l10n_il | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 281 | l10n_in | Localization | account_tax_python, account_debit_note, account, l10n_account_withholding_tax, iap | 2/16 | 52 | 0 | 52 | 0 | 2 | unmapped |
| 282 | purchase_stock | Inventory, procurement and manufacturing | stock_account, purchase | 0/18 | 23 | 0 | 23 | 0 | 0 | unmapped |
| 283 | stock_landed_costs | Inventory, procurement and manufacturing | stock_account, purchase_stock | 3/7 | 31 | 0 | 31 | 0 | 0 | unmapped |
| 284 | l10n_in_boe | Localization | l10n_in, stock_landed_costs | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 285 | l10n_in_edi | Localization | l10n_in | 0/8 | 10 | 0 | 10 | 0 | 0 | unmapped |
| 286 | l10n_in_ewaybill | Localization | l10n_in | 2/4 | 33 | 0 | 33 | 0 | 0 | unmapped |
| 287 | l10n_in_ewaybill_irn | Localization | l10n_in_ewaybill, l10n_in_edi | 0/1 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 288 | l10n_in_stock | Localization | l10n_in, stock, stock_account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 289 | l10n_in_ewaybill_stock | Localization | l10n_in_stock, l10n_in_ewaybill | 0/3 | 5 | 0 | 5 | 0 | 0 | unmapped |
| 290 | l10n_in_hr_holidays | Localization | hr_holidays | 1/3 | 7 | 0 | 7 | 0 | 0 | unmapped |
| 291 | l10n_in_pos | Localization | l10n_in, point_of_sale | 0/13 | 2 | 0 | 2 | 0 | 1 | unmapped |
| 292 | l10n_in_purchase_stock | Localization | l10n_in_stock, purchase_stock | 0/3 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 293 | l10n_in_sale | Localization | l10n_in, sale | 0/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 294 | l10n_in_sale_stock | Localization | l10n_in_sale, l10n_in_stock, sale_stock | 0/3 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 295 | l10n_iq | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 296 | l10n_it | Localization | account, account_edi_ubl_cii | 0/4 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 297 | l10n_it_edi | Localization | l10n_it, account_edi_proxy_client, account_debit_note | 2/10 | 41 | 0 | 41 | 0 | 3 | unmapped |
| 298 | l10n_it_edi_doi | Localization | l10n_it_edi, sale | 1/7 | 19 | 0 | 19 | 0 | 2 | unmapped |
| 299 | l10n_it_edi_sale | Localization | l10n_it_edi, sale | 0/1 | 5 | 0 | 5 | 0 | 0 | unmapped |
| 300 | printer | Other platform and integrations | base | 1/1 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 301 | stock_delivery | Payment and delivery integrations | printer, sale_stock, delivery | 0/15 | 16 | 0 | 16 | 0 | 0 | unmapped |
| 302 | l10n_it_stock_ddt | Localization | l10n_it_edi, stock_delivery, stock_account | 0/3 | 6 | 0 | 6 | 0 | 0 | unmapped |
| 303 | l10n_jo | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 304 | l10n_jo_edi | Localization | account_edi_ubl_cii, l10n_jo | 1/6 | 12 | 0 | 12 | 0 | 0 | unmapped |
| 305 | pos_edi_ubl | Accounting and analytic | point_of_sale, account_edi_ubl_cii | 1/0 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 306 | l10n_jo_edi_pos | Localization | l10n_jo_edi, pos_edi_ubl | 1/5 | 9 | 0 | 9 | 0 | 0 | unmapped |
| 307 | l10n_jp | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 308 | l10n_jp_ubl_pint | Localization | account_edi_ubl_cii | 1/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 309 | l10n_ke | Localization | account | 1/4 | 6 | 0 | 6 | 0 | 0 | unmapped |
| 310 | l10n_ke_edi_tremol | Localization | l10n_ke | 0/5 | 6 | 0 | 6 | 0 | 0 | unmapped |
| 311 | l10n_kh | Localization | account_qr_code_emv, l10n_account_withholding_tax | 0/2 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 312 | l10n_km | Localization | l10n_syscohada, account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 313 | l10n_kr | Localization | account | 0/3 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 314 | l10n_kr_sale | Localization | sale, l10n_kr | 0/1 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 315 | l10n_kw | Localization | account, l10n_gcc_invoice | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 316 | l10n_kz | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 317 | l10n_la | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 318 | l10n_lb_account | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 319 | l10n_lk | Localization | account, l10n_account_withholding_tax | 0/5 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 320 | l10n_lt | Localization | account, account_edi_ubl_cii | 0/3 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 321 | l10n_lu | Localization | account, account_edi_ubl_cii | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 322 | l10n_lv | Localization | account, account_edi_ubl_cii | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 323 | l10n_ma | Localization | base, account | 0/3 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 324 | l10n_mc | Localization | l10n_fr_account, account | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 325 | l10n_mk | Localization | account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 326 | l10n_ml | Localization | l10n_syscohada, account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 327 | l10n_mm | Localization | account_qr_code_emv, l10n_account_withholding_tax | 0/2 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 328 | l10n_mn | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 329 | l10n_mq | Localization | l10n_fr_account, account | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 330 | l10n_mr | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 331 | l10n_mt | Localization | account, account_edi_ubl_cii | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 332 | l10n_mt_pos | Localization | point_of_sale | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 333 | l10n_mu_account | Localization | account | 0/3 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 334 | l10n_mx | Localization | account | 0/6 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 335 | l10n_my | Localization | account, account_tax_python | 0/3 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 336 | l10n_my_ubl_pint | Localization | account_edi_ubl_cii | 1/4 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 337 | l10n_my_edi | Localization | l10n_my, l10n_my_ubl_pint, account_edi_proxy_client | 3/10 | 39 | 0 | 39 | 0 | 1 | unmapped |
| 338 | l10n_my_edi_pos | Localization | l10n_my_edi, point_of_sale | 0/4 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 339 | l10n_mz | Localization | base, account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 340 | l10n_ne | Localization | l10n_syscohada, account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 341 | l10n_ng | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 342 | l10n_no | Localization | account, account_edi_ubl_cii | 0/6 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 343 | l10n_nz | Localization | account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 344 | l10n_om | Localization | account, l10n_gcc_invoice | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 345 | l10n_pa | Localization | account, base_address_extended, contacts, l10n_latam_invoice_document | 1/4 | 6 | 0 | 6 | 0 | 3 | unmapped |
| 346 | l10n_pe | Localization | l10n_latam_invoice_document, account_debit_note, account | 1/7 | 10 | 0 | 10 | 0 | 0 | unmapped |
| 347 | l10n_pe_pos | Localization | l10n_pe, point_of_sale | 2/3 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 348 | l10n_ph | Localization | account, l10n_account_withholding_tax | 0/8 | 7 | 0 | 7 | 0 | 0 | unmapped |
| 349 | l10n_ph_invoice | Localization | l10n_ph | 3/2 | 11 | 0 | 11 | 0 | 1 | unmapped |
| 350 | l10n_ph_sale | Localization | l10n_ph_invoice, sale | 1/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 351 | l10n_pk | Localization | account, account_tax_python, l10n_account_withholding_tax, product | 0/5 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 352 | l10n_pk_edi | Localization | account_debit_note, iap, l10n_pk, stock_delivery | 2/11 | 18 | 0 | 18 | 0 | 0 | unmapped |
| 353 | pos_discount | Sales, CRM and point of sale | point_of_sale | 0/5 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 354 | l10n_pk_edi_pos | Localization | l10n_pk, pos_discount, iap, stock_delivery | 0/6 | 13 | 0 | 13 | 0 | 0 | unmapped |
| 355 | l10n_pl | Localization | account, account_edi_ubl_cii | 2/7 | 17 | 0 | 17 | 0 | 2 | unmapped |
| 356 | l10n_pl_edi | Localization | l10n_pl, certificate | 0/6 | 14 | 0 | 14 | 0 | 1 | unmapped |
| 357 | l10n_pl_edi_batch | Localization | l10n_pl_edi | 2/3 | 16 | 0 | 16 | 0 | 0 | unmapped |
| 358 | l10n_pl_edi_jst | Localization | l10n_pl, l10n_pl_edi | 0/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 359 | l10n_pl_edi_offline | Localization | l10n_pl_edi | 0/3 | 7 | 0 | 7 | 0 | 0 | unmapped |
| 360 | l10n_pt | Localization | base, account, account_edi_ubl_cii | 0/3 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 361 | l10n_qa | Localization | account, l10n_gcc_invoice | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 362 | l10n_re | Localization | l10n_fr_account, account | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 363 | l10n_ro | Localization | account, account_edi_ubl_cii | 0/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 364 | l10n_ro_edi | Localization | account_edi_ubl_cii, l10n_ro | 3/6 | 22 | 0 | 22 | 0 | 1 | unmapped |
| 365 | l10n_ro_edi_stock | Localization | stock_delivery, l10n_ro_edi | 0/4 | 34 | 0 | 34 | 0 | 0 | unmapped |
| 366 | l10n_rs | Localization | account | 0/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 367 | l10n_rs_edi | Localization | account_edi_ubl_cii, l10n_rs | 1/5 | 13 | 0 | 13 | 0 | 0 | unmapped |
| 368 | l10n_rw | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 369 | l10n_sa | Localization | l10n_gcc_invoice, account, account_debit_note, l10n_account_withholding_tax | 2/4 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 370 | l10n_sa_edi | Localization | account_edi_ubl_cii, l10n_sa, certificate | 5/12 | 35 | 0 | 35 | 0 | 3 | unmapped |
| 371 | l10n_sa_pos | Localization | l10n_gcc_pos, l10n_sa | 1/1 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 372 | l10n_sa_edi_pos | Localization | l10n_sa_pos, l10n_sa_edi | 0/5 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 373 | l10n_se | Localization | account, account_edi_ubl_cii | 0/7 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 374 | l10n_sg | Localization | account_qr_code_emv, account, account_edi_ubl_cii, account_peppol | 1/7 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 375 | l10n_sg_ubl_pint | Localization | l10n_sg | 1/3 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 376 | l10n_si | Localization | account, account_edi_ubl_cii | 0/3 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 377 | l10n_sk | Localization | account | 0/6 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 378 | l10n_sn | Localization | l10n_syscohada, account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 379 | l10n_td | Localization | l10n_syscohada, account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 380 | l10n_tg | Localization | l10n_syscohada, account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 381 | l10n_th | Localization | account_qr_code_emv, account, l10n_account_withholding_tax | 1/9 | 21 | 0 | 21 | 0 | 0 | unmapped |
| 382 | l10n_tn | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 383 | l10n_tr | Localization | account, contacts | 1/7 | 6 | 0 | 6 | 0 | 0 | unmapped |
| 384 | l10n_tw | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 385 | l10n_tw_edi_ecpay | Localization | l10n_tw | 0/7 | 26 | 0 | 26 | 0 | 0 | unmapped |
| 386 | l10n_tw_edi_ecpay_pos | Localization | point_of_sale, l10n_tw_edi_ecpay | 1/4 | 16 | 0 | 16 | 0 | 0 | unmapped |
| 387 | l10n_tw_edi_ecpay_sale | Localization | sale, l10n_tw_edi_ecpay | 0/1 | 5 | 0 | 5 | 0 | 0 | unmapped |
| 388 | l10n_tw_edi_ecpay_website_sale | Localization | website_sale, l10n_tw_edi_ecpay_sale | 0/3 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 389 | l10n_tz_account | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 390 | l10n_ua | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 391 | l10n_ug | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 392 | l10n_uk | Localization | account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 393 | l10n_us | Localization | base, base_address_extended | 1/2 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 394 | l10n_us_account | Localization | l10n_us, account, base_address_extended | 0/4 | 8 | 0 | 8 | 0 | 0 | unmapped |
| 395 | l10n_uy | Localization | account, l10n_latam_invoice_document | 0/6 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 396 | l10n_uz | Localization | account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 397 | l10n_ve | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 398 | l10n_vn | Localization | account_qr_code_emv, account | 0/3 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 399 | l10n_vn_edi_viettel | Localization | l10n_vn | 1/6 | 24 | 0 | 24 | 0 | 1 | unmapped |
| 400 | l10n_vn_edi_viettel_pos | Localization | l10n_vn_edi_viettel, point_of_sale | 0/7 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 401 | l10n_vn_edi_viettel_stock | Localization | l10n_vn_edi_viettel, stock | 0/5 | 13 | 0 | 13 | 0 | 0 | unmapped |
| 402 | l10n_yt | Localization | l10n_fr_account, account | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 403 | l10n_za | Localization | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 404 | l10n_zm_account | Localization | account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 405 | loyalty | Sales, CRM and point of sale | product, portal, account | 6/4 | 68 | 0 | 68 | 0 | 9 | unmapped |
| 406 | lunch | People, projects and operations | mail | 8/4 | 82 | 0 | 82 | 0 | 3 | unmapped |
| 407 | mail_bot | Communication platform | mail | 1/2 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 408 | mail_bot_hr | Communication platform | mail_bot, hr | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 409 | mail_group | Communication platform | mail, portal | 4/0 | 26 | 0 | 26 | 0 | 2 | unmapped |
| 410 | mail_tracking | Communication platform | mail | 1/3 | 15 | 0 | 15 | 0 | 0 | unmapped |
| 411 | mass_mailing | Website, marketing and events | contacts, mail, html_builder, utm, link_tracker, social_media, web_tour, digest | 7/19 | 90 | 1 | 89 | 0 | 4 | partial |
| 412 | mail_tracking_mass_mailing | Communication platform | mail_tracking, mass_mailing | 0/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 413 | mail_tracking_sms | Communication platform | mail_tracking, sms | 0/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 414 | marketing_card | Website, marketing and events | link_tracker, mass_mailing, website, base_report_wkhtmltox | 4/3 | 53 | 0 | 53 | 0 | 2 | unmapped |
| 415 | marketing_card_event | Website, marketing and events | marketing_card, event | 0/3 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 416 | mass_mailing_crm | Website, marketing and events | crm, mass_mailing | 0/3 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 417 | mass_mailing_sms | Website, marketing and events | portal, mass_mailing, sms | 1/10 | 14 | 0 | 14 | 0 | 0 | unmapped |
| 418 | mass_mailing_crm_sms | Website, marketing and events | mass_mailing_crm, mass_mailing_sms | 0/1 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 419 | mass_mailing_event | Website, marketing and events | event, mass_mailing | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 420 | mass_mailing_event_sms | Website, marketing and events | event, mass_mailing, mass_mailing_event, mass_mailing_sms, sms | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 421 | website_event | Website, marketing and events | event, website, website_partner, website_mail, html_builder | 4/8 | 18 | 0 | 18 | 0 | 0 | unmapped |
| 422 | website_event_track | Website, marketing and events | website_event | 6/7 | 64 | 0 | 64 | 0 | 1 | unmapped |
| 423 | mass_mailing_event_track | Website, marketing and events | website_event_track, mass_mailing | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 424 | mass_mailing_event_track_sms | Website, marketing and events | mass_mailing, mass_mailing_sms, sms, website_event_track | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 425 | mass_mailing_sale | Website, marketing and events | sale, mass_mailing | 0/3 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 426 | mass_mailing_sale_sms | Website, marketing and events | mass_mailing_sale, mass_mailing_sms | 0/1 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 427 | mass_mailing_slides | Website, marketing and events | website_slides, mass_mailing | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 428 | mass_mailing_themes | Website, marketing and events | mass_mailing | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 429 | microsoft_account | Communication platform | base_setup | 1/1 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 430 | microsoft_calendar | Communication platform | microsoft_account, calendar | 3/5 | 13 | 0 | 13 | 0 | 0 | unmapped |
| 431 | microsoft_outlook | Communication platform | mail | 3/2 | 9 | 0 | 9 | 0 | 0 | unmapped |
| 432 | mrp | Inventory, procurement and manufacturing | product, stock, resource | 14/21 | 196 | 1 | 195 | 0 | 9 | partial |
| 433 | mrp_account | Inventory, procurement and manufacturing | mrp, stock_account | 2/13 | 8 | 0 | 8 | 0 | 0 | unmapped |
| 434 | mrp_delivery | Payment and delivery integrations | mrp, stock_delivery | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 435 | mrp_landed_costs | Inventory, procurement and manufacturing | stock_landed_costs, mrp | 0/1 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 436 | product_expiry | Product catalog | stock | 0/10 | 18 | 0 | 18 | 0 | 0 | unmapped |
| 437 | mrp_product_expiry | Inventory, procurement and manufacturing | mrp, product_expiry | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 438 | mrp_repair | Inventory, procurement and manufacturing | repair, mrp | 0/4 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 439 | mrp_subcontracting | Inventory, procurement and manufacturing | mrp | 0/14 | 11 | 0 | 11 | 0 | 0 | unmapped |
| 440 | mrp_subcontracting_account | Inventory, procurement and manufacturing | mrp_subcontracting, mrp_account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 441 | sale_purchase | Inventory, procurement and manufacturing | sale, purchase | 0/5 | 2 | 1 | 1 | 0 | 0 | partial |
| 442 | sale_purchase_stock | Inventory, procurement and manufacturing | sale_stock, purchase_stock, sale_purchase | 0/5 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 443 | stock_dropshipping | Inventory, procurement and manufacturing | sale_purchase_stock | 0/13 | 1 | 1 | 0 | 0 | 0 | fully mapped fields (behavior not verified) |
| 444 | mrp_subcontracting_dropshipping | Inventory, procurement and manufacturing | mrp_subcontracting, stock_dropshipping | 0/9 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 445 | mrp_subcontracting_landed_costs | Inventory, procurement and manufacturing | mrp_landed_costs, mrp_subcontracting | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 446 | purchase_mrp | Inventory, procurement and manufacturing | mrp, purchase_stock | 0/7 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 447 | mrp_subcontracting_purchase | Inventory, procurement and manufacturing | mrp_subcontracting_account, purchase_mrp | 0/8 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 448 | mysubscription | People, projects and operations | base, web | 1/0 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 449 | partner_autocomplete | Other platform and integrations | iap_mail | 1/4 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 450 | partnership | People, projects and operations | crm, sale | 1/6 | 9 | 1 | 8 | 0 | 0 | partial |
| 451 | payment_adyen | Payment and delivery integrations | payment | 0/3 | 7 | 0 | 7 | 0 | 0 | unmapped |
| 452 | payment_aps | Payment and delivery integrations | payment | 0/2 | 5 | 0 | 5 | 0 | 0 | unmapped |
| 453 | payment_asiapay | Payment and delivery integrations | payment | 0/2 | 5 | 0 | 5 | 0 | 0 | unmapped |
| 454 | payment_authorize | Payment and delivery integrations | payment | 0/3 | 7 | 0 | 7 | 0 | 0 | unmapped |
| 455 | payment_buckaroo | Payment and delivery integrations | payment | 0/2 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 456 | payment_demo | Payment and delivery integrations | payment | 0/3 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 457 | payment_dpo | Payment and delivery integrations | payment | 0/2 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 458 | payment_ecpay | Payment and delivery integrations | payment | 0/2 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 459 | payment_flutterwave | Payment and delivery integrations | payment | 0/3 | 5 | 0 | 5 | 0 | 0 | unmapped |
| 460 | payment_iyzico | Payment and delivery integrations | payment | 0/2 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 461 | payment_mercado_pago | Payment and delivery integrations | payment | 0/3 | 7 | 0 | 7 | 0 | 0 | unmapped |
| 462 | payment_mollie | Payment and delivery integrations | payment | 0/3 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 463 | payment_nuvei | Payment and delivery integrations | payment | 0/2 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 464 | payment_paymob | Payment and delivery integrations | payment | 0/2 | 6 | 0 | 6 | 0 | 0 | unmapped |
| 465 | payment_paypal | Payment and delivery integrations | payment | 0/3 | 14 | 0 | 14 | 0 | 0 | unmapped |
| 466 | payment_payu | Payment and delivery integrations | payment | 0/2 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 467 | payment_qfpay | Payment and delivery integrations | payment | 0/2 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 468 | payment_razorpay | Payment and delivery integrations | payment | 0/3 | 9 | 0 | 9 | 0 | 0 | unmapped |
| 469 | payment_redsys | Payment and delivery integrations | payment | 0/2 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 470 | payment_stripe | Payment and delivery integrations | payment | 0/3 | 6 | 0 | 6 | 0 | 0 | unmapped |
| 471 | payment_toss_payments | Payment and delivery integrations | payment | 0/2 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 472 | payment_worldline | Payment and delivery integrations | payment | 0/2 | 6 | 0 | 6 | 0 | 0 | unmapped |
| 473 | payment_xendit | Payment and delivery integrations | payment | 0/2 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 474 | populate | Foundation | base | 4/0 | 26 | 0 | 26 | 0 | 6 | unmapped |
| 475 | portal_discuss | Communication platform | mail, portal | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 476 | pos_account_tax_python | Sales, CRM and point of sale | account_tax_python, point_of_sale | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 477 | pos_adyen | Payment and delivery integrations | point_of_sale, payment_adyen | 0/5 | 7 | 0 | 7 | 0 | 0 | unmapped |
| 478 | pos_bancontact_pay | Payment and delivery integrations | point_of_sale | 0/5 | 5 | 0 | 5 | 0 | 0 | unmapped |
| 479 | pos_cashdro | Payment and delivery integrations | point_of_sale | 0/1 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 480 | pos_cashmatic | Payment and delivery integrations | point_of_sale | 0/1 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 481 | pos_dpopay | Payment and delivery integrations | point_of_sale | 0/2 | 11 | 0 | 11 | 0 | 0 | unmapped |
| 482 | pos_event | Website, marketing and events | point_of_sale, event_product | 7/4 | 5 | 0 | 5 | 0 | 0 | unmapped |
| 483 | pos_event_sale | Website, marketing and events | pos_event, pos_sale, event_sale | 1/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 484 | pos_glory_cash | Payment and delivery integrations | point_of_sale | 0/1 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 485 | pos_hr | Sales, CRM and point of sale | point_of_sale, hr | 3/8 | 5 | 0 | 5 | 0 | 0 | unmapped |
| 486 | pos_hr_restaurant | Sales, CRM and point of sale | pos_hr, pos_restaurant | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 487 | pos_imin | Payment and delivery integrations | point_of_sale | 0/1 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 488 | pos_loyalty | Sales, CRM and point of sale | loyalty, point_of_sale | 4/9 | 14 | 0 | 14 | 0 | 0 | unmapped |
| 489 | pos_mercado_pago | Payment and delivery integrations | point_of_sale | 0/1 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 490 | pos_mollie | Payment and delivery integrations | point_of_sale, payment_mollie | 0/1 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 491 | pos_stock | Inventory, procurement and manufacturing | point_of_sale, stock_account | 3/15 | 13 | 0 | 13 | 0 | 0 | unmapped |
| 492 | pos_mrp | Inventory, procurement and manufacturing | pos_stock, mrp | 0/3 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 493 | pos_online_payment | Sales, CRM and point of sale | point_of_sale, account_payment | 0/6 | 5 | 0 | 5 | 0 | 0 | unmapped |
| 494 | pos_online_payment_self_order | Sales, CRM and point of sale | pos_online_payment, pos_self_order | 0/6 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 495 | pos_partner_autocomplete | Sales, CRM and point of sale | partner_autocomplete, point_of_sale | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 496 | pos_pine_labs | Payment and delivery integrations | point_of_sale | 0/2 | 7 | 0 | 7 | 0 | 0 | unmapped |
| 497 | pos_qfpay | Payment and delivery integrations | point_of_sale | 0/1 | 5 | 0 | 5 | 0 | 0 | unmapped |
| 498 | pos_razorpay | Payment and delivery integrations | point_of_sale | 0/2 | 7 | 0 | 7 | 0 | 0 | unmapped |
| 499 | pos_repair | Inventory, procurement and manufacturing | pos_stock, repair | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 500 | pos_restaurant_loyalty | Sales, CRM and point of sale | pos_restaurant, pos_loyalty | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 501 | pos_safaricom | Payment and delivery integrations | point_of_sale | 1/2 | 15 | 0 | 15 | 0 | 0 | unmapped |
| 502 | pos_sale_delivery | Payment and delivery integrations | pos_sale, stock_delivery | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 503 | pos_sale_loyalty | Sales, CRM and point of sale | pos_sale, pos_loyalty | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 504 | sale_margin | Sales, CRM and point of sale | sale_management | 0/3 | 6 | 0 | 6 | 0 | 0 | unmapped |
| 505 | pos_sale_margin | Sales, CRM and point of sale | pos_sale, sale_margin | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 506 | pos_sale_stock | Sales, CRM and point of sale | pos_stock, pos_sale | 0/5 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 507 | pos_self_order_bancontact_pay | Payment and delivery integrations | pos_self_order, pos_bancontact_pay | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 508 | pos_self_order_event | Sales, CRM and point of sale | pos_self_order, pos_event | 0/3 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 509 | pos_self_order_pine_labs | Payment and delivery integrations | pos_pine_labs, pos_self_order | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 510 | pos_self_order_qfpay | Payment and delivery integrations | pos_qfpay, pos_self_order | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 511 | pos_self_order_razorpay | Payment and delivery integrations | pos_razorpay, pos_self_order | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 512 | pos_self_order_sale | Sales, CRM and point of sale | pos_sale, pos_self_order | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 513 | pos_sms | Sales, CRM and point of sale | point_of_sale, sms | 0/3 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 514 | pos_self_order_sms | Sales, CRM and point of sale | pos_self_order, pos_sms | 0/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 515 | pos_stripe | Payment and delivery integrations | point_of_sale, payment_stripe | 0/1 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 516 | pos_sumup | Payment and delivery integrations | point_of_sale | 0/1 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 517 | pos_viva_com | Payment and delivery integrations | point_of_sale | 0/2 | 9 | 0 | 9 | 0 | 0 | unmapped |
| 518 | pos_worldline | Payment and delivery integrations | point_of_sale | 0/1 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 519 | privacy_lookup | Foundation | mail | 1/1 | 7 | 0 | 7 | 0 | 0 | unmapped |
| 520 | product_email_template | Product catalog | account | 0/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 521 | product_margin | Product catalog | account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 522 | product_matrix | Product catalog | account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 523 | project_hr_expense | People, projects and operations | project_account, hr_expense | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 524 | project_hr_skills | People, projects and operations | project, hr_skills | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 525 | project_mail_plugin | People, projects and operations | project, mail_plugin | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 526 | project_mrp | People, projects and operations | mrp, project | 0/5 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 527 | project_stock | People, projects and operations | stock, project | 0/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 528 | project_stock_account | People, projects and operations | stock_account, project_stock | 0/4 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 529 | project_mrp_account | People, projects and operations | mrp_account, project_mrp, project_stock_account | 0/5 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 530 | sale_mrp | Inventory, procurement and manufacturing | mrp, sale_stock | 0/7 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 531 | project_mrp_sale | People, projects and operations | project_mrp, sale_mrp, sale_project | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 532 | project_mrp_stock_landed_costs | People, projects and operations | project_mrp_account, mrp_landed_costs | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 533 | project_purchase | People, projects and operations | purchase, project_account | 0/3 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 534 | project_purchase_stock | People, projects and operations | project_purchase, project_stock | 0/3 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 535 | sale_expense | People, projects and operations | sale_management, hr_expense | 0/7 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 536 | project_sale_expense | People, projects and operations | sale_project, sale_expense, project_hr_expense | 0/3 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 537 | project_sms | People, projects and operations | project, sms | 0/4 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 538 | project_stock_landed_costs | People, projects and operations | project_stock_account, stock_landed_costs | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 539 | project_timesheet_holidays | People, projects and operations | hr_timesheet, hr_holidays | 0/9 | 4 | 0 | 4 | 0 | 2 | unmapped |
| 540 | project_todo | People, projects and operations | project | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 541 | purchase_alternative | Inventory, procurement and manufacturing | purchase | 1/2 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 542 | purchase_alternative_sale | Inventory, procurement and manufacturing | purchase_alternative, sale_purchase | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 543 | purchase_alternative_stock | Inventory, procurement and manufacturing | purchase_alternative, purchase_stock | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 544 | purchase_edi_ubl_bis3 | Accounting and analytic | purchase, account_edi_ubl_cii | 1/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 545 | purchase_product_matrix | Inventory, procurement and manufacturing | purchase, product_matrix | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 546 | purchase_repair | Inventory, procurement and manufacturing | repair, purchase_stock | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 547 | purchase_requisition | Inventory, procurement and manufacturing | purchase | 2/4 | 25 | 0 | 25 | 0 | 0 | unmapped |
| 548 | purchase_requisition_stock | Inventory, procurement and manufacturing | purchase_requisition, purchase_stock | 0/5 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 549 | rpc | Foundation | base | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 550 | sale_edi_ubl | Accounting and analytic | sale, account_edi_ubl_cii | 2/3 | 4 | 0 | 4 | 0 | 1 | unmapped |
| 551 | sale_expense_margin | People, projects and operations | sale_expense, sale_margin | 0/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 552 | sale_gelato | Payment and delivery integrations | sale, delivery | 0/8 | 7 | 0 | 7 | 0 | 0 | unmapped |
| 553 | sale_gelato_stock | Payment and delivery integrations | sale_gelato, sale_stock | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 554 | sale_loyalty | Sales, CRM and point of sale | sale, loyalty | 1/7 | 9 | 0 | 9 | 0 | 1 | unmapped |
| 555 | sale_loyalty_delivery | Payment and delivery integrations | sale_loyalty, delivery | 0/4 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 556 | sale_stock_margin | Inventory, procurement and manufacturing | sale_stock, sale_margin | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 557 | sale_mrp_margin | Inventory, procurement and manufacturing | sale_mrp, sale_stock_margin | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 558 | sale_pdf_quote_builder | Sales, CRM and point of sale | sale_management | 2/5 | 9 | 0 | 9 | 0 | 1 | unmapped |
| 559 | sale_product_matrix | Sales, CRM and point of sale | sale, product_matrix | 0/3 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 560 | sale_project_margin | People, projects and operations | sale_margin, sale_project | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 561 | sale_project_stock | People, projects and operations | sale_project, sale_stock, project_stock_account | 0/4 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 562 | sale_project_stock_account | People, projects and operations | sale_project, project_stock_account | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 563 | sale_purchase_project | People, projects and operations | sale_purchase, project_purchase, sale_project | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 564 | sale_sms | Sales, CRM and point of sale | sale, sms | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 565 | sale_stock_product_expiry | Inventory, procurement and manufacturing | sale_stock, product_expiry | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 566 | sale_timesheet | People, projects and operations | sale_project, hr_timesheet | 1/14 | 23 | 0 | 23 | 0 | 1 | unmapped |
| 567 | sale_timesheet_margin | People, projects and operations | sale_margin, sale_timesheet | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 568 | sms_twilio | Communication platform | sms | 1/6 | 11 | 1 | 10 | 0 | 0 | partial |
| 569 | snailmail | Other platform and integrations | iap_mail, mail | 1/7 | 28 | 3 | 25 | 0 | 0 | partial |
| 570 | snailmail_account | Accounting and analytic | account, snailmail | 0/3 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 571 | spreadsheet_account | Accounting and analytic | spreadsheet, account | 0/2 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 572 | spreadsheet_dashboard_account | Accounting and analytic | spreadsheet_dashboard, spreadsheet_account | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 573 | spreadsheet_dashboard_event_sale | Website, marketing and events | spreadsheet_dashboard, event_sale | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 574 | spreadsheet_dashboard_hr_expense | People, projects and operations | spreadsheet_dashboard, sale_expense | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 575 | spreadsheet_dashboard_hr_timesheet | People, projects and operations | spreadsheet_dashboard, hr_timesheet | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 576 | spreadsheet_dashboard_im_livechat | Other platform and integrations | spreadsheet_dashboard, im_livechat | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 577 | spreadsheet_dashboard_pos_hr | Sales, CRM and point of sale | spreadsheet_dashboard, pos_hr | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 578 | spreadsheet_dashboard_pos_restaurant | Sales, CRM and point of sale | spreadsheet_dashboard, pos_hr, pos_restaurant | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 579 | spreadsheet_dashboard_sale | Sales, CRM and point of sale | spreadsheet_dashboard, sale | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 580 | spreadsheet_dashboard_sale_timesheet | People, projects and operations | spreadsheet_dashboard, sale_timesheet | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 581 | spreadsheet_dashboard_stock_account | Inventory, procurement and manufacturing | spreadsheet_dashboard, stock_account | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 582 | spreadsheet_dashboard_website_sale | Website, marketing and events | spreadsheet_dashboard, website_sale | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 583 | website_sale_slides | Website, marketing and events | website_slides, website_sale | 0/5 | 3 | 1 | 2 | 0 | 1 | partial |
| 584 | spreadsheet_dashboard_website_sale_slides | Website, marketing and events | spreadsheet_dashboard, website_sale_slides | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 585 | stock_fleet | People, projects and operations | stock, fleet | 0/5 | 9 | 0 | 9 | 0 | 0 | unmapped |
| 586 | stock_maintenance | People, projects and operations | stock, maintenance | 0/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 587 | stock_sms | Inventory, procurement and manufacturing | stock, sms | 0/3 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 588 | survey_crm | People, projects and operations | survey, crm | 0/4 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 589 | website_crm | Website, marketing and events | website, crm | 0/3 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 590 | website_crm_iap_reveal | Website, marketing and events | iap_crm, iap_mail, crm_iap_mine, website_crm | 2/2 | 25 | 0 | 25 | 0 | 3 | unmapped |
| 591 | website_partnership | Website, marketing and events | partnership, website_partner | 1/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 592 | website_google_map | Website, marketing and events | base_geolocalize, website_partner | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 593 | website_crm_partner_assign | Website, marketing and events | base_geolocalize, crm, account, website_partnership, website_partner, website_google_map, portal | 2/4 | 16 | 0 | 16 | 0 | 1 | unmapped |
| 594 | website_livechat | Website, marketing and events | website, im_livechat | 0/9 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 595 | website_crm_livechat | Website, marketing and events | website_crm, website_livechat, crm_livechat | 0/3 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 596 | website_event_exhibitor | Website, marketing and events | website_event | 2/4 | 22 | 0 | 22 | 0 | 0 | unmapped |
| 597 | website_event_booth | Website, marketing and events | website_event, event_booth | 0/3 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 598 | website_event_booth_sale | Website, marketing and events | event_booth_sale, website_event_booth, website_sale | 0/3 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 599 | website_event_booth_sale_exhibitor | Website, marketing and events | website_event_exhibitor, website_event_booth_sale | 0/1 | 6 | 0 | 6 | 0 | 0 | unmapped |
| 600 | website_event_sale | Website, marketing and events | website_event, event_sale, website_sale | 0/7 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 601 | website_event_track_live | Website, marketing and events | website_event_track | 0/1 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 602 | website_event_track_quiz | Website, marketing and events | website_profile, website_event_track | 3/3 | 16 | 0 | 16 | 0 | 0 | unmapped |
| 603 | web_unsplash | Website, marketing and events | base_setup, html_editor | 0/4 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 604 | theme_default | Website, marketing and events | website | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 605 | website_blog | Website, marketing and events | website_mail, website_partner, html_builder | 4/5 | 25 | 0 | 25 | 0 | 2 | unmapped |
| 606 | website_forum | Website, marketing and events | auth_signup, website_mail, website_profile | 6/7 | 90 | 0 | 90 | 0 | 3 | unmapped |
| 607 | website_slides_forum | Website, marketing and events | website_slides, website_forum | 0/2 | 3 | 0 | 3 | 0 | 1 | unmapped |
| 608 | website_slides_survey | Website, marketing and events | website_slides, survey | 0/6 | 11 | 0 | 11 | 0 | 2 | unmapped |
| 609 | website_address_autocomplete | Website, marketing and events | website, google_address_autocomplete | 0/2 | 1 | 0 | 1 | 0 | 0 | unmapped |
| 610 | website_cf_turnstile | Website, marketing and events | website | 0/2 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 611 | website_sms | Website, marketing and events | website, sms | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 612 | website_crm_sms | Website, marketing and events | website_sms, crm | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 613 | website_customer | Website, marketing and events | website_crm_partner_assign, website_partner, website_google_map | 1/2 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 614 | website_event_booth_exhibitor | Website, marketing and events | website_event_exhibitor, website_event_booth | 0/2 | 4 | 0 | 4 | 0 | 0 | unmapped |
| 615 | website_event_crm | Website, marketing and events | event_crm, website_event | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 616 | website_event_track_live_quiz | Website, marketing and events | website_event_track_live, website_event_track_quiz | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 617 | website_hr_recruitment | People, projects and operations | hr_recruitment, website_mail | 1/5 | 6 | 0 | 6 | 0 | 0 | unmapped |
| 618 | website_hr_recruitment_livechat | People, projects and operations | website_hr_recruitment, im_livechat | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 619 | website_links | Website, marketing and events | website, link_tracker | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 620 | website_mail_group | Website, marketing and events | mail_group, website | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 621 | website_mass_mailing | Website, marketing and events | website, mass_mailing, google_recaptcha | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 622 | website_mass_mailing_event | Website, marketing and events | mass_mailing, website_event | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 623 | website_mass_mailing_sms | Website, marketing and events | website_mass_mailing, mass_mailing_sms | 0/0 | 0 | 0 | 0 | 0 | 0 | no models |
| 624 | website_project | Website, marketing and events | website, project | 0/1 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 625 | website_sale_stock | Inventory, procurement and manufacturing | website_sale, sale_stock, stock_delivery | 1/7 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 626 | website_sale_collect | Website, marketing and events | base_geolocalize, payment_custom, website_sale_stock | 0/10 | 3 | 0 | 3 | 0 | 0 | unmapped |
| 627 | website_sale_gelato | Payment and delivery integrations | sale_gelato, website_sale | 0/4 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 628 | website_sale_loyalty | Website, marketing and events | website_sale, website_links, sale_loyalty | 1/5 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 629 | website_sale_mass_mailing | Website, marketing and events | website_sale, website_mass_mailing, mass_mailing_sale | 0/2 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 630 | website_sale_mrp | Inventory, procurement and manufacturing | website_sale_stock, sale_mrp | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |
| 631 | website_sale_project | Website, marketing and events | website_sale, project | 0/2 | 2 | 0 | 2 | 0 | 0 | unmapped |
| 632 | website_timesheet | Website, marketing and events | website, hr_timesheet | 0/1 | 0 | 0 | 0 | 0 | 0 | no stored fields |

## 5. Gaps

### Unmapped addons by family and size

By family (from the totals table): the largest unmapped stored-field counts are in the families with the highest "Unmapped" column. The 30 addons with the most unmapped stored fields:

| Addon | Family | Stored fields | Unmapped | Models (def/ext) |
| --- | --- | --- | --- | --- |
| account | Accounting and analytic | 579 | 579 | 39/34 |
| base | Foundation | 582 | 361 | 116/2 |
| point_of_sale | Other platform and integrations | 288 | 287 | 47/11 |
| hr | People, projects and operations | 243 | 242 | 12/16 |
| mail | Communication platform | 341 | 238 | 49/16 |
| stock | Inventory, procurement and manufacturing | 360 | 206 | 22/12 |
| mrp | Inventory, procurement and manufacturing | 196 | 195 | 14/21 |
| website | Website, marketing and events | 187 | 187 | 35/28 |
| website_sale | Website, marketing and events | 156 | 154 | 17/25 |
| event | Website, marketing and events | 136 | 136 | 16/4 |
| hr_holidays | People, projects and operations | 131 | 131 | 7/19 |
| survey | People, projects and operations | 123 | 123 | 5/6 |
| fleet | Accounting and analytic | 121 | 121 | 11/3 |
| sale | Sales, CRM and point of sale | 120 | 120 | 3/18 |
| website_slides | Website, marketing and events | 120 | 120 | 11/13 |
| project | People, projects and operations | 114 | 114 | 11/11 |
| purchase | Inventory, procurement and manufacturing | 104 | 104 | 3/14 |
| crm | Sales, CRM and point of sale | 101 | 101 | 7/11 |
| hr_recruitment | People, projects and operations | 95 | 95 | 10/14 |
| website_forum | Website, marketing and events | 90 | 90 | 6/7 |
| mass_mailing | Website, marketing and events | 90 | 89 | 7/19 |
| gamification | People, projects and operations | 84 | 84 | 8/1 |
| lunch | People, projects and operations | 82 | 82 | 8/4 |
| calendar | Communication platform | 80 | 79 | 9/8 |
| payment | Payment and delivery integrations | 76 | 76 | 5/6 |
| im_livechat | Communication platform | 71 | 71 | 9/13 |
| loyalty | Sales, CRM and point of sale | 68 | 68 | 6/4 |
| maintenance | People, projects and operations | 64 | 64 | 6/1 |
| website_event_track | Website, marketing and events | 64 | 64 | 6/7 |
| marketing_card | Website, marketing and events | 53 | 53 | 4/3 |

377 addons have stored fields and none mapped. The 237 `l10n_*` addons are one family with no rewrite storage.

### Unmapped base tables

The base snapshot has 136 physical tables; 63 have partial target mappings and 73 do not. The 73 are listed by name in [community-schema-scope.md](community-schema-scope.md) (joins, wizards, `ir_*` internals, `orm_signaling_*`, `auth_totp_*`, `res_users_*`, `iap_*`, and similar). They do not each need a production model. This report does not re-derive them; the snapshot is local-only evidence.

### Extension declarations

The earlier scope document reports 2,601 extension declarations (all 670 manifests, includes test addons). This scan finds 2358 over the 632 production addons. Extensions add fields to models owned by another addon (for example `res.partner`, `res.users`, `product.template`). The rewrite has no extension mechanism: each extension field must be added to the owning Prisma model in the slice that implements the extending addon, or to a separate table. This needs a decision before the first extending addon is mapped (see section 6). The two counts are not reconciled because the earlier method is not recorded.

### Tax configuration block

Tax configuration (account tax, tax groups, fiscal positions) was blocked at the time of this report by `rule:prisma:no-runtime-statutory-config`. That rule does not apply to this repository ([ADR 0010](../../../docs/adr/0010-odoo-shaped-tax-storage.md)). No `account` or `l10n_*` storage was mapped by this report. See [DIFF.md](../../../docs/DIFF.md) "Scope and open decisions".

### Other open items

- Analytic-plan `x_` fields created at runtime by Odoo have no static representation.
- The base snapshot registry (690 records, 21 uninstallable) is not reconciled with the manifest scan (670).
- Selection values: the scanner records `selection_add` but this report does not list per-column closed or open status outside slices 1-6.

## 6. Decisions needing the user

1. **ADRs (written).** [0003 identity columns](../../../docs/adr/0003-identity-columns-replace-bigserial.md), [0004 timestamptz](../../../docs/adr/0004-timestamptz-replaces-timestamp.md) and [0005 CHECK for closed selections](../../../docs/adr/0005-check-constraints-for-closed-selections.md). No `docs/adr/_proposed-*.md` stubs exist.
2. **Prisma 8.** Prisma 7.10.1 is pinned. Evaluate Prisma 8 for native support of identity, `timestamptz`, exclusion constraints, and PG19 syntax before relying on raw SQL migrations. Not evaluated yet.
3. **Merge approval.** The branch `schema-rewrite` is local, unpushed, and not merged into your checkout. Merge needs your approval.
4. **Extension strategy** for the 2358 extension declarations (section 5).
5. **Tax configuration.** Resolved: the rule does not apply ([ADR 0010](../../../docs/adr/0010-odoo-shaped-tax-storage.md)); no exception is requested.
6. **Planned PG19 syntax.** Whether to adopt `ENFORCED`/`NOT ENFORCED` staging and `ON CONFLICT DO SELECT` once the service layer exists.

## 7. Rerun

From the worktree root:

```bash
# Scan the 632 production addons in dependency order (JSON on stdout)
python3 scripts/scan-odoo-addons.py --all --production --odoo-old /path/to/odoo-old > /tmp/scan.json
python3 -c "import json;print(len(json.load(open('/tmp/scan.json'))['addons']))"   # 632

# One addon, or all 670 manifests, or just the order
python3 scripts/scan-odoo-addons.py --addon uom --odoo-old /path/to/odoo-old
python3 scripts/scan-odoo-addons.py --all --odoo-old /path/to/odoo-old
python3 scripts/scan-odoo-addons.py --order --production --odoo-old /path/to/odoo-old

# Full verification gate (throwaway postgres:19 container)
bash scripts/pkg-db-gate.sh
```

The agent definitions are in `.kiro/agents/` and the workflows in
`.kiro/workflows/` (`schema-scan.json`, `schema-slice-rewrite.json`); the
shape is documented in `.kiro/README.md`. Raw scanner JSON is about 4 MB and
is derived from `odoo-old`; it is regenerated, not committed. The coverage
table above was produced from that output with the name map.
