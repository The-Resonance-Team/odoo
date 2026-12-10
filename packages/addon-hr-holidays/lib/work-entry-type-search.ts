// Pure search and count helpers of Odoo 20 hr.work.entry.type (hr_holidays).
// Source: odoo-old/addons/hr_holidays/models/hr_work_entry_type.py (pinned
// 67611077d3ee). The ORM search itself, its domain and the context are the
// caller's; these functions decide over the rows they return.

/** `PY_OPERATORS` (:19-27), the operators the search methods understand. */
export type SearchOperator = '>' | '<' | '>=' | '<=' | '=' | '!=' | 'in';

/**
 * Apply one `PY_OPERATORS` entry. `in` takes a container of values, the
 * others a single number. Returns undefined where Odoo returns
 * NotImplemented (an unknown operator).
 */
export function matchesSearchValue(
  left: number,
  operator: SearchOperator | string,
  right: number | readonly number[],
): boolean | undefined {
  switch (operator) {
    case '>':
      return left > (right as number);
    case '<':
      return left < (right as number);
    case '>=':
      return left >= (right as number);
    case '<=':
      return left <= (right as number);
    case '=':
      return left === (right as number);
    case '!=':
      return left !== (right as number);
    case 'in':
      return (right as readonly number[]).includes(left);
    default:
      return undefined;
  }
}

export interface AllocationDaysRow {
  readonly workEntryTypeId: bigint;
  readonly numberOfDays: number;
}

/** The `leaves[work_entry_type_id] += number_of_days` loop of `_search_max_leaves` (:289-297). */
export function sumAllocationDaysByType(
  allocations: Iterable<AllocationDaysRow>,
): Map<bigint, number> {
  const daysByType = new Map<bigint, number>();
  for (const allocation of allocations) {
    daysByType.set(
      allocation.workEntryTypeId,
      (daysByType.get(allocation.workEntryTypeId) ?? 0) + allocation.numberOfDays,
    );
  }
  return daysByType;
}

/**
 * The decision part of `_search_max_leaves` (:282-299): the types whose summed
 * allocation days match. Odoo casts the value with `float(value)` unless the
 * operator is `in`; undefined means NotImplemented.
 */
export function filterWorkEntryTypeIdsByMaxLeaves(
  daysByType: ReadonlyMap<bigint, number>,
  operator: SearchOperator | string,
  value: number | readonly number[],
): bigint[] | undefined {
  const matched: bigint[] = [];
  for (const [workEntryTypeId, days] of daysByType) {
    const matches = matchesSearchValue(days, operator, value);
    if (matches === undefined) {
      return undefined;
    }
    if (matches) {
      matched.push(workEntryTypeId);
    }
  }
  return matched;
}

export interface VirtualRemainingLeavesType {
  readonly requiresAllocation: boolean;
  readonly virtualRemainingLeaves: number;
}

/**
 * `is_valid` of `_search_virtual_remaining_leaves` (:301-310): a type not
 * requiring an allocation always matches, the others compare their balance.
 */
export function isValidForVirtualRemainingLeaves(
  type: VirtualRemainingLeavesType,
  operator: SearchOperator | string,
  value: number | readonly number[],
): boolean | undefined {
  if (!type.requiresAllocation) {
    return true;
  }
  return matchesSearchValue(type.virtualRemainingLeaves, operator, value);
}

export interface WorkEntryTypeCountRow {
  readonly workEntryTypeId: bigint;
  readonly count: number;
}

/** A `_read_group(..., ['work_entry_type_id'], ['__count'])` result as a lookup. */
export function countByWorkEntryType(rows: Iterable<WorkEntryTypeCountRow>): Map<bigint, number> {
  return new Map([...rows].map((row) => [row.workEntryTypeId, row.count]));
}

/** `grouped_dict.get(record.id, 0)` (:340-342, :358-360). */
export function countForWorkEntryType(
  counts: ReadonlyMap<bigint, number>,
  workEntryTypeId: bigint,
): number {
  return counts.get(workEntryTypeId) ?? 0;
}

/** `_compute_is_used` (:362-366): either a request or an allocation exists. */
export function computeIsUsed(leavesCount: number, allocationsCount: number): boolean {
  return Boolean(leavesCount || allocationsCount);
}

export interface WorkEntryTypeBalanceData {
  readonly workEntryTypeId: bigint;
  readonly maxLeaves: number;
  readonly leavesTaken: number;
  readonly virtualRemainingLeaves: number;
}

export interface WorkEntryTypeBalance {
  readonly maxLeaves: number;
  readonly leavesTaken: number;
  readonly virtualRemainingLeaves: number;
}

/**
 * `_compute_leaves` (:312-324): take the first row of the type from the
 * allocation data, defaulting every amount to 0.
 */
export function computeLeavesForType(
  dataDays: Iterable<WorkEntryTypeBalanceData>,
  workEntryTypeId: bigint,
): WorkEntryTypeBalance {
  const row = [...dataDays].find((item) => item.workEntryTypeId === workEntryTypeId);
  return {
    maxLeaves: row?.maxLeaves ?? 0,
    leavesTaken: row?.leavesTaken ?? 0,
    virtualRemainingLeaves: row?.virtualRemainingLeaves ?? 0,
  };
}

/**
 * The pure part of `_search` (:431-445) with `_model_sorting_key` (:33-36):
 * stable sort by sequence, then offset and limit. Odoo only does this for the
 * default order when an employee is in the context; that decision is the
 * caller's.
 */
export function pageSortedBySequence<T extends { readonly sequence: number }>(
  types: readonly T[],
  offset = 0,
  limit: number | null = null,
): T[] {
  const sorted = [...types].sort((left, right) => left.sequence - right.sequence);
  return sorted.slice(offset, limit ? offset + limit : undefined);
}
