// Cases from Odoo 20 addons/hr_work_entry/tests/test_work_entry.py
// (pinned 67611077d3ee), adapted to the raw values of the port: the Odoo
// assertions run after _generate_work_entries_postprocess, whose merging is
// out of this slice, so durations are summed per work entry type instead of
// asserting one merged value per day.

import { describe, expect, test } from 'bun:test';
import type { SourceInterval } from '../index';
import { getVersionWorkEntriesValues, getWorkEntriesValues } from '../index';
import { attendance, hours, intervals, leave, totalHours, utc, version } from './fixtures';

describe('_get_work_entries_values (test_work_entries_values_from_dates)', () => {
  // Odoo test_work_entry.py:44-57: standard 40h/week calendar, November 2015.
  const attendances = (() => {
    const list: SourceInterval[] = [];
    let id = 1n;
    for (let day = 2; day <= 6; day += 1) {
      list.push([utc(2015, 10, day, 7), utc(2015, 10, day, 11), [attendance(id++)]]);
      list.push([utc(2015, 10, day, 12), utc(2015, 10, day, 16), [attendance(id++)]]);
    }
    return intervals(list);
  })();
  const input = {
    versions: [version({ id: 1n, tz: 'Europe/Brussels', resourceId: 3n })],
    expectedAttendancesByResource: new Map([[3n, attendances]]),
    leaves: [],
    genericAttendanceWorkEntryTypeId: 9n,
    genericLeaveWorkEntryTypeId: 99n,
  };

  test('plain dates cover whole days in the version timezone', () => {
    const fromDates = getWorkEntriesValues({
      ...input,
      dateStart: '2015-11-02',
      dateStop: '2015-11-06',
    });
    const fromDatetimes = getWorkEntriesValues({
      ...input,
      dateStart: utc(2015, 10, 1, 23),
      dateStop: utc(2015, 10, 6, 22, 59, 59, 999),
    });
    expect(fromDates).toEqual(fromDatetimes);
    expect(fromDates).toHaveLength(10);
    expect(totalHours(fromDates)).toBe(40);
    expect(fromDates.every((value) => value.workEntryTypeId === 9n)).toBe(true);
  });
});

describe('_get_version_work_entries_values (test_work_entry_timezone)', () => {
  // Odoo test_work_entry.py:59-98: Hong Kong employee, one full-day leave.
  // Odoo asserts 2 merged values of 8h; the raw port has one value per
  // attendance block, so the per-type totals are asserted.
  test('a full-day leave replaces the attendances of that day', () => {
    const values = getVersionWorkEntriesValues({
      versions: [version({ id: 2n, tz: 'Asia/Hong_Kong', resourceId: 3n, calendarId: 5n })],
      dateStart: utc(2023, 6, 31, 16),
      dateStop: utc(2023, 7, 2, 15, 59, 59),
      expectedAttendancesByResource: new Map([
        [
          3n,
          intervals([
            [utc(2023, 6, 31, 23), utc(2023, 7, 1, 3), [attendance(1n)]],
            [utc(2023, 7, 1, 5), utc(2023, 7, 1, 9), [attendance(2n)]],
            [utc(2023, 7, 1, 23), utc(2023, 7, 2, 3), [attendance(3n)]],
            [utc(2023, 7, 2, 5), utc(2023, 7, 2, 9), [attendance(4n)]],
          ]),
        ],
      ]),
      leaves: [
        leave({
          id: 1n,
          // 2023-08-02 00:00 to 23:59:59 in Hong Kong (UTC+8).
          dateFrom: utc(2023, 7, 1, 16),
          dateTo: utc(2023, 7, 2, 15, 59, 59),
          calendarId: 5n,
          workEntryTypeId: 20n,
        }),
      ],
      genericAttendanceWorkEntryTypeId: 10n,
      genericLeaveWorkEntryTypeId: 99n,
    });
    expect(values).toHaveLength(4);
    expect(totalHours(values.filter((value) => value.workEntryTypeId === 10n))).toBe(8);
    expect(totalHours(values.filter((value) => value.workEntryTypeId === 20n))).toBe(8);
  });
});

describe('_get_real_leaves_static generation', () => {
  const mondayAttendances = intervals([
    [utc(2024, 0, 1, 8), utc(2024, 0, 1, 12), [attendance(1n)]],
    [utc(2024, 0, 1, 13), utc(2024, 0, 1, 17), [attendance(2n)]],
  ]);
  const input = {
    versions: [version({ id: 1n })],
    dateStart: utc(2024, 0, 1),
    dateStop: utc(2024, 0, 7),
    expectedAttendancesByResource: new Map([[3n, mondayAttendances]]),
    genericAttendanceWorkEntryTypeId: 10n,
    genericLeaveWorkEntryTypeId: 99n,
  };

  test('a leave only generates over the expected attendances', () => {
    const values = getVersionWorkEntriesValues({
      ...input,
      leaves: [
        leave({
          id: 1n,
          dateFrom: utc(2024, 0, 1, 9),
          dateTo: utc(2024, 0, 1, 20),
          workEntryTypeId: 20n,
        }),
      ],
    });
    const leaveValues = values.filter((value) => value.workEntryTypeId === 20n);
    expect(leaveValues.map(hours)).toEqual([3, 4]);
    // The uncovered start of the first attendance stays worked time.
    expect(totalHours(values.filter((value) => value.workEntryTypeId === 10n))).toBe(1);
  });

  test('a leave on a non-working day generates nothing', () => {
    const values = getVersionWorkEntriesValues({
      ...input,
      leaves: [
        leave({
          id: 1n,
          dateFrom: utc(2024, 0, 6),
          dateTo: utc(2024, 0, 6, 23),
          workEntryTypeId: 20n,
        }),
      ],
    });
    // The Monday attendances are still generated; the Saturday leave is not.
    expect(values.filter((value) => value.workEntryTypeId === 20n)).toEqual([]);
    expect(values).toHaveLength(2);
  });
});

describe('working-time leaves', () => {
  test('a worked leave inside an attendance is subtracted and generated', () => {
    const values = getVersionWorkEntriesValues({
      versions: [version({ id: 1n })],
      dateStart: utc(2024, 0, 1),
      dateStop: utc(2024, 0, 2),
      expectedAttendancesByResource: new Map([
        [
          3n,
          intervals([
            [utc(2024, 0, 1, 8), utc(2024, 0, 1, 12), [attendance(1n)]],
            [utc(2024, 0, 1, 13), utc(2024, 0, 1, 17), [attendance(2n)]],
          ]),
        ],
      ]),
      leaves: [
        leave({
          id: 1n,
          dateFrom: utc(2024, 0, 1, 9),
          dateTo: utc(2024, 0, 1, 10),
          countAs: 'working_time',
          workEntryTypeId: 30n,
        }),
      ],
      genericAttendanceWorkEntryTypeId: 10n,
      genericLeaveWorkEntryTypeId: 99n,
    });
    const worked = values.filter((value) => value.workEntryTypeId === 10n);
    const homeWorking = values.filter((value) => value.workEntryTypeId === 30n);
    expect(totalHours(worked)).toBe(7);
    expect(homeWorking).toHaveLength(1);
    expect(hours(homeWorking[0])).toBe(1);
  });
});
