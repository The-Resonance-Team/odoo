// Cases derived from Odoo 20 hr_version.py:255-281 and :461-546
// (pinned 67611077d3ee). Odoo's own work entry tests exercise these through
// generate_work_entries; the postprocess half of those tests is out of scope,
// so the interval inputs are built here and the intermediate intervals are
// asserted directly.

import { describe, expect, test } from 'bun:test';
import {
  getRealAttendanceWorkEntryVals,
  getRealAttendances,
  getRealLeavesStatic,
  getRealLeavesStaticAttendance,
  getRealWorkedLeaves,
  hasStaticWorkEntries,
} from '../index';
import { attendance, intervals, utc } from './fixtures';

const at = (id: bigint, start: Date, stop: Date, typeId: bigint | null = null) =>
  [start, stop, [attendance(id, typeId)]] as const;

describe('_get_real_attendances', () => {
  test('expected attendances minus absence and worked leaves', () => {
    const result = getRealAttendances(
      intervals([at(1n, utc(2024, 0, 1, 8), utc(2024, 0, 1, 12))]),
      intervals([at(2n, utc(2024, 0, 1, 9), utc(2024, 0, 1, 10))]),
      intervals([at(3n, utc(2024, 0, 1, 11), utc(2024, 0, 1, 12))]),
    );
    expect([...result].map(([start, stop]) => [start, stop])).toEqual([
      [utc(2024, 0, 1, 8), utc(2024, 0, 1, 9)],
      [utc(2024, 0, 1, 10), utc(2024, 0, 1, 11)],
    ]);
  });
});

describe('_get_real_leaves_static', () => {
  test('the leaves are intersected with the expected attendances', () => {
    const result = getRealLeavesStatic(
      intervals([at(1n, utc(2024, 0, 1, 9), utc(2024, 0, 1, 20))]),
      intervals([at(2n, utc(2024, 0, 1, 8), utc(2024, 0, 1, 17))]),
    );
    expect([...result].map(([start, stop]) => [start, stop])).toEqual([
      [utc(2024, 0, 1, 9), utc(2024, 0, 1, 17)],
    ]);
  });

  test('a leave on a non-working day gives nothing', () => {
    const result = getRealLeavesStatic(
      intervals([at(1n, utc(2024, 0, 6), utc(2024, 0, 7))]),
      intervals([at(2n, utc(2024, 0, 1, 8), utc(2024, 0, 1, 17))]),
    );
    expect(result.isEmpty).toBe(true);
  });
});

describe('_get_real_leaves_static_attendance', () => {
  test('the leaves are intersected with the working schedule', () => {
    const result = getRealLeavesStaticAttendance(
      intervals([at(1n, utc(2024, 0, 1, 9), utc(2024, 0, 1, 13))]),
      intervals([at(2n, utc(2024, 0, 1, 8), utc(2024, 0, 1, 12))]),
    );
    expect([...result].map(([start, stop]) => [start, stop])).toEqual([
      [utc(2024, 0, 1, 9), utc(2024, 0, 1, 12)],
    ]);
  });
});

describe('_get_real_worked_leaves', () => {
  test('an absence wins over a working-time leave', () => {
    const result = getRealWorkedLeaves(
      intervals([at(1n, utc(2024, 0, 1, 8), utc(2024, 0, 1, 12))]),
      intervals([at(2n, utc(2024, 0, 1, 9), utc(2024, 0, 1, 10))]),
    );
    expect([...result].map(([start, stop]) => [start, stop])).toEqual([
      [utc(2024, 0, 1, 8), utc(2024, 0, 1, 9)],
      [utc(2024, 0, 1, 10), utc(2024, 0, 1, 12)],
    ]);
  });
});

describe('has_static_work_entries', () => {
  test('the base module is calendar based', () => {
    expect(hasStaticWorkEntries()).toBe(true);
    expect(hasStaticWorkEntries({})).toBe(true);
  });

  test('an attendance-based override is carried by the version input', () => {
    expect(hasStaticWorkEntries({ staticWorkEntries: false })).toBe(false);
    expect(hasStaticWorkEntries({ staticWorkEntries: true })).toBe(true);
  });
});

describe('_get_real_attendance_work_entry_vals', () => {
  const base = {
    employeeId: 7n,
    versionId: 8n,
    companyId: 1n,
    defaultWorkEntryTypeId: 9n,
  };

  test('one value per interval with its payload type', () => {
    const values = getRealAttendanceWorkEntryVals({
      ...base,
      intervals: intervals([
        at(1n, utc(2024, 0, 1, 8), utc(2024, 0, 1, 12), 3n),
        at(2n, utc(2024, 0, 1, 13), utc(2024, 0, 1, 17)),
      ]),
    });
    expect(values).toEqual([
      {
        dateStart: utc(2024, 0, 1, 8),
        dateStop: utc(2024, 0, 1, 12),
        workEntryTypeId: 3n,
        employeeId: 7n,
        versionId: 8n,
        companyId: 1n,
      },
      {
        dateStart: utc(2024, 0, 1, 13),
        dateStop: utc(2024, 0, 1, 17),
        workEntryTypeId: 9n,
        employeeId: 7n,
        versionId: 8n,
        companyId: 1n,
      },
    ]);
  });

  test('extension pairs are applied after the base keys', () => {
    const [value] = getRealAttendanceWorkEntryVals({
      ...base,
      intervals: intervals([at(1n, utc(2024, 0, 1, 8), utc(2024, 0, 1, 12))]),
      getMoreValsAttendanceInterval: () => [
        ['attendanceIds', [1n, 2n]],
        ['marker', 1],
        ['marker', 2],
      ],
    });
    expect(value.attendanceIds).toEqual([1n, 2n]);
    expect(value.marker).toBe(2);
    expect(value.workEntryTypeId).toBe(9n);
  });

  test('a type override is used for every interval', () => {
    const values = getRealAttendanceWorkEntryVals({
      ...base,
      intervals: intervals([at(1n, utc(2024, 0, 1, 8), utc(2024, 0, 1, 12))]),
      getIntervalWorkEntryType: () => 4n,
    });
    expect(values[0].workEntryTypeId).toBe(4n);
  });
});
