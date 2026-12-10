# HR Holidays: leave request core

## Scope

Odoo 20 `hr.leave` (Time Off) is the request document of the HR Holidays addon: it
derives UTC bounds from the requested days, periods and hours, counts the
duration in worked days and hours, picks the working schedule and the company
or department, and checks the request against contracts, allocations and
approval states.

The rewrite's storage already exists (`packages/pkg-db/prisma/models/hr/hr.prisma`:
`HrLeave` and its relations). Storage is not behavior. This slice adds the pure
behavior in `packages/addon-hr-holidays`: one root entry point,
`packages/addon-hr-holidays/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-hr-holidays` sits in tier 3 with `addon-account`/`addon-stock`/`addon-crm`,
above `addon-hr`, `addon-mail` and `addon-resource`.

Out of scope, not ported: the approval state machine, mail notifications,
attendance and work-entry creation, ORM/DML (`create`, `write`, `unlink`), time
rules, UI actions and reports.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `addons/hr_holidays/models/hr_leave.py` unless stated otherwise.

"Ported" means the pure body is in `addon-hr-holidays` and unit-tested; it does
not mean the ORM wiring is ported.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_allowed_request_durations` / `_get_allowed_request_durations` | `361-381` | `computeAllowedRequestDurations` | **Ported**. No Odoo test covers this compute; cases are derived from the source branches (day, half day, hour, several days). |
| `_compute_request_date_hour_from` | `439-446` | `computeRequestDateHourFrom` | **Ported** through `computeRequestDateHours`, verified with `test_position`, `test_position_is_unset_without_request_dates`, `test_the_same_wall_clock_looks_the_same_everywhere` and `test_position_follows_the_timezone_of_the_reader` (`tests/test_leave_requests.py:3025-3090`). |
| `_compute_request_date_hour_to` | `448-455` | `computeRequestDateHourTo` | **Ported**, same cases as the start. |
| `_reader_tz` | `456-461` | `readerTz` input | The reader timezone is `env.tz`, supplied by the caller. |
| `_get_request_date_hours` | `463-490` | `computeRequestDateHours` | **Ported**, verified for hour requests (restamped wall clock), days and half days (midnight/noon of the first and last days), an unset request date pair and a Tokyo reader. |
| `_compute_resource_calendar_id` | `641-676` | `computeResourceCalendarIds` | **Ported**, verified with `test_multi_contract.py:548` (the version in effect overrides the employee's current calendar) plus company fallback, open-ended and non-overlapping contracts and first-contract precedence. `_get_calendars` and the `hr.version` `_read_group` are inputs. |
| `_get_overlapping_contracts` | `678-694` | `checkContracts` filtering | **Ported** as the overlap filter: the search domain is the caller's `versions` input, the `_is_overlapping_period` filter reuses `isOverlappingPeriod` from `addon-hr`. |
| `_check_contracts` | `696-725` | `checkContracts` | **Ported**, verified for two calendars over the request, one calendar, a version outside the dates, a version without contract, unset calendars, the context skip and time rule outputs. Returns a descriptor or null; Odoo raises `ValidationError`. |
| `_compute_date_from_to` | `727-802` | `computeDateFromTo` | **Ported for ordinary requests**, verified with `test_company_leave.py:100-130` (07:00/16:00 bounds), timezone bounds, half-day periods, explicit and unset hours, the single-day planned hours and the 24-hour cap. The time-rule branches (`source_leave_id`, `is_time_rule_trimmed`, `leave_skip_date_from_to_computation`, `leave_time_rule_trim`) are **out of scope** (time rules). |
| `_to_utc` | `2850-2860` | `zonedDayHourToUtc` (`lib/tz.ts`) | **Ported**; the resource timezone is an input. Verified through the date bounds. |
| `_get_hour_from_to` | `2862-2896` | `getHourFromTo` | **Ported**, verified for explicit hours, the 24-hour recentering and the day fallback. `employee._get_hours_for_date` and `calendar.get_work_hours_count` are inputs. |
| `_compute_department_id` | `853-856` | `computeDepartmentId` | **Ported**, cited with `test_change_department.py:34-37`. |
| `_get_durations` | `903-1131` | `getLeaveDurations` | **Ported**, verified with `test_hr_work_entry_type.py:169-330` (calendar days with and without public holidays, working days) and `test_leave_requests.py:723-955` (hours on schedules and flexible calendars), plus the half-day rounding, working-time fallbacks and clock hours. The per-day work time, worked-days batch and public-holiday search are inputs. |
| `_compute_duration` | `1133-1142` | `computeLeaveDuration` | **Ported**, verified for an equal value at two decimals (kept) and a different one (written). |
| `_compute_company_id` | `1144-1147` | `computeCompanyId` | **Ported**, verified for employee, department and environment fallbacks. |
| `_compute_last_several_days` | `1149-1154` | `computeLastSeveralDays` | **Ported**, verified for one day, several days, an end before the start and missing dates. |
| `_compute_tz_mismatch` | `1156-1160` | `computeTzMismatch` | **Ported**, verified for equal and different timezones and an unset user timezone. |
| `_compute_tz` | `1162-1168` | `computeTz` | **Ported**, verified for the employee timezone, the user fallback and UTC. `employee._get_tz` (version, partner, company) is `addon-hr` behavior and an input. |
| `_plans_hours_on_the_clock` | `1292-1306` | `plansHoursOnTheClock` (`lib/duration-shared.ts`) | **Ported**, verified through the clock-hours duration case. |
| `_get_max_allowed_absence_hours` | `1475-1485` | `getMaxAllowedAbsenceHours` hook input | The hook is the caller's; the default is the identity. |
| `_check_max_absence_per_day` | `1487-1521` | `checkMaxAbsencePerDay` | **Ported**, verified for over the planned hours, exactly the planned hours, a flexible schedule, a raising hook and the skipped cases. `calendar.get_work_hours_count` is an input; returns a descriptor or null. |
| `_check_date` | `1523-1531` | `checkDate` | **Ported**, verified for a warning, refused/cancelled requests and the context skip. `dashboard_warning_message` is an input (its search is ORM). |
| `_check_date_state` | `1533-1547` | `checkDateState` | **Ported**, verified for `validate`, `validate1`, `confirm`, the import hint and the context skip. |
| `_subtract_public_holidays` | `2111-2124` | `subtractPublicHolidays` (`lib/duration-shared.ts`) | **Ported** on top of `Intervals` from `addon-resource`; verified through the calendar-days cases. |
| `create`, `write`, approval actions, `_check_validity`, `_check_approval_update`, mail and activity methods, work entry and attendance creation | various | none | **Out of scope**: DML, state machine, allocations, mail, attendance. |

## Verified versus unknown

**Verified** by `packages/addon-hr-holidays/tests/` (82 tests across 7 files): the
listed pure cases of request positioning, date bounds, duration, working
schedule, company/department, timezone fields and the contract/absence/date
checks. Expected values are transcribed from the Odoo source and the cited Odoo
tests. No differential run against a live Odoo is included in this slice.

**Unknown**:

- ORM compute/store/depends wiring, recompute triggers and multi-record
  batching.
- Microsecond precision: naive datetimes are `Date` values, so Odoo's
  microseconds are truncated to milliseconds. The 24:00 bound
  (`time.max` = 23:59:59.999999) becomes 23:59:59.999, and a `ceil` on a
  duration may flip at that edge.
- Timezone conversions go through `Intl`. On an ordinary day they match
  `zoneinfo`; inside a DST fold or gap the chosen instant may differ from
  Python's `fold=0` behavior, and `convert_timezone` assumes the Odoo server
  timezone is UTC (as in the deployments and tests).
- `employee._get_tz`, `_get_hours_for_date`, `_get_calendars`, the work-time
  interval batches, public-holiday searches, `hr.version` searches and the
  `dashboard_warning_message` search are inputs; their own behavior is
  `addon-hr`/`addon-resource` or ORM work outside this slice.
- Locale formatting (`format_date`, `%g`, translated messages) is not
  reproduced: the port returns plain descriptors.
- Time-rule leaves (source/trimmed dates), allocation balances, approval
  rights and mail are not ported.

## Intentional differences

- Odoo's `False` many2one and empty recordset are `null`; ids are opaque
  `bigint` values.
- Checks return a message string or `null` instead of raising
  `ValidationError`; the messages are descriptors, not Odoo's translated
  reports.
- The validation error of `_check_contracts` is one line, and the version
  dates are ISO strings instead of localized dates.
- `_compute_duration` returns the field values to assign rather than writing
  them.
- `_get_durations` returns a `Map` keyed by leave id, Odoo's dict.
- The calendar/flexible duration branches return `(0, 0)` when the request
  dates are unset, where Odoo would raise on the missing value (unreachable
  from a stored request).

## Evidence

`odoo-old/addons/hr_holidays/models/hr_leave.py`,
`odoo-old/addons/hr_holidays/models/hr_employee.py`,
`odoo-old/addons/hr/models/hr_employee.py`,
`odoo-old/addons/resource/models/{resource_mixin,resource_calendar,utils}.py`,
`odoo-old/odoo/tools/{date_utils,float_utils,intervals}.py`,
`odoo-old/addons/hr_holidays/tests/{test_leave_requests,test_company_leave,test_hr_work_entry_type,test_multi_contract,test_change_department}.py`,
the HR schema in `packages/pkg-db/prisma/models/hr/hr.prisma` and the tests
under `packages/addon-hr-holidays/tests/`.
