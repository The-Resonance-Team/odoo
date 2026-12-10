// Pure allocation decisions of Odoo 20 hr.work.entry.type (hr_holidays).
// Source: odoo-old/addons/hr_holidays/models/hr_work_entry_type.py (pinned
// 67611077d3ee). The `_read_group`/`search` domains are the caller's; these
// functions decide over the rows they return.

import type { CalendarDate } from '@odoo/addon-resource';

import { localDateTime } from './local-datetime';

export interface AllocationBalance {
  readonly accrualPlanId: bigint | null;
  readonly maxLeaves: number;
  readonly virtualRemainingLeaves: number;
}

export interface WorkEntryTypeAllocationValues {
  readonly id: bigint;
  readonly requiresAllocation: boolean;
  readonly allowsNegative: boolean;
  readonly maxAllowedNegative: number;
  /**
   * The validated allocations of the employee covering the requested period,
   * grouped by type: the caller applies the domain of (:234-246).
   */
  readonly allocations: readonly AllocationBalance[];
}

/** The negative cap, `allowed_excess` (:251). */
export function allowedExcess(type: {
  readonly allowsNegative: boolean;
  readonly maxAllowedNegative: number;
}): number {
  return type.allowsNegative ? type.maxAllowedNegative : 0;
}

/**
 * One allocation is usable when it is an accrual plan, or has allocated time
 * and a balance above the negative cap (:252-255). The comparison is strict:
 * a balance exactly at the cap is not usable.
 */
export function hasUsableAllocation(allocation: AllocationBalance, allowed: number): boolean {
  return (
    allocation.accrualPlanId != null ||
    (allocation.maxLeaves > 0 && allocation.virtualRemainingLeaves > -allowed)
  );
}

/**
 * `get_work_entry_types_with_valid_allocations` (:222-260): types not
 * requiring an allocation always pass; the others need one usable allocation.
 * Order is kept.
 */
export function getWorkEntryTypesWithValidAllocations(
  types: Iterable<WorkEntryTypeAllocationValues>,
): WorkEntryTypeAllocationValues[] {
  return [...types].filter((type) => {
    if (!type.requiresAllocation) {
      return true;
    }
    const allowed = allowedExcess(type);
    return type.allocations.some((allocation) => hasUsableAllocation(allocation, allowed));
  });
}

export interface SelectValidWorkEntryTypeValues {
  readonly currentId: bigint | null;
  readonly allowedTypes: readonly WorkEntryTypeAllocationValues[];
}

/**
 * `_onchange_work_entry_type_id` (hr_leave.py:836-851): keep the current type
 * when it is still valid, else prefer a type requiring an allocation and fall
 * back to the first valid one.
 */
export function selectValidWorkEntryType(values: SelectValidWorkEntryTypeValues): bigint | null {
  const valid = getWorkEntryTypesWithValidAllocations(values.allowedTypes);
  if (values.currentId != null && valid.some((type) => type.id === values.currentId)) {
    return values.currentId;
  }
  const selected = valid.find((type) => type.requiresAllocation) ?? valid[0];
  return selected?.id ?? null;
}

export interface ValidAllocationContext {
  readonly defaultDateFrom?: Date | null;
  readonly defaultDateTo?: Date | null;
  readonly tz?: string | null;
  readonly defaultEmployeeId?: bigint | null;
  readonly employeeId?: bigint | null;
}

export interface ValidAllocationScope {
  readonly dateFrom: CalendarDate;
  readonly dateTo: CalendarDate;
  readonly employeeId: bigint | null;
}

function contextDate(
  instant: Date | null | undefined,
  timeZone: string | null | undefined,
  today: CalendarDate,
): CalendarDate {
  return instant ? localDateTime(instant, timeZone).date : today;
}

/**
 * `_search_valid` (:128-163): the employee is the context's, else the user's;
 * the period is the context datetimes cast to dates in the user's timezone
 * when the three keys are present, else the current year.
 */
export function computeValidAllocationScope(values: {
  readonly context: ValidAllocationContext;
  readonly today: CalendarDate;
  readonly userTimeZone?: string | null;
  readonly userEmployeeId: bigint | null;
}): ValidAllocationScope {
  const { context } = values;
  const hasPeriodContext =
    'defaultDateFrom' in context && 'defaultDateTo' in context && 'tz' in context;
  let dateFrom: CalendarDate;
  let dateTo: CalendarDate;
  if (hasPeriodContext) {
    const timeZone = context.tz ?? values.userTimeZone;
    dateFrom = contextDate(context.defaultDateFrom, timeZone, values.today);
    dateTo = contextDate(context.defaultDateTo, timeZone, values.today);
  } else {
    const year = values.today.slice(0, 4);
    dateFrom = `${year}-01-01`;
    dateTo = `${year}-12-31`;
  }
  const employeeId = context.defaultEmployeeId || context.employeeId || values.userEmployeeId;
  return { dateFrom, dateTo, employeeId };
}
