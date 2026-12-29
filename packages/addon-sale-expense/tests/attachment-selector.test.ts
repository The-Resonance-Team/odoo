import { describe, expect, test } from 'bun:test';

import {
  getAttachmentItems,
  isAttachmentSelected,
  updateAttachmentSelection,
} from '@odoo/addon-sale-expense';

// Odoo 20 source: odoo-old/addons/sale_expense/static/src/views/attachment_selector.js
// (pinned 67611077d3ee): items getter :18-20, isSelected :22-24,
// onChange :26-29. No Odoo test covers the component helpers.

describe('getAttachmentItems (items, :18-20)', () => {
  test('the field value or an empty list', () => {
    const items = [{ id: 1, name: 'a' }];
    expect(getAttachmentItems(items)).toBe(items);
    expect(getAttachmentItems(null)).toEqual([]);
    expect(getAttachmentItems(undefined)).toEqual([]);
  });
});

describe('isAttachmentSelected (isSelected, :22-24)', () => {
  // Faithful quirk: includes() receives a predicate function, so it never
  // matches an item, even a selected one with the searched id.
  test('always false, even for a matching selected item', () => {
    expect(isAttachmentSelected([{ id: 1, selected: true }], 1)).toBe(false);
  });
});

describe('updateAttachmentSelection (onChange, :26-29)', () => {
  test('the first loosely matching item gets the checked state', () => {
    expect(
      updateAttachmentSelection(
        [
          { id: '1', name: 'a', selected: false },
          { id: 1, name: 'b', selected: false },
        ],
        1,
        true,
      ),
    ).toEqual([
      { id: '1', name: 'a', selected: true },
      { id: 1, name: 'b', selected: false },
    ]);
  });

  test('the input array is not mutated', () => {
    const items = [{ id: 1, selected: false }];
    updateAttachmentSelection(items, 1, true);
    expect(items).toEqual([{ id: 1, selected: false }]);
  });

  test('a missing item raises like Odoo reading undefined', () => {
    expect(() => updateAttachmentSelection([{ id: 1 }], 2, true)).toThrow(
      'attachment 2 not found in the selection',
    );
  });
});
