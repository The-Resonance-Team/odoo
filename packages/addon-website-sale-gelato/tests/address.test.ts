import { describe, expect, test } from 'bun:test';

import {
  checkDeliveryAddressForGelato,
  GELATO_ADDRESS_MAX_LENGTHS,
  GELATO_CHECKOUT_FIELD_MAX_LENGTHS,
  getGelatoAddressLengthErrors,
  isDeliveryAddressAcceptableForGelato,
  isGelatoAddressLengthValid,
} from '../index';

describe('website_sale_gelato address limits (sale_gelato + website_sale_gelato)', () => {
  test('exposes the Gelato max lengths', () => {
    expect(GELATO_ADDRESS_MAX_LENGTHS).toEqual({
      street: 35,
      street2: 35,
      city: 30,
      zip: 15,
      phone: 25,
    });
    expect(GELATO_CHECKOUT_FIELD_MAX_LENGTHS.phone).toBe(25);
    expect(GELATO_CHECKOUT_FIELD_MAX_LENGTHS.city).toBe(30);
  });

  test('accepts values within limits', () => {
    expect(
      isGelatoAddressLengthValid({
        street: '123 Main Street',
        street2: 'Apt 4',
        city: 'Ho Chi Minh City',
        zip: '70000',
        phone: '+84123456789',
      }),
    ).toBe(true);
  });

  test('accepts values exactly at the limit', () => {
    expect(
      isGelatoAddressLengthValid({
        street: 'x'.repeat(35),
        street2: 'y'.repeat(35),
        city: 'c'.repeat(30),
        zip: 'z'.repeat(15),
        phone: 'p'.repeat(25),
      }),
    ).toBe(true);
  });

  test('rejects values over the limit', () => {
    const errors = getGelatoAddressLengthErrors({
      street: 'x'.repeat(36),
      city: 'c'.repeat(31),
      zip: '70000',
    });
    expect(errors).toEqual([
      { field: 'street', limit: 35, length: 36 },
      { field: 'city', limit: 30, length: 31 },
    ]);
    expect(isGelatoAddressLengthValid({ street: 'x'.repeat(36) })).toBe(false);
  });

  test('ignores missing/empty fields', () => {
    expect(isGelatoAddressLengthValid({})).toBe(true);
    expect(isGelatoAddressLengthValid({ street: null, phone: false, zip: '' })).toBe(true);
  });
});

describe('website_sale_gelato delivery address bridge (res_partner.py)', () => {
  test('returns base result when base check fails', () => {
    expect(
      checkDeliveryAddressForGelato({
        baseOk: false,
        orderHasGelatoProducts: true,
        gelatoAddressLengthValid: true,
      }),
    ).toBe(false);
  });

  test('returns base result when order has no gelato products', () => {
    expect(
      checkDeliveryAddressForGelato({
        baseOk: true,
        orderHasGelatoProducts: false,
        gelatoAddressLengthValid: false,
      }),
    ).toBe(true);
  });

  test('enforces gelato length limit when order has gelato products', () => {
    expect(
      checkDeliveryAddressForGelato({
        baseOk: true,
        orderHasGelatoProducts: true,
        gelatoAddressLengthValid: true,
      }),
    ).toBe(true);
    expect(
      checkDeliveryAddressForGelato({
        baseOk: true,
        orderHasGelatoProducts: true,
        gelatoAddressLengthValid: false,
      }),
    ).toBe(false);
  });

  test('convenience helper computes length validity from address', () => {
    expect(
      isDeliveryAddressAcceptableForGelato({
        baseOk: true,
        orderHasGelatoProducts: true,
        address: { street: 'short', city: 'city' },
      }),
    ).toBe(true);
    expect(
      isDeliveryAddressAcceptableForGelato({
        baseOk: true,
        orderHasGelatoProducts: true,
        address: { phone: '1'.repeat(26) },
      }),
    ).toBe(false);
    // No gelato products: long address is not checked by this bridge.
    expect(
      isDeliveryAddressAcceptableForGelato({
        baseOk: true,
        orderHasGelatoProducts: false,
        address: { phone: '1'.repeat(99) },
      }),
    ).toBe(true);
  });
});
