import { describe, expect, test } from 'bun:test';

import {
  buildGelatoQuotePayload,
  computeGelatoRateShipment,
  computeGelatoShippingRate,
  filterCarriersForOrder,
  GELATO_DELIVERY_METHOD_UNAVAILABLE_MESSAGE,
  InvalidGelatoSourceError,
  isCarrierAvailableForOrder,
  isGelatoOrderSource,
} from '../index';

import type { GelatoAddress, GelatoItemPayload } from '../index';

// Odoo source: odoo-old/addons/sale_gelato/models/delivery_carrier.py and
// tests/test_delivery_carrier.py.

const address: GelatoAddress = {
  name: 'Jane Doe',
  street: 'Main Street 1',
  city: 'Leuven',
  zip: '3001',
  countryCode: 'BE',
  email: 'jane@example.com',
};

const carriers = [
  { id: 1, deliveryType: 'fixed' },
  { id: 2, deliveryType: 'gelato' },
  { id: 3, deliveryType: 'free' },
];

// The Odoo test fixture: 5 and 9 normal, 20 and 30 express.
const shippingResponse = [
  {
    shipmentMethods: [
      { price: 5, type: 'normal' },
      { price: 9, type: 'normal' },
      { price: 20, type: 'express' },
      { price: 30, type: 'express' },
    ],
  },
];

const item: GelatoItemPayload = {
  itemReferenceId: 7,
  productUid: 'gelato-uid',
  files: [],
  quantity: 1,
};

const recipient = {
  companyName: 'Acme',
  firstName: 'Jane',
  lastName: 'Doe',
  addressLine1: 'Main Street 1',
  addressLine2: null,
  state: null,
  city: 'Leuven',
  postCode: '3001',
  country: 'BE',
  email: 'jane@example.com',
  phone: '',
};

describe('isCarrierAvailableForOrder', () => {
  test('a Gelato carrier is not available for a generic order', () => {
    expect(isCarrierAvailableForOrder({ hasGelatoProduct: false, deliveryType: 'gelato' })).toBe(
      false,
    );
  });

  test('a generic carrier is not available for a Gelato order', () => {
    expect(isCarrierAvailableForOrder({ hasGelatoProduct: true, deliveryType: 'fixed' })).toBe(
      false,
    );
  });

  test('matching kinds fall back to the inherited availability (delivery_carrier.py:24-38)', () => {
    expect(
      isCarrierAvailableForOrder({
        hasGelatoProduct: true,
        deliveryType: 'gelato',
        superAvailable: true,
      }),
    ).toBe(true);
    expect(
      isCarrierAvailableForOrder({
        hasGelatoProduct: false,
        deliveryType: 'fixed',
        superAvailable: false,
      }),
    ).toBe(false);
  });
});

describe('isGelatoOrderSource', () => {
  test('a sale order or picking with a Gelato product', () => {
    expect(
      isGelatoOrderSource({ sourceModel: 'sale.order', productGelatoUids: [null, 'uid'] }),
    ).toBe(true);
    expect(
      isGelatoOrderSource({ sourceModel: 'stock.picking', productGelatoUids: [null, ''] }),
    ).toBe(false);
  });

  test('any other source raises the UserError (delivery_carrier.py:47-55)', () => {
    expect(() =>
      isGelatoOrderSource({ sourceModel: 'purchase.order', productGelatoUids: [] }),
    ).toThrow('Invalid source document type');
    expect(() =>
      isGelatoOrderSource({ sourceModel: 'purchase.order', productGelatoUids: [] }),
    ).toThrow(InvalidGelatoSourceError);
  });
});

describe('filterCarriersForOrder', () => {
  test('only Gelato carriers for a Gelato order', () => {
    expect(filterCarriersForOrder(carriers, true)).toEqual([carriers[1]]);
  });

  test('only generic carriers for a generic order', () => {
    expect(filterCarriersForOrder(carriers, false)).toEqual([carriers[0], carriers[2]]);
  });
});

describe('computeGelatoShippingRate', () => {
  test('the cheapest normal price (test_get_cheapest_normal_delivery_price)', () => {
    expect(computeGelatoShippingRate(shippingResponse, 'normal')).toEqual({
      success: true,
      price: 5,
    });
  });

  test('the cheapest express price (test_get_cheapest_express_delivery_price)', () => {
    expect(computeGelatoShippingRate(shippingResponse, 'express')).toEqual({
      success: true,
      price: 20,
    });
  });

  test('each quote contributes its cheapest matching method', () => {
    expect(
      computeGelatoShippingRate(
        [
          {
            shipmentMethods: [
              { price: 5, type: 'normal' },
              { price: 2, type: 'normal' },
            ],
          },
          { shipmentMethods: [{ price: 3, type: 'normal' }] },
        ],
        'normal',
      ),
    ).toEqual({ success: true, price: 5 });
  });

  test('a quote without the requested method fails (delivery_carrier.py:99-104)', () => {
    expect(computeGelatoShippingRate(shippingResponse, 'overnight')).toEqual({
      success: false,
      price: 0,
      error_message: GELATO_DELIVERY_METHOD_UNAVAILABLE_MESSAGE,
    });
  });

  test('no quotes is a zero price', () => {
    expect(computeGelatoShippingRate([], 'normal')).toEqual({ success: true, price: 0 });
  });
});

describe('computeGelatoRateShipment', () => {
  test('an incomplete address prevents the quote (test_incomplete_partner_address_prevents_delivery)', () => {
    expect(
      computeGelatoRateShipment({
        address: { ...address, street: null },
        serviceType: 'normal',
        quotes: shippingResponse,
      }),
    ).toEqual({
      success: false,
      price: 0,
      error_message: 'The following required address fields are missing: Street',
    });
  });

  test('an API error is returned as the error message (delivery_carrier.py:85-87)', () => {
    expect(
      computeGelatoRateShipment({
        address,
        serviceType: 'normal',
        apiError: 'Could not establish the connection to the Gelato API.',
      }),
    ).toEqual({
      success: false,
      price: 0,
      error_message: 'Could not establish the connection to the Gelato API.',
    });
  });

  test('a valid address and quotes give the cheapest price', () => {
    expect(
      computeGelatoRateShipment({ address, serviceType: 'normal', quotes: shippingResponse }),
    ).toEqual({ success: true, price: 5 });
  });
});

describe('buildGelatoQuotePayload', () => {
  test('the payload mirrors delivery_carrier.py:75-84', () => {
    expect(
      buildGelatoQuotePayload({
        orderId: 12,
        partnerId: 34,
        currency: 'EUR',
        products: [item],
        recipient,
      }),
    ).toEqual({
      orderReferenceId: 12,
      customerReferenceId: 'Odoo Partner #34',
      currency: 'EUR',
      allowMultipleQuotes: 'true',
      products: [item],
      recipient,
    });
  });
});
