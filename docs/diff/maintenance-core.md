# Maintenance core

## Scope

Odoo 20 `maintenance` keeps equipment and requests in
`addons/maintenance/models/`. This slice ports the pure computes and checks of
`maintenance.py` into
`packages/addon-maintenance`: one root entry point,
`packages/addon-maintenance/index.ts`, with `lib/` private and tests importing
only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-maintenance` sits in tier 3, above `addon-mail` (tier 2) and
`addon-resource`/`addon-base`/`addon-uom` (tier 1). The package imports
`@odoo/addon-mail` for the follower diff behind `_add_followers` and
`@odoo/addon-resource` for calendar-day arithmetic.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. Line numbers are that checkout's; `maintenance.py` is 553
lines there (the ticket says 567, which does not match the pinned file).

"Ported" means the pure body is in `addon-maintenance` and unit-tested; it
does not mean the ORM wiring, access rules, views, crons or DML around it are
ported.

## Method mapping

### `maintenance.stage` (`maintenance.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_order = 'sequence, id'` | `15` | `compareStageOrder` | **Ported** as a comparator. |

### `maintenance.equipment.category` (`maintenance.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_fold` | `28-33` | `computeCategoryFold` | **Ported**. |
| `_compute_equipment_count` | `49-53` | `computeCategoryEquipmentCount` | **Ported** for the per-category lookup; the read group is an input. |
| `_compute_maintenance_count` | `55-60` | `computeCategoryMaintenanceCounts` | **Ported**; open states are `normal`, `changes_requested`, `approved`, then `done` and `cancelled` are added. |
| `_unlink_except_contains_maintenance_requests` | `62-66` | `checkCategoryUnlink` | **Ported** as the message decision; the `UserError` raise is the caller's. |

### `maintenance.mixin` (`maintenance.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_maintenance_team_id` | `89-92` | `computeMixinTeamId` | **Ported**: a team of another company is cleared. |
| `_compute_maintenance_request` | `95-104` | `computeMaintenanceRequestStats` | **Ported**: MTTR, latest failure date, MTBF and estimated next failure; the request rows are inputs. |
| `_compute_maintenance_count` | `107-110` | `computeMaintenanceCounts` | **Ported**. |

### `maintenance.equipment` (`maintenance.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_track_log_get_default_subtype` | `119-123` | `computeTrackLogSubtype` | **Ported** for the subtype decision; the subtype xmlids are ids. |
| `_compute_display_name` | `126-131` | `computeEquipmentDisplayName` | **Ported**. |
| `cost` field | `145` | none | **Out of scope**: a plain stored Float, no compute. The ticket's "cost" has no pure behavior in the pinned source. |
| `warranty_date` field | `147` | none | **Out of scope**: a plain stored Date, no compute. The ticket's "warranty" has no pure behavior in the pinned source. |
| `_get_owner_methods_by_equipment_assign_to` | `158-162` | `computeOwner` | **Ported** through the decision. |
| `_get_assign_fields` | `164-165` | input of `computeAssignmentValues` | **Ported** as an input; the base method returns `[]`. |
| `_get_assignment_handlers_by_equipment_assign_to` | `167-170` | `computeAssignmentValues` | **Ported** for the base `other` handler. |
| `_compute_owner` | `173-180` | `computeOwner` | **Ported**. |
| `_compute_equipment_assignment_fields` | `183-192` | `computeAssignmentValues` | **Ported** for the base handler: assign fields are kept or set to False and `assign_date` is today. The `hr_maintenance` employee/department handlers are outside this slice. |
| `_compute_is_assigned` | `195-197` | `computeIsAssigned` | **Ported**. |
| `_onchange_category_id` | `200-201` | `computeCategoryOnchange` | **Ported**. |
| `_serial_no` constraint | `203-206` | `checkSerialNoUnique` | **Ported** as a pure comparator; the SQL `UNIQUE` constraint is the caller's. |
| `create` | `208-214` | none | **Out of scope**: `message_subscribe` is DML. |
| `write` | `216-219` | none | **Out of scope**: `message_subscribe` is DML. |
| `_read_group_category_ids` | `221-229` | `computeReadGroupCategoryDomain` | **Ported** for the domain; the sudo search and browse are the caller's. |
| `_search_is_assigned` | `231-237` | `searchIsAssignedDomain` | **Ported** for the domain; `NotImplemented` is null. |

### `maintenance.request` (`maintenance.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_order = "id desc"` | `244` | `compareRequestOrder` | **Ported** as a comparator. |
| `_default_stage` | `248-249` | none | **Out of scope**: a search. |
| `_creation_subtype` | `251-252` | none | **Out of scope**: an xmlid read. |
| `_track_log_get_default_subtype` | `254-258` | `computeRequestTrackLogSubtype` | **Ported** for the subtype decision. |
| `_get_default_team_id` | `260-276` | `computeDefaultTeamId` | **Ported**; the stage/team searches are inputs. |
| `cancel_equipment_request` | `331-332` | `computeCancelRequestPlan` | **Ported** as write values. |
| `reset_equipment_request` | `334-337` | `computeResetRequestPlan` | **Ported** as write values; the first-stage search is an input. |
| `_check_schedule_interval` | `340-345` | `checkScheduleInterval` | **Ported** as messages; the raise is the caller's. |
| `_compute_schedule_end` | `348-350` | `computeScheduleEnd` | **Ported**. |
| `_compute_duration` | `353-359` | `computeDuration` | **Ported**, with Python's half-even `round`. |
| `_check_repeat_interval` | `362-365` | `checkRepeatInterval` | **Ported** as a message. |
| `_compute_maintenance_team_id` | `368-375` | `computeMaintenanceTeamId` | **Ported**; the team company lookup is an input. |
| `_compute_user_ids` | `378-387` | `computeUserIds` | **Ported**; technician and company memberships are inputs. |
| `_compute_stage_id` | `390-423` | `computeStageId` | **Ported**; the read-group rows, requestset and stage recordsets are inputs. |
| `_compute_recurring_maintenance` | `426-429` | `computeRecurringMaintenance` | **Ported**. |
| `_read_group_equipment_id` | `431-435` | none | **Out of scope**: a search. |
| `create` | `438-448` | `computeCreateCloseDate`, `planRequestFollowerSubscribe` | **Ported** for the close-date decisions and follower partners; the create and subscribe are DML. |
| `write` | `450-481` | `shouldResetStateOnStageChange`, `planRecurringCopy`, `computeWriteCloseDate`, `computeNewFollowerPartnerIds` | **Ported** for the decisions; the copy, default-stage search, write and subscribe are DML. |
| `_add_followers` | `483-486` | `collectRequestPartnerIds`, `planRequestFollowerSubscribe` | **Ported**; the mail follower diff decides which rows are missing. |
| `_add_new_followers` | `488-492` | `computeNewFollowerPartnerIds` | **Ported** for the partner difference; the subscribe is DML. |
| `_read_group_stage_ids` | `495-502` | `computeStageSearchDomain` | **Ported** for the domain; the search and browse are the caller's. |

### `maintenance.team` (`maintenance.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_todo_requests` | `531-540` | `computeTodoRequestCounts` | **Ported** for the dashboard counts; the search and read group are inputs. |
| `_compute_equipment` | `543-545` | `computeTeamEquipmentCount` | **Ported**. |
| `_alias_get_creation_values` | `547-553` | `computeAliasCreationValues` | **Ported** for the model id and defaults merge; `ast.literal_eval` of the stored defaults is not ported (the parsed defaults are an input). |

### `res.config.settings` (`res_config_settings.py`)

The file only declares `module_maintenance_worksheet` (`:10`), a boolean
field that toggles an optional module. There is no compute, constraint or
override, so there is no pure behavior to port; the field and the module
toggle are **out of scope**.

## Verified

Evidence: `packages/addon-maintenance/tests/` imports only `../index` and runs
with `bun test` in the package: 112 tests across 9 files, all passing on the
pinned source. Each test names the Odoo method and line range it covers.

- Stage order and stage assignment: team stages plus unassigned stages,
  stable sequence sort, keeping a valid stage, replacing an invalid one, the
  unassigned fallback for a team without a group and the all-stages fallback
  for a request without a team. Odoo case:
  `addons/maintenance/tests/test_maintenance.py::test_10_equipment_request_category`
  (a request moves between stages).
- Request schedule and duration: one-hour default end, hour difference
  rounded to two decimals (half-even), both-bounds-or-neither and
  end-not-before-start checks, repeat interval at least one. Odoo cases:
  `test_maintenance_request_default_schedule_dates`,
  `test_schedule_date_and_end_must_be_set_together` and
  `test_calendar_with_recurrence.py::test_dblclick_event_from_calendar`
  (a 2-hour duration).
- Recurrence: the recurring copy for `forever` and `until`, day/week/month/
  year intervals with dateutil day clamping, the `now` fallback, the
  one-hour minimum slot and the non-preventive/not-recurring/not-done
  guards. Odoo cases: `test_forever_maintenance_repeat_type` and the
  calendar recurrence tests (day and week units).
- Close dates: create clears a close date on a non-done request and stamps
  today on a done one; write stamps today on done and clears it on another
  state. Odoo case: `test_done_maintenance_no_close_or_schedule_date`.
- Equipment: display name with and without a serial number (the
  `test_10_equipment_request_category` monitor has serial `MT/127/18291015`),
  owner by assignment selection, assignment values, is-assigned, category
  onchange, serial-number uniqueness (the empty string is a value, null is
  SQL NULL) and the assigned search domain.
- Multi-company: the mixin team is cleared for another company, the request
  team follows the equipment company, technicians are filtered by the request
  company and the category kanban domain is restricted to allowed companies.
  Odoo case:
  `addons/maintenance/tests/test_maintenance_multicompany.py::test_00_equipment_multicompany_user`
  (a user sees 2 categories, an equipment manager with both companies 3).
- Category: fold, equipment count, open/total request counts and the unlink
  message.
- Followers: partner order and dedup, missing-follower insertion through the
  mail diff, rows of another request ignored and the write snapshot
  difference.
- Team: dashboard counts split by schedule year, high priority ('3'),
  changes-requested state and unscheduled; equipment count; alias model id and
  defaults merge without mutating the input.

## Unknown

- ORM compute/store/`depends` wiring, recompute triggers and cache
  behavior; the ported functions decide values only.
- `_read_group` ordering: the stage compute depends on the group iteration
  order before the stable sequence sort; the caller supplies the rows, so SQL
  group order is not claimed. Within a group, an `id:recordset` aggregate is
  `ARRAY_AGG(id ORDER BY id)` (odoo/orm/models.py:339), so the port takes the
  group's ids in ascending id order.
- Translations: messages are the English source strings (including the
  typographic apostrophe of the category unlink message); Odoo runs them
  through `_`/`self.env._`.
- The SQL `UNIQUE` semantics beyond the pure comparator: collation, case
  sensitivity and PostgreSQL storage. The port treats null as NULL and the
  empty string as a value.
- `_compute_duration` rounding: `pythonRound` now reproduces CPython's
  `round()` exactly (ties to even over the exact binary value, then the
  nearest double to the decimal). The conversion of the rounded value to an
  integer field is the caller's.
- `planRecurringCopy` with `repeat_type = 'until'` and no `repeat_until`:
  the Python source compares a date with False and would raise a TypeError;
  the port copies nothing and the behavior is unknown.
- `_alias_get_creation_values`: `ast.literal_eval` of the stored
  `alias_defaults` string, and the alias model lookup, are not ported.
- The `hr_maintenance` extension (employee/department assignment handlers,
  owner and is-assigned overrides, departure unassignment) is a separate
  addon outside this slice.
- The calendar recurrence SQL helper, views, security, data files, crons and
  all DML.

## Intentional differences

- Odoo's empty recordset or `False` many2one is `null`; ids are opaque
  `bigint` values.
- Checks return Odoo's message or `null` instead of raising
  `ValidationError`/`UserError`.
- `_read_group` results, search results, the context today and now, and
  recordset contents are inputs, not ORM calls.
- Write methods return plans (`{state, stageId}`, `{scheduleDate,
  scheduleEnd}`, close dates and partner ids) instead of mutating
  recordsets.
- Domains are returned in prefix notation; `NotImplemented` is `null`.
- Dates are ISO `YYYY-MM-DD` strings and datetimes naive UTC
  `YYYY-MM-DD HH:MM:SS` strings.
- The MTTR/MTBF averages are truncated with `Math.trunc` like `int(value)`,
  including toward zero for negative values.
- `computeNewFollowerPartnerIds` keeps the owner/technician order where the
  source materializes a Python `set`.