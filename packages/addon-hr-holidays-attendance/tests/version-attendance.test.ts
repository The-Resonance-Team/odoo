import { describe, expect, test } from 'bun:test';

import { Intervals } from '@odoo/addon-resource';
import {
  getMoreValsAttendanceInterval,
  getRealAttendances,
  getValidLeaveIntervals,
  getWorkEntrySourceFields,
  hasStaticWorkEntries,
  planAttendanceIntervals,
  resolveIntervalsBySequence,
  shouldAdaptToCalendar,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays_attendance/models/hr_version.py:15-44,174-229
// and hr_work_entry/models/hr_time_rule.py:31-47 (resolve_intervals_by_sequence).
// Odoo cases: tests/test_work_entry_attendance.py (attendance-based generation,
// break duration, working-time leaves, spanning days) and
// tests/test_time_rule_pipeline.py (overlapping working-time leaves).

const at = (iso: string) => new Date(iso);

describe('hasStaticWorkEntries (:15-20)', () => {
  test('attendance-based versions have none', () => {
    expect(hasStaticWorkEntries(false)).toBe(true);
    expect(hasStaticWorkEntries(true)).toBe(false);
  });
});

describe('planAttendanceIntervals (_get_attendance_intervals, :22-35)', () => {
  const calendar = new Intervals<Date, string>([
    [at('2022-12-12T08:00:00Z'), at('2022-12-12T12:00:00Z'), 'cal'],
  ]);

  test('attendance-based resources get empty intervals, calendar ones the schedule', () => {
    const result = planAttendanceIntervals(
      [
        { resourceId: 1n, attendanceBased: true },
        { resourceId: 2n, attendanceBased: false },
      ],
      new Map([[2n, calendar]]),
    );
    expect([...result.keys()]).toEqual([1n, 2n]);
    expect(result.get(1n)?.isEmpty).toBe(true);
    expect(result.get(2n)).toBe(calendar);
  });

  test('a resource in both kinds ends with the calendar value (dict update)', () => {
    const result = planAttendanceIntervals(
      [
        { resourceId: 1n, attendanceBased: true },
        { resourceId: 1n, attendanceBased: false },
      ],
      new Map([[1n, calendar]]),
    );
    expect(result.get(1n)).toBe(calendar);
  });
});

describe('getWorkEntrySourceFields (:37-40)', () => {
  test('appends the attendance fields', () => {
    expect(getWorkEntrySourceFields(['date_from', 'date_to'])).toEqual([
      'date_from',
      'date_to',
      'attendance_based',
      'attendance_ids',
    ]);
  });
});

describe('resolveIntervalsBySequence (hr_work_entry/hr_time_rule.py:31-47)', () => {
  const interval = (start: string, stop: string, sequence: number) =>
    [at(start), at(stop), { sequence }] as const;

  test('overlaps are split and the lowest sequence wins each slice', () => {
    expect(
      resolveIntervalsBySequence([
        interval('2022-12-12T08:00:00Z', '2022-12-12T12:00:00Z', 2),
        interval('2022-12-12T10:00:00Z', '2022-12-12T14:00:00Z', 1),
      ]).map(([start, stop, payload]) => [
        start.toISOString(),
        stop.toISOString(),
        payload.sequence,
      ]),
    ).toEqual([
      ['2022-12-12T08:00:00.000Z', '2022-12-12T10:00:00.000Z', 2],
      ['2022-12-12T10:00:00.000Z', '2022-12-12T12:00:00.000Z', 1],
      ['2022-12-12T12:00:00.000Z', '2022-12-12T14:00:00.000Z', 1],
    ]);
  });

  test('zero-duration slices are dropped and gaps are skipped', () => {
    expect(
      resolveIntervalsBySequence([interval('2022-12-12T08:00:00Z', '2022-12-12T08:00:00Z', 1)]),
    ).toEqual([]);
    expect(
      resolveIntervalsBySequence([
        interval('2022-12-12T08:00:00Z', '2022-12-12T10:00:00Z', 1),
        interval('2022-12-12T12:00:00Z', '2022-12-12T14:00:00Z', 1),
      ]).length,
    ).toBe(2);
  });

  test('an empty work entry type payload drops the slice', () => {
    // Odoo's `if best:`: hr.work.entry.type.browse(False) is an empty, falsy
    // recordset (odoo/orm/models.py:5957-5959), so the slice is not emitted.
    const intervalWithId = (start: string, stop: string, id: bigint) =>
      [at(start), at(stop), { sequence: 1, id }] as const;
    expect(
      resolveIntervalsBySequence([
        intervalWithId('2022-12-12T08:00:00Z', '2022-12-12T12:00:00Z', 0n),
      ]),
    ).toEqual([]);
    expect(
      resolveIntervalsBySequence([
        intervalWithId('2022-12-12T08:00:00Z', '2022-12-12T12:00:00Z', 5n),
      ]),
    ).toHaveLength(1);
  });

  test('a sequence tie keeps the first payload in input order', () => {
    const first = { sequence: 1, name: 'first' };
    const second = { sequence: 1, name: 'second' };
    const resolved = resolveIntervalsBySequence([
      [at('2022-12-12T08:00:00Z'), at('2022-12-12T12:00:00Z'), first] as const,
      [at('2022-12-12T08:00:00Z'), at('2022-12-12T12:00:00Z'), second] as const,
    ]);
    expect(resolved).toHaveLength(1);
    expect(resolved[0]![2].name).toBe('first');
  });
});

describe('getRealAttendances (_get_real_attendances, :174-179)', () => {
  test('removes knocked days, leaves and worked leaves in Odoo order', () => {
    const result = getRealAttendances({
      attendances: new Intervals<Date, string>([
        [at('2022-12-12T08:00:00Z'), at('2022-12-12T12:00:00Z'), 'att'],
      ]),
      knocked: new Intervals<Date, string>([
        [at('2022-12-12T09:00:00Z'), at('2022-12-12T10:00:00Z'), 'knocked'],
      ]),
      leaves: new Intervals<Date, string>([
        [at('2022-12-12T10:00:00Z'), at('2022-12-12T11:00:00Z'), 'leave'],
      ]),
      workedLeaves: new Intervals<Date, string>([
        [at('2022-12-12T11:00:00Z'), at('2022-12-12T11:30:00Z'), 'worked'],
      ]),
    });
    expect([...result].map(([start, stop]) => [start.toISOString(), stop.toISOString()])).toEqual([
      ['2022-12-12T08:00:00.000Z', '2022-12-12T09:00:00.000Z'],
      ['2022-12-12T11:30:00.000Z', '2022-12-12T12:00:00.000Z'],
    ]);
  });

  test('an empty knocked collection changes nothing', () => {
    const attendances = new Intervals<Date, string>([
      [at('2022-12-12T08:00:00Z'), at('2022-12-12T12:00:00Z'), 'att'],
    ]);
    const result = getRealAttendances({
      attendances,
      knocked: new Intervals<Date, string>(),
      leaves: new Intervals<Date, string>(),
      workedLeaves: new Intervals<Date, string>(),
    });
    expect([...result]).toEqual([...attendances]);
  });
});

describe('shouldAdaptToCalendar (_generate_work_entries_postprocess_adapt_to_calendar, :181-189)', () => {
  test('attendance values and fully flexible versions keep their real duration', () => {
    expect(shouldAdaptToCalendar({ fromAttendance: true, fullyFlexible: false })).toBe(false);
    expect(shouldAdaptToCalendar({ fromAttendance: false, fullyFlexible: true })).toBe(false);
    expect(shouldAdaptToCalendar({ fromAttendance: false, fullyFlexible: false })).toBe(true);
  });
});

describe('getMoreValsAttendanceInterval (:191-197)', () => {
  test('adds attendance_ids only for an attendance payload', () => {
    expect(getMoreValsAttendanceInterval({ isAttendance: true, attendanceId: 5n })).toEqual([
      ['attendance_ids', 5n],
    ]);
    expect(getMoreValsAttendanceInterval({ isAttendance: false, attendanceId: 5n })).toEqual([]);
    expect(getMoreValsAttendanceInterval({ isAttendance: true, attendanceId: null })).toEqual([]);
  });
});

describe('getValidLeaveIntervals (_get_valid_leave_intervals, :199-229)', () => {
  const interval = [at('2022-12-12T08:00:00Z'), at('2022-12-12T12:00:00Z'), 'leave'] as const;

  test('a null payload keeps the interval', () => {
    expect(
      getValidLeaveIntervals([interval[0], interval[1], null], {
        countAs: 'absence',
        timeOn: new Intervals<Date, string | null>([
          [at('2022-12-12T09:00:00Z'), at('2022-12-12T10:00:00Z'), 'x'],
        ]),
        attCoverage: new Intervals<Date, string | null>(),
      }),
    ).toEqual([[interval[0], interval[1], null]]);
  });

  test('an absence is cut by the worked time', () => {
    const result = getValidLeaveIntervals(interval, {
      countAs: 'absence',
      timeOn: new Intervals<Date, string | null>([
        [at('2022-12-12T09:00:00Z'), at('2022-12-12T10:00:00Z'), 'x'],
      ]),
      attCoverage: new Intervals<Date, string | null>(),
    });
    expect(result.map(([start, stop]) => [start.toISOString(), stop.toISOString()])).toEqual([
      ['2022-12-12T08:00:00.000Z', '2022-12-12T09:00:00.000Z'],
      ['2022-12-12T10:00:00.000Z', '2022-12-12T12:00:00.000Z'],
    ]);
  });

  test('a working-time leave is cut by the attendance coverage', () => {
    const result = getValidLeaveIntervals(interval, {
      countAs: 'working_time',
      timeOn: new Intervals<Date, string | null>(),
      attCoverage: new Intervals<Date, string | null>([
        [at('2022-12-12T08:00:00Z'), at('2022-12-12T09:00:00Z'), 'x'],
      ]),
    });
    expect(result.map(([start, stop]) => [start.toISOString(), stop.toISOString()])).toEqual([
      ['2022-12-12T09:00:00.000Z', '2022-12-12T12:00:00.000Z'],
    ]);
  });

  test('other count_as values and empty contexts keep the interval whole', () => {
    const empty = {
      timeOn: new Intervals<Date, string | null>(),
      attCoverage: new Intervals<Date, string | null>(),
    };
    expect(getValidLeaveIntervals(interval, { ...empty, countAs: 'absence' })).toEqual([interval]);
    expect(getValidLeaveIntervals(interval, { ...empty, countAs: 'working_time' })).toEqual([
      interval,
    ]);
    expect(getValidLeaveIntervals(interval, { ...empty, countAs: null })).toEqual([interval]);
  });
});
