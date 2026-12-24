import { describe, expect, test } from 'bun:test';

import {
  buildEventSeatsUpdate,
  collectOrderEventRegistrationIds,
  computeAttendeeCount,
  planPaidOrderBadgeEmails,
  planRefundEventCancellations,
  planSeatUpdates,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_event/models/pos_config.py,
// pos_order.py and event_util.js (pinned 67611077d3ee).

describe('_update_events_seats and updateSeats (pos_config.py:8-25, event_util.js:1-24)', () => {
  const payload = buildEventSeatsUpdate([
    {
      id: 1,
      seatsAvailable: 4,
      tickets: [{ id: 11, seatsAvailable: 2 }],
      slots: [{ id: 21, seatsAvailable: 3 }],
    },
  ]);

  test('builds the snake_case websocket payload', () => {
    expect(payload).toEqual([
      {
        event_id: 1,
        seats_available: 4,
        event_ticket_ids: [{ ticket_id: 11, seats_available: 2 }],
        event_slot_ids: [{ slot_id: 21, seats_available: 3 }],
      },
    ]);
  });

  test('applies only updates to events/tickets/slots present in the models', () => {
    const applied = planSeatUpdates(
      [
        ...payload,
        {
          event_id: 99,
          seats_available: 1,
          event_ticket_ids: [{ ticket_id: 12, seats_available: 1 }],
          event_slot_ids: [{ slot_id: 22, seats_available: 1 }],
        },
      ],
      {
        eventIds: new Set([1]),
        ticketIds: new Set([11]),
        slotIds: new Set([21]),
      },
    );
    expect(applied.events).toEqual(new Map([[1, 4]]));
    expect(applied.tickets).toEqual(new Map([[11, 2]]));
    expect(applied.slots).toEqual(new Map([[21, 3]]));
  });

  test('later entries overwrite earlier ones', () => {
    const applied = planSeatUpdates(
      [
        payload[0],
        {
          event_id: 1,
          seats_available: 0,
          event_ticket_ids: [{ ticket_id: 11, seats_available: 0 }],
          event_slot_ids: [],
        },
      ],
      {
        eventIds: new Set([1]),
        ticketIds: new Set([11]),
        slotIds: new Set([21]),
      },
    );
    expect(applied.events.get(1)).toBe(0);
    expect(applied.tickets.get(11)).toBe(0);
  });
});

describe('pos_order computes and plans (pos_order.py:10-71)', () => {
  test('_compute_attendee_count counts registrations on all lines', () => {
    expect(
      computeAttendeeCount({
        lines: [
          { eventRegistrationIds: [1, 2] },
          { eventRegistrationIds: [] },
          { eventRegistrationIds: [3] },
        ],
      }),
    ).toBe(3);
  });

  test('action_pos_order_paid + send_paid_order_mail select paid event registrations with email', () => {
    const regs = planPaidOrderBadgeEmails([
      {
        state: 'paid',
        lines: [
          { eventTicketId: null, registrations: [{ id: 1, email: 'no@x' }] },
          {
            eventTicketId: 5,
            registrations: [
              { id: 2, email: 'a@x.com' },
              { id: 3, email: null },
              { id: 4, email: '' },
            ],
          },
        ],
      },
      { state: 'draft', lines: [{ eventTicketId: 5, registrations: [{ id: 5, email: 'b@x' }] }] },
      {
        state: 'invoiced',
        lines: [{ eventTicketId: 6, registrations: [{ id: 6, email: 'c@x' }] }],
      },
    ]);
    expect(regs.map((reg) => reg.id)).toEqual([2, 6]);
  });

  test('_process_order cancels registrations for refunded order lines', () => {
    const refunded = new Map([
      [
        10,
        {
          refundOrderlineQtys: [-2, -1],
          registrations: [
            { id: 1, state: 'cancel' as const },
            { id: 2, state: 'open' as const },
            { id: 3, state: 'done' as const },
            { id: 4, state: 'open' as const },
          ],
        },
      ],
      [
        11,
        {
          refundOrderlineQtys: [-1.9],
          registrations: [
            { id: 5, state: 'open' as const },
            { id: 6, state: 'open' as const },
          ],
        },
      ],
      [
        12,
        {
          refundOrderlineQtys: [-1],
          registrations: [
            { id: 7, state: 'cancel' as const },
            { id: 8, state: 'open' as const },
          ],
        },
      ],
    ]);
    const canceled = planRefundEventCancellations({
      orderLines: [
        [0, 0, { refunded_orderline_id: 10 }],
        [1, 2, { refunded_orderline_id: 11 }],
        [2, 2, { refunded_orderline_id: 9 }],
        [0, 0, {}],
        [0, 0, { refunded_orderline_id: 12 }],
      ],
      refundedOrderLines: refunded,
    });
    expect(canceled).toEqual([2, 3, 5]);
  });

  test('print methods collect registration ids from the order lines', () => {
    expect(
      collectOrderEventRegistrationIds([
        { eventRegistrationIds: [1, 2] },
        { eventRegistrationIds: [] },
        { eventRegistrationIds: [3] },
      ]),
    ).toEqual([1, 2, 3]);
  });
});
