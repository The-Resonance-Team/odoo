import { describe, expect, test } from 'bun:test';

import {
  canReturnPresetImageContent,
  checkDeliveryAddressForPartner,
  computeDeliveryFromAddress,
  defaultDeliveryDistanceUnit,
  deliveryFromAddressParts,
  deliveryMaxDistanceKm,
  formatPresetDate,
  haversineDistanceKm,
  localizePresetDeliveryAddress,
  planPresetAddressDefaults,
  presetNeedsEmail,
  presetNeedsPhone,
  presetSlotPrefix,
  serviceAtTable,
  sortRestaurantTables,
} from '../index';

describe('pos.preset address and defaults', () => {
  // Sources: pos_preset.py:71-164, pos_preset.js.
  test('delivery address parts fall back to company fields and skip blanks', () => {
    const parts = deliveryFromAddressParts({
      presetStreet: 'Rue du Bronx 90',
      presetCity: '',
      presetZip: null,
      presetStateName: 'Ramillies',
      presetCountryName: null,
      companyStreet: 'Company St',
      companyCity: 'Brussels',
      companyZip: '1000',
      companyStateName: 'Brabant',
      companyCountryName: 'Belgium',
    });
    expect(parts).toEqual(['Rue du Bronx 90', '1000', 'Brussels', 'Ramillies', 'Belgium']);
    expect(
      computeDeliveryFromAddress({
        companyStreet: 'Main St 1',
        companyCity: 'Brussels',
        companyZip: '1000',
        companyCountryName: 'Belgium',
      }),
    ).toBe('Main St 1, 1000, Brussels, Belgium');
  });

  test('default address copies an existing delivery preset', () => {
    const defaults = planPresetAddressDefaults({
      requestedFields: [
        'delivery_from_street',
        'delivery_from_latitude',
        'delivery_from_longitude',
        'name',
      ],
      existing: {
        delivery_from_street: 'Existing St',
        delivery_from_zip: '9999',
        delivery_from_city: 'Old City',
        delivery_from_state_id: 3,
        delivery_from_country_id: 4,
        delivery_from_latitude: 50.1,
        delivery_from_longitude: 4.2,
      },
      company: { street: 'Company St' },
      geoFind: () => {
        throw new Error('not called');
      },
    });
    expect(defaults).toEqual({
      delivery_from_street: 'Existing St',
      delivery_from_latitude: 50.1,
      delivery_from_longitude: 4.2,
    });
    expect(
      planPresetAddressDefaults({
        requestedFields: ['name'],
        company: { street: 'Company St' },
        geoFind: () => null,
      }),
    ).toEqual({});
  });

  test('default address geolocates the company address when no preset exists', () => {
    let query: unknown;
    const defaults = planPresetAddressDefaults({
      requestedFields: ['delivery_from_street'],
      existing: null,
      company: {
        street: 'Main St 1',
        city: 'Bxl',
        zip: '1000',
        countryId: 2,
        stateId: 3,
        stateName: 'Bxl',
        countryName: 'Belgium',
      },
      geoFind: (address, forceCountry) => {
        query = { address, forceCountry };
        return [50.85, 4.35];
      },
    });
    expect(query).toEqual({
      address: {
        street: 'Main St 1',
        zip: '1000',
        city: 'Bxl',
        state: 'Bxl',
        country: 'Belgium',
      },
      forceCountry: 'Belgium',
    });
    expect(defaults).toEqual({
      delivery_from_street: 'Main St 1',
      delivery_from_city: 'Bxl',
      delivery_from_zip: '1000',
      delivery_from_country_id: 2,
      delivery_from_state_id: 3,
      delivery_from_latitude: 50.85,
      delivery_from_longitude: 4.35,
    });
    expect(
      planPresetAddressDefaults({
        requestedFields: ['delivery_from_street'],
        company: {},
        geoFind: () => [1, 2],
      }),
    ).toEqual({});
    expect(
      planPresetAddressDefaults({
        requestedFields: ['delivery_from_street'],
        company: { street: 'Broken' },
        geoFind: () => {
          throw new Error('geocoder down');
        },
      }),
    ).toEqual({});
    expect(
      planPresetAddressDefaults({
        requestedFields: ['delivery_from_street'],
        company: { street: 'No result' },
        geoFind: () => null,
      }),
    ).toEqual({});
  });

  test('geo-localize resets empty addresses, updates found ones and validates failures', () => {
    expect(
      localizePresetDeliveryAddress({
        hasAddress: false,
        hasAnyAddressField: false,
        geoFind: () => [1, 2],
      }),
    ).toEqual({ action: 'reset', latitude: 0, longitude: 0 });
    expect(
      localizePresetDeliveryAddress({
        hasAddress: true,
        hasAnyAddressField: false,
        geoFind: () => [1, 2],
      }),
    ).toEqual({ action: 'reset', latitude: 0, longitude: 0 });
    expect(
      localizePresetDeliveryAddress({
        hasAddress: true,
        hasAnyAddressField: true,
        geoFind: () => [50.1, 4.2],
      }),
    ).toEqual({ action: 'set', latitude: 50.1, longitude: 4.2 });
    expect(
      localizePresetDeliveryAddress({
        hasAddress: true,
        hasAnyAddressField: true,
        geoFind: () => {
          throw new Error('UserError');
        },
      }),
    ).toEqual({ action: 'unchanged' });
    expect(() =>
      localizePresetDeliveryAddress({
        hasAddress: true,
        hasAnyAddressField: true,
        geoFind: () => null,
      }),
    ).toThrow('The delivery address could not be geolocated.');
  });

  test('image access, preset needs, slots and sorted tables', () => {
    expect(canReturnPresetImageContent('image_128')).toBe(true);
    expect(canReturnPresetImageContent('image_512')).toBe(true);
    expect(canReturnPresetImageContent('image_1024')).toBe(false);
    expect(presetNeedsEmail(21)).toBe(true);
    expect(presetNeedsEmail(false)).toBe(false);
    expect(presetNeedsPhone()).toBe(false);
    expect(presetSlotPrefix('2026-05-15', '2026-05-15')).toBe('Today');
    expect(presetSlotPrefix('2026-05-16', '2026-05-15')).toBe('Tommorrow');
    expect(presetSlotPrefix('2026-05-19', '2026-05-15')).toBe('');
    expect(formatPresetDate('2026-05-15', '2026-05-15')).toBe('Today (May 15)');
    expect(formatPresetDate('2026-05-16', '2026-05-15')).toBe('Tommorrow (May 16)');
    expect(formatPresetDate('2026-05-19', '2026-05-15')).toBe('May 19');
    expect(serviceAtTable('table')).toBe(true);
    expect(serviceAtTable('dynamic_qr')).toBe(true);
    expect(serviceAtTable('counter')).toBe(false);
    expect(
      sortRestaurantTables([{ tableNumber: 10 }, { tableNumber: 2 }, { tableNumber: 1 }]).map(
        (table) => table.tableNumber,
      ),
    ).toEqual([1, 2, 10]);
  });
});

describe('delivery distance validation', () => {
  // Sources: controllers/orders.py:15-25,205-226; test_self_order_controller.py.
  test('haversine distance and mile conversion', () => {
    expect(haversineDistanceKm(0, 0, 0, 0)).toBe(0);
    expect(haversineDistanceKm(0, 0, 0, 1)).toBeCloseTo(111.19, 1);
    expect(deliveryMaxDistanceKm(10, 'km')).toBe(10);
    expect(deliveryMaxDistanceKm(10, 'mi')).toBeCloseTo(16.0934, 4);
    expect(defaultDeliveryDistanceUnit('US')).toBe('mi');
  });

  test('partner address errors follow the controller messages', () => {
    const base = {
      partnerLatitude: 50.85,
      partnerLongitude: 4.35,
      presetDeliveryFromAddress: 'Main St 1',
      presetLatitude: 50.85,
      presetLongitude: 4.35,
      presetMaxDistanceKm: 10,
      presetDistanceUnit: 'km' as const,
    };
    expect(
      checkDeliveryAddressForPartner({ ...base, partnerLatitude: 0, partnerLongitude: 0 }),
    ).toEqual({
      type: 'address',
      message:
        "We couldn't locate this address. Please enter a complete address with a street number.",
    });
    expect(
      checkDeliveryAddressForPartner({ ...base, presetDeliveryFromAddress: false }),
    ).toBeNull();
    expect(checkDeliveryAddressForPartner(base)).toBeNull();
    expect(
      checkDeliveryAddressForPartner({ ...base, partnerLatitude: 51.5, partnerLongitude: 4.35 }),
    ).toEqual({
      type: 'delivery',
      message:
        "Delivery isn't available for this address. You can still place your order using another method.",
    });
    expect(
      checkDeliveryAddressForPartner({
        ...base,
        partnerLatitude: 51.5,
        partnerLongitude: 4.35,
        presetMaxDistanceKm: 100,
      }),
    ).toBeNull();
    expect(
      checkDeliveryAddressForPartner({
        ...base,
        partnerLatitude: 50.95,
        partnerLongitude: 4.35,
      })?.type,
    ).toBe('delivery');
    expect(
      checkDeliveryAddressForPartner({
        ...base,
        partnerLatitude: 50.95,
        partnerLongitude: 4.35,
        presetDistanceUnit: 'mi',
      }),
    ).toBeNull();
  });
});
