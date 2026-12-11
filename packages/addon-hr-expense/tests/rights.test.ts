import { describe, expect, test } from 'bun:test';

import {
  computeCanApprove,
  computeCanEditAccount,
  computeCanReset,
  computeIsEditable,
  getCannotApproveReason,
} from '@odoo/addon-hr-expense';

// Odoo 20 source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee), the security computes :385-447, :956-1006 and
// _get_cannot_approve_reason :1659-1714.
// Odoo cases: addons/hr_expense/tests/test_expenses_access_rights.py.

const groups = {
  hasTeamApproverGroup: false,
  hasUserGroup: false,
  hasManagerGroup: false,
  hasAccountInvoiceGroup: false,
  isSuperuser: false,
  userId: 7n,
  validCompanyIds: [1n],
};

const expense = {
  companyId: 1n,
  state: 'draft' as string | null,
  accountMoveState: null as string | null,
  isOwnExpense: false,
  employeeId: 20n,
  managerId: null as bigint | null,
  employeeExpenseManagerId: null as bigint | null,
  employeeParentUserId: null as bigint | null,
  employeeDepartmentManagerUserId: null as bigint | null,
  employeeIdsUnderUser: [] as bigint[],
};

describe('computeIsEditable (_compute_is_editable, :385-447)', () => {
  // test_expenses_access_rights.py:349-373: an expense without employee in
  // the current company is editable, and stays so after switching company.
  test('a draft without employee is editable', () => {
    expect(
      computeIsEditable({ ...groups, ...expense, employeeId: null, isOwnExpense: false }),
    ).toBe(true);
  });

  // test_expenses_access_rights.py:16-51: the employee edits and resets
  // their own expense.
  test('the owner edits their own draft but not a submitted one', () => {
    expect(computeIsEditable({ ...groups, ...expense, isOwnExpense: true })).toBe(true);
    expect(
      computeIsEditable({ ...groups, ...expense, isOwnExpense: true, state: 'submitted' }),
    ).toBe(false);
  });

  test('an HR admin edits any open expense, and a superuser any expense', () => {
    expect(
      computeIsEditable({ ...groups, ...expense, hasManagerGroup: true, state: 'approved' }),
    ).toBe(true);
    expect(
      computeIsEditable({
        ...groups,
        ...expense,
        isSuperuser: true,
        state: 'paid',
        accountMoveState: 'posted',
      }),
    ).toBe(true);
  });

  test('a posted move locks the expense unless superuser', () => {
    expect(
      computeIsEditable({ ...groups, ...expense, state: 'approved', accountMoveState: 'posted' }),
    ).toBe(false);
  });

  test('no company locks the expense, even for an HR admin', () => {
    expect(
      computeIsEditable({ ...groups, ...expense, companyId: null, hasManagerGroup: true }),
    ).toBe(false);
  });

  test('a designated or employee manager edits someone else expense', () => {
    expect(computeIsEditable({ ...groups, ...expense, state: 'approved', managerId: 7n })).toBe(
      true,
    );
    expect(
      computeIsEditable({
        ...groups,
        ...expense,
        state: 'approved',
        employeeExpenseManagerId: 7n,
      }),
    ).toBe(true);
    expect(
      computeIsEditable({
        ...groups,
        ...expense,
        state: 'approved',
        employeeDepartmentManagerUserId: 7n,
      }),
    ).toBe(true);
    expect(computeIsEditable({ ...groups, ...expense, state: 'approved', managerId: 8n })).toBe(
      false,
    );
  });

  test('an all approver or a manager of the employee edits others', () => {
    expect(
      computeIsEditable({ ...groups, ...expense, state: 'approved', hasUserGroup: true }),
    ).toBe(true);
    expect(
      computeIsEditable({
        ...groups,
        ...expense,
        state: 'approved',
        employeeIdsUnderUser: [20n],
      }),
    ).toBe(true);
  });

  test('an owner never edits through the approver branch', () => {
    expect(
      computeIsEditable({
        ...groups,
        ...expense,
        state: 'approved',
        isOwnExpense: true,
        hasUserGroup: true,
      }),
    ).toBe(false);
  });
});

describe('computeCanReset (_compute_can_reset, :956-981)', () => {
  const reset = {
    ...groups,
    companyId: 1n,
    state: 'submitted' as string | null,
    employeeId: 20n,
    employeeExpenseManagerId: null as bigint | null,
    employeeUserId: null as bigint | null,
    employeeIdsUnderUser: [] as bigint[],
  };

  // test_expenses_access_rights.py:44-51: the employee resets their own
  // submitted expense.
  test('the employee resets their own draft or submitted expense', () => {
    expect(computeCanReset({ ...reset, employeeUserId: 7n })).toBe(true);
    expect(computeCanReset({ ...reset, employeeUserId: 7n, state: 'approved' })).toBe(false);
  });

  test('the expense manager and all approvers reset', () => {
    expect(computeCanReset({ ...reset, employeeExpenseManagerId: 7n })).toBe(true);
    expect(computeCanReset({ ...reset, hasUserGroup: true, hasManagerGroup: true })).toBe(true);
    expect(computeCanReset({ ...reset, hasUserGroup: true })).toBe(false);
  });

  test('a subordinate approver and a superuser reset', () => {
    expect(computeCanReset({ ...reset, employeeIdsUnderUser: [20n] })).toBe(true);
    expect(computeCanReset({ ...reset, isSuperuser: true })).toBe(true);
  });

  test('a company outside the allowed ones cannot reset', () => {
    expect(computeCanReset({ ...reset, companyId: 2n, isSuperuser: true })).toBe(false);
    expect(computeCanReset({ ...reset, companyId: null, isSuperuser: true })).toBe(false);
  });
});

describe('computeCanEditAccount (_compute_can_edit_account, :983-990)', () => {
  test('an invoicing user edits an approved, not posted expense', () => {
    expect(
      computeCanEditAccount({
        hasAccountInvoiceGroup: true,
        state: 'approved',
        accountMoveState: 'draft',
      }),
    ).toBe(true);
    expect(
      computeCanEditAccount({
        hasAccountInvoiceGroup: true,
        state: 'approved',
        accountMoveState: 'posted',
      }),
    ).toBe(false);
    expect(
      computeCanEditAccount({
        hasAccountInvoiceGroup: true,
        state: 'draft',
        accountMoveState: null,
      }),
    ).toBe(false);
  });

  test('without the invoicing group nothing is editable', () => {
    expect(
      computeCanEditAccount({
        hasAccountInvoiceGroup: false,
        state: 'approved',
        accountMoveState: 'draft',
      }),
    ).toBe(false);
  });
});

describe('getCannotApproveReason / computeCanApprove (:1659-1714, :992-996)', () => {
  const approve = {
    ...groups,
    companyId: 1n,
    employeeId: 20n,
    employeeUserId: 21n,
    employeeExpenseManagerId: null as bigint | null,
    employeeParentUserId: null as bigint | null,
    employeeDepartmentManagerUserId: null as bigint | null,
    managerId: null as bigint | null,
    employeeIdsUnderUser: [] as bigint[],
  };

  // test_expenses_access_rights.py:75-85: a user cannot approve their own
  // expense.
  test('an own expense is refused', () => {
    expect(
      getCannotApproveReason({ ...approve, hasTeamApproverGroup: true, employeeUserId: 7n }),
    ).toBe('own-expense');
  });

  // test_expenses_access_rights.py:87-107: a team approver does not approve
  // an employee he does not manage.
  test('a team approver outside the department is refused', () => {
    expect(getCannotApproveReason({ ...approve, hasTeamApproverGroup: true })).toBe(
      'not-your-department',
    );
  });

  test('a non team approver is refused first', () => {
    expect(getCannotApproveReason(approve)).toBe('not-team-approver');
  });

  test('an invalid company is refused first', () => {
    expect(
      getCannotApproveReason({
        ...approve,
        companyId: 2n,
        hasManagerGroup: true,
        hasTeamApproverGroup: true,
      }),
    ).toBe('company');
  });

  test('an HR admin or an approver approves', () => {
    expect(
      getCannotApproveReason({ ...approve, hasManagerGroup: true, hasTeamApproverGroup: true }),
    ).toBeNull();
    expect(
      getCannotApproveReason({ ...approve, hasUserGroup: true, hasTeamApproverGroup: true }),
    ).toBeNull();
    expect(computeCanApprove({ ...approve, hasTeamApproverGroup: true, managerId: 7n })).toBe(true);
    expect(computeCanApprove({ ...approve, hasTeamApproverGroup: true })).toBe(false);
  });

  test('a subordinate approver or the expense manager approves', () => {
    expect(
      getCannotApproveReason({
        ...approve,
        hasTeamApproverGroup: true,
        employeeIdsUnderUser: [20n],
      }),
    ).toBeNull();
    expect(
      getCannotApproveReason({
        ...approve,
        hasTeamApproverGroup: true,
        employeeExpenseManagerId: 7n,
      }),
    ).toBeNull();
  });
});
