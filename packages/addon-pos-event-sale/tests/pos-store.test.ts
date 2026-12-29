import { describe, expect, test } from 'bun:test';

import {
  applyEventTicketToLine,
  checkTicketSeatsAvailability,
  mergeRegistrationAnswers,
  missingEventTicketIds,
  registrationQuantity,
  selectSettledAttendeeLines,
  shouldRegisterSettledAttendees,
} from '../index';
import type { SettledPosLine } from '../index';

// Odoo 20 source: odoo-old/addons/pos_event_sale/static/src/app/services/pos_store.js
//   addLineToCurrentOrder :10-16, settleSO :17-38, registerSettledAttendees :39-86.
// Odoo cases: addons/pos_event_sale/tests/test_frontend.py
//   test_settle_event_quotation :34-62, test_settle_registered_event_sale_order :64-82.

describe('applyEventTicketToLine (addLineToCurrentOrder, :10-16)', () => {
  test('a sale order line ticket is copied onto the added line', () => {
    // :11-14 vals.sale_order_line_id?.event_ticket_id.
    expect(applyEventTicketToLine({ sale_order_line_id: { event_ticket_id: 9n } })).toEqual({
      sale_order_line_id: { event_ticket_id: 9n },
      event_ticket_id: 9n,
    });
  });

  test('no sale order ticket leaves the values unchanged', () => {
    const vals = { sale_order_line_id: null, event_ticket_id: 4n };
    expect(applyEventTicketToLine(vals)).toEqual(vals);
    expect(applyEventTicketToLine({ sale_order_line_id: { event_ticket_id: null } })).toEqual({
      sale_order_line_id: { event_ticket_id: null },
    });
  });

  test('the input is not mutated', () => {
    // The source assigns into vals; the port returns a copy.
    const vals = { sale_order_line_id: { event_ticket_id: 9n } };
    const result = applyEventTicketToLine(vals);
    expect(result).not.toBe(vals);
    expect(vals).toEqual({ sale_order_line_id: { event_ticket_id: 9n } });
  });
});

describe('missingEventTicketIds (settleSO, :19-24)', () => {
  test('unloaded ticket ids are read, in order', () => {
    // :19-24 a ticket whose sale period is over is not loaded at session start.
    expect(
      missingEventTicketIds(
        [{ raw: { event_ticket_id: 3n } }, { raw: { event_ticket_id: 1n } }],
        new Set([1n]),
      ),
    ).toEqual([3n]);
  });

  test('lines without a ticket are skipped', () => {
    // :21 `id &&` drops Odoo False.
    expect(missingEventTicketIds([{ raw: { event_ticket_id: null } }], new Set())).toEqual([]);
  });

  test('a loaded ticket is not read again', () => {
    expect(missingEventTicketIds([{ raw: { event_ticket_id: 2n } }], new Set([2n]))).toEqual([]);
  });
});

describe('shouldRegisterSettledAttendees (settleSO, :28-32)', () => {
  test('a quotation registers attendees on settlement', () => {
    // :30-32 only draft and sent continue; test_settle_event_quotation.
    expect(shouldRegisterSettledAttendees('draft')).toBe(true);
    expect(shouldRegisterSettledAttendees('sent')).toBe(true);
  });

  test('a confirmed sale order already registered its attendees', () => {
    // test_settle_registered_event_sale_order: action_confirm registered them.
    expect(shouldRegisterSettledAttendees('sale')).toBe(false);
    expect(shouldRegisterSettledAttendees('done')).toBe(false);
    expect(shouldRegisterSettledAttendees('cancel')).toBe(false);
  });
});

describe('selectSettledAttendeeLines (settleSO, :33-37)', () => {
  const line = (event_ticket_id: bigint | null, originId: bigint | null): SettledPosLine => ({
    event_ticket_id,
    sale_order_origin_id: originId === null ? null : { id: originId },
  });

  test('a ticketed line from the settled sale order is selected', () => {
    // :34 line.event_ticket_id && line.sale_order_origin_id?.id === saleOrder.id
    const match = line(5n, 7n);
    expect(selectSettledAttendeeLines([match, line(5n, 8n), line(null, 7n)], 7n)).toEqual([match]);
  });
});

describe('registrationQuantity (registerSettledAttendees, :42)', () => {
  test('the quantity is rounded like Math.round', () => {
    // :42 Math.round(line.qty)
    expect(registrationQuantity(2)).toBe(2);
    expect(registrationQuantity(1.4)).toBe(1);
    expect(registrationQuantity(1.5)).toBe(2);
  });
});

describe('checkTicketSeatsAvailability (registerSettledAttendees, :48-53)', () => {
  test('null availability means unlimited', () => {
    // :48 available !== null.
    expect(checkTicketSeatsAvailability(null, 3)).toBe('available');
  });

  test('fewer seats than attendees stops the registration', () => {
    // :48-53 the notification is the caller's.
    expect(checkTicketSeatsAvailability(2, 3)).toBe('no_seats');
  });

  test('exactly enough seats is available', () => {
    // available < quantity is strict.
    expect(checkTicketSeatsAvailability(3, 3)).toBe('available');
  });
});

describe('mergeRegistrationAnswers (registerSettledAttendees, :82)', () => {
  test('the order-level answer overrides the registration one', () => {
    // :82 Object.entries({ ...textAnswer, ...globalTextAnswer })
    expect(
      mergeRegistrationAnswers({ 1: 'Attendee 1', 2: 'a@test.com' }, { 2: 'b@test.com' }),
    ).toEqual([
      ['1', 'Attendee 1'],
      ['2', 'b@test.com'],
    ]);
  });

  test('registration-only answers are kept', () => {
    expect(mergeRegistrationAnswers({ 3: 'x' }, {})).toEqual([['3', 'x']]);
  });
});
