// Pure ports of the sale_timesheet billable type declarations.
// Source: odoo-old/addons/sale_timesheet/models/account_analytic_line.py
// (pinned 67611077d3ee)
//   _get_billable_types :35-43
// The base list and the selection sort live in sale_project
// (models/account_analytic_line.py:26-43); the caller passes the base list.

export interface BillableTypeOption {
  /** Declaration order in the selection; lower comes first. */
  readonly sequence: number;
  readonly value: string;
  readonly label: string;
}

/**
 * The sale_timesheet additions to the billable types, with Odoo's sequence
 * numbers. The numeric prefix of a value has no effect on the order: the
 * sequence does (sale_project/models/account_analytic_line.py:26-34).
 */
export const SALE_TIMESHEET_BILLABLE_TYPES: readonly BillableTypeOption[] = [
  { sequence: 100, value: '02_billable_fixed', label: 'Timesheets (Fixed Price)' },
  { sequence: 110, value: '04_billable_time', label: 'Timesheets (Time & Materials)' },
  { sequence: 120, value: '06_billable_milestones', label: 'Timesheets (Milestones)' },
  { sequence: 130, value: '08_billable_manual', label: 'Timesheets (Manual)' },
  { sequence: 140, value: '09_non_billable', label: 'Timesheets (Non-Billable)' },
];

/** `_get_billable_types`: the base options plus the sale_timesheet ones. */
export function getSaleTimesheetBillableTypes(
  base: readonly BillableTypeOption[],
): BillableTypeOption[] {
  return [...base, ...SALE_TIMESHEET_BILLABLE_TYPES];
}

/** `_selection_billable_type`: sorted by sequence, as (value, label) pairs. */
export function selectionBillableType(
  base: readonly BillableTypeOption[],
): readonly (readonly [string, string])[] {
  return [...getSaleTimesheetBillableTypes(base)]
    .sort((left, right) => left.sequence - right.sequence)
    .map((option) => [option.value, option.label] as const);
}

/** The values the timesheet portal shows (account_analytic_line.py:174-181). */
export const PORTAL_BILLABLE_TYPES: readonly string[] = [
  '04_billable_time',
  '09_non_billable',
  '02_billable_fixed',
  '08_billable_manual',
  '06_billable_milestones',
];

/** The values `_timesheet_get_sale_domain` keeps for an invoiced timesheet. */
export const SALE_DOMAIN_BILLABLE_TYPES: readonly string[] = [
  '04_billable_time',
  '09_non_billable',
];
