// Pure expiration predicates of Odoo 20 hr.work.entry.type (hr_holidays).
// Source: odoo-old/addons/hr_holidays/models/hr_work_entry_type.py:476-506 and
// :700-759 (pinned 67611077d3ee). The allocations are the caller's rows: the
// employee filter, the search and `_process_accrual_plans` stay outside.

import { type CalendarDate, compareCalendarDates } from '@odoo/addon-resource';

export interface AllocationPeriod {
  readonly state: string;
  readonly accrualPlanId: bigint | null;
  readonly dateFrom: CalendarDate;
  readonly dateTo: CalendarDate | null;
}

/**
 * `has_accrual_allocation` (:476-492): a validated accrual allocation that is
 * still running, i.e. open-ended or ending after today.
 */
export function hasAccrualAllocation(
  allocations: Iterable<AllocationPeriod>,
  today: CalendarDate,
): boolean {
  for (const allocation of allocations) {
    if (allocation.state !== 'validate' || allocation.accrualPlanId == null) {
      continue;
    }
    if (allocation.dateTo == null || compareCalendarDates(allocation.dateTo, today) > 0) {
      return true;
    }
  }
  return false;
}

/**
 * `has_future_allocation` (:494-506): a validated allocation starting after
 * today.
 */
export function hasFutureAllocation(
  allocations: Iterable<AllocationPeriod>,
  today: CalendarDate,
): boolean {
  for (const allocation of allocations) {
    if (allocation.state === 'validate' && compareCalendarDates(allocation.dateFrom, today) > 0) {
      return true;
    }
  }
  return false;
}

export interface ExpiringAllocationValues {
  readonly expirationDate: CalendarDate | null;
  readonly carryoverDate: CalendarDate | null;
  readonly carriedOverDaysExpirationDate: CalendarDate | null;
  /** `no_expiring_days`, from `_get_carried_over_days_expiration_data` (:761-785). */
  readonly carriedOverDaysExpiring: number;
  /** `{primary_unit}_virtual_remaining_leaves`. */
  readonly virtualRemainingLeaves: number;
  /** The carry-over cap converted to the type's unit, for a carry-over date. */
  readonly maxCarriedOverDuration: number;
}

export interface ClosestExpiring {
  readonly date: CalendarDate | null;
  readonly count: number;
}

/**
 * `_get_closest_expiring_leaves_date_and_count` (:700-759): the first date
 * something expires and how much. A date with nothing expiring is skipped.
 * The carry-over level, its cap and the carried-over data are inputs here.
 */
export function getClosestExpiringLeavesDateAndCount(
  allocations: Iterable<ExpiringAllocationValues>,
): ClosestExpiring {
  const rows = [...allocations];
  const dates = [
    ...new Set(
      rows
        .flatMap((row) => [
          row.expirationDate,
          row.carryoverDate,
          row.carriedOverDaysExpirationDate,
        ])
        .filter((day): day is CalendarDate => day != null),
    ),
  ].sort(compareCalendarDates);
  for (const closest of dates) {
    let expiring = 0;
    for (const row of rows) {
      if (row.expirationDate === closest) {
        expiring += row.virtualRemainingLeaves;
      } else if (row.carryoverDate === closest) {
        expiring += Math.max(0, row.virtualRemainingLeaves - row.maxCarriedOverDuration);
      } else if (row.carriedOverDaysExpirationDate === closest) {
        expiring += row.carriedOverDaysExpiring;
      }
    }
    if (expiring !== 0) {
      return { date: closest, count: expiring };
    }
  }
  return { date: null, count: 0 };
}
