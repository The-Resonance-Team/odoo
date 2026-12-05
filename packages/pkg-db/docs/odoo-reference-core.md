# Odoo core addon reference

This is a structural reference, not a behavioral oracle or a complete Community inventory.
It contains schema metadata, addon names, aggregate counts, and the observed company country.
No data dump, authentication record, or credential is included.

## Profile

- Captured 2026-11-28 from Odoo 20 source commit
  `67611077d3eee3553491e6e6a8afe5d538dbeb7b`. Tracked source files were unchanged;
  the source checkout also had an untracked `CONTEXT.md`.
- Used a new PostgreSQL 17.12 Docker database with no external network and Python 3.13.1.
  Odoo ran with its source mounted read-only and used a separate temporary data directory.
- Ran `odoo-bin db ... init odoo_reference --language en_US`, without `--with-demo`
  or `--country`, then `odoo-bin module install ... account sale stock sale_management`.
  Odoo installed dependencies and auto-installed addons as well.
- The main company's observed country was US. No `l10n_` addon was installed. This
  profile does not establish the schema or behavior of other country localizations.
- Installation reported one warning: `markdown2` was not installed, so Markdown
  rendering was unavailable. No business-behavior oracle or Odoo test suite was run.

### Installed addons

The registry reported 67 installed addons:

```text
account account_edi_ubl_cii account_payment account_qr_code_sepa analytic
api_doc auth_passkey auth_passkey_portal auth_signup auth_totp auth_totp_mail
auth_totp_portal barcodes barcodes_gs1_nomenclature base base_address_extended
base_import base_import_module base_install_request base_report_wkhtmltox base_setup
bus digest google_gmail html_editor http_routing iap iap_mail mail mail_bot
microsoft_outlook mysubscription onboarding partner_autocomplete payment
phone_validation portal portal_discuss privacy_lookup product resource resource_mail
rpc sale sale_edi_ubl sale_management sale_margin sale_pdf_quote_builder sale_sms
sale_stock sale_stock_margin sales_team sms spreadsheet spreadsheet_account
spreadsheet_dashboard spreadsheet_dashboard_account spreadsheet_dashboard_sale
spreadsheet_dashboard_stock_account stock stock_account stock_sms uom utm web
web_tour web_unsplash
```

`sale_stock` and `stock_account` were installed as a result of the selected profile.
An addon absent here is not dead or outside v1.

## Measured structure

Counts apply only to this profile and the `public` PostgreSQL schema. Registry counts
include transient and abstract models. Table columns exclude the 33 view columns.

| Object                                                    | Count or value                                                            |
| --------------------------------------------------------- | ------------------------------------------------------------------------- |
| Base tables / table columns / SQL views                   | 521 / 5,020 / 4                                                           |
| Registry models / fields                                  | 451 / 8,680                                                               |
| Primary keys / foreign keys / unique constraints / checks | 521 / 1,792 / 84 / 66                                                     |
| Indexes / partial indexes / expression indexes            | 1,357 / 206 / 59                                                          |
| Sequences / user triggers / RLS-enabled tables            | 354 / 0 / 0                                                               |
| Materialized views / foreign tables / `tsvector` columns  | 0 / 0 / 0                                                                 |
| Extensions                                                | `plpgsql` 1.0, `pg_trgm` 1.6                                              |
| SQL views                                                 | `report_stock_quantity`, `res_device`, `res_session`, `stock_avco_report` |
| Inherited tables                                          | Five `ir_act_*` children of `ir_actions`                                  |
| `NULLS NOT DISTINCT` indexes                              | Two on `res_currency_rate`                                                |

One registry field was marked `manual` and named with the `x_` prefix:
`account.analytic.line.x_plan1_id`. It also existed as a nullable PostgreSQL integer
column with an index and a restrictive foreign key to `account_analytic_account`.
This is not evidence of a customer customization. The fresh profile was initialized
without a customer addon, and Odoo's own `analytic` code creates plan fields with
`state = 'manual'`. Other plan configurations can create other fields.

## Identity and cross-addon links

The following are observed database links, not proof of business behavior:

- `account_move_line.move_id` references `account_move.id`.
- `sale_order_line_invoice_rel` links `sale_order_line.id` to
  `account_move_line.id`.
- `stock_move.sale_line_id` references `sale_order_line.id`; the return link
  `stock_move.origin_returned_move_id` references `stock_move.id`.
- `account_move_line.stock_move_id` references `stock_move.id`.
- `account_move` stores both `state` and `move_type`. Odoo's
  `addons/account/models/account_move.py` defines `invoice_line_ids` as a subset of
  the same move's `line_ids`. No draft, posting, return, or partial-delivery behavior
  was tested here.

## Dynamic analytic fields

In `addons/analytic/models/analytic_plan.py`, `_strict_column_name` uses `account_id`
for the project plan and `x_plan<id>_id` for other root plans. `_sync_plan_column`
creates or removes stored and related fields as plans change. The rewrite's static
schema decision excludes reproducing that runtime schema mutation; it does **not**
remove analytic plans or their business behavior from v1.

The target representation, migration of generated plan values, hierarchy changes,
access behavior, and equivalence tests remain open. Tests in
`addons/analytic/tests/test_plan_operations.py` are source evidence to investigate,
not evidence that the rewrite passes them. See `docs/diff/INDEX.md`.

## Repeat the metadata checks

Run these read-only queries against an independently initialized profile; do not run
them against or modify an existing Odoo database to reproduce this capture.

```sql
SELECT name, latest_version FROM ir_module_module
WHERE state = 'installed' ORDER BY name;

SELECT count(*) FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE';
SELECT count(*) FROM information_schema.columns c
JOIN information_schema.tables t USING (table_catalog, table_schema, table_name)
WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE';
SELECT count(*) FROM information_schema.views WHERE table_schema = 'public';
SELECT count(*) FROM ir_model;
SELECT count(*) FROM ir_model_fields;
SELECT model, name, ttype, state, store, relation FROM ir_model_fields
WHERE state = 'manual' OR name LIKE 'x\_%' ORDER BY model, name;

SELECT c.relname, a.attname, format_type(a.atttypid, a.atttypmod)
FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid
WHERE c.relnamespace = 'public'::regnamespace
  AND c.relname IN ('account_move', 'account_move_line', 'sale_order_line',
                    'sale_order_line_invoice_rel', 'stock_move')
  AND a.attnum > 0 AND NOT a.attisdropped
ORDER BY c.relname, a.attnum;

SELECT conrelid::regclass, conname, pg_get_constraintdef(oid)
FROM pg_constraint
WHERE contype = 'f' AND conrelid IN (
  'account_move_line'::regclass, 'sale_order_line_invoice_rel'::regclass,
  'stock_move'::regclass
)
ORDER BY 1, 2;
```
