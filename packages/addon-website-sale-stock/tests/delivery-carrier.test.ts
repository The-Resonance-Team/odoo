// Odoo 20 source: odoo-old/addons/website_sale_stock/models/delivery_carrier.py:13-59.
import { describe, expect, test } from 'bun:test';

import {
  buildPickupLocationsResponse,
  buildPickupLookupAddress,
  computeSupportPickupLocations,
} from '../index';

describe('computeSupportPickupLocations (_compute_support_pickup_locations, delivery_carrier.py:13-18)', () => {
  const attributes = (values: Record<string, unknown>) => (name: string) => values[name];

  test('the attribute of the delivery type decides', () => {
    expect(computeSupportPickupLocations('fixed', attributes({ fixed_use_locations: true }))).toBe(
      true,
    );
    expect(computeSupportPickupLocations('fixed', attributes({ fixed_use_locations: false }))).toBe(
      false,
    );
  });

  test('a missing attribute does not support pickup', () => {
    expect(computeSupportPickupLocations('fixed', attributes({ other_use_locations: true }))).toBe(
      false,
    );
  });
});

describe('buildPickupLookupAddress (_get_pickup_locations, delivery_carrier.py:40-46)', () => {
  test('the country and zip code build an inactive address', () => {
    expect(buildPickupLookupAddress({ zipCode: '12345', countryId: 233n })).toEqual({
      active: false,
      country_id: 233n,
      zip: '12345',
    });
  });

  test('without a country the carrier receives an empty partner', () => {
    expect(buildPickupLookupAddress({ zipCode: '12345', countryId: null })).toBeNull();
  });
});

describe('buildPickupLocationsResponse (_get_pickup_locations, delivery_carrier.py:47-59)', () => {
  const locations = [{ name: 'DHL Locker' }];

  test('the locations are returned when there are some', () => {
    expect(
      buildPickupLocationsResponse({
        hasCloseLocations: true,
        pickupLocations: locations,
        userErrorMessage: null,
      }),
    ).toEqual({ pickup_locations: locations });
  });

  test('no close-locations function or no location is an error', () => {
    const noLocationsError = { error: 'no-locations-available' };
    expect(
      buildPickupLocationsResponse({
        hasCloseLocations: false,
        pickupLocations: locations,
        userErrorMessage: null,
      }),
    ).toEqual(noLocationsError);
    expect(
      buildPickupLocationsResponse({
        hasCloseLocations: true,
        pickupLocations: [],
        userErrorMessage: null,
      }),
    ).toEqual(noLocationsError);
    expect(
      buildPickupLocationsResponse({
        hasCloseLocations: true,
        pickupLocations: null,
        userErrorMessage: null,
      }),
    ).toEqual(noLocationsError);
  });

  test('a caught UserError keeps its message', () => {
    expect(
      buildPickupLocationsResponse({
        hasCloseLocations: true,
        pickupLocations: null,
        userErrorMessage: 'No pickup point for this address.',
      }),
    ).toEqual({ error: 'user-error', message: 'No pickup point for this address.' });
  });
});
