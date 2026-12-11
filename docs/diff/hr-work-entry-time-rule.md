# HR Work Entry time rule

## Scope

Odoo 20 `hr.time.rule` and the pure parts of `hr.time.rule.source.mixin`
configure the threshold rules that reclassify worked or absent time (overtime,
undertime) and the source pipeline those rules read.

This slice adds the pure behavior in `packages/addon-hr-work-entry`, one deep
module with the root entry point `packages/addon-hr-work-entry/index.ts` and
everything in `lib/` private. Tests import only that root file. The package is
declared at tier 2 in `.dependency-cruiser.cjs`, a peer of `addon-hr`; it
imports `addon-resource` (`Intervals`, `invertIntervals`) and `pkg-currency`
(`float_compare` through `compareCurrencyAmounts`). It does not import
`addon-hr-attendance` or `addon-hr-holidays`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `addons/hr_work_entry/models/` unless stated otherwise. The
ticket cites some compute line ranges from an older revision; the ranges here
are the ones verified in the pinned checkout.

"Ported" means the pure body is in `addon-hr-work-entry` and unit-tested; it
does not mean the ORM wiring is ported. Naive datetimes are JS `Date` values
whose UTC fields hold the wall clock, and the timezone conversion happens only
at the employee boundary (see `lib/datetime.ts`).

## Method mapping

### Module helpers (`hr_time_rule.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `resolve_intervals_by_sequence` | `31-51` | none | **Out of scope**: only used by `hr_holidays_attendance` version intervals, outside this slice. |
| `_naivify` | `54-56` | none | **Out of scope**: the tz-aware batches are replaced by providers that already return naive local intervals. |
| `_trim_hours_from_start` | `59-73` | `trimHoursFromStart` in `lib/interval-ops.ts` | **Ported**. Evidence: `tests/evaluate-period.test.ts` (deficit trimming). |
| `_trim_hours_from_end` | `76-91` | `trimHoursFromEnd` | **Ported**. Evidence: `tests/evaluate-period.test.ts` (duration-based deficit). |
| `_to_utc` | `94-96` | `toUtc` in `lib/datetime.ts` | **Ported** (IANA zone through `Intl`). Evidence: `tests/source-mixin.test.ts`, the DST case of `tests/apply-output.test.ts`. |
| `_utc_seconds` | `99-101` | `utcSecondsBetween` | **Ported**. Evidence: the DST case (7h real span across the spring-forward night). |
| `_from_utc` | `104-106` | `toLocal` | **Ported**. Evidence: the DST case. |
| `_split_by_window` | `109-141` | `splitByWindow` | **Ported**. Evidence: `tests/evaluate-rules.test.ts` (timing window). |

### `hr.time.rule` computes and checks

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| fields and SQL constraints | `147-272` | `TimeRule` type in `lib/types.ts` | **Out of scope**: storage is `pkg-db`'s and the UI domains are the views'; the type carries only the fields the rules read. |
| `copy_data` | `274-277` | none | **Out of scope**: name copy and write. |
| `_check_employee_domain` | `279-292` | `checkEmployeeDomain` in `lib/rule-computes.ts` | **Ported** for the validation with a narrow Python-literal parser (`lib/python-literal.ts`). The Odoo message shape is kept; parser error text is not CPython's. Evidence: `tests/rule-computes.test.ts`. |
| `_compute_condition_label` | `294-311` | `computeConditionLabel`, `pythonG` | **Ported** including the `%g` hours and the `HH:MM-HH:MM` timing suffix. Gap: translation is the caller's. Evidence: `tests/rule-computes.test.ts`. |
| `_compute_country_id` | `313-318` | `computeCountryId` | **Ported**. |
| `_compute_country_work_entry_type_ids` | `320-343` | `computeCountryWorkEntryTypeIds` | **Ported** for the selection given the work entry type rows. Gaps: the two searches and the grouped read. Evidence: Odoo `test_time_rule_without_country_offers_active_company_types` (`hr_work_entry/tests/test_work_entry_type.py:215-229`) in `tests/rule-computes.test.ts`. |
| `_compute_amount_rate` | `345-348` | `computeAmountRate` | **Ported**: the output type's rate, 1 without a type. Evidence: `tests/rule-computes.test.ts`. |
| `_compute_calendar_source` | `350-357` | `computeCalendarSource` | **Ported**: schedule modes default to employee, others clear it. Evidence: `tests/rule-computes.test.ts`. |
| `_compute_quantity_period` | `359-368` | `computeQuantityPeriod` | **Ported**. |
| `_compute_expected_hours` | `370-373` | `computeExpectedHours` | **Ported**: schedule modes reset to 0. |
| `_get_applicable_employees` | `375-404` | `getApplicableEmployees` | **Partial**: the company, else country filter and the domain parsing are ported; `filtered_domain` is a `matchesDomain` callback (without it the parsed domain is returned, a documented gap). Evidence: `tests/rule-computes.test.ts`. |
| `_weekday_flags` | `406-411` | `weekdayFlags` | **Ported**: Monday first. Evidence: `tests/rule-computes.test.ts`, `tests/evaluate-rules.test.ts`. |
| `_get_schedule_calendar` | `413-427` | `getScheduleCalendar` | **Ported**: rule, company, current company; nothing unless reference. Evidence: `tests/rule-computes.test.ts`. |

### Work intervals

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_build_work_intervals_by_calendar` | `429-442` | `buildWorkIntervalsByCalendar` in `lib/work-intervals.ts` | **Ported**: one computation per baseline calendar, `false` for the employees' own schedules. Evidence: `tests/work-intervals.test.ts`. |
| `_get_work_intervals` | `444-530` | `getWorkIntervals` | **Ported** for the assembly: version periods, clipping to the period, per-calendar caching, fully flexible marking and skipping, leave grouping by calendar and resource. Gaps: `_get_version_periods` and `version._is_fully_flexible()` are inputs; the employee timezone is carried on the version period and passed to the providers, and `_attendance_intervals_batch` / `_leave_intervals_batch` are providers taking it (the batch's per-timezone resource grouping included). Evidence: `tests/work-intervals.test.ts`. |

### Timing windows

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_dates_to_day_intervals` | `532-562` | `datesToDayIntervals` in `lib/day-intervals.ts` | **Ported**: midnight boundaries belong to the previous day, end-of-day starts move forward. Evidence: `tests/day-intervals.test.ts`. |
| `_build_hour_window_intervals` | `564-590` | `buildHourWindowIntervals` | **Ported**: normal and wrapping windows; `float_to_time` is ported from `odoo/tools/date_utils.py:77-90`. Evidence: `tests/day-intervals.test.ts`. |
| `_build_rule_day_intervals` | `592-636` | `buildRuleDayIntervals` | **Ported**: weekday flags, public holidays added or removed, hour restriction. Evidence: `tests/day-intervals.test.ts`. |

### Rule hooks, evaluation and output

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_record_interval_local` | `638-650` | `toLocal` | **Gap**: reading the source span fields and the employee timezone is the caller's; the conversion itself is ported. |
| `_get_pp_frozenset` | `652-660` | `rulePp` / `TimeRule.pp` in `lib/types.ts` | **Ported** as the default empty set; localization overrides are caller-supplied values. |
| `_get_source_annotation_vals` | `662-673` | `ruleAnnotationVals` / `TimeRule.annotationVals` | **Ported** as the default empty dict; overrides are caller hooks. Evidence: `tests/apply-output.test.ts` (premium-pay-only rule). |
| `_resolve_output_intervals` | `675-693` | `resolveOutputIntervals` in `lib/output-resolve.ts` | **Ported** base: start sort, empty and untyped intervals dropped, effective type, premium pays of the rule and displaced rules. Evidence: `tests/output-resolve.test.ts`. The `hr_holidays` merge override is ported separately in `addon-hr-holidays` (not imported here). |
| `_apply_output` | `695-951` | `applyOutput`, `planDeficitOutput`, `planExcessOutput` | **Partial**: the planning is ported: source writes, created values, excess/deficit allocation rows, break proration, in-place versus cut branch, deficit free-slot placement, lowest-sequence rule per period. **Out of scope**: the ORM creates and writes and the concrete source hooks (an `ApplyOutputSource` interface). Evidence: `tests/apply-output.test.ts`, following `test_partial_overtime_break_stays_on_source_else_branch`, `test_output_at_check_in_break_moves_to_regular_remainder` and `test_cross_midnight_break_prorated_dst_timezone`. |
| `_evaluate_period` | `953-1099` | `evaluatePeriod` in `lib/evaluate-period.ts` | **Ported**: expected hours, worked union, prorated breaks, exceed tail, less_than schedule gaps, duration-based placement, tolerances (`float_compare` at 5 digits). Gaps: `schedule.calendar_id._is_duration_based()` is an input and the source hooks are caller data. Evidence: `tests/evaluate-period.test.ts`. |
| `_evaluate_rules` | `1101-1274` | `evaluateRules` in `lib/evaluate-rules.ts` | **Ported** for the pipeline: source segments, active intervals, rule order, condition types, window clipping, day/week period grouping, flexible-period skip, reclassification and `acc` stacking, final excess extraction, deficit collection. Gaps: applicable employees are a callback, the work interval maps are built by the caller, the duration-based calendar is a callback, and `hr_leave`'s pipeline clipping override is outside this package. Evidence: `tests/evaluate-rules.test.ts`, following `test_partial_overtime_break_stays_on_source_else_branch`, `test_single_day_two_rules_break_stays_on_source` and `test_output_at_check_in_break_moves_to_regular_remainder`. |

### Source mixin (`hr_time_rule_source_mixin.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_to_local_date` | `14-27` | `toLocalDate` in `lib/source-mixin.ts` | **Ported** for datetimes in the employee timezone. Evidence: `tests/source-mixin.test.ts`. |
| `_apply_record_output` | `60-72` | none | **Out of scope**: DML, implemented by `hr_work_entry`/`hr_holidays`. |
| `_on_sources_collected` | `74-83` | none | **Out of scope**: reverses allocation credits with DML. |
| `_get_pipeline_intervals_local` (default) | `85-99` | `getPipelineIntervalsLocalDefault` | **Ported** for the whole-span default. Gap: the `hr_leave` clipping override is outside this package. |
| `_get_source_extra_fields_domain` (default) | `101-106` | `getSourceExtraFieldsDomainDefault` | **Ported**: empty domain. |
| `_get_write_source_extra_source_fields` (default) | `108-113` | `getWriteSourceExtraSourceFieldsDefault` | **Ported**: empty set. |
| `_get_time_rule_break_hours` (default) | `115-120` | `getTimeRuleBreakHours` | **Ported**: 0. |
| `_get_time_rule_end_write_vals` (default) | `122-131` | `getTimeRuleEndWriteVals` | **Ported**: move the end field. |
| `_get_time_rule_deficit_occupied` | `133-144` | none (abstract) | **Out of scope**: implemented per source model; the attendance one is in `addon-hr-attendance`. |
| `_get_time_rule_deficit_already_covered` | `146-176` | `getDeficitAlreadyCovered` | **Ported** for the decision: no output type is 0, else the window intersection sum. Gap: the search domain selects `existing` in the caller. Evidence: `tests/source-mixin.test.ts`. |
| `_get_time_rule_output_vals`, `_get_time_rule_remainder_vals` | `178-201` | `ApplyOutputSource` methods in `lib/types.ts` | **Gap**: abstract hooks, implemented per source model; the planner consumes them. |
| `_get_source_records_for_time_rules` | `203-226` | none | **Gap**: ORM search and domain. |
| `_merge_rule_outputs` | `228-234` | `mergeRuleOutputs` | **Ported**. Evidence: `tests/source-mixin.test.ts`. |
| `_merge_active_iv` | `236-242` | `mergeActiveIv` | **Ported**. Evidence: `tests/source-mixin.test.ts`. |
| `_collect_time_rule_outputs` | `244-296` | none | **Gap**: source search, `_on_sources_collected` and rule evaluation per range; its merge steps are ported above. |
| `_cron_process_day_undertime_rules`, `_cron_process_week_time_rules` | `298-334` | none | **Out of scope**: cron entry points. |
| `_process_time_rules_for` | `336-407` | none | **Gap**: rule search and apply; the day/week range computation is pure but not ported in this slice. |
| `_trigger_time_rules`, `_trigger_time_rules_for_affected`, `write`, `create` | `409-494` | none | **Out of scope**: ORM triggers and writes. |

## Related work outside this package

`addon-hr-holidays` already ports the `hr_holidays` override of
`_resolve_output_intervals` (merge key) and the allocation-credit planning of
`_apply_allocation_credits`; `addon-hr-attendance` ports the attendance source
hooks. This package cannot import either (tier rule) and re-derives only the
base behavior above.

## Intentional differences

| Difference | Status |
| --- | --- |
| Odoo naive datetimes and recordsets become JS `Date` wall clocks, ids and plain value objects; the value dicts use camelCase field names. | Intentional; the caller does the ORM mapping. |
| `frozenset` accumulators and premium pays become `ReadonlySet`. | Intentional. |
| `_apply_output` returns source writes, created values and allocation rows instead of creating and writing records. | Intentional boundary; the DML is not ported. |
| Interval payloads are the dummy `resource.calendar` in Odoo; here they are `null`, and the duration-based calendar check is an input. | Intentional. |
| `float_compare` is reached through `pkg-currency`'s exported `compareCurrencyAmounts` at `1e-5`. | Intentional reuse of the existing port. |
| `endOfDay` is `23:59:59.999` where Odoo's `datetime.max.time()` is `23:59:59.999999`. | Intentional: JS `Date` has millisecond resolution; every period boundary uses it. |

## Verified versus unknown

**Verified** by `packages/addon-hr-work-entry/tests/` (77 tests across 10 files):
the condition label and `%g`; country selection and amount rate; calendar
source, quantity period and expected hours; employee domain validation and
applicable-employee filtering; weekday flags and schedule calendar; day
intervals with midnight boundaries; hour windows including wrap-around; rule
day windows with public holidays; version-period work intervals, leave
grouping and per-calendar caching; period evaluation for exceed and less_than
with tolerances, breaks and duration-based placement; rule sequencing,
weekly grouping, timing windows, premium-pay tagging, weekday and holiday
exclusion, flexible periods and deficits; base output resolution and premium
pay union; output application for in-place and cut branches, DST break
proration, deficit free slots and allocation rows; and the source mixin
defaults, merges and covered-hours decision. Expected values are transcribed
from the Odoo source; the cases naming Odoo tests follow those tests. No
differential run against a live Odoo is included.

**Unknown**: no live-Odoo differential; `Intl` timezone data against
`zoneinfo` for historical dates and for ambiguous or nonexistent DST wall
times; the exact `%g` output outside the tested magnitudes; `filtered_domain`
semantics for employee domains; resource calendar interval batches; every ORM
search, create and write listed as a gap or out of scope above.
