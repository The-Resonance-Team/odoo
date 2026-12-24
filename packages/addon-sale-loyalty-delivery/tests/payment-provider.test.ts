// Odoo 20 source: odoo-old/addons/sale_loyalty_delivery/models/payment_provider.py:9-27.
import { describe, expect, test } from 'bun:test';

import {
  filterAvailableProvidersForLoyalty,
  INCOMPATIBLE_WITH_GIFT_CARDS_AND_EWALLETS,
  type PayOnDeliveryProvider,
} from '../index';

const providers: readonly PayOnDeliveryProvider[] = [
  { customMode: 'on_site', payOnDeliveryCodes: ['on_site', 'cash_on_delivery'] },
  { customMode: 'redirect', payOnDeliveryCodes: ['on_site'] },
  { customMode: 'cash_on_delivery', payOnDeliveryCodes: ['cash_on_delivery'] },
];

describe('filterAvailableProvidersForLoyalty (_find_available_providers, payment_provider.py:9-27)', () => {
  test('returns all providers without a sale order', () => {
    expect(
      filterAvailableProvidersForLoyalty({
        providers,
        saleOrderId: null,
        couponPointProgramTypes: ['gift_card'],
      }),
    ).toEqual({ providers, excluded: [], reason: null });
  });

  test('returns all providers when no coupon point uses a gift card or eWallet', () => {
    expect(
      filterAvailableProvidersForLoyalty({
        providers,
        saleOrderId: 7n,
        couponPointProgramTypes: ['loyalty'],
      }),
    ).toEqual({ providers, excluded: [], reason: null });
  });

  test('removes pay-on-delivery providers for gift cards and eWallets and reports why', () => {
    const result = filterAvailableProvidersForLoyalty({
      providers,
      saleOrderId: 7n,
      couponPointProgramTypes: ['discount', 'ewallet'],
    });
    expect(result.providers).toEqual([providers[1]]);
    expect(result.excluded).toEqual([providers[0], providers[2]]);
    expect(result.reason).toBe(INCOMPATIBLE_WITH_GIFT_CARDS_AND_EWALLETS);
  });

  test('returns an empty exclusion list with the reason when no provider is on-site', () => {
    const result = filterAvailableProvidersForLoyalty({
      providers: [providers[1]],
      saleOrderId: 7n,
      couponPointProgramTypes: ['gift_card'],
    });
    expect(result.providers).toEqual([providers[1]]);
    expect(result.excluded).toEqual([]);
    expect(result.reason).toBe('incompatible with gift cards and eWallets');
  });
});
