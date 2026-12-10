# Resource intervals behavior

Pure ports of the Odoo 20 interval engine and the interval methods of
`resource.calendar` live in `packages/addon-resource/lib/` and are exported
from `@odoo/addon-resource`. The functions take plain values: no ORM,
recordset, database, context or translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`odoo/addons/resource/models/` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a
running Odoo.

## Scope

The package is one deep module: the root entry point
`packages/addon-resource/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-resource` sits above `addon-base`/`addon-uom` and below every other
addon. This slice has no runtime dependency.

Out of scope by ticket: the leaves cron, timezone database lookups beyond a
supplied timezone, and ORM/DML. The interval builders that produce the inputs
of these methods are also out of scope: the caller supplies the intervals,
already expressed in the resource timezone.

The ticket calls the interval engine "the interval engine of utils.py". In the
pinned Odoo 20 checkout it lives in `odoo/tools/intervals.py` (imported by
`resource_calendar.py:18`); `addons/resource/models/utils.py` has no interval
code. The engine is ported from its actual location.

## Relationship with the mixin/core slice

`resource-mixin.md` ports resource.mixin / resource.resource behavior and the
resource.calendar hours they read; it leaves interval handling to the caller
(`resource-core.ts` says so). No implementation is shared or duplicated, so
nothing was removed when the two slices were combined: the interval engine and
the calendar interval methods in this file are the only ones.

## Method mapping

Status is per method, not general parity. "Ported" means the pure part is in
`addon-resource`; the ORM triggers and interval builders that call it stay in
the caller.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `Intervals` (normalization, `\|`, `&`, `-`, `keep_distinct`) | `odoo/tools/intervals.py:20-160` | `Intervals` in `lib/intervals.ts` | **Ported**: empty intervals dropped, sorted bounds, overlapping intervals united, adjacent ones united unless `keepDistinct`; union, intersection and difference keep the left operand's records and flag; `overlappingWith`. Evidence: `tests/intervals.test.ts`, the Odoo cases of `test_base/tests/test_tools/test_intervals.py` (`TestIntervals`, `TestKeepDistinctIntervals`). |
| `_boundaries` | `odoo/tools/intervals.py:12-17` | private in `lib/intervals.ts` | **Ported**: `start < stop` only, one opening and one closing boundary each. |
| `intervals_overlap` | `odoo/tools/intervals.py:163-173` | `intervalsOverlap` in `lib/interval-helpers.ts` | **Ported**: `start_a < stop_b and stop_a > start_b`, so touching intervals do not overlap. Evidence: `tests/interval-helpers.test.ts` (Odoo `TestUtils.test_intervals_intersections`). |
| `invert_intervals` | `odoo/tools/intervals.py:175-200` | `invertIntervals` in `lib/interval-helpers.ts` | **Ported**: gaps inside `[first_start, last_stop]`, sorted and merged through `Intervals`. Evidence: `tests/interval-helpers.test.ts` (Odoo `TestUtils.test_intervals_inversion`, all 9 limit cases). |
| `_get_attendances_to_unlink` | `resource_calendar.py:124-137` | `getAttendancesToUnlink` in `lib/attendance.ts` | **Ported** for the type-based decision: `undefined` drops every line, `fixed` the dated ones, `variable` the undated ones; `next_calendar_type` takes precedence. Gap: the `unlink` DML. Evidence: `tests/attendance.test.ts` (Odoo case `test_change_calendar_type`). |
| `_get_attendances_by_date` | `resource_calendar.py:1091-1133` | `getAttendancesByDate` in `lib/attendance.ts` | **Ported** for the day-by-day selection: undated lines on their weekday, dated one-offs on their date, recurring lines on their occurrences, in Odoo's order, one key per day. Gap: the `search_fetch` and its domain are the caller's (`domain` stands in as a predicate). Evidence: `tests/attendance.test.ts` (Odoo case `test_attendance_intervals_batch_variable_calendar`). |
| `resource.calendar.attendance._filter_by_date` | `resource_calendar_attendance.py:390-411` | `matchesAttendanceDate`, `filterAttendancesByDate` in `lib/attendance.ts` | **Ported** as a supporting method (not named by the ticket, required by the two rows above and by days data). Recurrence inside `[date, recurrency_until]`, exclusions, day/week intervals, weekday or date matching, optional additional filter. Evidence: `tests/attendance.test.ts` (Odoo case `test_exclusion_first_occurence`). |
| `_get_attendance_intervals_days_data` | `resource_calendar.py:727-777` | `getAttendanceIntervalsDaysData` in `lib/calendar-intervals.ts` | **Ported** for the pure part: split intervals per day, proportional days for duration-based attendances, 0.5 day at or below 3/4 of the reference hours and 1 above, 0.001 rounding of days. Gaps: the intervals come from the batch builders; the timezone of the datetimes is supplied by the caller (`dayOf`/`startOfDay`, UTC by default). Evidence: `tests/calendar-intervals.test.ts` (Odoo case `test_fully_flexible_work_duration_until_midnight`, plus threshold, duration-based, midnight-split and empty-calendar cases derived from the source). |
| `_get_reference_hours_per_day` | `resource_calendar.py:779-789` | `getReferenceHoursPerDay` in `lib/calendar-intervals.ts` | **Ported** for the base implementation, `hours_per_day`; the day is the override seam (`hr_work_entry` adds attendances counted as absence), provided through `referenceHoursPerDay`. |
| `_get_closest_work_time` | `resource_calendar.py:791-835` | `getClosestWorkTime` in `lib/calendar-intervals.ts` | **Ported** for the boundary selection given work intervals: closest start, or closest end with `matchEnd`, null outside the range or without intervals. Gaps: `_work_intervals_batch` and leaves are the caller's; the resource timezone conversion and the default day range are not modelled (`searchRange` can be passed, UTC day otherwise); a JS Date always has an instant, so Odoo's naive-datetime `ValueError` has no analogue. Evidence: `tests/calendar-intervals.test.ts` (Odoo case `test_closest_time`, all cases). |
| `_get_unusual_days` | `resource_calendar.py:837-873` | `getUnusualDays` in `lib/calendar-intervals.ts` | **Ported** for the pure mapping: a day without work is unusual, and for a flexible resource a day with a leave is unusual. Gaps: `_work_intervals_batch`/`_leave_intervals_batch`, the `count_as = absence` and company domains, the resource timezone (UTC default). Evidence: `tests/calendar-intervals.test.ts` (Odoo cases `test_public_holiday_calendar_no_company`, `test_unusual_days_working_time_leave`, `test_flexible_resource_working_time_leave`). |
| `_get_default_attendance_ids` | `resource_calendar.py:875-889` | `getDefaultAttendanceIds` in `lib/attendance.ts` | **Ported** as clear/create command values: copy the company fixed calendar's attendances when it has some, otherwise five duration-based 8-hour days (Monday to Friday). Gap: executing the One2many commands. Evidence: `tests/attendance.test.ts` (Odoo cases `test_change_calendar_type` and `hr_work_entry` `test_get_default_attendance_ids_transfers_work_entry_type`). |

### Related methods not in this slice

| Odoo 20 method | Source | Status |
| --- | --- | --- |
| `_attendance_intervals_batch` | `resource_calendar.py:317-500` | **Out of scope** by ticket: interval builder. Its output is an input here. |
| `_leave_intervals`, `_leave_intervals_batch` | `:537-648` | **Out of scope** by ticket: leaves. |
| `_work_intervals_batch` | `:625-658` | **Out of scope** by ticket: interval builder and leaves. |
| `_unavailable_intervals`, `_unavailable_intervals_batch` | `:660-725` | **Out of scope** by ticket: interval builder. |
| `get_work_hours_count`, `get_work_duration_data` | `:893-967` | **Out of scope**: not named by the slice; they wrap the batch builders. |
| `plan_hours`, `plan_days`, `_works_on_date`, `get_attendances` | `:969-1165` | **Out of scope**: not named by the slice. |
| `_convert_single_occurrence_recurrencies`, `_clean_excluded_occurrences`, `_calendar_clean_up` | `:139-190` | **Out of scope**: recurrence maintenance. |
| attendance constraints, collision checks, `create`, `write`, `exclude_occurence`, `create_ad_hoc`, `create_new_recurrency` | `resource_calendar_attendance.py` | **Out of scope**: ORM/DML and validation. |
| `resource.resource`, `resource.mixin` methods | `resource_resource.py`, `resource_mixin.py` | **Out of scope**: not named by the slice. |
| leaves cron | `resource_calendar_leaves.py` | **Out of scope** by ticket. |

## Verified versus unknown

**Verified** by `packages/addon-resource/tests/` (84 tests, 144 expects across 5
files): the interval engine's normalization, union, intersection, difference,
overlap detection, inversion and keep-distinct behavior on Odoo's own cases;
attendance weekday/date/recurrence matching, per-day attendance selection
(counting the 18 attendances of the Odoo variable-calendar case), type-based
unlinking and default attendance commands; and days data, closest work time
and unusual days on the Odoo cases listed above. Expected values are
transcribed from the Odoo source and tests.

**Unknown**:

- No runtime differential against Odoo was run.
- ORM compute/store/depends wiring, cache invalidation and multi-record
  recordsets are not modelled; each function works on plain values.
- The interval builders (`_attendance_intervals_*`, `_leave_intervals_*`,
  `_work_intervals_*`) and leaves are not ported, so the intervals the port
  consumes are unverified against the ones Odoo produces.
- Timezone database conversion is not ported: JS `Date` is an instant, and
  the calendar-day mapping of an instant is the caller's (`dayOf`,
  `startOfDay`, UTC by default). DST and resource-timezone behavior are
  untested here.
- `recurrency_until` is expected to be set for recurring attendances
  (`'9999-12-31'` for `date.max`); a null bound returns no match where Odoo
  would fail comparing a date with False.
- `float_round` is reproduced for the non-negative day count; exact
  floating-point ties are not compared against Python's rounding.

## Intentional differences

- Records are a generic payload `R` instead of an Odoo recordset. Odoo unites
  them with `|`; the port keeps the left payload unless the caller passes
  `mergeRecords` (the tests pass set union).
- Dates are ISO `YYYY-MM-DD` strings, the repo convention. `date.max` is
  `'9999-12-31'`.
- Datetimes are JS `Date` instants, not timezone-aware datetimes. Functions
  that need a calendar day accept `dayOf`/`startOfDay` and default to UTC.
- Methods return arrays, `Map`s and command objects instead of recordsets and
  ORM commands; the caller executes them.
- `_get_attendance_intervals_days_data` reads `self` through `hasCalendar`:
  an empty calendar behaves as Odoo's empty recordset (0 reference hours).
- `_get_unusual_days` models the flexible-resource branch by passing
  `flexibleLeaveIntervals`; Odoo decides from the resource's calendar.