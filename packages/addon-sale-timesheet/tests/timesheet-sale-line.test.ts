import { describe, expect, test } from 'bun:test';

import {
  checkTimesheetCanBeBilled,
  computeCommercialPartnerId,
  computeHourlyCost,
  computeSoLineValue,
  computeTimesheetOrderId,
  computeTimesheetProductId,
  determineSaleLine,
  selectEmployeeMappingEntry,
} from '../index';
import type { EmployeeMappingRef } from '../index';

// Odoo 20 source: odoo-old/addons/sale_timesheet/models/account_analytic_line.py
// _compute_commercial_partner :44-48, _compute_so_line :73-77,
// _compute_order_id :79-83, _compute_product_id :85-89,
// _check_timesheet_can_be_billed :121-122, _timesheet_determine_sale_line
// :165-191, _get_employee_mapping_entry :229-235, _hourly_cost :237-242.

const mapping = (values: Partial<EmployeeMappingRef> = {}): EmployeeMappingRef => ({
  employeeId: 10n,
  saleLineId: 100n,
  orderPartnerCommercialPartnerId: 1n,
  cost: null,
  employeeCompanyId: 1n,
  ...values,
});

describe('computeCommercialPartnerId (_compute_commercial_partner, :44-48)', () => {
  // Odoo case: test_compute_commercial_partner (test_sale_timesheet.py:32-70).
  test('the task partner wins, else the project partner', () => {
    expect(
      computeCommercialPartnerId({
        taskPartnerCommercialPartnerId: 2n,
        projectPartnerCommercialPartnerId: 1n,
      }),
    ).toBe(2n);
    expect(
      computeCommercialPartnerId({
        taskPartnerCommercialPartnerId: null,
        projectPartnerCommercialPartnerId: 1n,
      }),
    ).toBe(1n);
  });
});

describe('selectEmployeeMappingEntry (_get_employee_mapping_entry, :229-235)', () => {
  const first = mapping({ employeeId: 1n, employeeCompanyId: 5n });
  const current = mapping({ employeeId: 2n, employeeCompanyId: 3n });
  const allowed = mapping({ employeeId: 3n, employeeCompanyId: 4n });

  test('prefers the current company, then an allowed company', () => {
    expect(selectEmployeeMappingEntry([first, allowed, current], 3n, [3n, 4n])).toBe(current);
    expect(selectEmployeeMappingEntry([first, allowed], 3n, [3n, 4n])).toBe(allowed);
  });

  // Odoo case: test_sol_determined_with_multi_company_and_billing_rate
  // (test_so_line_determined_in_timesheet.py:340-...).
  test('no entry outside the current and allowed companies', () => {
    expect(selectEmployeeMappingEntry([first], 3n, [4n])).toBeNull();
  });
});

describe('computeHourlyCost (_hourly_cost, :237-242)', () => {
  test('the mapping cost overrides on an employee-rate project', () => {
    expect(
      computeHourlyCost({ pricingType: 'employee_rate', mappingCost: 42, baseHourlyCost: 15 }),
    ).toBe(42);
  });

  test('the base cost applies otherwise', () => {
    expect(
      computeHourlyCost({ pricingType: 'task_rate', mappingCost: 42, baseHourlyCost: 15 }),
    ).toBe(15);
    expect(
      computeHourlyCost({ pricingType: 'employee_rate', mappingCost: null, baseHourlyCost: 15 }),
    ).toBe(15);
  });
});

describe('determineSaleLine (_timesheet_determine_sale_line, :165-191)', () => {
  const base = {
    taskId: null as bigint | null,
    projectPricingType: 'task_rate' as const,
    projectSaleLineId: null as bigint | null,
    employeeMappingSaleLineId: null as bigint | null,
    taskAllowBillable: true,
    taskSaleLineId: null as bigint | null,
    taskPricingType: 'task_rate' as const,
    employeeId: null as bigint | null,
    userEmployeeId: null as bigint | null,
    taskPartnerCommercialPartnerId: null as bigint | null,
    projectMappings: [] as EmployeeMappingRef[],
  };

  // Odoo case: test_sol_determined_when_project_is_task_rate
  // (test_so_line_determined_in_timesheet.py:18-...).
  test('a task sale line wins at task rate', () => {
    expect(determineSaleLine({ ...base, taskId: 5n, taskSaleLineId: 100n })).toBe(100n);
  });

  // Odoo case: test_sol_determined_when_project_is_project_rate.
  test('a task sale line wins at fixed rate', () => {
    expect(
      determineSaleLine({
        ...base,
        taskId: 5n,
        projectPricingType: 'fixed_rate',
        taskPricingType: 'fixed_rate',
        taskSaleLineId: 100n,
      }),
    ).toBe(100n);
  });

  // Odoo case: test_sol_determined_when_project_is_employee_rate.
  test('an employee mapping matches on the employee and the task partner', () => {
    const employeeMapping = mapping({ employeeId: 10n, saleLineId: 200n });
    expect(
      determineSaleLine({
        ...base,
        taskId: 5n,
        projectPricingType: 'employee_rate',
        taskPricingType: 'employee_rate',
        taskSaleLineId: 100n,
        employeeId: 10n,
        taskPartnerCommercialPartnerId: 1n,
        projectMappings: [employeeMapping],
      }),
    ).toBe(200n);
  });

  test('without a matching mapping the task sale line is kept', () => {
    expect(
      determineSaleLine({
        ...base,
        taskId: 5n,
        projectPricingType: 'employee_rate',
        taskPricingType: 'employee_rate',
        taskSaleLineId: 100n,
        employeeId: 10n,
        taskPartnerCommercialPartnerId: 2n,
        projectMappings: [mapping({ employeeId: 10n })],
      }),
    ).toBe(100n);
  });

  test('the user employee replaces a missing employee', () => {
    expect(
      determineSaleLine({
        ...base,
        taskId: 5n,
        projectPricingType: 'employee_rate',
        taskPricingType: 'employee_rate',
        taskSaleLineId: 100n,
        userEmployeeId: 10n,
        taskPartnerCommercialPartnerId: 1n,
        projectMappings: [mapping({ employeeId: 10n, saleLineId: 300n })],
      }),
    ).toBe(300n);
  });

  // Odoo case: test_billing_employee_rate (test_project_billing.py:110-...).
  test('a line without a task uses the project mapping then the project line', () => {
    expect(
      determineSaleLine({
        ...base,
        projectPricingType: 'employee_rate',
        employeeMappingSaleLineId: 200n,
        projectSaleLineId: 100n,
      }),
    ).toBe(200n);
    expect(
      determineSaleLine({
        ...base,
        projectPricingType: 'employee_rate',
        employeeMappingSaleLineId: null,
        projectSaleLineId: 100n,
      }),
    ).toBe(100n);
  });

  // Odoo case: test_no_so_line_if_project_non_billable
  // (test_so_line_determined_in_timesheet.py:230-...).
  test('a non-billable task has no sale line', () => {
    expect(
      determineSaleLine({ ...base, taskId: 5n, taskAllowBillable: false, taskSaleLineId: 100n }),
    ).toBeNull();
  });

  test('a billable task without a sale line has none', () => {
    expect(determineSaleLine({ ...base, taskId: 5n, taskSaleLineId: null })).toBeNull();
  });
});

describe('computeSoLineValue (_compute_so_line, :73-77)', () => {
  // Odoo case: test_sol_no_change_if_edited (test_edit_so_line_timesheet.py).
  test('an edited, billed or project-less timesheet is untouched', () => {
    expect(
      computeSoLineValue({
        hasProject: true,
        isSoLineEdited: true,
        isNotBilled: true,
        projectAllowBillable: true,
        determinedSaleLineId: 1n,
      }),
    ).toBeUndefined();
    expect(
      computeSoLineValue({
        hasProject: true,
        isSoLineEdited: false,
        isNotBilled: false,
        projectAllowBillable: true,
        determinedSaleLineId: 1n,
      }),
    ).toBeUndefined();
    expect(
      computeSoLineValue({
        hasProject: false,
        isSoLineEdited: false,
        isNotBilled: true,
        projectAllowBillable: true,
        determinedSaleLineId: 1n,
      }),
    ).toBeUndefined();
  });

  test('the project billable flag gates the determined line', () => {
    expect(
      computeSoLineValue({
        hasProject: true,
        isSoLineEdited: false,
        isNotBilled: true,
        projectAllowBillable: true,
        determinedSaleLineId: 1n,
      }),
    ).toBe(1n);
    expect(
      computeSoLineValue({
        hasProject: true,
        isSoLineEdited: false,
        isNotBilled: true,
        projectAllowBillable: false,
        determinedSaleLineId: 1n,
      }),
    ).toBeNull();
  });
});

describe('order and product computes (:79-89)', () => {
  // Odoo case: test_timesheet_product_from_sale_line
  // (test_account_analytic_line.py:17-...).
  test('a timesheet with a project follows its sale line', () => {
    expect(computeTimesheetOrderId({ hasProject: true, soLineOrderId: 7n })).toBe(7n);
    expect(computeTimesheetOrderId({ hasProject: false, soLineOrderId: 7n })).toBeUndefined();
    expect(computeTimesheetProductId({ hasProject: true, soLineProductId: 9n })).toBe(9n);
    expect(computeTimesheetProductId({ hasProject: true, soLineProductId: null })).toBeUndefined();
    expect(computeTimesheetProductId({ hasProject: false, soLineProductId: 9n })).toBeUndefined();
  });
});

describe('checkTimesheetCanBeBilled (_check_timesheet_can_be_billed, :121-122)', () => {
  test('a sale line of the mappings, task or project is billable', () => {
    const common = { taskSaleLineId: 2n, projectSaleLineId: 3n, projectMappingSaleLineIds: [1n] };
    expect(checkTimesheetCanBeBilled({ ...common, soLineId: 1n })).toBe(true);
    expect(checkTimesheetCanBeBilled({ ...common, soLineId: 2n })).toBe(true);
    expect(checkTimesheetCanBeBilled({ ...common, soLineId: 3n })).toBe(true);
    expect(checkTimesheetCanBeBilled({ ...common, soLineId: 4n })).toBe(false);
    expect(checkTimesheetCanBeBilled({ ...common, soLineId: null })).toBe(false);
  });
});
