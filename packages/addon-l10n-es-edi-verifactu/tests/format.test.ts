import { describe, expect, test } from 'bun:test';

import {
  formatDateType,
  isoDateTimeWithOffset,
  removeNoneAndFalse,
  roundFormatNumber2,
} from '../index';

describe('formatDateType (verifactu_document.py:552-557)', () => {
  test('formats as the XSD fecha type DD-MM-YYYY', () => {
    expect(formatDateType('2019-01-30')).toBe('30-01-2019');
    expect(formatDateType('2024-12-11')).toBe('11-12-2024');
    expect(formatDateType(new Date(Date.UTC(2024, 11, 5)))).toBe('05-12-2024');
  });

  test('falsy stays null', () => {
    expect(formatDateType(null)).toBeNull();
    expect(formatDateType(undefined)).toBeNull();
  });
});

describe('roundFormatNumber2 (verifactu_document.py:559-567)', () => {
  test('rounds then formats with two digits', () => {
    expect(roundFormatNumber2(12.344)).toBe('12.34');
    expect(roundFormatNumber2(12.346)).toBe('12.35');
    expect(roundFormatNumber2(-12.346)).toBe('-12.35');
    expect(roundFormatNumber2(0)).toBe('0.00');
    expect(roundFormatNumber2(1463)).toBe('1463.00');
    expect(roundFormatNumber2(-163)).toBe('-163.00');
  });

  test('null stays null', () => {
    expect(roundFormatNumber2(null)).toBeNull();
    expect(roundFormatNumber2(undefined)).toBeNull();
  });
});

describe('removeNoneAndFalse (verifactu_document.py:570-583)', () => {
  test('drops None/False recursively but keeps 0 and the empty string', () => {
    const cleaned: unknown = removeNoneAndFalse({
      keep: 'x',
      zero: 0,
      empty: '',
      none: null,
      falseValue: false,
      nested: { drop: null, keep: 1, list: [null, false, 0, ''] },
    });
    expect(cleaned).toEqual({
      keep: 'x',
      zero: 0,
      empty: '',
      nested: { keep: 1, list: [null, false, 0, ''] },
    });
  });
});

describe('isoDateTimeWithOffset (verifactu_document.py:596-598)', () => {
  test('uses the Madrid wall clock and offset, winter and summer', () => {
    expect(isoDateTimeWithOffset(new Date('2024-12-05T00:00:00Z'))).toBe(
      '2024-12-05T01:00:00+01:00',
    );
    expect(isoDateTimeWithOffset(new Date('2024-07-01T00:00:00Z'))).toBe(
      '2024-07-01T02:00:00+02:00',
    );
  });

  test('prints microseconds only when non-zero like Python isoformat', () => {
    expect(isoDateTimeWithOffset(new Date('2024-12-05T00:00:00.123Z'))).toBe(
      '2024-12-05T01:00:00.123000+01:00',
    );
  });
});
