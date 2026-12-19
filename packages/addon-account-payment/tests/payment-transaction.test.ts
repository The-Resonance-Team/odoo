import { describe, expect, test } from 'bun:test';

import {
  checkPaymentTransaction,
  computePaymentMemoUpdate,
  computeReferencePrefix,
  computeTransactionUuid,
  preparePaymentTransactionValues,
  prepareTransactionPaymentValues,
  shouldCreatePayment,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_payment/models/.

describe('computeTransactionUuid (account_payment.py:107-114)', () => {
  test('a linked transaction overrides the base uuid with its provider reference', () => {
    expect(computeTransactionUuid(true, 'PROV-1', 'BASE')).toBe('PROV-1');
    expect(computeTransactionUuid(false, 'PROV-1', 'BASE')).toBe('BASE');
    expect(computeTransactionUuid(true, null, 'BASE')).toBeNull();
  });
});

describe('checkPaymentTransaction (account_payment.py:178-194)', () => {
  test('an existing transaction is reported first with its reference', () => {
    expect(
      checkPaymentTransaction([
        { transactionReference: 'TX-1', tokenId: 1n },
        { transactionReference: null, tokenId: null },
      ]),
    ).toEqual({ ok: false, reason: 'transaction_exists', reference: 'TX-1' });
  });

  test('a payment without token cannot be transacted', () => {
    expect(checkPaymentTransaction([{ transactionReference: null, tokenId: null }])).toEqual({
      ok: false,
      reason: 'token_required',
    });
  });

  test('all payments with a token and no transaction pass', () => {
    expect(
      checkPaymentTransaction([
        { transactionReference: null, tokenId: 1n },
        { transactionReference: null, tokenId: 2n },
      ]),
    ).toEqual({ ok: true });
  });
});

describe('preparePaymentTransactionValues (account_payment.py:196-214)', () => {
  const base = {
    providerId: 1n,
    paymentMethodId: 2n,
    reference: 'REF',
    amount: 100,
    currencyId: 3n,
    partnerId: 4n,
    tokenId: 5n,
    paymentId: 6n,
  };

  test('an offline transaction on the token values', () => {
    expect(preparePaymentTransactionValues(base)).toEqual({
      providerId: 1n,
      paymentMethodId: 2n,
      reference: 'REF',
      amount: 100,
      currencyId: 3n,
      partnerId: 4n,
      tokenId: 5n,
      operation: 'offline',
      paymentId: 6n,
    });
  });

  test('active invoices are added only from an account.move context', () => {
    expect(
      preparePaymentTransactionValues({
        ...base,
        activeModel: 'account.move',
        activeIds: [7n, 8n],
      }),
    ).toMatchObject({ invoiceIds: [7n, 8n] });
    expect(
      preparePaymentTransactionValues({ ...base, activeModel: 'account.payment' }),
    ).not.toHaveProperty('invoiceIds');
  });

  test('extra values override the defaults', () => {
    expect(preparePaymentTransactionValues({ ...base, extraValues: { amount: 50 } })).toMatchObject(
      { amount: 50 },
    );
  });
});

describe('computeReferencePrefix (payment_transaction.py:68-94)', () => {
  const invoicesById = new Map([
    [1n, { id: 1n, name: 'INV/1' }],
    [2n, { id: 2n, name: 'INV/2' }],
    [3n, { id: 3n, name: null }],
  ]);

  test('all invoice ids existing gives their non-empty names', () => {
    expect(
      computeReferencePrefix({
        separator: ', ',
        invoiceIdsCommands: [
          [4, 2, 0],
          [4, 1, 0],
        ],
        invoicesById,
        fallback: 'BASE',
      }),
    ).toBe('INV/2, INV/1');
  });

  test('a set command contributes all ids and a missing invoice falls back', () => {
    expect(
      computeReferencePrefix({
        separator: ' ',
        invoiceIdsCommands: [[6, 0, 1, 2]],
        invoicesById,
        fallback: 'BASE',
      }),
    ).toBe('INV/1 INV/2');
    expect(
      computeReferencePrefix({
        separator: ' ',
        invoiceIdsCommands: [[6, 0, 1, 9]],
        invoicesById,
        fallback: 'BASE',
      }),
    ).toBe('BASE');
  });

  test('the next installment name overrides the invoice names', () => {
    expect(
      computeReferencePrefix({
        separator: ', ',
        invoiceIdsCommands: [[4, 1, 0]],
        invoicesById,
        nameNextInstallment: 'NEXT',
        fallback: 'BASE',
      }),
    ).toBe('NEXT');
  });

  test('no commands keeps the base prefix', () => {
    expect(
      computeReferencePrefix({
        separator: ', ',
        invoiceIdsCommands: null,
        invoicesById,
        fallback: 'BASE',
      }),
    ).toBe('BASE');
    expect(
      computeReferencePrefix({
        separator: ', ',
        invoiceIdsCommands: [],
        invoicesById,
        fallback: 'BASE',
      }),
    ).toBe('BASE');
  });
});

describe('shouldCreatePayment (payment_transaction.py:159-175)', () => {
  const base = { hasPayment: false, operation: 'online_redirect', childStates: [] };

  test('a payment is created without one, outside validation and without settled children', () => {
    expect(shouldCreatePayment(base)).toBe(true);
    expect(shouldCreatePayment({ ...base, hasPayment: true })).toBe(false);
    expect(shouldCreatePayment({ ...base, operation: 'validation' })).toBe(false);
    expect(shouldCreatePayment({ ...base, childStates: ['done'] })).toBe(false);
    expect(shouldCreatePayment({ ...base, childStates: ['cancel'] })).toBe(false);
    expect(shouldCreatePayment({ ...base, childStates: ['pending'] })).toBe(true);
  });
});

describe('prepareTransactionPaymentValues (payment_transaction.py:177-255)', () => {
  const base = {
    amount: 100,
    currencyId: 1n,
    commercialPartnerId: 2n,
    journalId: 3n,
    companyId: 4n,
    paymentMethodLineId: 5n,
    tokenId: 6n,
    transactionId: 7n,
    memo: 'REF',
    invoiceIds: [8n],
  };

  test('a positive amount is an inbound customer payment', () => {
    expect(prepareTransactionPaymentValues(base)).toEqual({
      amount: 100,
      paymentType: 'inbound',
      currencyId: 1n,
      partnerId: 2n,
      partnerType: 'customer',
      journalId: 3n,
      companyId: 4n,
      paymentMethodLineId: 5n,
      paymentTokenId: 6n,
      paymentTransactionId: 7n,
      memo: 'REF',
      writeOffLineVals: [],
      invoiceIds: [8n],
    });
  });

  test('a negative amount is an outbound payment of its absolute value', () => {
    expect(prepareTransactionPaymentValues({ ...base, amount: -25 })).toMatchObject({
      amount: 25,
      paymentType: 'outbound',
    });
  });
});

describe('computePaymentMemoUpdate (payment_transaction.py:120-155)', () => {
  const base = {
    providerReference: 'PROV',
    paymentMemo: 'REF',
    transactionReference: 'REF',
    paymentMethodLineName: 'Card',
  };

  test('a provider reference missing from the memo updates it and the line name', () => {
    expect(computePaymentMemoUpdate(base)).toEqual({
      memo: 'REF - PROV',
      lineName: 'Card: REF - PROV',
    });
  });

  test('an already present reference or no reference changes nothing', () => {
    expect(computePaymentMemoUpdate({ ...base, paymentMemo: 'REF - PROV' })).toBeNull();
    expect(computePaymentMemoUpdate({ ...base, providerReference: null })).toBeNull();
  });
});
