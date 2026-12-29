import { describe, expect, test } from 'bun:test';

import {
  getSaleTimesheetBillableTypes,
  PORTAL_BILLABLE_TYPES,
  SALE_DOMAIN_BILLABLE_TYPES,
  SALE_TIMESHEET_BILLABLE_TYPES,
  selectionBillableType,
} from '../index';
import type { BillableTypeOption } from '../index';

// Odoo 20 source: odoo-old/addons/sale_timesheet/models/account_analytic_line.py
// _get_billable_types :35-43; the base list and selection sort are
// sale_project/models/account_analytic_line.py:26-43.

const base: readonly BillableTypeOption[] = [
  { sequence: 10, value: '01_revenues_fixed', label: 'Service Revenue (Fixed Price)' },
  { sequence: 200, value: '30_other_costs', label: 'Other Costs' },
];

describe('getSaleTimesheetBillableTypes (_get_billable_types, :35-43)', () => {
  test('appends the five timesheet options to the base list', () => {
    const options = getSaleTimesheetBillableTypes(base);
    expect(options.slice(0, base.length)).toEqual([...base]);
    expect(options.slice(base.length)).toEqual([...SALE_TIMESHEET_BILLABLE_TYPES]);
    expect(options.map((option) => option.value)).toContain('04_billable_time');
  });
});

describe('selectionBillableType (_selection_billable_type)', () => {
  // The base selection sorts every (sequence, value, label) triple by sequence.
  test('sorts by sequence across the base and timesheet options', () => {
    expect(selectionBillableType(base)).toEqual([
      ['01_revenues_fixed', 'Service Revenue (Fixed Price)'],
      ['02_billable_fixed', 'Timesheets (Fixed Price)'],
      ['04_billable_time', 'Timesheets (Time & Materials)'],
      ['06_billable_milestones', 'Timesheets (Milestones)'],
      ['08_billable_manual', 'Timesheets (Manual)'],
      ['09_non_billable', 'Timesheets (Non-Billable)'],
      ['30_other_costs', 'Other Costs'],
    ]);
  });
});

describe('billable type sets', () => {
  test('the portal keeps the five timesheet types', () => {
    // _timesheet_get_portal_domain: billable_type in [...]
    expect([...PORTAL_BILLABLE_TYPES].sort()).toEqual(
      SALE_TIMESHEET_BILLABLE_TYPES.map((option) => option.value).sort(),
    );
  });

  test('the sale domain keeps time and non-billable when an invoice is given', () => {
    // _timesheet_get_sale_domain: billable_type in ['04_billable_time', '09_non_billable']
    expect([...SALE_DOMAIN_BILLABLE_TYPES]).toEqual(['04_billable_time', '09_non_billable']);
  });
});
