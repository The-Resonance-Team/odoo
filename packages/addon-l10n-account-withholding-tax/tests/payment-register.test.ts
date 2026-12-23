import { describe, expect, test } from 'bun:test';

import {
  computeRegisterAmount,
  computeRegisterOutstandingAccount,
  computeRegisterWithholdingNetAmount,
  getDefaultWithhold,
  shouldHidePaymentDifference,
} from '@odoo/addon-l10n-account-withholding-tax';

describe('getDefaultWithhold', () => {
  test('a positive net residual withholds and pays, non-positive withholds only', () => {
    // wizards/account_payment_register.py:71-79.
    expect(
      getDefaultWithhold([
        { withholdingResidualAmountCurrency: 10, withholdingNetResidualAmountCurrency: 5 },
      ]),
    ).toBe('withhold_pay');
    expect(
      getDefaultWithhold([
        { withholdingResidualAmountCurrency: 10, withholdingNetResidualAmountCurrency: 0 },
      ]),
    ).toBe('withhold');
    expect(
      getDefaultWithhold([
        { withholdingResidualAmountCurrency: -10, withholdingNetResidualAmountCurrency: -10 },
      ]),
    ).toBe('payment');
    expect(getDefaultWithhold([])).toBe('payment');
  });

  test('the sums decide, not each move', () => {
    expect(
      getDefaultWithhold([
        { withholdingResidualAmountCurrency: 10, withholdingNetResidualAmountCurrency: 10 },
        { withholdingResidualAmountCurrency: -10, withholdingNetResidualAmountCurrency: -10 },
      ]),
    ).toBe('payment');
  });
});

describe('computeRegisterWithholdingNetAmount', () => {
  test('the amount paid is the wizard amount minus the lines, except withholding-only', () => {
    // wizards/account_payment_register.py:85-95.
    expect(
      computeRegisterWithholdingNetAmount({
        canEditWizard: true,
        withhold: 'withhold_pay',
        amount: 1000,
        lineAmounts: [100, 50],
      }),
    ).toBe(850);
    expect(
      computeRegisterWithholdingNetAmount({
        canEditWizard: true,
        withhold: 'withhold',
        amount: 150,
        lineAmounts: [150],
      }),
    ).toBe(0);
    expect(
      computeRegisterWithholdingNetAmount({
        canEditWizard: false,
        withhold: 'withhold_pay',
        amount: 1000,
        lineAmounts: [100],
      }),
    ).toBe(0);
  });
});

describe('computeRegisterOutstandingAccount', () => {
  // wizards/account_payment_register.py:97-124.
  const values = {
    withhold: 'withhold_pay' as const,
    withholdingOutstandingAccountId: 44 as number | null,
    withholdingPaymentAccountId: null as number | null,
    latestPaymentOutstandingAccountId: 55 as number | null,
  };

  test('a pure payment clears it', () => {
    expect(computeRegisterOutstandingAccount({ ...values, withhold: 'payment' })).toBeNull();
  });

  test('a payment account on the method keeps the current value', () => {
    expect(computeRegisterOutstandingAccount({ ...values, withholdingPaymentAccountId: 77 })).toBe(
      44,
    );
  });

  test('the latest payment account wins, else the current one is kept', () => {
    expect(computeRegisterOutstandingAccount(values)).toBe(55);
    expect(
      computeRegisterOutstandingAccount({ ...values, latestPaymentOutstandingAccountId: null }),
    ).toBe(44);
  });
});

describe('computeRegisterAmount', () => {
  // wizards/account_payment_register.py:192-211.
  const values = {
    canEditWizard: true,
    displayWithholding: true,
    withhold: 'withhold_pay' as const,
    amountByDefault: 100,
    epdApplied: false,
    unreconciledPaidAmount: 0,
    withholdingResidual: 10,
  };

  test('nothing is computed when the wizard cannot be edited or the feature is hidden', () => {
    expect(computeRegisterAmount({ ...values, canEditWizard: false })).toBeNull();
    expect(computeRegisterAmount({ ...values, displayWithholding: false })).toBeNull();
  });

  test('withhold-only takes the residual, withhold-and-pay the full amount', () => {
    expect(computeRegisterAmount({ ...values, withhold: 'withhold' })).toBe(10);
    expect(computeRegisterAmount(values)).toBe(100);
  });

  test('payment-only removes the residual from the amount to pay', () => {
    expect(computeRegisterAmount({ ...values, withhold: 'payment' })).toBe(90);
    expect(computeRegisterAmount({ ...values, withhold: 'payment', amountByDefault: 5 })).toBe(0);
    expect(computeRegisterAmount({ ...values, withhold: 'payment', withholdingResidual: 0 })).toBe(
      100,
    );
  });

  test('the amount to pay removes what was already paid outside the wizard', () => {
    expect(computeRegisterAmount({ ...values, unreconciledPaidAmount: 30 })).toBe(70);
    expect(computeRegisterAmount({ ...values, unreconciledPaidAmount: 30, epdApplied: true })).toBe(
      100,
    );
    expect(computeRegisterAmount({ ...values, unreconciledPaidAmount: 150 })).toBe(0);
  });
});

describe('shouldHidePaymentDifference', () => {
  test('a payment-only difference equal to the residual is the withholding itself', () => {
    // wizards/account_payment_register.py:213-228.
    expect(
      shouldHidePaymentDifference({
        withhold: 'payment',
        paymentDifference: 10,
        withholdingResidual: 10,
      }),
    ).toBe(true);
    expect(
      shouldHidePaymentDifference({
        withhold: 'payment',
        paymentDifference: 9,
        withholdingResidual: 10,
      }),
    ).toBe(false);
    expect(
      shouldHidePaymentDifference({
        withhold: 'withhold_pay',
        paymentDifference: 10,
        withholdingResidual: 10,
      }),
    ).toBe(false);
  });
});
