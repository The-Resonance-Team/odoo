import { describe, expect, test } from 'bun:test';

import {
  computePaymentDifference,
  computePaymentDifferenceHandling,
  computeRegisterCommunication,
  computeRegisterCurrencyId,
  computeRegisterGroupPayment,
  computeRegisterJournalId,
  computeRegisterPaymentMethodLineId,
  computeRegisterWizardValues,
  computeShowPaymentDifference,
  computeWriteoffIsExchangeAccount,
  isFromSiblingCompanies,
  selectBatchJournal,
} from '../index';

// Odoo 20 source: odoo-old/addons/account/wizard/account_payment_register.py.

describe('isFromSiblingCompanies (:321-327)', () => {
  test('several companies without their root among them are siblings', () => {
    expect(isFromSiblingCompanies([1n, 2n], 3n)).toBe(true);
    expect(isFromSiblingCompanies([1n, 2n], 1n)).toBe(false);
    expect(isFromSiblingCompanies([1n], 3n)).toBe(false);
  });
});

describe('computeRegisterWizardValues (:294-319)', () => {
  const lines = [
    { amountResidual: 60, amountResidualCurrency: 100 },
    { amountResidual: 40, amountResidualCurrency: 80 },
  ];
  const base = {
    lines,
    companyId: 1n,
    companyCurrencyId: 1n,
    partnerId: 2n,
    partnerType: 'customer',
    paymentType: 'inbound',
  };

  test('same currency: the source amount is reused for the currency amount', () => {
    expect(computeRegisterWizardValues({ ...base, paymentCurrencyId: 1n })).toEqual({
      companyId: 1n,
      partnerId: 2n,
      partnerType: 'customer',
      paymentType: 'inbound',
      sourceCurrencyId: 1n,
      sourceAmount: 100,
      sourceAmountCurrency: 100,
    });
  });

  test('foreign currency: the residual in currency is summed', () => {
    expect(
      computeRegisterWizardValues({ ...base, paymentCurrencyId: 9n }).sourceAmountCurrency,
    ).toBe(180);
  });
});

describe('selectBatchJournal (:220-260)', () => {
  const journals = [
    { id: 1n, matchesCurrency: false, matchesPartnerBank: true },
    { id: 2n, matchesCurrency: true, matchesPartnerBank: true },
    { id: 3n, matchesCurrency: true, matchesPartnerBank: false },
  ];

  test('prefers currency and bank, then bank, then currency, then any', () => {
    expect(selectBatchJournal(journals, true)).toBe(2n);
    expect(selectBatchJournal([journals[0], journals[2]], true)).toBe(1n);
    expect(selectBatchJournal([journals[2]], true)).toBe(3n);
    expect(selectBatchJournal([journals[2]], false)).toBe(3n);
    expect(selectBatchJournal([], true)).toBeNull();
  });
});

describe('computeRegisterJournalId (:529-545)', () => {
  const base = {
    currentJournalId: null,
    availableJournalIds: [1n, 2n],
    preferredJournalIds: [],
    canEditWizard: true,
    batchJournalId: 2n,
    orderedCompanyJournals: [1n],
  };

  test('keeps an available journal', () => {
    expect(computeRegisterJournalId({ ...base, currentJournalId: 2n })).toBe(2n);
  });

  test('uses a single preferred journal, then the batch, then the first company journal', () => {
    expect(computeRegisterJournalId({ ...base, preferredJournalIds: [9n] })).toBe(9n);
    expect(computeRegisterJournalId(base)).toBe(2n);
    expect(computeRegisterJournalId({ ...base, canEditWizard: false })).toBe(1n);
  });
});

describe('computeRegisterPaymentMethodLineId (:583-602)', () => {
  const availableLines = [
    { id: 1n, originId: 11n },
    { id: 2n, originId: 12n },
  ];

  test('keeps an available line, else the preferred one, else the first origin', () => {
    expect(
      computeRegisterPaymentMethodLineId({
        hasJournal: true,
        availableLines,
        currentLineId: 2n,
        preferredLineIds: [1n],
      }),
    ).toBe(2n);
    expect(
      computeRegisterPaymentMethodLineId({
        hasJournal: true,
        availableLines,
        currentLineId: 3n,
        preferredLineIds: [2n],
      }),
    ).toBe(2n);
    expect(
      computeRegisterPaymentMethodLineId({
        hasJournal: true,
        availableLines,
        currentLineId: null,
        preferredLineIds: [],
      }),
    ).toBe(11n);
  });

  test('no journal or no available line gives no line', () => {
    expect(
      computeRegisterPaymentMethodLineId({
        hasJournal: false,
        availableLines,
        currentLineId: null,
        preferredLineIds: [],
      }),
    ).toBeNull();
    expect(
      computeRegisterPaymentMethodLineId({
        hasJournal: true,
        availableLines: [],
        currentLineId: null,
        preferredLineIds: [],
      }),
    ).toBeNull();
  });
});

describe('computeRegisterCurrencyId (:514-519)', () => {
  test('journal currency, then source currency, then the shared move currency', () => {
    expect(
      computeRegisterCurrencyId({
        journalCurrencyId: 3n,
        sourceCurrencyId: 2n,
        moveCurrencyIds: [1n],
        companyCurrencyId: 1n,
      }),
    ).toBe(3n);
    expect(
      computeRegisterCurrencyId({
        journalCurrencyId: null,
        sourceCurrencyId: 2n,
        moveCurrencyIds: [1n],
        companyCurrencyId: 1n,
      }),
    ).toBe(2n);
    expect(
      computeRegisterCurrencyId({
        journalCurrencyId: null,
        sourceCurrencyId: null,
        moveCurrencyIds: [2n],
        companyCurrencyId: 1n,
      }),
    ).toBe(2n);
    expect(
      computeRegisterCurrencyId({
        journalCurrencyId: null,
        sourceCurrencyId: null,
        moveCurrencyIds: [2n, 3n],
        companyCurrencyId: 1n,
      }),
    ).toBe(1n);
  });
});

describe('computeRegisterCommunication (:493-503)', () => {
  test('one move gives its label', () => {
    expect(computeRegisterCommunication([{ label: 'INV/1', isOutbound: false }], 'BATCH')).toBe(
      'INV/1',
    );
  });

  test('outbound moves give sorted unique labels', () => {
    expect(
      computeRegisterCommunication(
        [
          { label: 'B/2', isOutbound: true },
          { label: 'A/1', isOutbound: true },
          { label: 'B/2', isOutbound: true },
          { label: null, isOutbound: true },
        ],
        'BATCH',
      ),
    ).toBe('A/1, B/2');
  });

  test('inbound moves use the batch communication', () => {
    expect(
      computeRegisterCommunication(
        [
          { label: 'INV/1', isOutbound: false },
          { label: 'INV/2', isOutbound: false },
        ],
        'BATCH',
      ),
    ).toBe('BATCH');
  });
});

describe('computeRegisterGroupPayment (:505-512)', () => {
  test('groups only on an editable single-move batch', () => {
    expect(computeRegisterGroupPayment(true, 1)).toBe(true);
    expect(computeRegisterGroupPayment(true, 2)).toBe(false);
    expect(computeRegisterGroupPayment(false, 1)).toBe(false);
  });
});

describe('difference computes (:330-339, :870-904)', () => {
  test('no date gives zero, full mode uses the full difference', () => {
    expect(
      computePaymentDifference({
        paymentDate: null,
        installmentsMode: 'full',
        amountForDifference: 10,
        fullAmountForDifference: 12,
        amount: 5,
      }),
    ).toBe(0);
    expect(
      computePaymentDifference({
        paymentDate: '2026-01-01',
        installmentsMode: 'full',
        amountForDifference: 10,
        fullAmountForDifference: 12,
        amount: 5,
      }),
    ).toBe(7);
    expect(
      computePaymentDifference({
        paymentDate: '2026-01-01',
        installmentsMode: 'next',
        amountForDifference: 10,
        fullAmountForDifference: 12,
        amount: 5,
      }),
    ).toBe(5);
  });

  test('handling reconciles only in early payment discount mode', () => {
    expect(computePaymentDifferenceHandling(true, true)).toBe('reconcile');
    expect(computePaymentDifferenceHandling(true, false)).toBe('open');
    expect(computePaymentDifferenceHandling(false, true)).toBeNull();
  });

  test('the difference section needs a non-zero difference and the group state', () => {
    const base = {
      paymentDifference: 1,
      earlyPaymentDiscountMode: false,
      canEditWizard: true,
      canGroupPayments: true,
      groupPayment: true,
      hasPaymentAccount: true,
    };
    expect(computeShowPaymentDifference(base)).toBe(true);
    expect(computeShowPaymentDifference({ ...base, paymentDifference: 0 })).toBe(false);
    expect(computeShowPaymentDifference({ ...base, groupPayment: false })).toBe(false);
    expect(computeShowPaymentDifference({ ...base, hasPaymentAccount: false })).toBe(false);
    expect(computeShowPaymentDifference({ ...base, earlyPaymentDiscountMode: true })).toBe(false);
  });

  test('a writeoff account is an exchange account only in the exchange set', () => {
    const base = {
      canEditWizard: true,
      paymentDifferenceHandling: 'reconcile' as const,
      currencyId: 2n,
      sourceCurrencyId: 1n,
      writeoffAccountId: 10n,
      expenseCurrencyExchangeAccountId: 10n,
      incomeCurrencyExchangeAccountId: 11n,
    };
    expect(computeWriteoffIsExchangeAccount(base)).toBe(true);
    expect(computeWriteoffIsExchangeAccount({ ...base, writeoffAccountId: 12n })).toBe(false);
    expect(computeWriteoffIsExchangeAccount({ ...base, currencyId: 1n })).toBe(false);
    expect(computeWriteoffIsExchangeAccount({ ...base, paymentDifferenceHandling: 'open' })).toBe(
      false,
    );
  });
});
