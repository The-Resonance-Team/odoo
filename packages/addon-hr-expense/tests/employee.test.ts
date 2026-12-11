import { describe, expect, test } from 'bun:test';

import {
  computeEmployeeId,
  computeFromEmployeeId,
  computeIsOwnExpense,
  getDefaultResponsibleForApproval,
  getEmployeeIdsUnderUser,
  getExpenseManagerIds,
} from '@odoo/addon-hr-expense';

// Odoo 20 source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee): _compute_from_employee_id :561-565,
// _get_default_responsible_for_approval :1862-1878, _compute_employee_id
// :876-880, and hr_employee.py:_get_expense_managers :55-61.
// Odoo cases: addons/hr_expense/tests/test_expenses_access_rights.py:349-373
// (employee retrieved after switching company).

const manager = {
  expenseManagerId: null as bigint | null,
  parentUserId: null as bigint | null,
  departmentManagerUserId: null as bigint | null,
};

describe('computeIsOwnExpense (_compute_is_own_expense, :379-383)', () => {
  test('the employee user is the current user', () => {
    expect(computeIsOwnExpense({ employeeUserId: 9n, userId: 9n })).toBe(true);
    expect(computeIsOwnExpense({ employeeUserId: 8n, userId: 9n })).toBe(false);
    expect(computeIsOwnExpense({ employeeUserId: null, userId: 9n })).toBe(false);
  });
});

describe('getExpenseManagerIds (_get_expense_managers, hr_employee.py:55-61)', () => {
  test('the union of expense manager, parent user and department manager user', () => {
    expect(
      [
        ...getExpenseManagerIds({
          expenseManagerId: 1n,
          parentUserId: 2n,
          departmentManagerUserId: 3n,
        }),
      ].sort(),
    ).toEqual([1n, 2n, 3n]);
    expect([...getExpenseManagerIds(manager)]).toEqual([]);
  });
});

describe('getDefaultResponsibleForApproval (:1862-1878)', () => {
  const base = { ...manager, employeeUserId: 9n, departmentManagerHasApproverGroup: false };

  test('the expense manager comes first, unless it is the employee user', () => {
    expect(getDefaultResponsibleForApproval({ ...base, expenseManagerId: 1n })).toBe(1n);
    expect(getDefaultResponsibleForApproval({ ...base, expenseManagerId: 9n })).toBeNull();
  });

  test('the department manager needs the approver group', () => {
    expect(getDefaultResponsibleForApproval({ ...base, departmentManagerUserId: 2n })).toBeNull();
    expect(
      getDefaultResponsibleForApproval({
        ...base,
        departmentManagerUserId: 2n,
        departmentManagerHasApproverGroup: true,
      }),
    ).toBe(2n);
  });

  test('the parent user is the last resort', () => {
    expect(getDefaultResponsibleForApproval({ ...base, parentUserId: 3n })).toBe(3n);
    expect(getDefaultResponsibleForApproval(base)).toBeNull();
  });
});

describe('computeFromEmployeeId (:561-565)', () => {
  test('the department and the default responsible', () => {
    expect(
      computeFromEmployeeId({
        ...manager,
        departmentId: 5n,
        employeeUserId: 9n,
        departmentManagerHasApproverGroup: true,
        departmentManagerUserId: 2n,
      }),
    ).toEqual({ departmentId: 5n, managerId: 2n });
  });
});

describe('computeEmployeeId (:876-880)', () => {
  test('a context default keeps the field untouched', () => {
    expect(computeEmployeeId({ hasDefaultEmployeeId: true, currentUserEmployeeId: 4n })).toEqual({
      assign: false,
      employeeId: null,
    });
  });

  test('otherwise the current user employee in the company is assigned', () => {
    expect(computeEmployeeId({ hasDefaultEmployeeId: false, currentUserEmployeeId: 4n })).toEqual({
      assign: true,
      employeeId: 4n,
    });
    expect(computeEmployeeId({ hasDefaultEmployeeId: false, currentUserEmployeeId: null })).toEqual(
      {
        assign: true,
        employeeId: null,
      },
    );
  });
});

describe('getEmployeeIdsUnderUser (:395-405 and friends)', () => {
  // 1 - 2 - 3 and 1 - 4.
  const childIdsByParentId = new Map<bigint, readonly bigint[]>([
    [1n, [2n, 4n]],
    [2n, [3n]],
  ]);

  test('the subordinates of the user employees, excluding themselves', () => {
    expect(getEmployeeIdsUnderUser({ userEmployeeIds: [1n], childIdsByParentId })).toEqual([
      2n,
      3n,
      4n,
    ]);
  });

  test('the result can be scoped to the expenses employees', () => {
    expect(
      getEmployeeIdsUnderUser({
        userEmployeeIds: [1n],
        childIdsByParentId,
        expenseEmployeeIds: [3n, 5n],
      }),
    ).toEqual([3n]);
  });

  test('a hierarchy cycle terminates', () => {
    const cyclic = new Map<bigint, readonly bigint[]>([
      [1n, [2n]],
      [2n, [1n]],
    ]);
    expect(getEmployeeIdsUnderUser({ userEmployeeIds: [1n], childIdsByParentId: cyclic })).toEqual([
      2n,
    ]);
  });
});
