import { describe, expect, test } from 'bun:test';

import { checkOptionalHolidayRequestDates, type OptionalHolidayDateLeave } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_in_hr_holidays/models/hr_leave.py:46-77
//   _l10n_in_check_optional_holiday_request_dates
// Odoo cases: addons/l10n_in_hr_holidays/tests/test_optional_holiday.py
//   test_optional_holiday_valid_leave_request
//   test_optional_holiday_invalid_leave_request

function leave(overrides: Partial<OptionalHolidayDateLeave> = {}): OptionalHolidayDateLeave {
  return {
    id: 1n,
    displayName: 'Rahul: Indian Leave Type (2025-01-02)',
    limitedToOptionalDays: true,
    requestDateFrom: '2025-01-02',
    requestDateTo: '2025-01-02',
    ...overrides,
  };
}

describe('checkOptionalHolidayRequestDates (hr_leave.py:46-77)', () => {
  test('a leave on an optional holiday is valid', () => {
    const result = checkOptionalHolidayRequestDates({
      leaves: [leave()],
      optionalHolidayDates: ['2025-01-02'],
    });
    expect(result).toEqual({ invalidLeaveIds: [], invalidLeaveNames: [], message: null });
  });

  test('a leave outside the optional holidays is invalid', () => {
    const result = checkOptionalHolidayRequestDates({
      leaves: [leave({ requestDateFrom: '2025-01-03', requestDateTo: '2025-01-03' })],
      optionalHolidayDates: ['2025-01-02'],
    });
    expect(result.invalidLeaveIds).toEqual([1n]);
    expect(result.message).toBe(
      'The following leaves are not on Optional Holidays:\n - Rahul: Indian Leave Type (2025-01-02)',
    );
  });

  test('a multi-day leave needs every day covered', () => {
    const spanning = leave({ requestDateFrom: '2025-12-01', requestDateTo: '2025-12-03' });
    expect(
      checkOptionalHolidayRequestDates({
        leaves: [spanning],
        optionalHolidayDates: ['2025-12-01', '2025-12-02'],
      }).invalidLeaveIds,
    ).toEqual([1n]);
    expect(
      checkOptionalHolidayRequestDates({
        leaves: [spanning],
        optionalHolidayDates: ['2025-12-01', '2025-12-02', '2025-12-03'],
      }).message,
    ).toBeNull();
  });

  test('only leaves of types limited to optional days are checked', () => {
    const result = checkOptionalHolidayRequestDates({
      leaves: [leave({ limitedToOptionalDays: false, requestDateFrom: '2025-01-10' })],
      optionalHolidayDates: [],
    });
    expect(result.message).toBeNull();
  });

  test('every uncovered leave is listed', () => {
    const result = checkOptionalHolidayRequestDates({
      leaves: [
        leave({ id: 1n, displayName: 'A' }),
        leave({
          id: 2n,
          displayName: 'B',
          requestDateFrom: '2025-01-03',
          requestDateTo: '2025-01-03',
        }),
      ],
      optionalHolidayDates: ['2025-01-02'],
    });
    expect(result.invalidLeaveIds).toEqual([2n]);
    expect(result.message).toBe('The following leaves are not on Optional Holidays:\n - B');
  });

  test('leaves without request dates are skipped where Odoo would raise', () => {
    const result = checkOptionalHolidayRequestDates({
      leaves: [leave({ requestDateFrom: null })],
      optionalHolidayDates: ['2025-01-02'],
    });
    expect(result.message).toBeNull();
  });
});
