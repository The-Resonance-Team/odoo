# India Time Off localization behavior

`packages/addon-l10n-in-hr-holidays` ports the pure behavior of Odoo 20's
`l10n_in_hr_holidays` addon, which extends `hr_holidays` for Indian companies:
sandwich leaves (weekends and company holidays charged inside or next to a
leave) and optional holidays (company-specific flexi days).

The public entry point is `packages/addon-l10n-in-hr-holidays/index.ts`;
everything under `lib/` is private. The package sits in tier 4 of
`.dependency-cruiser.cjs` next to the other `hr_holidays` extensions and
imports only `@odoo/addon-resource` (calendar days and the interval engine).

Status is per method, not general parity. "Ported" means the pure body is in
the package and unit-tested; it does not mean the ORM wiring is ported.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_l10n_in_get_default_leave_hours` | `hr_leave.py:18-30` | `SandwichLeave.defaultHours` input | **Gap**: it converts the request dates with `_to_utc` (already `zonedDayHourToUtc` in `addon-hr-holidays`) and asks `employee._get_work_days_data_batch` for the hours. The schedule batch is ORM/calendar work; every ported function takes the resolved hours. |
| `_l10n_in_is_full_day_request` | `hr_leave.py:32-44` | `isFullDayRequest` | **Ported, verified** for day, half-day and hour units, the periods, the hours argument and the two-decimal comparison. |
| `_l10n_in_check_optional_holiday_request_dates` | `hr_leave.py:46-77` | `checkOptionalHolidayRequestDates` | **Ported** on top of `Intervals` from `addon-resource`; the optional holiday `_read_group` is an input. Verified from `test_optional_holiday.py` (on-holiday and off-holiday request, multi-day coverage). Returns the invalid leaves and Odoo's message instead of raising. |
| `_l10n_in_is_working` | `hr_leave.py:79-80` | `isWorkingDay` | **Ported**. `resource.calendar._works_on_date` is a `SandwichCalendar` predicate supplied by the caller (the calendar is `addon-resource` behavior). |
| `_l10n_in_count_adjacent_non_working` | `hr_leave.py:82-93` | `countAdjacentNonWorking` | **Ported**, including the 30-day cap, the direction, `include_start` and the `current - step` range end. |
| `_l10n_in_find_linked_leave` | `hr_leave.py:95-105` | `findLinkedLeave` | **Ported**, including the 30-day walk and the non-full-day linked leave. |
| `_l10n_in_get_linked_leaves` | `hr_leave.py:107-120` | `getLinkedLeaves` | **Ported**. Odoo's recordset union becomes an id-deduplicated list in encounter order. |
| `_l10n_in_prepare_sandwich_context` | `hr_leave.py:122-178` | `prepareSandwichContext` | **Ported**. The two `_read_group` results (`siblingLeaves`, `publicHolidays`), the company timezones and the context/user timezone are inputs; `_to_local_date` is `localDateAt`. |
| `_l10n_in_count_days_by_sandwich_policy` | `hr_leave.py:180-200` | `countDaysBySandwichPolicy` | **Ported, verified** for the three policies. |
| `_l10n_in_apply_sandwich_rule` | `hr_leave.py:202-244` | `applySandwichRule` | **Ported, verified** with the `test_sandwich_leave.py` scenarios: Friday-Monday, Saturday-Monday, Friday-Sunday, weekend-only, public holiday inside/before/after, two weeks, chained leaves, half days, hours and both policies. |
| `_get_durations` (India override) | `hr_leave.py:246-271` | `applySandwichToDurations` | **Ported**. Base durations come from `addon-hr-holidays`' `getLeaveDurations` as an input; the access group is a flag. Returns durations plus the `l10n_in_contains_sandwich_leaves` flag (null when Odoo skips the leave). |
| `_l10n_in_get_public_holiday_dates` | `hr_leave.py:273-275` | `getPublicHolidayDates` | **Ported**. |
| `_l10n_in_update_neighbors_duration_after_change` | `hr_leave.py:278-327` | `planNeighborDurationUpdates` | **Ported** as the write plan (flag-only writes, neighbor selection, self inclusion when approved, baseline and sandwich durations). The `write` calls are left to the caller. |
| `_ondelete_refresh_neighbors`, `action_refuse`, `action_approve`, `_action_user_cancel` | `hr_leave.py:329-346` | `planNeighborDurationUpdates` + the caller's state change | **Out of scope**: ORM hooks, state machine and DML. The plan they trigger is ported and tested through the reapprove, refuse and delete scenarios. |
| `_get_max_allowed_absence_hours` | `hr_leave.py:348-352` | `maxAllowedAbsenceHours` | **Ported**; the base hook is the `baseMaxHours` input. |
| `l10n_in_is_sandwich_leave`, `l10n_in_sandwich_policy`, `l10n_in_is_limited_to_optional_days` fields | `hr_work_entry_type.py:9-28` | `SANDWICH_POLICIES`, `DEFAULT_SANDWICH_POLICY`, `sandwichPolicy`; the flags are `SandwichLeave` inputs | **Ported as values**; the field storage is out of scope. |
| `default_get` | `l10n_in_hr_leave_optional_holiday.py:14-17` | `checkOptionalHolidayCompany` | **Ported**; returns the user-error message or null. |
| `_compute_display_name` | `l10n_in_hr_leave_optional_holiday.py:24-30` | `optionalHolidayDisplayName` | **Ported**. |
| `_unlink_except_optional_holidays` | `l10n_in_hr_leave_optional_holiday.py:32-50` | `optionalHolidayUnlinkLeaveDomain`, `hasLinkedLeaveRequest`, `checkOptionalHolidayUnlink` | **Ported**. The domain is Odoo's prefix form; `search_count` is the predicate input. |
| `get_special_days_data` | `hr_employee.py:10-12` | `mergeSpecialDaysData` | **Ported**. |
| `_get_optional_holidays_data` | `hr_employee.py:14-31` | `filterOptionalHolidaysInRange`, `buildOptionalHolidayEvents` | **Ported**; the search domain becomes a filter and the model's `_order = 'date desc'` is kept. |
| Calendar side panel patch | `static/src/views/calendar/side_panel/calendar_side_panel.js` | none | **Out of scope**: OWL asset. |
| Views, security CSV, i18n | `views/`, `security/`, `i18n/` | none | **Out of scope**: UI, access rules and translations. |
| Manifest and asset registration | `__manifest__.py` | `package.json`, `tsconfig.json`, `.dependency-cruiser.cjs` | **Ported as package registration**. |

## Verified versus unknown

Verified by `packages/addon-l10n-in-hr-holidays/tests/` (73 tests): the Odoo
sandwich scenarios listed above, the policy variants, the half-day and hour
branches, the linked-leave refresh after approve/refuse/delete, the optional
holiday display, company guard, calendar events, unlink domain and date check,
and the low-level day counts and timezone reads. Expected values are
transcribed from the Odoo source and its tests; no differential run against a
live Odoo is included.

Unknown or not implemented:

- ORM compute/store/depends wiring, constraints, DML, access rights and the
  state machine; this package only decides.
- `time.max` is 23:59:59.999 at Date precision instead of Python's
  23:59:59.999999; the two-decimal comparison in the optional holiday check is
  unaffected for whole days, but a sub-millisecond edge is not claimed.
- Timezone conversion goes through `Intl`; it matches `zoneinfo` on ordinary
  days, while a DST fold or gap may pick another instant.
- Odoo recordset ordering inside `linked_before | linked_after` and in the
  optional holiday search is not reproduced beyond encounter order and the
  declared `date desc` order.
- Translations: the English source strings are returned, not `env._` output.
- `_l10n_in_get_default_leave_hours` itself (see the mapping).

## Intentional differences

- Checks return a message string (or null) instead of raising
  `ValidationError`/`UserError`.
- Odoo's `False` recordset is `null`; ids are `bigint`; dicts are `Map`s and
  recordset unions are deduplicated arrays.
- Leaves without request dates are skipped where Odoo would raise (unreachable
  for stored requests).
- `_get_durations` returns a `Map` of duration plus flag per leave, and the
  neighbour refresh returns the writes instead of performing them.

## Evidence

`odoo-old/addons/l10n_in_hr_holidays/models/{hr_leave,hr_employee,hr_work_entry_type,l10n_in_hr_leave_optional_holiday}.py`,
`odoo-old/addons/l10n_in_hr_holidays/tests/{test_optional_holiday,test_sandwich_leave}.py`,
`odoo-old/addons/hr_holidays/models/hr_leave.py` and `hr_employee.py`,
`odoo-old/addons/resource/models/resource_calendar.py`,
`odoo-old/odoo/orm/domains.py`, `odoo-old/odoo/tools/{float_utils,intervals}.py`,
and the tests under `packages/addon-l10n-in-hr-holidays/tests/`.
