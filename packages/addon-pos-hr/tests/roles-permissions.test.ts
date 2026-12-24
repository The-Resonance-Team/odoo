import { describe, expect, test } from 'bun:test';

import {
  applyExclusiveRole,
  computeEmployeePermissions,
  computeEmployeeRole,
  EMPLOYEE_ROLES,
  filterPosEmployees,
  hasEmployeeRole,
  POS_ROLE_FIELDS,
  POS_SETTINGS_ROLE_FIELDS,
  resolveCashierUserId,
  selectLoggedCashier,
} from '../index';

// Odoo 20 source: pos_config.py:73-102, res_config_settings.py:36-65,
// hr_employee.py:40-60, access_right_plugin.js:63-243.

describe('applyExclusiveRole (_pos_apply_exclusive_role)', () => {
  test('removes newly selected employees from every other role', () => {
    const result = applyExclusiveRole({
      roleField: 'cashier_employee_ids',
      roleFields: POS_ROLE_FIELDS,
      managerField: 'manager_employee_ids',
      roleSets: {
        supervised_employee_ids: [2n, 1n],
        restrictive_employee_ids: [3n, 1n],
        cashier_employee_ids: [1n],
        manager_employee_ids: [1n, 4n],
      },
      posManagerEmployeeIds: [],
    });
    expect(result.cashier_employee_ids).toEqual([1n]);
    expect(result.supervised_employee_ids).toEqual([2n]);
    expect(result.restrictive_employee_ids).toEqual([3n]);
    expect(result.manager_employee_ids).toEqual([4n]);
  });

  test('drops POS manager users from non-manager roles', () => {
    const result = applyExclusiveRole({
      roleField: 'cashier_employee_ids',
      roleFields: POS_ROLE_FIELDS,
      managerField: 'manager_employee_ids',
      roleSets: {
        supervised_employee_ids: [],
        restrictive_employee_ids: [],
        cashier_employee_ids: [1n, 2n],
        manager_employee_ids: [2n],
      },
      posManagerEmployeeIds: [1n],
    });
    expect(result.cashier_employee_ids).toEqual([2n]);
  });

  test('manager role keeps manager-group employees and clears them elsewhere', () => {
    const result = applyExclusiveRole({
      roleField: 'manager_employee_ids',
      roleFields: POS_ROLE_FIELDS,
      managerField: 'manager_employee_ids',
      roleSets: {
        supervised_employee_ids: [1n, 5n],
        restrictive_employee_ids: [1n],
        cashier_employee_ids: [1n],
        manager_employee_ids: [1n, 4n],
      },
      posManagerEmployeeIds: [1n],
    });
    expect(result.manager_employee_ids).toEqual([1n, 4n]);
    expect(result.supervised_employee_ids).toEqual([5n]);
    expect(result.restrictive_employee_ids).toEqual([]);
    expect(result.cashier_employee_ids).toEqual([]);
  });

  test('works with the res.config.settings role field names', () => {
    const result = applyExclusiveRole({
      roleField: 'pos_restrictive_employee_ids',
      roleFields: POS_SETTINGS_ROLE_FIELDS,
      managerField: 'pos_manager_employee_ids',
      roleSets: {
        pos_supervised_employee_ids: [9n],
        pos_restrictive_employee_ids: [9n],
        pos_cashier_employee_ids: [8n, 9n],
        pos_manager_employee_ids: [9n],
      },
      posManagerEmployeeIds: [],
    });
    expect(result.pos_restrictive_employee_ids).toEqual([9n]);
    expect(result.pos_supervised_employee_ids).toEqual([]);
    expect(result.pos_cashier_employee_ids).toEqual([8n]);
    expect(result.pos_manager_employee_ids).toEqual([]);
  });
});

describe('computeEmployeeRole (_load_pos_data_read precedence)', () => {
  test('a manager-group user is manager/admin before any role', () => {
    expect(
      computeEmployeeRole({
        employeeId: 1n,
        managerUserEmployeeIds: [1n],
        supervisedEmployeeIds: [1n],
      }),
    ).toEqual({ role: 'manager', userRole: 'admin' });
  });

  test('role precedence follows supervised, cashier, restrictive, manager', () => {
    expect(
      computeEmployeeRole({
        employeeId: 1n,
        supervisedEmployeeIds: [1n],
        cashierEmployeeIds: [1n],
      }).role,
    ).toBe('supervised');
    expect(
      computeEmployeeRole({
        employeeId: 1n,
        cashierEmployeeIds: [1n],
        restrictiveEmployeeIds: [1n],
      }).role,
    ).toBe('cashier');
    expect(
      computeEmployeeRole({
        employeeId: 1n,
        restrictiveEmployeeIds: [1n],
        managerEmployeeIds: [1n],
      }).role,
    ).toBe('restrictive');
    expect(computeEmployeeRole({ employeeId: 1n, managerEmployeeIds: [1n] })).toEqual({
      role: 'manager',
      userRole: null,
    });
  });

  test('unknown employee gets none role', () => {
    expect(computeEmployeeRole({ employeeId: 99n, cashierEmployeeIds: [1n] })).toEqual({
      role: 'none',
      userRole: null,
    });
  });
});

describe('filterPosEmployees (getPosEmployees)', () => {
  const employees = [
    { id: 2n, userId: 20n, name: 'Admin' },
    { id: 3n, userId: 30n, name: 'Employee1' },
    { id: 4n, userId: null, name: 'Restrictive' },
    { id: 5n, userId: null, name: 'Supervised' },
    { id: 6n, userId: 60n, name: 'Trusted' },
  ];

  test('keeps role employees and the session user employee only', () => {
    const result = filterPosEmployees({
      employees,
      roleSets: {
        managerEmployeeIds: [2n],
        cashierEmployeeIds: [3n],
        restrictiveEmployeeIds: [4n],
        supervisedEmployeeIds: [5n],
      },
      currentUserId: 60n,
    });
    expect(result.map((employee) => employee.name)).toEqual([
      'Admin',
      'Employee1',
      'Restrictive',
      'Supervised',
      'Trusted',
    ]);
  });

  test('excludes employees neither in a role nor the session user', () => {
    const result = filterPosEmployees({
      employees,
      roleSets: {
        managerEmployeeIds: [2n],
        cashierEmployeeIds: [3n],
        restrictiveEmployeeIds: [4n],
        supervisedEmployeeIds: [5n],
      },
      currentUserId: null,
    });
    expect(result.map((employee) => employee.id)).toEqual([2n, 3n, 4n, 5n]);
  });
});

describe('hasEmployeeRole', () => {
  test('hasEmployeeRole returns true for every role without module_pos_hr', () => {
    for (const role of EMPLOYEE_ROLES) {
      expect(hasEmployeeRole(false, role, ['manager'])).toBe(true);
    }
    expect(hasEmployeeRole(false, null, ['manager'])).toBe(true);
  });

  test('hasEmployeeRole checks the listed roles with module_pos_hr', () => {
    expect(hasEmployeeRole(true, 'cashier', ['cashier', 'manager'])).toBe(true);
    expect(hasEmployeeRole(true, 'supervised', ['cashier', 'manager'])).toBe(false);
    expect(hasEmployeeRole(true, undefined, ['cashier'])).toBe(false);
  });
});
