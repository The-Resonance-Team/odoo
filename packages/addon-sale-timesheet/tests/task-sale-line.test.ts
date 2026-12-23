import { describe, expect, test } from 'bun:test';

import {
  computeHasMultiSol,
  computeIsProjectMapEmpty,
  computeRemainingHoursSo,
  computeSaleLineFromLastSol,
  getActionViewSoIds,
  getDefaultPartnerId,
  getLastSolOfCustomerDomain,
  getNotBilledTimesheets,
  getTaskPortalReadableFields,
  isNegativeOperator,
  searchRemainingHoursSo,
} from '../index';
import type { TaskRemainingHoursInput } from '../index';

// Odoo 20 source: odoo-old/addons/sale_timesheet/models/project_task.py
// _get_default_partner_id :13-23, TASK_PORTAL_READABLE_FIELDS :47-52,
// _compute_remaining_hours_so :54-76, _search_remaining_hours_so :78-84,
// _inverse_partner_id :99-106, _compute_sale_line :108-113,
// _compute_is_project_map_empty :115-119, _compute_has_multi_sol :121-125,
// _get_last_sol_of_customer_domain :106-124, _get_timesheet :126-129,
// _get_action_view_so_ids :131-132.

const hour = { id: 1n, factor: 1 };
const day = { id: 2n, factor: 8 };

const task = (values: Partial<TaskRemainingHoursInput> = {}): TaskRemainingHoursInput => ({
  originId: 1n,
  saleLineId: 100n,
  saleOrderState: 'sale',
  saleLineRemainingHours: 2,
  timesheets: [],
  ...values,
});

describe('getDefaultPartnerId (_get_default_partner_id, :13-23)', () => {
  const base = {
    basePartnerId: null,
    hasProject: true,
    projectPricingType: 'employee_rate' as const,
    mappingSaleLineOrderPartnerIds: [5n, 6n],
  };

  test('a base partner wins', () => {
    expect(getDefaultPartnerId({ ...base, basePartnerId: 9n })).toBe(9n);
  });

  // Odoo case: test_billing_employee_rate: the task customer follows the
  // project mapping at employee rate.
  test('an employee-rate project uses its first mapping partner', () => {
    expect(getDefaultPartnerId(base)).toBe(5n);
    expect(getDefaultPartnerId({ ...base, projectPricingType: 'task_rate' })).toBeNull();
    expect(getDefaultPartnerId({ ...base, mappingSaleLineOrderPartnerIds: [] })).toBeNull();
  });
});

describe('getTaskPortalReadableFields (:47-52)', () => {
  test('adds the remaining hours fields', () => {
    expect(getTaskPortalReadableFields(['name'])).toEqual(
      new Set(['name', 'remaining_hours_available', 'remaining_hours_so']),
    );
  });
});

describe('computeRemainingHoursSo (_compute_remaining_hours_so, :54-76)', () => {
  // Odoo case: test_remaining_hours_prepaid_services (test_sale_service.py
  // :470-...): 2 remaining hours, 1 hour timesheeted on the same line -> 1.
  test('a timesheet on the task sale line consumes the remaining hours', () => {
    const result = computeRemainingHoursSo({
      tasks: [
        task({
          timesheets: [
            {
              originSoLineId: 100n,
              soLineId: 100n,
              taskSaleLineId: 100n,
              originUnitAmount: 0,
              unitAmount: 1,
              productUom: hour,
              remainingHoursAvailable: true,
            },
          ],
        }),
      ],
      hourUom: hour,
      digits: 2,
    });
    expect(result.get(1n)).toBe(1);
  });

  test('a timesheet moved away from the task line gives the hours back', () => {
    const result = computeRemainingHoursSo({
      tasks: [
        task({
          timesheets: [
            {
              originSoLineId: 100n,
              soLineId: 200n,
              taskSaleLineId: 100n,
              originUnitAmount: 0.5,
              unitAmount: 1,
              productUom: hour,
              remainingHoursAvailable: true,
            },
          ],
        }),
      ],
      hourUom: hour,
      digits: 2,
    });
    expect(result.get(1n)).toBe(2.5);
  });

  test('a draft order or unrelated timesheet starts from zero and is ignored', () => {
    const result = computeRemainingHoursSo({
      tasks: [
        task({
          saleOrderState: 'draft',
          timesheets: [
            {
              originSoLineId: 300n,
              soLineId: 300n,
              taskSaleLineId: 100n,
              originUnitAmount: 5,
              unitAmount: 5,
              productUom: hour,
              remainingHoursAvailable: true,
            },
            {
              originSoLineId: 100n,
              soLineId: 100n,
              taskSaleLineId: 100n,
              originUnitAmount: 0,
              unitAmount: 1,
              productUom: hour,
              remainingHoursAvailable: false,
            },
          ],
        }),
      ],
      hourUom: hour,
      digits: 2,
    });
    expect(result.get(1n)).toBe(0);
  });

  test('the delta is converted from the timesheet unit to hours', () => {
    const result = computeRemainingHoursSo({
      tasks: [
        task({
          timesheets: [
            {
              originSoLineId: 100n,
              soLineId: 200n,
              taskSaleLineId: 100n,
              originUnitAmount: 1,
              unitAmount: 0,
              productUom: day,
              remainingHoursAvailable: true,
            },
          ],
        }),
      ],
      hourUom: hour,
      digits: 2,
    });
    expect(result.get(1n)).toBe(10);
  });
});

describe('searchRemainingHoursSo (_search_remaining_hours_so, :78-84)', () => {
  test('negative operators are NotImplemented', () => {
    expect(isNegativeOperator('!=')).toBe(true);
    expect(isNegativeOperator('not in')).toBe(true);
    expect(isNegativeOperator('=')).toBe(false);
    expect(searchRemainingHoursSo('!=', 1)).toBeNull();
  });

  test('a plain operator searches the sale line remaining hours', () => {
    expect(searchRemainingHoursSo('=', 1)).toEqual([['sale_line_id.remaining_hours', '=', 1]]);
  });

  test('an in search including false also matches tasks without a sale line', () => {
    expect(searchRemainingHoursSo('in', [1, false])).toEqual([
      '|',
      ['sale_line_id.remaining_hours', 'in', [1, false]],
      ['sale_line_id', '=', false],
    ]);
  });
});

describe('sale line fallback (:99-113)', () => {
  // Odoo case: test_billing_task_rate: a task keeps the sale line of its
  // project when it has none.
  test('a billable task without sale line takes the last one of the customer', () => {
    expect(
      computeSaleLineFromLastSol({
        allowBillable: true,
        saleLineId: null,
        lastSolOfCustomerId: 3n,
      }),
    ).toBe(3n);
    expect(
      computeSaleLineFromLastSol({ allowBillable: true, saleLineId: 2n, lastSolOfCustomerId: 3n }),
    ).toBe(2n);
    expect(
      computeSaleLineFromLastSol({
        allowBillable: false,
        saleLineId: null,
        lastSolOfCustomerId: 3n,
      }),
    ).toBeNull();
  });
});

describe('project map and multi sale line (:115-125)', () => {
  test('an empty map is the absence of mappings', () => {
    expect(computeIsProjectMapEmpty(false)).toBe(true);
    expect(computeIsProjectMapEmpty(true)).toBe(false);
  });

  test('timesheets carrying another sale line than the task one', () => {
    expect(computeHasMultiSol({ timesheetSoLineIds: [], saleLineId: 1n })).toBe(false);
    expect(computeHasMultiSol({ timesheetSoLineIds: [1n], saleLineId: 1n })).toBe(false);
    expect(computeHasMultiSol({ timesheetSoLineIds: [1n, 2n], saleLineId: 1n })).toBe(true);
    expect(computeHasMultiSol({ timesheetSoLineIds: [2n], saleLineId: 1n })).toBe(true);
    expect(computeHasMultiSol({ timesheetSoLineIds: [null], saleLineId: null })).toBe(false);
  });
});

describe('getLastSolOfCustomerDomain (_get_last_sol_of_customer_domain, :106-124)', () => {
  const base = {
    partnerCommercialPartnerId: 1n,
    allowBillable: true,
    companyId: 2n,
    projectPricingType: 'task_rate' as const,
    projectSaleOrderId: 5n,
    projectPartnerCommercialPartnerId: 1n,
    serviceDomain: [['product_id.type', '=', 'service']] as const,
  };

  test('no partner or a non billable task has no domain', () => {
    expect(getLastSolOfCustomerDomain({ ...base, partnerCommercialPartnerId: null })).toEqual([]);
    expect(getLastSolOfCustomerDomain({ ...base, allowBillable: false })).toEqual([]);
  });

  test('the service domain is extended with company, customer, remaining hours and state', () => {
    expect(getLastSolOfCustomerDomain(base)).toEqual([
      '&',
      ['product_id.type', '=', 'service'],
      ['company_id', '=?', 2n],
      ['order_partner_id', 'child_of', 1n],
      ['remaining_hours', '>', 0],
      ['state', '=', 'sale'],
    ]);
  });

  // Odoo case: test_compute_last_sol_of_customer_with_list_domain
  // (test_sale_service.py:...): the domain may contain list leaves.
  test('a non task-rate project with a shared customer restricts to the project order', () => {
    expect(
      getLastSolOfCustomerDomain({ ...base, projectPricingType: 'fixed_rate' }),
    ).toContainEqual(['order_id', '=', 5n]);
    expect(
      getLastSolOfCustomerDomain({
        ...base,
        projectPricingType: 'fixed_rate',
        projectPartnerCommercialPartnerId: 2n,
      }),
    ).not.toContainEqual(['order_id', '=', 5n]);
  });
});

describe('timesheet selection (:126-132)', () => {
  test('only not billed timesheets are kept', () => {
    expect(
      getNotBilledTimesheets([
        { id: 1n, isNotBilled: true },
        { id: 2n, isNotBilled: false },
      ]).map((timesheet) => timesheet.id),
    ).toEqual([1n]);
  });

  test('the order ids are the task order and the timesheet orders, without duplicates', () => {
    expect(getActionViewSoIds({ saleOrderId: 1n, timesheetOrderIds: [1n, 2n, 2n] })).toEqual([
      1n,
      2n,
    ]);
    expect(getActionViewSoIds({ saleOrderId: null, timesheetOrderIds: [] })).toEqual([]);
  });
});
