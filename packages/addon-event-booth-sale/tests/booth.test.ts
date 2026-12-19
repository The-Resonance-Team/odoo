// Odoo 20 source (pinned 67611077d3ee):
//   odoo-old/addons/event_booth_sale/models/event_booth.py:26-49
// Odoo tests: odoo-old/addons/event_booth_sale/tests/test_event_booth_sale.py
import { describe, expect, test } from 'bun:test';

import { boothConfirmationValues, checkBoothUnlink, getBoothMultilineDescription } from '../index';

describe('event.booth sale extensions (event_booth.py:26-49)', () => {
  test('the multiline description is the event then one line per booth', () => {
    // _get_booth_multiline_description (:45-49), used by the sale line
    // description in test_event_booth_prices_with_sale_order.
    expect(
      getBoothMultilineDescription({
        eventDisplayName: 'TestEvent',
        boothNames: ['Test Booth 1', 'Test Booth 2'],
      }),
    ).toBe('TestEvent : \n- Test Booth 1\n- Test Booth 2');
  });

  test('a booth linked to a sale order cannot be unlinked', () => {
    // _unlink_except_linked_sale_order (:26-33): the UserError names every
    // linked booth, joined by a comma.
    expect(
      checkBoothUnlink([
        { name: 'Test Booth 1', saleOrderId: 5n },
        { name: 'Test Booth 2', saleOrderId: null },
        { name: 'Test Booth 3', saleOrderId: 6n },
      ]),
    ).toBe(
      "You can't delete the following booths as they are linked to sales orders: Test Booth 1, Test Booth 3",
    );
    expect(
      checkBoothUnlink([
        { name: 'Test Booth 1', saleOrderId: null },
        { name: 'Test Booth 2', saleOrderId: null },
      ]),
    ).toBeNull();
    expect(checkBoothUnlink([])).toBeNull();
  });

  test('the confirmation values are the unavailable state plus the registration values', () => {
    // event core action_confirm (event_booth.py:82-84) called by
    // event_booth_registration.py:50-57: dict({'state': ...}, **values).
    expect(boothConfirmationValues()).toEqual({ state: 'unavailable' });
    expect(boothConfirmationValues({ contact_name: 'Azure Interior', partner_id: 7n })).toEqual({
      state: 'unavailable',
      contact_name: 'Azure Interior',
      partner_id: 7n,
    });
    // Additional values override the state, as dict() does.
    expect(boothConfirmationValues({ state: 'available' })).toEqual({ state: 'available' });
  });
});
