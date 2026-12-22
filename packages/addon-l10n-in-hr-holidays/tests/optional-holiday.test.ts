import { describe, expect, test } from 'bun:test';

import {
  buildOptionalHolidayEvents,
  checkOptionalHolidayCompany,
  checkOptionalHolidayUnlink,
  filterOptionalHolidaysInRange,
  hasLinkedLeaveRequest,
  isLeaveRequestLinkedToOptionalHolidays,
  mergeSpecialDaysData,
  optionalHolidayDisplayName,
  optionalHolidayUnlinkLeaveDomain,
  type OptionalHoliday,
} from '../index';

// Odoo 20 source:
//   odoo-old/addons/l10n_in_hr_holidays/models/l10n_in_hr_leave_optional_holiday.py
//     default_get :14-17, _compute_display_name :24-30, _unlink_except :32-50
//   odoo-old/addons/l10n_in_hr_holidays/models/hr_employee.py:10-31
// Odoo cases: addons/l10n_in_hr_holidays/tests/test_optional_holiday.py

function holiday(overrides: Partial<OptionalHoliday> = {}): OptionalHoliday {
  return { id: 1n, name: 'optional holiday', date: '2025-01-02', companyId: 1n, ...overrides };
}

describe('optional holiday display name (_compute_display_name, :24-30)', () => {
  test('appends the ISO date in parentheses', () => {
    expect(optionalHolidayDisplayName(holiday())).toBe('optional holiday (2025-01-02)');
  });

  test('keeps the name alone without a date', () => {
    expect(optionalHolidayDisplayName(holiday({ date: null }))).toBe('optional holiday');
  });
});

describe('optional holiday company guard (default_get, :14-17)', () => {
  test('an Indian company is accepted', () => {
    expect(checkOptionalHolidayCompany('IN')).toBeNull();
  });

  test('another country raises the user error message', () => {
    expect(checkOptionalHolidayCompany('VN')).toBe(
      'You must be logged in an Indian company to use this feature',
    );
    expect(checkOptionalHolidayCompany(null)).toBe(
      'You must be logged in an Indian company to use this feature',
    );
  });
});

describe('optional holiday calendar data (hr_employee.py:10-31)', () => {
  const rows = [
    holiday({ id: 1n, name: 'Republic Day', date: '2025-01-26', companyId: 1n }),
    holiday({ id: 2n, name: 'Holi', date: '2025-03-14', companyId: 1n }),
    holiday({ id: 3n, name: 'Diwali', date: '2025-10-20', companyId: 2n }),
    holiday({ id: 4n, name: 'Old', date: '2024-12-31', companyId: 1n }),
  ];

  test('filters by date range and companies, newest first', () => {
    const result = filterOptionalHolidaysInRange(rows, {
      dateStart: '2025-01-01',
      dateEnd: '2025-12-31',
      companyIds: [1n],
    });
    expect(result.map((row) => row.id)).toEqual([2n, 1n]);
  });

  test('maps rows to all-day calendar events with negated ids', () => {
    expect(buildOptionalHolidayEvents([rows[0]])).toEqual([
      {
        id: -1n,
        title: 'Republic Day',
        isAllDay: true,
        start: '2025-01-26',
        startType: 'date',
        end: '2025-01-26',
        endType: 'date',
      },
    ]);
  });

  test('skips a holiday without a date where Odoo would raise', () => {
    expect(buildOptionalHolidayEvents([holiday({ date: null })])).toEqual([]);
  });

  test('merges into the special days payload', () => {
    const events = buildOptionalHolidayEvents([rows[0]]);
    expect(mergeSpecialDaysData({ mandatoryDays: ['x'] }, events)).toEqual({
      mandatoryDays: ['x'],
      optionalHolidays: events,
    });
  });
});

describe('optional holiday unlink guard (:32-50)', () => {
  test('domain: the type condition ANDed with one range per holiday', () => {
    const limited = ['work_entry_type_id.l10n_in_is_limited_to_optional_days', '=', true] as const;
    expect(optionalHolidayUnlinkLeaveDomain([])).toEqual([limited]);
    expect(optionalHolidayUnlinkLeaveDomain([holiday()])).toEqual([
      '&',
      '&',
      limited,
      ['request_date_from', '<=', '2025-01-02'],
      ['request_date_to', '>=', '2025-01-02'],
    ]);
    expect(
      optionalHolidayUnlinkLeaveDomain([holiday(), holiday({ id: 2n, date: '2025-01-05' })]),
    ).toEqual([
      '&',
      limited,
      '|',
      '&',
      ['request_date_from', '<=', '2025-01-02'],
      ['request_date_to', '>=', '2025-01-02'],
      '&',
      ['request_date_from', '<=', '2025-01-05'],
      ['request_date_to', '>=', '2025-01-05'],
    ]);
  });

  test('a leave request overlapping a holiday is linked', () => {
    const leave = {
      limitedToOptionalDays: true,
      requestDateFrom: '2025-01-01',
      requestDateTo: '2025-01-03',
    };
    expect(isLeaveRequestLinkedToOptionalHolidays(leave, [holiday()])).toBe(true);
    expect(
      isLeaveRequestLinkedToOptionalHolidays(
        { ...leave, requestDateFrom: '2025-01-03', requestDateTo: '2025-01-03' },
        [holiday()],
      ),
    ).toBe(false);
    expect(
      isLeaveRequestLinkedToOptionalHolidays({ ...leave, limitedToOptionalDays: false }, [
        holiday(),
      ]),
    ).toBe(false);
  });

  test('null request dates never match', () => {
    expect(
      isLeaveRequestLinkedToOptionalHolidays(
        { limitedToOptionalDays: true, requestDateFrom: null, requestDateTo: null },
        [holiday()],
      ),
    ).toBe(false);
  });

  test('the search result decides the message', () => {
    expect(hasLinkedLeaveRequest([], [holiday()])).toBe(false);
    expect(checkOptionalHolidayUnlink(false)).toBeNull();
    expect(checkOptionalHolidayUnlink(true)).toBe(
      'You cannot delete an Optional Holiday that is linked to a leave request.',
    );
  });
});
