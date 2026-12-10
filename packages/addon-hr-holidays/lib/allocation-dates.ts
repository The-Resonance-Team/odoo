// Pure ports of Odoo 20 hr.leave.allocation date and accrual-data helpers.
// Source: odoo-old/addons/hr_holidays/models/hr_leave_allocation.py
//   _check_date_from_date_to        :165-167
//   _get_days_after_expiration      :661-670
//   _has_expiring_days             :745-754
//   _get_init_accrual_plan_values  :1295-1308
//   _onchange_accrual_plan_id      :1311-1316

import type { CalendarDate } from './date-utils';

/** Validation of an allocation validity period: start must not be after end. */
export function checkDateFromDateTo(values: {
  readonly dateFrom: CalendarDate;
  readonly dateTo?: CalendarDate | null;
}): string | null {
  if (values.dateTo && values.dateFrom > values.dateTo) {
    return 'The Start Date of the Validity Period must be anterior to the End Date.';
  }
  return null;
}

/** The accrual data of one allocation, the camelCase of the Odoo dict keys. */
export interface AccrualData {
  lastAccrual: CalendarDate | null;
  lastcall: CalendarDate | null;
  nextcall: CalendarDate | null;
  allocatedDuration: number;
  yearlyAccruedDuration: number;
  carriedOverDaysExpirationDate: CalendarDate | null;
  previousCarryoverAllocatedDuration: number;
  /** null until the consumed leaves are fetched by the caller. */
  leavesTaken: number | null;
}

/** _has_expiring_days: carried-over time still expires on or after nextcall. */
export function hasExpiringDays(
  data: Pick<AccrualData, 'nextcall' | 'carriedOverDaysExpirationDate'>,
): boolean {
  return (
    data.nextcall !== null &&
    data.carriedOverDaysExpirationDate !== null &&
    data.nextcall <= data.carriedOverDaysExpirationDate
  );
}

/**
 * _get_days_after_expiration: allocated duration once the carried-over time
 * not taken has expired, never below the leaves taken.
 */
export function getDaysAfterExpiration(
  data: Pick<
    AccrualData,
    'allocatedDuration' | 'previousCarryoverAllocatedDuration' | 'leavesTaken'
  > & { readonly leavesTaken: number },
): number {
  const expiringDays = data.previousCarryoverAllocatedDuration - data.leavesTaken;
  return Math.max(data.allocatedDuration - expiringDays, data.leavesTaken);
}

/** _get_init_accrual_plan_values: the values resetting an allocation's accrual. */
export interface InitAccrualPlanValues {
  readonly lastAccrual: null;
  readonly lastcall: null;
  readonly nextcall: null;
  readonly numberOfDays: number;
  readonly yearlyAccruedDays: number;
  readonly carriedOverDaysExpirationDate: null;
  readonly previousCarryoverNumberOfDays: number;
}

export function getInitAccrualPlanValues(): InitAccrualPlanValues {
  return {
    lastAccrual: null,
    lastcall: null,
    nextcall: null,
    numberOfDays: 0.0,
    yearlyAccruedDays: 0,
    carriedOverDaysExpirationDate: null,
    previousCarryoverNumberOfDays: 0,
  };
}

/** _onchange_accrual_plan_id: a plan resets the duration, else the default 1. */
export function computeAccrualPlanOnchange(values: {
  readonly hasAccrualPlan: boolean;
  readonly numberOfDaysDisplay: number;
  readonly numberOfDays: number;
}): number {
  if (values.hasAccrualPlan) return 0.0;
  return values.numberOfDaysDisplay ? values.numberOfDays : 1.0;
}
