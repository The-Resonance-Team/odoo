import { describe, expect, test } from 'bun:test';

import {
  buildGelatoOrderPayload,
  checkGelatoProductMixing,
  checkGelatoProductsConfigured,
  computeShowShipButton,
  hasGelatoProduct,
  MIXED_GELATO_PRODUCTS_MESSAGE,
  planGelatoOrderConfirmation,
  planGelatoShippingAddressWarning,
  prepareGelatoItemsPayload,
  selectGelatoShipmentMethodUid,
  shouldPresetGelatoCarrier,
  UNCONFIGURED_GELATO_PRODUCT_MESSAGE,
} from '../index';

import type { GelatoAddress, GelatoPrintImage } from '../index';

// Odoo source: odoo-old/addons/sale_gelato/models/{sale_order,sale_order_line}.py
// and tests/test_sale_order.py.

const address: GelatoAddress = {
  name: 'Jane Doe',
  street: 'Main Street 1',
  city: 'Leuven',
  zip: '3001',
  countryCode: 'BE',
  email: 'jane@example.com',
};

const image = (id: number, name: string, raw = true): GelatoPrintImage => ({
  id,
  name,
  raw,
  attachmentId: id * 10,
  accessToken: `token-${id}`,
});

describe('hasGelatoProduct', () => {
  test('a product with a Gelato UID marks the order', () => {
    expect(hasGelatoProduct([])).toBe(false);
    expect(hasGelatoProduct([{ gelatoProductUid: null }, { gelatoProductUid: '' }])).toBe(false);
    expect(hasGelatoProduct([{ gelatoProductUid: null }, { gelatoProductUid: 'uid' }])).toBe(true);
  });
});

describe('computeShowShipButton', () => {
  test('the Deliver button is hidden for Gelato orders (sale_order.py:21-29)', () => {
    expect(computeShowShipButton({ current: true, hasGelatoProduct: true })).toBe(false);
    expect(computeShowShipButton({ current: true, hasGelatoProduct: false })).toBe(true);
    expect(computeShowShipButton({ current: false, hasGelatoProduct: false })).toBe(false);
  });
});

describe('checkGelatoProductMixing', () => {
  const line = (isGelato: boolean, saleOk: boolean, type: string) => ({ isGelato, saleOk, type });

  test('Gelato and non-Gelato goods cannot be mixed (sale_order.py:31-56)', () => {
    expect(checkGelatoProductMixing([line(true, true, 'consu'), line(false, true, 'consu')])).toBe(
      MIXED_GELATO_PRODUCTS_MESSAGE,
    );
  });

  test('a service or a non-saleable line may sit next to Gelato (test_allow_adding_generic_service_product_to_gelato_order)', () => {
    expect(
      checkGelatoProductMixing([line(true, true, 'consu'), line(false, true, 'service')]),
    ).toBeNull();
    expect(
      checkGelatoProductMixing([line(true, true, 'consu'), line(false, false, 'consu')]),
    ).toBeNull();
  });

  test('no Gelato line means no mixing error', () => {
    expect(checkGelatoProductMixing([line(false, true, 'consu')])).toBeNull();
    expect(checkGelatoProductMixing([line(true, true, 'consu')])).toBeNull();
  });
});

describe('checkGelatoProductsConfigured', () => {
  test('a missing print image prevents the order (sale_order_line.py:25-31)', () => {
    expect(checkGelatoProductsConfigured([false, false])).toBeNull();
    expect(checkGelatoProductsConfigured([false, true])).toBe(UNCONFIGURED_GELATO_PRODUCT_MESSAGE);
  });
});

describe('planGelatoShippingAddressWarning', () => {
  test('only Gelato orders warn (sale_order.py:58-74)', () => {
    expect(
      planGelatoShippingAddressWarning({
        hasGelatoProduct: false,
        address: { ...address, street: null },
      }),
    ).toBeNull();
  });

  test('an invalid address returns the warning dict', () => {
    expect(
      planGelatoShippingAddressWarning({
        hasGelatoProduct: true,
        address: { ...address, street: null },
      }),
    ).toEqual({
      warning: {
        title: 'The address is incorrect.',
        message: 'The following required address fields are missing: Street',
      },
    });
  });

  test('a valid address has no warning', () => {
    expect(planGelatoShippingAddressWarning({ hasGelatoProduct: true, address })).toBeNull();
  });
});

describe('shouldPresetGelatoCarrier', () => {
  test('the Gelato carrier is preset unless it is a recompute (sale_order.py:76-87)', () => {
    expect(shouldPresetGelatoCarrier({ carrierRecompute: false, hasGelatoProduct: true })).toBe(
      true,
    );
    expect(shouldPresetGelatoCarrier({ carrierRecompute: true, hasGelatoProduct: true })).toBe(
      false,
    );
    expect(shouldPresetGelatoCarrier({ carrierRecompute: false, hasGelatoProduct: false })).toBe(
      false,
    );
  });
});

describe('planGelatoOrderConfirmation', () => {
  test('a non-Gelato order is not sent (sale_order.py:89-100)', () => {
    expect(
      planGelatoOrderConfirmation({ hasGelatoProduct: false, shippingAddress: address }),
    ).toEqual({
      sendToGelato: false,
      addressError: null,
    });
  });

  test('a Gelato order validates the shipping address first (test_prevent_confirming_order_with_incomplete_partner_address)', () => {
    expect(
      planGelatoOrderConfirmation({
        hasGelatoProduct: true,
        shippingAddress: { ...address, street: null },
      }),
    ).toEqual({
      sendToGelato: true,
      addressError: 'The following required address fields are missing: Street',
    });
    expect(
      planGelatoOrderConfirmation({ hasGelatoProduct: true, shippingAddress: address }),
    ).toEqual({
      sendToGelato: true,
      addressError: null,
    });
  });
});

describe('selectGelatoShipmentMethodUid', () => {
  test('a normal or express delivery line wins, else cheapest (sale_order.py:114-115)', () => {
    expect(selectGelatoShipmentMethodUid([])).toBe('cheapest');
    expect(
      selectGelatoShipmentMethodUid([
        { isDelivery: true, defaultCode: 'express' },
        { isDelivery: true, defaultCode: 'normal' },
      ]),
    ).toBe('express');
    expect(selectGelatoShipmentMethodUid([{ isDelivery: true, defaultCode: 'other' }])).toBe(
      'cheapest',
    );
    expect(selectGelatoShipmentMethodUid([{ isDelivery: false, defaultCode: 'normal' }])).toBe(
      'cheapest',
    );
  });
});

describe('prepareGelatoItemsPayload', () => {
  const line = {
    productId: 7,
    productUid: 'gelato-uid',
    quantity: 2,
    variantImages: [image(1, 'front'), image(2, 'back', false)],
    templateImages: [image(3, 'front'), image(4, 'back'), image(5, 'sleeve')],
  };

  test('raw variant images override template images of the same name (sale_order.py:152-179)', () => {
    expect(prepareGelatoItemsPayload({ baseUrl: 'https://example.com', lines: [line] })).toEqual([
      {
        itemReferenceId: 7,
        productUid: 'gelato-uid',
        files: [
          { type: 'front', url: 'https://example.com/web/content/10?access_token=token-1' },
          { type: 'back', url: 'https://example.com/web/content/40?access_token=token-4' },
          { type: 'sleeve', url: 'https://example.com/web/content/50?access_token=token-5' },
        ],
        quantity: 2,
      },
    ]);
  });

  test('a line without Gelato UID is skipped', () => {
    expect(
      prepareGelatoItemsPayload({
        baseUrl: 'https://example.com',
        lines: [{ ...line, productUid: null }],
      }),
    ).toEqual([]);
  });

  test('the quantity is int()-truncated', () => {
    const [item] = prepareGelatoItemsPayload({
      baseUrl: 'https://example.com',
      lines: [
        { ...line, quantity: 2.9 },
        { ...line, productId: 8, quantity: -1.5 },
      ],
    });
    expect(item.quantity).toBe(2);
    expect(
      prepareGelatoItemsPayload({
        baseUrl: 'https://example.com',
        lines: [{ ...line, quantity: -1.5 }],
      })[0].quantity,
    ).toBe(-1);
  });

  test('a selected template image without a file raises (product_document.py:18-21)', () => {
    expect(() =>
      prepareGelatoItemsPayload({
        baseUrl: 'https://example.com',
        lines: [{ ...line, variantImages: [], templateImages: [image(4, 'back', false)] }],
      }),
    ).toThrow('Print images must be set on products before they can be ordered.');
  });
});

describe('buildGelatoOrderPayload', () => {
  test('the payload mirrors sale_order.py:116-124', () => {
    const items = [{ itemReferenceId: 7, productUid: 'uid', files: [], quantity: 1 }];
    const shippingAddress = {
      companyName: '',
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
    expect(
      buildGelatoOrderPayload({
        orderId: 12,
        partnerId: 34,
        currency: 'EUR',
        items,
        shipmentMethodUid: 'normal',
        shippingAddress,
      }),
    ).toEqual({
      orderType: 'draft',
      orderReferenceId: 12,
      customerReferenceId: 'Odoo Partner #34',
      currency: 'EUR',
      items,
      shipmentMethodUid: 'normal',
      shippingAddress,
    });
  });
});
