# Project miscellaneous behavior

## Scope

Odoo 20 `project.milestone`, `project.task.recurrence`, `project.task.type`
and `project.role` provide the project master data around tasks: milestone
ordering, reached dates, deadline status, task counts, completion, display
names and the milestone search domain; recurrence interval and end-date
checks, the repeat period, the next-occurrence predicate and the values reset
when an occurrence is copied; task stage defaults, ordering, the rating
request deadline and the personal-stage ownership rules; the role color
default and the role user domain.

The rewrite's storage already exists (`packages/pkg-db/prisma/models/project/project.prisma`
for `ProjectMilestone`, `ProjectTaskRecurrence`, `ProjectTaskType` and
`ProjectRole`). Storage is not behavior. This slice adds the pure behavior in
`packages/addon-project`: one root entry point,
`packages/addon-project/index.ts`, with `lib/` private. Tests import only that
root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-project` sits in tier 2 with `addon-hr`, `addon-product`,
`addon-analytic`, `addon-mail` and `addon-slides`, above
`addon-base`/`addon-uom` (tier 1) and below `addon-account`/`addon-stock`/
`addon-crm` (tier 3).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. The ticket names `addons/project/models/project_milestone.py`
(141 lines), `project_task_recurrence.py` (122), `project_task_type.py` (239)
and `project_role.py` (24).

"Ported" means the pure body is in `addon-project` and unit-tested; it does not
mean the ORM wiring is ported.

## Method mapping

### `project.milestone` (`project_milestone.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_order = "sequence, deadline, is_reached desc, name"` | `16` | `compareMilestones` | **Ported**, verified for sequence, deadline, reached-first and name tie-breaks, a NULL deadline sorting last (PostgreSQL ASC) and a NULL `is_reached` sorting first (PostgreSQL DESC). Name collation is unknown (see below). |
| `_get_default_project_id` | `18-19` | `getDefaultMilestoneProjectId` | **Ported**: `default_project_id or active_id`, verified including the Python `or` fallback. |
| `_compute_reached_date` | `37-40` | `computeReachedDate` | **Ported**, verified for a reached milestone (today) and an unreached one (none). |
| `_compute_is_deadline_exceeded` | `42-46` | `computeIsDeadlineExceeded` | **Ported**, verified for a past deadline, today, a reached milestone and no deadline. Follows `test_project_milestone.py:372-379`. |
| `_compute_is_deadline_future` | `48-51` | `computeIsDeadlineFuture` | **Ported**, verified for a future deadline, today and no deadline. |
| `_compute_task_count` | `53-63` | `computeMilestoneTaskCounts` | **Ported** given the `milestone_id` read-group rows (`__count`, `state:array_agg`): the count and the number of CLOSED_STATES per milestone, with a `(0, 0)` default. The domain and the read group are the caller's. |
| `_compute_can_be_marked_as_done` | `65-88` | `computeNewMilestoneCanBeDone` (:65-69), `computeCanBeMarkedAsDone` (:71-88) | **Ported** as both branches: the new-record branch (`all([])` is true) and the stored branch (reached is false; closed > 0 and no opened task, with a `(0, 0)` default). Follows `test_project_milestone.py:356-379`. |
| `_compute_project_allow_milestones` | `90-93` | `computeProjectAllowMilestones` | **Ported** as the value of the project's flag; `project_id` is required, so the value is only null for a missing project. |
| `_search_project_allow_milestones` | `95-99` | `searchProjectAllowMilestones` | **Ported for the domain**: `project_id in <matching ids>`. The project search is the caller's. |
| `action_view_tasks` | `101-110` | none | **Out of scope**: UI action. |
| `_get_fields_to_export`, `_get_data`, `_get_data_list` | `112-121` | none | **Out of scope**: project-update email payload. |
| `copy` | `123-130` | none | **Out of scope**: DML; the milestone mapping is copy-context plumbing. |
| `_compute_display_name` | `132-141` | `computeMilestoneDisplayName` | **Ported**: the deadline suffix with and without the `formatted_display_name` context, verified for the display context off and no deadline. `format_date` is an input. |

### `project.task.recurrence` (`project_task_recurrence.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `repeat_interval` / `repeat_unit` / `repeat_type` / `repeat_until` selections | `16-27` | types `RepeatUnit`, `RepeatType`, `RecurrenceRule` | **Storage only** (out of scope): the columns exist; the selections are represented as TypeScript unions. |
| `_check_repeat_interval` | `29-32` | `checkRepeatInterval` | **Ported**, verified for a positive interval, zero, negative, a mixed list and a NULL (the empty Integer cached as 0). Returns the Odoo message instead of raising `ValidationError`. |
| `_check_repeat_until_date` | `34-38` | `checkRepeatUntilDate` | **Ported**, verified for a non-until repeat, yesterday (rejected), today (accepted, since Odoo compares `< today`), tomorrow and a NULL end date (treated as unset; Odoo would raise a TypeError). |
| `_get_recurring_fields_to_copy` | `40-44` | `RECURRING_FIELDS_TO_COPY` | **Ported** as a readonly list. |
| `_get_recurring_fields_to_postpone` | `46-50` | `RECURRING_FIELDS_TO_POSTPONE` | **Ported** as a readonly list. |
| `_get_last_task_id_per_recurrence_id` | `52-60` | `getLastTaskIdPerRecurrenceId` | **Ported** given the `id:max` rows; Odoo's empty-recordset shortcut is the caller's. |
| `_get_recurrence_delta` | `62-65` | `addRecurrencePeriod` | **Ported**: relativedelta units on a calendar date (day, week = 7 days, month and year with dateutil's month-end clamp and year normalization), verified for every unit, leap days, negative and 13-month deltas. |
| `_create_next_occurrences` | `67-88` | `shouldCreateOccurrence` | **Partially ported**: the `should_create_occurrence` predicate (:71-78), verified for forever, no deadline, no end date, a next date equal to and after the end date, and the month clamp. The copy, create and dependency resolution (:80-88) are out of scope. |
| `_create_next_occurrences_values` | `90-122` | `computeNextOccurrenceStage` (:108), `computePostponedDeadline` (:115-118) | **Partially ported**: the stage reset and the postponed-date arithmetic (`value and value + delta`). `copy_data`, `Command`, child recursion and the create (:92-122) are out of scope. |

### `project.task.type` (`project_task_type.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_order = "sequence, id"` | `14` | `compareTaskTypes` | **Ported**, verified for sequence, the id tie-break and a NULL sequence last. |
| `_get_default_project_ids` | `16-18` | `getDefaultTaskTypeProjectIds` | **Ported**: one-element list or null. |
| `_default_user_id` | `20-21` | `getDefaultTaskTypeUserId` | **Ported**, verified with and without a context project and without a user. |
| stage fields (`active`, `name`, `project_ids`, mail/rating templates, `fold`, `auto_validation_state`, `rotting_threshold_days`, `user_id`, rating fields) | `23-76` | none | **Out of scope**: storage; the schema already exists. `user_id` and `rating_request_deadline` computes are ported below. |
| `_compute_rating_request_deadline` | `78-82` | `computeRatingRequestDeadline` | **Ported**, verified for every period (daily 1 … yearly 365), an unknown period and an unset one (both add zero days). Datetimes are instants, so a day is exactly 86 400 000 ms. |
| `unlink_wizard` | `84-107` | none | **Out of scope**: wizard and UI action. |
| `write` | `109-121` | none | **Out of scope**: DML and mail-template flags. |
| `_unlink_if_remaining_personal_stages` | `123-150` | none | **Out of scope**: ondelete, `_read_group` and DML. |
| `_prepare_personal_stages_deletion` | `152-188` | none | **Out of scope**: assigns `stage_id` on personal-stage records during unlink (DML); the replacement selection is not a field or a check. |
| `action_unarchive` | `190-209` | none | **Out of scope**: UI action and wizard. |
| `_compute_user_id` | `211-217` | `computeTaskTypeUserId` | **Ported**, verified that a stage linked to projects loses its owner and a stage without projects keeps it. The compute only clears. |
| `_check_personal_stage_not_linked_to_projects` | `219-222` | `checkPersonalStageNotLinkedToProjects` | **Ported**, verified for a personal stage with projects (Odoo message), one without projects and a project stage without owner. Returns the message instead of raising `UserError`. |
| `_send_rating_all` | `228-239` | none | **Out of scope**: cron, mail and commit. |

### `project.role` (`project_role.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_default_color` | `10-11` | `computeRoleDefaultColor`, `ROLE_COLOR_MIN`, `ROLE_COLOR_MAX` | **Ported** with the random source as an input: a uniform draw in [0, 1) maps to `randint(1, 11)`, both bounds included. Verified at the bounds and across the range. |
| `active`, `name`, `color`, `sequence` fields | `13-16` | none | **Out of scope**: storage; the columns exist. |
| `user_ids` domain | `17-24` | `getRoleUserDomain` | **Ported** as a domain descriptor `all_group_ids = <group id>`; the group reference and the ORM search are the caller's. |

## Verified versus unknown

**Verified** by `packages/addon-project/tests/` (83 tests across four files):
the listed pure cases of milestone ordering, reached date, deadline exceeded
and future, task counts, both can-be-marked-as-done branches, the project flag
and search domain and the display name; recurrence period arithmetic for every
unit, the next-occurrence predicate, both checks, the field lists, the last
task map, the postponed deadline and the stage reset; task type defaults,
ordering, rating deadline, owner compute and personal-stage check; role color
and user domain. Expected values are transcribed from the Odoo source;
milestone deadline and completion cases follow `test_project_milestone.py` and
recurrence cases follow `test_project_recurrence.py`. No differential run
against a live Odoo is included in this slice.

**Unknown**: ORM compute/store/depends wiring and recompute triggers,
multi-record recordsets, context and company-dependent values, translations,
mail/chatter, activities, crons, access rules, SQL constraints and indexes,
DML, UI actions and endpoints; the database collation and jsonb ordering of
translated names; many2many storage and ordering; whether `all_group_ids`
exists in the rewrite user schema; dateutil behavior outside the exercised
units (mixed components, absolute `day`, `leapdays`); the time of day of
`date_deadline` (the port works on its UTC date part); the personal-stage
deletion reassignment; and Odoo's TypeError on an unset `repeat_until` with an
`until` repeat.

Evidence: `odoo-old/addons/project/models/{project_milestone,project_task_recurrence,project_task_type,project_role,project_task}.py`,
`odoo-old/addons/project/tests/{test_project_milestone,test_project_recurrence,test_project_task_type}.py`,
`odoo-old/odoo/orm/{fields_temporal,fields_misc,models}.py`,
`packages/pkg-db/prisma/models/project/project.prisma` and the tests under
`packages/addon-project/tests/`.

## Intentional differences

- Odoo's `False`/empty value is `null`; ids are opaque `bigint` values and
  dates are ISO `YYYY-MM-DD` calendar strings (`CalendarDate`).
- Checks return a message string or `null` instead of raising
  `UserError`/`ValidationError`; `checkPersonalStageNotLinkedToProjects`
  returns Odoo's message, the others a short descriptor.
- `_read_group`, `search` and `search_count` results are inputs, not ORM
  calls.
- `date_deadline` is a Datetime in Odoo; the recurrence ports take its UTC
  date part and the caller preserves the time of day.
- A NULL Boolean column reads as `false` in the computes, matching Odoo's
  `Boolean.convert_to_cache` (`bool(value)`).
- `computeRoleDefaultColor` takes the uniform random draw as an input instead
  of calling `randint`.
- `checkRepeatUntilDate` accepts an unset end date; Odoo would raise a
  TypeError comparing it to today.
- `compareMilestones` compares names by code unit; Odoo orders the stored
  translated value in PostgreSQL.
