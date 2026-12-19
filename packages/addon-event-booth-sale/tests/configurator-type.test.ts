// Odoo 20 source (pinned 67611077d3ee):
//   odoo-old/addons/event_booth_sale/wizard/event_booth_configurator.py:24-35
//   odoo-old/addons/event_booth_sale/models/event_type_booth.py:13-17
// Odoo tests: test_event_internals.py test_event_configuration_booths_from_type
// (booths from a type line carry their category product and price).
import { describe, expect, test } from 'bun:test';

import {
  checkNoBoothIds,
  computeBoothConfiguratorSelection,
  getEventBoothSaleFieldsWhitelist,
} from '../index';

describe('event.booth.configurator (event_booth_configurator.py:24-35)', () => {
  test('each dependency change resets the selection', () => {
    expect(computeBoothConfiguratorSelection()).toEqual({
      eventBoothCategoryId: null,
      eventBoothIds: [],
    });
  });

  test('every wizard needs at least one booth', () => {
    expect(checkNoBoothIds([])).toBeNull();
    expect(checkNoBoothIds([[1n]])).toBeNull();
    expect(checkNoBoothIds([[1n], []])).toBe('You have to select at least one booth.');
    expect(checkNoBoothIds([[], [1n]])).toBe('You have to select at least one booth.');
  });
});

describe('event.type.booth whitelist (event_type_booth.py:13-17)', () => {
  test('the sale fields extend the event booth whitelist', () => {
    expect(getEventBoothSaleFieldsWhitelist(['name', 'booth_category_id'])).toEqual([
      'name',
      'booth_category_id',
      'product_id',
      'price',
    ]);
  });
});
