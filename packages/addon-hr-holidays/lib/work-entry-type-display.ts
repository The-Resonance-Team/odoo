// Pure display name of Odoo 20 hr.work.entry.type (hr_holidays).
// Source: odoo-old/addons/hr_holidays/models/hr_work_entry_type.py:390-425
// (pinned 67611077d3ee). Context, companies and translations are values here;
// the English message is returned and translation stays with the caller.

import { roundCurrency } from '@odoo/pkg-currency';

import type { UnitOfMeasure } from './work-entry-type-fields';

export interface DisplayNameContext {
  readonly workEntryTypeDisplayName?: boolean;
  readonly employeeId?: bigint | null;
}

/**
 * `requested_display_name` (:390-392): the balance is shown only when the
 * context asks for it and an employee is selected. Odoo returns the employee
 * id (a truthy value); the port normalizes it to a boolean.
 */
export function requestedDisplayName(context: DisplayNameContext): boolean {
  return (context.workEntryTypeDisplayName ?? true) && context.employeeId != null;
}

export interface WorkEntryTypeDisplayNameValues {
  readonly name: string;
  readonly countryName?: string | null;
  /** `env.companies` country ids, one entry per company (empty when no company). */
  readonly companyCountryIds: readonly (bigint | null)[];
  readonly requested: boolean;
  readonly timeOffSelectable: boolean;
  readonly requiresAllocation: boolean;
  readonly virtualRemainingLeaves: number;
  readonly maxLeaves: number;
  readonly isPopover: boolean;
  readonly unitOfMeasure: UnitOfMeasure;
}

/** Python `'%g'` of a float: 6 significant digits, trailing zeros stripped. */
function formatG(value: number, precision = 6): string {
  if (value === 0) {
    return '0';
  }
  const exponent = Math.floor(Math.log10(Math.abs(value)));
  if (exponent < -4 || exponent >= precision) {
    const [mantissa, exp] = value.toExponential(precision - 1).split('e');
    const trimmed = mantissa.includes('.')
      ? mantissa.replace(/0+$/, '').replace(/\.$/, '')
      : mantissa;
    const expValue = Number(exp);
    const sign = expValue < 0 ? '-' : '+';
    return `${trimmed}e${sign}${String(Math.abs(expValue)).padStart(2, '0')}`;
  }
  const decimals = Math.max(0, precision - 1 - exponent);
  const fixed = value.toFixed(decimals);
  return fixed.includes('.') ? fixed.replace(/0+$/, '').replace(/\.$/, '') : fixed;
}

/**
 * `_compute_display_name` (:393-424): the type name with its country (or
 * "Generic"), plus the remaining balance when the context requests it and the
 * type is selectable and requires an allocation. Amounts are rounded to 2
 * digits as Odoo does with float_round.
 */
export function computeWorkEntryTypeDisplayName(values: WorkEntryTypeDisplayNameValues): string {
  const country = values.countryName || 'Generic';
  const distinctCountries = new Set(
    values.companyCountryIds.filter((id): id is bigint => id != null),
  );
  const displayCountryName = !(values.companyCountryIds.length > 0 && distinctCountries.size === 1);
  if (!values.requested) {
    return displayCountryName ? `${values.name} (${country})` : values.name;
  }
  let name = values.name;
  if (values.timeOffSelectable && values.requiresAllocation) {
    const remaining = roundCurrency(values.virtualRemainingLeaves, 0.01) || 0;
    const maximum = roundCurrency(values.maxLeaves, 0.01) || 0;
    const isHour = values.unitOfMeasure === 'hour';
    if (values.isPopover && isHour) {
      name = `${values.name} (${formatG(remaining)} hours left)`;
    } else if (values.isPopover) {
      name = `${values.name} (${formatG(remaining)} days left)`;
    } else if (isHour) {
      name = `${values.name} (${formatG(remaining)} remaining out of ${formatG(maximum)} hours)`;
    } else {
      name = `${values.name} (${formatG(remaining)} remaining out of ${formatG(maximum)} days)`;
    }
  }
  return displayCountryName ? `${name} (${country})` : name;
}
