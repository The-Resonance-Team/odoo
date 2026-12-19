import { describe, expect, test } from 'bun:test';

import {
  checkPaymentMethodLineUnlink,
  computePaymentMethodLineName,
  computePaymentProviderId,
  mergePaymentMethodInformation,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_payment/models/.

describe('mergePaymentMethodInformation (account_payment_method.py:10-20)', () => {
  test('provider codes become electronic bank methods', () => {
    expect(mergePaymentMethodInformation({}, ['stripe', 'paypal'])).toEqual({
      stripe: { mode: 'electronic', type: ['bank'] },
      paypal: { mode: 'electronic', type: ['bank'] },
    });
  });

  test('none and custom are skipped and base entries are kept', () => {
    const merged = mergePaymentMethodInformation({ manual: { mode: 'unique', type: ['bank'] } }, [
      'none',
      'custom',
      'manual',
    ]);
    expect(merged.none).toBeUndefined();
    expect(merged.custom).toBeUndefined();
    expect(merged.manual).toEqual({ mode: 'electronic', type: ['bank'] });
  });
});

describe('computePaymentMethodLineName (account_payment_method_line.py:19-24)', () => {
  test('an empty name takes the provider name', () => {
    expect(computePaymentMethodLineName({ name: false, providerName: 'Stripe' })).toBe('Stripe');
    expect(computePaymentMethodLineName({ name: '', providerName: 'Stripe' })).toBe('Stripe');
  });

  test('an existing name wins and no provider leaves it empty', () => {
    expect(computePaymentMethodLineName({ name: 'Card', providerName: 'Stripe' })).toBe('Card');
    expect(computePaymentMethodLineName({ name: null, providerName: null })).toBeNull();
  });
});

describe('computePaymentProviderId (account_payment_method_line.py:26-58)', () => {
  const base = {
    companyId: 1n,
    paymentMethodId: 5n,
    currentProviderId: null,
    methodMode: 'electronic',
    manageProviders: true,
    providerIds: [10n, 11n],
    protectedProviderIds: [],
  };

  test('takes the first candidate provider', () => {
    expect(computePaymentProviderId(base)).toBe(10n);
  });

  test('skips providers already protected by the journal', () => {
    expect(computePaymentProviderId({ ...base, protectedProviderIds: [10n] })).toBe(11n);
    expect(computePaymentProviderId({ ...base, protectedProviderIds: [10n, 11n] })).toBeNull();
  });

  test('keeps the current provider and does nothing when conditions fail', () => {
    expect(computePaymentProviderId({ ...base, currentProviderId: 9n })).toBe(9n);
    expect(computePaymentProviderId({ ...base, companyId: null })).toBeNull();
    expect(computePaymentProviderId({ ...base, paymentMethodId: null })).toBeNull();
    expect(computePaymentProviderId({ ...base, manageProviders: false })).toBeNull();
    expect(computePaymentProviderId({ ...base, methodMode: 'unique' })).toBeNull();
  });
});

describe('checkPaymentMethodLineUnlink (account_payment_method_line.py:61-72)', () => {
  test('a provider not in to-remove blocks the deletion', () => {
    expect(
      checkPaymentMethodLineUnlink([
        { displayName: 'Stripe', moduleState: 'installed' },
        { displayName: 'Gone', moduleState: 'to remove' },
      ]),
    ).toEqual({ blocked: true, linkedProviderNames: ['Stripe'] });
  });

  test('all to-remove providers allow the deletion', () => {
    expect(
      checkPaymentMethodLineUnlink([{ displayName: 'Gone', moduleState: 'to remove' }]),
    ).toEqual({ blocked: false, linkedProviderNames: [] });
    expect(checkPaymentMethodLineUnlink([])).toEqual({
      blocked: false,
      linkedProviderNames: [],
    });
  });
});
