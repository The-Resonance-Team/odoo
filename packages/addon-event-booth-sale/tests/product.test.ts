// Odoo 20 source (pinned 67611077d3ee):
//   odoo-old/addons/event_booth_sale/models/product_template.py:12-44
//   odoo-old/addons/event_booth_sale/models/product_product.py:9-23
// No Odoo test covers these checks; the cases are derived from the source.
import { describe, expect, test } from 'bun:test';

import {
  checkProductServiceTracking,
  checkProductTemplateServiceTracking,
  onchangeTypeEventBooth,
  prepareServiceTrackingTooltip,
  serviceTrackingBlacklist,
} from '../index';

describe('product service tracking helpers (product_template.py:12-24)', () => {
  test('the booth tooltip replaces the base one', () => {
    expect(prepareServiceTrackingTooltip('event_booth', 'Base tooltip')).toBe(
      'Mark the selected Booth as Unavailable.',
    );
    expect(prepareServiceTrackingTooltip('event', 'Base tooltip')).toBe('Base tooltip');
  });

  test('choosing the booth tracking forces the order invoice policy', () => {
    // Also product_product.py:9-12.
    expect(onchangeTypeEventBooth('event_booth', 'delivery')).toBe('order');
    expect(onchangeTypeEventBooth('event', 'delivery')).toBe('delivery');
    expect(onchangeTypeEventBooth(null, 'delivery')).toBe('delivery');
  });

  test('the booth tracking joins the blacklist', () => {
    expect(serviceTrackingBlacklist(['event'])).toEqual(['event', 'event_booth']);
    expect(serviceTrackingBlacklist([])).toEqual(['event_booth']);
  });
});

describe('product template service tracking check (product_template.py:26-44)', () => {
  const linkedCategory = { productName: 'Booth Product', boothCategoryName: 'Standard Booth' };

  test('a non booth variant assigned to a category blocks the change', () => {
    expect(
      checkProductTemplateServiceTracking({
        variantServiceTrackings: ['event_booth', 'event'],
        linkedCategory,
      }),
    ).toBe(
      'The "service_tracking" for the product template, Booth Product cannot be changed because one of its variants is assigned to the Event Booth Category, Standard Booth. The service_tracking must remain "Event Booth".',
    );
  });

  test('all booth variants or no linked category allow the change', () => {
    expect(
      checkProductTemplateServiceTracking({
        variantServiceTrackings: ['event_booth'],
        linkedCategory,
      }),
    ).toBeNull();
    expect(
      checkProductTemplateServiceTracking({
        variantServiceTrackings: ['event'],
        linkedCategory: null,
      }),
    ).toBeNull();
    expect(
      checkProductTemplateServiceTracking({
        variantServiceTrackings: [],
        linkedCategory,
      }),
    ).toBeNull();
  });
});

describe('product service tracking check (product_product.py:14-23)', () => {
  test('a non booth product assigned to a category blocks the change', () => {
    expect(
      checkProductServiceTracking({
        serviceTracking: 'event',
        productName: 'Booth Product',
        linkedBoothCategoryName: 'Standard Booth',
      }),
    ).toBe(
      "You cannot change the service_tracking of the product Booth Product because it is already assigned to Standard Booth. The service_tracking must remain 'event_booth'.",
    );
  });

  test('a booth product or no linked category allows the change', () => {
    expect(
      checkProductServiceTracking({
        serviceTracking: 'event_booth',
        productName: 'Booth Product',
        linkedBoothCategoryName: 'Standard Booth',
      }),
    ).toBeNull();
    expect(
      checkProductServiceTracking({
        serviceTracking: 'event',
        productName: 'Booth Product',
        linkedBoothCategoryName: null,
      }),
    ).toBeNull();
  });
});
