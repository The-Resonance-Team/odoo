// Pure parts of allocation crediting in Odoo 20 hr.time.rule (hr_holidays).
// Source: odoo-old/addons/hr_holidays/models/hr_time_rule.py:122-181 and
// :230-241 (pinned 67611077d3ee). Creating, approving and writing allocations
// and logs is DML and stays in the caller.

import { type CalendarDate, compareCalendarDates } from '@odoo/addon-resource';

export interface AllocationCreditRule {
  readonly leaveCompensationRate: number;
  readonly allocationTypeId: bigint | null;
}

export interface AllocationCreditSource {
  readonly model: string;
  readonly id: bigint;
  /** The source span start, already cast to a date (`dt.date()`). */
  readonly date: CalendarDate;
}

export interface AllocationCreditRow {
  readonly employeeId: bigint;
  readonly rule: AllocationCreditRule;
  readonly hours: number;
  readonly source: AllocationCreditSource;
}

export interface AllocationCredit {
  readonly employeeId: bigint;
  readonly allocationTypeId: bigint;
  readonly days: number;
  /** The earliest source date of the (employee, allocation type) key. */
  readonly earliestSourceDate: CalendarDate;
}

export interface AllocationCreditLog {
  readonly sourceModel: string;
  readonly sourceId: bigint;
  readonly employeeId: bigint;
  readonly allocationTypeId: bigint;
  readonly days: number;
}

export interface AllocationCreditPlan {
  readonly excess: readonly AllocationCredit[];
  readonly deficit: readonly AllocationCredit[];
  readonly logs: readonly AllocationCreditLog[];
}

export interface AllocationCreditValues {
  readonly excess: Iterable<AllocationCreditRow>;
  readonly deficit: Iterable<AllocationCreditRow>;
  /**
   * `_get_hours_per_day_batch` results, keyed `${employeeId}:${sourceDate}`.
   * A missing or falsy value means 8.0 (:128-131).
   */
  readonly hoursPerDay: ReadonlyMap<string, number>;
}

/**
 * The aggregation of `_apply_allocation_credits` (:133-168): for rules with a
 * positive compensation rate and an allocation type, convert excess hours to
 * days, aggregate per employee and type, keep the earliest source date, and
 * accumulate the signed log amounts per source. Zero log amounts are dropped,
 * as Odoo drops falsy days when building log values (:230-239).
 */
interface MutableAllocationCreditLog {
  sourceModel: string;
  sourceId: bigint;
  employeeId: bigint;
  allocationTypeId: bigint;
  days: number;
}

export function planAllocationCredits(values: AllocationCreditValues): AllocationCreditPlan {
  const excess = new Map<string, { employeeId: bigint; allocationTypeId: bigint; days: number }>();
  const deficit = new Map<string, { employeeId: bigint; allocationTypeId: bigint; days: number }>();
  const earliestByKey = new Map<string, CalendarDate>();
  const logs = new Map<string, MutableAllocationCreditLog>();

  const accumulate = (
    target: typeof excess,
    rows: Iterable<AllocationCreditRow>,
    sign: 1 | -1,
  ): void => {
    for (const row of rows) {
      const { rule } = row;
      if (!(rule.leaveCompensationRate > 0) || rule.allocationTypeId == null) {
        continue;
      }
      const hoursPerDay = values.hoursPerDay.get(`${row.employeeId}:${row.source.date}`) || 8.0;
      const days = (row.hours * rule.leaveCompensationRate) / hoursPerDay;
      if (!(days > 0)) {
        continue;
      }
      const key = `${row.employeeId}:${rule.allocationTypeId}`;
      const entry = target.get(key);
      if (entry) {
        entry.days += days;
      } else {
        target.set(key, {
          employeeId: row.employeeId,
          allocationTypeId: rule.allocationTypeId,
          days,
        });
      }
      const earliest = earliestByKey.get(key);
      if (earliest === undefined || compareCalendarDates(row.source.date, earliest) < 0) {
        earliestByKey.set(key, row.source.date);
      }
      const logKey = `${row.source.model}:${row.source.id}:${key}`;
      const log = logs.get(logKey);
      if (log) {
        log.days += sign * days;
      } else {
        logs.set(logKey, {
          sourceModel: row.source.model,
          sourceId: row.source.id,
          employeeId: row.employeeId,
          allocationTypeId: rule.allocationTypeId,
          days: sign * days,
        });
      }
    }
  };

  accumulate(excess, values.excess, 1);
  accumulate(deficit, values.deficit, -1);

  const entries = (source: typeof excess): AllocationCredit[] =>
    [...source.entries()].map(([key, credit]) => ({
      ...credit,
      earliestSourceDate: earliestByKey.get(key)!,
    }));

  return {
    excess: entries(excess),
    deficit: entries(deficit),
    logs: [...logs.values()].filter((log) => log.days !== 0),
  };
}

/**
 * The allocation sort of `_apply_allocation_credits` (:181): validated
 * allocations of a key by expiration, an open-ended one last
 * (`date_to or date.max`). The deficit then deducts from the last, i.e. the
 * earliest-expiring allocation first (:209-213). Stable.
 */
export function sortAllocationsByExpiration<T extends { readonly dateTo: CalendarDate | null }>(
  allocations: Iterable<T>,
): T[] {
  return [...allocations].sort((left, right) => {
    if (left.dateTo == null && right.dateTo == null) {
      return 0;
    }
    if (left.dateTo == null) {
      return 1;
    }
    if (right.dateTo == null) {
      return -1;
    }
    return compareCalendarDates(left.dateTo, right.dateTo);
  });
}
