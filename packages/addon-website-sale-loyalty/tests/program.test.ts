import { describe, expect, test } from 'bun:test';

import { computeShowNonPublishedProductWarning } from '../index';

// Odoo 20 source: odoo-old/addons/website_sale_loyalty/models/loyalty_program.py
// _compute_show_non_published_product_warning (15-20).

describe('computeShowNonPublishedProductWarning (loyalty_program.py:15-20)', () => {
  test('an ewallet with an unpublished top-up product warns', () => {
    expect(
      computeShowNonPublishedProductWarning({
        programType: 'ewallet',
        triggerProductsPublished: [true, false],
      }),
    ).toBe(true);
  });

  test('a published ewallet does not warn', () => {
    expect(
      computeShowNonPublishedProductWarning({
        programType: 'ewallet',
        triggerProductsPublished: [true, true],
      }),
    ).toBe(false);
    expect(
      computeShowNonPublishedProductWarning({
        programType: 'ewallet',
        triggerProductsPublished: [],
      }),
    ).toBe(false);
  });

  test('only ewallet programs warn', () => {
    expect(
      computeShowNonPublishedProductWarning({
        programType: 'promotion',
        triggerProductsPublished: [false],
      }),
    ).toBe(false);
  });
});
