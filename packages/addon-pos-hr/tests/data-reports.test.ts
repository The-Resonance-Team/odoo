import { describe, expect, test } from 'bun:test';

import {
  appendProductTagField,
  applySingleEmployeeReportArgs,
  applySingleEmployeeReportName,
  computeWizardEmployeeIds,
  DEFAULT_ADD_REPORT_PER_EMPLOYEE,
  extendPosOrderReportGroupBy,
  extendPosOrderReportSelect,
  extendUniquePosModels,
  loadHrEmployeePosFields,
  POS_HR_EMPLOYEE_FIELDS,
  POS_HR_UNIQUE_MODELS,
  resolveWizardAddReportOnchange,
  shouldDisableAddReportPerEmployee,
  shouldForceLoadHrEmployeePosData,
  singleEmployeeReportDomain,
  wizardReportData,
} from '../index';

// Odoo 20 source: hr_employee.py:21-29, product_product.py, data_service_options.js,
// single_employee_sales_report.py, report/pos_order_report.py,
// wizard/pos_daily_sales_reports.py.

describe('pos data field and model lists', () => {
  test('hr.employee load fields and force loading', () => {
    expect(POS_HR_EMPLOYEE_FIELDS).toEqual(['name', 'user_id', 'work_contact_id']);
    expect(loadHrEmployeePosFields()).toEqual(['name', 'user_id', 'work_contact_id']);
    expect(shouldForceLoadHrEmployeePosData()).toBe(true);
  });

  test('product fields append all_product_tag_ids to a copy', () => {
    const base = ['name'];
    expect(appendProductTagField(base)).toEqual(['name', 'all_product_tag_ids']);
    expect(base).toEqual(['name']);
  });

  test('unique models append hr.employee', () => {
    expect(POS_HR_UNIQUE_MODELS).toEqual(['hr.employee']);
    expect(extendUniquePosModels(['pos.order'])).toEqual(['pos.order', 'hr.employee']);
  });
});

describe('single employee sales report', () => {
  test('_get_domain adds employee_id when selected', () => {
    const base = [['session_id', '=', 1n]] as const;
    expect(singleEmployeeReportDomain([...base], 4n)).toEqual([
      '&',
      ['session_id', '=', 1n],
      ['employee_id', '=', 4n],
    ]);
    expect(singleEmployeeReportDomain([...base], false)).toEqual(base);
    expect(singleEmployeeReportDomain([...base], null)).toEqual(base);
  });

  test('_prepare_get_sale_details_args_kwargs copies employee_id', () => {
    expect(applySingleEmployeeReportArgs([], { config_ids: [1n] }, { employee_id: 4n })).toEqual({
      args: [],
      kwargs: { config_ids: [1n], employee_id: 4n },
    });
    expect(applySingleEmployeeReportArgs([], {}, {}).kwargs).toEqual({ employee_id: null });
  });

  test('get_sale_details adds employee_name only when an employee is selected', () => {
    expect(applySingleEmployeeReportName({ total: 10 }, 4n, 'Test Employee')).toEqual({
      total: 10,
      employee_name: 'Test Employee',
    });
    expect(applySingleEmployeeReportName({ total: 10 }, false, 'Ignored')).toEqual({ total: 10 });
  });
});

describe('report.pos.order SQL fragments', () => {
  test('_select appends s.employee_id AS employee_id', () => {
    expect(extendPosOrderReportSelect('SELECT a')).toBe('SELECT a,s.employee_id AS employee_id');
  });

  test('_group_by appends s.employee_id', () => {
    expect(extendPosOrderReportGroupBy('GROUP BY a')).toBe('GROUP BY a,s.employee_id');
  });
});

describe('pos.daily.sales.reports.wizard', () => {
  test('add_report_per_employee defaults to true', () => {
    expect(DEFAULT_ADD_REPORT_PER_EMPLOYEE).toBe(true);
  });

  test('_compute_employee_ids maps unique non-null order employee ids', () => {
    expect(
      computeWizardEmployeeIds([
        { employeeId: 4n },
        { employeeId: null },
        { employeeId: 2n },
        { employeeId: 4n },
      ]),
    ).toEqual([4n, 2n]);
  });

  test('_get_report_data includes employee_ids only when add_report_per_employee', () => {
    expect(wizardReportData({ total: 10 }, true, [2n, 2n, 4n])).toEqual({
      total: 10,
      employee_ids: [2n, 4n],
    });
    expect(wizardReportData({ total: 10 }, false, [2n, 4n])).toEqual({
      total: 10,
      employee_ids: [],
    });
  });

  test('_onchange_pos_session_id disables add_report_per_employee only without employees', () => {
    expect(shouldDisableAddReportPerEmployee(true, 0)).toBe(true);
    expect(shouldDisableAddReportPerEmployee(true, 2)).toBe(false);
    expect(shouldDisableAddReportPerEmployee(false, 0)).toBe(false);
    expect(resolveWizardAddReportOnchange(true, true, 0)).toBe(false);
    expect(resolveWizardAddReportOnchange(true, true, 2)).toBe(true);
    expect(resolveWizardAddReportOnchange(false, true, 2)).toBe(false);
  });
});
