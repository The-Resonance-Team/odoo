import { describe, expect, test } from 'bun:test';

import { computeAttendanceIds, computeGlobalLeaveValues } from '../index';

// Odoo 20 source: odoo-old/addons/resource/models/resource_calendar.py
// (pinned 67611077d3ee): _compute_attendance_ids :210-215 with
// _get_default_attendance_ids :875-887, _compute_global_leave_ids :217-222
// with _copy_leave_vals (resource_calendar_leaves.py:78-86). The hours check is
// in calendar-hours.test.ts (base slice).

const date = (year: number, month: number, day: number): Date =>
  new Date(Date.UTC(year, month - 1, day));

describe('computeAttendanceIds (_compute_attendance_ids, :210-215)', () => {
  const companyCalendar = {
    calendarType: 'fixed',
    attendances: [
      {
        date: null,
        dayofweek: '0',
        dayPeriod: 'full_day',
        durationHours: 8,
        hourFrom: 8,
        hourTo: 16,
        sequence: 10,
      },
    ],
  };

  test('a new fixed calendar copies the company calendar lines', () => {
    // _get_default_attendance_ids (:875-887): the _to_dict of the company lines.
    expect(
      computeAttendanceIds({
        isNew: true,
        companyChanged: false,
        calendarType: 'fixed',
        hasAttendances: false,
        companyCalendar,
      }),
    ).toEqual(companyCalendar.attendances);
  });

  test('a new fixed calendar without a company calendar gets five 8 hour days', () => {
    // :884-887: Monday to Friday, duration based (hour_from = hour_to = 0).
    expect(
      computeAttendanceIds({
        isNew: true,
        companyChanged: false,
        calendarType: 'fixed',
        hasAttendances: false,
      }),
    ).toEqual([
      { dayofweek: '0', durationHours: 8, hourFrom: 0, hourTo: 0 },
      { dayofweek: '1', durationHours: 8, hourFrom: 0, hourTo: 0 },
      { dayofweek: '2', durationHours: 8, hourFrom: 0, hourTo: 0 },
      { dayofweek: '3', durationHours: 8, hourFrom: 0, hourTo: 0 },
      { dayofweek: '4', durationHours: 8, hourFrom: 0, hourTo: 0 },
    ]);
  });

  test('an unchanged calendar with attendances keeps them', () => {
    // :213: only a new/changed calendar without lines is filled.
    expect(
      computeAttendanceIds({
        isNew: false,
        companyChanged: false,
        calendarType: 'fixed',
        hasAttendances: true,
        companyCalendar,
      }),
    ).toBeNull();
  });

  test('a company change refills an empty fixed calendar', () => {
    expect(
      computeAttendanceIds({
        isNew: false,
        companyChanged: true,
        calendarType: 'fixed',
        hasAttendances: false,
        companyCalendar,
      }),
    ).toEqual(companyCalendar.attendances);
  });

  test('a non-fixed calendar is left alone', () => {
    expect(
      computeAttendanceIds({
        isNew: true,
        companyChanged: false,
        calendarType: 'variable',
        hasAttendances: false,
        companyCalendar,
      }),
    ).toBeNull();
  });
});

describe('computeGlobalLeaveValues (_compute_global_leave_ids, :217-222)', () => {
  const leave = {
    name: 'Public holiday',
    dateFrom: date(2025, 1, 1),
    dateTo: date(2025, 1, 2),
    countAs: 'absence',
  };

  test('a new calendar copies the company calendar global leaves', () => {
    // _copy_leave_vals (resource_calendar_leaves.py:78-86) copies name,
    // date_from, date_to and count_as.
    expect(
      computeGlobalLeaveValues({
        isNew: true,
        originCompanyId: null,
        companyId: 1n,
        companyCalendarGlobalLeaves: [leave],
      }),
    ).toEqual([leave]);
  });

  test('a company change copies the new company leaves', () => {
    expect(
      computeGlobalLeaveValues({
        isNew: false,
        originCompanyId: 1n,
        companyId: 2n,
        companyCalendarGlobalLeaves: [leave],
      }),
    ).toEqual([leave]);
  });

  test('an unchanged company leaves the field unchanged', () => {
    expect(
      computeGlobalLeaveValues({
        isNew: false,
        originCompanyId: 1n,
        companyId: 1n,
        companyCalendarGlobalLeaves: [leave],
      }),
    ).toBeNull();
  });

  test('no company clears the global leaves', () => {
    // :219-221 starts from (5, 0, 0), so an empty source still clears.
    expect(
      computeGlobalLeaveValues({
        isNew: true,
        originCompanyId: null,
        companyId: null,
        companyCalendarGlobalLeaves: [leave],
      }),
    ).toEqual([]);
  });
});
