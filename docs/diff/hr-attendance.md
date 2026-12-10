# HR attendance record core

## Scope

Odoo 20 `hr.attendance` (Attendance) is the attendance record of the HR
Attendance addon: it derives the stored day from the check-in date, computes
the check-in day in the employee timezone, colors the record, builds its
display name, decides manager/own edit rights and the allowed time types,
computes worked hours from the check-in/check-out span minus the break, and
validates the break, the check-in/check-out order and the overlap with the
employee's other attendances. Two helpers localize the times to the employee
timezone and prorate breaks to a period for the employee's hours-today
compute.

The rewrite's storage already exists (`packages/pkg-db`, `HrAttendance`).
Storage is not behavior. This slice adds the pure behavior in
`packages/addon-hr-attendance`: one root entry point,
`packages/addon-hr-attendance/index.ts`, with `lib/` private. Tests import
only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-hr-attendance` sits in tier 3 with
`addon-hr-holidays`, above `addon-hr` (tier 2) and
`addon-resource` (tier 1).

Out of scope: the check-in/check-out actions, kiosk, websocket/bus, crons
(automatic check-out, absence detection), time-rule writes and ORM/DML
(`create`, `write`, `unlink`, `ondelete`).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `addons/hr_attendance/models/hr_attendance.py` unless stated
otherwise.

"Ported" means the pure body is in `addon-hr-attendance` and unit-tested; it
does not mean the ORM wiring is ported.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_day_of_date` | `115-120` | `computeDayOfDate` | **Ported**: `date.weekday()` as the selection string, null for `False`. No Odoo test covers it; cases derive from the source. |
| `_compute_date` | `123-129` | `computeDate` | **Ported**: the check-in day in the employee timezone, with the precompute fallback (`datetime.today()`) when the employee or check-in is unset. `employee._get_tz()` is an input (`addon-hr`). Evidence: `tests/test_hr_attendance_process.py:111-132` (`test_hours_today`, Europe/Brussels). |
| `_compute_color` | `131-136` | `computeColor` | **Ported**: closed records are 1 past 16 hours or when technical, else 0; open ones are 1 when older than a day, else 10. Odoo's color assertions are commented out (`tests/test_hr_attendance_process.py:295-306`); cases derive from the source. |
| `_compute_display_name` | `139-150` | `computeDisplayName` | **Ported**: time type code or name, duration once checked out, "In Progress" while open, stale warning prefix. Duration minutes use Python's half-even `round()`. Evidence: `tests/test_hr_attendance_constraints.py:105-114` (`test_time_format_attendance`, "A - 1h"). |
| `_compute_is_manager` | `154-161` | `computeIsManager` | **Ported** for `is_manager` and `is_own`: group membership is an input, as are the user, attendance-manager and employee-user ids. Evidence: `tests/test_hr_attendance_self_edit_role.py:40-52` and `tests/test_hr_attendance_process.py:147-165`. |
| `_compute_can_edit` | `164-166` | `computeCanEdit` | **Ported**: manager or own. Evidence: `tests/test_hr_attendance_self_edit_role.py:40-52`. |
| `_compute_allowed_work_entry_type_ids` | `169-184` | `computeAllowedWorkEntryTypeIds` | **Ported** for one attendance: the company-country types with the generic (no country) fallback. The `_read_group` rows are an input. Evidence: `tests/test_hr_attendance_work_entry_type_domain.py:51-94`. |
| `_get_work_entry_type_domain` | `186-194` | `getWorkEntryTypeDomain` | **Ported**: working-time types of the given countries, or without a country for an empty list. Odoo's `False` country is null. Evidence: `tests/test_hr_attendance_work_entry_type_domain.py:51-62`. |
| `_compute_worked_hours` | `197-208` | `computeWorkedHours` | **Ported**: `(check_out - check_in)` hours minus `break_duration`, null while open or without an employee. The docstring says open attendances get 0 but the code assigns `False`; the port follows the code (null; a Float stores 0). Evidence: `tests/test_hr_attendance_process.py:167-196`. |
| `_check_break_duration` | `211-227` | `checkBreakDuration` | **Ported**: non-negative, closed-only and no longer than the attendance, compared at 4 digits. Returns the message or null. Evidence: `tests/test_hr_attendance_process.py:179-196` (rejects -1 and 12 on a 9-hour attendance). |
| `_check_validity_check_in_check_out` | `230-238` | `checkValidityCheckInCheckOut` | **Ported**: the check-out is not earlier than the check-in. Evidence: `tests/test_hr_attendance_constraints.py:26-33` (`test_attendance_in_before_out`). |
| `_check_validity` | `241-288` | `checkValidity` | **Ported** for one attendance: the three ordered searches are replayed over the attendance's other rows, and the same overlap and open-attendance messages are returned, with a pluggable datetime formatter. The `skip_time_rules` context is an input. Evidence: `tests/test_hr_attendance_constraints.py:35-82`. |
| `_get_localized_times` | `691-703` | `getLocalizedTimes` | **Ported**: check-in/check-out as naive local datetimes. The version timezone lookup is `addon-hr` behavior, passed in. Evidence: `tests/test_hr_attendance_process.py:111-132`. |
| `_get_break_duration_within_period` | `705-731` | `getBreakDurationWithinPeriod` | **Ported** on `Intervals` from `addon-resource` with `keepDistinct`: closed attendances with a break, intersected with the period, each break prorated by the share of its attendance inside. Evidence: `tests/test_hr_attendance_process.py:198-226` (cross-midnight split and midnight check-out). |

## Verified versus unknown

**Verified** by `packages/addon-hr-attendance/tests/` (50 tests across four files): the listed pure cases of day and date computes (employee timezone, Tokyo/New York, precompute fallback), color branches, display-name durations and half-even rounding, manager/own rights, can-edit, the work-entry-type domain and country fallback, worked hours, the three break-duration errors and their 4-digit comparisons, check-in/check-out order, the overlap and open-attendance validity errors, the skip context, the localized times and the break proration (full, partial, cross-midnight, pre-midnight check-out, empty period, adjacent attendances kept distinct). Expected values are transcribed from the Odoo source; the timezone, break and validity cases also follow the cited Odoo tests. No differential run against a live Odoo is included in this slice.

**Unknown**: ORM compute/store/`depends` wiring and recompute triggers; multi-record recordsets (`_compute_allowed_work_entry_type_ids` builds one domain from all records' company countries and assigns per record, while the port takes one country); context-dependent values (`uid` for the manager compute, `skip_time_rules` is an input); access rules; translations ("In Progress" and the check messages are English in the port); the server timezone of `datetime.today()` (the port reads the UTC fields of the naive `now` value, the repo convention); tie ordering when two attendances share a check-in (the SQL order is unspecified); overlapping attendances in the break proration (Odoo unions the recordset payload and then reads it as one record, the port keeps the left payload); `employee._get_version(...).tz` (`addon-hr`); the `hr.work.entry.type` read group; mail/chatter; DML; UI actions, kiosk, bus, crons and time rules.

Evidence: `odoo-old/addons/hr_attendance/models/hr_attendance.py`,
`odoo-old/addons/hr_attendance/models/hr_employee.py:239-287`,
`odoo-old/addons/hr_attendance/tests/`, `odoo-old/odoo/tools/float_utils.py`,
`odoo-old/odoo/tools/date_utils.py`, `odoo-old/odoo/tools/intervals.py` and the
tests under `packages/addon-hr-attendance/tests/`.

## Intentional differences

- Odoo's `False` is `null` (dates, numbers, many2one ids, selection values);
  ids are plain numbers.
- Checks return Odoo's English message or `null` instead of raising
  `ValidationError`.
- The ORM searches are replaced by the rows they would return (`others`,
  `typesByCountry`); read groups and timezone lookups are caller inputs.
- The interval engine is `addon-resource`'s `Intervals`; its default payload
  merge keeps the left record, where Odoo unions recordsets.
- The display-name duration rounds minutes half to even, like Python.
