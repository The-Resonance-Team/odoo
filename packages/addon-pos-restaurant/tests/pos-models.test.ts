import { describe, expect, test } from 'bun:test';

import {
  firedDateOnCreate,
  firedDateOnWrite,
  hasDraftOrders,
  isStorableDefault,
  MASTER_PRESET_REFS,
  openOrderSearchDomain,
  presetUnlinkBlocked,
  unlinkBlockedByOpenSession,
  wouldCreateCycle,
} from '../index';

// Odoo sources: models/restaurant_order_course.py, product_template.py,
// pos_restaurant.py, pos_preset.py and pos_order.py.

describe('fired dates', () => {
  test('create sets now when fired without a date', () => {
    expect(firedDateOnCreate({ fired: true }, 'now')).toBe('now');
    expect(firedDateOnCreate({ fired: true, firedDate: 'earlier' }, 'now')).toBeNull();
    expect(firedDateOnCreate({ fired: false }, 'now')).toBeNull();
    expect(firedDateOnCreate({}, 'now')).toBeNull();
  });

  test('write sets now when the course becomes fired without a date', () => {
    expect(firedDateOnWrite({ fired: true }, null, 'now')).toBe('now');
    expect(firedDateOnWrite({ fired: true }, 'earlier', 'now')).toBeNull();
    expect(firedDateOnWrite({ fired: false }, null, 'now')).toBeNull();
  });
});

describe('product storable default', () => {
  test('false in a restaurant session only', () => {
    expect(isStorableDefault(true, true)).toBe(false);
    expect(isStorableDefault(true, false)).toBeUndefined();
    expect(isStorableDefault(false, true)).toBeUndefined();
  });
});

describe('draft order guards', () => {
  test('draft orders block deletion', () => {
    expect(hasDraftOrders(1)).toBe(true);
    expect(hasDraftOrders(0)).toBe(false);
  });

  test('an open session with configs blocks unlink', () => {
    expect(unlinkBlockedByOpenSession(true, true)).toBe(true);
    expect(unlinkBlockedByOpenSession(true, false)).toBe(false);
    expect(unlinkBlockedByOpenSession(false, true)).toBe(false);
  });
});

describe('wouldCreateCycle', () => {
  const parents: Record<number, number | null> = { 1: null, 2: 1, 3: 2, 4: 3 };
  const parentById = (id: number) => parents[id];

  test('detects a cycle through the parent chain', () => {
    expect(wouldCreateCycle(1, 4, parentById)).toBe(true);
    expect(wouldCreateCycle(2, 4, parentById)).toBe(true);
    expect(wouldCreateCycle(4, 2, parentById)).toBe(false);
  });

  test('self parenting and clearing', () => {
    expect(wouldCreateCycle(3, 3, parentById)).toBe(true);
    expect(wouldCreateCycle(3, null, parentById)).toBe(false);
  });

  test('an existing cycle in the data terminates', () => {
    const cyclic: Record<number, number | null> = { 5: 6, 6: 5 };
    expect(wouldCreateCycle(7, 5, (id) => cyclic[id])).toBe(false);
  });
});

describe('master presets', () => {
  test('the three master preset refs cannot be deleted', () => {
    expect(MASTER_PRESET_REFS).toEqual([
      'pos_restaurant.pos_takein_preset',
      'pos_restaurant.pos_takeout_preset',
      'pos_restaurant.pos_delivery_preset',
    ]);
    expect(presetUnlinkBlocked([1, 2, 3], [4, 2])).toBe(true);
    expect(presetUnlinkBlocked([1, 2, 3], [4, 5])).toBe(false);
    expect(presetUnlinkBlocked([], [4])).toBe(false);
  });
});

describe('openOrderSearchDomain', () => {
  test('non restaurant defers to the base implementation', () => {
    expect(
      openOrderSearchDomain({
        isRestaurant: false,
        uuid: 'u',
        tableId: 1,
        state: 'draft',
        configId: 1,
      }),
    ).toBeNull();
  });

  test('a draft table order searches by uuid or open table order', () => {
    expect(
      openOrderSearchDomain({
        isRestaurant: true,
        uuid: 'u',
        tableId: 4,
        state: 'draft',
        configId: 7,
      }),
    ).toEqual([
      '|',
      ['uuid', '=', 'u'],
      '&',
      '&',
      ['table_id', '=', 4],
      ['state', '=', 'draft'],
      ['config_id', '=', 7],
    ]);
  });

  test('otherwise only the uuid', () => {
    expect(
      openOrderSearchDomain({
        isRestaurant: true,
        uuid: 'u',
        tableId: 4,
        state: 'paid',
        configId: 7,
      }),
    ).toEqual([['uuid', '=', 'u']]);
    expect(openOrderSearchDomain({ isRestaurant: true, uuid: 'u' })).toEqual([['uuid', '=', 'u']]);
  });
});
