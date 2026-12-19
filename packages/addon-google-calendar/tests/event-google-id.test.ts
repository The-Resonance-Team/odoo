import { describe, expect, test } from 'bun:test';

import { computeEventGoogleId, getEventGoogleId } from '../index';

// Odoo 20 source: odoo-old/addons/google_calendar/models/calendar_recurrence_rule.py
//   _get_event_google_id :52-65, replayed from test_recurrence_write_with_outliers
//   (test_sync_google2odoo.py:809-865) and test_recurrence_name_updated :765-807.
// and models/calendar_event.py _compute_google_id :32-43.

describe('getEventGoogleId', () => {
  test('a timed instance appends the compact UTC start with a Z', () => {
    expect(
      getEventGoogleId('oj44nep1ldf8a3ll02uip0c9aa', {
        allday: false,
        start: new Date('2021-02-15T08:00:00Z'),
      }),
    ).toBe('oj44nep1ldf8a3ll02uip0c9aa_20210215T080000Z');
  });
  test('an all-day instance appends the start date', () => {
    expect(
      getEventGoogleId('oj44nep1ldf8a3ll02uip0c9aa', {
        allday: true,
        start: new Date('2020-01-06T08:00:00Z'),
        startDate: '2020-01-06',
      }),
    ).toBe('oj44nep1ldf8a3ll02uip0c9aa_20200106');
    // Without an explicit start date the UTC date of start is used.
    expect(
      getEventGoogleId('google-id', { allday: true, start: new Date('2020-01-08T08:00:00Z') }),
    ).toBe('google-id_20200108');
  });
  test('no recurrence google id means no event google id', () => {
    expect(
      getEventGoogleId(null, { allday: false, start: new Date('2021-02-15T08:00:00Z') }),
    ).toBeNull();
    expect(
      getEventGoogleId('', { allday: false, start: new Date('2021-02-15T08:00:00Z') }),
    ).toBeNull();
  });
});

describe('computeEventGoogleId', () => {
  // _compute_google_id :32-43: an existing id is never overridden.
  test('the current id wins over the recurrence id', () => {
    expect(computeEventGoogleId('moved-id', 'recurrence-id')).toBe('moved-id');
  });
  test('a missing id is filled from the recurrence, else null', () => {
    expect(computeEventGoogleId(null, 'recurrence-id')).toBe('recurrence-id');
    expect(computeEventGoogleId(null, null)).toBeNull();
  });
});
