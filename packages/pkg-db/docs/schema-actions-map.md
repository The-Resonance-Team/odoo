# Base action schema coverage

Odoo's action models use PostgreSQL inheritance: `ir.actions.actions` is the
parent of `ir.act_window`, `ir.act_url`, `ir.act_client`, `ir.act_server`, and
`ir_act_report_xml`. Prisma cannot express that inheritance. The rewrite uses a
canonical `Action` row plus zero-or-one subtype facet whose primary key is the
canonical action ID. This preserves one action identity without duplicating
common parent fields or requiring raw-SQL-only reads.

| Odoo model or relation            | Rewrite model              | Mapped fields                                                                                                                                                                                      | Deferred                                                                                                                        |
| --------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `ir.actions.actions`              | `Action`                   | Translated name, type, unique path, binding type/view types, translated help, explanation, optional model binding, timestamps.                                                                     | Runtime binding resolution, external IDs, inherited-table query behavior, path/domain validation, execution, and access checks. |
| `ir.actions.act_window`           | `ActionWindow`             | Canonical action ID, inert domain/context text, nullable generated target record ID (`BigInt`), destination model, primary/search view links, target/view/mobile modes, usage, limit/filter/cache. | Embedded actions, computed views/help, model/domain validation, record-ID resolution during import, and UI execution.           |
| `ir.actions.act_window.view`      | `ActionWindowView`         | Optional window-action link, optional view link, unique view mode, sequence, multi flag, timestamps.                                                                                               | View rendering and inheritance behavior.                                                                                        |
| `ir_act_window_group_rel`         | `ActionWindowRole`         | Canonical window action and role.                                                                                                                                                                  | Authorization.                                                                                                                  |
| `ir.actions.act_url`              | `ActionUrl`                | Canonical action, URL, target.                                                                                                                                                                     | Navigation behavior.                                                                                                            |
| `ir.actions.client`               | `ActionClient`             | Canonical action, tag, target, model, inert context and params storage.                                                                                                                            | Python expression evaluation and client execution.                                                                              |
| `ir.actions.server`               | `ActionServer`             | Canonical action, model/CRUD/related-model and field links, hierarchy, sequence/selection links, usage/state, update/evaluation/resource/webhook fields, inert Python code/value/HTML, timestamps. | Python execution, CRUD behavior, webhook delivery, model/field defaults, warnings, and access checks.                           |
| `ir_act_server_group_rel`         | `ActionServerRole`         | Canonical server action and role.                                                                                                                                                                  | Authorization.                                                                                                                  |
| `ir_act_server_webhook_field_rel` | `ActionServerWebhookField` | Canonical server action and model field.                                                                                                                                                           | Payload computation and delivery.                                                                                               |
| `ir.actions.server.history`       | `ActionServerHistory`      | Canonical server action, stored code, timestamps.                                                                                                                                                  | History creation, garbage collection, and revision restore.                                                                     |
| `ir.actions.report`               | `ActionReport`             | Canonical action, model, report type/name, optional paper-format relation, explicit unresolved legacy paper-format ID, translated print name, flags, attachment/domain text.                       | Report rendering, attachment behavior, linked views, and authorization.                                                         |
| `res_groups_report_rel`           | `ActionReportRole`         | Canonical report action and role.                                                                                                                                                                  | Authorization.                                                                                                                  |
| `ir.actions.todo`                 | `ActionTodo`               | Canonical action, sequence, state, name.                                                                                                                                                           | Configuration-wizard launch, one-open-todo behavior, and lifecycle.                                                             |

`server.action.history.wizard` is transient and not shipped as a production
model; revision comparison and restoration remain unimplemented. The source
`ir.actions.act_window_close` shares the parent table and adds no stored fields;
it can be represented by `Action.type` without a separate facet. View and menu
metadata, report paper formats, saved filters, and export templates are mapped in
`packages/pkg-db/docs/schema-ui-report-filter-export-map.md`. Menu action references remain raw
Odoo Reference text until a fail-closed legacy resolver exists. Cron delegation is mapped in the "Scheduled-action schema coverage" section below.

Corrective migration `20261128250000_action_cron_mapping_fixes` widens
`ActionWindow.recordId` from `Int?` to `BigInt?` and makes the window-view action
link optional without changing existing rows. Odoo's `res_id` is a legacy integer
record ID; the rewrite field holds a generated target ID. A future importer must
resolve `(res_model, source res_id)` to that target ID instead of copying the
legacy integer. `tests/action-cron-mapping-fixes.integration.ts` verifies the
populated upgrade, exact BigInt round-trip, nullable links, and surviving
constraints. Migration `20261128260000_base_ui_report_filter_export` then adds
nullable primary/search/mode view links and the report paper-format foreign key.
It locks `ActionReport`, moves existing non-null paper-format IDs to
`unresolvedPaperformatId`, and starts the canonical foreign key as NULL without
guessing target identities. `tests/paperformat-upgrade.integration.ts` verifies
lossless preservation, FK/check enforcement, delete behavior, and the write-lock
race; `tests/ui-metadata-upgrade.integration.ts` verifies catalog-confirmed
rollback after a genuine migration failure.

All code, domains, contexts, and params are inert storage. Prisma enforces
facet-to-action foreign keys and cascading facet deletion, but it does not
enforce one-and-only-one matching subtype or require a subtype for every action.
Those invariants need application/import validation. Import is not implemented.
Odoo's subtype tables share the parent serial default, so normal generated IDs
are expected to be distinct; common generation collisions are not established.
Per-child primary keys still permit collisions in explicit or corrupt legacy
data. A future importer must key physical subtype rows by `(source model, legacy
ID)`, import each inherited child row once, and fail closed on ambiguous generic
parent-ID references. Tests verify canonical identity, facet relations, optional
window links, lossless BigInt record IDs, inert code, and cascade behavior; they
do not test an importer or prove Odoo UI, authorization, or business parity. See
`docs/adr/0002-canonical-action-identity.md`.

## Modern rewrite (migration `20261128410000_modern_ui_actions`)

Ids are `GENERATED ALWAYS AS IDENTITY`; timestamps (including `CronJob.next_call`/`last_call` and `CronTrigger.call_at`) are `timestamptz(6)`. Closed selections have CHECKs; translated JSON columns must be objects or NULL; `ActionWindowView_action_id_idx` is dropped and `SavedFilter.action_id` and `ViewCustom.view_id` are indexed. Details, evidence and status: the [modern schema ledger](../../../docs/diff/modern-schema-rewrite.md#modern-schema-rewrite-ui-and-actions-migration-20261128410000_modern_ui_actions).

## Scheduled-action schema coverage

Odoo `ir.cron` delegates to `ir.actions.server`; the rewrite stores that
relationship as `CronJob.serverActionId -> ActionServer.actionId`, preserving
one canonical server-action identity. This slice stores scheduling metadata
only and does not execute Odoo Python, schedule workers, acquire locks, send
notifications, or implement cron lifecycle behavior.

| Odoo model         | Rewrite model  | Mapped fields                                                                                                                                                | Deferred                                                                                                           |
| ------------------ | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `ir.cron`          | `CronJob`      | Server-action delegation, nullable stored name, scheduler user, active flag, interval number/type, next/last call, priority, failure count/date, timestamps. | Name computation, defaults, execution, locking, no-gap/notification behavior, failure handling, and access checks. |
| `ir.cron.trigger`  | `CronTrigger`  | Canonical cron job and call time.                                                                                                                            | Trigger scheduling and garbage collection.                                                                         |
| `ir.cron.progress` | `CronProgress` | Canonical cron job, remaining/done counts, deactivate flag, timeout counter.                                                                                 | Progress commits/rollbacks and garbage collection.                                                                 |

The original cron migration preserves the source strictly-positive interval SQL
check. Corrective migration `20261128250000_action_cron_mapping_fixes` replaces
the incorrect unique server-action index with a non-unique index and makes the
stored name nullable. Multiple cron jobs can reference one server action, matching
Odoo's One2many relation; deletion remains restricted while a job references the
action. Tests cover canonical delegation, nullable names, multiple jobs per
action, positive intervals, restrict-on-delete, populated upgrade preservation
(including the real migration history in
`tests/action-cron-history-upgrade.integration.ts`), and trigger/progress
cascades. They do not prove scheduling or business parity.

## Modern rewrite (migration `20261128410000_modern_ui_actions`)

Ids are `GENERATED ALWAYS AS IDENTITY`; timestamps (including `CronJob.next_call`/`last_call` and `CronTrigger.call_at`) are `timestamptz(6)`. Closed selections have CHECKs; translated JSON columns must be objects or NULL; `ActionWindowView_action_id_idx` is dropped and `SavedFilter.action_id` and `ViewCustom.view_id` are indexed. Details, evidence and status: the [modern schema ledger](../../../docs/diff/modern-schema-rewrite.md#modern-schema-rewrite-ui-and-actions-migration-20261128410000_modern_ui_actions).
