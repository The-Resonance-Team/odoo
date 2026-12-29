import { describe, expect, test } from 'bun:test';

import {
  checkSaleLineType,
  computeAnalyticAccountCompanyId,
  computeBillingType,
  computePricingType,
  computeProjectPartnerId,
  computeProjectSaleOrderCounts,
  computeProjectTimesheetProductId,
  computeWarningEmployeeRate,
  defaultGetTimesheetProductId,
  defaultTimesheetProductId,
  getTemplateDefaultContextWhitelist,
  matchesPricingType,
  SALE_LINE_EXPENSE_ERROR,
  SALE_LINE_NOT_SERVICE_ERROR,
  searchPricingTypeDomain,
} from '../index';
import type { PricingType } from '../index';

// Odoo 20 source: odoo-old/addons/sale_timesheet/models/project_project.py
// _default_timesheet_product_id :33-34, _compute_pricing_type :118-126,
// _search_pricing_type :128-150, _compute_timesheet_product_id :152-159,
// _compute_warning_employee_rate :161-162, _compute_partner_id :164-174,
// _compute_sale_order_count :184-191, _compute_billing_type :193-195,
// _check_sale_line_type :197-202,
// _get_template_default_context_whitelist :273-278,
// _get_processed_analytic_account_vals :280-291.

const pricingTypes: readonly (PricingType | false)[] = [
  false,
  'task_rate',
  'fixed_rate',
  'employee_rate',
];

describe('computePricingType (_compute_pricing_type, :118-126)', () => {
  // Odoo case: test_pricing_type (test_project_pricing_type.py:13-...).
  test('non billable has no pricing, mappings win over the sale line', () => {
    expect(
      computePricingType({
        allowBillable: false,
        hasSaleLineEmployeeMappings: true,
        saleLineId: 1n,
      }),
    ).toBe(false);
    expect(
      computePricingType({
        allowBillable: true,
        hasSaleLineEmployeeMappings: false,
        saleLineId: null,
      }),
    ).toBe('task_rate');
    expect(
      computePricingType({
        allowBillable: true,
        hasSaleLineEmployeeMappings: false,
        saleLineId: 1n,
      }),
    ).toBe('fixed_rate');
    expect(
      computePricingType({
        allowBillable: true,
        hasSaleLineEmployeeMappings: true,
        saleLineId: 1n,
      }),
    ).toBe('employee_rate');
  });
});

describe('searchPricingTypeDomain (_search_pricing_type, :128-150)', () => {
  test('in builds one domain per requested value', () => {
    expect(searchPricingTypeDomain('in', ['task_rate'])).toEqual([
      ['sale_line_employee_ids', '=', false],
      ['sale_line_id', '=', false],
      ['allow_billable', '=', true],
    ]);
    expect(searchPricingTypeDomain('in', ['fixed_rate'])).toEqual([
      ['sale_line_employee_ids', '=', false],
      ['sale_line_id', '!=', false],
      ['allow_billable', '=', true],
    ]);
    expect(searchPricingTypeDomain('in', ['employee_rate'])).toEqual([
      ['sale_line_employee_ids', '!=', false],
      ['allow_billable', '=', true],
    ]);
    expect(searchPricingTypeDomain('in', [false])).toEqual([['allow_billable', '=', false]]);
  });

  test('several values are OR-ed', () => {
    expect(searchPricingTypeDomain('in', ['task_rate', false])).toEqual([
      '|',
      ['sale_line_employee_ids', '=', false],
      ['sale_line_id', '=', false],
      ['allow_billable', '=', true],
      ['allow_billable', '=', false],
    ]);
  });

  test('other operators are NotImplemented', () => {
    expect(searchPricingTypeDomain('=', ['task_rate'])).toBeNull();
    expect(searchPricingTypeDomain('!=', ['task_rate'])).toBeNull();
  });
});

describe('matchesPricingType (record-level domain)', () => {
  // test_pricing_type asserts filtered_domain for every value with '=' and
  // '!=' against a project.
  test('equals and differs agree with the search domain meaning', () => {
    for (const actual of pricingTypes) {
      for (const searched of pricingTypes) {
        expect(matchesPricingType(actual, '=', searched)).toBe(actual === searched);
        expect(matchesPricingType(actual, '!=', searched)).toBe(actual !== searched);
      }
    }
  });
});

describe('timesheet product (:33-34, :152-159)', () => {
  test('the default product is the configured one', () => {
    expect(defaultTimesheetProductId(7n)).toBe(7n);
    expect(defaultTimesheetProductId(null)).toBeNull();
  });

  test('a project without timesheets or billing has no product', () => {
    expect(
      computeProjectTimesheetProductId({
        allowTimesheets: false,
        allowBillable: true,
        timesheetProductId: 7n,
        defaultProductId: 9n,
      }),
    ).toBeNull();
    expect(
      computeProjectTimesheetProductId({
        allowTimesheets: true,
        allowBillable: false,
        timesheetProductId: 7n,
        defaultProductId: 9n,
      }),
    ).toBeNull();
  });

  test('an existing product is kept, otherwise the default is set', () => {
    expect(
      computeProjectTimesheetProductId({
        allowTimesheets: true,
        allowBillable: true,
        timesheetProductId: 7n,
        defaultProductId: 9n,
      }),
    ).toBe(7n);
    expect(
      computeProjectTimesheetProductId({
        allowTimesheets: true,
        allowBillable: true,
        timesheetProductId: null,
        defaultProductId: 9n,
      }),
    ).toBe(9n);
  });

  test('default_get only fills a requested, billable, timesheet project', () => {
    const values = {
      fieldRequested: true,
      allowBillable: true,
      allowTimesheets: true,
      timesheetProductId: null,
      defaultProductId: 9n,
    };
    expect(defaultGetTimesheetProductId(values)).toBe(9n);
    expect(defaultGetTimesheetProductId({ ...values, fieldRequested: false })).toBeNull();
    expect(defaultGetTimesheetProductId({ ...values, allowBillable: false })).toBeNull();
    expect(defaultGetTimesheetProductId({ ...values, timesheetProductId: 7n })).toBe(7n);
  });

  test('the employee rate warning is always off', () => {
    expect(computeWarningEmployeeRate()).toBe(false);
  });
});

describe('computeProjectPartnerId (_compute_partner_id, :164-174)', () => {
  const base = {
    allowBillable: true,
    allowTimesheets: true,
    pricingType: 'fixed_rate' as const,
    partnerId: null as bigint | null,
    saleLineId: 1n as bigint | null,
    mappingSaleLineIds: [] as bigint[],
    saleLineOrderPartnerId: 5n as bigint | null,
    basePartnerId: null as bigint | null,
  };

  // Odoo case: test_billing_employee_rate (test_project_billing.py) checks the
  // task customer follows the project partner.
  test('a billable project takes the sale line order partner', () => {
    expect(computeProjectPartnerId(base)).toBe(5n);
    expect(computeProjectPartnerId({ ...base, partnerId: 6n })).toBe(6n);
  });

  test('a task-rate project keeps its (empty) partner', () => {
    expect(computeProjectPartnerId({ ...base, pricingType: 'task_rate' })).toBeNull();
  });

  test('an employee-rate project can use its first mapping', () => {
    expect(computeProjectPartnerId({ ...base, saleLineId: null, mappingSaleLineIds: [8n] })).toBe(
      5n,
    );
  });

  test('non billable projects keep the base partner', () => {
    expect(computeProjectPartnerId({ ...base, allowBillable: false, basePartnerId: 3n })).toBe(3n);
  });
});

describe('computeProjectSaleOrderCounts (_compute_sale_order_count, :184-191)', () => {
  test('non billable projects have no counts', () => {
    const counted = { saleOrderCount: 2, saleOrderLineCount: 3, saleOrderAmountTotal: 40 };
    expect(computeProjectSaleOrderCounts({ allowBillable: true, base: counted })).toEqual(counted);
    expect(computeProjectSaleOrderCounts({ allowBillable: false, base: counted })).toEqual({
      saleOrderCount: 0,
      saleOrderLineCount: 0,
      saleOrderAmountTotal: 0,
    });
  });
});

describe('computeBillingType (_compute_billing_type, :193-195)', () => {
  // Odoo case: test_billable_type_of_project_billed_manually
  // (test_sale_timesheet.py:517-...).
  test('manual billing requires a billable project with timesheets', () => {
    expect(
      computeBillingType({ allowBillable: true, allowTimesheets: true, billingType: 'manually' }),
    ).toBe('manually');
    expect(
      computeBillingType({ allowBillable: false, allowTimesheets: true, billingType: 'manually' }),
    ).toBe('not_billable');
    expect(
      computeBillingType({ allowBillable: true, allowTimesheets: false, billingType: 'manually' }),
    ).toBe('not_billable');
    expect(
      computeBillingType({
        allowBillable: false,
        allowTimesheets: false,
        billingType: 'not_billable',
      }),
    ).toBe('not_billable');
  });
});

describe('checkSaleLineType (_check_sale_line_type, :197-202)', () => {
  test('a non-service or expense sale line is rejected', () => {
    expect(checkSaleLineType({ saleLineId: 1n, isService: true, isExpense: false })).toBeNull();
    expect(checkSaleLineType({ saleLineId: 1n, isService: false, isExpense: false })).toBe(
      SALE_LINE_NOT_SERVICE_ERROR,
    );
    expect(checkSaleLineType({ saleLineId: 1n, isService: true, isExpense: true })).toBe(
      SALE_LINE_EXPENSE_ERROR,
    );
    expect(checkSaleLineType({ saleLineId: null, isService: false, isExpense: true })).toBeNull();
  });
});

describe('template context and analytic account company (:273-291)', () => {
  test('allow_timesheets is whitelisted', () => {
    expect(getTemplateDefaultContextWhitelist(['name'])).toEqual(['name', 'allow_timesheets']);
  });

  test('the partner company wins when it differs from the values company', () => {
    expect(computeAnalyticAccountCompanyId({ partnerCompanyId: 2n, valsCompanyId: 1n })).toBe(2n);
    expect(computeAnalyticAccountCompanyId({ partnerCompanyId: 2n, valsCompanyId: 2n })).toBe(2n);
    expect(computeAnalyticAccountCompanyId({ partnerCompanyId: null, valsCompanyId: 1n })).toBe(1n);
  });
});
