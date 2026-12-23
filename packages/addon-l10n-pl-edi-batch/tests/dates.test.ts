import { describe, expect, test } from 'bun:test';

import { addDays, expBackoffDelay, ksefDatetimeToUtc, ksefMidnight, startOfUtcDay } from '../index';

describe('ksefMidnight', () => {
  test('is midnight in Polish time, expressed in UTC', () => {
    // Winter time: UTC+1.
    expect(ksefMidnight(new Date('2026-01-31T00:00:00Z'))).toEqual(
      new Date('2026-01-30T23:00:00Z'),
    );
    // Summer time: UTC+2.
    expect(ksefMidnight(new Date('2026-07-01T00:00:00Z'))).toEqual(
      new Date('2026-06-30T22:00:00Z'),
    );
  });

  test('uses the offset of the day itself around the DST changes', () => {
    // DST starts on 2026-03-29 at 02:00; midnight is still UTC+1.
    expect(ksefMidnight(new Date('2026-03-29T00:00:00Z'))).toEqual(
      new Date('2026-03-28T23:00:00Z'),
    );
    // DST ends on 2026-10-25 at 03:00; midnight is still UTC+2.
    expect(ksefMidnight(new Date('2026-10-25T00:00:00Z'))).toEqual(
      new Date('2026-10-24T22:00:00Z'),
    );
  });

  test('reads only the date of its argument', () => {
    expect(ksefMidnight(new Date('2026-01-31T18:42:11Z'))).toEqual(
      new Date('2026-01-30T23:00:00Z'),
    );
  });
});

describe('ksefDatetimeToUtc', () => {
  test('moves an offset datetime to UTC', () => {
    expect(ksefDatetimeToUtc('2026-11-12T14:00:00+01:00')).toEqual(
      new Date('2026-11-12T13:00:00Z'),
    );
    expect(ksefDatetimeToUtc('2026-03-05T10:00:00+00:00')).toEqual(
      new Date('2026-03-05T10:00:00Z'),
    );
    expect(ksefDatetimeToUtc('2026-03-05T10:00:00Z')).toEqual(new Date('2026-03-05T10:00:00Z'));
  });

  test('keeps fractions of seconds', () => {
    expect(ksefDatetimeToUtc('2026-03-05T10:00:00.123+01:00')).toEqual(
      new Date('2026-03-05T09:00:00.123Z'),
    );
  });

  test('accepts the space separator dateutil accepts', () => {
    expect(ksefDatetimeToUtc('2026-03-05 10:00:00+01:00')).toEqual(
      new Date('2026-03-05T09:00:00Z'),
    );
  });

  test('rejects what it cannot parse', () => {
    expect(() => ksefDatetimeToUtc('yesterday')).toThrow('Unparsable KSeF datetime');
  });
});

describe('expBackoffDelay', () => {
  test('doubles the delay at each retry, in milliseconds', () => {
    expect(expBackoffDelay(0)).toBe(10_000);
    expect(expBackoffDelay(1)).toBe(20_000);
    expect(expBackoffDelay(9)).toBe(5_120_000);
    expect(expBackoffDelay(1, 60)).toBe(120_000);
  });
});

describe('day helpers', () => {
  test('addDays and startOfUtcDay work on UTC calendar days', () => {
    expect(addDays(new Date('2026-02-03T00:00:00Z'), -7)).toEqual(new Date('2026-01-27T00:00:00Z'));
    expect(startOfUtcDay(new Date('2026-02-03T18:42:11Z'))).toEqual(
      new Date('2026-02-03T00:00:00Z'),
    );
  });
});
