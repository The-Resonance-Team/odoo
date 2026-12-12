import { describe, expect, test } from 'bun:test';
import { computeIsDateClosedToday } from '@odoo/addon-event';

// Odoo 20 source: odoo-old/addons/event/models/event_registration.py
// (pinned 67611077d3ee), _get_registration_summary :500-505. Odoo case:
// odoo-old/addons/event/tests/test_event_internals.py
// (test_registration_attended_log covers date_closed, not this comparison).

describe('computeIsDateClosedToday', () => {
  test('the same calendar day in the event timezone', () => {
    // 2025-05-03 22:30 UTC is already 2025-05-04 in Brussels, and now is
    // 2025-05-04 01:00 UTC.
    expect(
      computeIsDateClosedToday({
        dateClosed: new Date('2025-05-03T22:30:00Z'),
        now: new Date('2025-05-04T01:00:00Z'),
        timeZone: 'Europe/Brussels',
      }),
    ).toBe(true);
  });

  test('a different calendar day', () => {
    expect(
      computeIsDateClosedToday({
        dateClosed: new Date('2025-05-03T22:30:00Z'),
        now: new Date('2025-05-04T01:00:00Z'),
        timeZone: 'UTC',
      }),
    ).toBe(false);
  });

  test('no close date is never today', () => {
    expect(
      computeIsDateClosedToday({
        dateClosed: null,
        now: new Date('2025-05-04T01:00:00Z'),
        timeZone: 'UTC',
      }),
    ).toBe(false);
  });

  test('a missing timezone is read as UTC', () => {
    expect(
      computeIsDateClosedToday({
        dateClosed: new Date('2025-05-04T01:00:00Z'),
        now: new Date('2025-05-04T23:00:00Z'),
        timeZone: null,
      }),
    ).toBe(true);
  });
});
