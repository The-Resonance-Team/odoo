import { describe, expect, test } from 'bun:test';

import {
  computeConfiguratorDialogTitle,
  computeSlotOrEventAvailability,
  getTicketMaxQty,
  getTicketRemainingQty,
  planConfiguratorConfirm,
  ticketIsAvailable,
} from '../sale';

// Odoo 20 source: odoo-old/addons/pos_event/static/src/app/components/popup/
// event_configurator_popup/event_configurator_popup.js (pinned 67611077d3ee)
// :31-149 and its Odoo unit test event_configurator_popup.test.js.

const ticket = {
  id: 1,
  name: 'Standard',
  productId: 106,
  startSaleDatetime: new Date('2019-03-10T11:00:00.000Z'),
  endSaleDatetime: new Date('2019-03-15T12:00:00.000Z'),
};
const now = new Date('2019-03-11T11:00:00.000Z');

describe('EventConfiguratorPopup (event_configurator_popup.js)', () => {
  test('confirm payload, getTicketMaxQty and ticketIsAvailable (Odoo unit test)', () => {
    const availabilityPerTicket = { 1: 5 };
    expect(
      getTicketMaxQty({
        ticketId: 1,
        eventSeatsLimited: true,
        slotId: undefined,
        slotOrEventAvailability: 10,
        availabilityPerTicket,
      }),
    ).toBe(5);
    expect(ticketIsAvailable({ ticket, ticketMaxQty: 5, selectedQty: 1, now })).toBe(true);
    const plan = planConfiguratorConfirm({
      event: { name: 'Odoo Community Days', seatsLimited: true },
      slotId: undefined,
      slotOrEventAvailability: 10,
      selected: { 1: { qty: 1 } },
      tickets: [ticket],
      availabilityPerTicket,
      now,
    });
    expect(plan).toEqual({
      kind: 'payload',
      payload: [{ productId: 106, ticketId: 1, qty: 1 }],
    });
  });

  test('slot or event availability floors at zero without a slot', () => {
    expect(
      computeSlotOrEventAvailability({
        slotId: 2,
        slotAvailability: 4,
        eventSeatsAvailable: 10,
        unsyncedEventRegistrationCount: 1,
      }),
    ).toBe(4);
    expect(
      computeSlotOrEventAvailability({
        slotId: false,
        slotAvailability: 4,
        eventSeatsAvailable: 2,
        unsyncedEventRegistrationCount: 5,
      }),
    ).toBe(0);
  });

  test('per-slot unlimited availability respects a limited event', () => {
    const perSlot = { 1: { 7: 'unlimited' as const } };
    expect(
      getTicketMaxQty({
        ticketId: 1,
        eventSeatsLimited: true,
        slotId: 7,
        slotOrEventAvailability: 4,
        availabilityPerTicket: perSlot,
      }),
    ).toBe(4);
    expect(
      getTicketMaxQty({
        ticketId: 1,
        eventSeatsLimited: false,
        slotId: 7,
        slotOrEventAvailability: 4,
        availabilityPerTicket: perSlot,
      }),
    ).toBe('unlimited');
    expect(
      getTicketMaxQty({
        ticketId: 1,
        eventSeatsLimited: true,
        slotId: 7,
        slotOrEventAvailability: 4,
        availabilityPerTicket: { 1: { 7: -3 } },
      }),
    ).toBe(0);
  });

  test('remaining quantity and sale window checks', () => {
    expect(getTicketRemainingQty('unlimited', 3)).toBe('unlimited');
    expect(getTicketRemainingQty(5, 2)).toBe(3);
    expect(getTicketRemainingQty(5, 8)).toBe(0);
    expect(
      ticketIsAvailable({
        ticket: { startSaleDatetime: now, endSaleDatetime: null },
        ticketMaxQty: 5,
        selectedQty: 1,
        now,
      }),
    ).toBe(false);
    expect(
      ticketIsAvailable({
        ticket: { startSaleDatetime: null, endSaleDatetime: now },
        ticketMaxQty: 5,
        selectedQty: 1,
        now,
      }),
    ).toBe(false);
    expect(
      ticketIsAvailable({
        ticket: { startSaleDatetime: null, endSaleDatetime: null },
        ticketMaxQty: 0,
        selectedQty: 1,
        now,
      }),
    ).toBe(false);
    expect(
      ticketIsAvailable({
        ticket: { startSaleDatetime: null, endSaleDatetime: null },
        ticketMaxQty: 'unlimited',
        selectedQty: 99,
        now,
      }),
    ).toBe(true);
  });

  test('dialog title switches on seat limit and slot suffix', () => {
    const event = { name: 'My Event', seatsLimited: true };
    expect(
      computeConfiguratorDialogTitle({ event, slotId: false, slotOrEventAvailability: 5 }),
    ).toBe('Select tickets for My Event (5 seats available)');
    expect(computeConfiguratorDialogTitle({ event, slotId: 1, slotOrEventAvailability: 2 })).toBe(
      'Select tickets for My Event (2 seats available for this slot)',
    );
    expect(
      computeConfiguratorDialogTitle({
        event: { name: 'Free Event', seatsLimited: false },
        slotId: 1,
        slotOrEventAvailability: 2,
      }),
    ).toBe('Select tickets for Free Event');
  });

  test('confirm alerts on event/slot quantity and ticket availability', () => {
    const base = {
      event: { name: 'My Event', seatsLimited: true },
      slotId: 1,
      slotOrEventAvailability: 2,
      tickets: [ticket],
      availabilityPerTicket: { 1: 5 },
      now,
    };
    expect(planConfiguratorConfirm({ ...base, selected: { 1: { qty: 3 } } })).toEqual({
      kind: 'alert',
      title: 'Slot limit exceeded',
      body:
        'You selected more tickets than available seats (max 2). ' +
        'Please select a smaller amount.',
    });
    expect(
      planConfiguratorConfirm({
        ...base,
        slotId: false,
        availabilityPerTicket: { 1: 1 },
        selected: { 1: { qty: 2 } },
      }),
    ).toMatchObject({ kind: 'alert', title: 'Ticket limit exceeded' });
    expect(
      planConfiguratorConfirm({
        ...base,
        slotId: false,
        slotOrEventAvailability: 10,
        availabilityPerTicket: { 1: 0 },
        selected: { 1: { qty: 1 } },
      }),
    ).toEqual({
      kind: 'alert',
      title: 'Ticket limit exceeded',
      body: 'The selected ticket (Standard) is not available. Please select a different ticket.',
    });
  });
});
