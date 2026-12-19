import { describe, expect, test } from 'bun:test';

import {
  computeEarlyPaymentDiscountMode,
  computeInstallmentsMode,
  computeOnchangeCurrencyAmount,
  computeOnchangeCustomAmount,
  computeOnchangePaymentDateAmount,
  computeRegisterAmount,
} from '../index';

// Odoo 20 source: odoo-old/addons/account/wizard/account_payment_register.py.

describe('computeRegisterAmount (:774-784)', () => {
  const base = {
    currentAmount: 7,
    hasJournal: true,
    hasCurrency: true,
    hasPaymentDate: true,
    customUserAmount: null,
    epdApplied: false,
    amountByDefault: 100,
    unreconciledPaidAmount: 30,
  };

  test('default minus unreconciled paid, never negative', () => {
    expect(computeRegisterAmount(base)).toBe(70);
    expect(computeRegisterAmount({ ...base, unreconciledPaidAmount: 130 })).toBe(0);
  });

  test('a discount keeps the default amount, a custom amount keeps the current one', () => {
    expect(computeRegisterAmount({ ...base, epdApplied: true })).toBe(100);
    expect(computeRegisterAmount({ ...base, customUserAmount: 55 })).toBe(7);
    expect(computeRegisterAmount({ ...base, hasJournal: false })).toBe(7);
  });
});

describe('installments mode and early payment discount (:786-798, :855-868)', () => {
  const rounding = 0.01;
  const base = {
    currentMode: null,
    hasJournal: true,
    hasCurrency: true,
    amount: 100,
    fullAmount: 100,
    amountByDefault: 60,
    installmentMode: 'next' as const,
    rounding,
  };

  test('the full amount gives full, the default amount the installment mode', () => {
    expect(computeInstallmentsMode(base)).toBe('full');
    expect(computeInstallmentsMode({ ...base, amount: 60 })).toBe('next');
    expect(computeInstallmentsMode({ ...base, amount: 70 })).toBe('full');
    expect(computeInstallmentsMode({ ...base, hasJournal: false })).toBeNull();
  });

  test('the discount mode needs a discount and a default or full amount', () => {
    const epd = {
      currentMode: false,
      hasJournal: true,
      hasCurrency: true,
      hasPaymentDate: true,
      epdApplied: true,
      amount: 60,
      amountByDefault: 60,
      fullAmount: 100,
      rounding,
    };
    expect(computeEarlyPaymentDiscountMode(epd)).toBe(true);
    expect(computeEarlyPaymentDiscountMode({ ...epd, amount: 100 })).toBe(true);
    expect(computeEarlyPaymentDiscountMode({ ...epd, amount: 70 })).toBe(false);
    expect(computeEarlyPaymentDiscountMode({ ...epd, epdApplied: false })).toBe(false);
    expect(computeEarlyPaymentDiscountMode({ ...epd, hasPaymentDate: false })).toBe(false);
  });
});

describe('onchange helpers (:737-772)', () => {
  const base = {
    canEditWizard: true,
    hasCurrency: true,
    currencyId: 1n,
    amount: 42,
    amountByDefault: 10,
    amountForDifference: 20,
    fullAmount: 30,
    fullAmountForDifference: 40,
    rounding: 0.01,
  };

  test('an amount differing from every total is custom', () => {
    expect(computeOnchangeCustomAmount(base)).toEqual({
      customAmount: 42,
      customCurrencyId: 1n,
    });
    expect(computeOnchangeCustomAmount({ ...base, amount: 10 })).toEqual({
      customAmount: null,
      customCurrencyId: null,
    });
    expect(computeOnchangeCustomAmount({ ...base, canEditWizard: false })).toBeNull();
  });

  test('changing the currency converts a custom amount, changing the date restores it', () => {
    const currencyInput = {
      canEditWizard: true,
      hasCurrency: true,
      hasPaymentDate: true,
      customUserAmount: 42,
      customUserCurrencyId: 2n,
      convert: (amount: number) => amount * 2,
    };
    expect(computeOnchangeCurrencyAmount(currencyInput)).toEqual({
      customUserAmount: 84,
      amount: 84,
    });
    expect(computeOnchangeCurrencyAmount({ ...currencyInput, customUserAmount: null })).toBeNull();
    expect(
      computeOnchangePaymentDateAmount({
        canEditWizard: true,
        hasCurrency: true,
        hasPaymentDate: true,
        customUserAmount: 42,
      }),
    ).toBe(42);
    expect(
      computeOnchangePaymentDateAmount({
        canEditWizard: true,
        hasCurrency: true,
        hasPaymentDate: true,
        customUserAmount: null,
      }),
    ).toBeNull();
  });
});
