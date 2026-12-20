import { describe, expect, test } from 'bun:test';

import {
  filterWebsiteDeliveryMethods,
  hasInStoreCombinationInfo,
  selectDeliveryCountry,
  selectFastestDeliveryMethod,
  selectInStoreStockSource,
  type WebsiteDeliveryMethod,
} from '@odoo/addon-website-sale-collect';

describe('_get_additional_combination_info early return (product_template.py:24-27)', () => {
  test('only variants of goods get in-store data', () => {
    expect(hasInStoreCombinationInfo({ isProductVariant: true, type: 'consu' })).toBe(true);
    expect(hasInStoreCombinationInfo({ isProductVariant: false, type: 'consu' })).toBe(false);
    expect(hasInStoreCombinationInfo({ isProductVariant: true, type: 'service' })).toBe(false);
  });
});

describe('available delivery methods search (product_template.py:49-55)', () => {
  const method = (overrides: Partial<WebsiteDeliveryMethod> = {}): WebsiteDeliveryMethod => ({
    id: 1,
    websiteId: false,
    isPublished: true,
    deliveryType: 'fixed',
    ...overrides,
  });

  test('methods of the website or of no website, published, not in-store', () => {
    expect(
      filterWebsiteDeliveryMethods(
        [
          method({ id: 1 }),
          method({ id: 2, websiteId: 1 }),
          method({ id: 3, websiteId: 2 }),
          method({ id: 4, isPublished: false }),
          method({ id: 5, deliveryType: 'in_store' }),
        ],
        1,
      ).map((m) => m.id),
    ).toEqual([1, 2]);
  });
});

describe('fastest delivery method (product_template.py:89-95)', () => {
  test('a method with an estimated date comes before one without', () => {
    expect(
      selectFastestDeliveryMethod([
        { id: 1, estimatedDates: [] },
        { id: 2, estimatedDates: [new Date('2026-01-10')] },
      ])?.id,
    ).toBe(2);
  });

  test('the earliest estimated date wins', () => {
    expect(
      selectFastestDeliveryMethod([
        { id: 1, estimatedDates: [new Date('2026-01-10')] },
        { id: 2, estimatedDates: [new Date('2026-01-08')] },
      ])?.id,
    ).toBe(2);
  });

  test('ties keep the first method and no method gives none', () => {
    const same = new Date('2026-01-08');
    expect(
      selectFastestDeliveryMethod([
        { id: 1, estimatedDates: [same] },
        { id: 2, estimatedDates: [same] },
      ])?.id,
    ).toBe(1);
    expect(selectFastestDeliveryMethod([])).toBeNull();
  });
});

describe('partner country selection (product_template.py:56-71)', () => {
  const base = {
    partnerCountryId: 1,
    isPublicUser: false,
    userPartnerCountryId: 2,
    geoIpCountryCode: 'BE',
    countryIdByCode: () => 3,
  };

  test('the shipping partner country wins', () => {
    expect(selectDeliveryCountry(base)).toBe(1);
  });

  test('a logged user falls back to their own country', () => {
    expect(selectDeliveryCountry({ ...base, partnerCountryId: null })).toBe(2);
  });

  test('a public user does not use the user country', () => {
    expect(
      selectDeliveryCountry({
        ...base,
        partnerCountryId: null,
        isPublicUser: true,
        userPartnerCountryId: 2,
      }),
    ).toBe(3);
  });

  test('the GeoIP country code is the last fallback', () => {
    expect(
      selectDeliveryCountry({
        ...base,
        partnerCountryId: null,
        isPublicUser: true,
        geoIpCountryCode: 'BE',
      }),
    ).toBe(3);
  });

  test('an unresolvable code stays empty', () => {
    expect(
      selectDeliveryCountry({
        ...base,
        partnerCountryId: null,
        isPublicUser: true,
        geoIpCountryCode: 'XX',
        countryIdByCode: () => null,
      }),
    ).toBeNull();
  });
});

describe('in-store stock source (product_template.py:101-121)', () => {
  test('a selected pickup location uses its store', () => {
    expect(selectInStoreStockSource({ orderCarrierInStore: true, pickupLocationId: 7 })).toEqual({
      kind: 'selected',
      warehouseId: 7,
    });
  });

  test('otherwise the best warehouse stock is used', () => {
    expect(selectInStoreStockSource({ orderCarrierInStore: true, pickupLocationId: null })).toEqual(
      {
        kind: 'max-warehouse-stock',
      },
    );
    expect(selectInStoreStockSource({ orderCarrierInStore: false, pickupLocationId: 7 })).toEqual({
      kind: 'max-warehouse-stock',
    });
  });
});
