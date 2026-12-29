import { describe, expect, test } from 'bun:test';

import {
  getDeliveredQuantityByAnalyticDomain,
  getSaleLineOrConfirmedOrderDomain,
  getTaskEffectiveHoursDomain,
  getTaskPortalTimesheetDomain,
  getTimesheetDeliveredQuantityDomain,
  getTimesheetPortalDomain,
  getTimesheetSaleDomain,
  PORTAL_BILLABLE_TYPES,
} from '../index';
import type { Domain } from '../index';

// Odoo 20 source: odoo-old/addons/sale_timesheet/models/account_analytic_line.py
// _timesheet_get_portal_domain :174-185, _timesheet_get_sale_domain :187-204;
// sale_order_line.py _timesheet_compute_delivered_quantity_domain :113-119,
// _get_delivered_quantity_by_analytic_domain :121-126; project_task.py
// _get_portal_timesheet_domain :20-25, _get_domain_effective_hours :96-104.

const saleAlternative: Domain = ['|', ['so_line', '=', false], ['sale_order_state', '=', 'sale']];

describe('getSaleLineOrConfirmedOrderDomain', () => {
  test('the sale line or a confirmed order', () => {
    expect(getSaleLineOrConfirmedOrderDomain()).toEqual(saleAlternative);
  });
});

describe('getTimesheetPortalDomain (_timesheet_get_portal_domain, :174-185)', () => {
  // Odoo case: test_sale_timesheet_linked_to_draft_sol_portal
  // (test_sale_timesheet_portal.py:8-46): a timesheet linked to a draft sale line
  // is hidden, an unset sale line is shown.
  test('keeps the base domain, the billable types and the sale alternative', () => {
    expect(getTimesheetPortalDomain([['project_id', '!=', false]])).toEqual([
      '&',
      '&',
      ['project_id', '!=', false],
      ['billable_type', 'in', [...PORTAL_BILLABLE_TYPES]],
      ...saleAlternative,
    ]);
  });

  test('a single base leaf is inlined', () => {
    expect(getTimesheetPortalDomain([])).toEqual([
      '&',
      ['billable_type', 'in', [...PORTAL_BILLABLE_TYPES]],
      ...saleAlternative,
    ]);
  });
});

describe('getTimesheetSaleDomain (_timesheet_get_sale_domain, :187-204)', () => {
  test('without an invoice the order lines are selected', () => {
    expect(getTimesheetSaleDomain({ orderLineIds: [1n, 2n], invoiceIds: [] })).toEqual([
      ['so_line', 'in', [1n, 2n]],
    ]);
  });

  test('with an invoice the invoiced time and the not yet invoiced fixed price are selected', () => {
    expect(getTimesheetSaleDomain({ orderLineIds: [1n], invoiceIds: [5n] })).toEqual([
      '|',
      '&',
      ['reinvoice_move_id', 'in', [5n]],
      ['billable_type', 'in', ['04_billable_time', '09_non_billable']],
      '&',
      ['billable_type', '=', '02_billable_fixed'],
      '&',
      ['so_line', 'in', [1n]],
      ['reinvoice_move_id', '=', false],
    ]);
  });
});

describe('delivered quantity domains (:113-126)', () => {
  // Odoo cases: test_timesheet_invoice and test_timesheet_accrued_entries.
  test('project timesheets, restricted to the accrual date', () => {
    expect(getTimesheetDeliveredQuantityDomain(null)).toEqual([['project_id', '!=', false]]);
    expect(getTimesheetDeliveredQuantityDomain('2020-01-03')).toEqual([
      '&',
      ['project_id', '!=', false],
      ['date', '<=', '2020-01-03'],
    ]);
  });

  test('the analytic domain excludes timesheets', () => {
    expect(getDeliveredQuantityByAnalyticDomain([['amount', '<=', 0]])).toEqual([
      '&',
      ['amount', '<=', 0],
      ['project_id', '=', false],
    ]);
  });
});

describe('task domains (project_task.py)', () => {
  test('effective hours and the portal apply the sale alternative', () => {
    expect(getTaskEffectiveHoursDomain([['unit_amount', '>', 0]])).toEqual([
      '&',
      ['unit_amount', '>', 0],
      ...saleAlternative,
    ]);
    expect(getTaskPortalTimesheetDomain([])).toEqual(saleAlternative);
  });
});
