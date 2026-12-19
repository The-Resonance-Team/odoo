import { describe, expect, test } from 'bun:test';

import {
  canReturnProductContent,
  getProductPlaceholderFilename,
  getProductTypesAllowZeroPrice,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_event_sale/models/product.py.

describe('canReturnProductContent (product.py:12-28)', () => {
  test('a ticket product image is public even when unpublished', () => {
    // product.py:23-27 checks image_1920, 1024, 512, 256 and 128.
    for (const fieldName of ['image_1920', 'image_1024', 'image_512', 'image_256', 'image_128']) {
      expect(
        canReturnProductContent({ fieldName, hasEventTickets: true, superAllowed: false }),
      ).toBe(true);
    }
  });

  test('another field keeps the super decision', () => {
    expect(
      canReturnProductContent({
        fieldName: 'image_100',
        hasEventTickets: true,
        superAllowed: false,
      }),
    ).toBe(false);
    expect(
      canReturnProductContent({ fieldName: 'name', hasEventTickets: true, superAllowed: true }),
    ).toBe(true);
  });

  test('a product without tickets keeps the super decision', () => {
    expect(
      canReturnProductContent({
        fieldName: 'image_512',
        hasEventTickets: false,
        superAllowed: false,
      }),
    ).toBe(false);
  });
});

describe('getProductPlaceholderFilename (product.py:30-33)', () => {
  test('a ticket product uses the event ticket placeholder', () => {
    expect(
      getProductPlaceholderFilename({ hasEventTickets: true, superFilename: 'product/image.png' }),
    ).toBe('website_event_sale/static/img/event_ticket_placeholder_thumbnail.png');
  });

  test('other products keep the super filename', () => {
    expect(
      getProductPlaceholderFilename({ hasEventTickets: false, superFilename: 'product/image.png' }),
    ).toBe('product/image.png');
  });
});

describe('getProductTypesAllowZeroPrice (product.py:38-41)', () => {
  test('appends event to the super types', () => {
    expect(getProductTypesAllowZeroPrice(['consu', 'service'])).toEqual([
      'consu',
      'service',
      'event',
    ]);
  });

  test('always appends, even when already present', () => {
    // Odoo concatenates the list; it does not deduplicate.
    expect(getProductTypesAllowZeroPrice(['event'])).toEqual(['event', 'event']);
    expect(getProductTypesAllowZeroPrice([])).toEqual(['event']);
  });
});
