# HR timesheet task

## Scope

Odoo 20 `hr_timesheet` extends `project.task` with timesheet-driven hours
(effective, remaining, total spent, sub-task effective), progress and overtime,
the `allow_timesheets` flag, allocated-hours parsing from the display name,
remaining-hours percentage, and the private-task constraint. The
`project.project` extension (encode UoM, effective and remaining hours,
overtime, timesheet statistics, analytic-account constraint and creation
filter, total timesheet time) is documented in
[hr-timesheet-applicability.md](hr-timesheet-applicability.md): #275 merged
after this slice and its `lib/project-timesheet.ts` and
`lib/project-timesheet-checks.ts` implementations are the canonical ones.

The rewrite's storage for `project.task` already exists in
`packages/pkg-db`. Storage is not behavior. This slice adds the pure behavior
in `packages/addon-hr-timesheet`: one root entry point,
`packages/addon-hr-timesheet/index.ts`, with `lib/` private. Tests import
only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-hr-timesheet` sits in tier 4 with
`addon-project`, above `addon-account` (tier 3), `addon-hr` (tier 2) and
`addon-resource` (tier 1). The package depends on `@odoo/addon-uom` for
Odoo's `float_round`; this slice's exact Python `round(x, 2)` is in
`lib/python-round.ts`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`, `addons/hr_timesheet/models/project_task.py` and
`project_project.py` unless stated otherwise.

"Ported" means the pure body is in `addon-hr-timesheet` and unit-tested; it
does not mean the ORM wiring is ported. The ORM searches, `_read_group` calls,
SQL, translations, UoM records and record writes stay in the caller.

Out of scope by ticket: the grid views, the timer, mail/chatter and ORM/DML.

## Method mapping

### `project.task` timesheet extension (`project_task.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| field declarations | `38-63` | none | **Out of scope**: schema, related fields, compute/store/depends wiring. The computes are mapped in their own rows. |
| `TASK_PORTAL_READABLE_FIELDS` | `65-67` | none | **Out of scope**: portal field list. |
| `_check_project_root` | `69-73` | `checkProjectRoot` in `lib/task-timesheet.ts` | **Ported**: a task without project and not a template cannot keep timesheets; the port returns the offending ids instead of raising. Gap: the sudo search and the translated `UserError` are the caller's. Evidence: `tests/task-timesheet.test.ts`; Odoo `test_timesheet.py:703-719`. |
| `_uom_in_days` | `75-76` | `computeEncodeUomInDays` in `lib/project-timesheet.ts` | **Ported**: the encode UoM is the day UoM (the many2one is compared by id). |
| `_compute_encode_uom_in_days` | `78-79` | `computeEncodeUomInDays` | **Ported** as the same decision; the field assignment is the caller's. |
| `_compute_allow_timesheets` | `81-84` | `computeAllowTimesheets` in `lib/task-timesheet.ts`, exported as `computeTaskAllowTimesheets` | **Ported**: a task follows its project, a task without project follows its template flag. Evidence: Odoo `test_timesheet.py:547-548`, `test_task_templates.py:22-32`. |
| `_search_allow_timesheets` | `86-98` | none | **Out of scope**: search domain over `project.project._search`. |
| `_compute_effective_hours` | `100-109` | `computeEffectiveHours`, `computeTaskTimesheetTotals` in `lib/task-timesheet.ts` | **Ported**: the sum of the task's timesheet unit amounts, 0 without a timesheet; the grouped form keys the sum and the count by task. Gaps: `_read_group` and the recordset branch are inputs. Evidence: Odoo `test_timesheet.py:720-746`. |
| `_get_domain_effective_hours` | `111-112` | none | **Out of scope**: the domain is the caller's input selection. |
| `_compute_progress_hours` | `114-123` | `computeProgressHours` in `lib/task-timesheet.ts` | **Ported**: with a positive allocation, progress is effective plus sub-task hours over the allocation at 2 decimals (Python round) and overtime is the positive excess; otherwise both are 0. Evidence: Odoo `test_timesheet.py:720-746`; `tests/task-timesheet.test.ts` pins the half-even rounding. |
| `_read_group_select` (`progress:avg`) | `125-137` | none | **Out of scope**: SQL aggregate expression. |
| `_compute_remaining_hours_percentage` | `139-145` | `computeRemainingHoursPercentage` in `lib/task-timesheet.ts` | **Ported**: remaining over the allocation, 0 without a positive allocation. |
| `_search_remaining_hours_percentage` | `147-159` | none | **Out of scope**: SQL search with the rating operator mapping. |
| `_compute_remaining_hours` | `161-167` | `computeRemainingHours` in `lib/task-timesheet.ts`, exported as `computeTaskRemainingHours` | **Ported**: without own allocation and without a parent (or project) allocation remaining is 0; otherwise allocation minus effective and sub-task hours. Evidence: Odoo `test_timesheet.py:1069-1175` (six cases). |
| `_compute_total_hours_spent` | `169-172` | `computeTotalHoursSpent` in `lib/task-timesheet.ts` | **Ported**: effective plus sub-task hours. |
| `_compute_subtask_effective_hours` | `174-177` | `computeSubtaskEffectiveHours` in `lib/task-timesheet.ts` | **Ported**: the sum of each direct child's effective plus sub-task hours. Gap: Odoo reads children with `active_test=False`; the caller supplies archived children too. Evidence: Odoo `test_timesheet.py:525-573`. |
| `_get_group_pattern` | `179-183` | `extractAllocatedHours` in `lib/task-allocated-hours.ts` | **Ported**: the `\s(\d+(?:\.\d+)?)[hH]` allocated-hours group. |
| `_prepare_pattern_groups` | `185-186` | `extractAllocatedHours` | **Ported** in effect: the allocated group is parsed first; the base groups stay in the caller. |
| `_get_cannot_start_with_patterns` | `188-189` | `extractAllocatedHours` | **Ported**: the display name may not start with a number and an hour unit (the anchored gate of `project/models/project_task.py:829-846`). Evidence: Odoo `test_project_task_quick_create.py:30-32`. |
| `_extract_allocated_hours` | `191-195` | `extractAllocatedHours` | **Ported**: only a task allowing timesheets reads the hour groups, sums them and removes them from the display name. Evidence: Odoo `test_project_task_quick_create.py:18-28`. |
| `_get_groups` | `197-198` | `extractAllocatedHours` | **Ported** for the allocated group being first; the tag, user and priority groups are the caller's. |
| `action_view_subtask_timesheet` | `200-236` | none | **Out of scope**: window action and views. |
| `action_print_timesheets` | `238-249` | none | **Out of scope**: report action and notification. |
| `_get_timesheet` | `251-253` | none | **Out of scope**: getter (overridden in sale_timesheet). |
| `_get_timesheet_report_data` | `255-269` | none | **Gap**: the report's grouped timesheets and sub-task index are not ported; report rendering is out of scope. |
| `_compute_display_name` | `271-284` | none | **Out of scope**: translated display-name suffix; it also needs `_format_portal_hours` and the UoM day conversion. The numbers it shows come from the ported computes. |
| `_unlink_except_contains_entries` | `286-318` | none | **Out of scope**: `ondelete` check over access-dependent searches and `RedirectWarning`. |
| `_convert_hours_to_days` | `320-324` | none | **Out of scope**: UoM conversion is `addon-uom`'s; the caller converts and rounds. |
| `_get_portal_total_hours_dict` | `326-334` | none | **Gap**: the portal totals (allocated and effective over timesheetable tasks without their sub-tasks) are not ported; portal is not named by the ticket. |
| `_get_template_field_blacklist` | `336-341` | none | **Gap**: the template copy blacklist (`allocated_hours` when the default project does not allow timesheets) is not ported; template copy is out of scope. |

### `project.project` timesheet extension (`project_project.py`)

The `project.project` computes and checks are documented in
[hr-timesheet-applicability.md](hr-timesheet-applicability.md); slice #275
is this branch's parent commit, so the counts below include its tests too. Its `lib/project-timesheet.ts` and
`lib/project-timesheet-checks.ts` are the canonical implementations, shared
with `project.task` for `computeEncodeUomInDays`; this slice keeps no
duplicate export.

### Related behavior elsewhere

| Odoo 20 method | Source | Status |
| --- | --- | --- |
| `_compute_subtask_allocated_hours` | `addons/project/models/project_task.py:652-654` | **Ported in `@odoo/addon-project`** as `computeSubtaskAllocatedHours` (`docs/diff/project-task.md`); not duplicated here. This slice ports the hr_timesheet sub-task effective hours instead. |

## Verified versus unknown

**Verified** by `packages/addon-hr-timesheet/tests/` (133 tests across 9 files
for the package; this slice contributes 29 across `task-timesheet.test.ts` and
`task-allocated-hours.test.ts`, and the shared `project-timesheet.test.ts`
cases are documented in [hr-timesheet-applicability.md](hr-timesheet-applicability.md)):
effective hours and per-task timesheet counts, progress and overtime from
allocated and effective hours (including half-even rounding), remaining hours
for the six Odoo parent/sub-task/project allocation cases and for
calendar-derived effective hours, remaining percentage, total hours spent,
sub-task effective hours, `allow_timesheets` for tasks with and without a
project, the private-task constraint, allocated-hours parsing (including the
"cannot start with" gate and the `30.H`/`2.h` non-matches), and the shared
encode UoM and days decision.

**Unknown**:

- No runtime differential against Odoo was run.
- ORM compute/store/depends wiring, recompute order, cache invalidation and
  multi-record recordsets are not modelled; each function decides one record's
  value (or groups already-read rows).
- **Employee calendar**: the ticket asks for remaining hours with the employee
  calendar, but `_compute_remaining_hours` (`project_task.py:161-167`) has no
  calendar dependency: its `depends` list is allocated, effective, sub-task,
  parent allocation and project allocation. Calendar-based timesheet entry
  (`timesheet_calendar`, `test_timesheet.py:899-975`, calendar setup
  `:931-945`) belongs to `account.analytic.line`, which is another slice. The
  test feeds the calendar-derived 8 hours as effective hours and checks the
  remaining hours; the hours-from-calendar conversion itself is not verified
  here.
- `_read_group` results (grouping, aggregates, ordering) are caller inputs, so
  the grouping semantics are not verified here.
- Translations, display names and the report/action payloads are not ported.
- The local `float_round` and Python `round` helpers are not cross-checked
  against `@odoo/pkg-currency` or a Python oracle in this package.

## Intentional differences

- Odoo's `False` value is `null` and ids are opaque bigints.
- `checkProjectRoot` returns the offending ids instead of raising a translated
  exception.
- `extractAllocatedHours` returns the parsed values instead of assigning
  `allocated_hours` and `display_name`.
