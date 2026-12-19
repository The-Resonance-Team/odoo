import { describe, expect, test } from 'bun:test';

import { computeEventSaleWarning, EVENT_TICKET_MIN_QUANTITY_WARNING } from '../index';

// Odoo 20 source: odoo-old/addons/website_event_sale/models/product_pricelist.py:9-22.

const warning = {
  title: 'Warning' as const,
  message:
    'A pricelist item with a positive min. quantity cannot be applied to this event tickets product.',
};

describe('computeEventSaleWarning (product_pricelist.py:9-22)', () => {
  test('no minimum quantity means no warning', () => {
    // product_pricelist.py:11: `if self.min_quantity > 0`.
    expect(
      computeEventSaleWarning({
        minQuantity: 0,
        appliedOn: '1_product',
        productTemplateServiceTracking: 'event',
      }),
    ).toBeNull();
    expect(
      computeEventSaleWarning({
        minQuantity: -1,
        appliedOn: '0_product_variant',
        productServiceTracking: 'event',
      }),
    ).toBeNull();
  });

  test('a product template rule on an event product warns', () => {
    // product_pricelist.py:13.
    expect(
      computeEventSaleWarning({
        minQuantity: 2,
        appliedOn: '1_product',
        productTemplateServiceTracking: 'event',
      }),
    ).toEqual(warning);
  });

  test('a variant rule on an event product warns', () => {
    // product_pricelist.py:14.
    expect(
      computeEventSaleWarning({
        minQuantity: 2,
        appliedOn: '0_product_variant',
        productServiceTracking: 'event',
      }),
    ).toEqual(warning);
  });

  test('the product of the other applied_on is not read', () => {
    expect(
      computeEventSaleWarning({
        minQuantity: 2,
        appliedOn: '1_product',
        productTemplateServiceTracking: 'no',
        productServiceTracking: 'event',
      }),
    ).toBeNull();
    expect(
      computeEventSaleWarning({
        minQuantity: 2,
        appliedOn: '0_product_variant',
        productTemplateServiceTracking: 'event',
      }),
    ).toBeNull();
  });

  test('other applied_on values never warn', () => {
    expect(
      computeEventSaleWarning({
        minQuantity: 2,
        appliedOn: '3_global',
        productTemplateServiceTracking: 'event',
        productServiceTracking: 'event',
      }),
    ).toBeNull();
  });

  test('the message is the Odoo one', () => {
    expect(EVENT_TICKET_MIN_QUANTITY_WARNING).toBe(warning.message);
  });
});
