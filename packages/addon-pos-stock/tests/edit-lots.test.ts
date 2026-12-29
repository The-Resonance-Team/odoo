import { describe, expect, test } from 'bun:test';

import {
  computeUsedLotsQuantities,
  filterExistingLots,
  isLotExpired,
  isLotNameUsed,
  normalizeDatePickerShippingDate,
  planAutomaticLotSelection,
  planEditLotsRefundOptions,
  planLotExpiryNotifications,
  planRefundLinesDetails,
} from '../index';

describe('editLots used quantities (pos_store.js:185-245)', () => {
  const lots = [
    { lotName: 'A', lineQty: 2, orderId: 1 },
    { lotName: 'A', lineQty: 3, orderId: 2 },
    { lotName: 'B', lineQty: 1, orderId: 1 },
  ];

  test('totals are per lot name and track the current order', () => {
    expect(computeUsedLotsQuantities(lots, 1)).toEqual({
      A: { total: 5, currentOrderCount: 2 },
      B: { total: 1, currentOrderCount: 1 },
    });
  });

  test('existing lots are filtered by their used total', () => {
    const used = computeUsedLotsQuantities(lots, 1);
    expect(
      filterExistingLots(
        [
          { name: 'A', productQty: 5 },
          { name: 'B', productQty: 2 },
        ],
        used,
      ),
    ).toEqual([{ name: 'B', productQty: 2 }]);
  });

  test('a lot is used only when other orders consumed its quantity', () => {
    const used = { A: { total: 5, currentOrderCount: 2 } };
    expect(
      isLotNameUsed({
        existingLots: [{ name: 'A', productQty: 5 }],
        usedLotsQty: used,
        itemValue: 'A',
      }),
    ).toBe(false);
    expect(
      isLotNameUsed({
        existingLots: [{ name: 'A', productQty: 3 }],
        usedLotsQty: used,
        itemValue: 'A',
      }),
    ).toBe(true);
    expect(
      isLotNameUsed({
        existingLots: [{ name: 'A', productQty: 3 }],
        usedLotsQty: {},
        itemValue: 'A',
      }),
    ).toBe(false);
  });
});

describe('automatic lot selection (pos_store.js:247-280)', () => {
  const existing = [
    { name: 'A', expirationDate: '2026-01-01' },
    { name: 'B', expirationDate: null },
  ];

  test('nothing is automatic once lot rows exist', () => {
    expect(
      planAutomaticLotSelection({
        packLotLinesToEdit: [{}],
        existingLots: existing,
        removalStrategy: 'fifo',
      }),
    ).toBeNull();
  });

  test('a single existing lot is taken with its expiration date', () => {
    expect(
      planAutomaticLotSelection({
        packLotLinesToEdit: [],
        existingLots: [existing[0]],
        removalStrategy: null,
      }),
    ).toEqual({
      kind: 'single',
      lotName: 'A',
      expirationDate: '2026-01-01',
    });
  });

  test('fifo takes the first lot and lifo the last', () => {
    expect(
      planAutomaticLotSelection({
        packLotLinesToEdit: [],
        existingLots: existing,
        removalStrategy: 'fifo',
      })?.lotName,
    ).toBe('A');
    expect(
      planAutomaticLotSelection({
        packLotLinesToEdit: [],
        existingLots: existing,
        removalStrategy: 'lifo',
      })?.lotName,
    ).toBe('B');
    expect(
      planAutomaticLotSelection({
        packLotLinesToEdit: [],
        existingLots: existing,
        removalStrategy: 'closest',
      }),
    ).toBeNull();
  });
});

describe('expiration notifications (pos_store.js:178-183)', () => {
  test('a valid past date is expired, null or future dates are not', () => {
    expect(isLotExpired({ expirationTimestamp: 100, nowTimestamp: 100 })).toBe(true);
    expect(isLotExpired({ expirationTimestamp: 101, nowTimestamp: 100 })).toBe(false);
    expect(isLotExpired({ expirationTimestamp: null, nowTimestamp: 100 })).toBe(false);
  });

  test('only expired items are notified', () => {
    expect(
      planLotExpiryNotifications(
        [
          { text: 'A', expirationTimestamp: 90 },
          { text: 'B', expirationTimestamp: null },
          { text: 'C', expirationTimestamp: 110 },
        ],
        100,
      ),
    ).toEqual(['A']);
  });
});

describe('refund lots (pos_store.js:139-176, ticket_screen.js:5-26)', () => {
  test('refund options drop lots already refunded by a non-draft order', () => {
    expect(
      planEditLotsRefundOptions({
        packLots: [
          { id: 1, lotName: 'A' },
          { id: 2, lotName: 'B' },
        ],
        refundOrderlines: [
          { state: 'paid', packLotNames: ['A'] },
          { state: 'draft', packLotNames: ['B'] },
        ],
        refundedLineQty: 2,
      }),
    ).toEqual([{ id: 2, name: 'B', productQty: 2 }]);
  });

  test('the refund line only creates as many lots as the refunded quantity', () => {
    expect(
      planRefundLinesDetails({
        refundLinePackLotNames: ['A', 'B', 'C'],
        refundOrderlines: [{ state: 'paid', packLotNames: ['B'] }],
        qty: 1,
      }),
    ).toEqual([{ lotName: 'A' }]);
  });
});

describe('DatePickerPopup.onDateChange (date_picker_popup.js:33-43)', () => {
  test('a past date is refused and reset to today', () => {
    expect(normalizeDatePickerShippingDate({ selectedDate: 50, today: 100 })).toEqual({
      date: 100,
      error: 'past-date',
    });
    expect(normalizeDatePickerShippingDate({ selectedDate: 100, today: 100 })).toEqual({
      date: 100,
      error: null,
    });
    expect(normalizeDatePickerShippingDate({ selectedDate: null, today: 100 })).toEqual({
      date: null,
      error: null,
    });
  });
});
