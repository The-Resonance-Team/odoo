# SCHEMA-INVENTORY.md — ticket #5

Complete inventory of the **verified temporary Odoo Server 20.0 + PostgreSQL snapshot**, not of the whole
Odoo product. Every number below is measured from [`schema/snapshots/catalog.txt`](schema/snapshots/catalog.txt)
or from an artifact linked in this file. Nothing is inferred from memory, and no schema is invented.

**Status:** snapshot, classification and Prisma-v7 migration path are verified. This is **not** a claim of
100% Prisma coverage, full no-loss migration, or full coverage of the 674 addons that are not installed in the
snapshot. Those stay open for tickets #6, #7, #8 and #9.

## Evidence and provenance

| Item               | Verified value                                                                                                                                                                                                                                                                     |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source system      | Odoo Server 20.0 at `/home/xiro/workspace/odoo-rewrite/odoo-old` (original, read only)                                                                                                                                                                                             |
| Snapshot           | temporary database `odoo_schema_temp`, PostgreSQL 17.10 (Ubuntu 17.10-1.pgdg24.04+1)                                                                                                                                                                                               |
| Endpoint           | localhost port 5433, cluster `17/main`; database encoding UTF8, collation/ctype `en_US.UTF-8`                                                                                                                                                                                      |
| Odoo init          | `-i base --without-demo=1`; **16 modules installed** (listed below)                                                                                                                                                                                                                |
| DB size            | 22 MB; 136 base tables, 1318 columns, 2 SQL views                                                                                                                                                                                                                                  |
| Artifacts captured | 2026-11-28; read-only queries and `pg_dump` only; verified DB never modified                                                                                                                                                                                                       |
| Prisma             | 7.10.1, `prisma-client` generator, `previewFeatures = ["partialIndexes"]`                                                                                                                                                                                                          |
| Environment note   | The supplied verified snapshot runs on this machine's **native** PostgreSQL 17 cluster, not a repo `docker-compose.yml` (none exists here). This task did not install or start a native server; the existing temp snapshot was used as instructed and no existing DB was modified. |

Snapshot artifact checksums are in [`schema/snapshots/CHECKSUMS.sha256`](schema/snapshots/CHECKSUMS.sha256).

## Linked artifacts

| Artifact                                                                                                                                                         | Contents                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| [`schema/snapshots/odoo_schema_temp-full.sql`](schema/snapshots/odoo_schema_temp-full.sql)                                                                       | full `pg_dump` — **schema + data** (37,123 lines)                                                        |
| [`schema/snapshots/odoo_schema_temp-full.dump`](schema/snapshots/odoo_schema_temp-full.dump)                                                                     | same full dump, custom format (restorable with `pg_restore`)                                             |
| [`schema/snapshots/odoo_schema_temp-schema.sql`](schema/snapshots/odoo_schema_temp-schema.sql)                                                                   | schema-only `pg_dump` (18,698 lines — matches the supplied baseline except the random `\restrict` token) |
| [`schema/snapshots/odoo_schema_temp-data.sql`](schema/snapshots/odoo_schema_temp-data.sql)                                                                       | data-only `pg_dump` (18,452 lines)                                                                       |
| [`schema/snapshots/odoo_schema_temp-data-warnings.log`](schema/snapshots/odoo_schema_temp-data-warnings.log)                                                     | 14 `pg_dump` warnings about circular foreign keys (12 tables)                                            |
| [`schema/snapshots/catalog.sql`](schema/snapshots/catalog.sql) / [`catalog.txt`](schema/snapshots/catalog.txt)                                                   | exact read-only `information_schema` + `pg_catalog` queries and their recorded output                    |
| [`schema/snapshots/view-definitions.txt`](schema/snapshots/view-definitions.txt)                                                                                 | definitions of the two SQL views                                                                         |
| [`schema/snapshots/prisma/schema.prisma`](schema/snapshots/prisma/schema.prisma)                                                                                 | Prisma 7 introspection output: 136 models, 0 views, 0 enums                                              |
| [`schema/snapshots/prisma/prisma.config.ts`](schema/snapshots/prisma/prisma.config.ts)                                                                           | v7 config; datasource URL comes from the environment, not from `schema.prisma`                           |
| [`schema/snapshots/prisma/db-pull.log`](schema/snapshots/prisma/db-pull.log)                                                                                     | complete, unedited `prisma db pull` warning output                                                       |
| [`schema/snapshots/prisma/migrations/20261128060000_init_snapshot/migration.sql`](schema/snapshots/prisma/migrations/20261128060000_init_snapshot/migration.sql) | generated baseline migration, hand-edited for Prisma-unsupported objects                                 |
| [`schema/snapshots/prisma/migrations/migration_lock.toml`](schema/snapshots/prisma/migrations/migration_lock.toml)                                               | `provider = "postgresql"`                                                                                |

## 1. Object inventory

All counts are from the `public` schema of `odoo_schema_temp`.

| Object                                             | Count            | Notes                                                                                                          |
| -------------------------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------- |
| Base tables (`relkind='r'`)                        | 136              | includes 5 inherited children and 21 `*_rel` tables                                                            |
| Columns                                            | 1318             | 945 nullable, 134 with a default, **0 generated**, 0 with a non-default collation                              |
| SQL views                                          | 2                | `res_device`, `res_session`; full definitions linked above                                                     |
| Materialized views                                 | 0                |                                                                                                                |
| Sequences                                          | 108              | all 108 are owned by a table column; none standalone                                                           |
| Indexes                                            | 291              | all btree; 14 partial; 1 expression index                                                                      |
| Constraints                                        | 549              | 136 primary keys, 361 foreign keys, 34 unique, 18 check, **0 exclusion**                                       |
| Triggers                                           | 1444             | **0 user triggers**; all 1444 are internal FK-enforcement triggers                                             |
| Functions/procedures in `public`                   | 0                | extension functions only                                                                                       |
| Custom types                                       | 0                | 0 enum/domain/range; `pg_type` composite entries are implicit table row types                                  |
| Extensions                                         | 1                | `plpgsql` only                                                                                                 |
| RLS policies / enabled tables                      | 0 / 0            |                                                                                                                |
| Foreign tables / publications / non-internal rules | 0 / 0 / 0        |                                                                                                                |
| Column data types                                  | 10               | varchar 313, integer 547, timestamp 225, boolean 105, text 46, jsonb 51, float8 10, bytea 9, numeric 8, date 4 |
| Transaction isolation                              | `read committed` | both `default_transaction_isolation` and `transaction_isolation`                                               |

### Notable PostgreSQL structures

- **Table inheritance:** `ir_actions` is a parent with 5 children (`ir_act_window`, `ir_act_url`,
  `ir_act_client`, `ir_act_server`, `ir_act_report_xml`). Direct rows in the parent: **0**; rows visible
  through the parent: **91**. A Prisma-only migration that creates five independent tables silently changes
  query semantics; the hand-edited migration restores `INHERITS`.
- **Expression index:** `res_partner__barcode_index` on `((barcode IS NOT NULL)) WHERE (barcode IS NOT NULL)`.
- **Partial indexes:** 14; Prisma reproduces 13 via the `partialIndexes` preview, and omits the expression
  index (see `db-pull.log`).
- **Check constraints:** 18, all listed in `catalog.txt`; Prisma warns they are not supported by Prisma Client.
- **`NULLS NOT DISTINCT`:** 2 unique indexes on `res_currency_rate` (`..._unique_name_per_day` and
  `..._reversed_unique_name_per_day`); absent from Prisma's generated diff and restored by hand-edited SQL.
- **Circular foreign keys:** 12 tables (14 `pg_dump` warnings), including `res_partner`, `res_users`,
  `res_company`, `ir_ui_view`, `ir_model_fields`. The **full** dump restores them; the data-only dump needs
  `--disable-triggers` or a full restore. This is a migration-order fact, not a failure.
- **Comments:** 1176 `COMMENT ON` statements (tables, columns, constraints, indexes) — a large part of
  Odoo's field labels. Prisma warns they need additional migration setup.

## 2. Odoo registry, addons and custom schema

Installed modules (16): `api_doc`, `auth_passkey`, `auth_totp`, `base`, `base_import`,
`base_import_module`, `base_report_wkhtmltox`, `base_setup`, `bus`, `html_editor`, `iap`,
`mysubscription`, `rpc`, `web`, `web_tour`, `web_unsplash`.

| Registry fact                                    | Value                                                                                                                                                          |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ir_module_module` rows                          | 690 total: 16 installed, 653 uninstalled, 21 uninstallable                                                                                                     |
| `ir_model` rows                                  | 150: 82 non-transient/non-abstract, 28 transient, 40 abstract                                                                                                  |
| `ir_model_fields` rows                           | 1901                                                                                                                                                           |
| `ir_model_data` rows                             | 7281; **0** rows from a non-installed/custom module                                                                                                            |
| Manual fields / `x_` fields                      | 0 / 0                                                                                                                                                          |
| `ir_ui_view` rows                                | 260 (QWeb views, distinct from the 2 SQL views)                                                                                                                |
| `ir_sequence` rows                               | 0 (runtime sequences are not instantiated in this no-demo snapshot)                                                                                            |
| Physical tables matching non-transient models    | 71                                                                                                                                                             |
| Physical tables matching transient models        | 28                                                                                                                                                             |
| Unmatched physical tables                        | 37: 21 `*_rel`, 5 inherited children, 11 internal/legacy (`ir_actions`, `ir_act_window_view`, `module_country`, `rel_modules_langexport`, 7 `orm_signaling_*`) |
| Tables with no live rows (`pg_stat_user_tables`) | 75, mostly transient/wizard/auxiliary tables — not proof of dead code                                                                                          |

`mysubscription` is a bundled Odoo addon (`__manifest__.py`: author "Odoo S.A.", `auto_install: True`),
installed through the normal module mechanism. It is **not** a customer custom module.

## 3. Classification

| Class                  | Findings in this snapshot                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Static**             | 136 tables / 1318 columns / 2 views / 108 sequences / 291 indexes captured byte-for-byte in the full dump; 16 installed Odoo 20.0 addons from the original source tree.                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Dynamic**            | 150 registry models, 1901 registry fields, 28 transient models, 21 M2M tables, 5 inherited children, 108 ORM-created id sequences, 260 QWeb views. Odoo creates/drops tables, columns, constraints and indexes at runtime: e.g. `odoo/addons/base/models/ir_model.py` issues `CREATE TABLE`, `DROP TABLE`, `ALTER TABLE ... DROP COLUMN`, `ALTER TABLE ... RENAME COLUMN` and `DROP INDEX`; `ir_sequence.py` issues `CREATE SEQUENCE`; `auth_totp` and `auth_passkey` issue `ALTER TABLE ... ADD COLUMN`. A typed Prisma schema cannot follow runtime model creation without a regeneration/migration step. |
| **Custom**             | None observed: 0 manual fields, 0 `x_` fields, 0 `ir_model_data` rows from a module that is not installed. `mysubscription` is bundled Odoo code.                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **Dead**               | Unresolved: 674 addons present in the source tree are not installed; 75 tables have no live rows but include legitimate transient tables. Do not delete or declare dead without ticket #21 evidence.                                                                                                                                                                                                                                                                                                                                                                                                        |
| **Unknown**            | The reported "Prisma `tsvector` warning" did not reproduce here (see §5). Schema of non-installed addons is not in this snapshot. Full cross-addon raw-SQL coverage is not claimed.                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **Raw-SQL-only**       | Odoo 20.0 still executes raw SQL: 311 Python files use `cr.execute`/`_cr.execute`/`env.cr.execute`, 82 use `env.execute_query` across `odoo/` and `addons/`; 44 files do so among the 16 installed modules. Advisory locks are used in `odoo/orm/registry.py` and `odoo/addons/base/models/ir_module.py` (`pg_advisory_lock(_shared)`, `pg_advisory_xact_lock_shared(hashtext('registry_loading'))`). `LISTEN`/`NOTIFY`/`pg_notify` are used by `addons/bus/bus_dispatcher.py`, `addons/bus/models/bus.py`, `odoo/addons/base/models/ir_cron.py` and `odoo/service/server.py`.                              |
| **Prisma-unsupported** | Table inheritance (1 parent + 5 children); 18 check constraints; 2 SQL views; 1 expression index; 2 `NULLS NOT DISTINCT` unique indexes; 1176 database comments; circular FKs that break standalone data-only restore; all raw-SQL/advisory-lock/NOTIFY behaviour above.                                                                                                                                                                                                                                                                                                                                    |

## 4. Prisma v7 verification

Commands were run with Prisma **7.10.1** against a copy of the introspected schema and temporary throwaway
databases (all throwaway databases were dropped; only `odoo_schema_temp` remains).

| Check                                                                                           | Result                                                                                                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `prisma db pull`                                                                                | OK, 136 models written in ~180 ms. Warnings captured in full in `db-pull.log`: 1 inherited table (`ir_actions`), 18 unsupported check constraints, 1176 database comments, 1 unsupported expression index (`res_partner__barcode_index`).         |
| `prisma validate`                                                                               | OK — "The schema at prisma/schema.prisma is valid".                                                                                                                                                                                               |
| `prisma format --check`                                                                         | OK — "All files are formatted correctly".                                                                                                                                                                                                         |
| v7 syntax                                                                                       | Generator is `prisma-client` (not legacy `prisma-client-js`); source-tree output; datasource block has only `provider = "postgresql"` — URL lives in `prisma.config.ts`; `partialIndexes` preview enabled. No `enum`/`view` blocks were invented. |
| `prisma migrate diff --from-empty --to-schema ... --script`                                     | OK, 3667 lines; includes the 13 supported partial indexes, omits the 5 unsupported objects above.                                                                                                                                                 |
| Hand-edited `migration.sql`                                                                     | Generated SQL plus hand-written DDL for inheritance, 18 checks, 2 views, 1 expression index, 2 `NULLS NOT DISTINCT` indexes and 1176 comments.                                                                                                    |
| `prisma migrate deploy` on a fresh temp DB                                                      | OK; reproduced 136 domain tables, 1318 columns, 2 views, 18 checks, 5 inheritance links, 1 expression index, 2 `NULLS NOT DISTINCT` indexes; only extra table is Prisma's own `_prisma_migrations` (1 table, 8 columns).                          |
| `prisma migrate diff --from-migrations migrations --to-schema prisma/schema.prisma --exit-code` | Exit 0 — "No difference detected" (with `migration_lock.toml` and a shadow DB). This is the CI drift gate.                                                                                                                                        |

**No claim of 100% Prisma.** Prisma remains the ORM/schema/migration tool; PostgreSQL remains the database;
unsupported database semantics are carried as explicit hand-edited SQL inside the migration file, because
`prisma migrate deploy` runs migration files only.

### The reported `tsvector` warning — investigated, not hidden

- `odoo_schema_temp` has **zero** columns of type `tsvector`, and `information_schema.columns` shows only
  the 10 types listed above; no `tsvector` warning appeared in the reproduced `prisma db pull` run.
- A source search for `to_tsvector`, `tsvector`, `tsquery`, `plainto_tsquery` and `websearch_to_tsquery` in
  Odoo 20.0 Python/SQL files returned **no matches**.
- Context7 Prisma 7.10.1 docs (`/prisma/orm`, "Full-text search on PostgreSQL") state that the PostgreSQL
  full-text-search preview remains limited and recommend **raw SQL or TypedSQL with `tsvector`/`tsquery`
  and a GIN index**.
- Conclusion: the warning belongs to a possible future addon/schema, not to this verified snapshot. If such
  columns appear, they must be handled as raw SQL, never silently mapped or dropped. This is recorded as
  unknown/open, not as a passed check.

## 5. Ownership and boundaries

- Per resolved ticket #10 the eventual single schema owner is `@odoo/pkg-db`. `packages/pkg-db` does **not**
  exist in this repo, so ticket #5 did **not** create a stub package, wire a Prisma project into a package,
  or move production ownership. All Prisma files here are **snapshot evidence** under `schema/snapshots/`.
- No Odoo + Prisma dual schema mutation: Odoo was used only to establish the supplied snapshot; all
  verification writes went to throwaway databases that were dropped.
- No Python runtime, Python shim, old runtime or stale generated client was added to the rewrite repo.
- Raw SQL for Prisma-unsupported PostgreSQL is kept inside the hand-edited migration artifact, so a future
  package owner can adopt it without re-deriving it.

## 6. Reproduction

```sh
# Snapshot (read-only against the verified temp DB)
PGPASSWORD=<temp-password> pg_dump -h localhost -p 5433 -U <user> -d odoo_schema_temp \
  --no-owner --no-privileges -Fp -f odoo_schema_temp-full.sql
PGPASSWORD=<temp-password> pg_dump -h localhost -p 5433 -U <user> -d odoo_schema_temp \
  --no-owner --no-privileges -Fp --schema-only -f odoo_schema_temp-schema.sql
PGPASSWORD=<temp-password> pg_dump -h localhost -p 5433 -U <user> -d odoo_schema_temp \
  --no-owner --no-privileges -Fp --data-only -f odoo_schema_temp-data.sql

# Catalog
PGPASSWORD=<temp-password> psql -h localhost -p 5433 -U <user> -d odoo_schema_temp \
  -F '|' -Atf schema/snapshots/catalog.sql > schema/snapshots/catalog.txt

# Prisma (throwaway DB only)
DATABASE_URL='postgresql://<user>:<password>@localhost:5433/odoo_schema_temp' \
  ./node_modules/.bin/prisma db pull
./node_modules/.bin/prisma validate
./node_modules/.bin/prisma format --check
./node_modules/.bin/prisma migrate deploy   # fresh throwaway DB, never the snapshot
./node_modules/.bin/prisma migrate diff \
  --from-migrations migrations --to-schema prisma/schema.prisma --exit-code
```

Credentials for the temporary snapshot are deliberately not stored in this repo.
