import { describe, expect, test } from 'bun:test';

import {
  checkCanApprove,
  checkCanCreateMove,
  checkCanRefuse,
  checkCanResetApproval,
  doApprove,
  doRefuse,
  doResetApproval,
} from '@odoo/addon-hr-expense';

// Odoo 20 source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee): _check_can_approve :1653-1657, _check_can_refuse :1710-1713,
// _check_can_reset_approval :1715-1719, _check_can_create_move :1721-1726,
// _do_approve :1728-1737, _do_reset_approval :1818-1820, _do_refuse
// :1822-1839.
// Odoo cases: addons/hr_expense/tests/test_expenses_access_rights.py:75-130,
// test_expenses.py:1403-1441 and test_expenses_states.py:31-204.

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

describe('checkCanApprove / checkCanRefuse (:1653-1713)', () => {
  test('no reason when every expense is approvable', () => {
    const values = [{ ...approvable, hasTeamApproverGroup: true, hasUserGroup: true }];
    expect(checkCanApprove(values)).toEqual([]);
    expect(checkCanRefuse(values)).toEqual([]);
  });

  // test_expenses_access_rights.py:88-107: own expense and outside department.
  test('the reasons come back in recordset order', () => {
    expect(
      checkCanApprove([
        { ...approvable, hasTeamApproverGroup: true, employeeUserId: 7n },
        { ...approvable, hasTeamApproverGroup: true },
        { ...approvable, companyId: 2n },
      ]),
    ).toEqual(['own-expense', 'not-your-department', 'company']);
  });

  test('refusal reports the same reasons as approval', () => {
    expect(
      checkCanRefuse([{ ...approvable, hasTeamApproverGroup: true, employeeUserId: 7n }]),
    ).toEqual(['own-expense']);
  });
});

describe('checkCanResetApproval (_check_can_reset_approval, :1715-1719)', () => {
  test('every expense needs the reset right', () => {
    expect(checkCanResetApproval({ canReset: [true, false], moveStates: [null] })).toBe(
      'cannot-reset',
    );
  });

  test('only draft or missing moves can be reset', () => {
    expect(checkCanResetApproval({ canReset: [true], moveStates: [null, 'draft'] })).toBeNull();
    expect(checkCanResetApproval({ canReset: [true], moveStates: ['posted'] })).toBe(
      'linked-to-journal-entry',
    );
    expect(checkCanResetApproval({ canReset: [true], moveStates: ['cancel'] })).toBe(
      'linked-to-journal-entry',
    );
  });
});

describe('checkCanCreateMove (_check_can_create_move, :1721-1726)', () => {
  test('only approved expenses with a payment mode get a move', () => {
    expect(checkCanCreateMove([{ state: 'draft', paymentMode: 'own_account' }])).toBe(
      'not-approved',
    );
    expect(checkCanCreateMove([{ state: 'approved', paymentMode: null }])).toBe(
      'missing-payment-mode',
    );
    expect(checkCanCreateMove([{ state: 'approved', paymentMode: 'company_account' }])).toBeNull();
  });
});

describe('doApprove (_do_approve, :1728-1737)', () => {
  // test_expenses_states.py:47-52: approving writes the approval stamp.
  test('only submitted and draft expenses are approved', () => {
    expect(
      doApprove({
        expenses: [
          { id: 1n, state: 'submitted' },
          { id: 2n, state: 'draft' },
          { id: 3n, state: 'approved' },
          { id: 4n, state: 'paid' },
        ],
        userId: 7n,
        now: '2026-01-01 10:00:00',
      }),
    ).toEqual({
      expenseIds: [1n, 2n],
      values: { approvalState: 'approved', managerId: 7n, approvalDate: '2026-01-01 10:00:00' },
    });
  });
});

describe('doResetApproval (_do_reset_approval, :1818-1820)', () => {
  test('clears the approval stamp and the move link', () => {
    expect(doResetApproval()).toEqual({
      approvalState: null,
      approvalDate: null,
      lastNotificationDate: null,
      accountMoveId: null,
    });
  });
});

describe('doRefuse (_do_refuse, :1822-1839)', () => {
  test('a non-draft move blocks the refusal', () => {
    expect(doRefuse([{ id: 1n, state: 'posted' }])).toEqual({
      action: 'error',
      error: 'linked-to-journal-entry',
    });
  });

  test('draft moves are unlinked and the state becomes refused', () => {
    expect(
      doRefuse([
        { id: 1n, state: 'draft' },
        { id: 2n, state: 'draft' },
      ]),
    ).toEqual({ action: 'refuse', draftMoveIds: [1n, 2n], approvalState: 'refused' });
    expect(doRefuse([])).toEqual({ action: 'refuse', draftMoveIds: [], approvalState: 'refused' });
  });
});
