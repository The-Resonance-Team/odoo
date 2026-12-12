import { describe, expect, test } from 'bun:test';

import {
  checkTicketDatesCoherency,
  checkTicketEntryLimit,
  checkTicketLimitMaxPerOrder,
  checkTicketUnlink,
} from '@odoo/addon-event';

// Odoo 20 source: odoo-old/addons/event/models/event_ticket.py (pinned
// 67611077d3ee)
//   _constrains_dates_coherency     :122-127
//   _constrains_limit_max_per_order :129-140
//   _constrains_entry_limit         :142-146
//   _unlink_except_if_registrations :200-205
// Odoo case: odoo-old/addons/event/tests/test_event_internals.py
//   test_event_ticket_fields :1062-1204 (incoherent dates raise)

const dt = (iso: string): Date => new Date(iso);

describe('checkTicketDatesCoherency (:122-127)', () => {
  test('the stop date cannot be before the start date', () => {
    expect(
      checkTicketDatesCoherency({
        startSaleDatetime: dt('2020-02-10T00:00:00Z'),
        endSaleDatetime: dt('2020-01-20T23:59:59Z'),
        ticketName: 'Second Ticket',
      }),
    ).toBe(
      'The stop date cannot be earlier than the start date. Please check ticket Second Ticket',
    );
    expect(
      checkTicketDatesCoherency({
        startSaleDatetime: dt('2020-01-10T00:00:00Z'),
        endSaleDatetime: dt('2020-02-10T00:00:00Z'),
        ticketName: 'Second Ticket',
      }),
    ).toBeNull();
    expect(
      checkTicketDatesCoherency({
        startSaleDatetime: dt('2020-01-10T00:00:00Z'),
        endSaleDatetime: dt('2020-01-10T00:00:00Z'),
        ticketName: 'Second Ticket',
      }),
    ).toBeNull();
  });
});

describe('checkTicketLimitMaxPerOrder (:129-140)', () => {
  const base = { seatsMax: 0, limitMaxPerOrder: 10, eventMaxTickets: 30, ticketName: 'VIP' };

  test('the limit cannot exceed the ticket maximum', () => {
    expect(checkTicketLimitMaxPerOrder({ ...base, seatsMax: 2, limitMaxPerOrder: 3 })).toBe(
      'The limit per order cannot be greater than the maximum seats number. Please check ticket VIP',
    );
  });

  test('the limit cannot exceed the event maximum', () => {
    expect(checkTicketLimitMaxPerOrder({ ...base, limitMaxPerOrder: 31 })).toBe(
      'The limit per order cannot be greater than 30. Please check ticket VIP',
    );
  });

  test('the limit must be positive', () => {
    expect(checkTicketLimitMaxPerOrder({ ...base, limitMaxPerOrder: -1 })).toBe(
      'The limit per order must be positive. Please check ticket VIP',
    );
  });

  test('a valid limit passes', () => {
    expect(checkTicketLimitMaxPerOrder(base)).toBeNull();
  });
});

describe('checkTicketEntryLimit (:142-146)', () => {
  test('every ticket with a negative entry limit is named', () => {
    expect(
      checkTicketEntryLimit([
        { name: 'A', entryLimit: 3 },
        { name: 'B', entryLimit: -1 },
        { name: 'C', entryLimit: -2 },
      ]),
    ).toBe('The Entry Limit of event tickets B, C cannot be lower than 0.');
    expect(checkTicketEntryLimit([{ name: 'A', entryLimit: 0 }])).toBeNull();
    expect(checkTicketEntryLimit([])).toBeNull();
  });
});

describe('checkTicketUnlink (:200-205)', () => {
  test('tickets with registrations cannot be deleted', () => {
    expect(checkTicketUnlink({ registrationCount: 2, names: ['Classic', 'VIP'] })).toBe(
      'The following tickets cannot be deleted while they have one or more registrations linked to them:\n- Classic\n- VIP',
    );
    expect(checkTicketUnlink({ registrationCount: 0, names: [] })).toBeNull();
  });
});
