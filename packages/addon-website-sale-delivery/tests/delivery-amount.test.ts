// Odoo 20 sources:
//   odoo-old/addons/website_sale/models/sale_order.py:84-91
//   odoo-old/addons/website_sale/controllers/delivery.py:62-132
import { describe, expect, test } from 'bun:test';

import {
  computeAmountDelivery,
  computeDeliveryRateDisplay,
  computeOrderSummaryDelivery,
} from '../index';

describe('computeAmountDelivery (sale_order.py:84-91)', () => {
  const deliveryLines = [
    { priceSubtotal: 5.0, priceTotal: 6.0 },
    { priceSubtotal: 2.5, priceTotal: 3.0 },
  ];

  test('tax-excluded websites sum the delivery subtotals', () => {
    expect(
      computeAmountDelivery({
        hasWebsite: true,
        websiteTaxDisplay: 'tax_excluded',
        deliveryLines,
      }),
    ).toBe(7.5);
  });

  test('other websites sum the delivery totals', () => {
    expect(
      computeAmountDelivery({
        hasWebsite: true,
        websiteTaxDisplay: 'tax_included',
        deliveryLines,
      }),
    ).toBe(9.0);
  });

  test('an order without a website keeps zero', () => {
    expect(
      computeAmountDelivery({
        hasWebsite: false,
        websiteTaxDisplay: 'tax_excluded',
        deliveryLines,
      }),
    ).toBe(0);
  });

  test('no delivery line is zero', () => {
    expect(
      computeAmountDelivery({
        hasWebsite: true,
        websiteTaxDisplay: 'tax_included',
        deliveryLines: [],
      }),
    ).toBe(0);
  });
});

describe('computeOrderSummaryDelivery (controllers/delivery.py:75-81)', () => {
  test('a zero delivery amount is free delivery', () => {
    expect(computeOrderSummaryDelivery({ amountDelivery: 0, invoicePolicy: 'order' })).toEqual({
      isFreeDelivery: true,
      computePriceAfterDelivery: false,
    });
  });

  test('a priced delivery is not free and a real policy computes after delivery', () => {
    expect(computeOrderSummaryDelivery({ amountDelivery: 12.5, invoicePolicy: 'real' })).toEqual({
      isFreeDelivery: false,
      computePriceAfterDelivery: true,
    });
  });
});

describe('computeDeliveryRateDisplay (controllers/delivery.py:122-131)', () => {
  test('a free successful rate', () => {
    expect(computeDeliveryRateDisplay({ success: true, price: 0, invoicePolicy: 'real' })).toEqual({
      amountDelivery: 0,
      isFreeDelivery: true,
      computePriceAfterDelivery: true,
    });
  });

  test('a priced successful rate', () => {
    expect(
      computeDeliveryRateDisplay({ success: true, price: 9.99, invoicePolicy: 'order' }),
    ).toEqual({ amountDelivery: 9.99, isFreeDelivery: false, computePriceAfterDelivery: false });
  });

  test('a failed rate renders only zero', () => {
    expect(
      computeDeliveryRateDisplay({ success: false, price: 42, invoicePolicy: 'real' }),
    ).toEqual({
      amountDelivery: 0,
    });
  });
});
