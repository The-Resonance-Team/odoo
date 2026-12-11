import { describe, expect, test } from 'bun:test';

import {
  computePaymentPartnerBankId,
  planApprove,
  planRefuse,
  planSubmit,
} from '@odoo/addon-hr-expense';

// Odoo 20 source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee): action_submit :1408-1420, action_approve :1427-1435,
// action_refuse :1437-1442 and action_pay :1444-1448.
// Odoo cases: addons/hr_expense/tests/test_expenses.py:88-100,214,
// 1403-1441; test_expenses_access_rights.py:44-51; test_expenses_states.py:
// 31-52,196-204.

const submitExpense = {
  id: 1n,
  employeeId: 20n as bigint | null,
  managerId: null as bigint | null,
  employeeExpenseManagerId: null as bigint | null,
  employeeUserId: 21n as bigint | null,
  canApprove: false,
  defaultResponsibleId: null as bigint | null,
};

describe('planSubmit (action_submit, :1408-1420)', () => {
  // test_expenses_access_rights.py:44-51: the employee submits their own expense.
  test('the employee submits their own expense without approve rights', () => {
    expect(planSubmit({ userEmployeeId: 20n, expenses: [submitExpense] })).toMatchObject({
      action: 'submit',
    });
  });

  test('another employee without approve rights is refused', () => {
    expect(planSubmit({ userEmployeeId: 21n, expenses: [submitExpense] })).toEqual({
      action: 'error',
      error: 'not-permitted',
      expenseId: 1n,
    });
  });

  test('an approver submits someone else expense', () => {
    expect(
      planSubmit({ userEmployeeId: 21n, expenses: [{ ...submitExpense, canApprove: true }] }),
    ).toMatchObject({ action: 'submit' });
  });

  test('a missing manager takes the default responsible', () => {
    expect(
      planSubmit({
        userEmployeeId: 20n,
        expenses: [{ ...submitExpense, defaultResponsibleId: 5n, employeeExpenseManagerId: 6n }],
      }),
    ).toEqual({
      action: 'submit',
      managerAssignments: [{ expenseId: 1n, managerId: 5n }],
      submittedIds: [1n],
      autovalidatedIds: [],
    });
  });

  // test_expenses_states.py:196-204: no approver on the employee nor the
  // expense auto-validates instead of submitting.
  test('an expense with no approver is auto-validated', () => {
    expect(planSubmit({ userEmployeeId: 20n, expenses: [submitExpense] })).toMatchObject({
      submittedIds: [],
      autovalidatedIds: [1n],
    });
  });

  test('auto-validated and submitted expenses are separated', () => {
    expect(
      planSubmit({
        userEmployeeId: 20n,
        expenses: [
          { ...submitExpense, id: 1n },
          { ...submitExpense, id: 2n, managerId: 5n },
        ],
      }),
    ).toMatchObject({ submittedIds: [2n], autovalidatedIds: [1n] });
  });

  test('an employee expense manager or a manager keeps the submitted state', () => {
    expect(
      planSubmit({
        userEmployeeId: 20n,
        expenses: [{ ...submitExpense, employeeExpenseManagerId: 5n }],
      }),
    ).toMatchObject({ submittedIds: [1n], autovalidatedIds: [] });
    expect(
      planSubmit({ userEmployeeId: 20n, expenses: [{ ...submitExpense, managerId: 5n }] }),
    ).toMatchObject({ submittedIds: [1n], autovalidatedIds: [] });
  });

  test('a manager who is the employee user auto-validates', () => {
    expect(
      planSubmit({
        userEmployeeId: 20n,
        expenses: [{ ...submitExpense, managerId: 21n, employeeUserId: 21n }],
      }),
    ).toMatchObject({ submittedIds: [], autovalidatedIds: [1n] });
  });

  test('an existing manager is not assigned again', () => {
    expect(
      planSubmit({ userEmployeeId: 20n, expenses: [{ ...submitExpense, managerId: 5n }] }),
    ).toMatchObject({ managerAssignments: [] });
  });
});

const groups = {
  hasTeamApproverGroup: false,
  hasUserGroup: false,
  hasManagerGroup: false,
  hasAccountInvoiceGroup: false,
  isSuperuser: false,
  userId: 7n,
  validCompanyIds: [1n],
};

const approvable = {
  ...groups,
  companyId: 1n as bigint | null,
  employeeId: 20n as bigint | null,
  employeeUserId: 21n as bigint | null,
  employeeExpenseManagerId: null as bigint | null,
  employeeParentUserId: null as bigint | null,
  employeeDepartmentManagerUserId: null as bigint | null,
  managerId: null as bigint | null,
  employeeIdsUnderUser: [] as bigint[],
};

describe('planApprove (action_approve, :1427-1435)', () => {
  test('a blocked approval returns the reasons', () => {
    expect(
      planApprove({
        expenses: [{ ...approvable, hasTeamApproverGroup: true, employeeUserId: 7n }],
        duplicates: [],
      }),
    ).toEqual({ action: 'error', reasons: ['own-expense'] });
  });

  test('a live duplicate opens the wizard', () => {
    expect(
      planApprove({
        expenses: [{ ...approvable, hasTeamApproverGroup: true, hasUserGroup: true }],
        duplicates: [
          { id: 2n, state: 'submitted' },
          { id: 3n, state: 'draft' },
          { id: 4n, state: 'in_payment' },
        ],
      }),
    ).toEqual({ action: 'duplicate-wizard', expenseIds: [2n, 4n] });
  });

  test('no live duplicate approves directly', () => {
    expect(
      planApprove({
        expenses: [{ ...approvable, hasTeamApproverGroup: true, hasUserGroup: true }],
        duplicates: [
          { id: 2n, state: 'draft' },
          { id: 3n, state: 'refused' },
          { id: 4n, state: null },
        ],
      }),
    ).toEqual({ action: 'approve' });
  });
});

describe('planRefuse (action_refuse, :1437-1442)', () => {
  // test_expenses.py:1403-1441: a mixed selection names only the invalid
  // (own) expense.
  test('a mixed selection reports only the blocked expense', () => {
    expect(
      planRefuse([
        { ...approvable, id: 1n, hasTeamApproverGroup: true, employeeUserId: 7n },
        { ...approvable, id: 2n, hasTeamApproverGroup: true, hasUserGroup: true },
      ]),
    ).toEqual({ action: 'error', reasons: ['own-expense'] });
  });

  test('a valid selection opens the wizard over every id', () => {
    expect(
      planRefuse([
        { ...approvable, id: 1n, hasTeamApproverGroup: true, hasUserGroup: true },
        { ...approvable, id: 2n, hasTeamApproverGroup: true, hasUserGroup: true },
      ]),
    ).toEqual({ action: 'wizard', expenseIds: [1n, 2n] });
  });
});

describe('computePaymentPartnerBankId (action_pay, :1444-1448)', () => {
  test('one bank account is passed, none or several are not', () => {
    expect(computePaymentPartnerBankId([4n])).toBe(4n);
    expect(computePaymentPartnerBankId([])).toBeNull();
    expect(computePaymentPartnerBankId([4n, 5n])).toBeNull();
  });
});
