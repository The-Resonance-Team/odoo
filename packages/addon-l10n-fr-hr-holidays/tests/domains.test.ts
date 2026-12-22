import { describe, expect, test } from 'bun:test';

import { frenchPublicHolidayDomain, frenchWorkEntryLeaveDomain } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_fr_hr_holidays/models/hr_leave.py:119-123
// and models/hr_version.py:23-29.

describe('frenchPublicHolidayDomain (_get_durations search, hr_leave.py:119-123)', () => {
  test('global holidays of the leaves companies or without company, one day around the span', () => {
    expect(
      frenchPublicHolidayDomain([
        {
          companyId: 1n,
          dateFrom: new Date('2024-06-03T08:00:00Z'),
          dateTo: new Date('2024-06-07T17:00:00Z'),
        },
        {
          companyId: 2n,
          dateFrom: new Date('2024-06-10T08:00:00Z'),
          dateTo: new Date('2024-06-12T17:00:00Z'),
        },
        {
          companyId: 1n,
          dateFrom: new Date('2024-06-05T08:00:00Z'),
          dateTo: new Date('2024-06-05T17:00:00Z'),
        },
      ]),
    ).toEqual({
      resourceId: null,
      companyIdIn: [1n, 2n, null],
      dateFromBefore: new Date('2024-06-13T17:00:00Z'),
      dateToAfter: new Date('2024-06-02T08:00:00Z'),
    });
  });

  test('no leave, no search', () => {
    expect(frenchPublicHolidayDomain([])).toBeNull();
  });
});

describe('frenchWorkEntryLeaveDomain (hr_version.py:23-29)', () => {
  test('validated leaves of the employees, overlapping the range, with a pushed end', () => {
    expect(
      frenchWorkEntryLeaveDomain({
        employeeIds: [4n, 5n],
        rangeStart: new Date('2021-09-06T00:00:00Z'),
        rangeEnd: new Date('2021-09-10T23:59:59Z'),
      }),
    ).toEqual({
      employeeIdIn: [4n, 5n],
      state: 'validate',
      dateFromBefore: new Date('2021-09-10T23:59:59Z'),
      dateToAfter: new Date('2021-09-06T00:00:00Z'),
      dateToChanged: true,
    });
  });
});
