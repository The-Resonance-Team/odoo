import { describe, expect, test } from 'bun:test';

import { checkO2oPayment, checkRequiredFields } from '@odoo/addon-hr-expense';

// Odoo 20 source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee), _check_required_fields :339-361 and _check_o2o_payment
// :364-367.
// Odoo cases: addons/hr_expense/tests/test_expenses.py:668-716
// (test_corner_case_expense_submitted_cannot_be_zero) and
// test_expenses_mail_import.py:219-232 (a submitted expense without product).

const base = {
  state: 'submitted' as string | null,
  name: 'Breakfast' as string | null,
  productId: 10n as bigint | null,
  employeeId: 20n as bigint | null,
  totalAmount: 100,
  companyCurrencyRounding: 0.01,
  totalAmountCurrency: 100,
  currencyRounding: 0.01,
};

describe('checkRequiredFields (_check_required_fields, :339-361)', () => {
  test('draft expenses are skipped', () => {
    expect(
      checkRequiredFields({
        ...base,
        state: 'draft',
        name: null,
        productId: null,
        employeeId: null,
        totalAmount: 0,
        totalAmountCurrency: 0,
      }),
    ).toEqual([]);
  });

  test('a complete non-draft expense passes', () => {
    expect(checkRequiredFields(base)).toEqual([]);
  });

  // test_expenses_mail_import.py:219-232: submitting a mail-imported expense
  // without product raises "Select a product to proceed."
  test('a non-draft expense needs a description and a product', () => {
    expect(checkRequiredFields({ ...base, name: null, productId: null })).toEqual([
      'description-and-product',
    ]);
    expect(checkRequiredFields({ ...base, name: null })).toEqual(['description']);
    expect(checkRequiredFields({ ...base, productId: null })).toEqual(['product']);
  });

  test('a refused expense does not need a product, but still a description', () => {
    expect(checkRequiredFields({ ...base, state: 'refused', productId: null })).toEqual([]);
    expect(checkRequiredFields({ ...base, state: 'refused', name: null, productId: null })).toEqual(
      ['description'],
    );
  });

  test('the employee is required', () => {
    expect(checkRequiredFields({ ...base, employeeId: null })).toEqual(['employee']);
  });

  // test_expenses.py:668-716: a submitted expense cannot have a zero total.
  test('a zero total in either currency is refused', () => {
    expect(checkRequiredFields({ ...base, totalAmount: 0 })).toEqual(['zero-total']);
    expect(checkRequiredFields({ ...base, totalAmountCurrency: 0 })).toEqual(['zero-total']);
    expect(checkRequiredFields({ ...base, totalAmount: 0.006 })).toEqual([]);
  });

  test('the errors keep the source order', () => {
    expect(checkRequiredFields({ ...base, name: null, employeeId: null, totalAmount: 0 })).toEqual([
      'description',
      'employee',
      'zero-total',
    ]);
  });
});

describe('checkO2oPayment (_check_o2o_payment, :364-367)', () => {
  test('one payment backs at most one expense', () => {
    expect(checkO2oPayment({ linkedExpenseCount: 2 })).toBe('multiple-expenses');
    expect(checkO2oPayment({ linkedExpenseCount: 1 })).toBeNull();
    expect(checkO2oPayment({ linkedExpenseCount: 0 })).toBeNull();
  });
});
