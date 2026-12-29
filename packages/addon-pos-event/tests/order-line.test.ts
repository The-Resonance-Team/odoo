import { describe, expect, test } from 'bun:test';

import {
  canMergeEventOrderLines,
  collectOrderEventRegistrations,
  planOrderLineQuantityChange,
} from '../registration';

// Odoo 20 source: odoo-old/addons/pos_event/static/src/app/models/
// pos_order_line.js and pos_order.js (pinned 67611077d3ee).

describe('pos_order_line and pos_order model patches', () => {
  test('canBeMergedWith requires equal event tickets and super approval', () => {
    expect(canMergeEventOrderLines({ id: 1 }, { id: 1 }, true)).toBe(true);
    expect(canMergeEventOrderLines({ id: 1 }, { id: 2 }, true)).toBe(false);
    expect(canMergeEventOrderLines(null, null, true)).toBe(true);
    expect(canMergeEventOrderLines({ id: 1 }, null, true)).toBe(false);
    expect(canMergeEventOrderLines({ id: 1 }, { id: 1 }, false)).toBe(false);
  });

  test('setQuantity refuses non-empty changes and clears on empty quantity', () => {
    expect(planOrderLineQuantityChange(1, 2)).toEqual({
      kind: 'error',
      title: 'Ticket error',
      body: 'You cannot change quantity for a line linked with an event registration',
    });
    expect(planOrderLineQuantityChange(1, '0')).toMatchObject({ kind: 'error' });
    expect(planOrderLineQuantityChange(1, '')).toEqual({
      kind: 'proceed',
      deleteRegistrations: true,
    });
    expect(planOrderLineQuantityChange(null, 2)).toEqual({
      kind: 'proceed',
      deleteRegistrations: false,
    });
  });

  test('eventRegistrations flatMaps the line registrations', () => {
    expect(
      collectOrderEventRegistrations({
        lines: [
          { eventRegistrationIds: [{ id: 1 }, { id: 2 }] },
          { eventRegistrationIds: [] },
          { eventRegistrationIds: [{ id: 3 }] },
        ],
      }),
    ).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }]);
  });
});
