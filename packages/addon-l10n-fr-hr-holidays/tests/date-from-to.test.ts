import { describe, expect, test } from 'bun:test';

import type { FrenchDateFromToComputeInput, FrenchDateFromToInput } from '../index';
import { computeFrenchDateFromTo, FrenchLeaveError, getFrDateFromTo } from '../index';
import { attendance, weekAttendances } from './fixtures';

// Odoo 20 source: odoo-old/addons/l10n_fr_hr_holidays/models/hr_leave.py
//   _get_fr_date_from_to :30-88, _compute_date_from_to :90-103.
// Odoo cases: addons/l10n_fr_hr_holidays/tests/test_french_leaves.py
//   test_end_of_week, test_start_of_week, test_last_day_half,
//   test_work_entry_type_half_day_different_working_hours,
//   test_leave_on_non_working_day.

function request(overrides: Partial<FrenchDateFromToInput> = {}): FrenchDateFromToInput {
  const company = weekAttendances([0, 1, 2, 3, 4]);
  const employee = weekAttendances([0, 1, 2]);
  return {
    dateFrom: new Date('2021-09-06T08:00:00Z'),
    dateTo: new Date('2021-09-08T17:00:00Z'),
    requestUnit: 'day',
    requestDateFromPeriod: null,
    requestDateToPeriod: null,
    calendarAttendances: [...company, ...employee],
    employeeAttendances: employee,
    tz: 'UTC',
    ...overrides,
  };
}

describe('getFrDateFromTo (_get_fr_date_from_to, :30-88)', () => {
  test('end of week: the end is pushed to the end of the company block (test_end_of_week)', () => {
    // Employee Mon-Wed, company Mon-Fri, leave Mon-Wed -> date_to is Sunday.
    const result = getFrDateFromTo(request());
    expect(result.dateFrom).toEqual(new Date('2021-09-06T08:00:00Z'));
    expect(result.dateTo).toEqual(new Date('2021-09-12T17:00:00Z'));
  });

  test('start of week: the start is not before the first employee work day (test_start_of_week)', () => {
    // Employee Wed-Fri, company Mon-Fri, leave Wed-Fri -> next employee day is Wednesday.
    const result = getFrDateFromTo(
      request({
        dateFrom: new Date('2021-09-08T08:00:00Z'),
        dateTo: new Date('2021-09-10T17:00:00Z'),
        employeeAttendances: weekAttendances([2, 3, 4]),
      }),
    );
    expect(result.dateFrom).toEqual(new Date('2021-09-08T08:00:00Z'));
    expect(result.dateTo).toEqual(new Date('2021-09-14T17:00:00Z'));
  });

  test('a half day ending in the morning is not pushed when the employee works the afternoon (test_last_day_half)', () => {
    const employee = weekAttendances([2, 3, 4]);
    const am = getFrDateFromTo(
      request({
        dateFrom: new Date('2021-09-10T08:00:00Z'),
        dateTo: new Date('2021-09-10T12:00:00Z'),
        requestUnit: 'half_day',
        requestDateFromPeriod: 'am',
        requestDateToPeriod: 'am',
        employeeAttendances: employee,
      }),
    );
    expect(am.dateFrom).toEqual(new Date('2021-09-10T08:00:00Z'));
    expect(am.dateTo).toEqual(new Date('2021-09-10T12:00:00Z'));
  });

  test('a half day ending in the afternoon is pushed (test_last_day_half)', () => {
    const employee = weekAttendances([2, 3, 4]);
    const pm = getFrDateFromTo(
      request({
        dateFrom: new Date('2021-09-10T13:00:00Z'),
        dateTo: new Date('2021-09-10T17:00:00Z'),
        requestUnit: 'half_day',
        requestDateFromPeriod: 'pm',
        requestDateToPeriod: 'pm',
        employeeAttendances: employee,
      }),
    );
    expect(pm.dateFrom).toEqual(new Date('2021-09-10T13:00:00Z'));
    // Fri 17:00 -> next employee work day is Wednesday, so the end is Tuesday.
    expect(pm.dateTo).toEqual(new Date('2021-09-14T17:00:00Z'));
  });

  test('a one-day leave on a non-working day keeps its dates (test_leave_on_non_working_day)', () => {
    // Saturday 2021-09-11, employee Mon-Fri.
    const result = getFrDateFromTo(
      request({
        dateFrom: new Date('2021-09-11T08:00:00Z'),
        dateTo: new Date('2021-09-11T17:00:00Z'),
        employeeAttendances: weekAttendances([0, 1, 2, 3, 4]),
      }),
    );
    expect(result.dateFrom).toEqual(new Date('2021-09-11T08:00:00Z'));
    expect(result.dateTo).toEqual(new Date('2021-09-11T17:00:00Z'));
  });

  test('the hour bounds are stamped in the employee timezone (_to_utc, :2850-2860)', () => {
    // 8:00 and 17:00 in Paris on 2030-09-02 are 06:00Z and 15:00Z.
    const result = getFrDateFromTo(
      request({
        dateFrom: new Date('2030-09-02T06:00:00Z'),
        dateTo: new Date('2030-09-02T15:00:00Z'),
        employeeAttendances: weekAttendances([0, 1, 2, 3, 4]),
        tz: 'Europe/Paris',
      }),
    );
    expect(result.dateFrom).toEqual(new Date('2030-09-02T06:00:00Z'));
    expect(result.dateTo).toEqual(new Date('2030-09-02T15:00:00Z'));
  });

  test('a recurring attendance is matched on its occurrences', () => {
    // Mondays every other week from 2021-09-06: the next work Monday is 09-20.
    const employee = [
      attendance({
        date: '2021-09-06',
        dayofweek: '0',
        recurrency: true,
        recurrencyType: 'weeks',
        recurrencyInterval: 2,
        recurrencyUntil: '9999-12-31',
        hourFrom: 8,
        hourTo: 17,
      }),
    ];
    const result = getFrDateFromTo(
      request({
        dateFrom: new Date('2021-09-06T08:00:00Z'),
        dateTo: new Date('2021-09-06T17:00:00Z'),
        employeeAttendances: employee,
      }),
    );
    expect(result.dateTo).toEqual(new Date('2021-09-19T17:00:00Z'));
  });

  test('a calendar without attendance raises UserError (FrenchLeaveError)', () => {
    expect(() => getFrDateFromTo(request({ employeeAttendances: [] }))).toThrow(FrenchLeaveError);
    expect(() => getFrDateFromTo(request({ employeeAttendances: [] }))).toThrow(
      "An employee can't take paid time off in a period without any work hours.",
    );
  });
});

describe('computeFrenchDateFromTo (_compute_date_from_to override, :90-103)', () => {
  const base = request();

  function compute(overrides: Partial<FrenchDateFromToComputeInput> = {}) {
    return computeFrenchDateFromTo({
      ...base,
      hasEmployee: true,
      companyCountryCode: 'FR',
      employeeCalendarIsFlexible: false,
      employeeCalendarId: 2n,
      companyCalendarId: 1n,
      workEntryTypeId: 7n,
      referenceWorkEntryTypeId: 7n,
      ...overrides,
    });
  }

  test('the flag records a pushed end', () => {
    const result = compute();
    expect(result.dateToChanged).toBe(true);
    expect(result.dateTo).toEqual(new Date('2021-09-12T17:00:00Z'));
  });

  test('the flag is false when the end does not move', () => {
    const result = compute({
      dateFrom: new Date('2021-09-06T08:00:00Z'),
      dateTo: new Date('2021-09-06T17:00:00Z'),
      employeeAttendances: weekAttendances([0, 1, 2, 3, 4]),
    });
    expect(result.dateToChanged).toBe(false);
    expect(result.dateTo).toEqual(new Date('2021-09-06T17:00:00Z'));
  });

  test('the base dates are kept when the French rules do not apply', () => {
    const result = compute({ companyCountryCode: 'BE' });
    expect(result).toEqual({
      dateFrom: base.dateFrom,
      dateTo: base.dateTo,
      dateToChanged: false,
    });
  });

  test('the skip context keeps the base dates', () => {
    expect(compute({ skip: true }).dateToChanged).toBe(false);
  });
});
