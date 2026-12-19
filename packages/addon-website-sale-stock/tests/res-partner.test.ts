// Odoo 20 source: odoo-old/addons/website_sale_stock/models/res_partner.py:16-82.
// Odoo cases: tests/test_website_sale_stock_checkout.py (pickup addresses are
// excluded from the delivery address list).
import { describe, expect, test } from 'bun:test';

import {
  buildPickupAddressDomain,
  canEditPickupAddress,
  excludePickupAddresses,
  planPickupAddress,
  shouldLookupState,
} from '../index';

const parent = { id: 10n, name: 'Customer', email: 'customer@example.com', phone: '0123' };
const location = {
  name: 'DHL Locker',
  street: '1 Main St',
  city: 'Springfield',
  zip_code: '12345',
  country_code: 'US',
  state: 'IL',
};
const countryId = 233n;
const stateId = 12n;

describe('excludePickupAddresses (_get_delivery_address_domain, res_partner.py:16-20)', () => {
  test('the pickup term is appended to the super domain', () => {
    const superDomain = [
      ['id', 'child_of', [10n]],
      '|',
      ['type', 'in', ['delivery', 'other']],
      ['id', '=', 10n],
    ] as const;
    expect(excludePickupAddresses(superDomain)).toEqual([
      ...superDomain,
      ['pickup_delivery_method_id', '=', false],
    ]);
  });
});

describe('shouldLookupState (_address_from_json, res_partner.py:41-48)', () => {
  test('a state is searched only with a state and a country', () => {
    expect(shouldLookupState('IL', countryId)).toBe(true);
    expect(shouldLookupState(undefined, countryId)).toBe(false);
    expect(shouldLookupState('IL', null)).toBe(false);
  });
});

describe('buildPickupAddressDomain (_address_from_json, res_partner.py:52-60)', () => {
  test('the address is matched on its parent and pickup method', () => {
    expect(
      buildPickupAddressDomain({
        location,
        parentId: 10n,
        pickupDeliveryMethodId: 4n,
        countryId,
        stateId,
      }),
    ).toEqual([
      ['street', '=', '1 Main St'],
      ['city', '=', 'Springfield'],
      ['state_id', '=', 12n],
      ['country_id', '=', 233n],
      ['type', '=', 'delivery'],
      ['parent_id', '=', 10n],
      ['pickup_delivery_method_id', '=', 4n],
    ]);
  });

  test('missing ids become the False domain value and the state is dropped without a country', () => {
    expect(
      buildPickupAddressDomain({
        location,
        parentId: 10n,
        pickupDeliveryMethodId: null,
        countryId: null,
        stateId,
      }),
    ).toEqual([
      ['street', '=', '1 Main St'],
      ['city', '=', 'Springfield'],
      ['state_id', '=', false],
      ['country_id', '=', false],
      ['type', '=', 'delivery'],
      ['parent_id', '=', 10n],
      ['pickup_delivery_method_id', '=', false],
    ]);
  });
});

describe('planPickupAddress (_address_from_json, res_partner.py:22-79)', () => {
  const input = {
    location,
    parent,
    pickupDeliveryMethodId: 4n,
    countryId,
    stateId,
    existingPartnerId: null,
  };

  test('an empty location resolves no address', () => {
    expect(planPickupAddress({ ...input, location: null })).toBeNull();
  });

  test('an existing address only receives the parent email and phone', () => {
    expect(planPickupAddress({ ...input, existingPartnerId: 55n })).toEqual({
      kind: 'update',
      partnerId: 55n,
      values: { email: 'customer@example.com', phone: '0123' },
    });
  });

  test('a new address is a delivery child carrying the location', () => {
    expect(planPickupAddress(input)).toEqual({
      kind: 'create',
      values: {
        parent_id: 10n,
        type: 'delivery',
        name: 'DHL Locker',
        street: '1 Main St',
        city: 'Springfield',
        state_id: 12n,
        zip: '12345',
        country_id: 233n,
        email: 'customer@example.com',
        phone: '0123',
        pickup_delivery_method_id: 4n,
        pickup_location_data: location,
      },
    });
  });

  test('the parent name is the fallback and no country drops the state', () => {
    const unnamed = { ...location, name: undefined };
    expect(planPickupAddress({ ...input, location: unnamed, countryId: null })).toEqual({
      kind: 'create',
      values: {
        parent_id: 10n,
        type: 'delivery',
        name: 'Customer',
        street: '1 Main St',
        city: 'Springfield',
        state_id: null,
        zip: '12345',
        country_id: null,
        email: 'customer@example.com',
        phone: '0123',
        pickup_delivery_method_id: 4n,
        pickup_location_data: unnamed,
      },
    });
  });
});

describe('canEditPickupAddress (_can_be_edited_by_current_customer, res_partner.py:81-82)', () => {
  test('a pickup point is never editable', () => {
    expect(canEditPickupAddress(true, 4n)).toBe(false);
    expect(canEditPickupAddress(true, null)).toBe(true);
    expect(canEditPickupAddress(false, null)).toBe(false);
  });
});
