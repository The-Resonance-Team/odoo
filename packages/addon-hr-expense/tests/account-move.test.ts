import { describe, expect, test } from 'bun:test';

import {
  checkExpenseIds,
  computeBillPaidByEmployee,
  computeCommercialPartnerId,
  computeNeededTerms,
  computeNbExpenses,
  prepareProductBaseLineForTaxesComputation,
} from '@odoo/addon-hr-expense';

import type { BaseLineInput } from '@odoo/pkg-tax';

import { TAX_15, USD } from './tax-fixtures';

// Odoo 20 source: odoo-old/addons/hr_expense/models/account_move.py (pinned
// 67611077d3ee): _compute_nb_expenses :17-19,
// _compute_commercial_partner_id :22-31, _compute_bill_paid_by_employee
// :34-37, _check_expense_ids :39-44, _compute_needed_terms :86-105,
// _prepare_product_base_line_for_taxes_computation :107-113.
// Odoo cases: addons/hr_expense/tests/test_expenses.py:23-220 (main flow
// partners and payment terms), :511-613 (attachments by move) and
// :1047-1069 (no autobalancing line).

describe('computeNbExpenses (:17-19)', () => {
  test('the number of linked expenses', () => {
    expect(computeNbExpenses([])).toBe(0);
    expect(computeNbExpenses([1n, 2n, 3n])).toBe(3);
  });
});

describe('computeCommercialPartnerId (:22-31)', () => {
  const base = {
    hasOwnAccountExpense: true,
    partnerId: 10n,
    partnerCommercialPartnerId: 11n,
    companyPartnerId: 12n,
  };

  test('an own-account expense move takes the commercial partner', () => {
    // test_expenses.py:163-171: the employee partner is the move partner.
    expect(computeCommercialPartnerId(base)).toEqual({
      assign: true,
      commercialPartnerId: 11n,
    });
  });

  test('the company commercial partner is replaced by the partner', () => {
    expect(computeCommercialPartnerId({ ...base, partnerCommercialPartnerId: 12n })).toEqual({
      assign: true,
      commercialPartnerId: 10n,
    });
  });

  test('another move keeps the standard compute', () => {
    expect(computeCommercialPartnerId({ ...base, hasOwnAccountExpense: false })).toEqual({
      assign: false,
      commercialPartnerId: null,
    });
  });
});

describe('computeBillPaidByEmployee (:34-37)', () => {
  test('a bill paid by the employee when one linked expense is not company-paid', () => {
    expect(computeBillPaidByEmployee([])).toBe(false);
    expect(computeBillPaidByEmployee(['company_account'])).toBe(false);
    expect(computeBillPaidByEmployee(['own_account'])).toBe(true);
    expect(computeBillPaidByEmployee(['company_account', 'own_account'])).toBe(true);
  });
});

describe('checkExpenseIds (:39-44)', () => {
  test('a company-paid expense cannot share its move', () => {
    expect(checkExpenseIds([])).toBeNull();
    expect(checkExpenseIds(['company_account'])).toBeNull();
    expect(checkExpenseIds(['own_account', 'own_account'])).toBeNull();
    expect(checkExpenseIds(['company_account', 'own_account'])).toBe(
      'Each expense paid by the company must have a distinct and dedicated journal entry.',
    );
  });
});

describe('computeNeededTerms (:86-105)', () => {
  const base = {
    moveId: 5n,
    today: '2026-12-11',
    paymentReference: 'BILL/1',
    accountId: 50n,
    termLines: [
      { balance: 86.96, amountCurrency: 86.96 },
      { balance: 13.04, amountCurrency: 13.04 },
    ],
  };

  test('one term line balances the non-term lines on the destination account', () => {
    // test_expenses.py:23-220: the company-paid move payment terms.
    expect(computeNeededTerms(base)).toEqual({
      term: { moveId: 5n, dateMaturity: '2026-12-11' },
      line: { balance: -100, amountCurrency: -100, name: 'BILL/1', accountId: 50n },
    });
  });

  test('the payment reference defaults to an empty name', () => {
    expect(computeNeededTerms({ ...base, paymentReference: null }).line.name).toBe('');
  });

  test('no term line gives zero amounts', () => {
    expect(computeNeededTerms({ ...base, termLines: [] }).line).toEqual({
      balance: 0,
      amountCurrency: 0,
      name: 'BILL/1',
      accountId: 50n,
    });
  });
});

describe('prepareProductBaseLineForTaxesComputation (:107-113)', () => {
  const baseLine: BaseLineInput = {
    id: 1,
    priceUnit: 100,
    quantity: 1,
    taxes: [TAX_15],
    currency: USD,
    rate: 1,
    specialMode: false,
    partnerId: 9,
    accountId: 40,
  };

  test('an employee-paid expense forces the price-included mode', () => {
    expect(prepareProductBaseLineForTaxesComputation(baseLine, 'own_account')).toEqual({
      ...baseLine,
      specialMode: 'total_included',
    });
  });

  test('a company-paid expense keeps the base line', () => {
    expect(prepareProductBaseLineForTaxesComputation(baseLine, 'company_account')).toEqual(
      baseLine,
    );
    expect(prepareProductBaseLineForTaxesComputation(baseLine, null)).toEqual(baseLine);
  });
});
