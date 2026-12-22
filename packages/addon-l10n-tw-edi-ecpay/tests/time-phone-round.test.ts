import { describe, expect, test } from 'bun:test';

import {
  convertUtcTimeToTwTime,
  floatRound,
  reformatPhoneNumber,
  transferTime,
} from '@odoo/addon-l10n-tw-edi-ecpay';

describe('transferTime', () => {
  // test_02: ECPay answers "2025-01-06 23:00:00" in Taipei time and Odoo
  // stores 15:00 UTC (freeze_time "2025-01-06 15:00:00").
  test('Taipei wall time becomes the same clock time in UTC', () => {
    expect(transferTime('2025-01-06 23:00:00')).toBe('2025-01-06 15:00:00');
  });

  test('a Taipei morning crosses to the previous UTC day', () => {
    expect(transferTime('2025-01-07 07:30:05')).toBe('2025-01-06 23:30:05');
  });

  test('unpadded fields are accepted like strptime', () => {
    expect(transferTime('2025-1-6 5:00:00')).toBe('2025-01-05 21:00:00');
  });

  test('an unparsable value throws like strptime', () => {
    expect(() => transferTime('2025-01-06T23:00:00')).toThrow();
    expect(() => transferTime('2025-02-30 10:00:00')).toThrow();
  });
});

describe('convertUtcTimeToTwTime', () => {
  // test_14: 2026-01-05 18:00 UTC is 2026-01-06 02:00 in Taiwan.
  test('test_14 vector: 18:00 UTC is the next Taipei day', () => {
    expect(convertUtcTimeToTwTime(new Date(Date.UTC(2026, 0, 5, 18, 0, 0)))).toBe('2026-01-06');
  });

  test('the UTC day is kept before 16:00 UTC', () => {
    expect(convertUtcTimeToTwTime(new Date(Date.UTC(2026, 0, 5, 15, 59, 59)))).toBe('2026-01-05');
    expect(convertUtcTimeToTwTime(new Date(Date.UTC(2026, 0, 5, 16, 0, 0)))).toBe('2026-01-06');
  });
});

describe('reformatPhoneNumber', () => {
  // test_01: "+886 123 456 789" is sent as "0123456789".
  test('drops the country prefix and keeps the local number', () => {
    expect(reformatPhoneNumber('+886 123 456 789')).toBe('0123456789');
  });

  test('without a space the whole number follows the leading 0', () => {
    expect(reformatPhoneNumber('+886123456789')).toBe('0886123456789');
  });

  test('removes spaces, dashes and parentheses but keeps plus signs', () => {
    expect(reformatPhoneNumber('(555) 123 4567')).toBe('5551234567');
    expect(reformatPhoneNumber('123+456+789')).toBe('123+456+789');
  });
});

describe('floatRound (Odoo float_round HALF-UP)', () => {
  test('rounds at the requested precision with the epsilon tie-break', () => {
    expect(floatRound(2.675, 0.01)).toBe(2.68);
    expect(floatRound(1.005, 0.01)).toBe(1.01);
    expect(floatRound(123.456, 0.01)).toBe(123.46);
    expect(floatRound(-2.675, 0.01)).toBe(-2.68);
  });

  test('ties go away from zero', () => {
    expect(floatRound(0.5, 1)).toBe(1);
    expect(floatRound(-0.5, 1)).toBe(-1);
  });

  test('zero value or zero precision is zero', () => {
    expect(floatRound(0, 0.01)).toBe(0);
    expect(floatRound(12.34, 0)).toBe(0);
  });
});
