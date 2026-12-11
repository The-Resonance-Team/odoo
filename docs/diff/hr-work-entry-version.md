# HR work entry version generation

Pure `hr.version` work entry generation ports live in
`packages/addon-hr-work-entry/lib/` and are exported from
`@odoo/addon-hr-work-entry`. The functions take plain values: no ORM,
recordset, database, context or translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`odoo-old/addons/hr_work_entry/models/hr_version.py` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a
running Odoo.

## Scope

This package is a deep module: one root entry point
`packages/addon-hr-work-entry/index.ts`, with `lib/` private. Tests import
only that root file (plus `@odoo/addon-resource` and their own fixtures). The
addon tier order is declared in `.dependency-cruiser.cjs`: `addon-hr-work-entry`
sits in tier 2, a peer of `addon-hr`, above `addon-base`, `addon-uom` and
`addon-resource`; it never imports `addon-hr-attendance` or
`addon-hr-holidays`. It reuses `@odoo/addon-resource` for the interval engine
and the attendance days data.

Out of scope by ticket: the ORM create/write/unlink generation loop
(`_generate_work_entries` :593), `generate_work_entries` :548, searches and
the cron. The interval builders and the leave search feed this package as
inputs or callbacks; the postprocess loop (`_generate_work_entries_postprocess`
:761) is not in this slice, so only its named helpers are ported.

## Method mapping

Status is per method, not general parity. "Ported" means the pure part is in
`addon-hr-work-entry`; the ORM searches, interval builders and the generation
loop that call it stay with the caller.

| Odoo 20 `hr.version` method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_default_work_entry_type_id` | `20-37` | `getDefaultWorkEntryTypeId` | **Ported**: the `002.00` type of the version country when there is one (Odoo searches with `limit=1`, the first match in the supplied order wins), else the generic attendance type, else null (`False`). The search is the caller's. Evidence: `tests/work-entry-type.test.ts` (derived from the source; no Odoo unit test covers it). |
| `_get_leave_work_entry_type_dates` | `39-51` | `getLeaveWorkEntryTypeDates` | **Ported**: delegates to `_get_leave_work_entry_type` by default; an override receives the leave, the naive-UTC slice and the employee. Evidence: `tests/work-entry-type.test.ts`. |
| `_get_leave_work_entry_type` | `53-61` | `getLeaveWorkEntryType` | **Ported**: the leave's `work_entry_type_id`. hr_holidays returning the linked time off type is an override hook. Evidence: `tests/work-entry-type.test.ts`. |
| `_get_more_vals_attendance_interval` | `63-79` | `getMoreValsAttendanceInterval` | **Ported** base: empty list. Extensions return `(key, value)` pairs through `WorkEntryGenerationHooks`. Evidence: `tests/work-entry-type.test.ts`. |
| `_get_more_vals_leave_interval` | `81-94` | `getMoreValsLeaveInterval` | **Ported** base: empty list. Same hook contract. Evidence: `tests/work-entry-type.test.ts`. |
| `_get_bypassing_work_entry_type_codes` | `96-106` | `getBypassingWorkEntryTypeCodes` | **Ported** base: empty list. The codes are passed to the interval leave type seam, read only by the hr_holidays override. Evidence: `tests/work-entry-type.test.ts`. |
| `_get_interval_leave_work_entry_type` | `108-133` | `getIntervalLeaveWorkEntryType` | **Ported**: the type of the first leave containing the whole interval (through the dates seam), else the generic leave type. An empty payload is skipped, as the source loop does. Evidence: `tests/work-entry-type.test.ts`. |
| `_get_interval_work_entry_type` | `210-223` | `getIntervalWorkEntryType` | **Ported**: the first payload record's type when set, else the version default. Evidence: `tests/work-entry-type.test.ts`, `tests/real-intervals.test.ts`. |
| `_get_valid_leave_intervals` | `225-239` | `getValidLeaveIntervals` | **Ported** base: the interval unchanged. hr_holidays attendance cutting is a hook. Evidence: `tests/work-entry-type.test.ts`. |
| `_get_no_wet_or_wet_match` | `241-253` | `getNoWetOrWetMatch` | **Ported**: no type or the same type matches. Evidence: `tests/work-entry-type.test.ts`. |
| `_get_real_attendance_work_entry_vals` | `255-281` | `getRealAttendanceWorkEntryVals` | **Ported**: one raw value per interval with UTC bounds, the payload or default type, employee/version/company ids and the `_get_more_vals_*` pairs applied after the base keys (later pairs win). Evidence: `tests/real-intervals.test.ts`. |
| `_get_version_work_entries_values` | `283-459` | `getVersionWorkEntriesValues` | **Ported**: leaves clipped to the period and filtered per version; global/employee leaves; absence and working-time split; the fully flexible, flexible, static and attendance-based branches; split leaves; worked-leave boundaries; the leave-over-attendance values. Gaps: `_get_attendance_intervals` and `_get_resource_calendar_leaves` are inputs (searches and builders are out of scope); the timezone conversion of the clipping is instant-equivalent, so the timezone only changes the one-day/flexible split, tested in UTC and Asia/Hong_Kong. Evidence: `tests/version-generation.test.ts` (Odoo `test_work_entries_values_from_dates`, `test_work_entry_timezone`), `tests/version-generation-branches.test.ts` (Odoo `test_work_entry_different_calendars`, at the raw-values level). |
| `_get_real_attendances` | `461-473` | `getRealAttendances` | **Ported**: attendances minus absence and worked leaves. Evidence: `tests/real-intervals.test.ts`. |
| `_get_real_leaves_static` | `475-483` | `getRealLeavesStatic` | **Ported**: expected attendances intersected with leaves. Evidence: `tests/real-intervals.test.ts`, `tests/version-generation.test.ts`. |
| `_get_real_leaves_static_attendance` | `485-493` | `getRealLeavesStaticAttendance` | **Ported**: working schedule intersected with leaves. Evidence: `tests/real-intervals.test.ts`, `tests/version-generation-branches.test.ts`. |
| `_get_real_worked_leaves` | `495-503` | `getRealWorkedLeaves` | **Ported**: worked leaves minus the absence intervals. Evidence: `tests/real-intervals.test.ts`. |
| `_get_work_entries_values` | `505-532` | `getWorkEntriesValues` | **Ported**: datetimes are one batch; plain dates go from the start of the day to the start of the day after the last one, per version timezone. Evidence: `tests/version-generation.test.ts` (Odoo `test_work_entries_values_from_dates`: date and datetime calls equal, 40h). |
| `has_static_work_entries` | `534-546` | `hasStaticWorkEntries` | **Ported** base: true. The hr_holidays attendance `not attendance_based` override is a version input. Evidence: `tests/real-intervals.test.ts`. |
| `_enrich_work_entry_val` | `652-661` | `enrichWorkEntryVal` | **Ported** base: no-op. The in-place extension hook is a function argument. Evidence: `tests/postprocess.test.ts`. |
| `_get_work_entry_merge_key` | `663-680` | `getWorkEntryMergeKey` | **Ported**: `(date, work_entry_type_id, employee_id, version_id, company_id)`, unset type/company as the empty component. Evidence: `tests/postprocess.test.ts`. |
| `_generate_work_entries_postprocess_adapt_to_calendar` | `682-700` | `generateWorkEntriesPostprocessAdaptToCalendar` | **Ported**: an absence type is computed from the calendar, a working-time type from the real span, and a value without a type is not calendar adapted. Evidence: `tests/postprocess.test.ts`. |
| `_get_work_days_data_by_period` | `702-758` | `getWorkDaysDataByPeriod` | **Ported**: the intervals are computed once for all periods only when there is more than one period, a calendar, and no flexible employee calendar; otherwise each period is delegated. The shared path groups employees by resource timezone, clips the intervals with `bisect_right` and reads days data per period. Gaps: `_attendance_intervals_batch` and `_get_work_days_data_batch` are callbacks; `localized()` is the identity for UTC-naive values. Evidence: `tests/postprocess.test.ts` (derived from the source; the Odoo tests reach it through `generate_work_entries`). |

### Related methods not in this slice

| Odoo 20 method | Source | Status |
| --- | --- | --- |
| `_get_sub_leave_domain`, `_get_leave_domain`, `_get_resource_calendar_leaves` | `134-172` | **Out of scope** by ticket: searches. The leaves are an input. |
| `_get_attendance_intervals` | `174-208` | **Out of scope** by ticket: interval builder. Its output is an input; the flexible branch calls a supplied `attendanceIntervals` callback. |
| `generate_work_entries` | `548-591` | **Out of scope** by ticket: ORM entry point, version clipping and grouping. |
| `_generate_work_entries` | `593-638` | **Out of scope** by ticket: the generation loop. |
| `_get_work_entry_source_fields` | `640-650` | **Out of scope**: only read by the postprocess merge, which is not in this slice. |
| `_generate_work_entries_postprocess` | `761-905` | **Out of scope**: the postprocess loop, midnight splitting, duration computation and merging. `test_work_entry_duration` (:154-165) and the two-value merges of `test_separate_overlapping_work_entries_by_type` (:100-152) depend on it. |

## Intentional differences

- Recordsets become plain values: `workEntryTypeId`, `employeeId`, `versionId`,
  `companyId` and `resourceId` are `bigint` ids (or null), and interval payloads
  are arrays of records instead of recordsets.
- Extension methods (`_get_more_vals_*`, `_get_valid_leave_intervals`,
  `_get_leave_work_entry_type*`, `_get_interval_*`, `_get_real_*`,
  `has_static_work_entries`, `_get_default_work_entry_type_id`) are optional
  hooks on `WorkEntryGenerationHooks`; the base behavior is the default.
- Datetimes are `Date` instants, Odoo's naive UTC values read as UTC; `date`
  values are ISO `YYYY-MM-DD` strings. Odoo's `astimezone(UTC).replace(tzinfo=None)`
  is the instant itself.
- The merge key is a `'|'`-joined string instead of a Python tuple, so it can
  key a JS `Map`; the components are ids and an ISO day, which cannot contain
  the separator. Missing required components throw an `Error` where Odoo raises
  `KeyError`.
- Interval payload union keeps the first-seen order (left operand first)
  instead of Odoo's model order. The base port only reads the first record, so
  the order is observable when overlapping records of different types merge;
  this is an approximation, not verified parity.
- The first `real_attendances` assignment of `_get_version_work_entries_values`
  (:369) is overwritten before use (:392); the port keeps only the effective
  assignment.
- `_get_tz` / `_get_resources_per_tz` are resolved by the caller and carried on
  the version (`tz`, `resourceId`).
- The generic attendance and leave work entry types are ids supplied by the
  caller instead of `env.ref` recordsets.
- `endOfDay` is `23:59:59.999` where Odoo's `datetime.max.time()` is
  `23:59:59.999999`: JS `Date` has millisecond resolution. Every period
  boundary uses it.
- A missing `expected_attendances_by_resource` entry is treated as empty
  intervals; Odoo indexes the dict and raises `KeyError`. The source docstring
  requires every resource to have an entry, so this only differs on a caller
  bug.

## Verified versus unknown

**Verified** by `packages/addon-hr-work-entry/tests/`: default work entry type selection by country and fallback;
interval type from payload and default; wet/no-wet matching; the empty base
hooks; leave type dates delegation and override; interval leave type with
containing, missing and merged leaves; valid leave intervals passthrough;
attendance, static and attendance-based leave intersections; real attendances
and worked leaves; `has_static_work_entries`; attendance work entry values;
the Odoo November 2015 date/datetime equality (40h); the Hong Kong full-day
leave (8h worked, 8h leave); a leave only generating over expected
attendances; a leave on a non-working day; worked leaves inside attendances;
fully flexible, flexible one-day and multi-day leaves; attendance-based
versions; global leaves skipped on another calendar; overlapping working-time
leave boundaries; merge keys; the
adapt-to-calendar decision; the enrich hook; and work days data by period
(shared intervals computed once and clipped, partial-day 0.5 day, the
reference-hours override, delegation for one period, a flexible calendar and
no calendar). Expected values are transcribed from the Odoo source and tests.

**Unknown**:

- No runtime differential against Odoo was run.
- ORM compute/store/depends wiring, searches, access rights, record rules and
  the cron are not modelled.
- The interval builders (`_attendance_intervals_batch`,
  `_leave_intervals_batch`) and the leave search are not ported, so the
  intervals the port consumes are unverified against the ones Odoo produces.
- Recordset payload order after a union, and therefore which merged record is
  first, is model-order dependent in Odoo and approximated here.
- Timezone behavior in DST gaps and folds: the Intl-based helper looks the
  offset up twice but does not reproduce Python's `fold=0` choice.
- Extension overrides from `hr_holidays`, `hr_holidays_attendance`,
  `hr_payroll` and localizations are hooks without their own ports.
- The postprocess loop (midnight splitting, duration rounding, merging,
  zero-duration filtering) is out of this slice, so the final values of the
  Odoo tests are not reproduced end to end.
