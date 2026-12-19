import { describe, expect, test } from 'bun:test';

import { convertToWizardCurrency, getTotalAmountsToPay, type InstallmentRef } from '../index';

// Odoo 20 source: odoo-old/addons/account/wizard/account_payment_register.py.

const installment = (overrides: Partial<InstallmentRef>): InstallmentRef => ({
  lineId: 1n,
  lineDisplayType: 'payment_term',
  lineCurrencyId: 1n,
  lineAmountResidual: 0,
  lineAmountResidualCurrency: 0,
  type: 'next',
  amountResidual: 0,
  amountResidualCurrency: 0,
  ...overrides,
});

describe('convertToWizardCurrency (:631-660)', () => {
  const convert = (amount: number, from: bigint, to: bigint) => Number(`${amount}:${from}>${to}`);

  test('totals per currency then converts each total', () => {
    const result = convertToWizardCurrency(
      [
        installment({ lineCurrencyId: 1n, amountResidual: 10, amountResidualCurrency: 100 }),
        installment({ lineCurrencyId: 1n, amountResidual: 5, amountResidualCurrency: 50 }),
        installment({ lineCurrencyId: 2n, amountResidual: 7, amountResidualCurrency: 70 }),
      ],
      { wizardCurrencyId: 1n, companyCurrencyId: 1n, convert },
    );
    // Currency 1 is the wizard currency: 100 + 50 of currency residual.
    // Currency 2 is foreign and the wizard is the company currency: convert
    // its currency residual from 2 to 1.
    expect(result).toBe(150 + convert(70, 2n, 1n));
  });

  test('company-currency line with a foreign wizard converts the company residual', () => {
    expect(
      convertToWizardCurrency(
        [installment({ lineCurrencyId: 1n, amountResidual: 10, amountResidualCurrency: 99 })],
        { wizardCurrencyId: 2n, companyCurrencyId: 1n, convert },
      ),
    ).toBe(convert(10, 1n, 2n));
  });

  test('foreign line and foreign wizard converts the company residual to the wizard', () => {
    expect(
      convertToWizardCurrency(
        [installment({ lineCurrencyId: 3n, amountResidual: 10, amountResidualCurrency: 99 })],
        { wizardCurrencyId: 2n, companyCurrencyId: 1n, convert },
      ),
    ).toBe(convert(10, 1n, 2n));
  });
});

describe('getTotalAmountsToPay (:662-735)', () => {
  const convert = (amount: number) => amount;
  const base = { wizardCurrencyId: 1n, companyCurrencyId: 1n, convert };

  test('the first next installment is common, later ones only in the full amount', () => {
    const result = getTotalAmountsToPay({
      ...base,
      installmentsByMove: [
        [
          installment({ lineId: 1n, amountResidual: 10, amountResidualCurrency: 10 }),
          installment({ lineId: 2n, amountResidual: 5, amountResidualCurrency: 5 }),
        ],
      ],
    });
    expect(result).toMatchObject({
      amountByDefault: 10,
      fullAmount: 15,
      installmentMode: 'next',
      lineIds: [1n],
    });
  });

  test('an overdue installment is common and a following next is full', () => {
    const result = getTotalAmountsToPay({
      ...base,
      installmentsByMove: [
        [
          installment({
            lineId: 1n,
            type: 'overdue',
            amountResidual: 10,
            amountResidualCurrency: 10,
          }),
          installment({ lineId: 2n, type: 'next', amountResidual: 5, amountResidualCurrency: 5 }),
        ],
      ],
    });
    expect(result).toMatchObject({
      amountByDefault: 10,
      fullAmount: 15,
      installmentMode: 'overdue',
      lineIds: [1n],
    });
  });

  test('a next mode overrides an earlier overdue mode across moves', () => {
    const result = getTotalAmountsToPay({
      ...base,
      installmentsByMove: [
        [
          installment({
            lineId: 1n,
            type: 'overdue',
            amountResidual: 1,
            amountResidualCurrency: 1,
          }),
        ],
        [installment({ lineId: 2n, type: 'next', amountResidual: 1, amountResidualCurrency: 1 })],
      ],
    });
    expect(result.installmentMode).toBe('next');
  });

  test('early payment discounts feed the default and difference amounts', () => {
    const result = getTotalAmountsToPay({
      ...base,
      installmentsByMove: [
        [
          installment({
            lineId: 1n,
            type: 'early_payment_discount',
            lineAmountResidual: 10,
            lineAmountResidualCurrency: 100,
            amountResidual: 8,
            amountResidualCurrency: 8,
          }),
        ],
      ],
    });
    // The default amount uses the discounted installment; the difference
    // uses the line's full residual.
    expect(result).toMatchObject({
      epdApplied: true,
      amountByDefault: 8,
      amountForDifference: 100,
      fullAmount: 8,
      lineIds: [1n],
    });
  });

  test('a before-date installment is common and wins the first mode', () => {
    const result = getTotalAmountsToPay({
      ...base,
      installmentsByMove: [
        [
          installment({
            lineId: 1n,
            type: 'before_date',
            amountResidual: 2,
            amountResidualCurrency: 2,
          }),
          installment({ lineId: 2n, type: 'next', amountResidual: 3, amountResidualCurrency: 3 }),
        ],
      ],
    });
    expect(result.installmentMode).toBe('before_date');
    expect(result.amountByDefault).toBe(2);
  });

  test('a non payment-term line is common', () => {
    const result = getTotalAmountsToPay({
      ...base,
      installmentsByMove: [
        [
          installment({
            lineId: 1n,
            lineDisplayType: 'product',
            type: 'other',
            amountResidual: 4,
            amountResidualCurrency: 4,
          }),
        ],
      ],
    });
    expect(result.amountByDefault).toBe(4);
    expect(result.lineIds).toEqual([1n]);
  });
});
