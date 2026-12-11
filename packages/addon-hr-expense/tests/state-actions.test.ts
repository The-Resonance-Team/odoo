import { describe, expect, test } from 'bun:test';

import { planCapReimbursement, planReset } from '@odoo/addon-hr-expense';

// Odoo 20 source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee): action_reset :1450-1462 and
// action_cap_reimbursement_to_policy :1464-1499.
// Odoo cases: addons/hr_expense/tests/test_expenses.py:214,
// test_expenses_access_rights.py:44-51 and
// test_expense_job_position_limits.py:123-161.

describe('planReset (action_reset, :1450-1462)', () => {
  const draftMove = { id: 1n, state: 'draft' as string | null, invoiceDate: '2026-01-01' };

  // test_expenses_access_rights.py:44-51: the employee resets their own
  // submitted expense when no move blocks it.
  test('a blocked reset returns the guard reason first', () => {
    expect(planReset({ canReset: [false], moves: [] })).toEqual({
      action: 'error',
      error: 'cannot-reset',
    });
    expect(planReset({ canReset: [true], moves: [{ ...draftMove, state: 'posted' }] })).toEqual({
      action: 'error',
      error: 'linked-to-journal-entry',
    });
  });

  // test_expenses.py:214: after unlinking the moves, action_reset succeeds.
  // The guard refuses any non-draft move, so only draft moves reach the plan.
  test('draft moves are unlinked before the reset', () => {
    expect(
      planReset({
        canReset: [true, true],
        moves: [draftMove, { id: 2n, state: 'draft', invoiceDate: '2026-01-02' }],
      }),
    ).toEqual({ action: 'reset', draftMoveIds: [1n, 2n], reverseMoves: [] });
  });

  test('no move leaves nothing to reverse or unlink', () => {
    expect(planReset({ canReset: [true], moves: [] })).toEqual({
      action: 'reset',
      draftMoveIds: [],
      reverseMoves: [],
    });
  });
});

const splitInput = {
  name: 'Breakfast',
  productId: 10n,
  totalAmountCurrency: 150,
  currencyDecimalPlaces: 2,
  taxIds: [] as number[],
  currencyId: 1n,
  companyId: 1n,
  analyticDistribution: null,
  employeeId: 20n,
  approvalState: 'submitted' as const,
  approvalDate: null,
  managerId: 5n,
  expenseId: 1n,
};

const cap = {
  cannotApproveReason: null,
  state: 'submitted' as string | null,
  isExpenseExceedingJobPositionLimit: true,
  expenseJobPositionLimitAmountCurrency: 100,
  totalAmountCurrency: 150,
  currencyRounding: 0.01,
  split: splitInput,
};

describe('planCapReimbursement (action_cap_reimbursement_to_policy, :1464-1499)', () => {
  test('a non-approvable expense is refused first', () => {
    expect(planCapReimbursement({ ...cap, cannotApproveReason: 'own-expense' })).toEqual({
      action: 'error',
      error: 'cannot-approve',
    });
  });

  test('only a submitted expense over the limit is capped', () => {
    expect(planCapReimbursement({ ...cap, state: 'draft' })).toEqual({
      action: 'error',
      error: 'not-submitted-or-not-exceeding',
    });
    expect(planCapReimbursement({ ...cap, isExpenseExceedingJobPositionLimit: false })).toEqual({
      action: 'error',
      error: 'not-submitted-or-not-exceeding',
    });
  });

  // test_expense_job_position_limits.py:123-161: a 150 expense with a 100
  // limit splits into a 100 capped line and a 50 exceeded one.
  test('the limit caps the first line and the excess the second', () => {
    const plan = planCapReimbursement(cap);
    expect(plan).toMatchObject({
      action: 'cap',
      cappedAmountCurrency: 100,
      exceededAmountCurrency: 50,
    });
    if (plan.action !== 'cap') throw new Error('expected a cap plan');
    expect(plan.splitValues.map((line) => line.totalAmountCurrency)).toEqual([100, 50]);
    expect(plan.splitValues[0]).toMatchObject({
      name: 'Breakfast',
      expenseId: 1n,
      approvalState: 'submitted',
    });
  });

  test('the excess is rounded at the currency', () => {
    const plan = planCapReimbursement({
      ...cap,
      totalAmountCurrency: 100.006,
      split: { ...splitInput, totalAmountCurrency: 100.006 },
    });
    if (plan.action !== 'cap') throw new Error('expected a cap plan');
    expect(plan.exceededAmountCurrency).toBe(0.01);
  });
});
