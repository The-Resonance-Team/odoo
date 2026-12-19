import { describe, expect, test } from 'bun:test';

import { Intervals } from '@odoo/addon-resource';

import {
  combineWallDateAndTime,
  getEmployeesFromAttendees,
  getEmployeesFromAttendeesDomain,
  getSchedule,
} from '../index';
import type { AttendeeEmployee, CalendarPeriod, ScheduleInput } from '../index';

// Odoo 20 source: odoo-old/addons/hr_calendar/models/res_partner.py (pinned
// 67611077d3ee)
//   _get_employees_from_attendees :19-25
//   _get_schedule                :27-93

const TZ = 'Europe/Brussels';

const at = (date: string, hour = 0, minute = 0, second = 0, ms = 0): Date =>
  combineWallDateAndTime(date, { hour, minute, second, millisecond: ms }, TZ);

const intervals = (...pairs: [Date, Date][]): Intervals<Date, unknown> =>
  new Intervals<Date, unknown>(pairs.map(([start, stop]) => [start, stop, null] as const));

const period = (
  start: string,
  stop: string,
  calendarId: number | null,
  calendarFlexible = false,
): CalendarPeriod => ({ start, stop, calendarId, calendarFlexible });

const baseInput = (overrides: Partial<ScheduleInput>): ScheduleInput => ({
  employeesByPartner: new Map(),
  companyCalendarId: 99,
  calendarPeriodsByEmployee: new Map(),
  employeeTimeZone: () => TZ,
  resourceTimeZone: () => TZ,
  getWorkIntervals: () => new Map(),
  startPeriod: at('2023-12-04'),
  stopPeriod: at('2023-12-08', 23, 59, 59),
  ...overrides,
});

describe('getEmployeesFromAttendeesDomain (_get_employees_from_attendees, :20-24)', () => {
  test('the flat AND domain of the read_group', () => {
    expect(getEmployeesFromAttendeesDomain([1, 2], [10, 11])).toEqual([
      ['company_id', 'in', [1, 2]],
      ['work_contact_id', '!=', false],
      ['work_contact_id', 'in', [10, 11]],
    ]);
  });
});

describe('getEmployeesFromAttendees (:19-25)', () => {
  const employees: AttendeeEmployee[] = [
    { id: 1, workContactId: 10, companyId: 1 },
    { id: 2, workContactId: 10, companyId: 2 },
    { id: 3, workContactId: 11, companyId: 1 },
    { id: 4, workContactId: null, companyId: 1 },
    { id: 5, workContactId: 12, companyId: 1 },
  ];

  test('groups the employees of the allowed companies by work contact', () => {
    expect([...getEmployeesFromAttendees([10, 11, 12], [1], employees).entries()]).toEqual([
      [10, [1]],
      [11, [3]],
      [12, [5]],
    ]);
  });

  test('the same partner in another company is excluded', () => {
    expect([...getEmployeesFromAttendees([10], [2], employees).entries()]).toEqual([[10, [2]]]);
  });

  test('no partner or no company matches nothing', () => {
    expect(getEmployeesFromAttendees([], [1], employees).size).toBe(0);
    expect(getEmployeesFromAttendees([10, 11], [], employees).size).toBe(0);
  });
});

describe('getSchedule (_get_schedule, :27-93)', () => {
  test('no attendee employee gives no schedule and calls no calendar', () => {
    let called = false;
    const result = getSchedule(
      baseInput({
        getWorkIntervals: () => {
          called = true;
          return new Map();
        },
      }),
    );
    expect(result.size).toBe(0);
    expect(called).toBe(false);
  });

  test('a partner gets the work intervals of their employee, clipped to the period', () => {
    const work = intervals([at('2023-12-04', 8), at('2023-12-04', 12)]);
    const calls: {
      calendarId: number | null;
      start: Date;
      stop: Date;
      resources: [string, readonly number[]][];
    }[] = [];
    const result = getSchedule(
      baseInput({
        employeesByPartner: new Map([[10, [1]]]),
        calendarPeriodsByEmployee: new Map([
          [1, { resourceId: 100, periods: [period('2023-12-04', '2023-12-08', 5)] }],
        ]),
        getWorkIntervals: (calendarId, start, stop, resourcesPerTimeZone) => {
          calls.push({ calendarId, start, stop, resources: [...resourcesPerTimeZone.entries()] });
          return new Map([[100, work]]);
        },
      }),
    );
    expect([...result.keys()]).toEqual([10]);
    expect([...(result.get(10) ?? [])]).toEqual([...work]);
    expect(calls).toHaveLength(1);
    expect(calls[0].calendarId).toBe(5);
    expect(calls[0].start).toEqual(at('2023-12-04'));
    expect(calls[0].stop).toEqual(at('2023-12-08', 23, 59, 59));
    expect(calls[0].resources).toEqual([[TZ, [100]]]);
  });

  test('the work intervals are clipped to the version period', () => {
    const work = intervals([at('2023-12-04', 8), at('2023-12-08', 12)]);
    const result = getSchedule(
      baseInput({
        employeesByPartner: new Map([[10, [1]]]),
        calendarPeriodsByEmployee: new Map([
          [1, { resourceId: 100, periods: [period('2023-12-04', '2023-12-05', 5)] }],
        ]),
        getWorkIntervals: () => new Map([[100, work]]),
      }),
    );
    expect(
      [...(result.get(10) ?? [])].map(([start, stop]) => [start.toISOString(), stop.toISOString()]),
    ).toEqual([['2023-12-04T07:00:00.000Z', '2023-12-05T22:59:59.999Z']]);
  });

  test('a partner schedule is the union of their employees schedules', () => {
    const morning = intervals([at('2023-12-04', 8), at('2023-12-04', 12)]);
    const afternoon = intervals([at('2023-12-04', 13), at('2023-12-04', 16)]);
    const result = getSchedule(
      baseInput({
        employeesByPartner: new Map([[10, [1, 2]]]),
        calendarPeriodsByEmployee: new Map([
          [1, { resourceId: 100, periods: [period('2023-12-04', '2023-12-08', 5)] }],
          [2, { resourceId: 101, periods: [period('2023-12-04', '2023-12-08', 6)] }],
        ]),
        getWorkIntervals: (calendarId) =>
          calendarId === 5 ? new Map([[100, morning]]) : new Map([[101, afternoon]]),
      }),
    );
    expect([...(result.get(10) ?? [])]).toEqual([...morning, ...afternoon]);
  });

  test('a flexible calendar is replaced by the company calendar', () => {
    const calendarIds: (number | null)[] = [];
    getSchedule(
      baseInput({
        employeesByPartner: new Map([[10, [1]]]),
        calendarPeriodsByEmployee: new Map([
          [1, { resourceId: 100, periods: [period('2023-12-04', '2023-12-08', 5, true)] }],
        ]),
        getWorkIntervals: (calendarId) => {
          calendarIds.push(calendarId);
          return new Map([[100, intervals()]]);
        },
      }),
    );
    expect(calendarIds).toEqual([99]);
  });

  test('a merged calendar intersects every resource interval', () => {
    const resourceA = intervals([at('2023-12-04', 8), at('2023-12-04', 10)]);
    const resourceB = intervals([at('2023-12-04', 10), at('2023-12-04', 12)]);
    const result = getSchedule(
      baseInput({
        employeesByPartner: new Map([[10, [1]]]),
        calendarPeriodsByEmployee: new Map([
          [1, { resourceId: 100, periods: [period('2023-12-04', '2023-12-08', 5)] }],
        ]),
        getWorkIntervals: () =>
          new Map([
            [100, resourceA],
            [101, resourceB],
          ]),
      }),
    );
    expect(result.has(10)).toBe(true);
    expect([...(result.get(10) ?? [])]).toEqual([]);
  });

  test('merge=false keeps the interval of the employee resource only', () => {
    const resourceA = intervals([at('2023-12-04', 8), at('2023-12-04', 10)]);
    const resourceB = intervals([at('2023-12-04', 10), at('2023-12-04', 12)]);
    const result = getSchedule(
      baseInput({
        employeesByPartner: new Map([[10, [1]]]),
        calendarPeriodsByEmployee: new Map([
          [1, { resourceId: 100, periods: [period('2023-12-04', '2023-12-08', 5)] }],
        ]),
        merge: false,
        getWorkIntervals: () =>
          new Map<number | false, Intervals<Date, unknown>>([
            [100, resourceA],
            [101, resourceB],
            [false, intervals([at('2023-12-04', 8), at('2023-12-04', 12)])],
          ]),
      }),
    );
    expect([...(result.get(10) ?? [])]).toEqual([...resourceA]);
  });

  test('successive periods of one employee are united', () => {
    const work = intervals([at('2023-12-04', 8), at('2023-12-08', 12)]);
    const result = getSchedule(
      baseInput({
        employeesByPartner: new Map([[10, [1]]]),
        calendarPeriodsByEmployee: new Map([
          [
            1,
            {
              resourceId: 100,
              periods: [
                period('2023-12-04', '2023-12-05', 5),
                period('2023-12-06', '2023-12-08', 6),
              ],
            },
          ],
        ]),
        getWorkIntervals: () => new Map([[100, work]]),
      }),
    );
    expect(
      [...(result.get(10) ?? [])].map(([start, stop]) => [start.toISOString(), stop.toISOString()]),
    ).toEqual([
      ['2023-12-04T07:00:00.000Z', '2023-12-05T22:59:59.999Z'],
      ['2023-12-05T23:00:00.000Z', '2023-12-08T11:00:00.000Z'],
    ]);
  });

  test('a partner whose employee has no period is left out', () => {
    const result = getSchedule(
      baseInput({
        employeesByPartner: new Map([[10, [1]]]),
        getWorkIntervals: () =>
          new Map([[100, intervals([at('2023-12-04', 8), at('2023-12-04', 12)])]]),
      }),
    );
    expect(result.size).toBe(0);
  });
});
