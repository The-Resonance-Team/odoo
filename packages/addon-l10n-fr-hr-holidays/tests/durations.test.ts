import { describe, expect, test } from 'bun:test';

import type { FrenchCompanyCalendar, FrenchDurationLeave, FrenchPublicHoliday } from '../index';
import { getFrenchLeaveDurations } from '../index';
import { weekAttendances } from './fixtures';

// Odoo 20 source: odoo-old/addons/l10n_fr_hr_holidays/models/hr_leave.py
//   _get_durations :105-192
// Odoo cases: addons/l10n_fr_hr_holidays/tests/test_french_leaves.py
//   test_end_of_week, test_holiday_in_week, test_last_day_half,
//   test_work_entry_type_half_day_different_working_hours.

const companyAttendances = weekAttendances([0, 1, 2, 3, 4]);
const employeeAttendances = weekAttendances([0, 1, 2]);

function company(overrides: Partial<FrenchCompanyCalendar> = {}): FrenchCompanyCalendar {
  return {
    id: 1n,
    calendarId: 10n,
    isFlexible: false,
    attendances: companyAttendances,
    ...overrides,
  };
}

function leave(overrides: Partial<FrenchDurationLeave> = {}): FrenchDurationLeave {
  return {
    id: 1n,
    companyId: 1n,
    dateFrom: new Date('2021-09-06T08:00:00Z'),
    dateTo: new Date('2021-09-12T17:00:00Z'),
    requestDateFrom: '2021-09-06',
    requestDateTo: '2021-09-08',
    requestDateFromPeriod: null,
    requestDateToPeriod: null,
    requestUnit: 'day',
    employeeCalendarId: 2n,
    employeeCalendarIsFlexible: false,
    employeeAttendances,
    dateToChanged: true,
    ...overrides,
  };
}

function hours(overrides: Partial<FrenchDurationLeave> = {}, standardHours = 24) {
  return getFrenchLeaveDurations({
    leaves: [leave(overrides)],
    companies: new Map([[1n, company()]]),
    publicHolidays: [],
    standardDurations: new Map([[1n, { days: 3, hours: standardHours }]]),
  }).get(1n);
}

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

function decemberHours(holidays: readonly FrenchPublicHoliday[]) {
  return getFrenchLeaveDurations({
    leaves: [
      leave({
        dateFrom: new Date('2024-12-23T08:00:00Z'),
        dateTo: new Date('2024-12-29T17:00:00Z'),
        requestDateFrom: '2024-12-23',
        requestDateTo: '2024-12-25',
      }),
    ],
    companies: new Map([[1n, company()]]),
    publicHolidays: holidays,
    standardDurations: new Map([[1n, { days: 3, hours: 24 }]]),
  }).get(1n);
}

describe('getFrenchLeaveDurations (_get_durations, :105-192)', () => {
  test('a week of leave counts the whole company block (test_end_of_week)', () => {
    // Employee Mon-Wed, company Mon-Fri: Mon-Wed becomes 5 legal days.
    expect(hours()).toEqual({ days: 5, hours: 24 });
  });

  test('a half day at the start counts half (test_last_day_half)', () => {
    // Friday PM, pushed to Tuesday: Fri 0.5 + Mon 1 + Tue 1.
    expect(
      hours(
        {
          dateFrom: new Date('2021-09-10T13:00:00Z'),
          dateTo: new Date('2021-09-14T17:00:00Z'),
          requestDateFrom: '2021-09-10',
          requestDateTo: '2021-09-10',
          requestDateFromPeriod: 'pm',
          requestDateToPeriod: 'pm',
          requestUnit: 'half_day',
          // The Odoo case's employee works Wednesday to Friday.
          employeeAttendances: weekAttendances([2, 3, 4]),
        },
        4,
      ),
    ).toEqual({ days: 2.5, hours: 4 });
  });

  test('a half day at the end counts half when date_to was not pushed (test_work_entry_type_half_day_different_working_hours)', () => {
    // Monday AM to Tuesday AM, date_to unchanged: Mon 1 + Tue 0.5.
    expect(
      hours(
        {
          dateFrom: new Date('2024-08-12T08:00:00Z'),
          dateTo: new Date('2024-08-13T12:00:00Z'),
          requestDateFrom: '2024-08-12',
          requestDateTo: '2024-08-13',
          requestDateFromPeriod: 'am',
          requestDateToPeriod: 'am',
          requestUnit: 'half_day',
          dateToChanged: false,
        },
        7,
      ),
    ).toEqual({ days: 1.5, hours: 7 });
  });

  test('a public holiday in the week is not counted (test_holiday_in_week)', () => {
    // Thursday 2024-12-26 is a holiday: Mon, Tue, Wed and Fri count.
    expect(decemberHours([holiday()])).toEqual({ days: 4, hours: 24 });
  });

  test('holidays of another company or calendar do not count', () => {
    expect(decemberHours([holiday({ companyId: 2n })])).toEqual({ days: 5, hours: 24 });
    expect(decemberHours([holiday({ calendarId: 11n })])).toEqual({ days: 5, hours: 24 });
  });

  test('a holiday on the company calendar counts', () => {
    expect(decemberHours([holiday({ calendarId: 10n })])).toEqual({ days: 4, hours: 24 });
  });

  test('leaves outside the French rules keep their standard duration', () => {
    const durations = getFrenchLeaveDurations({
      leaves: [],
      companies: new Map([[1n, company()]]),
      publicHolidays: [],
      standardDurations: new Map([[2n, { days: 2, hours: 16 }]]),
    });
    expect(durations.get(2n)).toEqual({ days: 2, hours: 16 });
  });

  test('a flexible company calendar does not extend the end', () => {
    // No attendance but flexible: every day works, Mon-Wed stays 3 days.
    const durations = getFrenchLeaveDurations({
      leaves: [
        leave({
          dateFrom: new Date('2021-09-06T08:00:00Z'),
          dateTo: new Date('2021-09-08T17:00:00Z'),
        }),
      ],
      companies: new Map([[1n, company({ isFlexible: true, attendances: [] })]]),
      publicHolidays: [],
      standardDurations: new Map([[1n, { days: 3, hours: 24 }]]),
    });
    expect(durations.get(1n)).toEqual({ days: 3, hours: 24 });
  });
});
