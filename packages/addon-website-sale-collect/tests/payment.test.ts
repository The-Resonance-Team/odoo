import { describe, expect, test } from 'bun:test';

import {
  copyPaymentProviderData,
  filterAvailableProviders,
  getDefaultPaymentMethodCodes,
  getOnSiteStatusMessage,
  getPayOnDeliveryMethodCodes,
  getPayOnDeliveryProviderCodes,
  type PaymentProviderRef,
  type ProviderAvailabilityConditions,
} from '@odoo/addon-website-sale-collect';

const onSite: PaymentProviderRef = { id: 1, code: 'custom', customMode: 'on_site' };
const stripe: PaymentProviderRef = { id: 2, code: 'stripe', customMode: false };
const customOther: PaymentProviderRef = { id: 3, code: 'custom', customMode: 'demo' };

const conditions = (
  overrides: Partial<ProviderAvailabilityConditions> = {},
): ProviderAvailabilityConditions => ({
  orderExists: true,
  inStoreDelivery: true,
  hasPhysicalProduct: true,
  amountBelowRemainingBalance: false,
  ...overrides,
});

describe('Pay on site codes (payment_method.py:9-11, payment_provider.py:85-89)', () => {
  test('the method code joins the super codes', () => {
    expect([...getPayOnDeliveryMethodCodes(['card'])].sort()).toEqual(['card', 'pay_on_site']);
  });

  test('the provider code joins the super codes', () => {
    expect([...getPayOnDeliveryProviderCodes(['adyen'])].sort()).toEqual(['adyen', 'on_site']);
  });
});

describe('_get_default_payment_method_codes (payment_provider.py:16-21)', () => {
  test('an on-site provider defaults to Pay on site', () => {
    expect([...getDefaultPaymentMethodCodes('on_site', ['card'])]).toEqual(['pay_on_site']);
  });

  test('another provider keeps the super codes', () => {
    expect([...getDefaultPaymentMethodCodes('demo', ['card'])]).toEqual(['card']);
  });
});

describe('copy_data (payment_provider.py:23-32)', () => {
  test('a copy of an on-site provider is live', () => {
    const values = [{ name: 'On site' }];
    expect(copyPaymentProviderData('on_site', values)).toEqual([
      { name: 'On site', is_live: true },
    ]);
    expect(values).toEqual([{ name: 'On site' }]);
  });

  test('another provider copy is unchanged', () => {
    expect(copyPaymentProviderData('demo', [{ is_live: false }])).toEqual([{ is_live: false }]);
  });
});

describe('_find_available_providers (payment_provider.py:34-83)', () => {
  const providers = [onSite, stripe, customOther];

  test('the Odoo test: on-site is available for an in-store order', () => {
    const result = filterAvailableProviders(providers, conditions());
    expect(result.availableProviders).toEqual(providers);
    expect(result.excludedProviders).toEqual([]);
    expect(result.reason).toBeNull();
    expect(result.report).toBeNull();
  });

  test('the Odoo test: on-site is unavailable without an in-store delivery', () => {
    const result = filterAvailableProviders(providers, conditions({ inStoreDelivery: false }));
    expect(result.availableProviders).toEqual([stripe, customOther]);
    expect(result.excludedProviders).toEqual([onSite]);
    expect(result.reason).toBe('No in-store delivery methods available');
    expect(result.report).toEqual({
      providerIds: [1],
      available: false,
      reason: 'No in-store delivery methods available',
    });
  });

  test('no order is reported first', () => {
    expect(filterAvailableProviders(providers, conditions({ orderExists: false })).reason).toBe(
      'In-store is only allowed if a sales order exists',
    );
  });

  test('a cart without physical products is reported like a non in-store delivery', () => {
    expect(
      filterAvailableProviders(providers, conditions({ hasPhysicalProduct: false })).reason,
    ).toBe('No in-store delivery methods available');
  });

  test('the Odoo test: an amount below the remaining balance is refused', () => {
    const result = filterAvailableProviders(
      providers,
      conditions({ amountBelowRemainingBalance: true }),
    );
    expect(result.excludedProviders).toEqual([onSite]);
    expect(result.reason).toBe('In-store not allowed to pay less than the order remaining balance');
  });

  test('only the custom on-site provider is filtered out', () => {
    const fakeOnSite = { id: 4, code: 'stripe', customMode: 'on_site' as const };
    const result = filterAvailableProviders(
      [...providers, fakeOnSite],
      conditions({ inStoreDelivery: false }),
    );
    expect(result.excludedProviders).toEqual([onSite]);
    expect(result.availableProviders).toContain(fakeOnSite);
  });
});

describe('_get_status_message (payment_transaction.py:12-30)', () => {
  const orderDate = new Date('2026-01-05T10:00:00Z');

  test('an on-site order committed on another day says when it will be ready', () => {
    expect(
      getOnSiteStatusMessage({
        orderWebsiteId: 1,
        providerCustomMode: 'on_site',
        commitmentDate: new Date('2026-01-07T08:00:00Z'),
        orderDate,
      }),
    ).toEqual({ code: 'ready-on', commitmentDate: '2026-01-07' });
  });

  test('the same day keeps the super message', () => {
    expect(
      getOnSiteStatusMessage({
        orderWebsiteId: 1,
        providerCustomMode: 'on_site',
        commitmentDate: new Date('2026-01-05T18:00:00Z'),
        orderDate,
      }),
    ).toBeNull();
  });

  test('no website, another provider or no commitment date keep the super message', () => {
    const base = {
      orderWebsiteId: 1,
      providerCustomMode: 'on_site',
      commitmentDate: new Date('2026-01-07T08:00:00Z'),
      orderDate,
    };
    expect(getOnSiteStatusMessage({ ...base, orderWebsiteId: null })).toBeNull();
    expect(getOnSiteStatusMessage({ ...base, providerCustomMode: 'demo' })).toBeNull();
    expect(getOnSiteStatusMessage({ ...base, commitmentDate: null })).toBeNull();
  });
});
