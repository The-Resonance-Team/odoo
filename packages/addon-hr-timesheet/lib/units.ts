// Pure ports of the hr_timesheet unit and total helpers.
// Source: odoo-old/addons/hr_timesheet/models/account_analytic_line.py
// (pinned 67611077d3ee)
//   _split_amount_fname          :485-488
//   _is_timesheet_encode_uom_day :490-492
//   _is_updatable_timesheet      :494-495
//   _convert_hours_to_days       :498-501
//   _get_timesheet_time_day      :503-504
//   _hourly_cost                 :506-508
//   _default_user                :516-517
// Recordsets, the ORM and translations stay in the caller: every function
// takes plain values and returns the computed value.

import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';

/**
 * Python's `round()` on a float: halves round to even, unlike `Math.round`
 * (halves away from zero). The calendar display name and the hours-to-days
 * helper round with it (account_analytic_line.py:180,501).
 */
export function pythonRound(value: number): number {
  const floor = Math.floor(value);
  const fraction = value - floor;
  if (fraction > 0.5) {
    return floor + 1;
  }
  if (fraction < 0.5) {
    return floor;
  }
  return floor % 2 === 0 ? floor : floor + 1;
}

// Python round(value, 2) as the shift by 100. The caller rounds an Odoo
// float_round result, which is already a 2-decimal double, so the shift is
// exact there; arbitrary binary ties are not reproduced (see the ledger).
function pythonRound2(value: number): number {
  return pythonRound(value * 100) / 100;
}

/**
 * `_split_amount_fname` (:485-488): a timesheet line splits its quantity, not
 * its amount, because the amount is postprocessed from the quantity. A line
 * without a project keeps the analytic base `amount` (analytic_line.py:298).
 */
export function splitAmountFname(hasProject: boolean): 'unit_amount' | 'amount' {
  return hasProject ? 'unit_amount' : 'amount';
}

/**
 * `_is_timesheet_encode_uom_day` (:490-492): whether the company encodes
 * timesheets in days. Odoo compares the company UoM recordset with
 * `uom.product_uom_day` by identity; here the caller resolves both units.
 */
export function isTimesheetEncodeUomDay(
  companyTimesheetEncodeUom: UnitOfMeasure | null,
  dayUnit: UnitOfMeasure,
): boolean {
  return companyTimesheetEncodeUom?.id === dayUnit.id;
}

/**
 * `_is_updatable_timesheet` (:494-495): the base timesheet line is
 * updatable; other modules override it.
 */
export function isUpdatableTimesheet(): boolean {
  return true;
}

export interface ConvertHoursToDaysValues {
  /** `time` / `unit_amount`, in hours. */
  readonly unitAmount: number;
  /** `uom.product_uom_hour`, resolved by the caller. */
  readonly hourUnit: UnitOfMeasure;
  /** `uom.product_uom_day`, resolved by the caller. */
  readonly dayUnit: UnitOfMeasure;
  /** The 'Product Unit' decimal precision, resolved by the caller. */
  readonly digits: number;
}

/**
 * `_convert_hours_to_days` (:498-501): convert hours to days at the product
 * UoM precision (Odoo's `_compute_quantity` rounds UP by default), then
 * Python `round(..., 2)`.
 */
export function convertHoursToDays(values: ConvertHoursToDaysValues): number {
  const days = computeQuantity(values.hourUnit, values.unitAmount, values.dayUnit, {
    digits: values.digits,
  });
  return pythonRound2(days);
}

/** `_get_timesheet_time_day` (:503-504): the line unit amount in days. */
export function getTimesheetTimeDay(values: ConvertHoursToDaysValues): number {
  return convertHoursToDays(values);
}

/**
 * `_hourly_cost` (:506-508): the employee hourly cost. Python's `or 0.0`
 * turns an unset cost, and also a stored zero, into 0.
 */
export function hourlyCost(employeeHourlyCost: number | null): number {
  return employeeHourlyCost || 0.0;
}

/**
 * `_default_user` (:516-517): the context user when set, else the
 * environment user.
 */
export function defaultUser(contextUserId: number | null, envUserId: number): number {
  return contextUserId ?? envUserId;
}
