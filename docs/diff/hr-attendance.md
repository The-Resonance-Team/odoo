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
| `_compute_attendance_manager` | `hr_employee.py:158-167` | `computeAttendanceManager` | **Ported**: follows the parent's user while the stored manager is the old parent's user; an unset manager stays unset. Cases derive from the source. |
| `_compute_display_attendances` | `hr_employee.py:182-197` | `computeDisplayAttendances` | **Ported**: no current user displays nothing; manager, officer-manager and own-reader rights are inputs. Evidence: `tests/test_hr_attendance_access_rights.py`. |
| `_compute_total_overtime` | `hr_employee.py:198-210` | `computeTotalOvertime` | **Ported**: sums the validated time-rule worked hours, 0 without any. The read group is an input. |
| `_compute_hours_last_month` | `hr_employee.py:212-238` | `computeHoursLastMonth` | **Ported**: the **current** month in the employee timezone, split between time-rule and other closed attendances, each rounded to 2 and the display "%g h in %b". The month window needs the inverse wall-clock conversion. |
| `_compute_hours_today` | `hr_employee.py:240-288` | `computeHoursToday` | **Ported**: the local day interval intersected with each attendance, break prorated to the elapsed day, split on the last attendance. The read-group domain is the caller's. Evidence: `tests/test_hr_attendance_process.py:111-132` (`test_hours_today`). |
| `_compute_last_attendance_id` | `hr_employee.py:290-297` | `computeLastAttendanceId` | **Ported**: the latest check-in at or before now. Odoo's ordered search leaves equal check-ins unspecified; the port keeps the first in input order. |
| `_compute_attendance_state` | `hr_employee.py:299-303` | `computeAttendanceState` | **Ported**: checked in while the last attendance is open. |
| `_compute_presence_state` | `hr_employee.py:424-443` | `computeAttendancePresenceState` | **Ported**: after the hr_presence compute, checked in is present; checked out during working hours in contract turns out-of-working-hour into absent. Working-now is an input. |
| `_compute_presence_icon` | `hr_employee.py:445-451` | `computePresenceIcon` | **Ported**: the icon shows when the company controls attendance or the employee has a user. |
| `_compute_attendance_kiosk_url` | `res_company.py:71-74` | `computeAttendanceKioskUrl` | **Ported** with `urlJoin` (`odoo.tools.misc.url_join`): the base URL join. |
| `_compute_attendance_work_entry_type_id` | `res_company.py:76-93` | `computeAttendanceWorkEntryTypeId` | **Ported**: the country's working-time attendance type wins, a manual type is kept, else the generic fallback. The search is an input. |
| `_check_hr_presence_control` | `res_company.py:110-124` | `computePresenceControl` | **Ported**: at install login control implies attendance control; at uninstall attendance falls back to login. |
| `_get_versions_by_employee_and_date` | `hr_version.py:35-62` | `getVersionsByEmployeeAndDate` | **Ported**: the active version per employee and date; the search and grouping are inputs. Faithful quirk: Odoo advances at most one version per date (a single `if`). |
| `hr.employee.public` related fields | `hr_employee_public.py` | — | **Out of scope**: they are `related` field declarations with no behavior. |
| `_get_break_duration_within_period` | `705-731` | `getBreakDurationWithinPeriod` | **Ported** on `Intervals` from `addon-resource` with `keepDistinct`: closed attendances with a break, intersected with the period, each break prorated by the share of its attendance inside. Evidence: `tests/test_hr_attendance_process.py:198-226` (cross-midnight split and midnight check-out). |
| `_check_presence` | `hr_presence/models/hr_employee.py:22-66` | `computePresenceCheck` | **Ported** (canonical owner, re-exported by `addon-hr-presence` since #369) for the pure body: the IP list is split without trimming, an employee is IP-connected when any logged IP is in it, and the email threshold runs on the employees left; the searched rows and counts are inputs. The flag reset and `hr_presence_last_compute_date` are writes (caller). No Odoo test covers it; cases derive from the source. |
| `_compute_presence_state` | `hr_presence/models/hr_employee.py:146-161` | `computePresenceState` | **Ported** (canonical owner, re-exported by `addon-hr-presence` since #369) after `super()`: the control settings, last compute date (only its day of month is compared), working-now membership, activity flags, absence and the super state are inputs. Evidence: `tests/test_hr_attendance_process.py:61-71` reads the state; `hr_presence` ships no test. |
| `_cron_auto_check_out` | `518-522` | `computeAutoCheckOutTolerance`, `computeAutoCheckOutSpecificTime` | **Ported** as the two functions it dispatches to; it has no other body. Cron registration is out of scope. |
| `_cron_auto_check_out_tolerance` | `524-591` | `computeAutoCheckOutTolerance` | **Ported** for the pure body: open attendances, previous durations, expected hours, company tolerance, timezone lookup and `now` are inputs; the returned writes carry the clipped check-out and `auto_check_out`. `check_in_tz` (`:534-536`) is `naiveLocalDateTime`. Evidence: `tests/test_hr_attendance_process.py:423-449` (`test_auto_check_out_two_weeks_calendar`). |
| `_cron_auto_check_out_specific_time` | `642-689` | `computeAutoCheckOutSpecificTime` | **Ported**: the first cutoff occurrence after the check-in in the employee timezone, once past, at least one second after the check-in; `float_to_time` is inlined. Evidence: `tests/test_hr_attendance_process.py:352-421` (the three specific-time tests). |
| `_get_time_rule_deficit_occupied` | `744-757` | `getTimeRuleDeficitOccupied` | **Ported**: the employee, overlap, refused-excepted and closed filters replayed over the rows, as distinct intervals on `addon-resource`'s `Intervals`. No Odoo test covers it directly; cases derive from the source. |
| `_get_time_rule_output_vals` | `759-765` | `getTimeRuleOutputVals` | **Ported** as the delegation to the rule's `_get_output_attendance_vals` (`hr.time.rule`, not this package): the rule is an input and receives the employee, span, source attendance and premium pay ids. Evidence: the output records of `test_hr_time_rule_pipeline.py`. |
| `_get_time_rule_remainder_vals` | `767-778` | `getTimeRuleRemainderVals` | **Ported**: the remainder creation values keyed by employee, span and source. Evidence: `test_multiday_else_branch_break_prorated_over_source_type_slices` (remainder record). |
| `_get_source_extra_fields_domain` | `780-785` | `getSourceExtraFieldsDomain` | **Ported**: `[('state', '=', 'validated')]`. No Odoo test covers it; cases derive from the source. |
| `_get_time_rule_break_hours` | `787-792` | `getTimeRuleBreakHours` | **Ported**: the break or 0. Evidence: `test_cross_midnight_break_prorated_across_days` (3-hour break split). |
| `_get_write_source_extra_source_fields` | `794-799` | `getWriteSourceExtraSourceFields` | **Ported**: the three fields whose write re-runs the rules. No Odoo test covers it; cases derive from the source. |

## Verified versus unknown

**Verified** by `packages/addon-hr-attendance/tests/` (50 tests across four files): the listed pure cases of day and date computes (employee timezone, Tokyo/New York, precompute fallback), color branches, display-name durations and half-even rounding, manager/own rights, can-edit, the work-entry-type domain and country fallback, worked hours, the three break-duration errors and their 4-digit comparisons, check-in/check-out order, the overlap and open-attendance validity errors, the skip context, the localized times and the break proration (full, partial, cross-midnight, pre-midnight check-out, empty period, adjacent attendances kept distinct). Expected values are transcribed from the Odoo source; the timezone, break and validity cases also follow the cited Odoo tests. No differential run against a live Odoo is included in this slice.

**Verified** by the employee-state, hours-today, company-state and version-selection suites (36 more tests, 86 in total): manager propagation, display rights, overtime sums, the current-month split and its display, today's hours with break proration and the last-attendance split, the local day boundary, last attendance and attendance state, presence overrides and icon, URL join and the kiosk URL, country work-entry-type selection, presence control transitions and the version-per-date selection (including the one-step quirk).

**Unknown**: ORM compute/store/`depends` wiring and recompute triggers; multi-record recordsets (`_compute_allowed_work_entry_type_ids` builds one domain from all records' company countries and assigns per record, while the port takes one country); context-dependent values (`uid` for the manager compute, `skip_time_rules` is an input); access rules; translations ("In Progress" and the check messages are English in the port); the server timezone of `datetime.today()` (the port reads the UTC fields of the naive `now` value, the repo convention); tie ordering when two attendances share a check-in (the SQL order is unspecified); overlapping attendances in the break proration (Odoo unions the recordset payload and then reads it as one record, the port keeps the left payload); `employee._get_version(...).tz` (`addon-hr`); the `hr.work.entry.type` read group; mail/chatter; DML; UI actions, kiosk, bus, crons and time rules.

**Unknown** for the employee-state slice: `%g` formatting outside the monthly-hours range (the port uses fixed notation); the DST gap/fold of the inverse wall-clock conversion (fold 0 only); the break of an open attendance (none prorated until check-out); the SQL tie order of equal check-ins; the ascending `date_version` order the version selection assumes and its one-version-per-date quirk (ported faithfully, not fixed); per-timezone grouping of `hours_last_month` (the port is per employee); the multi-company recordset semantics of the work-entry-type compute; the `hr_presence` base compute and `_get_employee_working_now` (inputs).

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

## Presence and auto check-out time rules (#256)

The presence methods come from `hr_presence/models/hr_employee.py`; the
auto check-out crons and the time rule hooks from
`hr_attendance/models/hr_attendance.py` (pinned `67611077d3ee`).

The presence port is canonical here (#369): `addon-hr-presence` is tier 5
and may import this tier-3 package, so it re-exports `computePresenceCheck`,
`computePresenceState` and their four types from its entry point instead of
keeping a second copy. The lower-tier package owns the port because that is
the only direction the addon tier order allows; Odoo's `hr_attendance` does
not depend on `hr_presence`, so this is a rewrite layering decision, not an
Odoo dependency.

**Verified** by the three test files added in this slice (39 tests):
`packages/addon-hr-attendance/tests/presence.test.ts` (IP matching without
trimming, an employee without a logged IP, the inclusive email threshold on
the employees left, both controls off, the zero threshold, and the state
branches including the day-of-month-only date comparison, the kept super
state, the flag override of absence and non-working employees),
`packages/addon-hr-attendance/tests/auto-check-out.test.ts` (specific-time
check-outs in UTC, JST and HST, old and multiday attendances, the 23.98 and
0.0 cutoffs, not yet reached, the one-second floor and a DST day; tolerance
clipping, company tolerance, previous-duration deduction and its local-day
grouping, the earliest check-in filter, breaks, no write while under the
limit, the one-second floor and a DST day) and
`packages/addon-hr-attendance/tests/time-rule.test.ts` (merged versus
distinct occupied intervals and the replayed search domain, the output
delegation, the remainder keys, the source domain, break hours and the write
source fields). The specific-time and tolerance cases follow
`tests/test_hr_attendance_process.py`; the time rule cases follow
`tests/test_hr_time_rule_pipeline.py` and `test_oman_overtime.py`. No
differential run against a live Odoo is included in this slice.

**Unknown**: the cron registration and scheduling; the ORM writes, computes
and invalidations around the writes (including `skip_time_rules` and
`message_post`); `employee._get_employee_working_now`,
`employee._get_expected_attendances` and `employee._get_tz(date)` (addon-hr
and addon-resource behavior, passed in); `employee.is_absent`; the
`res.users.log` and `mail.message` searches behind the presence flags;
`hr_presence_last_compute_date` ordering; DST folds and gaps (the wall-clock
helper looks the offset up twice and does not reproduce Python's `fold=0`
choice); the `hr.time.rule` engine and its payroll overrides; and the
`float_to_time` carry into a full hour beyond the hour/minute fields read
here.

Evidence: `odoo-old/addons/hr_presence/models/hr_employee.py`,
`odoo-old/addons/hr_attendance/models/hr_attendance.py`,
`odoo-old/addons/hr_attendance/models/hr_time_rule.py`,
`odoo-old/odoo/tools/date_utils.py`, `odoo-old/addons/hr_attendance/tests/`
and the tests under `packages/addon-hr-attendance/tests/`.
