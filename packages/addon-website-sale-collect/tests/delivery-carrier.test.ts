import { describe, expect, test } from 'bun:test';

import {
  assembleCloseLocations,
  checkInStoreDmHasWarehousesWhenPublished,
  checkWarehousesHaveSameCompany,
  computeSupportPickupLocations,
  getDeliveryEstimateSupportedTypes,
  getInStoreDefaultVals,
  inStoreRateShipment,
  parseProductId,
  prepareInStoreCreateValues,
  resolveInStoreCompanyId,
  resolvePickupCountryId,
  type InStoreCarrier,
  type PickupLocationValues,
} from '@odoo/addon-website-sale-collect';

const carrier = (overrides: Partial<InStoreCarrier> = {}): InStoreCarrier => ({
  id: 1,
  deliveryType: 'in_store',
  isPublished: true,
  companyId: 1,
  warehouseIds: [1],
  warehouseCompanyIds: [1],
  ...overrides,
});

describe('_get_in_store_default_vals (delivery_carrier.py:80-88)', () => {
  test('the defaults are rate integration without restrictions', () => {
    expect(getInStoreDefaultVals()).toEqual({
      integration_level: 'rate',
      allow_cash_on_delivery: false,
      country_ids: false,
      state_ids: false,
      zip_prefix_ids: false,
    });
  });
});

describe('constraints (delivery_carrier.py:24-48)', () => {
  test('a published in-store method needs a warehouse', () => {
    expect(() => checkInStoreDmHasWarehousesWhenPublished([carrier({ warehouseIds: [] })])).toThrow(
      'The delivery method must have at least one warehouse to be published.',
    );
  });

  test('an unpublished method or another delivery type needs none', () => {
    expect(() =>
      checkInStoreDmHasWarehousesWhenPublished([
        carrier({ isPublished: false, warehouseIds: [] }),
        carrier({ deliveryType: 'fixed', warehouseIds: [] }),
      ]),
    ).not.toThrow();
  });

  test('a warehouse with another company is refused', () => {
    expect(() => checkWarehousesHaveSameCompany([carrier({ warehouseCompanyIds: [2] })])).toThrow(
      'The delivery method and a warehouse must share the same company',
    );
  });

  test('a warehouse without a company is allowed', () => {
    expect(() =>
      checkWarehousesHaveSameCompany([carrier({ warehouseCompanyIds: [null, 1] })]),
    ).not.toThrow();
  });

  test('a method without a company is not checked', () => {
    expect(() =>
      checkWarehousesHaveSameCompany([carrier({ companyId: null, warehouseCompanyIds: [2] })]),
    ).not.toThrow();
  });
});

describe('delivery method decisions (delivery_carrier.py:19-22,75-78,160-177)', () => {
  test('in-store methods always support pickup locations', () => {
    expect(computeSupportPickupLocations('in_store', false)).toBe(true);
    expect(computeSupportPickupLocations('fixed', true)).toBe(true);
    expect(computeSupportPickupLocations('fixed', false)).toBe(false);
  });

  test('in-store is added to the estimated delivery types', () => {
    expect(getDeliveryEstimateSupportedTypes(['fixed', 'base_on_rule'])).toEqual([
      'fixed',
      'base_on_rule',
      'in_store',
    ]);
  });

  test('in-store rate is the carrier product list price', () => {
    expect(inStoreRateShipment(42.5)).toEqual({
      success: true,
      price: 42.5,
      error_message: false,
      warning_message: false,
    });
  });

  test('the country code from the selector wins over the shipping country', () => {
    expect(resolvePickupCountryId(1, 'BE', () => 2)).toBe(2);
    expect(resolvePickupCountryId(1, null, () => 2)).toBe(1);
    expect(resolvePickupCountryId(1, '', () => 2)).toBe(1);
  });
});

describe('product id parsing (delivery_carrier.py:108-114)', () => {
  test('an integer is selected', () => {
    expect(parseProductId('12')).toBe(12);
    expect(parseProductId(12)).toBe(12);
    expect(parseProductId(' 7 ')).toBe(7);
  });

  test('a falsy or non-integer id selects no product', () => {
    expect(parseProductId(null)).toBeNull();
    expect(parseProductId('')).toBeNull();
    expect(parseProductId('abc')).toBeNull();
    expect(parseProductId('1.5')).toBeNull();
    expect(parseProductId(1.5)).toBeNull();
  });
});

describe('create values (delivery_carrier.py:50-68)', () => {
  test('the company is explicit, then the product company, then the env company', () => {
    expect(resolveInStoreCompanyId(3, 2, 1)).toBe(3);
    expect(resolveInStoreCompanyId(null, 2, 1)).toBe(2);
    expect(resolveInStoreCompanyId(null, null, 1)).toBe(1);
  });

  test('defaults are merged, warehouses linked and published when found', () => {
    expect(prepareInStoreCreateValues({ name: 'Store' }, [1, 2])).toEqual({
      name: 'Store',
      integration_level: 'rate',
      allow_cash_on_delivery: false,
      country_ids: false,
      state_ids: false,
      zip_prefix_ids: false,
      warehouse_ids: [1, 2],
      is_published: true,
    });
    expect(prepareInStoreCreateValues({}, []).is_published).toBe(false);
  });
});

describe('_in_store_get_close_locations assembly (delivery_carrier.py:116-157)', () => {
  const country = { id: 1, name: 'United States', code: 'US', imageUrl: '/us.png' };
  const values = (id: number, distanceCity = 'Scranton'): PickupLocationValues => ({
    id,
    name: 'Shop',
    street: '215 Vine St',
    city: distanceCity,
    state: 'PA',
    zip_code: '18503',
    country_code: 'US',
    latitude: 1,
    longitude: 2,
  });

  test('the Odoo test values: country data, stock data, distance and sorting', () => {
    expect(
      assembleCloseLocations([
        { pickupLocationValues: values(1), stockData: { in_stock: true }, distance: 12, country },
        { pickupLocationValues: values(2), stockData: null, distance: 3, country },
      ]),
    ).toEqual({
      country_data: [
        {
          label: 'United States',
          value: { name: 'United States', code: 'US', image_url: '/us.png' },
        },
      ],
      pickup_location_data: [
        { ...values(2), distance: 3 },
        {
          ...values(1),
          distance: 12,
          additional_data: { in_store_stock_data: { in_stock: true } },
        },
      ],
    });
  });

  test('a warehouse without formatted values is skipped', () => {
    expect(
      assembleCloseLocations([
        { pickupLocationValues: null, stockData: { in_stock: true }, distance: 0, country },
      ]),
    ).toEqual({ country_data: [], pickup_location_data: [] });
  });

  test('empty stock data adds no additional_data', () => {
    const result = assembleCloseLocations([
      { pickupLocationValues: values(1), stockData: {}, distance: 0, country: null },
    ]);
    expect(result.pickup_location_data[0]).toEqual({ ...values(1), distance: 0 });
  });

  test('each distinct country is listed once, in first-seen order', () => {
    const belgium = { id: 2, name: 'Belgium', code: 'BE', imageUrl: '/be.png' };
    const result = assembleCloseLocations([
      { pickupLocationValues: values(1), stockData: null, distance: 0, country },
      { pickupLocationValues: values(2), stockData: null, distance: 0, country: belgium },
      { pickupLocationValues: values(3), stockData: null, distance: 0, country },
    ]);
    expect(result.country_data.map((choice) => choice.label)).toEqual(['United States', 'Belgium']);
  });
});
