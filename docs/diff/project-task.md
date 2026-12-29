# Project task behavior

Pure `project.task` core computes live in `packages/addon-project/lib/` and
are exported from `@odoo/addon-project`. The functions take plain values: no
ORM, recordset, database, cache, translation or DML. Odoo references are to
the pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`
(`odoo/addons/project/models/project_task.py` for every row below).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a
running Odoo.

## Scope

The package is one deep module: the root entry point
`packages/addon-project/index.ts`, with `lib/` private. Tests import only that
root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-project` sits in tier 3 with `addon-account`, `addon-stock` and
`addon-crm`, above `addon-mail`/`addon-hr` (tier 2). This slice has no
runtime dependency.

Out of scope by ticket: access URLs, attachments, mail/chatter, portal, the
stage state machine and ORM/DML.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_project_id` | `365-372` | `computeTaskProjectId` in `lib/task-core.ts` | **Ported** for the decision: a hidden sub-task follows its parent project, unless the parent is private and the task is not a template. Gap: the `remove_to_compute` cache invalidation (`:366`) and recompute scheduling are the caller's. Evidence: `tests/task-core.test.ts`, 6 tests. |
| `_compute_display_in_project` | `375-379` | `computeTaskDisplayInProject` in `lib/task-core.ts` | **Ported**: shown when the task has no project, no parent, or a project different from its parent's. Evidence: `tests/task-core.test.ts`, 4 tests. |
| `_compute_display_name` | `389-395` | `computeTaskDisplayName` in `lib/task-core.ts` | **Ported** for the override: only with both `formatted_display_name` and `show_muted_project` context flags does a task with a project show `name \t --project--`. Gaps: the base `_compute_display_name` result and the context flags are inputs; the `sudo` project read is the caller's. Evidence: `tests/task-core.test.ts`, 3 tests. |
| `_compute_state` | `398-411` | `computeTaskState` in `lib/task-core.ts` | **Ported** for the dependency-driven transitions: an open task blocked by an open dependency waits, a closed task is never moved to waiting, and a waiting task without blocking dependencies returns to in progress. Out of scope: the stage state machine, `_inverse_state` (`:455-458`) and recurrence occurrence creation. Evidence: `tests/task-core.test.ts`, 7 tests. |
| `_compute_is_closed` | `414-416` | `computeTaskIsClosed` in `lib/task-core.ts` | **Ported**: `1_done` and `1_canceled` are closed. Out of scope: `_search_is_closed` (`:418-426`) and `OPEN_STATES` (`:434-436`), which are search behavior. Evidence: `tests/task-core.test.ts`, 2 tests. |
| `_compute_personal_stage_id` | `462-467` | `computeTaskPersonalStageId` in `lib/task-core.ts` | **Ported** for the assignment projection: every task starts without a personal stage and each record found for the user is assigned to its task (the last one wins). Gap: the `project.task.stage.personal` search (`user_id = uid`, `task_id in ids`) and record creation are the caller's. Evidence: `tests/task-core.test.ts`, 3 tests. |
| `_compute_allow_task_dependencies` | `535-537` | `computeAllowTaskDependencies` in `lib/task-dependency.ts` | **Ported**: the project setting when the task has a project, otherwise the template flag. Evidence: `tests/task-dependency.test.ts`, 2 tests. |
| `_compute_repeat` | `540-551` | `computeRepeatValues` in `lib/task-recurrence.ts` | **Ported**: a recurrence copies its four values, a recurrent task takes the defaults, any other task clears them. Gaps: `_get_recurrence_fields`, `default_get` and the `sudo` recurrence reads are caller inputs; Odoo assigns `False` per field, modelled as `null` (an Integer stores 0). Evidence: `tests/task-recurrence.test.ts`, 5 tests. |
| `_compute_recurring_count` | `554-560` | `computeRecurringCount` in `lib/task-recurrence.ts` | **Ported**: 0 without a recurrence, otherwise the number of tasks sharing it. Gap: the `_read_group` count is an input. Evidence: `tests/task-recurrence.test.ts`, 3 tests. |
| `_compute_depend_on_count` | `563-584` | `computeDependOnCounts` in `lib/task-dependency.ts` | **Ported** for the per-record decision: saved records take grouped counts keyed by `_origin.id or id` (0 when dependencies are not allowed or the group is absent); when no record of the batch has a database id, every record counts its in-memory `depend_on_ids`, even when dependencies are not allowed (Odoo `:568-572` overwrites the earlier 0). Gaps: `_read_group` and `_origin` are inputs. Evidence: `tests/task-dependency.test.ts`, 6 tests. |
| `_compute_dependent_tasks_count` | `587-600` | `computeDependentTasksCount` in `lib/task-dependency.ts` | **Ported**: only a task allowing dependencies gets the grouped count of open dependent tasks, others are 0. Gap: the `_read_group` is an input. Evidence: `tests/task-dependency.test.ts`, 3 tests. |
| `_compute_elapsed` | `618-644` | `computeElapsed` in `lib/task-elapsed.ts` | **Partially ported**: the calendar applicability (project calendar and creation date) and which spans are measured (creation to assignment, creation to end, 0 when a date is missing). Gap: `resource_calendar.get_work_duration_data` is not ported; the caller supplies the working hours and days, including leaves and the company absence domain. Evidence: `tests/task-elapsed.test.ts`, 8 tests. |
| `_compute_subtask_allocated_hours` | `652-654` | `computeSubtaskAllocatedHours` in `lib/task-elapsed.ts` | **Ported**: the sum of the direct sub-tasks' allocated hours; an empty set sums to 0. Evidence: `tests/task-elapsed.test.ts`, 2 tests. |

### Related methods not in this slice

| Odoo 20 method | Source | Status |
| --- | --- | --- |
| Defaults and stage grouping (`_get_default_partner_id`, `_get_default_stage_id`, `_default_user_ids`, `_default_company_id`, `_read_group_stage_ids`, `_read_group_personal_stage_type_ids`) | `105-160` | **Out of scope**: defaults, context and `_read_group`. |
| `_inverse_parent_id`, `_inverse_state`, other inverses | `381-386`, `455-458`, others | **Out of scope**: DML. |
| `_search_is_closed`, rotting fields/domain, `OPEN_STATES` | `418-436` | **Out of scope**: search and domain behavior. |
| `_onchange_project_id` | `439-450` | **Out of scope**: onchange (client-side). |
| `is_blocked_by_dependences` | `452-453` | **Out of scope**: not named by the ticket; the same check is inside `computeTaskState`. |
| `_search_personal_stage_id`, `_get_default_personal_stage_create_vals`, `_populate_missing_personal_stages` | `469-506` | **Out of scope**: search and DML. |
| `_compute_subtask_count` and the other computes of the model | `656-...` | **Out of scope**: not named by the ticket; later project slices. |
| Access URL, attachments, mail/chatter, portal | `606-615`, `646-649`, elsewhere | **Out of scope** per the ticket. |
| Stage state machine and stage writes | `write` and `_inverse_state` around `:719` | **Out of scope** per the ticket. |

## Verified versus unknown

**Verified** by `packages/addon-project/tests/` (54 tests across 4 files):
the listed pure cases of project propagation and display, formatted display
name, dependency-driven state, is-closed, personal-stage assignment,
dependency allowance and counts, recurrence values and counts, elapsed
working-time selection and sub-task allocated hours. Expected values are
transcribed from the Odoo source.

**Unknown**:

- No runtime differential against Odoo was run.
- ORM compute/store/depends wiring, recompute order, cache invalidation
  (`remove_to_compute`), and multi-record recordsets are not modelled; each
  function decides one record's value.
- The resource calendar conversion is not ported. `computeElapsed` cannot
  check that a caller's conversion matches `get_work_duration_data`
  (company timezone, attendances, leaves and the `count_as = absence`
  domain).
- `_read_group` results (grouping, aggregates, ordering) and `default_get`
  defaults are caller inputs, so the grouping semantics themselves are not
  verified here.
- Python `False` assigned to a field is modelled as `null`; Odoo stores 0 in
  an Integer and `False` in a Selection or Date.
- Translations and display-name formatting are not ported.
- The `project.task.stage.personal` model and its access rules are not
  ported; only the assignment projection is.

## Web write surface (apps/api)

`apps/api/src/web/web.writes.project-task.ts` supplies `ModelWrites` for
`project.task`, wired into `taskModel` in
`apps/api/src/web/web.models.project.ts`, and `'project.task'` is listed in
`WRITABLE_MODELS` in `apps/web/src/core/network/routes.ts`. The generic engine
(`web.writes.ts`, `web.writes.values.ts`, `web.writes.relations.ts`,
`web.writes.relations.shared.ts`) serves `create`, `write`, `unlink`,
`web_unlink`, `web_save`, `name_create`, `copy`, `action_archive`,
`action_unarchive` and `toggle_active` with strict 400 validation and the
internal-user session policy; `default_get` uses the mapped static defaults.
See [Web write surface](web-write.md) for the field map, command semantics and
intentional differences.

Mapped stored columns: `name`, `description`, `active`, `priority`, `state`,
`date_deadline`, `allocated_hours`, `color`, `sequence`, `stage_id`,
`project_id`, `partner_id`, `parent_id`, `milestone_id` and `company_id`
(`project_task.py:151-235`). `tag_ids` (`project_task.py:165`) is a
`Many2ManyWrites` relation over `ProjectTagsProjectTask`
(`projectTagsId`, `projectTaskId`; Odoo `project_tags_project_task_rel`) with
comodel `project.tags` (`project_tags.py:12-24`); commands 0-6 run in the
parent transaction and `web.models.project.ts` projects `tag_ids` as numeric
ids.

Stored-data-backed defaults only: `active: true`, `priority: '0'`,
`sequence: 10`, `state: '01_in_progress'` (`project_task.py:151, 154-167`);
default `stage_id` from the first `project.task.type` linked to `ProjectProject`
ordered `fold, sequence, id` (`project_project.py:1178-1185`,
`_get_default_task_stage`); `company_id` from `ProjectProject.companyId`
(`project_task.py:1228-1231`, `_default_company_id`); and folded stage
(`ProjectTaskType.fold`) derives `state: '1_done'` on create/write when no
explicit `state` is supplied (`CLOSED_STATES` at `project_task.py:83-85`,
`update_date_end` at `:1496-1501`). No stage id is invented and no explicit
state is overridden.

**Out of scope / documented limits** (`project_task.py` pinned at
`67611077d3ee`): recurrence creation and `_inverse_state` next occurrences
(`:455-458, 1248-1253, 1366-1374`); dependency-driven state recompute and
`is_closed` (`:398-416`); `_compute_stage_id`, `_compute_company_id`,
`_compute_project_id`, `_compute_partner_id` and `_compute_milestone_id`
recomputation on related writes (`:365-386, 680-716`); sub-task computes,
`_get_all_subtasks`, `display_in_project` and `copy_data` dependency remapping
(`:870-1015, 1338-1342`); milestone validation/propagation (`:1301-1342`);
`date_end` and `date_last_stage_update` timestamps, rating mail and chatter
tracking (`:1244-1248, 1430-1483`); `user_ids`, personal stages and
`date_assign` (`:1428-1433`); timesheets (`account.analytic.line`); mail
followers/subscriptions and notifications (`:1288-1483`); quick-creation
`#tag`/`!` title parsing (`:810-820`); and portal/project-sharing ACLs,
record rules and the `parent_id` self-parent guard (`:1106-1118, 1338`).
Odoo's `project.tags.name` unique constraint is enforced by the database, and
`project.tags` CREATE(0) omits Odoo's random default `color`
(`project_tags.py:13-19`).

## Intentional differences

- Odoo's `False` recordset or many2one is `null`; ids are opaque numbers.
- `computeDependOnCounts` reproduces Odoo's unsaved-record branch, where
  `allow_task_dependencies` is ignored; this is documented rather than
  "fixed".
- `computeRepeatValues` returns the four field values instead of assigning
  them, and takes the recurrence values already read.
- `computeTaskPersonalStageId` takes the personal-stage records already
  found for the user and applies the last one, instead of assigning records.
- `computeElapsed` returns zeros for the four fields together, as Odoo's
  `update(dict.fromkeys(...))` does for tasks without a calendar or creation
  date.