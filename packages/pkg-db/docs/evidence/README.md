# Sanitized reference evidence: provenance and reproduction

This directory publishes sanitized evidence cited by focused files in `docs/diff/` and by the
storage maps. `docs/diff/INDEX.md` is a navigation page, not an evidence record. The files are schema metadata, synthetic scripts, and their
recorded output. They contain no data dump, business row, authentication record,
personal data, credential, or Odoo source body.

The historical `schema/snapshots/**` artifacts are **not** published. They hold
a full data dump and an Odoo database secret. Claims that rest only on those
artifacts stay marked as reported and unverified in the focused ledger file; for navigation, see the focused ledger file; use
[`docs/diff/INDEX.md`](../../../../docs/diff/INDEX.md).

## Provenance and prerequisites

The original capture used a local, read-only Odoo Server 20 checkout and a
temporary Python environment. Those machine-specific locations are not part of
the portable procedure. Supply them as inputs at reproduction time.

| Provenance item  | Durable value                                                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Odoo source      | Read-only checkout at commit `67611077d3eee3553491e6e6a8afe5d538dbeb7b`; must contain `odoo-bin`, `addons/`, and `odoo/addons/`                              |
| Odoo runtime     | Python 3.13.1 with `requirements.txt` from that checkout installed                                                                                           |
| Reference server | Docker image pinned by digest `sha256:97fb53376be3e4fb1a8a61421daa69dcc3bf2fa39bda3259f5245f9a455af1a9`; server `PostgreSQL 17.12 (Debian 17.12-1.pgdg13+1)` |
| Rewrite target   | PostgreSQL 19. These captures are reference evidence only.                                                                                                   |
| Initialization   | `odoo-bin -d <fresh-db> --without-demo=True --no-http --stop-after-init -i <module list>`, with a separate temporary filestore and no external network       |

Prerequisites for any reproduction:

- `ODOO_SOURCE_DIR` — a clean, read-only source checkout at the pinned commit.
  Do not modify it.
- `ODOO_PYTHON` — a Python 3.13 interpreter or virtual environment with the
  checkout's `requirements.txt` installed. Do not install packages into the
  repository.
- `REPO_ROOT` — this evidence worktree root. The workspace must be outside both
  this root and `ODOO_SOURCE_DIR`.
- `WORK_DIR` — a path that does not exist yet. The procedure creates it under a
  fresh temporary root; it rejects symlink paths and existing files.
- A Docker daemon with the digest-pinned `postgres:17` image. Create a **new**
  container with a unique name, a unique run label, and a free host port for
  every run.
- Never attach to, reset, stop, inspect for reuse, or remove an existing
  container or database. The persistent `odoo-rewrite-stable` instance on
  `127.0.0.1:55432` is out of bounds; do not use that address or port.
- Do not install PostgreSQL on the host. Use a disposable container only.

## Published artifacts and checksums

SHA-256 values below were computed on the published copies. Each published
copy is byte-identical to its original in the capture directory, except
`oracle-synthetic-results.txt` as explained in the next section. The original
capture directory was a local temporary path and is not portable; these copies
are the durable record.

| Profile / purpose                       | Query script            | Recorded output              | SHA-256 of recorded output                                         |
| --------------------------------------- | ----------------------- | ---------------------------- | ------------------------------------------------------------------ |
| Stock location and lot                  | `stock-ref.sql`         | `stock-ref-pg17.txt`         | `82d95504453807e7f82f9230aba6b3f5916082bba710247f0ef71dfd57e12ac9` |
| Warehouse and storage category          | `wh-ref.sql`            | `wh-ref-pg17.txt`            | `acef4addb34447267ea69c51d0e0b8997c4ada68ac4daf5b393871c52494d532` |
| Package and quant                       | `quant-ref.sql`         | `quant-ref-pg17.txt`         | `e4b592315832b6d0f07f155779bb7c02ecd92d630bd1509509b0267743429f75` |
| Moves and move lines                    | `move-ref.sql`          | `move-ref-pg17.txt`          | `1f213b6d8058c0a83aaf36179d0a514bf033000198a7749f250ab7313b98637a` |
| Sales team                              | `salesteam-ref.sql`     | `salesteam-ref-pg17.txt`     | `2b62e17937b8254cd24f6c42dcd9cc19810a10893e391b37a0286fd1e53c2c18` |
| UTM and the `res_users.sale_team_id` FK | `utm-ref.sql`           | `utm-ref-pg17.txt`           | `a1a0729cb601f41c920e45eb52da42c511772e2d90715b178f973742b234ac09` |
| Mail foundation                         | `mail-reference.sql`    | `mail-reference-pg17.txt`    | `4ce7651abf5c27032e13fdce3dbace8b2838f021470bbf5e046bf12b3fcc567e` |
| Notification and activity               | `mail-ref2.sql`         | `mail-ref2-pg17.txt`         | `e28c228c43c2eae545393de1248627528c4d08ab3cd6b72f9b3deb384fb4c245` |
| Product                                 | `product-reference.sql` | `product-reference-pg17.txt` | `7edb8f2fb0011d5d9986ac6b1701e24a7dada70e168e73bfb87324c06fc4ff00` |

Related files: `product-reference.txt` is the earlier PostgreSQL 19 result,
and `product-reference-pg17-vs-pg19.diff` is its textual comparison with the
PostgreSQL 17 result. The PostgreSQL 19 minor version was not recorded, so that
comparison does not claim a specific PostgreSQL 19 release. Query-script
checksums are recorded in [`CHECKSUMS.sha256`](CHECKSUMS.sha256), which also
covers the scripts and synthetic files. Eight metadata captures were published
byte-identically but were not re-run in this worker; see
[`REPRODUCTION.md`](REPRODUCTION.md).

## Recovered oracle output

`oracle-synthetic-results.txt` is cited in [foundation storage](../../../../docs/diff/foundation-storage.md) and
`schema-stock-map.md`, but the original file in the capture directory was
empty (0 bytes; SHA-256 of the empty string). The recorded run output was in
another run-log file in the same directory. The published
`oracle-synthetic-results.txt` is a byte-identical copy of that run log
(SHA-256 `750021e8a4446ec490917322ccc7af2520a6dc845de07c707d454708e7d42b03`).
The claim about a 5-unit receipt and a 2-unit delivery rests on that output,
not on the empty file.

`oracle-synthetic.py` (SHA-256
`3bd31738e45aae0331026e9df08124add2d2ff932d89ec5122f2b299d7185d73`) and
`direction-synthetic.py` (SHA-256
`3e469999dcef1c36331ad9b2f491e3a9ebcc46a5f54ef310b20964684bb15cf5`) are
synthetic-only scripts. They create their own product and roll back the
transaction. They read no legacy data and write no persistent rewrite value.

## Reproduction procedure

The single executable procedure is in
[`REPRODUCTION.md`](REPRODUCTION.md). It is not repeated here. It pins the
image by digest, creates a fresh isolated workspace before any side effect,
refuses existing files and symlinked or in-repo paths, waits for each new
PostgreSQL instance, writes all output inside that workspace, and removes only
a container whose full ID and run label match the current run. No external
runner interface is assumed. Do not remove the workspace automatically.

## Reproduction results in this worker

A fresh, uniquely named disposable PG17 container was used on 2026-11-28 to
re-run `oracle-synthetic.py`. It reported the same six lines as the recovered
output: receipt `done`, move `done`, one quant of `5.0`, delivery `done`, and
`3.0` after delivery. The server reported `PostgreSQL 17.12 (Debian
17.12-1.pgdg13+1)`. The container was removed after the run.

The direction capture and the UTM metadata capture were also re-run in fresh
containers with different unique names and ports. The direction output matched
the published file exactly, and the UTM capture produced an empty diff. Exact
commands and results are in [`REPRODUCTION.md`](REPRODUCTION.md). The other
eight metadata captures were published byte-identically but were not re-run.

## Limits

- A capture reproduces only for the recorded addon set, source commit, and
  server version. A different set can change extensions, indexes, and fields.
- Focused-ledger test-pass statements are reports from earlier workers. They were
  not run again in this documentation task. No parity claim is made from them.
- The synthetic oracle is a future comparison target. The rewrite implements
  no receiving, delivery, balance, reservation, valuation, or import behavior.
- The analytic storage decision is recorded in [ADR 0015](../../../../docs/adr/0015-analytic-relational-plan-storage.md); the tax storage decision is in [ADR 0010](../../../../docs/adr/0010-odoo-shaped-tax-storage.md). This evidence does not establish behavioral parity.

## Odoo 20 metadata capture (C1, C2, C3, C14; historical)

Historical result only; this directory is not a safe reproduction procedure. The checked-in runner uses fixed container and network names, removes containers by name on exit, tolerates network-creation failure, and does not remove the network. A pre-existing container with either fixed name can be removed. The runner also expects `odoo-capture:tmp` but the README gives no image-build command. Do not run it until ownership-checked unique resources and cleanup replace that runner. The capture source commit was not recorded, so its exact source cannot be reproduced from this record. Only structure and counts are committed.

## Checked-in runner (do not run)

- The `odoo20-capture/Dockerfile` and `odoo20-capture/scripts/run-install.sh` record the historical setup. The runner expects the local image tag `odoo-capture:tmp` and has no build step; its fixed-name cleanup is unsafe. It is not a supported reproduction command.
- Result: `632 modules loaded in 293.31s, 343457 queries`. No ERROR or CRITICAL log lines. `ir_module_module`: 632 installed, 37 uninstalled (the 36 test-only addons plus `test_translation_mode`; all in the non-production list), 21 uninstallable (placeholder rows such as `accountant`, `helpdesk`, `web_studio`, `voip`: no source directory in odoo-old; the list also has `iot_drivers`, whose manifest is not installable).
- First attempt failed on `account_peppol` (missing `phonenumbers`). Fixed by adding it to the image.
- Full logs are not committed (they run to tens of thousands of lines).

## Files

| File | Content |
| --- | --- |
| `odoo20-capture/c1-tables.txt` | 1,335 base-table names in `public` |
| `odoo20-capture/c1-diff.csv` | 2 tables the scan expected and the DB lacks; 389 tables in the DB that are not among the scan's 948 (with explanation) |
| `odoo20-capture/c2-columns.csv` | table, column, type, nullable for all 14,555 columns (no data rows) |
| `odoo20-capture/c2-scan-columns-not-in-db.csv` | 116 of the report's 7,181 "missing" columns that do not exist in the DB |
| `odoo20-capture/c3-views.txt` | 24 view names. `pg_matviews` is empty |
| `odoo20-capture/c14-counts.tsv`, `odoo20-capture/c14-sites.txt` | static raw-DDL grep counts and file:line sites (tests excluded) |
| `odoo20-capture/scripts/` | install script, SQL, extension-count query, C14 grep |

## Results against the static analysis

| Claim | Static figure | Measured | Verdict |
| --- | --- | --- | --- |
| C1 stored tables, production addons | 948 | 1,335 base tables = 946 of the 948 + 389 others | Mostly confirmed, 2 false positives. See below |
| Tables the scan missed | 0 | 0 unexplained. All 389 extras are in the scan's own excluded list: 237 transient + 145 transient m2m (382), plus 7 unmapped-base "runtime-created" (registry.py) tables | Confirmed: no table was missed |
| Tables the scan listed that do not exist | 0 | 2: `hr_employee_category_res_users_rel`, `res_partner_bank_res_users_rel` | Wrong (2 of 948, 0.2%). Both come from `res.users` many2many fields built with `**related_employee_field(...)` (related, not stored) |
| `cluster-assignments.csv` set equals the report | 948 | The historical report says the sets were identical. The CSV is not in the repository. | Reported; exact set comparison cannot be checked from the published artifacts. |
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
