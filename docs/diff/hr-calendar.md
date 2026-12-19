# HR calendar behavior

## Scope

Odoo 20 `hr_calendar` extends `hr.employee`, `calendar.event` and
`res.partner` so the calendar displays working hours, working days and
employee work locations. This slice adds the pure behavior of the three model
files and the read decisions of the homework-location wizard in
`packages/addon-hr-calendar`: one root entry point,
`packages/addon-hr-calendar/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-hr-calendar` sits in tier 4, above `addon-resource` (tier 1), the only
addon dependency, because its Odoo manifest depends on `hr` and `calendar`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`, `addons/hr_calendar/` unless stated otherwise. Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-hr-calendar` and unit-tested; it does
not mean the ORM wiring, the searches, the recordsets or the DML around it are
ported. The port represents Odoo's timezone-aware datetimes as instants (Date)
and resolves timezones through Intl; interval engines come from
`@odoo/addon-resource` (`Intervals`), and the calendar work intervals, version
periods, employee/resource timezones and attendee schedule are caller inputs.

Out of scope: views, assets, security, data, the frontend JavaScript under
`static/src/calendar/`, and ORM writes.

## Method mapping

### `res.partner` (`models/res_partner.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_employees_from_attendees` | `:19-25` | `getEmployeesFromAttendeesDomain`, `getEmployeesFromAttendees` | **Ported**: the flat AND domain leaves and the `work_contact_id` grouping over the caller's employee rows; the `_read_group` and sudo are caller behavior. Verified for company filtering, the same partner in another company, and empty partner/company lists. |
| `_get_schedule` | `:27-93` | `getSchedule` | **Ported**: resource grouping by calendar (flexible calendars follow the company calendar), one `_work_intervals_batch` per calendar through the provider, merged or per-resource intervals, intersection with each version period in the employee timezone, union per employee and per partner. `_get_calendar_periods`, `_get_tz`, `_get_resources_per_tz` and `_work_intervals_batch` are caller data. Verified for clipping to periods, employee unions, flexible calendars, merge and merge=false, successive periods and partners without a period. |
| `get_working_hours_for_all_attendees` | `:95-116` | `getWorkingHoursForAllAttendees` | **Ported**: the one-day expansion on each side, the empty schedule, and the common schedule as FullCalendar business hours. The user timezone is an input. Verified, including the expanded bounds across a DST-stable period. |
| `get_working_days_for_all_attendees` | `:118-135` | `getWorkingDaysForAllAttendees` | **Ported**, verified for the common local days and the empty schedule. |
| `_interval_to_business_hours` | `:137-202` | `intervalToBusinessHours` | **Port**: every interval clamped to the period and split into same-day, first-day, middle-day and last-day entries; the midnight end is dropped; empty intervals give the dummy weekday 7 entry. Verified for same-day, Sunday/Saturday weekday mapping, out-of-period intervals, clamping, multi-day intervals and the midnight end. |
| `_intervals_to_business_days` | `:204-217` | `intervalsToBusinessDays` | **Ported**, verified for multi-day, same-day and empty intervals. |
| `_format_fullcalendar_business_hours` | `:219-240` | `formatFullcalendarBusinessHours` | **Ported**: `{daysOfWeek, startTime, endTime}` with the weekday 7 default. |
| `_get_unusual_days` | `:242-253` | `computeUnusualDays`, `getUnusualDays` | **Ported**: the DAILY rrule over the local period mapped to `not in working_days`. Verified for a mixed week. |
| `get_worklocation` | `:255-259` | `findWorklocationEmployeeIds` | **Ported** as the hr.employee search filter (work contacts in the partners, current company); the search and the `_get_worklocation` call stay in the caller. Verified for partner and company filtering. |

### `calendar.event` (`models/calendar_event.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_unavailable_partner_ids` | `:15-31` | `computeUnavailablePartnerIds` | **Ported** for the hr_calendar body: the complete-event filter, the shared overall bounds, the company work interval provider, the per-event schedule with `merge=False`, and the availability check. `super()` (the base calendar compute) is out of scope. Verified for the provider arguments, an empty interval skip and incomplete events. |
| `get_unusual_days` | `:33-50` | `usesPartnerUnusualDays`, `formatUnusualDaysPeriod` | **Partly ported**: the partner-selection branch and the naive period strings of the user-employee fallback. The day maps themselves are the `res.partner` ports and `resource.calendar._get_unusual_days` (`getUnusualDays` in `addon-resource`); `hr.employee._get_unusual_days` is not ported. Verified for the selection and both period forms. |
| `_get_events_interval` | `:52-89` | `getEventsOverallBounds`, `getEventsIntervals` | **Ported**: overall bounds reinterpreted in the company timezone, all-day intervals limited to the company work intervals and emptied when one day is closed, timed events as their span. The company calendar work intervals are an input. Verified for timed, all-day, multi-day all-day, closed-day and missing-date events. |
| `_check_employees_availability_for_event` | `:91-97` | `checkEmployeesAvailabilityForEvent` | **Ported**: a partner is unavailable when the common duration differs from the event duration. Verified for covered, partial and absent schedules. |

### `hr.employee` (`models/hr_employee.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_worklocation` | `:14-50` | `getWorklocation`, `getWorklocationExceptionsDomain` | **Ported**: the per-employee weekly day locations, the user partner or work contact, and the exceptions by date; the exception search is reduced to its domain. Verified for day values, exception grouping, the partner fallback and the domain. |

### `homework.location.wizard` (`wizard/homework_location_wizard.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_day_week_string` | `:21-24` | `computeDayWeekString` | **Ported**: `tools.format_date(..., date_format='EEEE')` as the English weekday name (translations are not applied) and `''` without a date. Verified for Monday, Sunday and no date. |
| `delete_employee_location` | `:26-35` | none | **Out of scope**: `unlink` and the `res.users` write. |
| `get_employee_location_info` | `:37-48` | `getEmployeeLocationInfo` | **Ported**: the employee from the wizard, the context default or the current user; the exception ids of the date; the weekday day field. The search is the caller's. Verified for every fallback and the day field. |
| `set_employee_location` | `:50-80` | none | **Out of scope**: `create`, `write` and `unlink`. |

### Support

| Odoo item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `DAYS` | `addons/hr/models/hr_employee_location.py:7` | `DAYS` | **Ported** as the seven day field names, Monday first. |
| `sum_intervals` | `odoo/tools/date_utils.py:450-455` | `sumIntervals` | **Ported** (hours). |
| `localized` | `odoo/tools/date_utils.py:103-105` | none | **Out of scope**: attaching UTC to a naive datetime changes no instant, so the ports compare instants directly. |
| frontend calendar renderer, model, popover and controller | `static/src/calendar/**` | none | **Out of scope**: web client JavaScript. |

## Verified versus unknown

**Verified** by `packages/addon-hr-calendar/tests/` (59 tests): the domain and
grouping, schedule merging and clipping, business hours and days, unusual
days, event intervals and availability, work locations and the wizard reads.

**Unknown / not claimed**:

- The base `calendar.event` compute behind `super()` and the
  `hr.employee._get_unusual_days` fallback are not ported here.
- The `_work_intervals_batch` / `_get_calendar_periods` engines are provided
  by the caller; the port does not claim their behavior. `addon-resource`
  holds the interval engine and `_get_unusual_days`; `addon-hr-work-entry`
  holds the calendar work-interval builder used by the time rules.
- Timezone conversion goes through Intl: a wall time inside a DST gap may
  resolve differently than Python's zoneinfo (fold semantics). Odoo's
  microsecond `time.max` is millisecond precision here, which can only matter
  within the last millisecond of a day.
- Translations of weekday names and labels are not applied (English source
  strings).
