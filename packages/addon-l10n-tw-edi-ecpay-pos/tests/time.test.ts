import { describe, expect, test } from 'bun:test';

import {
  formatTaipeiDateTime,
  parseOdooDateTime,
  transferTime,
} from '@odoo/addon-l10n-tw-edi-ecpay-pos';

describe('ECPay time conversions', () => {
  test('transferTime reads Taipei wall time and writes UTC', () => {
    // Asia/Taipei is UTC+8 (no DST since 1979).
    expect(transferTime('2026-01-15 10:00:00')).toBe('2026-01-15 02:00:00');
    expect(transferTime('2026-01-01 05:00:00')).toBe('2025-12-31 21:00:00');
    expect(transferTime('2026-07-01 00:00:00')).toBe('2026-06-30 16:00:00');
    expect(transferTime('2026-12-31 23:59:59')).toBe('2026-12-31 15:59:59');
  });

  test('formatTaipeiDateTime reads a UTC instant and writes Taipei wall time', () => {
    expect(formatTaipeiDateTime(new Date(Date.UTC(2026, 0, 15, 2, 0, 0)))).toBe(
      '2026-01-15 10:00:00',
    );
    expect(formatTaipeiDateTime(new Date(Date.UTC(2025, 11, 31, 21, 0, 0)))).toBe(
      '2026-01-01 05:00:00',
    );
  });

  test('the two conversions are inverse on a whole second', () => {
    const taipei = '2026-09-10 18:30:45';
    const utc = transferTime(taipei);
    const [year, month, day] = utc.split(' ')[0]!.split('-').map(Number);
    const [hour, minute, second] = utc.split(' ')[1]!.split(':').map(Number);
    expect(
      formatTaipeiDateTime(new Date(Date.UTC(year!, month! - 1, day!, hour!, minute!, second!))),
    ).toBe(taipei);
  });

  test('parseOdooDateTime mirrors strptime', () => {
    expect(parseOdooDateTime('2026-1-5 1:2:3')).toEqual({
      year: 2026,
      month: 1,
      day: 5,
      hour: 1,
      minute: 2,
      second: 3,
    });
    expect(() => parseOdooDateTime('2026-02-30 10:00:00')).toThrow();
    expect(() => transferTime('bad')).toThrow();
  });
});
