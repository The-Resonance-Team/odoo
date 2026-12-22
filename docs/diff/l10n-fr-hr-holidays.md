# France time off behavior

## Scope

Odoo 20 `l10n_fr_hr_holidays` adapts time off for French part-time workers: it
pushes a leave's end date to the end of the company working block, counts the
legal duration in company working days (public holidays excluded), and fills the
work entry gaps that a part-time schedule leaves inside that block. It also adds
the company's reference work entry type.

This slice adds `packages/addon-l10n-fr-hr-holidays`, a deep module with one
root entry point, `index.ts`, and `lib/` private. It sits in tier 4 of
`.dependency-cruiser.cjs` (above `addon-hr-holidays`, tier 3) and declares
`addon-hr-holidays` and `addon-resource` as dependencies. Tests import the
package through its root entry only.

Out of scope: the demo data file, the settings view, the i18n files, the ORM
field declarations and their compute/store wiring, every search/write/create and
recordset operation, the base `super()` implementations, and
`resource.calendar._attendance_intervals_batch` (resource core, not ported).
Pure functions take those results as plain values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_fr_hr_holidays/` unless stated otherwise).

"Ported" means the pure body is in `addon-l10n-fr-hr-holidays` and unit-tested;
it does not mean the ORM wiring is ported.

## Method mapping

### `hr.leave` (`models/hr_leave.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `l10n_fr_date_to_changed` field | `15` | `dateToChanged` input/output of `computeFrenchDateFromTo` and `getFrenchLeaveDurations` | **Storage out of scope**: the flag is a plain boolean value here, not a stored field. |
| `_l10n_fr_leave_applies` | `17-28` | `l10nFrLeaveApplies` | **Ported**. No Odoo test isolates the predicate; the cases follow its five conditions (employee, French company, non-flexible schedule, schedule different from the company's, reference time type). |
| `_get_fr_date_from_to` | `30-88` | `getFrDateFromTo` | **Ported**, verified with `test_end_of_week`, `test_start_of_week`, `test_last_day_half`, `test_leave_on_non_working_day` and the timezone stamping of `_to_utc`. The `adjust_date_range` closure (`41-56`), the half-day morning early return (`60-65`) and the two push loops (`70-88`) are all in the function. Raises `FrenchLeaveError` for Odoo's UserError on a calendar without attendance. |
| `_to_utc` (inherited from `hr_holidays`) | `hr_holidays/models/hr_leave.py:2850-2860` | `zonedDayHourToUtc` (`lib/tz.ts`) | **Ported**; the resource timezone is an input. Verified through the date bounds. The `float_to_time` minute carry and the 24h cap are included. DST folds/gaps are not reproduced exactly (Intl two-pass offset). |
| `_compute_date_from_to` override | `90-103` | `computeFrenchDateFromTo` | **Ported** as the override decision: the base bounds are `addon-hr-holidays` `computeDateFromTo` and are adjusted only when the rules apply; the flag records a moved end. The context skip `leave_skip_date_from_to_computation` is the `skip` input. No Odoo test asserts the flag. |
| `_get_durations` | `105-192` | `getFrenchLeaveDurations` | **Ported** for the French branch: the public-holiday expansion (`118-134`), the start/end calendar walks (`135-141`), the half-day start and end flags (`142-147`) and the legal-day loop (`148-180`) with the standard hours kept (`181-185`). The base durations come from `addon-hr-holidays` `getLeaveDurations` as `standardDurations`; the holiday search is `frenchPublicHolidayDomain`. Verified with `test_end_of_week`, `test_holiday_in_week`, `test_last_day_half` and the half-day end of `test_work_entry_type_half_day_different_working_hours`, plus company/calendar holiday filters and a flexible company calendar. |
| `_get_durations` when `resource_calendar` is passed | `190-192` | none | **Out of scope**: it only forwards to `super()`; the caller uses the base function directly. |
| public holiday search | `118-124` | `frenchPublicHolidayDomain` (`lib/domains.ts`) | **Ported** as the domain values (global holidays, companies or no company, one day around the leaves' span). The search is the caller's. |
| `_works_on_date` (resource) | `resource/models/resource_calendar.py:1078-1089` | `worksOnDate` | **Ported** helper: flexible calendars always work, otherwise a work attendance must match the day. |
| `_filter_by_date` (resource) | `resource/models/resource_calendar_attendance.py:390-411` | `attendancesOnDate` | **Ported** by `addon-resource` `filterAttendancesByDate`; re-exported through the local helper. |
| `_is_work_period` (resource) | `resource/models/resource_calendar_attendance.py:383-388` | `isWorkPeriod` | **Ported** as the decision: true unless a bridge (hr_work_entry) says the attendance counts as absence. |

### `hr.version` (`models/hr_version.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_version_work_entries_values` | `12-53` | `fillFrenchWorkEntryGaps`, `isFrenchVersion`, `frenchWorkEntryLeaveDomain` | **Ported** for the French part: the `fr_versions` filter (`16`), the leave search domain (`23-29`), the per-leave clipping to the generation range (`33-35`), the `employee_dates` set recomputed from the values generated so far (`41-44`) and the appended work entry values (`45-53`). Verified with `test_fill_gaps` (10 entries, then 8 when the range ends on Thursday) plus clipping, growing `employee_dates` and local-day cases. The base generation, the search, `version._get_tz()`, `version._get_resources_per_tz()` and `company_calendar._attendance_intervals_batch` are the caller's; the intervals are an input in the version timezone. |

### `res.company` and settings (`models/res_company.py`, `models/res_config_settings.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_default_work_entry_type_id` | `res_company.py:11-12` | `defaultWorkEntryTypeId` input of `getFrReferenceWorkEntryType` | **Gap**: the `env.ref('hr_work_entry.fr_work_entry_type_legal_leave', raise_if_not_found=False)` lookup is ORM/xmlid work; its result is supplied by the caller. |
| `l10n_fr_reference_work_entry_type` field | `res_company.py:14-17` | `referenceWorkEntryTypeId` input | **Storage out of scope**. |
| `_get_fr_reference_work_entry_type` | `res_company.py:19-26` | `getFrReferenceWorkEntryType` | **Ported**: the configured type, else the default; without either raises `FrenchLeaveError` with Odoo's ValidationError message. |
| `res.config.settings.l10n_fr_reference_work_entry_type` | `res_config_settings.py:10-12` | none | **Out of scope**: a related field of the settings UI. |

### Data, views and translations

`data/l10n_fr_hr_holidays_demo.xml` (demo calendar, company, employee and
allocation), `views/res_config_settings_views.xml` and `i18n/` are **out of
scope**: XML loading, views and translations, not model behavior.

## Verified versus unknown

**Verified** by `packages/addon-l10n-fr-hr-holidays/tests/` (45 tests across 7
files): the applicability branches; the pushed date bounds for a week, a start
of week, half days, a non-working day, the employee timezone and a recurring
attendance; the legal duration with public holidays, half-day start and end,
company/calendar holiday filters and a flexible company calendar; the public
holiday day expansion in the writer timezone; the two search domains; the
reference work entry type fallback; and the work entry gap filling of
`test_fill_gaps` with clipping, growing employee dates and the local-day check.
Expected values are transcribed from the Odoo source and the cited Odoo tests.
No differential run against a live Odoo is included.

**Unknown**:

- DST folds and gaps: timezone conversion goes through `Intl` with a two-pass
  offset, which may pick a different instant than Python's `fold=0` inside a
  fold or gap.
- Microsecond precision: dates are milliseconds, so `time.max` is
  23:59:59.999 and not 23:59:59.999999.
- `_attendance_intervals_batch`: intervals (including duration-based and
  flexible-calendar ones) are supplied by the caller; the port clips and
  filters them but does not generate them.
- `version._get_tz()`, `_get_resources_per_tz()`, the `hr.leave` and
  `resource.calendar.leaves` searches, the base duration and work entry
  generation, and the stored/computed field wiring are inputs or caller work.
- Multi-leave batching and cache ordering beyond the inputs' order.

## Intentional differences

- Odoo's `False` many2one and empty recordset are `null`; ids are opaque
  `bigint` values.
- Odoo's UserError/ValidationError raises become `FrenchLeaveError` with the
  same English message (the `_()` translation is not ported).
- `_get_durations` returns a `Map` keyed by leave id (Odoo's dict) and takes
  the standard durations as an input instead of running `super()`.
- `fillFrenchWorkEntryGaps` returns the base values plus the appended ones and
  the appended list; `leave_ids` is an id array instead of a recordset.
- `_get_fr_date_from_to`'s two day-walks would loop forever on a calendar with
  no work day, exactly like Odoo; no guard is added. A French leave without a
  company raises instead of looping on an empty company calendar.

## Evidence

`odoo-old/addons/l10n_fr_hr_holidays/models/hr_leave.py`,
`odoo-old/addons/l10n_fr_hr_holidays/models/hr_version.py`,
`odoo-old/addons/l10n_fr_hr_holidays/models/res_company.py`,
`odoo-old/addons/l10n_fr_hr_holidays/models/res_config_settings.py`,
`odoo-old/addons/l10n_fr_hr_holidays/tests/test_french_leaves.py`,
`odoo-old/addons/l10n_fr_hr_holidays/tests/test_french_work_entries.py`,
`odoo-old/addons/hr_holidays/models/hr_leave.py`,
`odoo-old/addons/resource/models/resource_calendar.py`,
`odoo-old/addons/resource/models/resource_calendar_attendance.py`,
`odoo-old/odoo/tools/date_utils.py`,
and the tests under `packages/addon-l10n-fr-hr-holidays/tests/`.
