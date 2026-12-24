import { describe, expect, test } from 'bun:test';

import {
  buildLinkedPosOrdersDomain,
  computePosPriceTotals,
  getSlotTicketsAvailabilityPos,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_event/models/event_event.py (pinned
// 67611077d3ee) _compute_pos_price_total :11-27, get_slot_tickets_availability_pos
// :43-52, action_view_linked_pos_orders :54-58.

describe('computePosPriceTotals (_compute_pos_price_total, :11-27)', () => {
  test('sums paid and done lines per event, converted by currency group', () => {
    const calls: unknown[][] = [];
    const totals = computePosPriceTotals({
      events: [
        { id: 1, currencyId: 10, companyId: 20 },
        { id: 2, currencyId: 10, companyId: null },
        { id: 3, currencyId: 10, companyId: 20 },
      ],
      companyId: 99,
      lines: [
        { eventId: 1, currencyId: 11, orderState: 'paid', priceSubtotalIncl: 10 },
        { eventId: 1, currencyId: 11, orderState: 'done', priceSubtotalIncl: 5 },
        { eventId: 1, currencyId: 10, orderState: 'paid', priceSubtotalIncl: 7 },
        { eventId: 1, currencyId: 11, orderState: 'draft', priceSubtotalIncl: 100 },
        { eventId: 2, currencyId: 11, orderState: 'paid', priceSubtotalIncl: 4 },
        { eventId: 9, currencyId: 11, orderState: 'paid', priceSubtotalIncl: 50 },
      ],
      convert: (amount, from, to, company) => {
        calls.push([amount, from, to, company]);
        return amount * 2;
      },
    });
    expect(totals.get(1)).toBe(15 * 2 + 7 * 2);
    expect(totals.get(2)).toBe(4 * 2);
    expect(totals.get(3)).toBe(0);
    expect(calls).toEqual([
      [15, 10, 11, 20],
      [7, 10, 10, 20],
      [4, 10, 11, 99],
    ]);
  });
});

describe('getSlotTicketsAvailabilityPos (:43-52)', () => {
  const base = {
    seatsLimited: true,
    seatsMax: 2,
    seatsAvailable: 5,
    slots: [
      { id: 1, seatsAvailable: 1 },
      { id: 2, seatsAvailable: 2 },
    ],
    tickets: [
      { id: 10, seatsMax: 3, seatsAvailable: 5 },
      { id: 20, seatsMax: 0, seatsAvailable: 5 },
    ],
    slotTicketRegistrations: new Map([['1:10', 1]]),
  };

  test('resolves pairs against event slots and tickets', () => {
    expect(
      getSlotTicketsAvailabilityPos({
        ...base,
        slotTicketIds: [
          [1, 10],
          [1, null],
          [null, 10],
          [null, null],
          [99, 10],
          [2, 20],
        ],
      }),
    ).toEqual([1, 1, 5, 5, 5, 2]);
  });

  test('unlimited event leaves only the ticket limit', () => {
    expect(
      getSlotTicketsAvailabilityPos({
        ...base,
        seatsLimited: false,
        slotTicketIds: [
          [1, 10],
          [null, 20],
        ],
      }),
    ).toEqual([2, null]);
  });
});

describe('buildLinkedPosOrdersDomain (:54-58)', () => {
  test('paid/done orders whose lines point to the events', () => {
    expect(buildLinkedPosOrdersDomain([1, 2])).toEqual([
      ['state', 'in', ['paid', 'done']],
      ['lines.event_ticket_id.event_id', 'in', [1, 2]],
    ]);
  });
});
