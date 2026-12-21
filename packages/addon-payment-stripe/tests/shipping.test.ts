import { describe, expect, test } from 'bun:test';

import {
  formatShippingAddress,
  includeShippingAddress,
  selectShippingPartner,
  type ShippingPartnerValues,
} from '../index';

// Odoo 20 source: addons/payment_stripe/utils.py:43-84.

const partner: ShippingPartnerValues = {
  city: 'Saint-Denis',
  countryCode: 'RE',
  street: '1 rue de Paris',
  street2: 'Batiment B',
  zip: '97400',
  stateName: 'La Réunion',
  name: 'Alice',
  parentName: 'Alice SAS',
};

describe('formatShippingAddress (utils.py:64-84)', () => {
  test('formats every field in Stripe payload form', () => {
    expect(formatShippingAddress(partner)).toEqual({
      'shipping[address][city]': 'Saint-Denis',
      'shipping[address][country]': 'RE',
      'shipping[address][line1]': '1 rue de Paris',
      'shipping[address][line2]': 'Batiment B',
      'shipping[address][postal_code]': '97400',
      'shipping[address][state]': 'La Réunion',
      'shipping[name]': 'Alice',
    });
  });

  test('missing values become empty strings and the name falls back to the parent', () => {
    expect(
      formatShippingAddress({
        city: null,
        countryCode: null,
        street: null,
        street2: null,
        zip: null,
        stateName: null,
        name: null,
        parentName: 'Parent SA',
      }),
    ).toEqual({
      'shipping[address][city]': '',
      'shipping[address][country]': '',
      'shipping[address][line1]': '',
      'shipping[address][line2]': '',
      'shipping[address][postal_code]': '',
      'shipping[address][state]': '',
      'shipping[name]': 'Parent SA',
    });
  });
});

describe('includeShippingAddress (utils.py:43-61)', () => {
  test('the first sales order wins when the field exists and is set', () => {
    expect(
      selectShippingPartner({
        hasSaleOrderField: true,
        saleOrderShippingPartner: partner,
        hasInvoiceField: true,
        invoiceShippingPartner: { ...partner, name: 'Invoice' },
      })?.name,
    ).toBe('Alice');
  });

  test('the invoice is used when there is no sales order', () => {
    expect(
      selectShippingPartner({
        hasSaleOrderField: true,
        saleOrderShippingPartner: null,
        hasInvoiceField: true,
        invoiceShippingPartner: { ...partner, name: 'Invoice' },
      })?.name,
    ).toBe('Invoice');
  });

  test('a missing field is ignored even when a partner is given', () => {
    expect(
      selectShippingPartner({
        hasSaleOrderField: false,
        saleOrderShippingPartner: partner,
        hasInvoiceField: false,
        invoiceShippingPartner: partner,
      }),
    ).toBeNull();
  });

  test('no related document is an empty payload', () => {
    expect(
      includeShippingAddress({
        hasSaleOrderField: false,
        saleOrderShippingPartner: null,
        hasInvoiceField: false,
        invoiceShippingPartner: null,
      }),
    ).toEqual({});
    expect(
      includeShippingAddress({
        hasSaleOrderField: true,
        saleOrderShippingPartner: partner,
        hasInvoiceField: false,
        invoiceShippingPartner: null,
      })['shipping[name]'],
    ).toBe('Alice');
  });
});
