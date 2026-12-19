// Odoo 20 source: odoo-old/addons/website_sale_stock/models/{sale_order,stock_picking,
// res_partner,delivery_carrier}.py and wizard/choose_delivery_carrier.py.
import { describe, expect, test } from 'bun:test';

import {
  checkPickupLocation,
  isPickupAddressMismatch,
  parsePickupLocationData,
  resolvePickupParent,
  selectPickupAddress,
  shouldResetPickupPartner,
  shouldResetPickingPartner,
} from '../index';

describe('parsePickupLocationData (set_pickup_location, sale_order.py:60 etc.)', () => {
  test('the JSON location is parsed', () => {
    expect(
      parsePickupLocationData(
        '{"name":"DHL Locker","street":"1 Main St","city":"Springfield","zip_code":"12345","country_code":"US"}',
      ),
    ).toEqual({
      name: 'DHL Locker',
      street: '1 Main St',
      city: 'Springfield',
      zip_code: '12345',
      country_code: 'US',
    });
  });

  test('an empty object stays empty and a non-object becomes null', () => {
    expect(parsePickupLocationData('{}')).toEqual({});
    expect(parsePickupLocationData('null')).toBeNull();
    expect(parsePickupLocationData('[]')).toBeNull();
  });

  test('invalid JSON raises like json.loads', () => {
    expect(() => parsePickupLocationData('{')).toThrow();
  });
});

describe('resolvePickupParent (delivery_carrier.py:20-24, sale_order.py:69-74)', () => {
  test('a pickup point stands for its parent address', () => {
    expect(resolvePickupParent({ partnerId: 5n, parentId: 10n, pickupDeliveryMethodId: 4n })).toBe(
      10n,
    );
  });

  test('a normal address stays itself', () => {
    expect(
      resolvePickupParent({ partnerId: 5n, parentId: 10n, pickupDeliveryMethodId: null }),
    ).toBe(5n);
  });

  test('a pickup point without parent stays empty', () => {
    expect(
      resolvePickupParent({ partnerId: 5n, parentId: null, pickupDeliveryMethodId: 4n }),
    ).toBeNull();
  });
});

describe('isPickupAddressMismatch (stock_picking.py:33-46, wizard:21-28)', () => {
  const check = (isPickupRequired: boolean, pickup: bigint | null, carrier: bigint | null) =>
    isPickupAddressMismatch({
      isPickupRequired,
      pickupDeliveryMethodId: pickup,
      carrierId: carrier,
    });

  test('a pickup method without address is a mismatch', () => {
    expect(check(true, null, 4n)).toBe(true);
  });

  test('an address of another method is a mismatch', () => {
    expect(check(true, 5n, 4n)).toBe(true);
  });

  test('the matching address is accepted', () => {
    expect(check(true, 4n, 4n)).toBe(false);
  });

  test('two empty recordsets are equal and non-pickup is never a mismatch', () => {
    expect(check(true, null, null)).toBe(false);
    expect(check(false, null, 4n)).toBe(false);
  });
});

describe('shouldResetPickupPartner (sale_order.py:26-34, stock_picking.py:22-31)', () => {
  test('another delivery method replaces the pickup address', () => {
    expect(shouldResetPickupPartner(4n, 5n)).toBe(true);
    // vals["carrier_id"] can be False when the carrier is cleared.
    expect(shouldResetPickupPartner(4n, null)).toBe(true);
  });

  test('the same method keeps it', () => {
    expect(shouldResetPickupPartner(4n, 4n)).toBe(false);
  });

  test('a normal address is untouched', () => {
    expect(shouldResetPickupPartner(null, 5n)).toBe(false);
  });
});

describe('selectPickupAddress (sale_order.py:53-67, stock_picking.py:56-71, wizard:34-47)', () => {
  test('a non-pickup method does not read the location', () => {
    expect(
      selectPickupAddress({
        isPickupRequired: false,
        resolvedAddressId: 8n,
        fallbackPartnerId: 5n,
      }),
    ).toEqual({ applies: false, partnerId: 5n });
  });

  test('the resolved address wins', () => {
    expect(
      selectPickupAddress({ isPickupRequired: true, resolvedAddressId: 8n, fallbackPartnerId: 5n }),
    ).toEqual({ applies: true, partnerId: 8n });
  });

  test('without an address the current partner is kept', () => {
    expect(
      selectPickupAddress({
        isPickupRequired: true,
        resolvedAddressId: null,
        fallbackPartnerId: 5n,
      }),
    ).toEqual({ applies: true, partnerId: 5n });
  });
});

describe('checkPickupLocation (_check_pickup_location, stock_picking.py:33-46)', () => {
  test('any invalid pickup blocks the action', () => {
    expect(
      checkPickupLocation([
        { isPickupRequired: true, pickupDeliveryMethodId: 4n, carrierId: 4n },
        { isPickupRequired: true, pickupDeliveryMethodId: null, carrierId: 4n },
      ]),
    ).toBe('pickup-address-required');
  });

  test('valid pickings pass', () => {
    expect(
      checkPickupLocation([{ isPickupRequired: true, pickupDeliveryMethodId: 4n, carrierId: 4n }]),
    ).toBeNull();
    expect(checkPickupLocation([])).toBeNull();
  });
});

describe('shouldResetPickingPartner (write, stock_picking.py:22-31)', () => {
  test('a carrier change resets a pickup partner', () => {
    expect(
      shouldResetPickingPartner({
        carrierChanged: true,
        partnerPickupDeliveryMethodId: 4n,
        carrierId: 5n,
      }),
    ).toBe(true);
  });

  test('no carrier change or no pickup partner does nothing', () => {
    expect(
      shouldResetPickingPartner({
        carrierChanged: false,
        partnerPickupDeliveryMethodId: 4n,
        carrierId: 5n,
      }),
    ).toBe(false);
    expect(
      shouldResetPickingPartner({
        carrierChanged: true,
        partnerPickupDeliveryMethodId: null,
        carrierId: 5n,
      }),
    ).toBe(false);
  });
});
