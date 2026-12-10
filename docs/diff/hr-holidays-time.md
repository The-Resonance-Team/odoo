# HR Holidays time rule and work entry type

## Scope

Odoo 20 `hr.time.rule`, `hr.work.entry.type` and the work-entry-type helpers of
`hr.leave` provide the rule thresholds and outputs, the time-type fields and
constraints, the allocation-aware requestability of a type, and the display
names and balances of the time-off dashboard.

This slice adds the pure behavior in `packages/addon-hr-holidays`, one deep
module with the root entry point `packages/addon-hr-holidays/index.ts` and
everything in `lib/` private. Tests import only that root file. The package is
declared at tier 3 in `.dependency-cruiser.cjs`, above `addon-hr`,
`addon-mail` and `addon-resource`; this slice imports `addon-resource`
(`CalendarDate`, `compareCalendarDates`) and `pkg-currency` (`float_round`
through `roundCurrency`). `addon-hr` and `addon-mail` are not imported by this
slice: no ported function needs them, and mail notifications are out of scope.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `addons/hr_holidays/models/` unless stated otherwise.

The ticket names `hr_time_rule.py` and `hr_work_entry_type.py`. Its acceptance
criteria name three more cases (time range from hours, allowed work entry
types, leave-type default requests) that live in `hr_leave.py`; they are
ported too, because the ticket asks for them as evidence. The time rule model
is split between `hr_holidays` and `hr_work_entry`: the `hr_holidays`
override calls the base interval resolution through `super()`, and that base
helper is pure, so it is ported from the module where it lives.

"Ported" means the pure body is in `addon-hr-holidays` and unit-tested; it does
not mean the ORM wiring is ported.

## Method mapping

### `hr.time.rule` (`hr_time_rule.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_on_sources_collected` | `13-29` | none | **Out of scope**: reverses allocation credits with DML. |
| `work_entry_type_id`, `leave_compensation_rate`, `allocation_type_id` fields | `35-48` | none | **Out of scope**: field data and UI domains; storage is `pkg-db`'s. |
| `_resolve_output_intervals` | `50-66` | `resolveOutputIntervals` in `lib/time-rule-output.ts` | **Ported** for the merge: consecutive slices with the same merge key extend the previous end and unite the premium pays. The `super()` resolution is ported too (`resolveBaseOutputIntervals`, see below). Evidence: `tests/time-rule-output.test.ts`. |
| `_get_output_leave_vals` | `68-98` | `getOutputLeaveVals` | **Ported** for the values: request dates and hour bounds from the UTC span in the employee timezone. Gap: `employee._get_tz()` resolution is an input (UTC fallback). Evidence: `tests/time-rule-output.test.ts` (winter, summer, Tokyo, day rollover). |
| `_get_output_leave_merge_key` | `100-105` | `getOutputLeaveMergeKey` | **Ported**: the default key is the rule; the accumulated premium pays are accepted and ignored, as in the default. |
| `_apply_allocation_credits` | `107-241` | `planAllocationCredits`, `sortAllocationsByExpiration` in `lib/time-rule-allocation.ts` | **Partial**: the aggregation (:133-168) is ported (days from hours at the rate and hours per day, earliest source date, signed logs, zero logs dropped as at :230-239), and so is the expiration sort (:181) that the deficit relies on (:209-213). **Out of scope**: reading/writing/approving allocations and creating logs (DML). Evidence: `tests/time-rule-allocation.test.ts`. |
| `_apply_leave_output` | `243-262` | none | **Out of scope**: DML and resource-leave creation. |
| `_reverse_allocation_credits` | `264-287` | none | **Out of scope**: search, write and unlink. |

### `hr.time.rule` base output resolution (`hr_work_entry/models/hr_time_rule.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_resolve_output_intervals` (base) | `675-693` | `resolveBaseOutputIntervals` in `lib/time-rule-output.ts` | **Ported**: stable sort by start, empty and reversed intervals dropped, effective type is the rule's or the current one, intervals without a type dropped, premium pays united over the rule and the rules it displaced. Evidence: `tests/time-rule-output.test.ts`. |

### `hr.work.entry.type` (`hr_work_entry_type.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_model_sorting_key` | `33-36` | sort inside `pageSortedBySequence` | **Ported**: the key is `sequence`. |
| fields | `38-126` | `WORK_ENTRY_TYPE_DEFAULTS` in `lib/work-entry-type-fields.ts` | **Ported** as data: defaults and selection values. Storage is `pkg-db`'s; related and many2one fields, domains and tracking are **out of scope**. |
| `_check_negative` SQL constraint | `122-125` | `checkNegativeCap` | **Ported**, including a NULL maximum passing the SQL check. Evidence: `tests/work-entry-type-fields.test.ts`. |
| `_search_valid` | `128-163` | `computeValidAllocationScope` in `lib/work-entry-type-allocation.ts` | **Ported** for the employee and period resolution (context datetimes cast in the user timezone, else the current year). Gap: the `hr.leave.allocation` search and its domain are the caller's. Evidence: `tests/work-entry-type-allocation.test.ts` (Odoo `test_users_tz_shift_back` context). |
| `_check_allow_request_on_top` | `165-170` | `checkAllowRequestOnTop` | **Ported**, Odoo message returned. Evidence: `tests/work-entry-type-checks.test.ts`. |
| `_check_elligible_for_accrual_rate` | `172-177` | `checkEligibleForAccrualRate` | **Ported**, Odoo message returned. |
| `_check_overlapping_public_holidays` | `179-209` | `checkOverlappingPublicHolidays` | **Ported** for the decision: a request date range overlapping a public holiday date range, boundaries included (:207). Gaps: the two searches and the current-year datetime bounds are the caller's. Evidence: `tests/work-entry-type-checks.test.ts`. |
| `_check_leaves_for_count_days_as` | `211-220` | `checkLeavesForCountDaysAs` | **Ported** for the decision from the request count. Gap: the search. Evidence: `tests/work-entry-type-checks.test.ts`. |
| `get_work_entry_types_with_valid_allocations` | `222-260` | `getWorkEntryTypesWithValidAllocations`, `hasUsableAllocation`, `allowedExcess` | **Ported**: types without allocation always pass; others need an accrual allocation or a positive maximum and a balance strictly above the negative cap. Gap: the `_read_group` domain is the caller's. Evidence: `tests/work-entry-type-allocation.test.ts` (Odoo `test_valid_allocations_are_approved`). |
| `_compute_valid` | `262-269` | none | **Gap**: the context scope and the ORM assignment of `has_valid_allocation`; the valid-type decision itself is `getWorkEntryTypesWithValidAllocations`. |
| `_load_records_write` | `271-274` | `dropUnchangedRequiresAllocation` | **Ported** as a copy without the unchanged key (Odoo mutates and calls `super`). Evidence: `tests/work-entry-type-checks.test.ts`. |
| `check_allocation_requirement_edit_validity` | `276-280` | `checkAllocationRequirementEditValidity` | **Ported** for the decision; the search is the caller's. |
| `_search_max_leaves`, `_search_virtual_remaining_leaves` | `282-310` | `matchesSearchValue`, `sumAllocationDaysByType`, `filterWorkEntryTypeIdsByMaxLeaves`, `isValidForVirtualRemainingLeaves` in `lib/work-entry-type-search.ts` | **Ported** for the operator table (:19-27) and the decisions. Gaps: the ORM searches and the contextual employee. Evidence: `tests/work-entry-type-search.test.ts`. |
| `_compute_leaves` | `312-324` | `computeLeavesForType` | **Ported** for the row selection and 0 defaults. **Gap**: the data comes from `get_allocation_data`. |
| `_compute_allocation_count`, `_compute_group_days_leave` | `326-360` | `countByWorkEntryType`, `countForWorkEntryType` | **Ported** for the grouped lookup. Gaps: the two `_read_group` domains and their date bounds. |
| `_compute_is_used`, `_leaves_count_by_work_entry_type_id`, `_allocations_count_by_work_entry_type_id` | `362-388` | `computeIsUsed` | **Ported** for the decision. Gaps: the `_read_group` searches. |
| `requested_display_name` | `390-392` | `requestedDisplayName` in `lib/work-entry-type-display.ts` | **Ported**, normalized to a boolean (Odoo returns the employee id). Evidence: `tests/work-entry-type-display.test.ts`. |
| `_compute_display_name` | `394-424` | `computeWorkEntryTypeDisplayName` | **Ported**: country suffix rule, popover and unit variants, 2-digit rounding. Gaps: translation is the caller's; the `%g` formatting is unknown for extreme magnitudes (see below). Evidence: `tests/work-entry-type-display.test.ts`. |
| `_compute_eligible_for_accrual_rate` | `426-429` | `computeEligibleForAccrualRate` | **Ported**: everything but an absence is eligible. |
| `_search` | `431-445` | `pageSortedBySequence` | **Ported** for the stable sequence sort and the offset/limit after it. Gaps: the ORM search, the default-order and contextual-employee conditions. |
| `action_see_days_allocated`, `action_see_group_leaves` | `447-470` | none | **Out of scope**: UI actions. |
| `has_accrual_allocation`, `has_future_allocation` | `476-506` | `hasAccrualAllocation`, `hasFutureAllocation` in `lib/work-entry-type-expiration.ts` | **Ported** as predicates over the employee's allocation rows. Gaps: the contextual employee and the searches. Evidence: `tests/work-entry-type-expiration.test.ts`. |
| `get_allocation_data_request` | `509-539` | none | **Gap**: search, dashboard filtering and `get_allocation_data`. |
| `get_allocation_data` | `541-698` | none | **Gap**: the whole balance aggregation needs `_get_consumed_leaves`, the resource calendar intervals and accrual plans. Its closest-expiration decision is ported separately. |
| `_get_closest_expiring_leaves_date_and_count` | `700-759` | `getClosestExpiringLeavesDateAndCount` | **Ported** for the date selection and sum: expiration, carry-over above its cap, carried-over days; a date with nothing expiring is skipped. Gaps: the carry-over level, its cap conversion and `_process_accrual_plans` are inputs. Evidence: `tests/work-entry-type-expiration.test.ts`. |
| `_get_carried_over_days_expiration_data` | `761-785` | none | **Gap**: depends on `_process_accrual_plans` and `_convert_from_type_request_unit`; its result is an input of the ported closest-expiration. |

### `hr.leave` work-entry-type helpers (`hr_leave.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `default_get` (work entry type selection) | `70-102` | `selectDefaultWorkEntryType` in `lib/leave-work-entry-type.ts` | **Ported** for the type selection: hourly request prefers an hourly type, else the first, none when empty. Gaps: the preceding date defaults and the domain search. Evidence: `tests/leave-work-entry-type.test.ts` (Odoo `test_get_default_work_entry_type`, three cases). |
| `_compute_time_rule_time_range` | `272-281` | `computeTimeRuleTimeRange`, `floatToTime`, `formatTimeOfDay` in `lib/leave-time.ts` | **Ported**: the `HH:MM → HH:MM` label for trimmed or output leaves. `float_toTime` is `odoo/tools/date_utils.py:77-90`. Evidence: `tests/leave-time.test.ts`. |
| `_compute_allowed_work_entry_type_ids` | `297-310` | `computeAllowedWorkEntryTypeIds` | **Ported**: managers see every type, others the selectable ones; the company country's types when any exist, else the generic ones. Gaps: the searches and the default order. Evidence: `tests/leave-work-entry-type.test.ts` (Odoo `test_unselectable_type_hidden_from_allowed_for_non_manager`). |
| `_onchange_work_entry_type_id` | `836-851` | `selectValidWorkEntryType` in `lib/work-entry-type-allocation.ts` | **Ported** for the replacement: keep a valid current type, else prefer one requiring an allocation, else the first valid one. Gaps: the onchange trigger and assignments. Evidence: `tests/work-entry-type-allocation.test.ts`. |

### `resource.calendar.leaves` public/private predicates

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| public versus private leave (`resource_id` empty or not) | `resource/models/resource_calendar.py:587-590`, `:604-611`; `hr_holidays/models/resource_calendar_leaves.py:63-73` | `isPublicLeave`, `isPrivateLeave` in `lib/resource-leave.ts` | **Ported** as predicates: a public (global) leave has no resource; a private one belongs to a resource. Evidence: `tests/work-entry-type-checks.test.ts`. |

## Intentional differences

| Difference | Status |
| --- | --- |
| Odoo returns the employee id from `requested_display_name`; the port returns a boolean. | Intentional; the only use is a truthiness test. |
| Odoo mutates the values dict in `_load_records_write`; the port returns a copy. | Intentional. |
| `float_to_time` returns a Python `time` and raises `ValueError`; the port returns `{hour, minute}` and throws `RangeError`. `time.max` is `{23, 59}` because only `%H:%M` is read. | Intentional. |
| Odoo uses naive datetimes and recordsets; the port uses `Date` instants, ids and plain rows, and camelCase value objects. | Intentional; the caller does the ORM mapping. |
| `_resolve_output_intervals` receives the already-resolved intervals instead of calling `super()`. | Intentional boundary. |
| `_apply_allocation_credits` returns credits and logs as arrays; the allocation DML is not ported. | Intentional; documented as partial above. |
| The `%g` display formatting is implemented for the documented Python rules and tested for typical values and one exponential case. | Unknown for extreme magnitudes; no differential run. |

## Verified versus unknown

**Verified** by `packages/addon-hr-holidays/tests/` (127 tests across 10
files): the field defaults and negative cap; the five constraints and the
`requires_allocation` load helper; public and private leave predicates;
valid-allocation filtering and selection; the operator table, allocation-day
sums, grouped counts, leaves extraction and sequence paging; accrual and
future allocation predicates; closest-expiration selection; base output
resolution and merging, and output leave values in UTC, Brussels
winter/summer and Tokyo;
allocation credit planning and expiration sorting; `float_to_time` and the time
range label; allowed work entry types and the default type selection. Expected
values are transcribed from the Odoo source; the cases naming Odoo tests
follow those tests. No differential run against a live Odoo is included.

**Unknown**: no live-Odoo differential; `Intl` timezone data against
`zoneinfo` for historical dates; exact Python `%g` parity outside the tested
magnitudes; Odoo context key-presence semantics when a key is present but
unset; translations; every ORM search, read group and DML listed as a gap or
out of scope above.