# Scheduled-action schema coverage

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

Ids are `GENERATED ALWAYS AS IDENTITY`; timestamps (including `CronJob.next_call`/`last_call` and `CronTrigger.call_at`) are `timestamptz(6)`. Closed selections have CHECKs; translated JSON columns must be objects or NULL; `ActionWindowView_action_id_idx` is dropped and `SavedFilter.action_id` and `ViewCustom.view_id` are indexed. Details, evidence and status: `docs/DIFF.md`, section "Modern schema rewrite: UI and actions (migration `20261128410000_modern_ui_actions`)".
