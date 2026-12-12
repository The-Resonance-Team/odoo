import { describe, expect, test } from 'bun:test';

import {
  computeMargin,
  computePreferences,
  computeSlowdownLogLimit,
  computeTimeframes,
  formatCurrencyAmount,
  formatOdooDateTime,
  getNextPeriodicity,
} from '../index';

// Odoo 20 source: odoo-old/addons/digest/models/digest.py (pinned
// 67611077d3ee). Odoo test cases: odoo-old/addons/digest/tests/test_digest.py.

function describeRange(range: { start: Date; end: Date }): [string | null, string | null] {
  return [formatOdooDateTime(range.start), formatOdooDateTime(range.end)];
}

describe('computeTimeframes (_compute_timeframes, :427-447)', () => {
  // Odoo test: test_digest_numbers seeds 3 messages in the previous 24h, 8 in
  // the previous week and 15 in the previous month, and expects those KPI
  // values, which are these windows.
  const now = new Date(Date.UTC(2024, 1, 13, 13, 30, 0));

  test('the three windows and the window before each', () => {
    const frames = computeTimeframes(now);
    expect(frames.map((frame) => frame.label)).toEqual([
      'Last 24 hours',
      'Last 7 Days',
      'Last 30 Days',
    ]);
    expect(frames.map((frame) => describeRange(frame.current))).toEqual([
      ['2024-02-12 13:30:00', '2024-02-13 13:30:00'],
      ['2024-02-06 13:30:00', '2024-02-13 13:30:00'],
      ['2024-01-13 13:30:00', '2024-02-13 13:30:00'],
    ]);
    expect(frames.map((frame) => describeRange(frame.previous))).toEqual([
      ['2024-02-11 13:30:00', '2024-02-12 13:30:00'],
      ['2024-01-30 13:30:00', '2024-02-06 13:30:00'],
      ['2023-12-13 13:30:00', '2024-01-13 13:30:00'],
    ]);
  });

  test('the month window clamps the day', () => {
    const frames = computeTimeframes(new Date(Date.UTC(2024, 2, 31, 8, 0, 0)));
    expect(describeRange(frames[2].current)).toEqual([
      '2024-02-29 08:00:00',
      '2024-03-31 08:00:00',
    ]);
    expect(describeRange(frames[2].previous)).toEqual([
      '2024-01-31 08:00:00',
      '2024-02-29 08:00:00',
    ]);
  });

  test('the time is kept across the windows', () => {
    const frames = computeTimeframes(new Date(Date.UTC(2024, 1, 13, 23, 59, 59)));
    expect(describeRange(frames[1].current)).toEqual([
      '2024-02-06 23:59:59',
      '2024-02-13 23:59:59',
    ]);
  });
});

describe('computePreferences (_compute_preferences, :387-413)', () => {
  // No Odoo test asserts the preferences; test_digest_tone_down exercises the
  // slowdown branch through action_send.
  test('an ERP manager gets the weekly shortcut on a daily digest', () => {
    expect(
      computePreferences({
        digestId: 5n,
        periodicity: 'daily',
        digestSlowdown: false,
        isErpManager: true,
      }),
    ).toEqual([
      '<p>Prefer a broader overview?<br /><a href="/digest/5/set_periodicity?periodicity=weekly" target="_blank" style="color:#017e84; font-weight: bold;">Switch to weekly Digests</a></p>',
      '<p>Want to customize this email?<br /><a href="/odoo/digest.digest/5" target="_blank" style="color:#017e84; font-weight: bold;">Choose the metrics you care about</a></p>',
    ]);
  });

  test('the weekly shortcut is daily only', () => {
    const preferences = computePreferences({
      digestId: 5n,
      periodicity: 'weekly',
      digestSlowdown: false,
      isErpManager: true,
    });
    expect(preferences).toHaveLength(1);
    expect(preferences[0]).toContain('/odoo/digest.digest/5');
  });

  test('a regular user gets nothing', () => {
    expect(
      computePreferences({
        digestId: 5n,
        periodicity: 'daily',
        digestSlowdown: false,
        isErpManager: false,
      }),
    ).toEqual([]);
  });

  test('the slowdown notice replaces the weekly shortcut', () => {
    const preferences = computePreferences({
      digestId: 5n,
      periodicity: 'daily',
      digestSlowdown: true,
      isErpManager: true,
    });
    expect(preferences[0]).toBe(
      'We have noticed you did not connect these last few days. We have automatically switched your preference to weekly Digests.',
    );
    expect(preferences).toHaveLength(2);
  });

  test('the slowdown notice names the next periodicity of a monthly digest', () => {
    expect(
      computePreferences({
        digestId: 5n,
        periodicity: 'monthly',
        digestSlowdown: true,
        isErpManager: false,
      }),
    ).toEqual([
      'We have noticed you did not connect these last few days. We have automatically switched your preference to quarterly Digests.',
    ]);
  });
});

describe('getNextPeriodicity (_get_next_periodicity, :562-567)', () => {
  // Odoo test: test_digest_tone_down walks daily -> weekly -> monthly ->
  // quarterly and stops at quarterly.
  test('slows down one step, quarterly stays quarterly', () => {
    expect(getNextPeriodicity('daily')).toEqual({ periodicity: 'weekly', label: 'weekly' });
    expect(getNextPeriodicity('weekly')).toEqual({ periodicity: 'monthly', label: 'monthly' });
    expect(getNextPeriodicity('monthly')).toEqual({ periodicity: 'quarterly', label: 'quarterly' });
    expect(getNextPeriodicity('quarterly')).toEqual({
      periodicity: 'quarterly',
      label: 'quarterly',
    });
  });
});

describe('computeSlowdownLogLimit (_check_daily_logs, :540-560)', () => {
  // Odoo test: test_digest_tone_down_wlogs creates one log per periodicity at
  // an age just inside or outside the limit.
  const now = new Date(Date.UTC(2024, 1, 13, 13, 30, 0, 500));

  test('the limit per periodicity', () => {
    expect(formatOdooDateTime(computeSlowdownLogLimit('daily', now))).toBe('2024-02-11 13:30:00');
    expect(formatOdooDateTime(computeSlowdownLogLimit('weekly', now))).toBe('2024-02-06 13:30:00');
    expect(formatOdooDateTime(computeSlowdownLogLimit('monthly', now))).toBe('2024-01-13 13:30:00');
    expect(formatOdooDateTime(computeSlowdownLogLimit('quarterly', now))).toBe(
      '2023-11-13 13:30:00',
    );
  });

  test('a log at the limit is recent, an older one is stale', () => {
    const daily = computeSlowdownLogLimit('daily', now).getTime();
    // reference - 1 day 23 hours -> recent; reference - 2 days 1 hour -> stale.
    expect(new Date(Date.UTC(2024, 1, 12, 14, 30)).getTime() >= daily).toBe(true);
    expect(new Date(Date.UTC(2024, 1, 11, 12, 30)).getTime() >= daily).toBe(false);
    const monthly = computeSlowdownLogLimit('monthly', now).getTime();
    // reference - 25 days -> recent; reference - 32 days -> stale.
    expect(new Date(Date.UTC(2024, 0, 19, 13, 30)).getTime() >= monthly).toBe(true);
    expect(new Date(Date.UTC(2024, 0, 12, 13, 30)).getTime() >= monthly).toBe(false);
  });
});

describe('computeMargin (_get_margin_value, :534-538)', () => {
  // No Odoo test asserts the margin.
  test('the relative change in percent', () => {
    expect(computeMargin(15, 8)).toBe(87.5);
    expect(computeMargin(3, 8)).toBe(-62.5);
  });

  test('zero when a value is zero or both are equal', () => {
    expect(computeMargin(5, 0)).toBe(0);
    expect(computeMargin(0, 5)).toBe(0);
    expect(computeMargin(5, 5)).toBe(0);
    expect(computeMargin(5)).toBe(0);
  });

  test('float_round rounds two digits HALF-UP', () => {
    expect(computeMargin(5, 3)).toBe(66.67);
    expect(computeMargin(100.125, 100)).toBe(0.13);
  });
});

describe('formatCurrencyAmount (_format_currency_amount, :569-572)', () => {
  // No Odoo test asserts the formatting.
  test('the symbol goes before or after the amount', () => {
    expect(formatCurrencyAmount('123.5k', { position: 'before', symbol: '$' })).toBe('$123.5k');
    expect(formatCurrencyAmount('123.5k', { position: 'after', symbol: '€' })).toBe('123.5k€');
    expect(formatCurrencyAmount('12', { position: 'before', symbol: '' })).toBe('12');
  });
});

describe('formatOdooDateTime (fields.Datetime.to_string)', () => {
  // Source: odoo-old/odoo/orm/fields_temporal.py:271-280.
  test('formats the naive fields without microseconds', () => {
    expect(formatOdooDateTime(new Date(Date.UTC(2024, 1, 13, 13, 30, 5, 123)))).toBe(
      '2024-02-13 13:30:05',
    );
  });

  test('an unset value is null (Odoo False)', () => {
    expect(formatOdooDateTime(null)).toBeNull();
    expect(formatOdooDateTime(undefined)).toBeNull();
  });
});
