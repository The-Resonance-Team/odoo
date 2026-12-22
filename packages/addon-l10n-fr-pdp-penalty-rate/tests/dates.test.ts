import { describe, expect, test } from 'bun:test';

import { semesterStart, toDate, toIsoDate } from '@odoo/addon-l10n-fr-pdp-penalty-rate';

describe('semesterStart', () => {
  // Transcribed from test_semester_start_boundaries
  // (l10n_fr_pdp_penalty_rate/tests/test_late_payment_penalties.py:76-81).
  test('matches the Odoo semester boundaries', () => {
    expect(semesterStart('2026-01-01')).toBe('2026-01-01');
    expect(semesterStart('2026-06-30')).toBe('2026-01-01');
    expect(semesterStart('2026-07-01')).toBe('2026-07-01');
    expect(semesterStart('2026-12-31')).toBe('2026-07-01');
  });

  test('a falsy reference date falls back to today', () => {
    expect(semesterStart(null, '2026-03-09')).toBe('2026-01-01');
    expect(semesterStart(undefined, '2026-08-09')).toBe('2026-07-01');
    expect(semesterStart('', '2026-08-09')).toBe('2026-07-01');
  });

  test('Date inputs use their UTC date', () => {
    expect(semesterStart(new Date(Date.UTC(2026, 5, 30)))).toBe('2026-01-01');
    expect(semesterStart(new Date(Date.UTC(2026, 6, 1)))).toBe('2026-07-01');
  });

  test('invalid dates throw instead of silently rolling over', () => {
    expect(() => semesterStart('2026-02-30')).toThrow('Invalid date');
    expect(() => semesterStart('not-a-date')).toThrow('Invalid date');
  });
});

describe('toDate and toIsoDate', () => {
  test('round-trips ISO dates', () => {
    const date = toDate('2026-07-01');
    expect(date).not.toBeNull();
    expect(toIsoDate(date!)).toBe('2026-07-01');
  });

  test('only the first ten characters are read, like fields.Date.to_date', () => {
    expect(toIsoDate(toDate('2026-07-01 23:59:59')!)).toBe('2026-07-01');
  });

  test('falsy values become null', () => {
    expect(toDate(null)).toBeNull();
    expect(toDate(undefined)).toBeNull();
    expect(toDate('')).toBeNull();
  });
});
