import { describe, expect, test } from 'bun:test';
import { checkEventSlot, checkEventTicket, planEventOnchange } from '@odoo/addon-event';

// Odoo 20 source: odoo-old/addons/event/models/event_registration.py
// (pinned 67611077d3ee), _check_event_slot :211-217, _check_event_ticket
// :218-222 and _onchange_event :233-239. No case in
// odoo-old/addons/event/tests covers these constraints directly; the expected
// values are transcribed from the source messages.

describe('checkEventSlot', () => {
  test('a slot of another event is invalid', () => {
    expect(
      checkEventSlot([{ eventId: 1n, slotId: 5n, slotEventId: 2n, isMultiSlots: false }]),
    ).toBe('Invalid event / slot choice');
  });

  test('the slot error comes before the multi-slot requirement', () => {
    expect(
      checkEventSlot([
        { eventId: 1n, slotId: null, slotEventId: null, isMultiSlots: true },
        { eventId: 1n, slotId: 5n, slotEventId: 2n, isMultiSlots: false },
      ]),
    ).toBe('Invalid event / slot choice');
  });

  test('a multi-slot event requires a slot', () => {
    expect(
      checkEventSlot([{ eventId: 1n, slotId: null, slotEventId: null, isMultiSlots: true }]),
    ).toBe('Slot choice is mandatory on multi-slots events.');
  });

  test('a matching slot is valid', () => {
    expect(
      checkEventSlot([{ eventId: 1n, slotId: 5n, slotEventId: 1n, isMultiSlots: true }]),
    ).toBeNull();
    expect(
      checkEventSlot([{ eventId: 1n, slotId: null, slotEventId: null, isMultiSlots: false }]),
    ).toBeNull();
  });
});

describe('checkEventTicket', () => {
  test('a ticket of another event is invalid', () => {
    expect(checkEventTicket([{ eventId: 1n, ticketId: 5n, ticketEventId: 2n }])).toBe(
      'Invalid event / ticket choice',
    );
  });

  test('no ticket or a matching ticket is valid', () => {
    expect(checkEventTicket([{ eventId: 1n, ticketId: null, ticketEventId: null }])).toBeNull();
    expect(checkEventTicket([{ eventId: 1n, ticketId: 5n, ticketEventId: 1n }])).toBeNull();
  });
});

describe('planEventOnchange', () => {
  test('a slot of another event is cleared', () => {
    expect(
      planEventOnchange({
        eventId: 1n,
        slotId: 5n,
        slotEventId: 2n,
        ticketId: 6n,
        ticketEventId: 1n,
      }),
    ).toEqual({ slotId: null, ticketId: 6n });
  });

  test('a ticket of another event is cleared', () => {
    expect(
      planEventOnchange({
        eventId: 1n,
        slotId: 5n,
        slotEventId: 1n,
        ticketId: 6n,
        ticketEventId: 2n,
      }),
    ).toEqual({ slotId: 5n, ticketId: null });
  });

  test('matching values and empty values are kept', () => {
    expect(
      planEventOnchange({
        eventId: 1n,
        slotId: 5n,
        slotEventId: 1n,
        ticketId: null,
        ticketEventId: null,
      }),
    ).toEqual({ slotId: 5n, ticketId: null });
  });
});
