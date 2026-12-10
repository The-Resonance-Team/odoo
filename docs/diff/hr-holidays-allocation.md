# HR holidays allocation and accrual plan core

## Scope

Odoo 20 `hr.leave.allocation` grants an employee days or hours of a time
type; an accrual allocation earns them over time from an
`hr.leave.accrual.plan`, whose `hr.leave.accrual.level` milestones define the
rate, frequency and caps. This slice ports the pure allocation computes and
checks (duration, dates, employee/company/department, state) and the pure
accrual plan and level parts.

The rewrite's storage already exists
(`packages/pkg-db/prisma/models/hr_holidays/hr_holidays.prisma`: the
`HrLeaveAllocation`, `HrLeaveAccrualPlan` and `HrLeaveAccrualLevel` tables).
Storage is not behavior. The pure behavior lives in
`packages/addon-hr-holidays`: one root entry point, `index.ts`, with `lib/`
private. Tests import only that root file and the `@odoo/addon-resource`
entry point for calendar-date helpers it reuses. The addon tier order is
declared in `.dependency-cruiser.cjs`: `addon-hr-holidays` sits in tier 3,
above `addon-hr`, `addon-mail` and `addon-resource`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/hr_holidays/models/hr_leave_allocation.py`,
`hr_leave_accrual_plan.py` and `hr_leave_accrual_plan_level.py` unless stated
otherwise).

"Ported" means the pure body is in `addon-hr-holidays` and unit-tested; it
does not mean the ORM wiring is ported. Odoo constraint methods raise; the
ports return the message (or `null`) and the caller decides.

## Method mapping

### `hr.leave.allocation` (`hr_leave_allocation.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_default_work_entry_type_id` | `36-41` | none | **Gap**: searches time types by group and allocation flags. |
| `default_get` | `44-64` | none | **Gap**: ORM defaults and time type search. |
| `_domain_work_entry_type_id`, `_domain_employee_id` | `66-80` | none | **Gap**: search domains. |
| field definitions | `82-162` | none | **Out of scope**: storage is the pkg-db schema. |
| `_check_date_from_date_to` | `165-167` | `checkDateFromDateTo` | **Ported**, verified for an end before the start (Odoo message), the same day and an open end. |
| `_check_accrual_plan_id` | `170-172` | `checkAccrualPlanId` | **Ported**, verified for a plan without a time type, a plan with one and no plan. |
| `_check_accrual_plan_work_entry_type` | `175-177` | `checkAccrualPlanWorkEntryType` | **Ported**, verified for a mismatch, a match and no plan. |
| `_compute_is_officer` | `183-184` | none | **Out of scope**: user groups. |
| `_get_employee_hours_per_day` | `186-198` | none | **Gap**: resource calendar and employee version lookup. Hours per day is an input of the ported duration and accrual functions. |
| `_get_title` | `200-214` | `getTitle` | **Ported**, verified with `test_allocations.py:test_allocation_request_day` ("Custom Time Off Test (10.0 day(s))"), rounding, the hour branch and the generic request. |
| `_onchange_name` | `217-221` | none | **Gap**: the `is_name_custom` form flag is not in this slice. |
| `_compute_description` | `224-226` | `computeDescription` | **Ported**, verified for a custom name kept and the title assigned otherwise. |
| `_compute_description_validity` | `230-254` | `computeDescriptionValidity` | **Ported**, verified with `test_allocations.py:test_allocation_request_with_date_from` structure: both bounds and "No Limit". Odoo's `format_date` locale is a caller-supplied formatter, ISO by default. |
| `_compute_leaves`, `_set_leaves_from_consumption_data` | `257-276` | none | **Out of scope**: the time off consumption service. |
| `_compute_number_of_days_display` | `279-281` | `inverseNumberOfDaysDisplay` | **Ported** (the compute and its inverse both assign `number_of_days`). |
| `_compute_number_of_hours` | `284-288` | `computeNumberOfHours` | **Ported**, verified with `test_allocation_hours_recompute_on_schedule_change` (7 days at 8h = 56h, then 8 days at 7h) and an employee-less allocation left at 0. |
| `_compute_duration_display` | `291-297` | `computeDurationDisplay` | **Ported**, verified for hours, days, `%g` significant digits and rounding to 0. |
| `_compute_can_approve`, `_compute_can_validate`, `_compute_can_refuse` | `301-315` | `checkApprovalUpdate` | **Ported** as the shared decision: the three computes only call `_check_approval_update` with `raise_if_not_possible=False`. |
| `_compute_department_id` | `318-320` | `computeDepartmentId` | **Ported**, verified for an employee department and an empty one. |
| `_compute_manager_id` | `323-325` | `computeManagerId` | **Ported**, verified for a parent employee and none. |
| `_compute_allowed_work_entry_type_ids` | `328-336` | none | **Gap**: time type search over the company country. |
| `_compute_work_entry_type_id` | `339-348` | `computeWorkEntryTypeId` | **Ported**, verified for an existing type, the default fallback and the accrual plan forcing its type. The default search is the caller's. |
| `_onchange_work_entry_type_id` | `351-354` | `computeWorkEntryTypeOnchange` | **Ported**, verified for a mismatching type clearing the plan and a matching one keeping it. |
| `_inverse_number_of_days_display` | `356-358` | `inverseNumberOfDaysDisplay` | **Ported**. |
| `_inverse_number_of_hours` | `361-364` | `inverseNumberOfHours` | **Ported**, verified with `test_allocation_hours_0_hour_calendar` (16h on a 0h calendar is 0 days, then 2 days on 8h). |
| `_check_negative_allocation` | `367-404` | `checkNegativeAllocation` | **Ported** as the decision, verified with `test_negative_allocation_open_end_overlap_limit`: the overlapping aggregate is an input and the domain/`_read_group` stay in the caller. The `time_rule_deduction` context skip is the caller's. |
| `_get_request_unit` | `407-418` | `getRequestUnit` | **Ported**, verified for a plan type, a time type unit and the day default (`test_different_granularity`). |
| `_compute_type_request_unit` | `421-423` | `getRequestUnit` | **Ported** getter; the compute wrapper is the ORM. |
| `_compute_hide_accrual_plan_id` | `426-428` | none | **Gap**: accrual plan search. |
| `_get_next_carryover_date` | `430-453` | `getNextCarryoverDate` | **Ported**, verified for year start, allocation date, custom date with day clamping, inclusion/exclusion and February 29 clamping. Odoo cases: `test_unused_accrual_lost`, `test_accrual_carryover_at_allocation`, `test_accrual_carryover_at_other`. |
| `_convert_to_type_request_unit` | `455-465` | `convertToTypeRequestUnit` | **Ported**, verified through the duration tests. |
| `_convert_from_type_request_unit` | `467-477` | `convertFromTypeRequestUnit` | **Ported**, verified through the duration tests. |
| `_convert_duration` | `479-497` | `convertDuration` | **Ported**, verified for day/half-day to hour, hour to day/half-day, a zero-hour schedule and same units. |
| `_add_days_to_allocation` | `499-529` | `addDaysToAllocation` | **Ported**, verified for a plain gain, the yearly cap (`test_yearly_cap`), the balance cap (`test_check_max_value`) and the balance cap counting taken leaves. The work-entry prorata is an input (see the gap below). |
| `_get_current_accrual_plan_levels` | `531-564` | `getCurrentAccrualPlanLevels` | **Ported**, verified with `test_accrual_transition_immediately` per date: before the first level, in effect, both levels on a transition, after `date_to`. |
| `_get_current_accrual_plan_level_idx` | `566-574` | `getCurrentAccrualPlanLevelIdx` | **Ported**, verified on a transition (the starting level). |
| `_get_current_accrual_plan_level_idx_for_accrual` | `576-593` | `getCurrentAccrualPlanLevelIdxForAccrual` | **Ported**, verified on and off a transition for both `accrued_gain_time` values. |
| `_get_accrual_plan_level_work_entry_prorata` | `595-638` | none | **Gap**: employee version timezone, resource calendars, work days and leave days batches. The prorata it returns is an input of `computePeriodAddedDuration` and `addDaysToAllocation`. |
| `_get_period_added_duration` | `640-658` | `computePeriodAddedDuration` | **Ported**, verified with `test_period_prorata` arithmetic (122 accrued days of a 184 day period), full periods, worked-time plans and hour conversion. |
| `_get_days_after_expiration` | `661-670` | `getDaysAfterExpiration` | **Ported**, verified with and without remaining carried days. |
| `_process_carryover_date` | `672-697` | `processCarryoverDate` | **Ported**, verified with `test_unused_accrual_lost`, `test_unused_accrual_carried_over_2` and `test_unused_accrual_carried_over_limit` cases: lost, not carry-over, kept, limited, and validity expiration in days and months. |
| `_process_accrual_start` | `699-719` | none | **Out of scope**: accrual cron loop. |
| `_process_accrual_end` | `721-743` | none | **Out of scope**: accrual cron loop. |
| `_has_expiring_days` | `745-754` | `hasExpiringDays` | **Ported**, verified for on/before/after the expiration date and the null cases. |
| `_init_accrual_calls` | `756-780` | `initAccrualCalls` | **Ported**, verified with `test_frequency_weekly` (date_from 2021-09-03, weekly level, carry-over at allocation), the start-of-period branch, the carry-over minimum and the multi-level transition minimum. |
| `_get_lvls_boundaries` | `782-801` | `computeLvlsBoundaries` | **Ported**, verified with `test_accrual_transition_immediately` (2017-12-06 and 2017-12-15) and `test_accrual_transition_after_period` (second level moved to Monday 2025-07-21). |
| `_get_next_lvl_start` | `803-812` | `getNextLvlStart` | **Ported**, verified for a first and a last level. |
| `_process_accrual_plans` | `814-915` | none | **Out of scope**: the accrual cron loop, its simulation and the leaves service. |
| `_get_accrual_allocation_data` | `917-938` | `getAccrualAllocationData` | **Ported**, verified for the day-to-allocation-unit conversions; `leaves_taken` stays null. |
| `_update_accrual` | `940-963` | none | **Out of scope**: writes the computed values. |
| `_get_to_update_accrual_allocations` | `966-980` | none | **Out of scope**: cron search. |
| `_get_additionnal_future_leaves_on` | `982-1018` | none | **Gap**: the decision rules are pure but the future gain needs the accrual cron simulation and the leaves service. |
| `_get_next_states_by_state` | `1020-1065` | `getNextStatesByState` | **Ported**, verified for an officer, a time off manager under the manager/both/hr validation types and a no-validation type. |
| `onchange` | `1067-1074` | none | **Out of scope**: ORM onchange. |
| `_compute_display_name` | `1077-1084` | none | **Gap**: translated display formatting. |
| `add_follower` | `1086-1088` | none | **Out of scope**: mail. |
| `create` | `1092-1118` | none | **Out of scope**: DML, subscriptions, activities and approval. |
| `write` | `1120-1163` | none | **Out of scope**: DML and the leave consumption service. |
| `_unlink_if_correct_states`, `_unlink_if_no_leaves`, `copy` | `1165-1180` | none | **Out of scope**: DML. |
| `action_approve`, `_action_validate`, `action_refuse` | `1187-1234` | none | **Out of scope**: approval writes (the reachable-state decision is ported above). |
| `_check_approval_update` | `1236-1293` | `checkApprovalUpdate` | **Ported**, verified for the superuser, the same-action error, self-approval (administrator or no-validation), and the per-target messages. User groups and the write access check are inputs. |
| `_get_init_accrual_plan_values` | `1295-1308` | `getInitAccrualPlanValues` | **Ported**, verified field by field. |
| `_onchange_accrual_plan_id` | `1311-1316` | `computeAccrualPlanOnchange` | **Ported**, verified for a selected plan, a cleared plan with and without a display duration. |
| `_onchange_process_accrual_plans` | `1319-1331` | none | **Out of scope**: accrual simulation and writes. |
| `_get_responsible_for_approval` | `1333-1355` | `getResponsibleForApproval` | **Ported**, verified for the manager, both and HR branches and their fallbacks. |
| `activity_update` | `1357-1409` | none | **Out of scope**: mail activities. |
| `_track_template_parameters`, `message_subscribe` | `1411-1429` | none | **Out of scope**: mail. |

### `hr.leave.accrual.plan` (`hr_leave_accrual_plan.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_allowed_work_entry_type_ids` | `66-80` | none | **Gap**: time type search over the company country. |
| `_compute_show_transition_mode` | `83-87` | `computeShowTransitionMode` | **Ported**, verified for one and two levels. |
| `_compute_level_count` | `90-98` | `computeLevelCount` | **Ported**: the `_read_group` count per plan is an input, defaulting to 0. |
| `_compute_employee_count` | `101-109` | `computeEmployeeCount` | **Ported**: the distinct employee count per plan is an input, defaulting to 0. |
| `_compute_is_based_on_worked_time` | `112-115` | `computeIsBasedOnWorkedTime` | **Ported**, verified for the start (forced false) and end (kept) branches. |
| `_compute_carryover_day` | `118-121` | `computeCarryoverDay` | **Ported**, verified with the 2020 leap year (February 31 becomes 29). |
| `action_open_accrual_plan_employees`, `action_create_accrual_plan_level`, `action_open_accrual_plan_level` | `123-161` | none | **Out of scope**: UI actions. |
| `_prevent_used_plan_unlink` | `164-171` | none | **Out of scope**: DML. |
| `create` | `175-179` | none | **Out of scope**: DML. |

### `hr.leave.accrual.level` (`hr_leave_accrual_plan_level.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_selection_days` | `12-13` | none | **Out of scope**: selection of the 31 day values. |
| `_check_dates` | `176-184` | `checkLevelDates` | **Ported**, verified with `test_accrual_allocation_constraint_1` (days 20 and 3) and the weekly weekday message. |
| `_check_maximum_leaves` | `187-190` | `checkMaximumLeaves` | **Ported**, verified with `test_consistency_between_cap_accrued_time_and_maximum_leave`. |
| `_compute_sequence` | `193-201` | `computeSequence` | **Ported**, verified for days, months and years. |
| `_compute_can_modify_value_type` | `204-206` | `computeCanModifyValueType` | **Ported**, verified for the first level, a later level and an empty plan. |
| `_inverse_added_value_type` | `208-211` | `inverseAddedValueType` | **Ported**, verified for the first level (writes the plan) and a later one (null). |
| `_compute_added_value_type` | `214-219` | `computeAddedValueType` | **Ported**, verified for a later level following the first and the day default. |
| `_set_day` | `221-224` | `setDay` | **Ported**, verified with the leap year 2020 and a 30 day month. |
| `_compute_first_month_day` | `227-228` | `computeFirstMonthDay` | **Ported**, verified with a clamped February day. |
| `_compute_second_month_day` | `231-232` | `computeSecondMonthDay` | **Ported**, verified with a clamped September day. |
| `_compute_yearly_day` | `235-236` | `computeYearlyDay` | **Ported**, verified with a clamped February day. |
| `_compute_maximum_leave` | `239-242` | `computeMaximumLeave` | **Ported**, verified for a capped and an uncapped level. |
| `_compute_action_with_unused_accruals` | `245-248` | `computeActionWithUnusedAccruals` | **Ported**, verified with and without carry-over. |
| `_compute_carryover_options` | `251-254` | `computeCarryoverOptions` | **Ported**, verified for lost and carried time. |
| `_compute_accrual_validity` | `257-260` | `computeAccrualValidity` | **Ported**, verified for lost and carried time. |
| `_compute_milestone_date` | `263-266` | `computeMilestoneDate` | **Ported**, verified for a zero and a positive start count. |
| `_inverse_milestone_date` | `268-271` | `inverseMilestoneDate` | **Ported**, verified for creation (resets to 0) and after. |
| `_compute_yearly_gain` | `274-297` | `computeYearlyGain` | **Ported**, verified for every frequency and both daily branches. The company calendar hours/days per week are inputs. |
| `_get_hourly_frequencies` | `299-304` | `getHourlyFrequencies` | **Ported**, verified as `['hourly']`. |
| `_get_next_date` | `306-350` | `getNextDate` | **Ported**, verified with `test_frequency_weekly`, `_bimonthly`, `_monthly`, `_biyearly` and `_yearly` expectations, plus day clamping. |
| `_get_previous_date` | `352-398` | `getPreviousDate` | **Ported**, verified for every frequency, including the weekly back-search and the bimonthly/monthly fallbacks into the previous month. |
| `_get_level_transition_date` | `400-410` | `getLevelTransitionDate` | **Ported**, verified for days, months (January 31 to February 29) and years (February 29 to February 28). |
| `action_save_new` | `412-413` | none | **Out of scope**: UI action. |
| `_get_start_date` | `415-422` | `getStartDate` | **Ported** (the `get_timedelta` switch), verified through the transition tests. |

The SQL constraints of the level (`start_count`/milestone, positive
`added_value`, carried maximum, validity, yearly cap) remain in the pkg-db
migration; this slice ports only the Python-level `_check_dates` and
`_check_maximum_leaves`.

## Verified versus unknown

**Verified** by `packages/addon-hr-holidays/tests/` (113 tests across eight
files): the listed pure cases of allocation duration and unit conversion,
description and validity, date and carr-over checks, department/manager/time
type propagation, negative-allocation, accrual-plan and allocation state
decisions, responsible-for-approval, accrual level selection and boundaries,
period gain and caps, carry-over policies and accrual initialization, and the
plan/level computes. Expected values are transcribed from the Odoo source and
the cited Odoo test cases; no differential run against a live Odoo is
included in this slice.

**Unknown**: ORM compute/store/depends wiring and recompute triggers,
multi-record recordsets, context and company-dependent values, the accrual
cron loop and its simulation, employee calendar and leave-day batches,
translation and locale date formatting, mail/chatter, approval writes, DML,
UI actions and endpoints, and the resource-calendar based work-entry prorata.

Evidence: `odoo-old/addons/hr_holidays/models/{hr_leave_allocation,
hr_leave_accrual_plan,hr_leave_accrual_plan_level}.py`,
`odoo-old/addons/hr_holidays/tests/{test_allocations,test_accrual_allocations}.py`,
the HR holidays schema in
`packages/pkg-db/prisma/models/hr_holidays/hr_holidays.prisma` and the tests
under `packages/addon-hr-holidays/tests/`.

## Intentional differences

- Odoo's empty recordset or `False` value is `null`; ids are opaque
  `bigint` values and dates are ISO `YYYY-MM-DD` strings.
- Checks return a boolean or a short message instead of raising
  `UserError`/`ValidationError`; messages are English and untranslated.
- `_read_group` and `search` results are inputs, not ORM calls.
- Hours per day, the work-entry prorata, consumed leaves and the company
  calendar hours/days per week are inputs of the pure functions instead of
  being fetched.
- `getNextCarryoverDate` takes the allocation start and the reference date
  separately, as Odoo reads `self.date_from` and its `date_from` argument.
- `computeDurationDisplay` uses a `%g` port; the dateutil month arithmetic of
  `getNextDate`/`getPreviousDate` clamps days exactly like dateutil.
