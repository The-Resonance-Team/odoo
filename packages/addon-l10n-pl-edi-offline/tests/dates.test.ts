import { describe, expect, test } from 'bun:test';

import {
  addWorkingDays,
  easterSunday,
  offlineDeadline,
  parseLatarniaDatetime,
  polishHolidays,
  warsawDate,
} from '@odoo/addon-l10n-pl-edi-offline';

// account_move.py:49-90.

describe('Easter and Polish holidays (account_move.py:50-62)', () => {
  test('Easter Sunday of known years', () => {
    expect(easterSunday(2024)).toEqual({ year: 2024, month: 3, day: 31 });
    expect(easterSunday(2025)).toEqual({ year: 2025, month: 4, day: 20 });
    expect(easterSunday(2026)).toEqual({ year: 2026, month: 4, day: 5 });
    expect(easterSunday(2027)).toEqual({ year: 2027, month: 3, day: 28 });
  });

  test('the ten fixed holidays plus Easter Monday and Corpus Christi', () => {
    const holidays = polishHolidays(2026);
    for (const day of [
      '2026-01-01',
      '2026-01-06',
      '2026-05-01',
      '2026-05-03',
      '2026-08-15',
      '2026-11-01',
      '2026-11-11',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
    ]) {
      expect(holidays.has(day)).toBe(true);
    }
    expect(holidays.has('2026-04-06')).toBe(true); // Easter Monday
    expect(holidays.has('2026-06-04')).toBe(true); // Corpus Christi, Easter + 60 days
    expect(holidays.has('2026-04-05')).toBe(false); // Easter Sunday itself is not listed
    expect(holidays.size).toBe(12);
  });
});

describe('deadline working days (account_move.py:49-77)', () => {
  // test_l10n_pl_offline_mode.py:163-176.
  test('skips weekends and public holidays', () => {
    expect(offlineDeadline('2026-04-03')).toBe('2026-04-07');
    expect(addWorkingDays('2026-12-23', 1)).toBe('2026-12-28');
    expect(addWorkingDays('2026-12-31', 1)).toBe('2027-01-04');
  });

  test('reloads the holidays when the walk crosses a year', () => {
    expect(addWorkingDays('2026-12-31', 2)).toBe('2027-01-05');
  });

  test('a plain weekend', () => {
    expect(addWorkingDays('2026-03-13', 1)).toBe('2026-03-16');
  });

  test('zero working days keeps the date', () => {
    expect(addWorkingDays('2026-04-03', 0)).toBe('2026-04-03');
  });

  test('rejects a negative count', () => {
    expect(() => addWorkingDays('2026-04-03', -1)).toThrow(RangeError);
  });

  test('rejects a malformed date', () => {
    expect(() => addWorkingDays('03/04/2026', 1)).toThrow(TypeError);
  });
});

describe('Latarnia datetimes (account_move.py:80-90)', () => {
  test('missing and unparseable values are false', () => {
    expect(parseLatarniaDatetime(null)).toBeNull();
    expect(parseLatarniaDatetime(undefined)).toBeNull();
    expect(parseLatarniaDatetime('')).toBeNull();
    expect(parseLatarniaDatetime('not a date')).toBeNull();
  });

  test('offsets are normalized to the same instant', () => {
    expect(parseLatarniaDatetime('2026-03-10T23:30:00+00:00')?.toISOString()).toBe(
      '2026-03-10T23:30:00.000Z',
    );
    expect(parseLatarniaDatetime('2026-03-11T00:30:00+01:00')?.toISOString()).toBe(
      '2026-03-10T23:30:00.000Z',
    );
  });

  test('an offset-less datetime follows the UTC storage convention', () => {
    expect(parseLatarniaDatetime('2026-03-10T23:30:00')?.toISOString()).toBe(
      '2026-03-10T23:30:00.000Z',
    );
  });

  test('the Warsaw date of 23:30 UTC is the next day', () => {
    expect(warsawDate(new Date('2026-03-10T23:30:00Z'))).toBe('2026-03-11');
  });

  test('Warsaw is UTC+1 in winter and UTC+2 in summer', () => {
    expect(warsawDate(new Date('2026-01-10T23:30:00Z'))).toBe('2026-01-11');
    expect(warsawDate(new Date('2026-07-10T22:30:00Z'))).toBe('2026-07-11');
    expect(warsawDate(new Date('2026-07-10T21:30:00Z'))).toBe('2026-07-10');
  });
});
