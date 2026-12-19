import { describe, expect, test } from 'bun:test';

import {
  defaultBoothCategory,
  EVENT_BOOTH_FIELDS_WHITELIST,
  typeBoothCreateValues,
} from '../index';

// Odoo 20 source (pinned 67611077d3ee):
//   odoo-old/addons/event_booth/models/event_type_booth.py:11-27
//   odoo-old/addons/event_booth/models/event_event.py:47-53 (the create values)

describe('event.type.booth defaults and whitelist (event_type_booth.py:11-27)', () => {
  test('the only category is the default', () => {
    expect(defaultBoothCategory([])).toBeNull();
    expect(defaultBoothCategory([7n])).toBe(7n);
    expect(defaultBoothCategory([7n, 8n])).toBeNull();
  });

  test('the copied fields are name and booth category', () => {
    expect(EVENT_BOOTH_FIELDS_WHITELIST).toEqual(['name', 'booth_category_id']);
  });

  test('the create values copy the whitelisted fields', () => {
    // event_event.py:47-53: the many2one is written as its id.
    expect(typeBoothCreateValues({ name: 'Standard Booth', boothCategoryId: 3n })).toEqual({
      name: 'Standard Booth',
      boothCategoryId: 3n,
    });
    expect(typeBoothCreateValues({ name: null, boothCategoryId: null })).toEqual({
      name: null,
      boothCategoryId: null,
    });
  });
});
