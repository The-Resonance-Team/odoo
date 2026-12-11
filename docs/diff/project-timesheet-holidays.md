# Project timesheet holidays bridge

## Scope

Odoo 20 `project_timesheet_holidays` turns time off and public holidays into
timesheet lines on a company's internal project and time off task, and keeps
those lines in sync with leaves, calendars and employee state. Its ten model
files are 739 lines.

This slice adds `packages/addon-project-timesheet-holidays`, a deep module
with one root entry point, `index.ts`, and `lib/` private. It sits in tier 5
of `.dependency-cruiser.cjs` (above `addon-hr-timesheet`, tier 4, and
`addon-hr-holidays`, tier 3) and declares those two addons as dependencies. Tests import the package through its root entry only.

Out of scope: views, data, mail templates, security, controllers, the
`account.analytic.line` and `hr.leave` field/schema declarations and every
ORM/DML operation (searches, read groups, creates, writes, unlinks,
recordset filtering and the super calls). Pure functions take those results as
plain values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/project_timesheet_holidays/models/` unless stated
otherwise).

"Ported" means the pure body is in `addon-project-timesheet-holidays` and
unit-tested; it does not mean the ORM wiring is ported.

## Method mapping

### `account.analytic.line` (`account_analytic.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `holiday_id`, `global_leave_id`, `task_id` domain, indexes | `11-16` | none | **Out of scope**: schema and search domain |
| `_is_readonly` | `18-19` | `isReadonlyTimesheet` | **Ported**: a line linked to a time off or a public holiday is readonly on top of the base decision. No Odoo test; derived from the source. |
| `_get_redirect_action` | `21-33` | `getTimesheetRedirectAction` | **Ported**: the time off list/form action on the holiday ids, or the form alone with `res_id` for one holiday. |
| `_unlink_except_linked_leave` | `35-44` | `checkTimesheetUnlink` | **Ported** as the decision: a public holiday line is always a user error; a time off line is a redirect warning for holidays users and the holiday's users, a plain error otherwise. The `@api.ondelete` registration and the raises are the caller's. Odoo case: `test_unlink_timesheet_with_global_time_off`. |
| `_check_can_write` | `46-51` | `checkTimesheetWrite` | **Ported**: without superuser rights a public holiday line and a time off line return their error message. Odoo case: `test_timesheet_time_off_including_public_holiday`. |
| `_check_can_create` | `53-56` | `checkTimesheetCreate` | **Ported**: without superuser rights a line on a time off task returns the time off error. Odoo case: `test_timesheet_time_off_including_public_holiday`. |
| `_get_favorite_project_id_domain` | `58-63` | none | **Out of scope**: search domain; the base domain is the caller's. |

The `_compute_readonly_timesheet` consumer lives in `hr_timesheet`
(`account_analytic_line.py:117-125`): `computeTimesheetReadonly` feeds the
ported `_is_readonly` into `addon-hr-timesheet`'s `computeReadonlyTimesheet`.

### `hr.employee.departure` (`hr_employee_departure.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `action_register` | `7-11` | `departureTimesheetClearValues` | **Partly ported**: the pure part is the write values that detach the future timesheets from their leave (`holiday_id`, `global_leave_id` to false); the write, the unlink and the base registration are the caller's. Odoo case: `test_archive_employee_timesheet_with_leave`. |

### `hr.employee` (`hr_employee.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `create` | `11-21` | `planEmployeeCreate` | **Ported** as the decision: every created employee gets future holiday timesheets, a salary simulation gets none. The base create and the generation call are the caller's. Odoo case: `test_create_employee`. |
| `write` | `23-44` | `planEmployeeWrite` | **Ported** as the plan: archiving deletes the future holiday timesheets, unarchiving regenerates them for the employees that were inactive, a calendar change deletes then regenerates for every employee, another write does nothing; a salary simulation skips. The base write and the calls are the caller's. Odoo case: `test_write_employee`. |
| `_delete_future_public_holidays_timesheets` | `46-49` | `selectFutureHolidayTimesheets` | **Ported** as the line selection: public holiday lines of the employees from today on. The search, the link clearing and the unlink are the caller's. Odoo cases: `test_archive_employee_timesheet_with_leave`, `test_timesheet_creation_and_deletion_on_employee_archive`. |
| `_create_future_public_holidays_timesheets` | `51-85` | `planFuturePublicHolidayTimesheetValues` | **Ported**: active employees only, the calendar's future public holidays united with the company-wide ones of their company, the work hours cached per (calendar, company), one line per worked day. The read group, the search and the create are the caller's. Odoo cases: `test_create_employee`, `test_timesheet_creation_and_deletion_on_employee_archive`. |

### `hr.leave` (`hr_leave.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `timesheet_ids` | `11` | none | **Out of scope**: schema |
| `_validate_leave_request` | `13-15` | none | **Out of scope**: wiring that calls `_generate_timesheets` then the base validation |
| `_generate_timesheets` | `17-78` | `shouldGenerateLeaveTimesheets`, `planLeaveWorkHours`, `planLeaveTimesheetValues` | **Ported** as the plan: the guard (active employee, internal project, time off task, not working time), the single-day flexible hours, the work span (request days at full-day bounds in the employee timezone for a day request, the leave dates otherwise) with the linked calendar leave ignored, and one numbered line per worked day. The searches, `_list_work_time_per_day`, the old-timesheet unlink and the create are the caller's. Odoo cases: `test_validate_with_timesheet`, `test_validate_worked_leave`, `test_timesheet_time_off_including_public_holiday`, `test_timesheet_timeoff_flexible_employee`, `test_one_day_timesheet_timeoff_flexible_employee`, `test_timeoff_validation_fully_flexible_employee`, `test_timesheet_generation_for_flexible_employee_with_half_day_time_off_type`, `test_timesheet_generation_with_past_contract_timeoff`, `test_timesheet_inactive_employee`. |
| `_timesheet_prepare_line_values` | `80-93` | `prepareLeaveTimesheetValues` | **Ported**: the name, project, task, account, unit amount, user, date, holiday, employee and the task-or-project company. Odoo case: `test_validate_with_timesheet` checks the project and task. |
| `_check_missing_global_leave_timesheets` | `95-109` | `getLeaveDateRange`, `getMissingGlobalLeaveSearchDomain` | **Partly ported**: the pure window (min `date_from`, max `date_to`) and the search domain of company-wide holidays in configured companies; the search and the generation call are the caller's. |
| `action_refuse` | `111-118` | none | **Out of scope**: unlinks the leave timesheets and regenerates the public holidays (DML); the regeneration domain is above. Odoo case: `test_global_time_off_timesheet_creation_after_leave_refusal`. |
| `_action_user_cancel` | `120-126` | none | **Out of scope**: same DML. Odoo case: `test_global_time_off_timesheet_creation_after_leave_refusal`. |
| `_move_validate_leave_to_confirm` | `128-135` | none | **Out of scope**: same DML. Odoo case: `test_back_to_approval_removes_timesheets`. |
| `_force_cancel` | `137-142` | none | **Out of scope**: DML |
| `write` | `144-153` | `planZeroDayTimesheetRemoval` | **Ported** as the selection: a leave rewritten to zero days drops its timesheets. The link clearing and unlink are the caller's. |
| `_unlink_timesheets` | `155-161` | none | **Out of scope**: DML. Odoo case: `test_validate_with_timesheet` unlinks a leave. |

### `project.task` (`project_task.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `leave_types_count`, `is_timeoff_task` fields | `10-11` | none | **Out of scope**: schema and depends |
| `_compute_leave_types_count` | `13-21` | `computeLeaveTypesCount` | **Ported**: the grouped count per task, 0 without lines. The read group is the caller's. Odoo cases: `test_timeoff_task_creation_with_holiday_leave`, `test_timeoff_task_creation_with_global_leave`. |
| `_compute_is_timeoff_task` | `23-27` | `computeIsTimeoffTask` | **Ported**: a task is a time off task when it is one of the companies' time off task ids. Odoo case: `test_timeoff_task_creation_with_holiday_leave`. |
| `_search_is_timeoff_task` | `29-32` | `searchIsTimeoffTask` | **Ported**: `in` searches the time off task ids, any other operator is `NotImplemented`. Odoo case: `test_timeoff_task_creation_with_holiday_leave`. |

### `res.company` (`res_company.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `leave_timesheet_task_id` | `10-12` | none | **Out of scope**: schema and domain |
| `_create_internal_project_task` | `14-28` | `planTimeoffTaskCreation` | **Ported** as the values: a company without a time off task gets a "Time Off" task on its internal project, an existing one is kept. The create and write are the caller's. Odoo case: `test_company_create`. |

### `res.config.settings` (`res_config_settings.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `internal_project_id`, `leave_timesheet_task_id` | `10-19` | none | **Out of scope**: schema, related fields and domains |
| `_onchange_timesheet_project_id` | `21-24` | `onchangeInternalProject` | **Ported**: the task is cleared when it belongs to another project (`null`), unchanged otherwise (`undefined`). |
| `_onchange_timesheet_task_id` | `26-29` | `onchangeTimesheetTask` | **Ported**: the internal project follows a set time off task; no task changes nothing. |

### `resource.calendar.leaves` (`resource_calendar_leaves.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `timesheet_ids` | `13` | none | **Out of scope**: schema |
| `_get_resource_calendars` | `15-23` | `getResourceCalendarIds` | **Ported**: the calendars of calendar leaves, plus the calendars of the company of company-wide leaves (company-less calendars always match). The search is the caller's. Odoo cases: `test_timesheet_creation_multi_company`, `test_timesheet_generation_on_public_holiday_creation_with_global_working_schedule`. |
| `_work_time_per_day` | `25-119` | `mergeCalendarLeaveData`, `computeWorkTimePerDay` | **Ported** as two steps: the read group merge per calendar (leaves, resources, min/max window, company filter) and the interval intersection (work intervals clipped to each leave, hours summed per day in the interval timezone). `_attendance_intervals_batch` and the read groups are the caller's. Odoo cases: `test_no_timesheet_on_off_days`, `test_holiday_with_calendar_timezone`, `test_public_holiday_timesheet_date_flexible_employee_timezone`. |
| `_timesheet_create_lines` | `121-192` | `getTimesheetCompanyIds`, `getWorkHoursDateRange`, `planCalendarGlobalLeaveTimesheetValues` | **Ported** as the plan: the company filter, the [min, max] day window with Odoo's branch order, and one line per employee/worked day unless a validated time off covers the day. The read groups and the create are the caller's. Odoo cases: `test_timesheet_creation_and_deletion_for_time_off`, `test_timesheet_time_off_including_public_holiday`, `test_timesheet_creation_for_global_time_off_wo_calendar`, `test_timesheet_creation_for_global_time_off_wo_calendar_in_batch`. |
| `_timesheet_prepare_line_values` | `194-207` | `prepareGlobalLeaveTimesheetValues` | **Ported**: the name, the employee company's project, task and account, the unit amount, user, date, global leave, employee and company. Odoo case: `test_timesheet_time_off_including_public_holiday` (one line linked to the global leave). |
| `_generate_timesheeets` | `209-212` | `shouldGenerateGlobalLeaveTimesheets` | **Ported**: company-wide leaves only, for companies with an internal project and a time off task. Odoo case: `test_create_employee` (a resource-specific leave creates nothing). |
| `_generate_public_time_off_timesheets` | `214-246` | `planPublicHolidayTimesheetValues` | **Ported**: a calendar holiday applies to its calendar employees, a company-wide one to each employee's calendar, and a day with an existing public holiday timesheet is skipped. The read group and the create are the caller's. Odoo cases: `test_timesheet_creation_and_deletion_for_calendar_set_and_remove`, `test_global_time_off_timesheet_creation_after_leave_refusal`. |
| `_get_overlapping_hr_leaves` | `248-260` | `getOverlappingHrLeavesDomain` | **Ported** as the domain: company, overlap, validated state, and the calendar restriction. The search is the caller's. |
| `create` | `262-266` | none | **Out of scope**: create then generation; the generation plan is above. Odoo cases: `test_timesheet_creation_and_deletion_for_time_off`, `test_timesheet_creation_and_deletion_for_calendar_set_and_remove`. |
| `write` | `268-286` | `selectGlobalLeavesToRegenerate`, `getOverlappingHrLeavesDomain` | **Partly ported**: the leaves whose dates or calendar change (Odoo's `calendar_id is None or ...` branch included), and the overlapping leave domain. The timesheet unlink, the regeneration and the leave generation are the caller's. Odoo cases: `test_timesheet_creation_and_deletion_for_calendar_update`, `test_global_time_off_timesheet_creation_after_leave_refusal`. |
| `_regenerate_hr_leave_timesheets_on_gto_unlinked` | `288-296` | none | **Out of scope**: DML; the pure filter (leaves without a resource) is the one of `shouldGenerateGlobalLeaveTimesheets`. |

### Other files

`update.py` (`_get_timesheet_activity_query`, :10-20) is **out of scope**: a SQL
subquery for the publisher warranty activity count, not timesheet behavior.
The addon's views, data and security files are out of scope too.

## Verified versus unknown

**Verified** by `packages/addon-project-timesheet-holidays/tests/` (96 tests
across 9 files): calendar selection from calendar and company leaves (multi
company, company-less); the read group merge (leaves and resources union,
min/max window, company filter); the work time intersection (clipping, strict
overlap, the `False` resource key, per-resource hours, timezone day key,
sorting); the line values of both prepare methods (company fallback, null
fields); the generation guard, single-day flexible hours (hour, half day,
full day) and the work span (full-day request bounds in the employee timezone,
ignored calendar leaves); the numbered leave line plan, the zero-day removal,
the date window and the missing public holiday domain; the global leave
generation guard, company filter, min/max window (including the `elif`
branch order), the calendar/company plans (skipping covered days and existing
dates while keeping numbering), the overlap domain and the write regeneration
subset; the employee create/write plans, future timesheet selection, the
future public holiday plan (active employees, company leaves, per
(calendar, company) caching) and the departure values; the timesheet
readonly/protected decisions and the redirect action; the task count,
time off flag and search; the company time off task values and the settings
onchanges. Odoo test cases are cited in the test headers and in the mapping
above.

**Unknown or approximated**:

- `_attendance_intervals_batch` is not ported: the caller supplies the work
  intervals per resource, so the resource timezone grouping and the company
  timezone fallback are outside this package. The day key is a callback,
  defaulting to the UTC day.
- `employee._list_work_time_per_day`, `employee._get_tz`,
  `employee._get_version` and the version flexibility (`_is_flexible`,
  `_is_fully_flexible`, `hours_per_day`) are addon-hr/addon-hr-holidays
  behavior taken as inputs.
- A missing work hours key returns no line; Odoo indexes a defaultdict and
  some paths (a resource-specific leave in the future holiday generation)
  would raise a KeyError. The port is defensive, not a claimed parity.
- DST folds and gaps in the full-day request bounds: `computeDateFromTo`
  picks one of the two possible instants (documented in
  `docs/diff/hr-holidays-leave.md`).
- `time.max` microseconds (`23:59:59.999999`) are truncated to milliseconds
  (`23:59:59.999`).
- Translations: the line name and the error messages are English.
- Multi-company context: allowed company ids are inputs.
- ORM compute/store/depends wiring, the searches and read groups, DML, views,
  data, mail templates and security.

## Intentional differences

- Odoo's `False` is `null` for many2one ids and the resource key, `false`
  inside domains; ids are `bigint`.
- Recordsets become ordered arrays/maps with first-seen union order.
- Methods are split into functions taking plain values: each returns a plan
  (values, ids or a domain) instead of writing.
- The `write` guard `calendar_id is None or ...` is preserved as Odoo writes
  it: an absent `calendar_id` selects every leave, while `calendar_id: False`
  selects only leaves that have a calendar (an empty recordset id is `False`,
  not `None`).
- The day key of the work hours is a callback (the interval timezone in
  Odoo), not a bundled timezone database.

Evidence: `odoo-old/addons/project_timesheet_holidays/models/`,
`odoo-old/addons/project_timesheet_holidays/tests/`,
`odoo-old/addons/hr_timesheet/models/account_analytic_line.py` and the tests
under `packages/addon-project-timesheet-holidays/tests/`.
