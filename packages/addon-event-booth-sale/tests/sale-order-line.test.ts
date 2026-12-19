// Odoo 20 source (pinned 67611077d3ee):
//   odoo-old/addons/event_booth_sale/models/sale_order_line.py:22-68
// Odoo tests: test_event_booth_sale.py test_event_booth_registrations_inverse
// (selecting booths creates registrations, de-selecting removes them).
import { describe, expect, test } from 'bun:test';

import {
  checkSingleEventRegistrations,
  computeEventBoothPendingIds,
  onchangeEventIdBooth,
  onchangeProductIdBooth,
  planBoothRegistrationSync,
  searchEventBoothPendingIds,
} from '../index';

describe('event_booth_pending_ids compute (sale_order_line.py:22-25)', () => {
  test('the registration booths, duplicates dropped', () => {
    expect(computeEventBoothPendingIds([3n, 1n, 3n, 2n])).toEqual([3n, 1n, 2n]);
    expect(computeEventBoothPendingIds([])).toEqual([]);
  });
});

describe('event_booth_pending_ids inverse (sale_order_line.py:27-43)', () => {
  test('de-selected booths unlink and new booths create registrations', () => {
    expect(
      planBoothRegistrationSync({
        saleOrderLineId: 5n,
        partnerId: 7n,
        existingRegistrations: [
          { id: 1n, eventBoothId: 10n },
          { id: 2n, eventBoothId: 11n },
        ],
        selectedBoothIds: [11n, 12n],
      }),
    ).toEqual({
      unlinkRegistrationIds: [1n],
      createValues: [{ event_booth_id: 12n, sale_order_line_id: 5n, partner_id: 7n }],
    });
  });

  test('an unchanged selection plans nothing', () => {
    expect(
      planBoothRegistrationSync({
        saleOrderLineId: 5n,
        partnerId: 7n,
        existingRegistrations: [{ id: 1n, eventBoothId: 10n }],
        selectedBoothIds: [10n],
      }),
    ).toEqual({ unlinkRegistrationIds: [], createValues: [] });
  });

  test('clearing the selection unlinks everything', () => {
    expect(
      planBoothRegistrationSync({
        saleOrderLineId: 5n,
        partnerId: null,
        existingRegistrations: [{ id: 1n, eventBoothId: 10n }],
        selectedBoothIds: [],
      }),
    ).toEqual({ unlinkRegistrationIds: [1n], createValues: [] });
  });
});

describe('event_booth_pending_ids search (sale_order_line.py:45-51)', () => {
  test('a positive operator searches the registration booth', () => {
    expect(searchEventBoothPendingIds('=', 3n)).toEqual([
      ['event_booth_registration_ids.event_booth_id', '=', 3n],
    ]);
    expect(searchEventBoothPendingIds('in', [1n, 2n])).toEqual([
      ['event_booth_registration_ids.event_booth_id', 'in', [1n, 2n]],
    ]);
  });

  test('an in value with False also matches lines without registration', () => {
    // The OR is serialized in Odoo's prefix notation.
    expect(searchEventBoothPendingIds('in', [1n, false])).toEqual([
      '|',
      ['event_booth_registration_ids.event_booth_id', 'in', [1n, false]],
      ['event_booth_registration_ids', '=', false],
    ]);
  });

  test('a negative operator is NotImplemented (null)', () => {
    for (const operator of ['!=', 'not in', 'not like', 'not ilike']) {
      expect(searchEventBoothPendingIds(operator, 3n)).toBeNull();
    }
  });
});

describe('single event check (sale_order_line.py:53-56)', () => {
  test('registrations of one line must belong to a single event', () => {
    expect(checkSingleEventRegistrations([])).toBeNull();
    expect(checkSingleEventRegistrations([1n])).toBeNull();
    expect(checkSingleEventRegistrations([1n, 1n])).toBeNull();
    expect(checkSingleEventRegistrations([1n, 2n])).toBe(
      'Registrations from the same Order Line must belong to a single event.',
    );
  });
});

describe('product and event onchanges (sale_order_line.py:58-68)', () => {
  test('a product sold by no pending booth clears the event', () => {
    expect(
      onchangeProductIdBooth({ eventId: 5n, productId: 7n, pendingBoothProductIds: [7n] }),
    ).toBe(5n);
    expect(
      onchangeProductIdBooth({ eventId: 5n, productId: 8n, pendingBoothProductIds: [7n] }),
    ).toBeNull();
    expect(
      onchangeProductIdBooth({ eventId: 5n, productId: null, pendingBoothProductIds: [7n] }),
    ).toBeNull();
    expect(
      onchangeProductIdBooth({ eventId: null, productId: 8n, pendingBoothProductIds: [] }),
    ).toBeNull();
  });

  test('a changed event clears the pending booths', () => {
    const pending = [1n, 2n];
    expect(
      onchangeEventIdBooth({ eventId: 5n, pendingBoothIds: pending, pendingBoothEventIds: [5n] }),
    ).toEqual([1n, 2n]);
    expect(
      onchangeEventIdBooth({ eventId: 6n, pendingBoothIds: pending, pendingBoothEventIds: [5n] }),
    ).toEqual([]);
    expect(
      onchangeEventIdBooth({ eventId: null, pendingBoothIds: pending, pendingBoothEventIds: [5n] }),
    ).toEqual([]);
    // Odoo compares the event id sets: two events never equal one event.
    expect(
      onchangeEventIdBooth({
        eventId: 5n,
        pendingBoothIds: pending,
        pendingBoothEventIds: [5n, 6n],
      }),
    ).toEqual([]);
    expect(
      onchangeEventIdBooth({ eventId: 5n, pendingBoothIds: [], pendingBoothEventIds: [] }),
    ).toEqual([]);
  });
});
