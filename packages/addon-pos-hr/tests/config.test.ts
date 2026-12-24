import { describe, expect, test } from 'bun:test';

import {
  buildEmployeeDomain,
  buildPartnerWorkContactDomain,
  checkEmployeeUnlink,
  planEmployeeConfigCleanup,
  planPosConfigWrite,
  planSettingsCreateVals,
  resolveManagerEmployees,
  selectManagerEmployeeIdsForCompany,
  shouldSkipEmployeePosCleanup,
} from '../index';

// Odoo 20 source: pos_config.py:41-110, res_config_settings.py:26-34,
// res_partner.py:10-21, hr_employee.py:79-125. Odoo tests:
// tests/test_res_config_settings.py, tests/test_point_of_sale_flow.py.

const companyDomain = [['company_id', '=', 1n]] as const;

describe('domain builders', () => {
  test('buildEmployeeDomain ORs user id with all role employee ids', () => {
    expect(
      buildEmployeeDomain({
        userId: 7n,
        roleEmployeeIds: [2n, 2n, 3n, 4n, 5n],
        companyDomain: [...companyDomain],
      }),
    ).toEqual([
      '&',
      ['company_id', '=', 1n],
      '|',
      ['user_id', '=', 7n],
      ['id', 'in', [2n, 3n, 4n, 5n]],
    ]);
  });

  test('buildPartnerWorkContactDomain includes work contacts only when enabled', () => {
    const base = [['active', '=', true]] as const;
    expect(
      buildPartnerWorkContactDomain({
        baseDomain: base,
        modulePosHr: true,
        workContactIds: [10n, 11n],
      }),
    ).toEqual(['|', ['active', '=', true], ['id', 'in', [10n, 11n]]]);
    expect(
      buildPartnerWorkContactDomain({
        baseDomain: base,
        modulePosHr: false,
        workContactIds: [10n],
      }),
    ).toEqual(base);
    expect(
      buildPartnerWorkContactDomain({
        baseDomain: base,
        modulePosHr: true,
        workContactIds: [],
      }),
    ).toEqual(base);
  });
});

describe('manager employee resolution (pos_config.write)', () => {
  const users = [
    {
      id: 20n,
      name: 'Zed',
      login: 'zed',
      companyIds: [1n],
      employeeId: null,
    },
    {
      id: 21n,
      name: 'Amy',
      login: 'amy',
      companyIds: [1n],
      employeeId: null,
    },
    {
      id: 22n,
      name: 'Branch',
      login: 'branch',
      companyIds: [2n],
      employeeId: 9n,
    },
    {
      id: 23n,
      name: 'Main',
      login: 'main',
      companyIds: [1n, 2n],
      employeeId: 4n,
    },
  ];

  test('selects employees of POS manager users of the config company', () => {
    expect(selectManagerEmployeeIdsForCompany(users, 1n)).toEqual([4n]);
    expect(selectManagerEmployeeIdsForCompany(users, 2n)).toEqual([9n, 4n]);
  });

  test('creates an employee for the first sorted user when none exists', () => {
    const withoutEmployees = users.map((user) => ({ ...user, employeeId: null }));
    expect(resolveManagerEmployees({ companyId: 1n, groupUsers: withoutEmployees })).toEqual({
      allowedEmployeeIds: [],
      employeeToCreateForUserId: 21n,
    });
  });

  test('preserves current managers on later writes', () => {
    expect(
      resolveManagerEmployees({
        companyId: 1n,
        groupUsers: users,
        currentManagerEmployeeIds: [8n, 4n],
        preserveCurrent: true,
      }).allowedEmployeeIds,
    ).toEqual([4n, 8n]);
  });
});

describe('planPosConfigWrite', () => {
  test('preserves current manager employees when manager field is absent', () => {
    const plan = planPosConfigWrite({
      vals: { name: 'Config', cashier_employee_ids: [[4, 3n]] },
      allowedEmployeeIds: [2n],
      currentManagerEmployeeIds: [4n],
      isSuperuser: true,
    });
    expect(plan.writeVals.manager_employee_ids).toEqual([
      [4, 2n],
      [4, 4n],
    ]);
    expect(plan.writeVals.cashier_employee_ids).toEqual([[4, 3n]]);
    expect(plan.sudoVals).toEqual({});
  });

  test('does not preserve current managers when manager field is supplied', () => {
    const plan = planPosConfigWrite({
      vals: { manager_employee_ids: [[4, 4n]] },
      allowedEmployeeIds: [2n],
      currentManagerEmployeeIds: [8n],
      isSuperuser: true,
    });
    expect(plan.writeVals.manager_employee_ids).toEqual([
      [4, 4n],
      [4, 2n],
    ]);
  });

  test('does not mutate input vals in multi-config writes', () => {
    const vals = { name: 'Multi-write', manager_employee_ids: [[4, 4n]] };
    const plan = planPosConfigWrite({
      vals,
      allowedEmployeeIds: [2n],
      currentManagerEmployeeIds: [8n],
      isSuperuser: true,
    });
    expect(vals).toEqual({ name: 'Multi-write', manager_employee_ids: [[4, 4n]] });
    expect(plan.writeVals.manager_employee_ids).toEqual([
      [4, 4n],
      [4, 2n],
    ]);
  });

  test('moves command-list role fields into sudoVals when not superuser', () => {
    const plan = planPosConfigWrite({
      vals: { cashier_employee_ids: [], restrictive_employee_ids: [[4, 4n]] },
      allowedEmployeeIds: [2n],
      currentManagerEmployeeIds: [],
      isSuperuser: false,
    });
    expect(plan.sudoVals).toEqual({
      cashier_employee_ids: [],
      restrictive_employee_ids: [[4, 4n]],
      manager_employee_ids: [[4, 2n]],
    });
    expect(plan.writeVals).toEqual({});
  });

  test('keeps empty role lists from settings writes without dropping them', () => {
    const plan = planPosConfigWrite({
      vals: { cashier_employee_ids: [], restrictive_employee_ids: [] },
      allowedEmployeeIds: [],
      currentManagerEmployeeIds: [4n],
      isSuperuser: true,
    });
    expect(plan.writeVals.cashier_employee_ids).toEqual([]);
    expect(plan.writeVals.restrictive_employee_ids).toEqual([]);
    expect(plan.writeVals.manager_employee_ids).toEqual([[4, 4n]]);
  });
});

describe('planSettingsCreateVals', () => {
  test('appends manager link commands when pos_config_id is set', () => {
    const vals = { pos_config_id: 1n, pos_manager_employee_ids: [[4, 3n]] };
    expect(planSettingsCreateVals(vals, [5n, 6n])).toEqual({
      pos_config_id: 1n,
      pos_manager_employee_ids: [
        [4, 3n],
        [4, 5n],
        [4, 6n],
      ],
    });
    expect(vals.pos_manager_employee_ids).toEqual([[4, 3n]]);
  });

  test('leaves vals without pos_config_id unchanged', () => {
    expect(planSettingsCreateVals({ name: 'Settings' }, [5n])).toEqual({ name: 'Settings' });
  });
});
