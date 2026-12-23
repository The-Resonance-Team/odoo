import { describe, expect, test } from 'bun:test';

import {
  checkCreatePaymentValues,
  checkSinglePaymentRegister,
  computeRegisterPaidFactor,
  journalDecision,
  restrictAvailableJournalsToGeneral,
  totalAmountInWizardCurrency,
  withholdingLineCopyValues,
  withholdingLinesAction,
} from '@odoo/addon-l10n-account-withholding-tax';

describe('journal decisions', () => {
  test('withhold-only uses the general journal, others delegate or keep', () => {
    // wizards/account_payment_register.py:230-240.
    expect(journalDecision({ withhold: 'withhold', hasJournal: true, journalType: 'bank' })).toBe(
      'use-general',
    );
    expect(journalDecision({ withhold: 'payment', hasJournal: false, journalType: null })).toBe(
      'delegate',
    );
    expect(journalDecision({ withhold: 'payment', hasJournal: true, journalType: 'general' })).toBe(
      'delegate',
    );
    expect(journalDecision({ withhold: 'payment', hasJournal: true, journalType: 'bank' })).toBe(
      'keep',
    );
  });

  test('only withhold-only restricts the available journals', () => {
    // wizards/account_payment_register.py:247-255.
    expect(restrictAvailableJournalsToGeneral('withhold')).toBe(true);
    expect(restrictAvailableJournalsToGeneral('withhold_pay')).toBe(false);
    expect(restrictAvailableJournalsToGeneral('payment')).toBe(false);
  });
});

describe('create payment values', () => {
  test('a negative net amount is refused, except without lines or for a pure payment', () => {
    // wizards/account_payment_register.py:281-305.
    const message = 'The withholding net amount cannot be negative.';
    expect(
      checkCreatePaymentValues({
        hasWithholdingLines: true,
        withhold: 'withhold_pay',
        withholdingNetAmount: -1,
      }),
    ).toBe(message);
    expect(
      checkCreatePaymentValues({
        hasWithholdingLines: true,
        withhold: 'withhold_pay',
        withholdingNetAmount: 0,
      }),
    ).toBeNull();
    expect(
      checkCreatePaymentValues({
        hasWithholdingLines: false,
        withhold: 'withhold_pay',
        withholdingNetAmount: -1,
      }),
    ).toBeNull();
    expect(
      checkCreatePaymentValues({
        hasWithholdingLines: true,
        withhold: 'payment',
        withholdingNetAmount: -1,
      }),
    ).toBeNull();
  });

  test('wizard-only keys are dropped when copying a line to the payment', () => {
    expect(
      withholdingLineCopyValues({
        payment_register_id: 1,
        placeholder_value: '0001',
        base_amount: 5,
      }),
    ).toEqual({ base_amount: 5 });
  });

  test('all lines must belong to one payment register', () => {
    // wizards/account_payment_register_withholding_line.py:103-109.
    expect(checkSinglePaymentRegister([1, 1])).toBeNull();
    expect(checkSinglePaymentRegister([1, 2])).toBe(
      'All withholding lines in self must have the same payment register.',
    );
  });
});

describe('computeRegisterPaidFactor', () => {
  // wizards/account_payment_register_withholding_line.py:40-77.
  const values = {
    canEditWizard: true,
    withhold: 'withhold_pay' as const,
    amount: 200,
    totalWithholding: 0,
    fullAmount: 400,
    movesTotalAmount: 400,
  };

  test('no edit rights give zero', () => {
    expect(computeRegisterPaidFactor({ ...values, canEditWizard: false })).toBe(0);
  });

  test('withhold-only prorates on the withheld total', () => {
    expect(
      computeRegisterPaidFactor({ ...values, withhold: 'withhold', totalWithholding: 800 }),
    ).toBe(0.25);
    expect(
      computeRegisterPaidFactor({ ...values, withhold: 'withhold', totalWithholding: 0 }),
    ).toBe(0);
  });

  test('otherwise the residual share corrects the amount ratio', () => {
    expect(computeRegisterPaidFactor(values)).toBe(0.5);
    expect(computeRegisterPaidFactor({ ...values, movesTotalAmount: 800 })).toBe(0.25);
  });

  test('a zero full amount gives zero, a zero total throws like Odoo', () => {
    expect(computeRegisterPaidFactor({ ...values, fullAmount: 0 })).toBe(0);
    expect(() => computeRegisterPaidFactor({ ...values, movesTotalAmount: 0 })).toThrow(
      'zero total',
    );
  });
});

describe('totalAmountInWizardCurrency', () => {
  // wizards/account_payment_register.py:311-339.
  const convert = (amount: number, from: number, to: number) => {
    calls.push([amount, from, to]);
    return amount * 10;
  };
  let calls: [number, number, number][] = [];

  test('nothing is computed without edit rights', () => {
    expect(
      totalAmountInWizardCurrency({
        canEditWizard: false,
        lines: [],
        wizardCurrencyId: 1,
        companyCurrencyId: 1,
        convert,
      }),
    ).toBe(0);
  });

  test('each currency branch picks the amount it can convert', () => {
    calls = [];
    const total = totalAmountInWizardCurrency({
      canEditWizard: true,
      wizardCurrencyId: 2,
      companyCurrencyId: 1,
      convert,
      lines: [
        { currencyId: 2, amountCurrency: 5, balance: 50 },
        { currencyId: 3, amountCurrency: 7, balance: 70 },
        { currencyId: 1, amountCurrency: 8, balance: 80 },
        { currencyId: 4, amountCurrency: 9, balance: 90 },
      ],
    });
    expect(total).toBe(5 + 700 + 800 + 900);
    expect(calls).toEqual([
      [70, 1, 2],
      [80, 1, 2],
      [90, 1, 2],
    ]);
  });

  test('when the wizard currency is the company currency, a foreign line converts its amount', () => {
    calls = [];
    totalAmountInWizardCurrency({
      canEditWizard: true,
      wizardCurrencyId: 1,
      companyCurrencyId: 1,
      convert,
      lines: [{ currencyId: 3, amountCurrency: 7, balance: 70 }],
    });
    expect(calls).toEqual([[7, 3, 1]]);
  });
});

describe('withholdingLinesAction', () => {
  test('clear when hidden or not editable, compute once, keep afterwards', () => {
    // wizards/account_payment_register.py:154-181.
    expect(
      withholdingLinesAction({ displayWithholding: false, canEditWizard: true, hasLines: true }),
    ).toBe('clear');
    expect(
      withholdingLinesAction({ displayWithholding: true, canEditWizard: false, hasLines: true }),
    ).toBe('clear');
    expect(
      withholdingLinesAction({ displayWithholding: true, canEditWizard: true, hasLines: false }),
    ).toBe('compute');
    expect(
      withholdingLinesAction({ displayWithholding: true, canEditWizard: true, hasLines: true }),
    ).toBe('keep');
  });
});
