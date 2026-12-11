import { describe, expect, test } from 'bun:test';

import { computeWorkTimePerDay, getResourceCalendarIds, mergeCalendarLeaveData } from '../index';
import type {
  CalendarLeave,
  CalendarLeaveData,
  CalendarLeaveRef,
  CalendarRef,
  LeaveGroup,
} from '../index';

// Odoo 20 source:
// odoo-old/addons/project_timesheet_holidays/models/resource_calendar_leaves.py:15-119.
// Odoo cases cited per describe from tests/test_timesheet_global_time_off.py and
// tests/test_timesheet_holidays.py.

const d = (value: string): Date => new Date(value);

const calendars: CalendarRef[] = [
  { id: 1n, companyId: 1n },
  { id: 2n, companyId: 2n },
  { id: 3n, companyId: null },
];

describe('getResourceCalendarIds (_get_resource_calendars, :15-23)', () => {
  // Odoo cases: test_timesheet_creation_multi_company,
  // test_timesheet_generation_on_public_holiday_creation_with_global_working_schedule.
  test('a calendar leave selects its calendar', () => {
    const leaves: CalendarLeaveRef[] = [{ id: 7n, calendarId: 2n, companyId: 2n }];
    expect(getResourceCalendarIds(leaves, calendars)).toEqual([2n]);
  });

  test('a company leave selects the calendars of its company and the company-less ones', () => {
    const leaves: CalendarLeaveRef[] = [{ id: 7n, calendarId: null, companyId: 1n }];
    expect(getResourceCalendarIds(leaves, calendars)).toEqual([1n, 3n]);
  });

  test('a company-less leave only selects company-less calendars', () => {
    const leaves: CalendarLeaveRef[] = [{ id: 7n, calendarId: null, companyId: null }];
    expect(getResourceCalendarIds(leaves, calendars)).toEqual([3n]);
  });

  test('the recordset union keeps first-seen order and does not duplicate', () => {
    const leaves: CalendarLeaveRef[] = [
      { id: 7n, calendarId: 1n, companyId: 1n },
      { id: 8n, calendarId: null, companyId: 1n },
    ];
    expect(getResourceCalendarIds(leaves, calendars)).toEqual([1n, 3n]);
  });

  test('no company-wide leave performs no calendar search', () => {
    const leaves: CalendarLeaveRef[] = [{ id: 7n, calendarId: 2n, companyId: 2n }];
    expect(getResourceCalendarIds(leaves, calendars)).toEqual([2n]);
    expect(getResourceCalendarIds([], calendars)).toEqual([]);
  });
});

describe('mergeCalendarLeaveData (_work_time_per_day merge, :45-91)', () => {
  // Odoo cases: test_timesheet_creation_multi_company,
  // test_timesheet_creation_for_global_time_off_in_differant_company.
  const leave = (id: bigint, from: string, to: string): CalendarLeave => ({
    id,
    dateFrom: d(from),
    dateTo: d(to),
  });
  const calendarGroup = (calendarId: bigint, leaves: CalendarLeave[]): LeaveGroup => ({
    calendarId,
    leaves,
    resourceIds: [5n],
  });
  const companyGroup = (companyId: bigint | null, leaves: CalendarLeave[]): LeaveGroup => ({
    companyId,
    leaves,
    resourceIds: [6n],
  });

  test('company-wide leaves extend the leaves, resources and window of the same company', () => {
    const merged = mergeCalendarLeaveData({
      calendarGroups: [
        calendarGroup(1n, [leave(10n, '2021-01-04T07:00:00Z', '2021-01-04T12:00:00Z')]),
      ],
      companyGroups: [
        companyGroup(1n, [leave(11n, '2021-01-05T07:00:00Z', '2021-01-05T18:00:00Z')]),
      ],
      calendars: [{ id: 1n, companyId: 1n }],
    });
    expect(merged).toHaveLength(1);
    expect(merged[0].leaves.map((entry) => entry.id)).toEqual([11n, 10n]);
    expect(merged[0].resourceIds).toEqual([6n, 5n]);
    expect(merged[0].dateFrom).toEqual(d('2021-01-04T07:00:00Z'));
    expect(merged[0].dateTo).toEqual(d('2021-01-05T18:00:00Z'));
  });

  test('a calendar with a company ignores another company global leave', () => {
    const merged = mergeCalendarLeaveData({
      calendarGroups: [
        calendarGroup(1n, [leave(10n, '2021-01-04T07:00:00Z', '2021-01-04T12:00:00Z')]),
      ],
      companyGroups: [
        companyGroup(2n, [leave(11n, '2021-01-05T07:00:00Z', '2021-01-05T18:00:00Z')]),
      ],
      calendars: [{ id: 1n, companyId: 1n }],
    });
    expect(merged[0].leaves.map((entry) => entry.id)).toEqual([10n]);
  });

  test('a company-less calendar accepts every company global leave', () => {
    const merged = mergeCalendarLeaveData({
      calendarGroups: [],
      companyGroups: [
        companyGroup(2n, [leave(11n, '2021-01-05T07:00:00Z', '2021-01-05T18:00:00Z')]),
      ],
      calendars: [{ id: 3n, companyId: null }],
    });
    expect(merged[0].calendarId).toBe(3n);
    expect(merged[0].leaves.map((entry) => entry.id)).toEqual([11n]);
  });

  test('a company-less global leave only reaches company-less calendars', () => {
    const merged = mergeCalendarLeaveData({
      calendarGroups: [],
      companyGroups: [
        companyGroup(null, [leave(11n, '2021-01-05T07:00:00Z', '2021-01-05T18:00:00Z')]),
      ],
      calendars: [
        { id: 1n, companyId: 1n },
        { id: 3n, companyId: null },
      ],
    });
    expect(merged.map((entry) => entry.calendarId)).toEqual([3n]);
  });
});

describe('computeWorkTimePerDay (_work_time_per_day intersection, :93-119)', () => {
  // Odoo cases: test_no_timesheet_on_off_days,
  // test_holiday_with_calendar_timezone,
  // test_public_holiday_timesheet_date_flexible_employee_timezone.
  const data = (
    leaves: CalendarLeave[],
    resourceIds: bigint[] = [],
    calendarId = 1n,
  ): CalendarLeaveData => ({
    calendarId,
    companyId: 1n,
    leaves,
    resourceIds,
    dateFrom: leaves[0].dateFrom,
    dateTo: leaves[0].dateTo,
  });
  const leave = (id: bigint, from: string, to: string): CalendarLeave => ({
    id,
    dateFrom: d(from),
    dateTo: d(to),
  });
  test('work intervals are clipped to the leave and summed per day', () => {
    const result = computeWorkTimePerDay({
      calendarData: [data([leave(10n, '2021-01-04T10:00:00Z', '2021-01-04T14:00:00Z')])],
      workIntervals: () => [
        { start: d('2021-01-04T08:00:00Z'), stop: d('2021-01-04T12:00:00Z') },
        { start: d('2021-01-04T13:00:00Z'), stop: d('2021-01-04T17:00:00Z') },
      ],
    });
    expect(result.get(1n)?.get(10n)?.get(null)).toEqual([['2021-01-04', 3]]);
  });

  test('touching intervals do not overlap', () => {
    const result = computeWorkTimePerDay({
      calendarData: [data([leave(10n, '2021-01-04T12:00:00Z', '2021-01-04T13:00:00Z')])],
      workIntervals: () => [
        { start: d('2021-01-04T08:00:00Z'), stop: d('2021-01-04T12:00:00Z') },
        { start: d('2021-01-04T13:00:00Z'), stop: d('2021-01-04T17:00:00Z') },
      ],
    });
    expect(result.get(1n)?.get(10n)?.get(null)).toEqual([]);
  });

  test('the False resource is the null key when the calendar has no resources', () => {
    const result = computeWorkTimePerDay({
      calendarData: [data([leave(10n, '2021-01-04T08:00:00Z', '2021-01-04T10:00:00Z')])],
      workIntervals: () => [{ start: d('2021-01-04T08:00:00Z'), stop: d('2021-01-04T12:00:00Z') }],
    });
    expect([...(result.get(1n)?.get(10n)?.keys() ?? [])]).toEqual([null]);
  });

  test('each resource of the calendar gets its own work hours', () => {
    const result = computeWorkTimePerDay({
      calendarData: [data([leave(10n, '2021-01-04T08:00:00Z', '2021-01-04T12:00:00Z')], [5n, 6n])],
      workIntervals: (_calendar, resourceId) => [
        {
          start: d('2021-01-04T08:00:00Z'),
          stop: resourceId === 5n ? d('2021-01-04T10:00:00Z') : d('2021-01-04T12:00:00Z'),
        },
      ],
    });
    expect(result.get(1n)?.get(10n)?.get(5n)).toEqual([['2021-01-04', 2]]);
    expect(result.get(1n)?.get(10n)?.get(6n)).toEqual([['2021-01-04', 4]]);
  });

  test('the day key follows the interval timezone, not blindly UTC', () => {
    // A holiday from 23:45 UTC on the 10th to 10:00 UTC on the 11th is the
    // 11th in Tokyo; Odoo keys the hours by the interval's timezone.
    const tokyoDay = (instant: Date): string =>
      new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo' }).format(instant);
    const result = computeWorkTimePerDay({
      calendarData: [data([leave(10n, '2021-01-10T23:45:00Z', '2021-01-11T10:00:00Z')])],
      workIntervals: () => [{ start: d('2021-01-10T23:45:00Z'), stop: d('2021-01-11T00:30:00Z') }],
      dayOf: (instant) => tokyoDay(instant),
    });
    expect(result.get(1n)?.get(10n)?.get(null)).toEqual([['2021-01-11', 0.75]]);
  });

  test('the entries are sorted by day', () => {
    const result = computeWorkTimePerDay({
      calendarData: [data([leave(10n, '2021-01-04T08:00:00Z', '2021-01-05T12:00:00Z')])],
      workIntervals: () => [
        { start: d('2021-01-05T08:00:00Z'), stop: d('2021-01-05T10:00:00Z') },
        { start: d('2021-01-04T08:00:00Z'), stop: d('2021-01-04T09:00:00Z') },
      ],
    });
    expect(result.get(1n)?.get(10n)?.get(null)).toEqual([
      ['2021-01-04', 1],
      ['2021-01-05', 2],
    ]);
  });
});
