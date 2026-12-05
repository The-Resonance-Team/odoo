# Contract map

This file answers GitHub issue #1: which externally observable boundaries must
the rewrite preserve, and what is the complete `CONTRACT-MAP`. It is an
inventory of boundaries. It is not proof that a boundary is ported, tested, or
implemented.

## Scope and evidence rules

- The source is the read-only Odoo Server 20 checkout at `../odoo-old`, relative
  to this repository root. The local checkout is commonly called `odoo-old/`. The source scan in
  `packages/pkg-db/docs/community-schema-scope.md:4-6` used Odoo commit
  `67611077d3eee3553491e6e6a8afe5d538dbeb7b`. This map reports that version.
  `odoo/release.py:15` reports `version_info = (20, 0, 0, FINAL, 0, '')`.
- `source:` means a statement I verified in that checkout. Every source claim
  has an exact path and line. Line numbers are from that checkout only.
- `decision:` means a selected target recorded in GitHub issues #1, #23, #27
  and later user decisions, or in a focused compatibility-ledger file such as
  `docs/diff/approved-targets.md`. Statements in focused ledger files and schema
  maps are claims to verify; they are not evidence of implementation.
- `docs/diff/INDEX.md` is navigation only. Follow its links to the focused record.
- `current:` is the state of the initial rewrite foundation at the time of
  writing. `apps/api/src/main.ts:9-35` boots a NestJS
  HTTP adapter with CSRF, validation and Swagger.
  `apps/api/src/app.module.ts` wires configuration, authentication,
  authorization, observation, throttling, mail, storage, Prisma and health.
  There is no business route, credential provider or sign-in route in that
  module. `packages/` contains `addon-uom`, `pkg-currency`, and `pkg-db`; the
  first two provide only pure calculation slices. There is no `pkg-contracts`
  package and no Next.js application.
- Default classification is `unknown`. I mark a function or addon `unknown`
  when I did not trace its behavior. I do not use `drop` or `preserve` as a
  substitute for missing evidence. `unknown` also covers a surface that is
  selected in principle but has no observed contract test.
- I did not open `schema/snapshots/**`, repository `.env` files, real Odoo data,
  or existing databases. I did not use an unscoped `git diff`. No credential or
  data dump is included here.

## Classifications

The vocabulary is from issue #1. A surface can carry a primary class and
secondary classes. The primary class is the disposition of the whole surface.

| Class                | Meaning in this map                                                      |
| -------------------- | ------------------------------------------------------------------------ |
| `port`               | Move behavior into the new stack with an observed contract as reference. |
| `preserve`           | Keep an external interface observable. Requires a contract test.         |
| `reuse external`     | Keep using a third-party implementation.                                 |
| `drop`               | Deliberate removal with a recorded decision. Not used as a default.      |
| `defer`              | Postponed, with the boundary still tracked. Not a drop.                  |
| `intentional-change` | Selected difference from Odoo 20. The change is recorded.                |
| `deadcode`           | Source exists but has no observable contract. Must be proven.            |
| `unknown`            | Not traced to an observed contract and not decided.                      |
| `out-of-scope-v1`    | Explicitly outside the first selected scope.                             |

## Summary of the 20 requested surfaces

| #   | Surface                                                     | Observed Odoo evidence                                                                                                                                                     | Selected target                                                       | Current status                                                     |
| --- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------ |
| 1   | HTTP                                                        | `odoo/http/dispatcher.py:226-313`; `odoo/http/routing_map.py:122-197`; `odoo/service/server.py:1558`                                                                       | Typed REST DTOs plus a thin Next.js BFF (`decision:`)                 | `intentional-change`; route parity `unknown`                       |
| 2   | JSON-RPC / XML-RPC                                          | `odoo/http/dispatcher.py:315-448`; `addons/rpc/controllers/xmlrpc.py:139,158`; `addons/rpc/controllers/jsonrpc.py:12`                                                      | Explicitly deferred, not dropped (`decision:`)                        | `defer`                                                            |
| 3   | CLI                                                         | `odoo/cli/command.py:19,115`; `odoo/cli/module.py:20-53`; `odoo/cli/db.py:35-185`; `odoo/cli/i18n.py:27-48`                                                                | No target decision found in reviewed sources                          | `unknown`                                                          |
| 4   | ORM                                                         | `odoo/orm/models.py:363,1432,2798,3658,3805,4088`; `odoo/orm/registry.py:86,289,435`                                                                                       | Prisma storage plus NestJS services (`decision:`)                     | `intentional-change` for storage; behavior `unknown`               |
| 5   | Addon / module API                                          | `odoo/modules/module.py:527-548`; `odoo/modules/loading.py:177-239`; `odoo/orm/registry.py:435`                                                                            | Static build-time addon set (`decision:`)                             | `intentional-change`; per-addon coverage `unknown`                 |
| 6   | Manifests                                                   | `odoo/modules/module.py:57-94,179-365,450-504`                                                                                                                             | Build-time manifest classification (`decision:`)                      | `unknown` beyond the scanned manifest graph                        |
| 7   | XML / QWeb                                                  | `odoo/addons/base/models/ir_ui_view.py:146-165,178-189,491`; `odoo/addons/base/models/ir_actions_report.py:239,263,270`                                                    | OWL/QWeb view descriptors explicitly deferred (`decision:`)           | `defer`; metadata storage partial                                  |
| 8   | Web assets                                                  | `odoo/addons/base/models/ir_asset.py:51,88-89,119-184`                                                                                                                     | No target decision found in reviewed sources                          | `unknown`                                                          |
| 9   | Database                                                    | `odoo/sql_db.py:190,398`; `odoo/modules/db.py:58`; `odoo/release.py:41`                                                                                                    | PostgreSQL 19, separate database, generated 64-bit IDs (`decision:`)  | `intentional-change`; import `unknown`                             |
| 10  | SQL                                                         | `odoo/sql_db.py:29,398,459`; `odoo/orm/models.py:2599,4741-4784`                                                                                                           | Prisma schema plus migrations (`decision:`)                           | `unknown` for generated SQL parity                                 |
| 11  | Migrations                                                  | `odoo/modules/migration.py:59-140`; `odoo/upgrade/`                                                                                                                        | Prisma migrations, no runtime DDL (`decision:`)                       | `port` partial; rollback parity `unknown`                          |
| 12  | Events / cron / jobs                                        | `odoo/addons/base/models/ir_cron.py:54-59,93-108,311-368`; `addons/base_automation/models/base_automation.py:129`                                                          | Cron semantics in the API over a `pkg-db` job table (`decision:`)     | `intentional-change`; execution `unknown`                          |
| 13  | Worker protocol                                             | `odoo/service/server.py:652,773,1279,1314,345-351`                                                                                                                         | No worker crate or package in v1 (`decision:`)                        | `intentional-change`; replacement protocol `unknown`               |
| 14  | Imports / exports                                           | `addons/base_import/models/base_import.py:130,192,1531`; `odoo/addons/base/models/ir_exports.py:9,160`                                                                     | No target decision found in reviewed sources                          | `unknown`; template storage partial                                |
| 15  | Reports / PDF                                               | `odoo/addons/base/models/ir_actions_report.py:36,49-53,447,663`; `odoo/tools/pdf/`                                                                                         | No target decision found in reviewed sources                          | `unknown`; paper metadata storage partial                          |
| 16  | Translations / timezone / ordering                          | `odoo/tools/translate.py:480,490`; `odoo/addons/base/models/res_lang.py:83-136`; `odoo/orm/fields_temporal.py:87-93,227-243`; `odoo/orm/models.py:88,470,4741`             | Preserve money, rounding and rate fallback goals (`decision:`)        | `unknown`; behavior not compared                                   |
| 17  | Auth / session / permissions / record rules / multi-company | `odoo/http/session.py:39,93-225`; `odoo/addons/base/models/res_users.py:313-396`; `odoo/addons/base/models/ir_access.py:56-86,308-326`; `odoo/orm/environments.py:238-300` | TypeScript access evaluator with fail-closed conversion (`decision:`) | `intentional-change`; evaluator `unknown`                          |
| 18  | Logs / errors                                               | `odoo/exceptions.py:9-108`; `odoo/logging.py:19-63`; `odoo/http/server_log.py:100-192`                                                                                     | No wire-format decision found in reviewed sources                     | `unknown`                                                          |
| 19  | Packaging / install / upgrade                               | `setup.py:13`; `odoo/modules/db.py:449,539,577,628,685`; `odoo/addons/base/models/ir_module.py:145-150,407,476`                                                            | Turborepo workspace and frozen addon set (`decision:`)                | `intentional-change`; install parity `unknown`                     |
| 20  | Addon hooks                                                 | `odoo/modules/module.py:87-94,117`; `odoo/modules/loading.py:177,239,547`                                                                                                  | Static addon set (`decision:`)                                        | `intentional-change` for runtime hooks; per-hook effects `unknown` |

## Surface detail

### 1. HTTP

- Source: `@route` is defined at `odoo/http/routing_map.py:122`. It accepts
  route types and `auth` options (`:98,140-171`). From 19.0, `type='json'` is a
  deprecated alias for `type='jsonrpc'` (`:189-195`). `HttpDispatcher.dispatch`
  is at `odoo/http/dispatcher.py:235`. `odoo/service/server.py:1558-1597`
  selects gevent, prefork or threaded mode. Addons add their own routes, for
  example `addons/account/controllers/portal.py:74` and
  `addons/account_peppol/controllers/webhooks.py:9,47`.
- Decision: typed REST DTOs in `@odoo/pkg-contracts` plus a thin Next.js BFF.
  The package and the BFF do not exist in this tree.
- Current: `apps/api/src/main.ts:9-35` configures a NestJS adapter, CSRF,
  validation and Swagger. `apps/api/src/app.module.ts:56` adds a global
  throttler. No Odoo route is reproduced.
- Status: `intentional-change`. Contract parity for individual routes is
  `unknown`. The roughly 670 discovered addons mean the route set is not fully
  inventoried (`community-schema-scope.md:10-21`).

### 2. JSON-RPC / XML-RPC

- Source: `JsonRPCDispatcher` at `odoo/http/dispatcher.py:315-412` implements
  JSON-RPC 2 over HTTP with two documented deviations (`:330-355`).
  `Json2Dispatcher` is at `:414-448`. The `rpc` addon is auto-installed
  (`addons/rpc/__manifest__.py`) and exposes `/jsonrpc`
  (`addons/rpc/controllers/jsonrpc.py:12`) plus `/xmlrpc/<service>` and
  `/xmlrpc/2/<service>` (`addons/rpc/controllers/xmlrpc.py:139,158`).
  Integer limits under pure XML-RPC are noted at
  `odoo/orm/fields_numeric.py:5,45`.
- Decision: issue #1 later comment and issue #27 defer RPC compatibility
  pending inventory and Odoo contract tests. Defer is not drop.
- Current: no RPC endpoint in `apps/api/src/`.
- Status: `defer`. No parity claim.

### 3. CLI

- Source: command discovery and `main()` are at `odoo/cli/command.py:58-115`.
  Commands include `start` (`odoo/cli/start.py:14`), `server`
  (`odoo/cli/server.py:120`), `module install|upgrade|uninstall|list`
  (`odoo/cli/module.py:20-53`), database create/dump/duplicate/rename/drop
  (`odoo/cli/db.py:61-185`) and i18n import/export/loadlang
  (`odoo/cli/i18n.py:36-48`).
- Decision: none recorded in the reviewed sources.
- Current: no CLI entry point in this tree.
- Status: `unknown`, including which commands are `out-of-scope-v1`. Do not
  classify a command as `drop` without a decision.

### 4. ORM

- Source: `BaseModel` at `odoo/orm/models.py:363`. CRUD entry points are
  `search` (`:1432`), `read` (`:2798`), `write` (`:3805`), `unlink` (`:3658`),
  `create` (`:4088`), `browse` (`:5368`) and `default_get` (`:1317`).
  `_order` defaults to `id` (`:470`). SQL constraints are added at `:2599`.
  The registry tracks model setup at `odoo/orm/registry.py:86,113,282,289,435`.
  `MetaModel` handles `_inherit` at `odoo/orm/models.py:228-316`.
- Decision: Prisma storage plus NestJS services. Static-first schema, no runtime DDL and no runtime custom fields
  ([approved targets](diff/approved-targets.md), [database design](diff/db-design.md)).
- Current: foundation storage exists in `packages/pkg-db/`. The [foundation ledger](diff/foundation-storage.md) records partial storage;
  ORM behavior for the mapped models remains unverified.
- Status: `intentional-change` for the storage mechanism. Behavioral parity is
  `unknown`. Domain, compute, default, trigger and access semantics are not
  traced here.

### 5. Addon / module API

- Source: `load_openerp_module` at `odoo/modules/module.py:527-548`.
  `Manifest` is at `:179`. Module graph and registry loading are at
  `odoo/orm/registry.py:435-486`. Data loading is at
  `odoo/modules/loading.py:44-72`.
- Decision: build-time addon set, no runtime activation and no per-tenant addon activation ([approved targets](diff/approved-targets.md)). The later goal covers all discoverable
  Community addons in dependency-aligned slices.
- Current: `community-schema-scope.md:10-21` reports 670 manifests and states
  that installability together is not verified. Seven addon candidates have
  partial storage (`:113-133`).
- Status: `intentional-change`. Per-addon contract coverage is `unknown`. This
  map does not assert that all addon contracts are inventoried or implemented.

### 6. Manifests

- Source: `_DEFAULT_MANIFEST` at `odoo/modules/module.py:57-94` defines keys
  such as `depends`, `installable`, `auto_install`, `assets`, `version` and the
  four hooks. Parsing is at `:355-365`. Validation, version adaptation and
  auto-install rules are at `:450-504`. External Python dependency checks are
  at `:611-642`.
- Decision: classify manifests at build time.
- Current: `community-schema-scope.md:8-21` reports 632 production candidates,
  36 test-only addons, one development tool and one non-installable addon. It
  found no cycles. It does not prove all addons install together.
- Status: `unknown` beyond that graph. The reconciliation of 690 registry
  records and 21 uninstallable addons against the scan is open
  (`community-schema-scope.md:15-17`).

### 7. XML / QWeb

- Source: `ir.ui.view` type selection includes `qweb`
  (`odoo/addons/base/models/ir_ui_view.py:157-165`). Inheritance uses
  `inherit_id` (`:178-189`) and `apply_inheritance_specs` (`:27,399`). QWeb
  checks are at `:491,571-574`. Reports render QWeb at
  `odoo/addons/base/models/ir_actions_report.py:239,263,270`.
- Decision: OWL/QWeb view descriptors are `defer`, not `drop` (issue #1 later
  comment and issue #27).
- Current: The [foundation ledger](diff/foundation-storage.md#ui-report-paper-format-filter-and-export-storage) records stored view metadata with inert XML.
  No renderer exists in this tree.
- Status: `defer`. View inheritance, rendering and portal QWeb overrides remain
  `unknown`.

### 8. Web assets

- Source: `ir.asset` at `odoo/addons/base/models/ir_asset.py:51`. Bundle URLs
  use `/web/assets/<unique>/<filename>` (`:88-89`). `_get_asset_paths`
  (`:119-142`) combines `ir.asset` records with manifest `assets` declarations
  (`:182-184`). Only js, css and binary bundles are accepted (`:110`).
- Decision: none recorded in the reviewed sources.
- Current: no asset pipeline in this tree.
- Status: `unknown`. Assets declared in the 670 manifests are not inventoried
  here.

### 9. Database

- Source: `Cursor` at `odoo/sql_db.py:190`, with repeatable-read isolation
  (`:29`) and connection pooling (`:639-651`). `odoo/modules/db.py:58`
  initializes a database; create, drop, dump, restore and rename are at
  `:449,539,577,628,685`. Odoo 20 requires PostgreSQL 16 or newer
  (`odoo/release.py:41`).
- Decision: separate PostgreSQL 19 database, generated 64-bit IDs and a
  traceable legacy ID mapping ([approved targets](diff/approved-targets.md)).
- Current: Prisma foundation storage in `packages/pkg-db/`. Import and legacy resolution are not implemented ([approved targets](diff/approved-targets.md)).
- Status: `intentional-change`. Transaction and isolation behavior parity is
  `unknown`.

### 10. SQL

- Source: `Cursor.execute` at `odoo/sql_db.py:398`, `execute_values` at `:459`,
  and `SQL` composables at `:28`. The ORM emits ordered SQL through
  `odoo/orm/models.py:4741-4784` and adds source SQL constraints at `:2599`.
- Decision: Prisma schema and migrations. Raw SQL remains where Prisma cannot
  express a source object. The static-first decision forbids runtime DDL.
- Current: The [modern schema ledger](diff/modern-schema-rewrite.md) records technical metadata storage and inert expressions. Several source SQL checks are reproduced; others are omitted or
  deliberately not validated (`:388-402`).
- Status: `unknown` for generated SQL parity. Catalog-level verification is
  needed for each new SQL object; Prisma drift checks do not verify all CHECK
  expressions ([modern schema ledger](diff/modern-schema-rewrite.md)).

### 11. Migrations

- Source: `MigrationManager` at `odoo/modules/migration.py:59-140`. Scripts are
  `pre-`, `post-` and `end-` Python files with `migrate(cr, installed_version)`.
  Version `0.0.0` runs on any version change. Addon upgrade scripts also live
  under `odoo/upgrade/`.
- Decision: Prisma migrations in `packages/pkg-db/prisma/`, no runtime DDL.
- Current: The [modern schema ledger](diff/modern-schema-rewrite.md) records the schema migrations and successor repairs. `packages/pkg-db/tests/migration-history-guard.test.ts`
  guards migration history. Upgrade integration tests exist for many slices.
- Status: `port` with `intentional-change` for the mechanism. Upgrade and
  rollback equivalence is `unknown`. Do not squash migration history without
  the confirmation recorded in the review spec.

### 12. Events / cron / jobs

- Source: `ir.cron` at `odoo/addons/base/models/ir_cron.py:93`. It delegates to
  `ir.actions.server` through `_inherits` (`:106-108`) and a required Many2one
  (`:108-111`). Interval types are at `:54-59`. Job acquisition uses
  `FOR NO KEY UPDATE SKIP LOCKED` (`:311-368`, especially `:333` and `:368`).
  `ir.actions.server` states are at `odoo/addons/base/models/ir_actions.py:586-591`.
  Event-driven automation is in
  `addons/base_automation/models/base_automation.py:129-291`.
- Decision: cron semantics move into the API over a `pkg-db`-owned job table.
  No worker crate in v1.
- Current: The [foundation ledger](diff/foundation-storage.md#scheduled-action-storage) records scheduler and interval storage only.
  No execution, lock, lifecycle or webhook behavior.
- Status: `intentional-change`. Scheduling and execution parity is `unknown`.

### 13. Worker protocol

- Source: `ThreadedServer` (`odoo/service/server.py:259`), `GeventServer`
  (`:652,748`), `PreforkServer` (`:773-933`), `WorkerHTTP` (`:1279`) and
  `WorkerCron` (`:1314`). Workers bind to a notification channel and wake on
  `NOTIFY` (`:345-351`). Parent-child management and graceful stop are at
  `:805-1120`.
- Decision: no `workers/` crate or contract package in v1.
- Current: a single NestJS process in `apps/api/src/main.ts:8-36`.
- Status: `intentional-change`. The replacement for wake-up, memory limits and
  worker recycling is `unknown`. This is a deferral with a recorded decision,
  not an untracked drop.

### 14. Imports / exports

- Source: `base_import` adds `execute_import` to every model
  (`addons/base_import/models/base_import.py:130,1531`). It supports dry-run
  rollback (`:156-162`), field trees (`:192`), conversion (`:1224`) and parsing
  (`:1387`). Saved mappings are at `:97`. Export templates and lines are at
  `odoo/addons/base/models/ir_exports.py:9,160`.
- Decision: none recorded for the external import/export interface. The review
  spec requires legacy ID mapping and fail-closed rules for imported data.
- Current: The [foundation ledger](diff/foundation-storage.md#ui-report-paper-format-filter-and-export-storage) records export-template storage.
  No importer or exporter exists.
- Status: `unknown`. CSV, ODS and XML format parity is `unknown`.

### 15. Reports / PDF

- Source: `ir.actions.report` at
  `odoo/addons/base/models/ir_actions_report.py:36`. `report_type` supports
  `qweb-html`, `qweb-pdf` and `qweb-text` (`:49-53`). QWeb rendering is at
  `:239,263,270`; PDF stream preparation at `:447,663`. PDF helpers are in
  `odoo/tools/pdf/`. Paper formats are stored by the source ORM.
- Decision: none recorded for report output or PDF rendering.
- Current: The [foundation ledger](diff/foundation-storage.md#ui-report-paper-format-filter-and-export-storage) records report and paper-format metadata with unresolved legacy references. No renderer exists.
- Status: `unknown`. Output byte parity and engine selection are `unknown`.

### 16. Translations / timezone / ordering

- Source: `StoredTranslations` at `odoo/tools/translate.py:480`, with language
  fallback at `:490`. `res.lang` carries date, time, grouping and separator
  settings (`odoo/addons/base/models/res_lang.py:83-136`). Timezone conversion
  uses the context timezone (`odoo/orm/fields_temporal.py:87-93`), `context_today`
  (`:141-155`) and `timezone()` in SQL grouping. `_order` and `_order_to_sql`
  drive result ordering (`odoo/orm/models.py:88,470,4741-4784`).
- Decision: preserve Odoo monetary results, rounding and exchange-rate fallback
  as compatibility goals. No parity claim without oracle tests. The review
  spec leaves static analytic-plan fields unresolved. Tax storage is decided
  in `docs/adr/0010-odoo-shaped-tax-storage.md` and is not built.
- Current: The [modern schema ledger](diff/modern-schema-rewrite.md) records selection and translated values as metadata. `docs/adr/0001-odoo-money-compatibility.md` records the money goal.
- Status: `unknown`. Ordering, collation, locale activation and rate fallback
  need comparison against Odoo.

### 17. Auth / session / permissions / record rules / multi-company

- Source: sessions have a lifetime and rotation rules
  (`odoo/http/session.py:39-84`), a `Session` mapping (`:93-186`) and
  `authenticate` (`:225-258`). Password and API-key credentials are checked at
  `odoo/addons/base/models/res_users.py:313-396`. In Odoo 20,
  `ir.access` carries both the ACL operation and a record `domain`
  (`odoo/addons/base/models/ir_access.py:64-86`). Its evaluation context
  includes `allowed_company_ids` (`:308-326`). Environment company resolution
  is at `odoo/orm/environments.py:238-300`, and `_check_company_auto` is at
  `odoo/orm/models.py:493,3989,4232`. This merged access model is an observed
  structure; do not assume the older split ACL/rule tables.
- Decision: convert access rules to a TypeScript mechanism, with unconverted
  rules failing closed; imported users keep identity but require password reset
  ([approved targets](diff/approved-targets.md)).
- Current: `apps/api/src/app.module.ts:23-37` wires authentication and
  authorization modules with session cookies. No credential provider or sign-in
  route is implemented in the current API module.
- Status: `intentional-change` for the mechanism. Evaluator and rule conversion
  are `unknown`. Unconverted rules must fail closed.

### 18. Logs / errors

- Source: exception classes are at `odoo/exceptions.py:9-108` (`UserError`,
  `RedirectWarning`, `AccessDenied`, `AccessError`, `MissingError`, `LockError`,
  `ValidationError`, `ConcurrencyError`). `PostgreSQLHandler` writes to
  `ir_logging` (`odoo/logging.py:19-63`). HTTP request logging is at
  `odoo/http/server_log.py:100-192`. A JSON formatter exists at
  `odoo/logging.py:132`.
- Decision: none recorded for the error wire format or log schema.
- Current: `apps/api/src/app.module.ts:38-42` wires `@nestjs/observe`. No error
  contract is defined in this tree.
- Status: `unknown`. Do not claim equivalent error codes or log fields.

### 19. Packaging / install / upgrade

- Source: `setup.py:13-...` builds the Python distribution. Database operations
  are at `odoo/modules/db.py:449-748`. Module states and install buttons are at
  `odoo/addons/base/models/ir_module.py:145-150,407-492`. External dependency
  checks are at `:350-377`.
- Decision: Bun/Turborepo workspace, build-time frozen addon set. Enterprise
  capabilities are `out-of-scope-v1`.
- Current: `package.json`, `turbo.json` and `packages/` define the workspace.
  Runtime install and upgrade are not part of the static-first design.
- Status: `intentional-change`. The exact command-line and database-management
  surface is `unknown` until the CLI decision is made.

### 20. Addon hooks

- Source: manifest hook keys `pre_init_hook`, `post_init_hook`, `uninstall_hook`
  and `post_load` are at `odoo/modules/module.py:87-94`. `UpgradeHook` is at
  `:117`. Execution points are `odoo/modules/loading.py:177` (pre-init),
  `:239` (post-init) and `:547` (uninstall). Post-load dispatch is at
  `odoo/modules/module.py:544-548`.
- Decision: static addon set. Runtime hook execution does not apply unchanged.
- Current: no hook runner in this tree. Per-addon hook effects are not
  inventoried here.
- Status: `intentional-change` for runtime execution. Each hook's data effect
  is `unknown`. A hook must not be called `deadcode` without tracing it.

## Oracle tests and decisions needed

The following Odoo tests are candidate oracles. They are source paths, not
results. Running them against an isolated PostgreSQL 17 profile is future work;
this inventory ran no database.

| Gap                           | Candidate Odoo oracle                                                                                                                    | Decision needed                                                         |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| RPC boundary                  | `addons/rpc/tests/test_xmlrpc.py`; `odoo/addons/test_http/tests/test_rpc_path.py:72-79`; `odoo/addons/test_http/tests/test_error_rpc.py` | Confirm `defer` scope and the contract tests required before re-enable. |
| Session and auth              | `odoo/addons/test_http/tests/test_session.py`; `odoo/addons/test_http/tests/test_auth_custom.py`                                         | Choose credential providers, session rotation and reset flow.           |
| Access and record rules       | `odoo/addons/test_base/tests/test_orm/test_access.py`, `test_check_access.py`, `test_access_feedback.py`                                 | Approve rule conversion and the fail-closed behavior.                   |
| ORM CRUD and defaults         | `odoo/addons/test_base/tests/test_orm/`                                                                                                  | Choose which create/write/search semantics are in the next contract.    |
| QWeb and assets               | `odoo/addons/base/tests/test_ir_qweb.py`, `test_ir_asset.py`; `odoo/addons/test_assetsbundle/tests/test_assetsbundle.py`                 | Decide whether view descriptors stay `defer` and what replaces bundles. |
| Cron and jobs                 | `odoo/addons/base/tests/test_ir_cron.py`                                                                                                 | Approve the job table invariants and trigger semantics.                 |
| Reports and PDF               | `odoo/addons/base/tests/test_ir_actions_report.py`; `addons/base_report_wkhtmltox/tests/test_split_table.py`                             | Choose the renderer and the output parity target.                       |
| Import and export             | `addons/test_import_export/tests/test_import.py`, `test_export.py`, `test_security.py`                                                   | Choose the import format and legacy ID resolution rule.                 |
| Translations, money, ordering | `odoo/addons/test_base/tests/test_tools/test_translate.py`; `docs/adr/0001-odoo-money-compatibility.md`                                  | Approve rounding, rate fallback and ordering comparison cases.          |
| Manifests and hooks           | `odoo/addons/test_base/tests/test_modules/test_manifest.py`, `test_loading.py`; `odoo/addons/base/tests/test_ir_module.py`               | Classify each addon hook effect and reconcile the manifest scan.        |
| Migrations                    | `packages/pkg-db/tests/migration-history-guard.test.ts` and the upgrade integration tests                                                | Confirm upgrade and rollback checks before any history change.          |

### Bounded next slice

The smallest dependency-aligned next step is the auth, access and HTTP
boundary. It needs no new addon storage and it unblocks every later surface:

1. Decide the CLI disposition and the error wire format. These two decisions
   close the only surfaces with no target at all.
2. Run the session, access and RPC path oracle tests in an isolated profile.
   Record observed outputs, not assumed outputs.
3. Define `@odoo/pkg-contracts` DTOs for the selected typed REST surface before
   adding business routes to `apps/api/`.
4. Inventory addon hooks and routes only for the addons in that slice. Mark all
   other addons `unknown`.
5. Record each verified difference in the relevant focused `docs/diff/*.md` file with status and evidence. `docs/diff/INDEX.md` is navigation only.
   A schema or migration alone never proves behavior.

## Limits

This document inventories 20 requested surfaces. It does not inventory all
addon contracts or all routes, models, fields, hooks, views, reports or locale
files. The addon scan counts manifests; it does not prove installability or
behavior. The rewrite has partial storage for seven addon candidates and no
verified behavior parity for any of them. Every unexplored function, addon and
external interface stays `unknown`. No surface is marked `preserve` without an
oracle test, and no surface is marked `drop` without a recorded decision.
