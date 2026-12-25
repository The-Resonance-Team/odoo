import { describe, expect, test } from 'bun:test';

import {
  changeTicketQuantity,
  reduceSlotTicketAvailabilities,
  selectSlot,
  updateGlobalAnswer,
  updateTicketDetail,
} from '../event-page';

// Odoo 20 source: odoo-old/addons/pos_self_order_event/static/src/app/pages/
//   event_page/event_page.js (pinned 67611077d3ee)
// Odoo case: static/tests/unit/pages/event_page.test.js `changeQuantity`.

describe('changeQuantity (:168-192)', () => {
  const ticket = { id: 10, price: 100 };
  const priceTickets = [{ id: 10, price: 100 }];
  const allowed = () => ({ allowed: true });

  test('the Odoo cases', () => {
    let quantities = {};
    let change = changeTicketQuantity({
      ticket,
      tickets: priceTickets,
      ticketQuantities: quantities,
      increase: true,
      canIncrease: allowed,
    });
    expect(change.ticketQuantities).toEqual({ 10: 1 });
    expect(change.totalPrice).toBe(100);
    quantities = change.ticketQuantities;

    change = changeTicketQuantity({
      ticket,
      tickets: priceTickets,
      ticketQuantities: quantities,
      increase: true,
      canIncrease: allowed,
    });
    expect(change.ticketQuantities).toEqual({ 10: 2 });
    expect(change.totalPrice).toBe(200);
    quantities = change.ticketQuantities;

    change = changeTicketQuantity({
      ticket,
      tickets: priceTickets,
      ticketQuantities: quantities,
      increase: false,
      canIncrease: allowed,
    });
    expect(change.ticketQuantities).toEqual({ 10: 1 });
    expect(change.totalPrice).toBe(100);
    quantities = change.ticketQuantities;

    change = changeTicketQuantity({
      ticket,
      tickets: priceTickets,
      ticketQuantities: quantities,
      increase: true,
      canIncrease: () => ({ allowed: false, limit: 1, limitType: 'ticket' }),
    });
    expect(change.ticketQuantities).toEqual({ 10: 1 });
    expect(change.totalPrice).toBe(100);
    expect(change.limitMessage).toBe('Only 1 seats available for ticket');
  });

  test('decreasing to zero deletes the quantity', () => {
    const change = changeTicketQuantity({
      ticket,
      tickets: priceTickets,
      ticketQuantities: { 10: 1 },
      increase: false,
      canIncrease: allowed,
    });
    expect(change.ticketQuantities).toEqual({});
    expect(change.totalPrice).toBe(0);
    expect(change.limitMessage).toBeNull();
  });
});

describe('selectSlot (:302-311)', () => {
  const ticketQuantities = { 10: 2 };

  test('a sold-out limited slot clears the selection and availability', () => {
    expect(
      selectSlot({ slot: { id: 1, seatsAvailable: 0 }, eventSeatsLimited: true, ticketQuantities }),
    ).toEqual({
      selectedSlot: null,
      ticketQuantities,
      clearSlotTicketAvailabilities: true,
      fetchSlotAvailability: false,
    });
  });

  test('an available slot resets the quantities and fetches availability', () => {
    expect(
      selectSlot({ slot: { id: 1, seatsAvailable: 4 }, eventSeatsLimited: true, ticketQuantities }),
    ).toEqual({
      selectedSlot: 1,
      ticketQuantities: {},
      clearSlotTicketAvailabilities: false,
      fetchSlotAvailability: true,
    });
  });

  test('a sold-out slot of an unlimited event is still selectable', () => {
    expect(
      selectSlot({
        slot: { id: 1, seatsAvailable: 0 },
        eventSeatsLimited: false,
        ticketQuantities,
      }).selectedSlot,
    ).toBe(1);
  });
});

describe('fetchSlotAvaiblity reduce (:313-333)', () => {
  test('null is unlimited and falsy availability is zero', () => {
    expect(
      reduceSlotTicketAvailabilities(
        [
          [1, 10],
          [1, 11],
          [1, 12],
        ],
        [5, null, 0],
      ),
    ).toEqual({ 10: { 1: 5 }, 11: { 1: 'unlimited' }, 12: { 1: 0 } });
  });

  test('only the returned availabilities are stored', () => {
    expect(
      reduceSlotTicketAvailabilities(
        [
          [1, 10],
          [1, 11],
        ],
        [7],
      ),
    ).toEqual({ 10: { 1: 7 } });
  });
});

describe('detail updates (:335-348)', () => {
  test('updateTicketDetail merges the form and question', () => {
    const details = updateTicketDetail({}, 10, 1, 20, 'Name', 'Guest');
    expect(details).toEqual({ '10_1': { 20: { title: 'Name', value: 'Guest' } } });
    expect(updateTicketDetail(details, 10, 1, 21, 'Email', 'a@b.c')).toEqual({
      '10_1': {
        20: { title: 'Name', value: 'Guest' },
        21: { title: 'Email', value: 'a@b.c' },
      },
    });
  });

  test('updateGlobalAnswer returns a new map', () => {
    const before = { 1: 'a' };
    expect(updateGlobalAnswer(before, 2, 'b')).toEqual({ 1: 'a', 2: 'b' });
    expect(before).toEqual({ 1: 'a' });
  });
});
