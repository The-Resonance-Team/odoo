import { describe, expect, test } from 'bun:test';

import {
  decideOrderCreate,
  extractToppings,
  findMatchingLines,
  planOrderWrite,
  planUpdateQuantity,
  type OrderMatchLine,
  type OrderWriteLine,
} from '../index';

// Odoo 20 source: addons/lunch/tests/test_order.py and
// addons/lunch/models/lunch_order.py (pinned 67611077d3ee).
describe('merge machinery', () => {
  const line = (overrides: Partial<OrderWriteLine>): OrderWriteLine => ({
    id: 1,
    userId: 1,
    productId: 2,
    date: '2021-01-29',
    note: null,
    locationId: null,
    state: 'new',
    toppingIds: [],
    quantity: 1,
    toppingIdsByCategory: [[], [], []],
    ...overrides,
  });
  const defaults = { userId: 1, locationId: null, today: '2021-01-29' };

  test('extract toppings concatenates the three categories', () => {
    expect(
      extractToppings(
        { topping_ids_1: [1], topping_ids_2: [[6, 0, [2, 3]]], topping_ids_3: false },
        null,
      ),
    ).toEqual({ values: { topping_ids_3: false }, toppingIds: [1, 2, 3] });
  });

  test('extract toppings keeps existing ids for absent fields on an existing record', () => {
    expect(extractToppings({ topping_ids_1: [[4, 5]] }, [[1], [2], [3]])).toEqual({
      values: {},
      toppingIds: [5, 2, 3],
    });
  });

  test('find matching lines compares the exact topping union and optional state', () => {
    const lines: OrderMatchLine[] = [
      {
        id: 1,
        userId: 1,
        productId: 2,
        date: '2021-01-29',
        note: null,
        locationId: null,
        state: 'new',
        toppingIds: [1, 3],
      },
      {
        id: 2,
        userId: 1,
        productId: 2,
        date: '2021-01-29',
        note: 'hello',
        locationId: null,
        state: 'ordered',
        toppingIds: [],
      },
    ];
    expect(findMatchingLines({ productId: 2, toppings: [1, 3] }, defaults, lines)).toEqual([1]);
    expect(findMatchingLines({ productId: 2, note: 'hello' }, defaults, lines)).toEqual([2]);
    expect(findMatchingLines({ productId: 2, toppings: [3, 1] }, defaults, lines)).toEqual([]);
    expect(
      findMatchingLines({ productId: 2, state: 'new', toppings: [1, 3] }, defaults, lines),
    ).toEqual([1]);
  });

  test('create merges into a matching new line, else creates (test_create_only_updates_new_orders)', () => {
    const lines: OrderMatchLine[] = [
      {
        id: 1,
        userId: 1,
        productId: 2,
        date: '2021-01-29',
        note: null,
        locationId: null,
        state: 'new',
        toppingIds: [],
      },
      {
        id: 2,
        userId: 1,
        productId: 2,
        date: '2021-01-29',
        note: null,
        locationId: null,
        state: 'ordered',
        toppingIds: [],
      },
    ];
    expect(
      decideOrderCreate({ values: { productId: 2, date: '2021-01-29' }, lines, defaults }),
    ).toEqual({
      action: 'merge',
      lineIds: [1],
    });
    expect(
      decideOrderCreate({
        values: { productId: 2, date: '2021-01-29', state: 'ordered' },
        lines: lines.filter((candidate) => candidate.state === 'ordered'),
        defaults,
      }),
    ).toEqual({ action: 'create', values: { productId: 2, date: '2021-01-29', state: 'ordered' } });
  });

  test('write without merge fields simply writes all lines', () => {
    expect(
      planOrderWrite({
        lines: [line({ id: 1 }), line({ id: 2 })],
        values: { quantity: 3 },
        defaults,
      }),
    ).toEqual({
      deactivateLineIds: [],
      quantityIncrements: [],
      writeValues: { quantity: 3 },
      writeLineIds: [1, 2],
    });
  });

  test('a line never matches itself (test_order_not_self_archived_on_state_update)', () => {
    const plan = planOrderWrite({
      lines: [line({ id: 1, state: 'confirmed' })],
      values: { state: 'confirmed' },
      defaults,
    });
    expect(plan.deactivateLineIds).toEqual([]);
    expect(plan.writeLineIds).toEqual([1]);
    expect(plan.writeValues).toEqual({ state: 'confirmed' });
  });

  test('a new line merges into a matching sent line', () => {
    const plan = planOrderWrite({
      lines: [line({ id: 1, quantity: 2 }), line({ id: 2, state: 'sent', quantity: 5 })],
      values: { note: null },
      defaults,
    });
    expect(plan.deactivateLineIds).toEqual([1]);
    expect(plan.quantityIncrements).toEqual([{ lineId: 2, increment: 2 }]);
    expect(plan.writeLineIds).toEqual([2]);
  });

  test('update quantity skips sent and confirmed lines and deactivates at zero', () => {
    expect(
      planUpdateQuantity({
        increment: 1,
        lines: [
          { id: 1, state: 'new', quantity: 1 },
          { id: 2, state: 'sent', quantity: 1 },
          { id: 3, state: 'confirmed', quantity: 1 },
        ],
      }),
    ).toEqual([{ lineId: 1, quantity: 2 }]);
    expect(
      planUpdateQuantity({ increment: -1, lines: [{ id: 1, state: 'new', quantity: 1 }] }),
    ).toEqual([{ lineId: 1, active: false }]);
    expect(
      planUpdateQuantity({ increment: -1, lines: [{ id: 1, state: 'new', quantity: 2 }] }),
    ).toEqual([{ lineId: 1, quantity: 1 }]);
  });
});
