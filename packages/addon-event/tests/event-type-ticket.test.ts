import { describe, expect, test } from 'bun:test';

import { computeTicketSeatsLimited, getEventTicketFieldsWhitelist } from '../mail';

// Odoo 20 source: odoo-old/addons/event/models/event_type_ticket.py (pinned
// 67611077d3ee)
//   _compute_seats_limited            :27-30
//   _get_event_ticket_fields_whitelist :32-36
// Odoo case: odoo-old/addons/event/tests/test_event_internals.py
//   test_event_ticket_fields :1062-1204 (seats_limited mirrors seats_max)

describe('event.type.ticket', () => {
  test('a non-zero maximum limits the seats', () => {
    expect(computeTicketSeatsLimited(30)).toBe(true);
    expect(computeTicketSeatsLimited(-1)).toBe(true);
    expect(computeTicketSeatsLimited(0)).toBe(false);
  });

  test('the whitelist copied to event tickets', () => {
    expect(getEventTicketFieldsWhitelist()).toEqual([
      'sequence',
      'name',
      'description',
      'seats_max',
    ]);
  });
});
