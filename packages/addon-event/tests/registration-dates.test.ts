import { describe, expect, test } from 'bun:test';
import {
  buildEventEndDateDomain,
  computeDateClosed,
  computeEventBeginDate,
  computeEventEndDate,
} from '@odoo/addon-event';

// Odoo 20 source: odoo-old/addons/event/models/event_registration.py
// (pinned 67611077d3ee), :164-210. Odoo case:
// odoo-old/addons/event/tests/test_event_internals.py
// (test_registration_attended_log).

describe('computeDateClosed', () => {
  const now = new Date('2025-05-03T17:00:00Z');

  test('a done registration without a close date gets now', () => {
    // test_registration_attended_log: creating a done attendee sets
    // date_closed to the mocked now.
    expect(computeDateClosed({ dateClosed: null, state: 'done', now })).toEqual(now);
  });

  test('an existing close date is kept', () => {
    const earlier = new Date('2025-05-01T09:00:00Z');
    expect(computeDateClosed({ dateClosed: earlier, state: 'done', now })).toEqual(earlier);
  });

  test('a non-done registration without a close date stays empty', () => {
    for (const state of ['draft', 'open', 'cancel'] as const) {
      expect(computeDateClosed({ dateClosed: null, state, now })).toBeNull();
    }
  });
});

describe('computeEventBeginDate and computeEventEndDate', () => {
  // _compute_event_begin_date :181-185, _compute_event_end_date :186-190.
  const slot = new Date('2025-06-01T08:00:00Z');
  const event = new Date('2025-06-01T10:00:00Z');

  test('the slot datetime wins over the event datetime', () => {
    expect(computeEventBeginDate(slot, event)).toEqual(slot);
    expect(computeEventEndDate(slot, event)).toEqual(slot);
  });

  test('without a slot the event datetime is used', () => {
    expect(computeEventBeginDate(null, event)).toEqual(event);
    expect(computeEventEndDate(null, event)).toEqual(event);
  });

  test('without either the value stays empty', () => {
    expect(computeEventBeginDate(null, null)).toBeNull();
    expect(computeEventEndDate(null, null)).toBeNull();
  });
});

describe('buildEventEndDateDomain', () => {
  test('ORs the slot end and the event end branches in prefix notation', () => {
    // _search_event_end_date :204-210: Domain.OR serializes as
    // '| & leaf leaf & leaf leaf'.
    expect(buildEventEndDateDomain('<=', new Date('2025-06-01T00:00:00Z'))).toEqual([
      '|',
      '&',
      ['event_slot_id', '!=', false],
      ['event_slot_id.end_datetime', '<=', new Date('2025-06-01T00:00:00Z')],
      '&',
      ['event_slot_id', '=', false],
      ['event_id.date_end', '<=', new Date('2025-06-01T00:00:00Z')],
    ]);
  });

  test('the operator and value are passed through unchanged', () => {
    expect(buildEventEndDateDomain('=', '2025-06-01 08:00:00')).toEqual([
      '|',
      '&',
      ['event_slot_id', '!=', false],
      ['event_slot_id.end_datetime', '=', '2025-06-01 08:00:00'],
      '&',
      ['event_slot_id', '=', false],
      ['event_id.date_end', '=', '2025-06-01 08:00:00'],
    ]);
  });
});
