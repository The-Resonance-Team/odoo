import { describe, expect, test } from 'bun:test';

import type { FrenchPublicHoliday } from '../index';
import { getPublicHolidayDays } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_fr_hr_holidays/models/hr_leave.py
//   _get_durations public holiday expansion :118-134
// Odoo case: test_french_leaves.test_holiday_in_week creates one global
// holiday on 2024-12-26 in the user timezone.

function holiday(overrides: Partial<FrenchPublicHoliday> = {}): FrenchPublicHoliday {
  return {
    dateFrom: new Date('2024-12-25T23:00:00Z'),
    dateTo: new Date('2024-12-26T22:59:59Z'),
    calendarId: null,
    companyId: 1n,
    writeUserTz: 'Europe/Paris',
    ...overrides,
  };
}

describe('getPublicHolidayDays (public holiday expansion, :118-134)', () => {
  test('the UTC bounds are read in the writer timezone', () => {
    // 23:00Z on the 25th is midnight on the 26th in Paris.
    expect([...getPublicHolidayDays([holiday()], 1n, 10n)]).toEqual(['2024-12-26']);
  });

  test('a holiday spanning days adds every day', () => {
    const days = getPublicHolidayDays(
      [
        holiday({
          dateFrom: new Date('2024-12-25T23:00:00Z'),
          dateTo: new Date('2024-12-26T23:00:00Z'),
        }),
      ],
      1n,
      10n,
    );
    expect([...days]).toEqual(['2024-12-26', '2024-12-27']);
  });

  test('a missing writer timezone reads as UTC', () => {
    expect([
      ...getPublicHolidayDays(
        [
          holiday({
            dateFrom: new Date('2024-12-26T00:00:00Z'),
            dateTo: new Date('2024-12-26T23:59:59Z'),
            writeUserTz: null,
          }),
        ],
        1n,
        10n,
      ),
    ]).toEqual(['2024-12-26']);
  });

  test('holidays of another company are ignored', () => {
    expect(getPublicHolidayDays([holiday({ companyId: 2n })], 1n, 10n).size).toBe(0);
    expect(getPublicHolidayDays([holiday({ companyId: null })], 1n, 10n).size).toBe(0);
  });

  test('a holiday of another calendar is ignored, without calendar matches any', () => {
    expect(getPublicHolidayDays([holiday({ calendarId: 11n })], 1n, 10n).size).toBe(0);
    expect(getPublicHolidayDays([holiday({ calendarId: 10n })], 1n, 10n).size).toBe(1);
    expect(getPublicHolidayDays([holiday({ calendarId: 11n })], 1n, null).size).toBe(0);
  });
});
