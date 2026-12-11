import { describe, expect, test } from 'bun:test';

import {
  computeJournalId,
  computePaymentMethodLineId,
  computeSelectablePaymentMethodLineIds,
  getDefaultJournalId,
} from '@odoo/addon-hr-expense';

// Odoo 20 source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee), :826-856 and :998-1006, _get_default_journal :2317-2330.
// Odoo cases: addons/hr_expense/tests/test_expenses.py:614-636
// (test_expense_payment_method).

describe('computeSelectablePaymentMethodLineIds (:831-856)', () => {
  test('the company allowed lines win over the search', () => {
    expect(
      computeSelectablePaymentMethodLineIds({
        companyAllowedIds: [4n, 5n],
        searchedIds: [1n, 2n],
      }),
    ).toEqual([4n, 5n]);
  });

  test('without company lines the searched outbound lines are used', () => {
    expect(
      computeSelectablePaymentMethodLineIds({ companyAllowedIds: [], searchedIds: [1n, 2n] }),
    ).toEqual([1n, 2n]);
  });
});

describe('computePaymentMethodLineId (:826-829)', () => {
  test('the first selectable line, or none', () => {
    expect(computePaymentMethodLineId([4n, 5n])).toBe(4n);
    expect(computePaymentMethodLineId([])).toBeNull();
  });
});

describe('getDefaultJournalId (_get_default_journal, :2317-2330)', () => {
  test('the company expense journal wins, then the closest parent, then the purchase search', () => {
    expect(
      getDefaultJournalId({
        companyExpenseJournalId: 1n,
        closestParentExpenseJournalId: 2n,
        searchedPurchaseJournalId: 3n,
      }),
    ).toBe(1n);
    expect(
      getDefaultJournalId({
        companyExpenseJournalId: null,
        closestParentExpenseJournalId: 2n,
        searchedPurchaseJournalId: 3n,
      }),
    ).toBe(2n);
    expect(
      getDefaultJournalId({
        companyExpenseJournalId: null,
        closestParentExpenseJournalId: null,
        searchedPurchaseJournalId: 3n,
      }),
    ).toBe(3n);
    expect(
      getDefaultJournalId({
        companyExpenseJournalId: null,
        closestParentExpenseJournalId: null,
        searchedPurchaseJournalId: null,
      }),
    ).toBeNull();
  });
});

describe('computeJournalId (_compute_journal_id, :998-1006)', () => {
  test('a company card uses the payment method journal', () => {
    expect(
      computeJournalId({
        paymentMode: 'company_account',
        paymentMethodLineJournalId: 7n,
        defaultJournalId: 8n,
      }),
    ).toBe(7n);
  });

  test('an employee expense uses the default journal', () => {
    expect(
      computeJournalId({
        paymentMode: 'own_account',
        paymentMethodLineJournalId: 7n,
        defaultJournalId: 8n,
      }),
    ).toBe(8n);
  });

  test('another payment mode has no journal', () => {
    expect(
      computeJournalId({ paymentMode: null, paymentMethodLineJournalId: 7n, defaultJournalId: 8n }),
    ).toBeNull();
  });
});
