import { describe, expect, test } from 'bun:test';

import { dateFromString, datetimeFromString, strftime, strptime } from '../index';

// Odoo 20 source: odoo/orm/fields_temporal.py:158-183 and 240-280;
// base_import.py:1442-1472 formats with the server defaults.

describe('strptime (Python datetime.strptime)', () => {
  test('the server date format parses', () => {
    expect(strptime('2024-01-02', '%Y-%m-%d')).toEqual({
      year: 2024,
      month: 1,
      day: 2,
      hour: 0,
      minute: 0,
      second: 0,
      microsecond: 0,
    });
  });

  test('numeric fields accept one or two digits', () => {
    expect(strptime('1/2/2024', '%m/%d/%Y').month).toBe(1);
    expect(strptime('1/2/2024', '%m/%d/%Y').day).toBe(2);
    expect(strptime('1:2:3', '%H:%M:%S')).toMatchObject({ hour: 1, minute: 2, second: 3 });
  });

  test('two-digit years use the Python cutoff at 68', () => {
    expect(strptime('01/02/68', '%m/%d/%y').year).toBe(2068);
    expect(strptime('01/02/69', '%m/%d/%y').year).toBe(1969);
    expect(strptime('01/02/24', '%m/%d/%y').year).toBe(2024);
  });

  test('12-hour clock with AM/PM is case insensitive', () => {
    expect(strptime('12:30 AM', '%I:%M %p')).toMatchObject({ hour: 0, minute: 30 });
    expect(strptime('12:30 PM', '%I:%M %p')).toMatchObject({ hour: 12, minute: 30 });
    expect(strptime('1:30 pm', '%I:%M %p')).toMatchObject({ hour: 13, minute: 30 });
    expect(strptime('1 am', '%I %p')).toMatchObject({ hour: 1 });
  });

  test('whitespace in the format matches any whitespace run', () => {
    expect(strptime('2024-01-02   03:04:05', '%Y-%m-%d %H:%M:%S').hour).toBe(3);
  });

  test('month names are English', () => {
    expect(strptime('2 January 2024', '%d %B %Y').month).toBe(1);
    expect(strptime('2 jan 2024', '%d %b %Y').month).toBe(1);
  });

  test('day of year is expanded', () => {
    expect(strptime('2024 060', '%Y %j')).toMatchObject({ month: 2, day: 29 });
    expect(strptime('2023 060', '%Y %j')).toMatchObject({ month: 3, day: 1 });
  });

  test('fractional seconds keep six digits', () => {
    expect(strptime('2024-01-02 03:04:05.5', '%Y-%m-%d %H:%M:%S.%f').microsecond).toBe(500000);
  });

  test('invalid values fail like Python', () => {
    expect(() => strptime('2024-02-30', '%Y-%m-%d')).toThrow('day is out of range');
    expect(() => strptime('2024-13-01', '%Y-%m-%d')).toThrow('does not match');
    expect(() => strptime('2024-01-02 rest', '%Y-%m-%d')).toThrow('does not match');
    expect(() => strptime('abc', '%Q')).toThrow('unsupported');
  });
});

describe('strftime', () => {
  test('formats the server defaults', () => {
    const parts = { year: 2024, month: 1, day: 2, hour: 3, minute: 4, second: 5, microsecond: 6 };
    expect(strftime(parts, '%Y-%m-%d')).toBe('2024-01-02');
    expect(strftime(parts, '%Y-%m-%d %H:%M:%S')).toBe('2024-01-02 03:04:05');
    expect(strftime(parts, '%d/%m/%y %I:%M %p')).toBe('02/01/24 03:04 AM');
    expect(strftime(parts, '%b')).toBe('Jan');
  });
});

describe('dateFromString / datetimeFromString (fields_temporal.py)', () => {
  test('a date is cut to ten characters and parsed', () => {
    expect(dateFromString('2024-01-02 03:04:05')).toEqual({ year: 2024, month: 1, day: 2 });
    expect(dateFromString('')).toBeNull();
    expect(dateFromString(undefined)).toBeNull();
  });

  test('a date object is kept as a date', () => {
    expect(dateFromString({ year: 2024, month: 1, day: 2 })).toEqual({
      year: 2024,
      month: 1,
      day: 2,
    });
  });

  test('a full datetime parses', () => {
    expect(datetimeFromString('2024-01-02 03:04:05')).toMatchObject({
      year: 2024,
      day: 2,
      hour: 3,
    });
  });

  test('a partial value parses with the truncated format', () => {
    expect(datetimeFromString('2020-04')).toMatchObject({ year: 2020, month: 4, day: 1 });
    expect(datetimeFromString('2020-04-05 06')).toMatchObject({ day: 5, hour: 6 });
  });

  test('a date object becomes midnight', () => {
    expect(datetimeFromString({ year: 2024, month: 1, day: 2 })).toEqual({
      year: 2024,
      month: 1,
      day: 2,
      hour: 0,
      minute: 0,
      second: 0,
      microsecond: 0,
    });
  });
});
