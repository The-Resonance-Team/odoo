import { describe, expect, test } from 'bun:test';

import { Intervals } from '@odoo/addon-resource';

import {
  checkAttendanceWorkEntryTypeId,
  computeAttendanceAllowedWorkEntryTypeIds,
  computeAttendanceDisplayName,
  computeLeaveAllowedWorkEntryTypeIds,
  computeLeaveWorkEntryTypeIds,
  copyLeaveVals,
  formatDuration,
  getReferenceHoursPerDay,
  isWorkPeriod,
  removeAbsenceIntervals,
  type CalendarAttendance,
} from '../index';

// Odoo 20 sources (pinned 67611077d3ee):
//   resource_calendar.py:23-36 (_get_reference_hours_per_day), :38-68 (_work_intervals_batch)
//   resource_calendar_attendance.py:21-31, :33-53, :58-67, :69-78
//   resource_calendar_leaves.py:18-34, :36-47, :49-52
//   format_duration: odoo/tools/misc.py:1627-1638

const BELGIUM = 21n;
const USA = 233n;

describe('getReferenceHoursPerDay (_get_reference_hours_per_day, resource_calendar.py:23-36)', () => {
  const working: CalendarAttendance = { hourFrom: 8, hourTo: 12, durationHours: 4 };
  const absence: CalendarAttendance = {
    hourFrom: 13,
    hourTo: 17,
    durationHours: 4,
    workEntryType: { id: 1n, countAs: 'absence' },
  };

  test('without an absence the average day is returned unchanged', () => {
    expect(getReferenceHoursPerDay(8, [working])).toBe(8);
  });

  test('a day with an absence spans every attendance of the day', () => {
    expect(getReferenceHoursPerDay(8, [working, absence])).toBe(8);
    expect(getReferenceHoursPerDay(6, [working, absence])).toBe(8);
  });

  test('the average day stays a minimum', () => {
    expect(getReferenceHoursPerDay(10, [absence])).toBe(10);
  });
});

describe('removeAbsenceIntervals (_work_intervals_batch, resource_calendar.py:38-68)', () => {
  const at = (hour: number) => new Date(Date.UTC(2026, 0, 5, hour));
  const work = new Intervals<Date, unknown>([
    [at(8), at(12), 'work'],
    [at(13), at(17), 'work'],
  ]);
  const absenceInterval = new Intervals<Date, CalendarAttendance>([
    [at(13), at(17), { hourFrom: 13, hourTo: 17, durationHours: 4 }],
  ]);

  test('absence attendances are removed like leaves', () => {
    expect([...removeAbsenceIntervals(work, absenceInterval, true)]).toEqual([
      [at(8), at(12), 'work'],
    ]);
  });

  test('nothing is removed without compute_leaves', () => {
    expect([...removeAbsenceIntervals(work, absenceInterval, false)]).toEqual([...work]);
  });
});

describe('computeAttendanceAllowedWorkEntryTypeIds (resource_calendar_attendance.py:21-31)', () => {
  const typesByCountry = new Map<bigint | null, readonly bigint[]>([
    [null, [1n]],
    [BELGIUM, [2n, 3n]],
    [USA, [4n]],
  ]);

  test("the types of the company's country", () => {
    expect(
      computeAttendanceAllowedWorkEntryTypeIds({ companyCountryId: BELGIUM, typesByCountry }),
    ).toEqual([2n, 3n]);
  });

  test('a country without types gets the generic ones', () => {
    expect(
      computeAttendanceAllowedWorkEntryTypeIds({ companyCountryId: 5n, typesByCountry }),
    ).toEqual([1n]);
  });

  test('no company country gets the generic ones', () => {
    expect(
      computeAttendanceAllowedWorkEntryTypeIds({ companyCountryId: null, typesByCountry }),
    ).toEqual([1n]);
  });
});

describe('formatDuration (odoo/tools/misc.py:1627-1638)', () => {
  test('full and half hours', () => {
    expect(formatDuration(1.5)).toBe('01:30');
    expect(formatDuration(8)).toBe('08:00');
  });

  test('minutes round half to even', () => {
    expect(formatDuration(2.5 / 60)).toBe('00:02'); // 2.5 minutes -> 2
    expect(formatDuration(3.5 / 60)).toBe('00:04'); // 3.5 minutes -> 4
  });

  test('a rounded 60 minutes carries into the hour', () => {
    expect(formatDuration(16.9959)).toBe('17:00');
  });

  test('negative durations keep the sign', () => {
    expect(formatDuration(-1.5)).toBe('-01:30');
  });
});

describe('computeAttendanceDisplayName (resource_calendar_attendance.py:33-52)', () => {
  const formatHour = (hour: number) => {
    const h = String(Math.floor(hour)).padStart(2, '0');
    const m = String(Math.round((hour % 1) * 60)).padStart(2, '0');
    return `${h}:${m}`;
  };

  test('a duration-based attendance shows the duration and the type', () => {
    expect(
      computeAttendanceDisplayName({
        workEntryType: { id: 1n, displayCode: 'HW' },
        durationHours: 8,
        durationBased: true,
        hourFrom: 8,
        hourTo: 16,
        defaultDisplayName: 'A',
        formatHour,
      }),
    ).toBe('08:00 hours HW');
  });

  test('a fixed attendance shows the hour range, duration and type', () => {
    expect(
      computeAttendanceDisplayName({
        workEntryType: { id: 1n, displayCode: 'HW' },
        durationHours: 8,
        hourFrom: 8,
        hourTo: 16,
        defaultDisplayName: 'A',
        formatHour,
      }),
    ).toBe('08:00 - 16:00 (08:00) HW');
  });

  test('the type name replaces a missing display code', () => {
    expect(
      computeAttendanceDisplayName({
        workEntryType: { id: 1n, displayName: 'Home Working' },
        durationHours: 4,
        durationBased: true,
        hourFrom: 8,
        hourTo: 12,
        defaultDisplayName: 'A',
        formatHour,
      }),
    ).toBe('04:00 hours Home Working');
  });

  // Odoo test_attendance_display_name_mixed_time_types: an untyped attendance
  // keeps its default name ("A").
  test('an attendance without a type keeps the default name', () => {
    expect(
      computeAttendanceDisplayName({
        workEntryType: null,
        durationHours: 4,
        durationBased: true,
        hourFrom: 8,
        hourTo: 12,
        defaultDisplayName: 'A',
        formatHour,
      }),
    ).toBe('A');
  });
});

describe('checkAttendanceWorkEntryTypeId (_check_work_entry_type_id, :58-67)', () => {
  test('a company-less schedule cannot carry a country on its types', () => {
    expect(
      checkAttendanceWorkEntryTypeId({
        calendarHasCompany: false,
        calendarCountryId: BELGIUM,
        workEntryTypeCountryIds: [BELGIUM],
      }),
    ).toBe(
      'A working schedule not linked to a company cannot have a country defined on one of its work entry types.',
    );
  });

  test("the types must share the company's country", () => {
    expect(
      checkAttendanceWorkEntryTypeId({
        calendarHasCompany: true,
        calendarCountryId: BELGIUM,
        workEntryTypeCountryIds: [BELGIUM, USA],
      }),
    ).toBe(
      "The country of the work entry types linked to the attendances must be the same as the company's country.",
    );
  });

  test('matching countries pass', () => {
    expect(
      checkAttendanceWorkEntryTypeId({
        calendarHasCompany: true,
        calendarCountryId: BELGIUM,
        workEntryTypeCountryIds: [BELGIUM, null],
      }),
    ).toBeNull();
  });
});

describe('isWorkPeriod (_is_work_period, :69-79)', () => {
  test('the type must count as working time and the schedule must define work', () => {
    expect(isWorkPeriod(undefined, true)).toBe(true);
    expect(isWorkPeriod({ id: 1n, countAs: 'working_time' }, true)).toBe(true);
    expect(isWorkPeriod({ id: 1n, countAs: 'absence' }, true)).toBe(false);
    expect(isWorkPeriod({ id: 1n, countAs: 'working_time' }, false)).toBe(false);
  });
});

describe('resource.calendar.leaves extensions', () => {
  test('a global leave defaults to the public holiday type of its country', () => {
    expect(
      computeLeaveWorkEntryTypeIds({
        envCompanyCountryId: USA,
        leaves: [{ resourceId: null, calendarCompanyCountryId: BELGIUM }],
        publicHolidayTypesByCountry: new Map([
          [BELGIUM, 7n],
          [null, 8n],
        ]),
      }),
    ).toEqual([7n]);
  });

  test('a leave of a resource keeps its type (no assignment)', () => {
    expect(
      computeLeaveWorkEntryTypeIds({
        envCompanyCountryId: USA,
        leaves: [{ resourceId: 3n }],
        publicHolidayTypesByCountry: new Map([[USA, 8n]]),
      }),
    ).toEqual([null]);
  });

  test('a country without public holiday type falls back to the generic one', () => {
    expect(
      computeLeaveWorkEntryTypeIds({
        envCompanyCountryId: USA,
        leaves: [{ resourceId: null }],
        publicHolidayTypesByCountry: new Map(),
        genericPublicHolidayTypeId: 8n,
      }),
    ).toEqual([8n]);
  });

  test('allowed types follow the leave country, then the generic fallback', () => {
    const typesByCountry = new Map<bigint | null, readonly bigint[]>([
      [null, [1n]],
      [BELGIUM, [2n]],
    ]);
    expect(
      computeLeaveAllowedWorkEntryTypeIds({
        envCompanyCountryId: USA,
        leaves: [
          { resourceId: null, companyCountryId: BELGIUM },
          { resourceId: 3n },
          { resourceId: null, calendarCompanyCountryId: 5n, companyCountryId: BELGIUM },
        ],
        typesByCountry,
      }),
    ).toEqual([[2n], [1n], [1n]]);
  });

  test('copy keeps the work entry type', () => {
    expect(copyLeaveVals({ name: 'Holiday' }, 7n)).toEqual({
      name: 'Holiday',
      workEntryTypeId: 7n,
    });
  });
});
