# HR holidays attendance bridge

## Scope

Odoo 20 `hr_holidays_attendance` is the bridge between time off and
attendances: it lets time rules produce overtime and extra hours, lets
attendance hours feed `worked_hours` accrual levels, and extends the work
entry generation of `hr.version` with attendance, working-time leave and
public holiday inputs. Its models folder (including `__init__.py`) is 570 lines; the
ten model files alone are 558.

This slice adds `packages/addon-hr-holidays-attendance`, a deep module with
one root entry point, `index.ts`, and `lib/` private. It sits in tier 4 of
`.dependency-cruiser.cjs` (above `addon-hr-holidays` and
`addon-hr-attendance`, both tier 3) and declares those two addons plus
`addon-resource` (the interval engine) as dependencies. Tests import the
package through its root entry only.

Out of scope: views, data, mail templates, security, the
`hr.leave.attendance.report` SQL view, controllers, and every ORM/DML
operation (searches, writes, creates, unlinks, recordset filtering and the
super calls). Pure functions take those results as plain values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/hr_holidays_attendance/models/` unless stated
otherwise).

"Ported" means the pure body is in `addon-hr-holidays-attendance` and
unit-tested; it does not mean the ORM wiring is ported.

## Method mapping

### `hr.attendance` (`hr_attendance.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_work_entry_type_domain` | `15-16` | `getAttendanceWorkEntryTypeDomain` | **Ported**: the addon-hr-attendance base domain plus `requires_allocation = False`. Odoo case: `test_work_entry_attendance.test_allowed_work_entry_types_exclude_allocation_types`. |
| `write` (credit reversal) | `18-35` | `planAttendanceCreditReversal` | **Ported** as the id decision: a write of `check_in`, `check_out` or `employee_id` reverses every attendance unless `skip_time_rules`, and a write to `refused` or `draft` reverses the validated ones; the union preserves recordset order. The `_reverse_allocation_credits` call and `super().write` are the caller's. Odoo cases: `test_time_rule_allocation_log.test_source_write_reverses_inplace_credit`, `test_source_write_no_change_when_non_time_field`; `test_time_rule_pipeline.test_attendance_write_triggers_time_rule_recompute` writes an attendance and re-evaluates its rules. The `skip_time_rules` branch is source-transcribed: no Odoo test writes an attendance under that context (`test_skip_time_rules_context_prevents_trigger` creates a leave with `skip_rules` and never writes an attendance). |
| `_reverse_credits_on_unlink` | `37-40` | `attendanceIdsOnUnlink` | **Ported** as the id list. The `@api.ondelete(at_uninstall=False)` registration is ORM wiring, out of scope. |

### `hr.employee` (`hr_employee.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_hours_last_month` | `11-37` | `getHoursLastMonthBounds`, `computeHoursLastMonth` | **Ported**: the local month start is computed per `tz` group (zoneinfo through Intl), the output attendances are filtered on `check_in < now` and `check_out > start`, summed per employee and rounded to 2 decimals (halves to even). The `_read_group` is the caller's. |
| `get_attendance_data_by_employee` | `39-56` | `mergeOvertimeHours` | **Ported**: the overtime rows overwrite `overtime_hours` of the base aggregate. Odoo case: `test_time_rule_pipeline.test_get_attendance_data_worked_hours_and_overtime_hours`. |

### `hr.leave.accrual.level` (`hr_leave_accrual_plan_level.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `frequency` selection value | `9-15` | `WORKED_HOURS_FREQUENCY` | **Ported** as the value `'worked_hours'`; the field declaration is ORM. |
| `_check_worked_hours` | `17-26` | `checkWorkedHours` | **Ported**: returns the ValidationError message, or null. |
| `_compute_frequency` | `28-32` | `computeFrequency` | **Ported**: `worked_hours` at the start of the period becomes `hourly`. |
| `_compute_yearly_gain` | `34-43` | `computeYearlyGain` | **Ported**: `added_value * 52 * hours_per_week` for `worked_hours`, else the base value. |
| `_get_hourly_frequencies` | `45-47` | `getHourlyFrequencies` | **Ported**: appends `worked_hours`. |

Odoo cases: `test_accrual_allocations.test_frequency_hourly_attendance` and
`test_accrual_allocation_based_on_attendance` create `worked_hours` levels.

### `hr.leave.allocation` (`hr_leave_allocation.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_accrual_plan_level_work_entry_prorata` | `13-40` | `computeWorkEntryProrata` | **Ported**: `worked_hours` levels sum the united validated attendance spans clipped to `[start_date 00:00, end_date 00:00)`; other levels keep the base value. The search and `ensure_one` are the caller's. Odoo cases: `test_accrual_allocation_with_overlapping_attendance`, `test_accrual_allocation_with_overlapping_attendance_timezone`, `test_accrual_allocation_based_on_attendance`. |

### `hr.leave` (`hr_leave.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_display_name` | `9-20` | `computeTimeRuleLeaveDisplayName` | **Ported**: a time-rule leave is `<type> <h>h<mm>` (`<h>h` when the minutes are zero), seconds truncated. No Odoo test in this addon asserts it. |

### `hr.time.rule` (`hr_time_rule.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_apply_attendance_output` | `9-19` | `planAttendanceOutputCredits` | **Ported** as the credit plan of the base result's `excess_alloc`/`deficit_alloc`; the crediting arithmetic is addon-hr-holidays `planAllocationCredits`. The base method, the allocation writes and returning the base result are the caller's. Odoo cases: `test_time_rule_pipeline.test_apply_attendance_output_returns_result`, `test_leave_compensation_allocation_on_excess`. |

### `hr.version` (`hr_version.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `has_static_work_entries` | `15-20` | `hasStaticWorkEntries` | **Ported**: `not attendance_based`. |
| `_get_attendance_intervals` | `22-35` | `planAttendanceIntervals` | **Ported** as the mapping: attendance-based resources get empty intervals, the super result is merged over them. The calendar read is the caller's. |
| `_get_work_entry_source_fields` | `37-40` | `getWorkEntrySourceFields` | **Ported**: appends `attendance_based` and `attendance_ids`. |
| `_resolve_attendance_intervals` | `42-44` | `resolveIntervalsBySequence` | **Ported**: the helper itself is hr_work_entry `hr_time_rule.py:31-47`; each slice takes the covering payload of lowest sequence, ties keeping the first in input order, and a slice whose winner is an empty work entry type recordset (`id` 0n, from a False `_get_default_work_entry_type_id()`) is dropped by Odoo's `if best:`. |
| `_get_version_work_entries_values` | `46-172` | `planVersionAttendanceWorkEntries` | **Ported** as the attendance plan: it builds the three context interval maps (`knocked_day_intervals`, `time_on_intervals`, `att_coverage_intervals`, all `keep_distinct=True`) and the attendance work entry values (type, employee, version, company, `_from_attendance`, `attendance_ids`), resolving attendances against working-time leaves by sequence. The knocked day bounds are the employee's local days (`check_in.astimezone(tz).date()` / `check_out.astimezone(tz).date()`, :115-116), not the UTC days. The searches, the base generation and `base_vals + attendance_vals` are the caller's. Odoo cases: `test_work_entry_attendance.test_basic_generation`, `test_attendance_based_break_duration_reduces_work_entry`, `test_timezones`, `test_attendance_within_period`, `test_attendance_spanning_days`, `test_multiple_attendances_same_day`, `test_gto_flexible_calendar`, `test_working_time_leave_keeps_attendances_of_its_type_on_other_days`; `test_time_rule_pipeline.test_working_time_leave_before_attendance_overlapping`, `test_attendance_before_working_time_leave_overlapping`. |
| `_get_real_attendances` | `174-179` | `getRealAttendances` | **Ported**: `(attendances - knocked) - leaves - worked_leaves` with the interval engine. |
| `_generate_work_entries_postprocess_adapt_to_calendar` | `181-189` | `shouldAdaptToCalendar` | **Ported** as the decision: attendance values and fully flexible versions keep their real duration. The super decision is the caller's. |
| `_get_more_vals_attendance_interval` | `191-197` | `getMoreValsAttendanceInterval` | **Ported** as the extra `('attendance_ids', attendance)` vals; the base vals are the caller's. |
| `_get_valid_leave_intervals` | `199-229` | `getValidLeaveIntervals` | **Ported**: absences are cut by worked time, working-time leaves by attendance coverage, with `keep_distinct=True`; a null payload or another `count_as` keeps the interval. The context reads are the caller's. Odoo cases: the working-time overlap tests above. |

### `ir.ui.menu` (`ir_ui_menu.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_load_menus_blacklist` | `9-16` | `isLeaveAttendanceReportBlacklisted` | **Ported** as the decision: hidden unless the user is both an attendance manager and a holidays user. The group checks, `env.ref` and the list append are the caller's. No Odoo test asserts it. |

### `res.company` (`res_company.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `attendance_work_entry_type_id` domain | `9-11` | `COMPANY_ATTENDANCE_WORK_ENTRY_TYPE_DOMAIN` | **Ported** as the domain leaves. The field is ORM. |

### `resource.calendar.leaves` (`resource_calendar_leaves.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_time_rule_affected` | `10-50` | `getTimeRuleAffected` | **Ported**: public holidays (no resource, both dates) affect the employees of their schedule, else of their company, else everyone; the OR domain of the employee universe is applied to the supplied employees, then each holiday filters them. The search is the caller's. |
| `_retrigger_time_rules` | `52-57` | none | **Out of scope**: calls `hr.attendance._process_time_rules_for`, a side effect. |
| `create` / `write` / `unlink` | `59-80` | `affectsTimeRules` | **Partly ported**: the write trigger (`date_from`, `date_to`, `resource_id`, `calendar_id`) is pure; the old/new retrigger calls and the CRUD are the caller's. Odoo cases: `test_time_rule_pipeline.test_public_holiday_unlink_restores_overtime`, `test_public_holiday_write_date_shifts_overtime`, `test_public_holiday_create_does_not_clear_overtime`. |

### Other files

`report/hr_leave_attendance_report.py` (the SQL view) and
`controllers/main.py` are **out of scope**: reporting SQL and HTTP
controllers, not model behavior. The existing report tests
(`test_leave_attendance_report.py`) document that view and are not ported.

## Verified versus unknown

**Verified** by `packages/addon-hr-holidays-attendance/tests/` (80 tests
across 11 files): the wall-clock timezone helpers and Python rounding; the
reversal decision (time fields, skip context, invalid states, union order) and
the work entry type domains; the local month bounds, overtime window, sum and
rounding, and the overtime merge; the worked-hours frequency check, fallback,
yearly gain and hourly list; the attendance prorata (clipping, union of
overlaps, exclusive end); the time-rule leave display name; the output credit
plan (rate, hours-per-day batch, deficit deduction, aggregation, zero netting);
the version helpers (static work entries, interval mapping, source fields,
sequence resolution with ties, gaps and the empty-type drop, real attendances, postprocess
decision, attendance vals, valid leave cuts); and the attendance plan (break
exclusion, working-time leave priority both ways, local knocked days across the
UTC/local date boundary (including Odoo's `test_timezones` case), deficit
outputs excluded from worked time, keep-distinct adjacent spans, split-segment
source fallback, default type, zero-hour leave). Odoo test cases are cited in
the test headers and in the mapping above.

**Unknown or approximated**:

- DST folds and gaps: `wallClockToUtc` picks one of the two possible
  instants; Python's `fold=0` choice is not reproduced.
- `time.max` microseconds (`23:59:59.999999`) are truncated to milliseconds
  (`23:59:59.999`) in the knocked day intervals.
- `round(x, 2)` is approximated by scaling and half-even rounding; Python's
  correctly-rounded decimal conversion can differ on adversarial float sums.
- The timezone conversion uses `Intl`, so no timezone database is bundled;
  the environment's tz data is the reference.
- `_get_time_rule_affected` receives the employee universe; if a caller's
  search applies extra filters the port cannot see them.

## Intentional differences

- `hr.attendance.write` passes a `set` of ids to the reversal; the port
  returns them in recordset order for determinism.
- The interval payloads are plain values: Odoo recordset union becomes
  first-seen id union (when the caller supplies a merge), and work entry type
  equality in the attendance resolution is compared by id.
- Odoo's `False` is `null` (ids, dates), `0` (numeric fields) or `[]`
  (x2many results); ids are `bigint`.
- The pure ports take plain rows and return plans or maps instead of
  recordsets, and perform no DML.
