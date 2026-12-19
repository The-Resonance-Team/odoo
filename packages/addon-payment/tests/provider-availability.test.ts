import { describe, expect, test } from 'bun:test';

import {
  findAvailableProviders,
  isTokenizationRequired,
  type AvailabilityReport,
  type FindAvailableProvidersOptions,
  type ProviderAvailabilityRecord,
} from '../index';

// Source: addons/payment/models/payment_provider.py:820-1252 and
// tests/test_payment_provider.py availability tests.

function provider(
  id: number,
  overrides: Partial<ProviderAvailabilityRecord> = {},
): ProviderAvailabilityRecord {
  return {
    id,
    isPublished: true,
    allowTokenization: true,
    allowExpressCheckout: true,
    availableCountryIds: [],
    availableCurrencyIds: [],
    minimumAmount: 0,
    maximumAmount: 0,
    moduleState: 'installed',
    companyId: null,
    ...overrides,
  };
}

function providerOptions(
  overrides: Partial<FindAvailableProvidersOptions> = {},
): FindAvailableProvidersOptions {
  return {
    providers: [provider(1)],
    companyId: 10,
    companyAncestorIds: [10, 1],
    isInternalUser: false,
    partnerCountryId: null,
    currencyId: null,
    amount: 1111.11,
    convertedAmount: 1111.11,
    currencyRounding: 0.01,
    isValidation: false,
    forceTokenization: false,
    isTokenizationRequired: false,
    isExpressCheckout: false,
    ...overrides,
  };
}

describe('provider availability (payment_provider.py:820-1043)', () => {
  test('an installed provider of the company is available', () => {
    expect(findAvailableProviders(providerOptions()).map((p) => p.id)).toEqual([1]);
  });

  test('unpublished providers are hidden from non-internal users only', () => {
    const options = providerOptions({ providers: [provider(1, { isPublished: false })] });
    expect(findAvailableProviders(options)).toEqual([]);
    expect(findAvailableProviders({ ...options, isInternalUser: true }).map((p) => p.id)).toEqual([
      1,
    ]);
  });

  test('the company must be the company or one of its ancestors', () => {
    expect(
      findAvailableProviders(providerOptions({ providers: [provider(1, { companyId: 1 })] })),
    ).toHaveLength(1);
    expect(
      findAvailableProviders(providerOptions({ providers: [provider(1, { companyId: 5 })] })),
    ).toHaveLength(0);
    expect(
      findAvailableProviders(providerOptions({ providers: [provider(1, { companyId: null })] })),
    ).toHaveLength(1);
  });

  test('providers without a module count as installed', () => {
    expect(
      findAvailableProviders(providerOptions({ providers: [provider(1, { moduleState: null })] })),
    ).toHaveLength(1);
    expect(
      findAvailableProviders(
        providerOptions({ providers: [provider(1, { moduleState: 'to install' })] }),
      ),
    ).toHaveLength(0);
  });

  test('the partner country must be supported when the provider restricts it', () => {
    const restricted = providerOptions({
      providers: [provider(1, { availableCountryIds: [20] })],
      partnerCountryId: 20,
    });
    expect(findAvailableProviders(restricted)).toHaveLength(1);
    expect(findAvailableProviders({ ...restricted, partnerCountryId: 21 })).toHaveLength(0);
    expect(
      findAvailableProviders({
        ...restricted,
        providers: [provider(1)],
        partnerCountryId: 21,
      }),
    ).toHaveLength(1);
  });

  test('the currency must be supported when the provider restricts it', () => {
    const restricted = providerOptions({
      providers: [provider(1, { availableCurrencyIds: [30] })],
      currencyId: 30,
    });
    expect(findAvailableProviders(restricted)).toHaveLength(1);
    expect(findAvailableProviders({ ...restricted, currencyId: 31 })).toHaveLength(0);
  });

  test('minimum and maximum amounts bound the converted amount', () => {
    const belowMin = providerOptions({
      providers: [provider(1, { minimumAmount: 100 })],
      currencyId: 30,
      convertedAmount: 50,
    });
    expect(findAvailableProviders(belowMin)).toHaveLength(0);
    expect(findAvailableProviders({ ...belowMin, convertedAmount: 100 })).toHaveLength(1);
    const aboveMax = providerOptions({
      providers: [provider(1, { maximumAmount: 100 })],
      currencyId: 30,
      convertedAmount: 150,
    });
    expect(findAvailableProviders(aboveMax)).toHaveLength(0);
    expect(findAvailableProviders({ ...aboveMax, convertedAmount: 100 })).toHaveLength(1);
    expect(
      findAvailableProviders(
        providerOptions({ providers: [provider(1, { minimumAmount: 0, maximumAmount: 0 })] }),
      ),
    ).toHaveLength(1);
  });

  test('validation transactions skip the amount bounds', () => {
    expect(
      findAvailableProviders(
        providerOptions({
          providers: [provider(1, { minimumAmount: 100 })],
          convertedAmount: 50,
          isValidation: true,
          currencyId: 30,
        }),
      ),
    ).toHaveLength(1);
  });

  test('tokenization is required when forced or context-required', () => {
    const disabled = providerOptions({
      providers: [provider(1, { allowTokenization: false })],
      forceTokenization: true,
    });
    expect(findAvailableProviders(disabled)).toHaveLength(0);
    expect(findAvailableProviders({ ...disabled, forceTokenization: false })).toHaveLength(1);
    expect(
      findAvailableProviders({
        ...disabled,
        forceTokenization: false,
        isTokenizationRequired: true,
      }),
    ).toHaveLength(0);
    expect(isTokenizationRequired()).toBe(false);
  });

  test('express checkout requires provider support', () => {
    const options = providerOptions({
      providers: [provider(1, { allowExpressCheckout: false })],
      isExpressCheckout: true,
    });
    expect(findAvailableProviders(options)).toHaveLength(0);
    expect(findAvailableProviders({ ...options, isExpressCheckout: false })).toHaveLength(1);
  });

  test('the report covers every filtering reason', () => {
    const available = provider(1);
    const invalidCountry = provider(2, { availableCountryIds: [20] });
    const belowMin = provider(3, { minimumAmount: 5000 });
    const exceedingMax = provider(4, { maximumAmount: 10 });
    const invalidCurrency = provider(5, { availableCurrencyIds: [30] });
    const noTokenization = provider(6, { allowTokenization: false });
    const noExpress = provider(7, { allowExpressCheckout: false });
    const report: AvailabilityReport<ProviderAvailabilityRecord> = {};
    findAvailableProviders(
      providerOptions({
        providers: [
          available,
          invalidCountry,
          belowMin,
          exceedingMax,
          invalidCurrency,
          noTokenization,
          noExpress,
        ],
        partnerCountryId: 21,
        currencyId: 31,
        convertedAmount: 1111.11,
        forceTokenization: true,
        isExpressCheckout: true,
        report,
      }),
    );
    const entries = report.providers!;
    expect(entries.get(available)).toEqual({ available: true, reason: '' });
    expect(entries.get(invalidCountry)).toEqual({
      available: false,
      reason: 'Incompatible country',
    });
    expect(entries.get(belowMin)).toEqual({
      available: false,
      reason: 'Minimum or maximum amount exceeded',
    });
    expect(entries.get(exceedingMax)).toEqual({
      available: false,
      reason: 'Minimum or maximum amount exceeded',
    });
    expect(entries.get(invalidCurrency)).toEqual({
      available: false,
      reason: 'Incompatible currency',
    });
    expect(entries.get(noTokenization)).toEqual({
      available: false,
      reason: 'Tokenization not supported',
    });
    expect(entries.get(noExpress)).toEqual({
      available: false,
      reason: 'Express checkout not supported',
    });
  });
});
