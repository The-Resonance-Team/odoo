import { describe, expect, test } from 'bun:test';

import {
  checkEmployeeUnlink,
  planEmployeeConfigCleanup,
  shouldSkipEmployeePosCleanup,
} from '../index';

// Odoo 20 source: hr_employee.py:79-125. Odoo tests:
// tests/test_point_of_sale_flow.py (test_employee_pos_config_cleanup),
// tests/test_res_config_settings.py (settings writes keep employees).

describe('employee config cleanup (hr_employee.write)', () => {
  const configs = [
    {
      id: 1n,
      name: 'Main',
      companyId: 1n,
      modulePosHr: true,
      hasCurrentSession: true,
      roleSets: {
        supervised_employee_ids: [],
        restrictive_employee_ids: [],
        cashier_employee_ids: [],
        manager_employee_ids: [4n, 5n],
      },
    },
    {
      id: 2n,
      name: 'Branch',
      companyId: 2n,
      modulePosHr: true,
      hasCurrentSession: false,
      roleSets: {
        supervised_employee_ids: [4n],
        restrictive_employee_ids: [],
        cashier_employee_ids: [],
        manager_employee_ids: [4n],
      },
    },
  ];

  test('archiving an employee removes them from every config role field', () => {
    const plan = planEmployeeConfigCleanup({
      employeeIds: [4n],
      vals: { active: false },
      configs,
    });
    expect(plan).toEqual([
      {
        configId: 1n,
        vals: { manager_employee_ids: [[3, 4n, 0]] },
      },
      {
        configId: 2n,
        vals: {
          supervised_employee_ids: [[3, 4n, 0]],
          manager_employee_ids: [[3, 4n, 0]],
        },
      },
    ]);
  });

  test('changing company removes them only from other-company configs', () => {
    expect(
      planEmployeeConfigCleanup({
        employeeIds: [4n],
        vals: { company_id: 2n },
        configs,
      }),
    ).toEqual([{ configId: 1n, vals: { manager_employee_ids: [[3, 4n, 0]] } }]);
    expect(
      planEmployeeConfigCleanup({
        employeeIds: [4n],
        vals: { company_id: { id: 2n } },
        configs,
      }),
    ).toEqual([{ configId: 1n, vals: { manager_employee_ids: [[3, 4n, 0]] } }]);
  });

  test('active-only or unrelated writes skip cleanup', () => {
    expect(shouldSkipEmployeePosCleanup({ active: true })).toBe(true);
    expect(shouldSkipEmployeePosCleanup({ name: 'x' } as never)).toBe(true);
    expect(shouldSkipEmployeePosCleanup({ active: true, company_id: 2n })).toBe(false);
    expect(shouldSkipEmployeePosCleanup({ active: false })).toBe(false);
  });
});

describe('checkEmployeeUnlink (_unlink_except_active_pos_session)', () => {
  const config = {
    id: 1n,
    name: 'Main',
    companyId: 1n,
    modulePosHr: true,
    hasCurrentSession: true,
    roleSets: {
      supervised_employee_ids: [],
      restrictive_employee_ids: [],
      cashier_employee_ids: [],
      manager_employee_ids: [4n],
    },
  };

  test('blocks deletion with the linked active configs message', () => {
    expect(checkEmployeeUnlink(4n, 'Test Employee', [config])).toEqual({
      allowed: false,
      linkedConfigIds: [1n],
      message:
        'You cannot delete an employee that may be used in an active PoS session. ' +
        'Close the session(s) first:\nEmployee: Test Employee\nPoS Config(s): Main',
    });
  });

  test('allows deletion when no active module_pos_hr config links the employee', () => {
    expect(
      checkEmployeeUnlink(4n, 'Test Employee', [{ ...config, hasCurrentSession: false }]),
    ).toEqual({ allowed: true, linkedConfigIds: [], message: null });
    expect(checkEmployeeUnlink(9n, 'Other', [config])).toEqual({
      allowed: true,
      linkedConfigIds: [],
      message: null,
    });
  });
});
