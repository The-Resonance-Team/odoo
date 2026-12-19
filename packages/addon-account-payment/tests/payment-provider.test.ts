import { describe, expect, test } from 'bun:test';

import {
  computePaymentMethodOutstandingAccountId,
  filterProvidersByPricelist,
  getPaymentProviderJournalDomain,
  planEnsurePaymentMethodLine,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_payment/models/payment_provider.py.

describe('getPaymentProviderJournalDomain (payment_provider.py:118-119)', () => {
  test('a bank journal of the provider company', () => {
    expect(getPaymentProviderJournalDomain(7n)).toEqual([
      ['company_id', '=', 7n],
      ['type', '=', 'bank'],
    ]);
  });
});

describe('filterProvidersByPricelist (payment_provider.py:132-157)', () => {
  const providers = [
    { id: 1n, availablePricelistIds: [] },
    { id: 2n, availablePricelistIds: [10n] },
    { id: 3n, availablePricelistIds: [20n] },
  ];

  test('without a partner pricelist nothing is filtered', () => {
    expect(filterProvidersByPricelist(providers, null)).toEqual({
      availableProviderIds: [1n, 2n, 3n],
      unavailableProviderIds: [],
    });
  });

  test('an empty allowed list means every pricelist, otherwise it must match', () => {
    expect(filterProvidersByPricelist(providers, 10n)).toEqual({
      availableProviderIds: [1n, 2n],
      unavailableProviderIds: [3n],
    });
  });
});

describe('computePaymentMethodOutstandingAccountId (payment_provider.py:91-100)', () => {
  const chartAccounts = { debitAccountId: 100n, creditAccountId: 200n };

  test('custom has none, inbound uses the debit and other types the credit account', () => {
    expect(
      computePaymentMethodOutstandingAccountId({
        code: 'custom',
        paymentType: 'inbound',
        chartAccounts,
        transferAccountId: 300n,
      }),
    ).toBeNull();
    expect(
      computePaymentMethodOutstandingAccountId({
        code: 'manual',
        paymentType: 'inbound',
        chartAccounts,
        transferAccountId: 300n,
      }),
    ).toBe(100n);
    expect(
      computePaymentMethodOutstandingAccountId({
        code: 'manual',
        paymentType: 'outbound',
        chartAccounts,
        transferAccountId: 300n,
      }),
    ).toBe(200n);
  });

  test('falls back to the company transfer account', () => {
    expect(
      computePaymentMethodOutstandingAccountId({
        code: 'manual',
        paymentType: 'inbound',
        chartAccounts: { debitAccountId: null, creditAccountId: null },
        transferAccountId: 300n,
      }),
    ).toBe(300n);
    expect(
      computePaymentMethodOutstandingAccountId({
        code: 'manual',
        paymentType: 'inbound',
        chartAccounts: { debitAccountId: null, creditAccountId: null },
        transferAccountId: null,
      }),
    ).toBeNull();
  });
});

describe('planEnsurePaymentMethodLine (payment_provider.py:37-89)', () => {
  const base = {
    hasId: true,
    providerId: 1n,
    providerName: 'Stripe',
    journalId: 5n,
    code: 'stripe',
    defaultPaymentMethodId: 7n,
    providerLine: null,
    sameCodeLine: null,
    sameCodeLineForAccount: null,
    allowCreate: true,
    outstandingAccountId: 100n,
  };

  test('a new provider or no default method does nothing', () => {
    expect(planEnsurePaymentMethodLine({ ...base, hasId: false })).toEqual({ kind: 'none' });
    expect(planEnsurePaymentMethodLine({ ...base, defaultPaymentMethodId: null })).toEqual({
      kind: 'none',
    });
  });

  test('no journal unlinks the provider line', () => {
    expect(
      planEnsurePaymentMethodLine({
        ...base,
        journalId: null,
        providerLine: { id: 9n, journalId: 5n },
      }),
    ).toEqual({ kind: 'unlink', lineId: 9n });
  });

  test('an existing provider line is claimed and updated', () => {
    expect(
      planEnsurePaymentMethodLine({ ...base, providerLine: { id: 9n, journalId: 4n } }),
    ).toEqual({
      kind: 'update',
      lineId: 9n,
      values: { paymentProviderId: 1n, journalId: 5n, name: 'Stripe' },
    });
  });

  test('a same-code line without provider is claimed when no provider line exists', () => {
    expect(
      planEnsurePaymentMethodLine({
        ...base,
        providerLine: null,
        sameCodeLine: { id: 8n, journalId: 4n },
      }),
    ).toEqual({
      kind: 'update',
      lineId: 8n,
      values: { paymentProviderId: 1n, journalId: 5n, name: 'Stripe' },
    });
  });

  test('creates with the outstanding account, or the same-code account', () => {
    expect(planEnsurePaymentMethodLine(base)).toEqual({
      kind: 'create',
      values: {
        name: 'Stripe',
        paymentMethodId: 7n,
        journalId: 5n,
        paymentProviderId: 1n,
        paymentAccountId: 100n,
      },
    });
    expect(
      planEnsurePaymentMethodLine({
        ...base,
        sameCodeLineForAccount: { paymentAccountId: 50n },
      }),
    ).toMatchObject({ kind: 'create', values: { paymentAccountId: 50n } });
    expect(planEnsurePaymentMethodLine({ ...base, allowCreate: false })).toEqual({
      kind: 'none',
    });
  });

  test('a SEPA direct debit line is named Online SEPA', () => {
    expect(planEnsurePaymentMethodLine({ ...base, code: 'sepa_direct_debit' })).toMatchObject({
      kind: 'create',
      values: { name: 'Online SEPA' },
    });
  });
});
