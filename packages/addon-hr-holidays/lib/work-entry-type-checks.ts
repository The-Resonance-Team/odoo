// Pure checks of Odoo 20 hr.work.entry.type (hr_holidays).
// Source: odoo-old/addons/hr_holidays/models/hr_work_entry_type.py (pinned
// 67611077d3ee). Recordsets, the ORM, context and translations stay in the
// caller: each function returns the message Odoo would raise, or null.

import { type CalendarDate, compareCalendarDates } from '@odoo/addon-resource';

import type { CountAs } from './work-entry-type-fields';

export const ALLOW_REQUEST_ON_TOP_ERROR =
  "You cannot allow requests on top of leaves of type 'Absence'.";

export interface AllowRequestOnTopValues {
  readonly countAs: CountAs;
  readonly allowRequestOnTop: boolean;
}

/** `_check_allow_request_on_top` (:165-170): absences cannot be requested on top. */
export function checkAllowRequestOnTop(values: AllowRequestOnTopValues): string | null {
  if (values.countAs === 'absence' && values.allowRequestOnTop) {
    return ALLOW_REQUEST_ON_TOP_ERROR;
  }
  return null;
}

export const ACCRUAL_RATE_ERROR =
  "leaves of type 'Worked Time' should be always eligible for accrual rate.";

export interface EligibleForAccrualRateValues {
  readonly countAs: CountAs;
  readonly eligibleForAccrualRate: boolean;
}

/** `_check_elligible_for_accrual_rate` (:172-177): working time always counts. */
export function checkEligibleForAccrualRate(values: EligibleForAccrualRateValues): string | null {
  if (values.countAs === 'working_time' && !values.eligibleForAccrualRate) {
    return ACCRUAL_RATE_ERROR;
  }
  return null;
}

export interface DateRange {
  readonly dateFrom: CalendarDate;
  readonly dateTo: CalendarDate;
}

export const OVERLAPPING_PUBLIC_HOLIDAYS_ERROR =
  "You cannot modify the 'Public Holiday Included' setting since one or more leaves for that time type are overlapping with public holidays, meaning that the balance of those employees would be affected by this change.";

/**
 * `_check_overlapping_public_holidays` (:179-209): refuse the change when a
 * request of the type overlaps a public holiday. Odoo compares the dates of
 * naive UTC datetimes; the caller supplies those dates, the leaves of the type
 * in the current year with state validate, validate1 or confirm, and the
 * company's global leaves.
 */
export function checkOverlappingPublicHolidays(
  leaves: Iterable<DateRange>,
  publicHolidays: Iterable<DateRange>,
): string | null {
  const holidays = [...publicHolidays];
  for (const leave of leaves) {
    for (const holiday of holidays) {
      if (
        compareCalendarDates(leave.dateFrom, holiday.dateTo) <= 0 &&
        compareCalendarDates(leave.dateTo, holiday.dateFrom) >= 0
      ) {
        return OVERLAPPING_PUBLIC_HOLIDAYS_ERROR;
      }
    }
  }
  return null;
}

export const COUNT_DAYS_AS_ERROR =
  "You cannot modify the 'Duration Count' setting because one or more leaves have already been taken for this time type. Changing it now would affect existing employee balances.";

/** `_check_leaves_for_count_days_as` (:211-220): the count is 0 when no request exists. */
export function checkLeavesForCountDaysAs(leaveCount: number): string | null {
  return leaveCount > 0 ? COUNT_DAYS_AS_ERROR : null;
}

export const ALLOCATION_REQUIREMENT_ERROR =
  'The allocation requirement of a time type cannot be changed once leaves of that type have been taken. You should create a new time type instead.';

export interface AllocationRequirementEditValues {
  readonly installMode: boolean;
  readonly leaveCount: number;
}

/** `check_allocation_requirement_edit_validity` (:276-280). */
export function checkAllocationRequirementEditValidity(
  values: AllocationRequirementEditValues,
): string | null {
  if (!values.installMode && values.leaveCount > 0) {
    return ALLOCATION_REQUIREMENT_ERROR;
  }
  return null;
}

/**
 * `_load_records_write` (:271-274): the requires_allocation value is dropped
 * when it does not change, so a module update does not trip the constraint.
 * Odoo mutates `values`; the port returns a copy without the key.
 */
export function dropUnchangedRequiresAllocation(
  values: Record<string, unknown> & { requiresAllocation?: boolean },
  currentRequiresAllocation: boolean,
): Record<string, unknown> {
  if (
    values.requiresAllocation === undefined ||
    values.requiresAllocation !== currentRequiresAllocation
  ) {
    return values;
  }
  const { requiresAllocation: _unchanged, ...rest } = values;
  return rest;
}
