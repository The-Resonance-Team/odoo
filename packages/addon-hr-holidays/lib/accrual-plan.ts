// Pure ports of Odoo 20 hr.leave.accrual.plan computes.
// Recordsets, ORM context and searches stay in the caller.
// Source: odoo-old/addons/hr_holidays/models/hr_leave_accrual_plan.py
//   _compute_show_transition_mode    :83-87
//   _compute_level_count            :90-98
//   _compute_employee_count         :101-109
//   _compute_is_based_on_worked_time:112-115
//   _compute_carryover_day          :118-121

import { addYears, type CalendarDate, daysInMonth, setYear } from './date-utils';

/** _compute_show_transition_mode: only a plan with several levels has a transition. */
export function computeShowTransitionMode(values: { readonly levelCount: number }): boolean {
  return values.levelCount > 1;
}

/** _compute_level_count: the _read_group count per plan, defaulting to 0. */
export function computeLevelCount(values: {
  readonly levelCountByPlanId: ReadonlyMap<bigint, number>;
  readonly planId: bigint;
}): number {
  return values.levelCountByPlanId.get(values.planId) ?? 0;
}

/** _compute_employee_count: distinct employees of the plan's allocations, defaulting to 0. */
export function computeEmployeeCount(values: {
  readonly employeeCountByPlanId: ReadonlyMap<bigint, number>;
  readonly planId: bigint;
}): number {
  return values.employeeCountByPlanId.get(values.planId) ?? 0;
}

/**
 * _compute_is_based_on_worked_time: a plan accruing at the start of the
 * period is never based on worked time; otherwise the current value is kept
 * (the compute is readonly=False).
 */
export function computeIsBasedOnWorkedTime(values: {
  readonly accruedGainTime: 'start' | 'end';
  readonly isBasedOnWorkedTime: boolean;
}): boolean {
  return values.accruedGainTime === 'start' ? false : values.isBasedOnWorkedTime;
}

/**
 * _compute_carryover_day: clamp the carry-over day to the month length.
 * 2020 is a leap year, so February has 29 days, as in Odoo's
 * monthrange(2020, month).
 */
export function computeCarryoverDay(values: {
  readonly carryoverMonth: string;
  readonly carryoverDay: string;
}): string {
  return String(
    Math.min(daysInMonth(2020, Number(values.carryoverMonth)), Number(values.carryoverDay)),
  );
}

/** The carry-over reference date fields the next-carryover-date port reads. */
export interface CarryoverPlanValues {
  readonly carryoverDate: 'year_start' | 'allocation' | 'other';
  readonly carryoverMonth: string;
  readonly carryoverDay: string;
}

/**
 * _get_next_carryover_date (hr_leave_allocation.py:430-453): the next
 * carry-over date of the plan from date_from, optionally excluding date_from
 * itself. With carryover_date 'allocation', the reference is the allocation's
 * own date_from, moved to the reference year.
 */
export function getNextCarryoverDate(values: {
  readonly allocationDateFrom: CalendarDate;
  readonly referenceDate: CalendarDate;
  readonly dateFromIncluded?: boolean;
  readonly plan: CarryoverPlanValues;
}): CalendarDate {
  const { allocationDateFrom, referenceDate, plan } = values;
  const included = values.dateFromIncluded ?? true;
  const year = Number(referenceDate.slice(0, 4));
  let carryoverDate: CalendarDate;
  if (plan.carryoverDate === 'year_start') {
    carryoverDate = `${String(year).padStart(4, '0')}-01-01`;
  } else if (plan.carryoverDate === 'allocation') {
    carryoverDate = setYear(allocationDateFrom, year);
  } else {
    const month = Number(plan.carryoverMonth);
    const day = Math.min(daysInMonth(year, month), Number(plan.carryoverDay));
    carryoverDate = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  if (referenceDate > carryoverDate || (!included && carryoverDate === referenceDate)) {
    carryoverDate = addYears(carryoverDate, 1);
  }
  return carryoverDate;
}
