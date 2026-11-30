# Schema state findings (read-only investigation)

Repo: `/home/xiro/workspace/odoo-rewrite/odoo`. Old Odoo 20 source: `/home/xiro/workspace/odoo-rewrite/odoo-old`.
Nothing was edited except this file. I did not run build, lint or tests; test status below comes from the existing `.turbo` logs.

## 1. Summary

- **A rewrite already exists and is not greenfield.** `packages/pkg-db/prisma/` holds a multi-file Prisma 7.10.1 schema with 131 models, 0 enums, 0 `Unsupported` fields and 29 migrations. It covers 7 of 632 production Odoo addon candidates (`base`, `mail`, `product`, `uom`, `sales_team`, `utm`, `stock`) with partial storage. Source: `packages/pkg-db/docs/community-schema-scope.md`.
- **"Rewrite from the old schema using PG 19 syntax" is therefore two different jobs.** (a) Extend coverage to the other 625 addons. (b) Modernise what is already mapped. The repo's own docs say PG 19 is only the *runtime target*; no PG 19-specific DDL is used anywhere today.
- **PG 19 is released** (release date 2026-11-19, [PG 19 release notes](https://www.postgresql.org/docs/19/release-19.html)). Most of the "new" syntax in the brief is actually **PG 18**, not 19: virtual generated columns, `uuidv7()`, `WITHOUT OVERLAPS`/`PERIOD`, `NOT ENFORCED` on CHECK/FK, `OLD/NEW` in `RETURNING` ([PG 18 release notes](https://www.postgresql.org/docs/release/18.0/)). PG 19 itself adds `ALTER CONSTRAINT ... [NOT] ENFORCED` for CHECK, `INSERT ... ON CONFLICT DO SELECT ... RETURNING`, `REPACK`, faster FK checks, bytea<->uuid casts, `IS JSON` on domains. It adds almost nothing for schema modelling.
- **Prisma cannot express most of that syntax in the schema.** Prisma 7.10.1 (pinned) has no generated-column, `WITHOUT OVERLAPS`, `NOT ENFORCED` or CHECK syntax. These must go into hand-edited migration SQL, which the repo already does. `@default(uuid(7))` is client-side generated (Prisma 5.18+), not `uuidv7()`. Prisma 8 (npm `latest` = `8.0.0-rc.36`, a release candidate) replaces `schema.prisma` with `contract.prisma`, has CHECK/RLS/expression-index support, and changes `@default` semantics. Upgrading is a separate decision.
- **Coverage today:** 63 of 136 base-snapshot tables have partial mappings; 73 are unmapped. The 67-addon profile saw 521 tables. Addon tables beyond the 7 are unmapped.
- **No scanning agents or workflows exist** (no `.kiro/`, `.agents/` (before this file), `.claude/`, no skills in repo). `scripts/move-db-docs.ts` is a throwaway docs codemod.

## 2. Evidence

### 2.1 Prisma schema location and config

- Files: `packages/pkg-db/prisma/schema.prisma` (generator and datasource only) plus 30 files in `packages/pkg-db/prisma/models/*.prisma`. Multi-file works through `defineConfig({ schema: 'prisma' })` in `packages/pkg-db/prisma.config.ts` (directory form). `prisma/migrations/` has 29 dirs plus `migration_lock.toml`.
- Generator: `provider = "prisma-client"`, `output = "../src/generated/prisma"`, `previewFeatures = ["partialIndexes"]`. Datasource: `provider = "postgresql"`, URL from env (`DATABASE_URL`, `SHADOW_DATABASE_URL` in `prisma.config.ts`). No `multiSchema`, no `@@schema`.
- Driver: `@prisma/adapter-pg` 7.10.1, `@prisma/client` 7.10.1, `pg` 8.23.1 (`packages/pkg-db/package.json`). Installed `prisma` is 7.10.1; npm dist-tag `prev` = 7.10.1, `latest` = 8.0.0-rc.36.
- Counts (grep of `models/*.prisma`): 131 models, 0 enums, 0 `Unsupported`, 741 `@map(` field maps, 0 `@@map` (table names are quoted PascalCase), 89 `@default(autoincrement())` (BIGSERIAL), 54 `Json` fields, 186 `DateTime @db.Timestamp(6)` (no `timestamptz`), 40 `@db.Decimal`, 11 `Float`, 251 `@@index`, 41 `@unique/@@unique`.
- Largest files: `products.prisma` (17 models), `actions.prisma` (13), `product_pricing.prisma` and `locale.prisma` (7 each), `technical_metadata.prisma` (7).
- Historical introspection baseline: `schema/snapshots/prisma/schema.prisma` (136 models, 0 enums) and `schema/snapshots/prisma/migrations/20261128060000_init_snapshot/migration.sql`. These are evidence, not the active schema.

### 2.2 Old Odoo schema source and mapping coverage

- Source checkout: `/home/xiro/workspace/odoo-rewrite/odoo-old` (`addons/` has 655 directories, `odoo/addons/` has `base` plus 15 test addons). Manifest scan: 670 addons = 632 production candidates, 36 test-only, 1 dev tool, 1 non-installable (`iot_drivers`). 240 localization-named addons (237 production). Source: `community-schema-scope.md`.
- Model scan: 1,643 named classes, 2,601 extension declarations (not table counts).
- SQL evidence (all under `schema/snapshots/`, local only, not in the public PR, contain password hashes and a DB secret): `odoo_schema_temp-schema.sql` (18,698 lines), `-full.sql`, `-full.dump`, `-data.sql`, `catalog.txt`, `view-definitions.txt`. Captured on PG 17.10, `-i base --without-demo`, 16 modules, 136 tables, 1,318 columns, 2 views, 108 sequences, 291 indexes, 549 constraints (18 CHECK, 0 exclusion), 5 inherited child tables of `ir_actions`, 0 user triggers/functions/enums (`SCHEMA-INVENTORY.md`).
- Reference profiles (PG 17.12 Docker): core 67 addons / 521 tables (`odoo-reference-core.md`); product (`odoo-product-reference-pg17.md`, PG17 vs PG19 compared: only difference is PG 19 lists 60 NOT NULL catalog constraints versus 7 on PG 17, no real schema change); salesteam, utm, stock, warehouse, quant and move captures cited in `docs/DIFF.md` (28/30/43 addon profiles). Most raw `*-ref-pg17.txt` files are cited but not in the repo.
- Per-slice storage maps in `packages/pkg-db/docs/`: foundation, uom, product, attachment, sequences-product-extensions, technical-metadata, actions, cron, ui-report-filter-export, embedded-actions-defaults, mail-foundation, sales-team, utm, stock (14 maps, 1,708 lines in total docs).

| Planning family (from `community-schema-scope.md`) | Addons | Status |
| --- | ---: | --- |
| Foundation | 30 | `base` partial |
| Communication platform | 31 | `mail` partial |
| Product catalog | 8 | `uom`, `product` partial |
| Accounting and analytic | 16 | none; tax config blocked by `rule:prisma:no-runtime-statutory-config` |
| Sales, CRM, PoS | 91 | `sales_team` partial |
| Inventory, procurement, manufacturing | 34 | `stock` partial |
| People, projects, operations | 45 | none |
| Website, marketing, events | 79 | `utm` partial |
| Payment and delivery | 27 | none |
| Other platform | 34 | none |
| Localization | 237 | none |
| Test (36), dev tool (1), non-installable (1) | 38 | preserve purpose / open |

### 2.3 PostgreSQL features: used today vs available

Used in the 29 migrations (grep, ~4,050 SQL lines): BIGSERIAL ids (89), `timestamp(6)`, `jsonb` (61 mentions; translated fields stored as JSON), 55 CHECK mentions (one `NOT VALID` CHECK on `Country.code`), 1 `NULLS NOT DISTINCT` (`20261128070000_foundation`), partial indexes (31 `WHERE`), 3 raw-SQL partial indexes via Prisma `where: raw(...)`, a few `GENERATED`/`IDENTITY` mentions that are comments or constraint names, only 5 `TRIGGER` hits (all the `CronTrigger` table). No `uuid`, no virtual/stored generated columns, no `WITHOUT OVERLAPS`, no `NOT ENFORCED`, no exclusion constraints, no extensions, no `INHERITS` (ADR 0002 replaced it with facets), no domains or enums, no `COMMENT ON`.

PG 19 runtime is already wired: `docker-compose.yml` and `.github/workflows/ci.yml` use `postgres:19`; `docs/DIFF.md` "Approved target differences" says "separate PostgreSQL 19 database and generated 64-bit IDs".

| Feature | Introduced | Status | Prisma 7.10.1 | Relevance |
| --- | --- | --- | --- | --- |
| Virtual generated columns (`GENERATED ALWAYS AS (...)`, virtual is default) | PG 18 | GA | not in PSL; migration SQL only, and Prisma sees them as writable columns | Odoo `store=True` computed fields are application-computed, snapshot has 0 generated columns. Low value, and parity risk. |
| `uuidv7()` | PG 18 | GA | `@default(uuid(7))` is client-side; `dbgenerated("uuidv7()")` works | DIFF.md approves BigInt ids. UUID would be a new ID decision. |
| `WITHOUT OVERLAPS` / `PERIOD` | PG 18 | GA (needs `btree_gist` for non-range columns) | not expressible | Candidate for currency rates, pricelist and validity ranges. Odoo does not enforce it, so it would be a new rule. |
| `NOT ENFORCED` CHECK/FK | PG 18; `ALTER CONSTRAINT ... [NOT] ENFORCED` for CHECK is PG 19 | GA | not expressible | Could replace `NOT VALID` for the country-code check semantics. Different meaning (never enforced vs not yet validated). |
| Identity columns (`GENERATED ... AS IDENTITY`) | PG 10 | GA | `autoincrement()` emits BIGSERIAL, not IDENTITY | Cleaner than serial; Prisma 7 does not emit it. Needs migration SQL rewrite, risky for Prisma drift checks. |
| `MERGE`, `MERGE ... RETURNING`, `OLD/NEW` in `RETURNING` | MERGE PG 15; RETURNING PG 17; OLD/NEW PG 18 | GA | Raw SQL only (`$queryRaw`) | Importer/upsert use only. |
| `INSERT ... ON CONFLICT DO SELECT ... RETURNING` | PG 19 | GA | raw SQL only | Get-or-create for importer. |
| SQL/JSON (`JSON_TABLE`, `JSON_QUERY`, ...) | PG 17 | GA | raw SQL only | Not a schema feature. PG 19 adds jsonpath string methods and `IS JSON` on domains. |
| `NULLS NOT DISTINCT` unique | PG 15 | GA | via migration SQL (already used) | In use. |
| `REPACK`, `pg_plan_advice`, `WAIT` | PG 19 | GA | n/a | Operations only. |

Sources: [PG 19 release notes](https://www.postgresql.org/docs/19/release-19.html), [PG 18 release notes](https://www.postgresql.org/docs/release/18.0/), [Prisma changelog 5.18 native UUIDv7](https://www.prisma.io/changelog/2024-08-08), [Prisma 7 unsupported database features](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/unsupported-database-features), [Prisma 8 advanced PostgreSQL](https://www.prisma.io/docs/orm/contract-authoring/advanced-postgresql). I did not find official Prisma docs stating "PG 19 support"; the supported-databases page lists "PostgreSQL 9.6+". Treat PG 19 compatibility of Prisma 7.10.1 as evidenced only by this repo's CI (PG 19 service, migrate deploy plus integration tests); I did not run it.

### 2.4 Validation tooling

- Root `package.json`: `bun fmt` (oxfmt), `bun lint` (oxlint, `--max-warnings=0`), `bun lint:boundaries` (`depcruise packages`, `.dependency-cruiser.cjs`), `bun check` (turbo, tsc 7.0.2), `bun run test` (turbo). Pre-commit (Husky): lint-staged, `bun fmt --staged`, lint, boundaries, check. Full tests run in CI only.
- CI (`.github/workflows/ci.yml`, `postgres:19` service): `bun --filter @odoo/pkg-db generate`, format check, lint, boundaries, typecheck, then `createdb odoo_shadow`, `prisma migrate deploy`, and `prisma migrate diff --from-migrations prisma/migrations --to-schema prisma --exit-code` (drift check), then unit tests (`turbo run test --concurrency=1`), then `bun --filter @odoo/pkg-db test:integration`, then build.
- `packages/pkg-db/package.json` `test` = `bun test --check --pass-with-no-tests`. `test:integration` hand-lists 54 files. Adding a test file requires editing this script; unlisted files silently do not run in CI.
- Unit tests (no DB): `tests/prisma-mapping.test.ts` (every camelCase scalar has snake_case `@map`), `tests/migration-history-guard.test.ts` + `tests/migration-history.ts` (fails closed if `EXPECTED_MIGRATIONS` and directories diverge), `tests/test-database.test.ts` (rejects unsafe DB URLs). Last `.turbo/turbo-test.log`: 13 pass, 0 fail.
- Integration tests: ~50 `tests/*.integration.ts` files, per slice (`*.integration.ts` for constraints, `*-upgrade.integration.ts` for populated upgrade from earlier migration, using `tests/upgrade-seed.sql`, `tests/migration-history.ts`). They require `SCHEMA_TEST_DATABASE_URL` pointing at `odoo_test*` on localhost.
- Change procedure used by the repo: edit `prisma/models/*.prisma` → hand-write or edit `prisma/migrations/<ts>_<name>/migration.sql` → add to `EXPECTED_MIGRATIONS` → add integration and upgrade tests → add file to `test:integration` → update `docs/schema-*-map.md` and `docs/DIFF.md` → CI drift check.
- Odoo-compat gate: AGENTS.md requires reading and updating `docs/DIFF.md` for every behavior/schema change.

### 2.5 Gaps, duplicates and naming inconsistencies

- **Naming:** table names are quoted PascalCase (no `@@map`), columns snake_case, and intentionally differ from Odoo names (`docs/DIFF.md`, "SQL naming"). Prisma field names often diverge from Odoo (`default_company_id` vs `company_id`, `tax_identifier` vs `vat`, `created_at` vs `create_date`). A mapping from Odoo to rewrite names exists only in the markdown maps, not machine-readable.
- **Model/enum:** 0 enums. Odoo Selection fields are stored as `String?` throughout (selections can be extended by addons, per DIFF.md). Odoo `Json` translated fields (54) are jsonb with no check on shape.
- **Audit columns:** `create_uid` and `write_uid` are deferred on every model (`schema-foundation-map.md`).
- **Nullability:** many columns are nullable because Odoo's DDL is (945 of 1,318 base columns nullable); `Boolean?` and `active Boolean? @default(true)` is common. This is a deliberate mirror (DIFF.md: "Existing optional columns stay nullable"). A stricter rewrite would contradict that.
- **Time:** `timestamp(6)` without time zone everywhere (Odoo stores naive UTC). `timestamptz` change would alter semantics; not decided anywhere.
- **Intentional duplicates:** `Role` (`res.groups`) vs `MailRole` (`res.role`) are separate on purpose (DIFF.md "Notification, activity, and mail role storage"). Do not merge.
- **Unenforced invariants:** one-and-only-one action facet (ADR 0002), default-company membership, hierarchy cycles, `parent_path`, role-inheritance cycles. All deferred to services.
- **Unmapped:** 73 base tables (list in `community-schema-scope.md`; e.g. `ir_module_module`, `ir_model_constraint`, `ir_mail_server`, `res_config_settings`, `auth_totp_*`, `bus_bus`, `iap_*`, `ir_asset`, `ir_logging`, `res_users_apikeys`, `res_users_settings`, `website`, wizards) and every table from 625 other addons. `docs/DIFF.md` marks accounting tax config as blocked.
- **Stale docs:** `SCHEMA-INVENTORY.md` says there is no `docker-compose.yml`; one exists now (DIFF.md already warns notes "may be stale"). `schema/snapshots/README.md` links to `../../SCHEMA-INVENTORY.md`, which was deleted from the root (git status ` D SCHEMA-INVENTORY.md`) and moved to `packages/pkg-db/docs/`. `scripts/move-db-docs.ts` is a "temporary codemod". `GLOSSARY-MAP.md` says reference resolution is not implemented.
- **Repo state:** the working tree is largely untracked (`apps/`, `packages/*`, `docs/DIFF.md`, glossaries, `docker-compose.yml` are all `??` in `git status`); only 8 commits exist. A schema rewrite would land on uncommitted work.
- **Raw evidence missing:** many `*-ref-pg17.txt` captures and the sensitive snapshot dumps are not in the public PR, so claims cannot be reproduced from the repo alone (stated in `docs/README.md`).

### 2.6 Existing agents/scripts/workflows for scanning

None. No `.kiro/`, `.claude/`, `.agents/` (this file creates it), no `scripts/` scanner (only `scripts/move-db-docs.ts`), no skill in repo. `docs/agents/*.md` (issue tracker, triage labels, domain docs) are agent configuration, not scanners. The only scanner behavior is manual: the AST/manifest scans cited in `community-schema-scope.md` (commit `67611077d3eee3553491e6e6a8afe5d538dbeb7b` of odoo-old) have no committed script.

## 3. Conclusions and recommendations

1. **Reframe the task.** The request "rewrite schema using PG 19 syntax" has little PG 19-specific payoff. Real levers are: coverage of the remaining addons, and a handful of PG 18/19 constraint features applied by hand in migrations. Recommend deciding first whether the goal is coverage, modernisation of existing slices, or both.
2. **Do not rewrite the 29 existing migrations.** `EXPECTED_MIGRATIONS` and upgrade tests pin history. Apply modernisation as new forward migrations, one per slice, with upgrade tests.
3. **Scanning agent design (if built):** a read-only agent that, per addon in dependency order, (a) lists stored fields from `odoo-old/addons/<name>/models/*.py` and `_sql_constraints`, (b) diffs against `prisma/models/*.prisma` and the slice map, (c) emits a coverage table. Output belongs in `packages/pkg-db/docs/`. Needs a machine-readable Odoo→rewrite name map first (today only in markdown).
4. **Where PG 18/19 syntax could pay off, in order of fit:** (a) `NOT ENFORCED`/`ENFORCED` in place of `NOT VALID` for `Country.code`-style checks, only if semantics are chosen deliberately; (b) `WITHOUT OVERLAPS` for date-ranged tables (currency rate, pricelist items), only if a DIFF.md entry approves the new rule; (c) identity columns instead of BIGSERIAL, only with Prisma drift check proof; (d) skip virtual generated columns, `uuidv7`, `MERGE`, SQL/JSON in schema (no Odoo equivalent, or runtime-only).
5. **Prisma version:** stay on 7.10.1 for the rewrite; evaluate Prisma 8 (`contract.prisma`, `@default` semantics change, RC only) as its own ticket. Every PG feature above goes through migration SQL either way.
6. **Verification gate for any schema change:** `bun --filter @odoo/pkg-db generate`, `bun lint`, `bun lint:boundaries`, `bun check`, then on a `postgres:19` disposable DB: `prisma migrate deploy`, `prisma migrate diff --from-migrations prisma/migrations --to-schema prisma --exit-code`, `bun --filter @odoo/pkg-db test:integration`. Update `docs/DIFF.md` in the same change.
7. **Housekeeping to propose:** fix the stale `schema/snapshots/README.md` link and `SCHEMA-INVENTORY.md` environment note; commit the untracked tree before changing schema; add an automatic check that every `tests/*.integration.ts` is listed in `test:integration`.

## 4. Open decisions I could not determine

- Is the aim to extend coverage to the other 625 addons, to modernise the 131 existing models, or both? What counts as "complete"?
- Which "new PG 19 syntax" does the user expect? Most of the list is PG 18. Which, if any, may add new constraint behavior beyond Odoo's (e.g. `WITHOUT OVERLAPS`) given DIFF.md's parity rule?
- Keep `BigInt` serial ids (DIFF.md approved) or move to identity/UUIDv7? Not decided.
- Keep `timestamp(6)` or move to `timestamptz`? Not decided anywhere.
- Stay on Prisma 7.10.1 or move to Prisma 8 RC? Is `previewFeatures = ["partialIndexes"]` acceptable long term?
- Whether PG 19 minor version used in CI is recorded: no. The PG 19 vs 17 comparison says the minor version was not recorded.
- Whether the local snapshot dumps in `schema/snapshots/` are to be used as source (sensitive, not public) or a fresh sanitized capture is made.
- How to handle the 2,601 extension declarations (fields added to existing models by later addons) in a static-first schema.
- Policy for custom/customer `x_` fields and runtime-created analytic-plan columns (DIFF.md: static-first; analytic design open).
- The `rule:prisma:no-runtime-statutory-config` conflict blocks tax configuration; no approval exists.
- Whether I should have verified that the working tree builds and passes tests: not done (read-only brief).
