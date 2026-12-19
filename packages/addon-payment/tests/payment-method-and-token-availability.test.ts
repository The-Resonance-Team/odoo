import { describe, expect, test } from 'bun:test';

import {
  findAvailablePaymentMethods,
  getValidationAmount,
  getValidationCurrency,
  isTokenAvailable,
  type AvailabilityReport,
  type FindAvailablePaymentMethodsOptions,
  type PaymentMethodAvailabilityRecord,
} from '../index';

function method(
  id: number,
  overrides: Partial<PaymentMethodAvailabilityRecord> = {},
): PaymentMethodAvailabilityRecord {
  return {
    id,
    code: `pm_${id}`,
    active: true,
    primaryPaymentMethodId: null,
    supportTokenization: true,
    supportExpressCheckout: true,
    supportedCountryIds: [],
    supportedCurrencyIds: [],
    ...overrides,
  };
}

function methodOptions(
  overrides: Partial<FindAvailablePaymentMethodsOptions> = {},
): FindAvailablePaymentMethodsOptions {
  return {
    paymentMethods: [method(1)],
    partnerCountryId: null,
    currencyId: null,
    forceTokenization: false,
    isExpressCheckout: false,
    ...overrides,
  };
}

describe('payment method availability (payment_provider.py:1059-1168)', () => {
  test('only active primary methods are considered', () => {
    expect(
      findAvailablePaymentMethods(
        methodOptions({
          paymentMethods: [
            method(1),
            method(2, { active: false }),
            method(3, { primaryPaymentMethodId: 1 }),
            method(4, { code: 'unknown' }),
          ],
        }),
      ).map((pm) => pm.id),
    ).toEqual([1]);
  });

  test('country, currency, tokenization and express filters apply', () => {
    expect(
      findAvailablePaymentMethods(
        methodOptions({
          paymentMethods: [
            method(1, { supportedCountryIds: [20] }),
            method(2, { supportedCountryIds: [20] }),
          ],
          partnerCountryId: 20,
        }),
      ).map((pm) => pm.id),
    ).toEqual([1, 2]);
    expect(
      findAvailablePaymentMethods(
        methodOptions({
          paymentMethods: [method(1, { supportedCountryIds: [20] }), method(2)],
          partnerCountryId: 21,
        }),
      ).map((pm) => pm.id),
    ).toEqual([2]);
    expect(
      findAvailablePaymentMethods(
        methodOptions({
          paymentMethods: [method(1, { supportedCurrencyIds: [30] }), method(2)],
          currencyId: 31,
        }),
      ).map((pm) => pm.id),
    ).toEqual([2]);
    expect(
      findAvailablePaymentMethods(
        methodOptions({
          paymentMethods: [method(1, { supportTokenization: false }), method(2)],
          forceTokenization: true,
        }),
      ).map((pm) => pm.id),
    ).toEqual([2]);
    expect(
      findAvailablePaymentMethods(
        methodOptions({
          paymentMethods: [method(1, { supportExpressCheckout: false }), method(2)],
          isExpressCheckout: true,
        }),
      ).map((pm) => pm.id),
    ).toEqual([2]);
  });

  test('the payment method report covers every reason', () => {
    const base = method(1);
    const invalidCountry = method(2, { supportedCountryIds: [20] });
    const invalidCurrency = method(3, { supportedCurrencyIds: [30] });
    const noTokenization = method(4, { supportTokenization: false });
    const noExpress = method(5, { supportExpressCheckout: false });
    const report: AvailabilityReport<PaymentMethodAvailabilityRecord> = {};
    findAvailablePaymentMethods(
      methodOptions({
        paymentMethods: [base, invalidCountry, invalidCurrency, noTokenization, noExpress],
        partnerCountryId: 21,
        currencyId: 31,
        forceTokenization: true,
        isExpressCheckout: true,
        report,
      }),
    );
    const entries = report.paymentMethods!;
    expect(entries.get(base)).toEqual({ available: true, reason: '' });
    expect(entries.get(invalidCountry)?.reason).toBe('Incompatible country');
    expect(entries.get(invalidCurrency)?.reason).toBe('Incompatible currency');
    expect(entries.get(noTokenization)?.reason).toBe('Tokenization not supported');
    expect(entries.get(noExpress)?.reason).toBe('Express checkout not supported');
  });
});

describe('validation currency and tokens (payment_provider.py:1170-1252)', () => {
  const companyCurrency = 99;

  test('the first currency supported by both sides wins', () => {
    expect(getValidationCurrency([], [], companyCurrency)).toBe(companyCurrency);
    expect(getValidationCurrency([30], [], companyCurrency)).toBe(30);
    expect(getValidationCurrency([], [40], companyCurrency)).toBe(40);
    expect(getValidationCurrency([30, 31], [31, 32], companyCurrency)).toBe(31);
  });

  test('no intersection falls back to the company currency', () => {
    expect(getValidationCurrency([30], [40], companyCurrency)).toBe(companyCurrency);
  });

  test('the validation amount is zero by default', () => {
    expect(getValidationAmount()).toBe(0);
  });

  test('tokens belong to a provider and the exact partner', () => {
    const token = { id: 1, providerId: 7, partnerId: 3 };
    expect(isTokenAvailable(token, [7], 3)).toBe(true);
    expect(isTokenAvailable(token, [8], 3)).toBe(false);
    expect(isTokenAvailable(token, [7], 4)).toBe(false);
  });
});
