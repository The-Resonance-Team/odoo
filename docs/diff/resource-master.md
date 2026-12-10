# Resource master data

## Scope

Odoo 20 `resource.calendar` and `resource.calendar.attendance` provide
working-schedule master data: full-time target, default attendance lines,
global leave copies, days and hours per week/day, work time rate, hours
validation, and the attendance computes and overlap checks (including the
recurrence collision tree of variable calendars).

The rewrite's storage already exists
(`packages/pkg-db/prisma/models/resource/resource.prisma`): the
`ResourceCalendar`, `ResourceCalendarAttendance` and `ResourceCalendarLeaves`
tables, plus the `CompanyResource` sidecar for `res_company.resource_calendar_id`.
Storage is not behavior. This slice adds the pure behavior in
`packages/addon-resource`: one root entry point,
`packages/addon-resource/index.ts`, with `lib/` private. Tests import only that
root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-resource` sits in tier 1 next to `addon-base` and `addon-uom`, as
declared by the merged resource mixin slice (it supersedes the ticket's
tier 2).

The merged base already ports the resource.calendar hour computes. For
`_compute_full_time_required_hours`, `_compute_days_per_week`,
`_compute_hours_per_day`, `_compute_hours_per_week` and `_verify_hours`, the
base slice's `lib/calendar-hours.ts` implementation is kept (it follows the
same pinned Odoo source, and its `hours_per_week / days_per_week` argument
order mirrors the Odoo expression); this slice neither re-exports nor re-tests
them.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/resource/models/resource_calendar.py`,
`resource_calendar_attendance.py`, `resource_calendar_leaves.py` and
`utils.py` unless stated otherwise).

"Ported" means the pure body is in `addon-resource` and unit-tested; it does
not mean the ORM wiring is ported.

## Method mapping

### `resource.calendar` (`resource_calendar.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_full_time_required_hours` | `200-207` | `computeFullTimeRequiredHours` (`lib/calendar-hours.ts`, base slice) | **Ported in the base slice**, verified there for reference > company > own precedence, and for a reference calendar of 0 hours (the recordset, not its hours, is tested). Odoo case: `test_reference_calendar_of_other_company` (`resource/tests/test_resource_calendar.py:302-333`). Not duplicated here. |
| `_compute_attendance_ids` | `210-215` | `computeAttendanceIds` | **Ported** as the value decision: returns the default lines or null (unchanged). `_get_default_attendance_ids` (`:875-887`) is ported as the internal default values (company fixed lines copied, else five 8-hour duration-based days). The one2many command wrapping is the caller's. |
| `_compute_global_leave_ids` | `217-222` | `computeGlobalLeaveValues` | **Ported** as the value decision: returns the copied leaves or null (unchanged); an empty list clears. `_copy_leave_vals` (`resource_calendar_leaves.py:78-86`) is inlined (name, date_from, date_to, count_as). The clear/create commands are the caller's. |
| `_compute_days_per_week` | `225-233` | `computeDaysPerWeek` (`lib/calendar-hours.ts`, base slice) | **Ported in the base slice**, verified there for a five-day calendar, several lines on one day, non-fixed calendars (kept value) and non-work lines. Odoo case: `test_copy_calendar_rates` (`:335-358`). Not duplicated here. |
| `_compute_hours_per_day` | `235-238` | `computeHoursPerDay` (`lib/calendar-hours.ts`, base slice) | **Ported in the base slice**, verified there for 40/5 = 8, 18/3 = 6, 30/4 = 7.5 and 0 days. Odoo case: `test_copy_calendar_rates`. Not duplicated here. |
| `_compute_hours_per_week` | `240-247` | `computeHoursPerWeek` (`lib/calendar-hours.ts`, base slice) | **Ported in the base slice**, verified there for 40, 18 and non-fixed calendars (kept value). Odoo case: `test_copy_calendar_rates`. Not duplicated here. |
| `_compute_work_resources_count` | `249-257` | `computeWorkResourcesCount` | **Ported**: the `_read_group` rows are inputs and are counted per calendar; a calendar without resources counts 0. |
| `_verify_hours` | `259-267` | `checkCalendarHours` (`lib/calendar-hours.ts`, base slice) | **Ported in the base slice** as the first message Odoo would raise: fixed calendars always valid, hours per week in [0, 168], hours per day in [0, 24]. Not duplicated here. |
| `_compute_is_fulltime` | `269-272` | `computeIsFulltime` | **Ported** with `float_compare(..., 3)`; the Odoo case asserts `is_fulltime` False at half time and True without a company. |
| `_compute_work_time_rate` | `274-280` | `computeWorkTimeRate` | **Ported**, verified for 0.5, 0.625, a full-time match and a zero target (rate 1). Odoo case: `test_reference_calendar_of_other_company`. |
| `_is_flexible`, `_is_fully_flexible`, `_is_duration_based` | `105-122` | none | **Not ported**: pure predicates outside the ticket's named computes and checks. |
| `_get_attendances_to_unlink` | `124-141` | none | **Not ported**: filter used by `create`/`write` before unlink (DML). |
| `_convert_single_occurrence_recurrencies`, `_clean_excluded_occurrences`, `_calendar_clean_up` | `143-193` | none | **Not ported**: recordset cleanup and DML. |
| `copy_data` | `46-56` | none | **Out of scope**: ORM copy defaults. |
| `default_get` | `40-44` | none | **Out of scope**: ORM defaults and translations. |
| `is_calendar_referenced` | `281-299` | none | **Out of scope**: ORM search across every model, access checks. |
| `create`, `write` | `303-311` | none | **Out of scope**: DML. |

### `resource.calendar.attendance` (`resource_calendar_attendance.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| SQL constraints `_check_interval`, `_check_duration_hours`, `_check_count`, `_check_recurrency_until` | `71-89` | `checkRecurrencyInterval`, `checkDurationHoursRange`, `checkRecurrencyCount`, `checkRecurrencyUntilDate` | **Ported** as the SQL three-valued CHECK: a NULL value passes. |
| `_format_attendance` | `91-100` | internal `formatAttendance` | **Ported**: period is `timedelta(...).days`; a missing end date is unbounded. |
| `_check_attendance_for_date` | `102-118` | `checkAttendanceForDate` | **Ported**: over 24 hours, mixed duration/time-based lines, overlapping time-based lines (`Intervals` with `keep_distinct`), and the date/weekday/none header. Odoo cases: `test_collision_duration_adhoc_on_3recurrences` (`test_variable_resource_calendar.py:253-277`) and the overlap tests below. |
| `_lock_calendars_for_overlap_check` | `120-139` | none | **Out of scope**: SQL row locks and transaction concurrency. |
| `_check_attendances_variable_for_calendar` | `141-199` | `checkVariableCalendarAttendances` | **Ported** on pre-fetched rows: collision tree, per-day validation of saved ids, ad-hoc checks and the 1000-node cap. Odoo cases: `test_collision_overlap_adhoc_recurrence` (`:185-196`), `test_collision_overlap_recurrence_recurrence` (`:197-211`), `test_collision_overlap_adhoc_adhoc` (`:212-230`), `test_collision_overlap_recurrence_adhoc` (`:231-252`), `test_collision_duration_*` (`:253-309`), `test_exclusion_allows_new_adhoc_on_excluded_date` (`:325-345`) and `test_stress_check_collision.py` (the cap). |
| `_check_attendances_fixed_for_calendar` | `201-208` | `checkFixedCalendarAttendances` | **Ported**: per-weekday groups are checked when a saved id is in them. |
| `_check_attendances` | `210-265` | none | **Out of scope**: search-domain construction, `_read_group` and dispatch. The checks it dispatches to are ported. |
| `_check_prevent_date_on_excluded_occurences` | `266-271` | `checkPreventDateOnExcludedOccurrence` | **Ported**. |
| `_onchange_hour_from`, `_onchange_hour_to`, `_onchange_duration_hours` | `272-299` | none | **Out of scope**: UI onchange logic. |
| `_compute_duration_based` | `300-303` | `computeDurationBased` | **Ported**. |
| `_compute_day_period` | `305-316` | `computeDayPeriod` | **Ported**. |
| `_compute_dayofweek` | `318-324` | `computeDayofweek` | **Ported**. Odoo case: `test_dayofweek_compute` (`:81-101`). |
| `_compute_duration_hours` | `326-330` | `computeDurationHours` | **Ported**; `undefined` means Odoo does not assign the field. |
| `_compute_hours` | `332-336` | `computeHours` | **Ported**. |
| `_compute_recurrency_until` | `338-350` | `computeRecurrencyUntil` | **Ported**; the `date.max` sentinel is `MAX_DATE` and `today` is an input. |
| `_compute_display_name` | `352-362` | none | **Out of scope**: display formatting (`format_time`/`format_duration`). |
| `_to_dict_fields`, `_to_dict` | `364-381` | `AttendanceValues` shape | **Out of scope**: ORM `read`; the field list is modelled by the type. |
| `_is_work_period` | `383-388` | `CalendarAttendance.isWorkPeriod` | **Ported** as an input, default true (resource has no absence types). |
| `_filter_by_date`, `_filter_between_dates` | `390-433` | none | **Not ported**: recordset filter helpers, not computes or checks. |
| `exclude_occurence`, `exclude_multiple_occurences`, `stop_recurrency`, `create_ad_hoc`, `create_new_recurrency` | `435-514` | none | **Out of scope**: DML and record mutation. |

### Supporting pure ports

- `odoo/tools/float_utils.py` `float_round` HALF-UP (`:57-153`),
  `float_is_zero` (`:157-186`) and `float_compare` (`:216-261`) are in
  `lib/float-utils.ts`, used by `computeIsFulltime`.
- `addons/resource/models/utils.py` `extended_gcd` (`:137-158`) and
  `get_collision_new_rucurrency` (`:162-258`) are in `lib/recurrency.ts`,
  used by the variable attendance check.

## Verified versus unknown

**Verified** by `packages/addon-resource/tests/` (191 tests across thirteen
files, 72 of them in this slice's seven files): the listed pure cases of work
time rate and full-time comparison, work resource counts, default attendance
values and global leave copies; the attendance
duration/day-period/dayofweek/recurrency computes; the day validation
(duration, mixed types, overlap), per-weekday checks, excluded-date check, the
four SQL constraints, the recurrence collision tree with its exclusions and
1000-node cap. The overlapping hour computes are verified in the base slice's
`calendar-hours.test.ts` (`docs/diff/resource-mixin.md`) and are not re-tested
here. Expected values are transcribed from the Odoo source; the rate,
dayofweek, overlap, exclusion and stress cases also follow the cited Odoo
tests. No differential run against a live Odoo is included in this slice.

**Unknown**: ORM compute/store/depends wiring and recompute order, multi-record
batches, one2many command semantics, `readonly=False` stored computes,
translated messages, the `_check_attendances` search domain and its
`_read_group`, SQL locks and concurrency, access rules, calendar views, UI
actions, onchanges, translations, DML and endpoints. A recurring attendance
without a date or without a recurrence type has no defined Odoo behavior in
these paths; the port skips dateless recurrences and treats a missing type as
weekly (the field default).

Evidence: `odoo-old/addons/resource/models/resource_calendar.py`,
`resource_calendar_attendance.py`, `resource_calendar_leaves.py` and
`utils.py`; `odoo-old/addons/resource/tests/test_resource_calendar.py`,
`test_variable_resource_calendar.py` and `test_stress_check_collision.py`;
`odoo-old/odoo/tools/float_utils.py` and `intervals.py`; the resource schema
in `packages/pkg-db/prisma/models/resource/resource.prisma`; and the tests
under `packages/addon-resource/tests/`.

## Intentional differences

- Checks return a message (or null) instead of raising
  `UserError`/`ValidationError`; messages are the English source strings, not
  translations.
- Dates are UTC-midnight `Date` values (Odoo dates are timezone-less);
  arithmetic is in whole UTC days.
- The `date.max` sentinel is `MAX_DATE` where Odoo assigns it
  (`computeRecurrencyUntil`), and `null` means unbounded in collision nodes.
- Attendance ids are plain numbers in the pure port; bigint storage ids are
  mapped by the caller.
- `checkAttendanceForDate` formats a date header as ISO by default (Odoo uses
  `format_date`); a formatter can be passed.
