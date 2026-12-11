import { describe, expect, test } from 'bun:test';

import { computeState } from '@odoo/addon-hr-expense';

// Odoo 20 source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee), _compute_state :520-559.
// Odoo cases: addons/hr_expense/tests/test_expenses_states.py.

const base = {
  move: null,
  paymentMode: 'own_account' as string | null,
  hasExistingBill: false,
  amountResidual: 0,
  companyCurrencyRounding: 0.01,
  approvalState: null,
  // account.move._get_invoice_in_payment_state(); the accountant module
  // extends it to 'in_payment'.
  invoiceInPaymentState: 'in_payment',
};

describe('computeState (_compute_state, :520-559)', () => {
  // test_expenses_states.py:33-43: draft, then submitted.
  test('without a move the approval state rules, draft by default', () => {
    expect(computeState(base)).toBe('draft');
    expect(computeState({ ...base, approvalState: 'submitted' })).toBe('submitted');
    expect(computeState({ ...base, approvalState: 'refused' })).toBe('refused');
  });

  // test_expenses_states.py:47-52: approve creates draft moves.
  test('a draft move is approved, a company-paid expense is paid', () => {
    const move = { state: 'draft', paymentState: 'not_paid', originPaymentState: null };
    expect(computeState({ ...base, move })).toBe('approved');
    expect(computeState({ ...base, move, paymentMode: 'company_account' })).toBe('paid');
  });

  // test_expenses_states.py:57-63: posted, nothing paid yet.
  test('a posted unpaid move stays approved for the employee and posted for the company', () => {
    const move = { state: 'posted', paymentState: 'not_paid', originPaymentState: null };
    expect(computeState({ ...base, move })).toBe('approved');
    expect(computeState({ ...base, move, paymentMode: 'company_account' })).toBe('paid');
  });

  // test_expenses_states.py:72-84: a cancelled move is paid.
  test('a cancelled move is paid', () => {
    expect(
      computeState({
        ...base,
        move: { state: 'cancel', paymentState: 'not_paid', originPaymentState: null },
      }),
    ).toBe('paid');
  });

  // test_expenses_states.py:127-137: fully paid.
  test('a fully paid move is in the payment state', () => {
    expect(
      computeState({
        ...base,
        move: { state: 'posted', paymentState: 'paid', originPaymentState: null },
      }),
    ).toBe('paid');
  });

  // test_expenses_states.py:140-157: partial payments with a residual.
  test('a partial payment with a residual is in payment, without one it is paid', () => {
    const move = { state: 'posted', paymentState: 'partial', originPaymentState: null };
    expect(computeState({ ...base, move, amountResidual: 999 })).toBe('in_payment');
    expect(computeState({ ...base, move, amountResidual: 0 })).toBe('paid');
  });

  test('the residual is compared at the currency rounding', () => {
    const move = { state: 'posted', paymentState: 'partial', originPaymentState: null };
    expect(computeState({ ...base, move, amountResidual: 0.004 })).toBe('paid');
    expect(computeState({ ...base, move, amountResidual: 0.006 })).toBe('in_payment');
  });

  test('an in-payment move is in the payment state', () => {
    expect(
      computeState({
        ...base,
        move: { state: 'posted', paymentState: 'in_payment', originPaymentState: null },
      }),
    ).toBe('in_payment');
  });

  test('an existing bill is paid when its payment is reconciled, else in payment', () => {
    expect(
      computeState({
        ...base,
        hasExistingBill: true,
        move: { state: 'posted', paymentState: 'not_paid', originPaymentState: 'reconciled' },
      }),
    ).toBe('paid');
    expect(
      computeState({
        ...base,
        hasExistingBill: true,
        move: { state: 'posted', paymentState: 'not_paid', originPaymentState: 'posted' },
      }),
    ).toBe('in_payment');
  });

  // test_expenses_states.py:175-193: a company-paid expense stays paid when
  // its move is reset to draft.
  test('a company-paid expense with a move is paid whatever the move state', () => {
    expect(
      computeState({
        ...base,
        paymentMode: 'company_account',
        move: { state: 'draft', paymentState: 'not_paid', originPaymentState: null },
      }),
    ).toBe('paid');
  });
});
