import { describe, expect, test } from 'bun:test';

import { formatPartnerAddress, formatPartnerName, includePartnerAddresses } from '../index';

// Odoo 20 source: odoo-old/addons/payment_adyen/utils.py:6-63.

describe('formatPartnerName', () => {
  test('splits the last word off as the last name', () => {
    expect(formatPartnerName('Norbert Buyer')).toEqual({ firstName: 'Norbert', lastName: 'Buyer' });
  });

  test('a single word is the first name with an empty last name', () => {
    expect(formatPartnerName('Cher')).toEqual({ firstName: 'Cher', lastName: '' });
  });

  test('keeps every middle word in the first name', () => {
    expect(formatPartnerName('John Ronald Reuel Tolkien')).toEqual({
      firstName: 'John Ronald Reuel',
      lastName: 'Tolkien',
    });
  });

  test('collapses repeated whitespace like Python split()', () => {
    expect(formatPartnerName('  Norbert   Buyer  ')).toEqual({
      firstName: 'Norbert',
      lastName: 'Buyer',
    });
  });

  test('an empty name returns empty parts instead of Odoo IndexError', () => {
    expect(formatPartnerName('')).toEqual({ firstName: '', lastName: '' });
    expect(formatPartnerName('   ')).toEqual({ firstName: '', lastName: '' });
  });
});

describe('formatPartnerAddress', () => {
  test('uses the street split for street and house number', () => {
    expect(
      formatPartnerAddress({
        city: 'Sin City',
        countryCode: 'BE',
        stateCode: 'BRU',
        zip: '1000',
        street: 'Huge Street 42',
      }),
    ).toEqual({
      city: 'Sin City',
      country: 'BE',
      stateOrProvince: 'BRU',
      postalCode: '1000',
      street: 'Huge Street',
      houseNumberOrName: '42',
    });
  });

  test('prefers already-resolved street data', () => {
    expect(
      formatPartnerAddress({
        street: 'raw street',
        streetData: { streetName: 'Resolved Street', streetNumber: '7' },
      }),
    ).toMatchObject({ street: 'Resolved Street', houseNumberOrName: '7' });
  });

  test('an empty street name does not fall back to the raw street', () => {
    // dict.get('street_name', partner.street) finds the key, so '' wins.
    expect(
      formatPartnerAddress({ street: 'raw street', streetData: { streetName: '' } }),
    ).toMatchObject({
      street: 'Unknown',
      houseNumberOrName: '',
    });
  });

  test('fills Unknown or ZZ for every missing field', () => {
    // test_adyen.py test_no_information_missing_from_partner_address.
    const address = formatPartnerAddress({
      city: null,
      countryCode: null,
      stateCode: null,
      zip: null,
      street: null,
    });
    expect(address).toEqual({
      city: 'Unknown',
      country: 'ZZ',
      stateOrProvince: 'Unknown',
      postalCode: '',
      street: 'Unknown',
      houseNumberOrName: '',
    });
    for (const key of ['city', 'country', 'stateOrProvince', 'street'] as const) {
      expect(address[key]).toBeTruthy();
    }
  });
});

describe('includePartnerAddresses', () => {
  const order = {
    partnerInvoice: { city: 'Invoice City', street: 'Invoice Street 1' },
    partnerShipping: { city: 'Shipping City', street: 'Shipping Street 2' },
  };

  test('is empty without the sale module', () => {
    expect(includePartnerAddresses({ hasSaleOrderIdsField: false, firstSaleOrder: order })).toEqual(
      {},
    );
  });

  test('is empty without a sales order', () => {
    expect(includePartnerAddresses({ hasSaleOrderIdsField: true, firstSaleOrder: null })).toEqual(
      {},
    );
  });

  test('adds both addresses when an order exists', () => {
    expect(includePartnerAddresses({ hasSaleOrderIdsField: true, firstSaleOrder: order })).toEqual({
      billingAddress: expect.objectContaining({ city: 'Invoice City', street: 'Invoice Street' }),
      deliveryAddress: expect.objectContaining({
        city: 'Shipping City',
        street: 'Shipping Street',
      }),
    });
  });
});
