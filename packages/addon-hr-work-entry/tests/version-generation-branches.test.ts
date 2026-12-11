// Calendar-type branches of the version generation, derived from Odoo 20
// hr_version.py:370-399 (pinned 67611077d3ee) and the scenarios of
// addons/hr_work_entry/tests/test_work_entry.py:167-326
// (test_work_entry_different_calendars) at the raw-values level.

import { describe, expect, test } from 'bun:test';
import type { SourceInterval } from '../index';
import { getVersionWorkEntriesValues } from '../index';
import { attendance, hours, intervals, leave, totalHours, utc, version } from './fixtures';

const base = {
  genericAttendanceWorkEntryTypeId: 10n,
  genericLeaveWorkEntryTypeId: 99n,
};

describe('fully flexible versions', () => {
  test('the whole period is expected, and the leave is kept as is', () => {
    const start = utc(2024, 0, 1);
    const stop = utc(2024, 0, 2);
    const values = getVersionWorkEntriesValues({
      ...base,
      versions: [version({ id: 1n, fullyFlexible: true })],
      dateStart: start,
      dateStop: stop,
      // _get_attendance_intervals gives a single interval for fully flexible versions.
      expectedAttendancesByResource: new Map([[3n, intervals([[start, stop, []]])]]),
      leaves: [
        leave({
          id: 1n,
          dateFrom: utc(2024, 0, 1, 9),
          dateTo: utc(2024, 0, 1, 10),
          workEntryTypeId: 20n,
        }),
      ],
    });
    const leaveValues = values.filter((value) => value.workEntryTypeId === 20n);
    expect(leaveValues.map(hours)).toEqual([1]);
    expect(totalHours(values.filter((value) => value.workEntryTypeId === 10n))).toBe(23);
  });
});

describe('flexible versions', () => {
  test('a one-day leave keeps its exact span', () => {
    const values = getVersionWorkEntriesValues({
      ...base,
      versions: [version({ id: 1n, flexible: true })],
      dateStart: utc(2024, 0, 1),
      dateStop: utc(2024, 0, 2),
      expectedAttendancesByResource: new Map([[3n, intervals([])]]),
      leaves: [
        leave({
          id: 1n,
          dateFrom: utc(2024, 0, 1, 18),
          dateTo: utc(2024, 0, 1, 20),
          workEntryTypeId: 20n,
        }),
      ],
      hooks: {
        attendanceIntervals: () =>
          intervals([[utc(2024, 0, 1, 8), utc(2024, 0, 1, 12), [attendance(1n)]]]),
      },
    });
    expect(values.map(hours)).toEqual([2]);
    expect(values[0].workEntryTypeId).toBe(20n);
  });

  test('the one-day split uses the version timezone, not UTC', () => {
    const input = {
      ...base,
      dateStart: utc(2024, 0, 1),
      dateStop: utc(2024, 0, 3),
      expectedAttendancesByResource: new Map([[3n, intervals([])]]),
      leaves: [
        leave({
          id: 1n,
          // Two UTC days (Jan 1 18:00 - Jan 2 01:00) but one Hong Kong day.
          dateFrom: utc(2024, 0, 1, 18),
          dateTo: utc(2024, 0, 2, 1),
          workEntryTypeId: 20n,
        }),
      ],
      hooks: {
        attendanceIntervals: () =>
          intervals([[utc(2024, 0, 1, 13), utc(2024, 0, 1, 17), [attendance(1n)]]]),
      },
    };
    const utcValues = getVersionWorkEntriesValues({
      ...input,
      versions: [version({ id: 1n, flexible: true })],
    });
    const hkValues = getVersionWorkEntriesValues({
      ...input,
      versions: [version({ id: 1n, flexible: true, tz: 'Asia/Hong_Kong' })],
    });
    // In UTC the leave is multi-day and misses the static schedule; in Hong
    // Kong it is one day and keeps its exact span.
    expect(utcValues).toEqual([]);
    expect(hkValues.map(hours)).toEqual([7]);
  });

  test('a multi-day leave is intersected with the static schedule', () => {
    const staticAttendances: SourceInterval[] = [
      [utc(2024, 0, 1, 13), utc(2024, 0, 1, 17), [attendance(1n)]],
      [utc(2024, 0, 2, 8), utc(2024, 0, 2, 12), [attendance(2n)]],
    ];
    let calls = 0;
    const values = getVersionWorkEntriesValues({
      ...base,
      versions: [version({ id: 1n, flexible: true })],
      dateStart: utc(2024, 0, 1),
      dateStop: utc(2024, 0, 3),
      expectedAttendancesByResource: new Map([[3n, intervals([])]]),
      leaves: [
        leave({
          id: 1n,
          dateFrom: utc(2024, 0, 1, 12),
          dateTo: utc(2024, 0, 2, 12),
          workEntryTypeId: 20n,
        }),
      ],
      hooks: {
        attendanceIntervals: () => {
          calls += 1;
          return intervals(staticAttendances);
        },
      },
    });
    expect(calls).toBe(1);
    expect(values.map(hours)).toEqual([4, 4]);
  });
});

describe('attendance-based versions', () => {
  test('leaves are intersected with the working schedule, not the expected attendances', () => {
    const values = getVersionWorkEntriesValues({
      ...base,
      versions: [version({ id: 1n, staticWorkEntries: false })],
      dateStart: utc(2024, 0, 1),
      dateStop: utc(2024, 0, 2),
      expectedAttendancesByResource: new Map([[3n, intervals([])]]),
      leaves: [
        leave({
          id: 1n,
          dateFrom: utc(2024, 0, 1, 9),
          dateTo: utc(2024, 0, 1, 20),
          workEntryTypeId: 20n,
        }),
      ],
      hooks: {
        attendanceIntervals: () =>
          intervals([
            [utc(2024, 0, 1, 8), utc(2024, 0, 1, 12), [attendance(1n)]],
            [utc(2024, 0, 1, 13), utc(2024, 0, 1, 17), [attendance(2n)]],
          ]),
      },
    });
    expect(values.map(hours)).toEqual([3, 4]);
    expect(values.every((value) => value.workEntryTypeId === 20n)).toBe(true);
  });
});

describe('global leaves', () => {
  const input = {
    ...base,
    versions: [version({ id: 1n, calendarId: 1n })],
    dateStart: utc(2024, 0, 1),
    dateStop: utc(2024, 0, 2),
    expectedAttendancesByResource: new Map([
      [3n, intervals([[utc(2024, 0, 1, 8), utc(2024, 0, 1, 12), [attendance(1n)]]])],
    ]),
  };
  const globalLeave = leave({
    id: 1n,
    dateFrom: utc(2024, 0, 1, 8),
    dateTo: utc(2024, 0, 1, 12),
    calendarId: 2n,
    workEntryTypeId: 20n,
  });

  test('a global leave of another calendar is skipped', () => {
    const values = getVersionWorkEntriesValues({ ...input, leaves: [globalLeave] });
    expect(values.filter((value) => value.workEntryTypeId === 20n)).toEqual([]);
  });

  test('the same leave on the version calendar applies', () => {
    const values = getVersionWorkEntriesValues({
      ...input,
      leaves: [{ ...globalLeave, calendarId: 1n }],
    });
    expect(values.filter((value) => value.workEntryTypeId === 20n).map(hours)).toEqual([4]);
  });
});

describe('working-time leave boundaries', () => {
  test('overlapping leaves are split at their original boundaries', () => {
    const values = getVersionWorkEntriesValues({
      ...base,
      versions: [version({ id: 1n })],
      dateStart: utc(2024, 0, 1),
      dateStop: utc(2024, 0, 2),
      expectedAttendancesByResource: new Map([
        [3n, intervals([[utc(2024, 0, 1, 8), utc(2024, 0, 1, 14), [attendance(1n)]]])],
      ]),
      leaves: [
        leave({
          id: 1n,
          dateFrom: utc(2024, 0, 1, 8),
          dateTo: utc(2024, 0, 1, 12),
          countAs: 'working_time',
          workEntryTypeId: 30n,
        }),
        leave({
          id: 2n,
          dateFrom: utc(2024, 0, 1, 10),
          dateTo: utc(2024, 0, 1, 14),
          countAs: 'working_time',
          workEntryTypeId: 31n,
        }),
      ],
    });
    expect(values.map((value) => [hours(value), value.workEntryTypeId])).toEqual([
      [2, 30n],
      [2, 30n],
      [2, 31n],
    ]);
  });
});
