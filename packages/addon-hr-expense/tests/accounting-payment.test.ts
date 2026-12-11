import { describe, expect, test } from 'bun:test';

import { preparePaymentsVals } from '@odoo/addon-hr-expense';

import { EUR, percentTax, plainValues, TAX_15, TAX_15B } from './accounting-fixtures';

// Odoo 20 source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee): _prepare_payments_vals :1920-2005.
// Odoo cases: addons/hr_expense/tests/test_expenses.py:23-220 (main flow),
// :343-421 (multi currencies), :614-641 (payment method), :883-924 (caba tax)
// and :1047-1069 (no autobalancing line).

describe('preparePaymentsVals (_prepare_payments_vals, :1920-2005)', () => {
  test('a missing payment method line is an error', () => {
    expect(() =>
      preparePaymentsVals({
        hasExistingBill: false,
        ...plainValues({ paymentMethodLineId: null }),
      }),
    ).toThrow('You need to add a manual payment method on the journal (Purchase Journal)');
  });

  test('the payment move and payment of a company-paid expense', () => {
    // test_expenses.py:104-120: 1000 + 15% company-paid expense.
    const { moveVals, paymentVals } = preparePaymentsVals({
      hasExistingBill: false,
      ...plainValues(),
    });
    expect(moveVals).toMatchObject({
      name: '/',
      expenseIds: [100n],
      date: '2021-10-12',
      ref: 'Company PC 1000 + 15%',
      journalId: 7n,
      partnerId: 9n,
      currencyId: 1n,
      companyId: 1n,
    });
    expect(paymentVals).toEqual({
      date: '2021-10-12',
      memo: 'Company PC 1000 + 15%',
      amount: 1000,
      paymentType: 'outbound',
      partnerType: 'supplier',
      partnerId: 9n,
      currencyId: 1n,
      paymentMethodLineId: 8n,
      companyId: 1n,
      journalId: 7n,
    });
    const [base, taxLine, outstanding] = moveVals.lineIds;
    expect(base).toMatchObject({
      name: 'expense_employee: Company PC 1000 + 15%',
      accountId: 40n,
      productId: 11n,
      expenseId: 100n,
      taxIds: [1],
      currencyId: 1n,
      partnerId: 9n,
      amountCurrency: 869.57,
    });
    expect((base as { balance: number }).balance).toBeCloseTo(869.57, 2);
    expect(taxLine).toMatchObject({ name: '15%', amountCurrency: 130.43, balance: 130.43 });
    expect(outstanding).toEqual({
      name: 'expense_employee: Company PC 1000 + 15%',
      accountId: 50n,
      balance: -1000,
      amountCurrency: -1000,
      currencyId: 1n,
      partnerId: 9n,
    });
  });

  test('no autobalancing line is added', () => {
    // test_expenses.py:1047-1069: 100 + 15% has exactly three lines.
    const { moveVals } = preparePaymentsVals({
      hasExistingBill: false,
      ...plainValues({ totalAmount: 100, totalAmountCurrency: 100 }),
    });
    expect(moveVals.lineIds).toHaveLength(3);
    const [base, taxLine, outstanding] = moveVals.lineIds;
    expect(base).toMatchObject({ amountCurrency: 86.96 });
    expect((base as { balance: number }).balance).toBeCloseTo(86.96, 2);
    expect(taxLine).toMatchObject({ amountCurrency: 13.04 });
    expect(outstanding).toMatchObject({ balance: -100, amountCurrency: -100 });
  });

  test('two 15% taxes give two tax lines', () => {
    // test_expenses.py:71-73: Company PB 160 + 2*15% -> 123.08 + 18.46 + 18.46.
    const { moveVals } = preparePaymentsVals({
      hasExistingBill: false,
      ...plainValues({ taxes: [TAX_15, TAX_15B], totalAmount: 160, totalAmountCurrency: 160 }),
    });
    const [base, first, second, outstanding] = moveVals.lineIds;
    expect(base).toMatchObject({ amountCurrency: 123.08 });
    expect((base as { balance: number }).balance).toBeCloseTo(123.08, 2);
    expect(first).toMatchObject({ name: '15%', amountCurrency: 18.46 });
    expect(second).toMatchObject({ name: '15% (copy)', amountCurrency: 18.46 });
    expect(outstanding).toMatchObject({ balance: -160, amountCurrency: -160 });
  });

  test('a foreign currency payment keeps the currency and company amounts', () => {
    // test_expenses.py:343-421: 1000 foreign at rate 0.5 is 2000 company.
    const { moveVals, paymentVals } = preparePaymentsVals({
      hasExistingBill: false,
      ...plainValues({
        currency: EUR,
        currencyId: 2n,
        totalAmount: 2000,
        totalAmountCurrency: 1000,
        vendorId: null,
      }),
    });
    expect(paymentVals.amount).toBe(1000);
    const [base, taxLine, outstanding] = moveVals.lineIds;
    expect(base).toMatchObject({ amountCurrency: 869.57, currencyId: 2n, partnerId: null });
    expect((base as { balance: number }).balance).toBeCloseTo(1739.14, 2);
    expect(taxLine).toMatchObject({ amountCurrency: 130.43, balance: 260.86 });
    expect(outstanding).toEqual({
      name: 'expense_employee: Company PC 1000 + 15%',
      accountId: 50n,
      balance: -2000,
      amountCurrency: -1000,
      currencyId: 2n,
      partnerId: null,
    });
  });

  test('a cash-basis tax uses its repartition account for a company-paid expense', () => {
    // test_expenses.py:883-924: the tax line is not on the transition account
    // but still carries its tags.
    const tag = 5;
    const cabaTax = percentTax(3, 15, {
      taxExigibility: 'on_payment',
      cashBasisTransitionAccountId: 60,
      repartitionLines: [
        { id: 31, factorPercent: 100, repartitionType: 'base', documentType: 'invoice' },
        {
          id: 32,
          factorPercent: 100,
          repartitionType: 'tax',
          documentType: 'invoice',
          accountId: 61,
          tagIds: [tag],
        },
      ],
    });
    const { moveVals } = preparePaymentsVals({
      hasExistingBill: false,
      ...plainValues({ taxes: [cabaTax], paymentMode: 'company_account' }),
    });
    const taxLine = moveVals.lineIds[1] as {
      groupingKey: { accountId: unknown; taxTagIds: readonly unknown[] };
    };
    expect(taxLine.groupingKey.accountId).toBe(61);
    expect(taxLine.groupingKey.taxTagIds).toContain(tag);
  });

  test('an employee-paid cash-basis tax stays on the transition account', () => {
    const cabaTax = percentTax(3, 15, {
      taxExigibility: 'on_payment',
      cashBasisTransitionAccountId: 60,
      repartitionLines: [
        { id: 31, factorPercent: 100, repartitionType: 'base', documentType: 'invoice' },
        {
          id: 32,
          factorPercent: 100,
          repartitionType: 'tax',
          documentType: 'invoice',
          accountId: 61,
        },
      ],
    });
    const { moveVals } = preparePaymentsVals({
      hasExistingBill: false,
      ...plainValues({ taxes: [cabaTax], paymentMode: 'own_account' }),
    });
    const taxLine = moveVals.lineIds[1] as { groupingKey: { accountId: unknown } };
    expect(taxLine.groupingKey.accountId).toBe(60);
  });

  test('without a date the move uses today', () => {
    const { moveVals } = preparePaymentsVals({
      hasExistingBill: false,
      ...plainValues({ date: null }),
    });
    expect(moveVals.date).toBe('2026-12-11');
  });
});
