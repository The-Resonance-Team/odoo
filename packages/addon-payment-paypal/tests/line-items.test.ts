import { describe, expect, test } from 'bun:test';

import { prepareLineItemsPayload } from '@odoo/addon-payment-paypal';
import type { PaypalCurrency, PaypalLineItem } from '@odoo/addon-payment-paypal';

const currency: PaypalCurrency = { name: 'EUR', decimalPlaces: 2, rounding: 0.01 };

function line(overrides: Partial<PaypalLineItem> = {}): PaypalLineItem {
  return { name: 'Chair', description: '', quantity: 1, total: 10, ...overrides };
}

describe('_paypal_prepare_line_items_payload', () => {
  // Odoo tests/test_paypal.py::test_items_payload_with_taxes_included_amounts
  test('unit amounts include taxes and item_total repeats the amount', () => {
    const payload = prepareLineItemsPayload({
      currency,
      amount: 23,
      lineItems: { line: line({ quantity: 2, total: 23 }) },
    });
    expect(payload.items?.[0]?.quantity).toBe('2');
    expect(payload.items?.[0]?.unit_amount).toEqual({
      currency_code: 'EUR',
      value: '11.50',
    });
    expect(payload.amount.breakdown?.item_total).toEqual({
      currency_code: 'EUR',
      value: '23.0',
    });
  });

  // Odoo tests/test_paypal.py::test_items_payload_falls_back_to_single_quantity
  test('a fractional quantity falls back to one unit at the line total', () => {
    const payload = prepareLineItemsPayload({
      currency,
      amount: 10,
      lineItems: { line: line({ quantity: 1.5, total: 10 }) },
    });
    expect(payload.items?.[0]?.quantity).toBe('1');
    expect(payload.items?.[0]?.unit_amount.value).toBe('10.00');
  });

  // Odoo tests/test_paypal.py::test_no_items_with_negative_line
  test('a negative line sends no items and no breakdown', () => {
    const payload = prepareLineItemsPayload({
      currency,
      amount: 15,
      lineItems: {
        line: line({ total: 20 }),
        discount: line({ name: 'Promo', total: -5 }),
      },
    });
    expect(payload.items).toBeUndefined();
    expect(payload.amount.breakdown).toBeUndefined();
    expect(payload.amount.value).toBe('15.0');
  });

  // Odoo tests/test_paypal.py::test_no_items_with_nameless_line
  test('a nameless line sends no items', () => {
    const payload = prepareLineItemsPayload({
      currency,
      amount: 10,
      lineItems: { line: line({ name: '' }) },
    });
    expect(payload.items).toBeUndefined();
    expect(payload.amount.breakdown).toBeUndefined();
  });

  // Odoo tests/test_paypal.py::test_no_items_for_partial_payment
  test('lines that do not add up to the amount send no items', () => {
    const payload = prepareLineItemsPayload({
      currency,
      amount: 10,
      lineItems: { line: line({ total: 20 }) },
    });
    expect(payload.items).toBeUndefined();
    expect(payload.amount.breakdown).toBeUndefined();
  });

  test('optional item members follow PayPal limits', () => {
    const validUpc = '036000291452';
    const payload = prepareLineItemsPayload({
      currency,
      amount: 10,
      lineItems: {
        line: line({
          sku: 'S'.repeat(130),
          barcode: validUpc,
          url: 'https://example.com/p?q=1',
          imageUrl: 'https://example.com/a.PNG',
        }),
      },
    });
    const item = payload.items?.[0];
    expect(item?.sku).toHaveLength(127);
    expect(item?.upc).toEqual({ type: 'UPC-A', code: validUpc });
    expect(item?.url).toBe('https://example.com/p?q=1');
    expect(item?.image_url).toBe('https://example.com/a.PNG');
  });

  test('invalid barcode, plain-http image and unsupported extension are dropped', () => {
    const payload = prepareLineItemsPayload({
      currency,
      amount: 10,
      lineItems: {
        line: line({
          barcode: '123',
          imageUrl: 'http://example.com/a.png',
        }),
      },
    });
    expect(payload.items?.[0]?.upc).toBeUndefined();
    expect(payload.items?.[0]?.image_url).toBeUndefined();
    const svg = prepareLineItemsPayload({
      currency,
      amount: 10,
      lineItems: { line: line({ imageUrl: 'https://example.com/a.svg' }) },
    });
    expect(svg.items?.[0]?.image_url).toBeUndefined();
  });
});
