import { describe, expect, test } from 'bun:test';

import { computeState, computeStateFromDate } from '../index';

// Odoo 20 source: odoo-old/addons/mail/models/mail_activity.py:187-191
// (_compute_state) and :236-248 (_compute_state_from_date). Today is resolved
// with fields.Date.context_today, i.e. the date in the assignee's timezone.

describe('computeStateFromDate', () => {
  // 23:30 UTC is still December 10 in UTC and New York, but already
  // December 11 in Tokyo.
  const now = new Date('2026-12-10T23:30:00Z');

  test('a deadline on today is today', () => {
    expect(computeStateFromDate({ dateDeadline: '2026-12-10', now, timeZone: 'UTC' })).toBe(
      'today',
    );
  });

  test('a past deadline is overdue', () => {
    expect(computeStateFromDate({ dateDeadline: '2026-12-09', now, timeZone: 'UTC' })).toBe(
      'overdue',
    );
  });

  test('a future deadline is planned', () => {
    expect(computeStateFromDate({ dateDeadline: '2026-12-11', now, timeZone: 'UTC' })).toBe(
      'planned',
    );
  });

  test('today follows the timezone: Tokyo is already December 11', () => {
    expect(computeStateFromDate({ dateDeadline: '2026-12-11', now, timeZone: 'Asia/Tokyo' })).toBe(
      'today',
    );
    expect(computeStateFromDate({ dateDeadline: '2026-12-10', now, timeZone: 'Asia/Tokyo' })).toBe(
      'overdue',
    );
  });

  test('a western timezone stays on December 10', () => {
    expect(
      computeStateFromDate({ dateDeadline: '2026-12-10', now, timeZone: 'America/New_York' }),
    ).toBe('today');
    expect(
      computeStateFromDate({ dateDeadline: '2026-12-11', now, timeZone: 'America/New_York' }),
    ).toBe('planned');
  });

  test('no timezone falls back to UTC', () => {
    expect(computeStateFromDate({ dateDeadline: '2026-12-10', now, timeZone: null })).toBe('today');
  });
});

describe('computeState', () => {
  const now = new Date('2026-12-10T12:00:00Z');

  test('an active activity is judged from its deadline', () => {
    expect(computeState({ active: true, dateDeadline: '2026-12-10', now, timeZone: 'UTC' })).toBe(
      'today',
    );
    expect(computeState({ active: true, dateDeadline: '2026-12-01', now, timeZone: 'UTC' })).toBe(
      'overdue',
    );
    expect(computeState({ active: true, dateDeadline: '2026-12-20', now, timeZone: 'UTC' })).toBe(
      'planned',
    );
  });

  test('an archived activity is done whatever its deadline', () => {
    expect(computeState({ active: false, dateDeadline: '2026-12-01', now, timeZone: 'UTC' })).toBe(
      'done',
    );
  });

  test('no deadline leaves the state unassigned', () => {
    expect(computeState({ active: true, dateDeadline: null, now })).toBeNull();
    expect(computeState({ active: false, dateDeadline: null, now })).toBeNull();
  });
});
