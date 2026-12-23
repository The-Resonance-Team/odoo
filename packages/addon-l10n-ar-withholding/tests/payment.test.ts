import { describe, expect, test } from 'bun:test';

import {
  amountFromWithholdings,
  checkWithholdingLineSequenceNumber,
  computeActionableErrors,
  computeWithholdingHideName,
  computeWithholdingOutstandingAccount,
  defaultWithhold,
  withholdingOutstandingAccountRef,
  type ActionableErrorsValues,
  type PaymentWithholdingLineRef,
} from '@odoo/addon-l10n-ar-withholding';

const line = (overrides: Partial<PaymentWithholdingLineRef> = {}): PaymentWithholdingLineRef => ({
  taxId: 1n,
  name: null,
  withholdingSequenceId: null,
  taxName: 'Test IIBB WTH CABA 10%',
  ...overrides,
});

describe('withholding certificate numbers', () => {
  test('a posted AR payment needs a number or a sequence per line', () => {
    // Odoo test_withholding_missing_sequence_number_raises.
    expect(
      checkWithholdingLineSequenceNumber({
        countryCode: 'AR',
        state: 'paid',
        lines: [line()],
      }),
    ).toBe('Please enter Sequence Number for tax Test IIBB WTH CABA 10%');
  });

  test('a name or a sequence satisfies it, on both posted states', () => {
    for (const state of ['paid', 'reconciled']) {
      expect(
        checkWithholdingLineSequenceNumber({
          countryCode: 'AR',
          state,
          lines: [line({ name: 'A-0001' })],
        }),
      ).toBeNull();
      expect(
        checkWithholdingLineSequenceNumber({
          countryCode: 'AR',
          state,
          lines: [line({ withholdingSequenceId: 5n })],
        }),
      ).toBeNull();
    }
  });

  test('draft payments and other countries are not checked', () => {
    expect(
      checkWithholdingLineSequenceNumber({ countryCode: 'AR', state: 'draft', lines: [line()] }),
    ).toBeNull();
    expect(
      checkWithholdingLineSequenceNumber({ countryCode: 'UY', state: 'paid', lines: [line()] }),
    ).toBeNull();
  });
});

describe('withholding sequence column', () => {
  test('Argentina always shows it', () => {
    expect(computeWithholdingHideName('AR', true)).toBe(false);
    expect(computeWithholdingHideName('AR', false)).toBe(false);
  });

  test('other countries keep the generic value', () => {
    expect(computeWithholdingHideName('UY', true)).toBe(true);
    expect(computeWithholdingHideName(null, false)).toBe(false);
  });
});

describe('default withhold mode', () => {
  test('a positive net residual withholds and pays, otherwise withholds only', () => {
    expect(defaultWithhold([{ countryCode: 'AR', withholdingNetResidualAmountCurrency: 10 }])).toBe(
      'withhold_pay',
    );
    expect(
      defaultWithhold([{ countryCode: 'AR', withholdingNetResidualAmountCurrency: -10 }]),
    ).toBe('withhold');
    expect(defaultWithhold([{ countryCode: 'AR', withholdingNetResidualAmountCurrency: 0 }])).toBe(
      'withhold',
    );
  });

  test('no move or a non-AR move delegates to the generic default', () => {
    expect(defaultWithhold([])).toBeNull();
    expect(
      defaultWithhold([
        { countryCode: 'AR', withholdingNetResidualAmountCurrency: 10 },
        { countryCode: 'UY', withholdingNetResidualAmountCurrency: 10 },
      ]),
    ).toBeNull();
  });
});

describe('withholding-only amount', () => {
  test('the payment is worth what its lines withhold', () => {
    expect(amountFromWithholdings([{ amount: 100 }, { amount: 50.5 }])).toBe(150.5);
    expect(amountFromWithholdings([])).toBe(0);
  });
});

const errorsBase: ActionableErrorsValues = {
  countryCode: 'AR',
  canEditWizard: true,
  canGroupPayments: false,
  groupPayment: true,
  lines: [],
  currencyRounding: 0.01,
  checksAmount: 0,
  withholdingNetAmount: 0,
};

describe('actionable errors', () => {
  test('non-AR wizards get no Argentine errors', () => {
    expect(
      computeActionableErrors({
        ...errorsBase,
        countryCode: 'UY',
        canEditWizard: false,
        lines: [line()],
      }),
    ).toEqual({});
  });

  test('a wizard that cannot edit warns about grouping', () => {
    // Odoo test_withholding_grouping_warning.
    const errors = computeActionableErrors({ ...errorsBase, canEditWizard: false });
    expect(errors.l10n_ar_withholding_grouping_warning).toEqual({
      message:
        "You can't register withholdings when paying invoices of different partners or same partner without grouping",
      level: 'info',
    });
  });

  test('grouping is only required when it is possible', () => {
    expect(
      computeActionableErrors({
        ...errorsBase,
        canGroupPayments: true,
        groupPayment: false,
      }).l10n_ar_withholding_grouping_warning,
    ).toBeDefined();
    expect(
      computeActionableErrors({
        ...errorsBase,
        canGroupPayments: true,
        groupPayment: true,
      }).l10n_ar_withholding_grouping_warning,
    ).toBeUndefined();
  });

  test('lines without a certificate number are named', () => {
    const errors = computeActionableErrors({
      ...errorsBase,
      lines: [
        line({ taxId: 1n, taxName: 'IIBB CABA' }),
        line({ taxId: 2n, taxName: 'Earnings 35' }),
      ],
    });
    expect(errors.l10n_ar_withholding_sequence_warning).toEqual({
      message: 'Please enter Sequence Number for tax IIBB CABA, Earnings 35',
      level: 'warning',
    });

    // The tax recordset of the Odoo message lists a shared tax once.
    const shared = computeActionableErrors({
      ...errorsBase,
      lines: [line({ taxId: 1n }), line({ taxId: 1n })],
    });
    expect(shared.l10n_ar_withholding_sequence_warning?.message).toBe(
      'Please enter Sequence Number for tax Test IIBB WTH CABA 10%',
    );
  });

  test('an unconverged check total warns', () => {
    const errors = computeActionableErrors({
      ...errorsBase,
      checksAmount: 100,
      withholdingNetAmount: 90,
    });
    expect(errors.l10n_ar_adjustment_warning).toEqual({
      message:
        'Adjust total amount or withholdings amount so that the check amount is the correct one.',
      level: 'warning',
    });
  });

  test('equal amounts at the currency rounding do not warn', () => {
    expect(
      computeActionableErrors({
        ...errorsBase,
        checksAmount: 100,
        withholdingNetAmount: 99.999,
      }).l10n_ar_adjustment_warning,
    ).toBeUndefined();
    expect(
      computeActionableErrors({
        ...errorsBase,
        checksAmount: 0,
        withholdingNetAmount: 50,
      }).l10n_ar_adjustment_warning,
    ).toBeUndefined();
  });

  test('the Odoo insertion order of the keys is kept', () => {
    const errors = computeActionableErrors({
      ...errorsBase,
      canEditWizard: false,
      lines: [line()],
      checksAmount: 100,
      withholdingNetAmount: 90,
    });
    expect(Object.keys(errors)).toEqual([
      'l10n_ar_withholding_grouping_warning',
      'l10n_ar_withholding_sequence_warning',
      'l10n_ar_adjustment_warning',
    ]);
  });
});

describe('withholding outstanding account', () => {
  const values = {
    countryCode: 'AR',
    withhold: 'withhold_pay' as const,
    paymentType: 'inbound' as const,
    withholdingOutstandingAccountId: null,
    withholdingPaymentAccountId: null,
    chartOutstandingAccountId: 55n,
    transferAccountId: 66n,
  };

  test('the chart account is preferred, the transfer account is the fallback', () => {
    expect(computeWithholdingOutstandingAccount(values)).toBe(55n);
    expect(
      computeWithholdingOutstandingAccount({ ...values, chartOutstandingAccountId: null }),
    ).toBe(66n);
  });

  test('an already set account is kept', () => {
    expect(
      computeWithholdingOutstandingAccount({
        ...values,
        withholdingOutstandingAccountId: 44n,
      }),
    ).toBe(44n);
  });

  test('a payment account leaves the outstanding one empty', () => {
    expect(
      computeWithholdingOutstandingAccount({
        ...values,
        withholdingPaymentAccountId: 77n,
      }),
    ).toBeNull();
  });

  test('the branch does not run for paid-through-method or non-AR wizards', () => {
    expect(computeWithholdingOutstandingAccount({ ...values, withhold: 'payment' })).toBeNull();
    expect(
      computeWithholdingOutstandingAccount({
        ...values,
        countryCode: 'UY',
        withholdingOutstandingAccountId: 44n,
      }),
    ).toBe(44n);
  });

  test('the chart reference depends on the payment type', () => {
    expect(withholdingOutstandingAccountRef('inbound')).toBe(
      'account_journal_payment_debit_account_id',
    );
    expect(withholdingOutstandingAccountRef('outbound')).toBe(
      'account_journal_payment_credit_account_id',
    );
  });
});
