# Captures C1, C2, C3, C14 (and C6 side counts)

Run against a disposable Odoo 20 (`odoo-old`, read-only bind mount) with a disposable `postgres:19`.
Empty database `full`, `--without-demo=all`, install of all 632 production addons (`addons-production.txt`).
The containers, network and database were removed afterwards. Only structure and counts are committed.

## Run

- Image: `Dockerfile` (python 3.12-slim-bookworm, `requirements.txt` from odoo-old, plus `phonenumbers` and `google-auth`, which two addon manifests require as external dependencies).
- `scripts/run-install.sh addons-production.txt`: `odoo-bin -d full --without-demo=all --stop-after-init -i <632 addons>`.
- Result: `632 modules loaded in 293.31s, 343457 queries`. No ERROR or CRITICAL log lines. `ir_module_module`: 632 installed, 37 uninstalled (the 36 test-only addons plus `test_translation_mode`; all in the non-production list), 21 uninstallable (placeholder rows such as `accountant`, `helpdesk`, `web_studio`, `voip`: no source directory in odoo-old; the list also has `iot_drivers`, whose manifest is not installable).
- First attempt failed on `account_peppol` (missing `phonenumbers`). Fixed by adding it to the image.
- Full logs are not committed (they run to tens of thousands of lines).

## Files

| File | Content |
| --- | --- |
| `c1-tables.txt` | 1,335 base-table names in `public` |
| `c1-diff.csv` | 2 tables the scan expected and the DB lacks; 389 tables in the DB that are not among the scan's 948 (with explanation) |
| `c2-columns.csv` | table, column, type, nullable for all 14,555 columns (no data rows) |
| `c2-scan-columns-not-in-db.csv` | 116 of the report's 7,181 "missing" columns that do not exist in the DB |
| `c3-views.txt` | 24 view names. `pg_matviews` is empty |
| `c14-counts.tsv`, `c14-sites.txt` | static raw-DDL grep counts and file:line sites (tests excluded) |
| `scripts/` | install script, SQL, extension-count query, C14 grep |

## Results against the static analysis

| Claim | Static figure | Measured | Verdict |
| --- | --- | --- | --- |
| C1 stored tables, production addons | 948 | 1,335 base tables = 946 of the 948 + 389 others | Mostly confirmed, 2 false positives. See below |
| Tables the scan missed | 0 | 0 unexplained. All 389 extras are in the scan's own excluded list: 237 transient + 145 transient m2m (382), plus 7 unmapped-base "runtime-created" (registry.py) tables | Confirmed: no table was missed |
| Tables the scan listed that do not exist | 0 | 2: `hr_employee_category_res_users_rel`, `res_partner_bank_res_users_rel` | Wrong (2 of 948, 0.2%). Both come from `res.users` many2many fields built with `**related_employee_field(...)` (related, not stored) |
| `cluster-assignments.csv` set equals the report | 948 | identical set of 948 | Confirmed |
| C2 stored columns (excluding `id`, `create_*`, `write_*`) on the 601 model tables | 7,944 | 7,910 real | Within 0.4% in total. Per table: 447 of 601 tables match exactly on `stored_columns` alone, 485 if `mixin_inherited_columns` is added. 113 tables have fewer real columns than predicted (437 columns, mostly `_inherits` delegation such as `res_users` 68 vs 32, `res_company` 381 vs 362, `hr_employee` 82 vs 62, `partner_bank`, `ir_*`), 3 have one more (`ir_module_module`, `res_users_apikeys`, `auth_totp_device`) |
| m2m relation tables | 347 (stored columns 0) | each has 2 columns | 345 of 347 exist with 2 columns; the other 2 are the false positives above |
| C2 "7,181 missing columns" | 7,181 | 7,065 exist as DB columns, 116 do not | Wrong by 116 (1.6%): 80 on existing tables, 36 on missing tables. Causes: `_inherits` fields on `res_users` (36), related or computed fields declared through helper kwargs (`hr` 49, `account` 12 on `res_company`, `res_partner` 17) that are not stored |
| `x_plan%` columns | to look for | 1 column: `account_analytic_line.x_plan1_id` | Dynamic columns exist, a manual field (`ir_model_fields.state='manual'`) created at runtime; the static scan cannot see it |
| C3 views | about 24 | 24 views, 0 materialized views | Confirmed. 23 match the scan's `auto_false` list; the 24th is `stock_avco_report` (an AbstractModel with `init()` DDL, which the scan classes as abstract and notes as "init() DDL: creates view") |
| `auto_false` models without a DB object | 35 `auto_false` (excluded) | 12 have neither view nor table (e.g. `sale_report`, `purchase_report`, `account_invoice_report`) | New finding: Odoo 20 builds them with `_table_sql()` as inline subqueries, no DDL. The 24 views are not the whole list of SQL-view models. Note this for SQL-view ports |
| C14 raw DDL sites | not enumerated | 132 distinct file:line sites (tests excluded), 37 files with `def init(self)`, 25 with `drop_view_if_exists`, 6 `create_index` call sites | Cross-check: DB shows 24 views, 0 triggers, 0 matviews |
| C6 side counts (not requested, cheap) | pg_trgm, unaccent, btree_gist expected | only `plpgsql` and `pg_trgm` installed. `unaccent` is not created unless Odoo is started with `--unaccent`. 31 functions, all from pg_trgm. 0 user triggers. 1 EXCLUDE constraint (`account_edi_proxy_client_user_peppol_proxy_types_conflict`). 48 trigram GIN indexes (80 GIN in total, 3,406 indexes) | Extension and trigger expectations confirmed. `btree_gist` not needed. EXCLUDE count is 1, not 0 |

### Extension counts (approximation from reflection)

Method: `scripts/c-extension-counts.sql`. A field is an extension when its `ir_model_data` module differs from the module owning the model. This counts stored non-relational fields in the registry for the 632 addons.

| Count | Static (production) | Measured | Verdict |
| --- | --- | --- | --- |
| Extension stored columns | 2,531 | 2,639 | Off by +108 (4%): the scan under-counts (fields from `wizard/`, `report/` and helper-kwarg declarations in some addons) |
| Extension stored columns with `required` | 70 | 76 | Off by +6 |
| `company_dependent` fields | 58 | 57 | Off by 1 |
| `company_dependent` many2one | 36 | 36 | Confirmed |
| JSON fields | 124 | 66 stored | Not comparable: the scan counts declarations, including non-stored and extensions. Treat as unverified |
| Models in registry | 4,231 classes | 1,049 `ir_model` rows (237 transient) | Not comparable (classes vs merged models) |
| Auto-install manifests | 409 | not measured here (C8) | Unverified |
| `post_init_hook` | 91 | not measured here (C9) | Unverified |

### What this means for the plan

- The 948 table count and the table list can be trusted: no missed table, 2 false positives.
- The 7,181 missing-column figure overstates by 116. Use `c2-scan-columns-not-in-db.csv` to remove them. The 7,944 total is accurate in aggregate, not per table. `_inherits` delegation is the main source of per-table error.
- Dynamic `x_plan<N>_id` columns exist (1 here) and are outside the static view.
- SQL-view models need two treatments: the 24 real views, and models that use `_table_sql()` with no DB object.
