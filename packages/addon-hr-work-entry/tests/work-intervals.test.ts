import { describe, expect, test } from 'bun:test';
import {
  buildWorkIntervalsByCalendar,
  dummyIntervals,
  getScheduleCalendar,
  getWorkIntervals,
  startOfDay,
} from '@odoo/addon-hr-work-entry';
import type { VersionPeriod, WorkIntervalsByType } from '@odoo/addon-hr-work-entry';

import { dt, makeEmployee, makeRule, makeWorkIntervals } from './fixtures';

// Odoo 20 source: odoo-old/addons/hr_work_entry/models/hr_time_rule.py:429-530
// (pinned 67611077d3ee). The resource calendar ORM calls are providers here.

function versionPeriod(overrides: Partial<VersionPeriod> = {}): VersionPeriod {
  return {
    employeeId: 1,
    startDate: dt(9),
    stopDate: dt(9),
    versionId: 1,
    resourceCalendarId: 5,
    fullyFlexible: false,
    ...overrides,
  };
}

describe('get work intervals', () => {
  // _get_work_intervals (:444-530).
  test('schedule and public leaves are clipped to the version period', () => {
    const result = getWorkIntervals({
      employees: [makeEmployee({ id: 1, resourceId: 7 })],
      versionPeriodsByEmployee: new Map([[1, [versionPeriod()]]]),
      getCalendarIntervals: () => ({
        attendances: dummyIntervals([[dt(9, 8), dt(9, 18)]]),
        publicLeaves: dummyIntervals([[dt(9, 12), dt(9, 13)]]),
      }),
      getLeaveIntervals: () => new Map(),
    });
    expect([...result.schedule.get(1)!]).toEqual([[dt(9, 8), dt(9, 18), null]]);
    expect([...result.publicLeave.get(1)!]).toEqual([[dt(9, 12), dt(9, 13), null]]);
  });

  test('absence leaves are grouped by calendar and clipped per resource', () => {
    const leaveCalls: { calendarId: number; resourceIds: readonly number[] }[] = [];
    const result = getWorkIntervals({
      employees: [makeEmployee({ id: 1, resourceId: 7 })],
      versionPeriodsByEmployee: new Map([[1, [versionPeriod()]]]),
      getCalendarIntervals: () => ({
        attendances: dummyIntervals([]),
        publicLeaves: dummyIntervals([]),
      }),
      getLeaveIntervals: (calendarId, _start, _end, resourceIds) => {
        leaveCalls.push({ calendarId, resourceIds });
        return new Map([[7, dummyIntervals([[dt(9, 10), dt(9, 11)]])]]);
      },
    });
    expect(leaveCalls).toEqual([{ calendarId: 5, resourceIds: [7] }]);
    expect([...result.leave.get(1)!]).toEqual([[dt(9, 10), dt(9, 11), null]]);
  });

  test('a fully flexible version is marked and needs no schedule without a reference', () => {
    let calendarCalls = 0;
    const result = getWorkIntervals({
      employees: [makeEmployee({ id: 1 })],
      versionPeriodsByEmployee: new Map([[1, [versionPeriod({ fullyFlexible: true })]]]),
      getCalendarIntervals: () => {
        calendarCalls += 1;
        return { attendances: dummyIntervals([]), publicLeaves: dummyIntervals([]) };
      },
      getLeaveIntervals: () => new Map(),
    });
    expect([...result.fullyFlexible.get(1)!]).toEqual([
      [startOfDay(dt(9)), startOfDay(dt(10)), null],
    ]);
    expect(calendarCalls).toBe(0);
    expect(result.schedule.get(1)).toBeUndefined();
  });

  test('a reference calendar replaces the version calendar for the schedule', () => {
    const used: (number | null)[] = [];
    getWorkIntervals({
      employees: [makeEmployee({ id: 1 })],
      versionPeriodsByEmployee: new Map([[1, [versionPeriod()]]]),
      scheduleCalendarId: 9,
      getCalendarIntervals: (calendarId) => {
        used.push(calendarId);
        return { attendances: dummyIntervals([]), publicLeaves: dummyIntervals([]) };
      },
      getLeaveIntervals: () => new Map(),
    });
    expect(used).toEqual([9]);
  });
});

describe('work intervals by calendar', () => {
  // _build_work_intervals_by_calendar (:429-442).
  const empty: WorkIntervalsByType = makeWorkIntervals();

  test('one computation per baseline calendar', () => {
    const calls: (number | null | undefined)[] = [];
    const result = buildWorkIntervalsByCalendar({
      rules: [
        makeRule({ id: 1, calendarSource: 'employee' }),
        makeRule({ id: 2, calendarSource: 'employee' }),
        makeRule({ id: 3, calendarSource: 'reference', resourceCalendarId: 5 }),
        makeRule({ id: 4, calendarSource: 'reference', resourceCalendarId: 5 }),
      ],
      employees: [makeEmployee()],
      start: dt(8),
      end: dt(14),
      getScheduleCalendar: (rule) =>
        getScheduleCalendar({
          calendarSource: rule.calendarSource,
          resourceCalendarId: rule.resourceCalendarId ?? null,
          companyCalendarId: null,
          currentCompanyCalendarId: null,
        }),
      getWorkIntervals: (_employees, _start, _end, calendarId) => {
        calls.push(calendarId);
        return empty;
      },
    });
    expect(calls).toEqual([undefined, 5]);
    expect([...result.keys()]).toEqual([false, 5]);
    expect(result.get(false)).toBe(empty);
  });

  test('reference-only rules never use the false key', () => {
    const calls: (number | null | undefined)[] = [];
    const result = buildWorkIntervalsByCalendar({
      rules: [makeRule({ id: 1, calendarSource: 'reference', resourceCalendarId: 5 })],
      employees: [makeEmployee()],
      start: dt(8),
      end: dt(14),
      getScheduleCalendar: () => 5,
      getWorkIntervals: (_employees, _start, _end, calendarId) => {
        calls.push(calendarId);
        return empty;
      },
    });
    expect(calls).toEqual([5]);
    expect(result.has(false)).toBe(false);
  });
});
