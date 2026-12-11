import { describe, expect, test } from 'bun:test';

import { planVersionAttendanceWorkEntries } from '../index';
import type { AttendanceRecord, VersionAttendanceInfo, WorkingTimeLeave } from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays_attendance/models/hr_version.py:46-172.
// Odoo cases: tests/test_work_entry_attendance.py
// (test_attendance_based_break_duration_reduces_work_entry, test_timezones,
// test_working_time_leave_keeps_attendances_of_its_type_on_other_days) and
// tests/test_time_rule_pipeline.py
// (test_working_time_leave_before_attendance_overlapping,
// test_attendance_before_working_time_leave_overlapping).

const at = (iso: string) => new Date(iso);
const wet = (id: bigint, sequence: number) => ({ id, sequence });

function version(overrides: Partial<VersionAttendanceInfo> = {}): VersionAttendanceInfo {
  return {
    id: 1n,
    employeeId: 1n,
    resourceId: 1n,
    companyId: 1n,
    tz: 'UTC',
    attendanceBased: false,
    defaultWorkEntryType: wet(9n, 50),
    ...overrides,
  };
}

function attendance(overrides: Partial<AttendanceRecord> = {}): AttendanceRecord {
  return {
    id: 100n,
    employeeId: 1n,
    checkIn: at('2022-12-12T08:00:00Z'),
    checkOut: at('2022-12-12T16:00:00Z'),
    breakDuration: 0,
    workEntryType: wet(2n, 20),
    sourceAttendanceCheckOut: null,
    ...overrides,
  };
}

function workingTimeLeave(overrides: Partial<WorkingTimeLeave> = {}): WorkingTimeLeave {
  return {
    employeeId: 1n,
    resourceId: 1n,
    dateFrom: at('2022-12-12T08:00:00Z'),
    dateTo: at('2022-12-12T17:00:00Z'),
    numberOfHours: 9,
    workEntryType: wet(5n, 10),
    ...overrides,
  };
}

const iso = (date: Date) => date.toISOString();

describe('planVersionAttendanceWorkEntries (:46-172)', () => {
  test('the break is excluded from the attendance work entry', () => {
    const plan = planVersionAttendanceWorkEntries({
      versions: [version()],
      attendances: [attendance({ breakDuration: 2 })],
      workingTimeLeaves: [],
    });
    expect(plan.attendanceValues).toHaveLength(1);
    const [value] = plan.attendanceValues;
    expect(iso(value!.dateStart)).toBe('2022-12-12T08:00:00.000Z');
    expect(iso(value!.dateStop)).toBe('2022-12-12T14:00:00.000Z');
    expect(value!.workEntryTypeId).toBe(2n);
    expect(value!.fromAttendance).toBe(true);
    expect(value!.attendanceIds).toEqual([100n]);
    expect(
      [...(plan.attCoverageIntervals.get(1n) ?? [])].map(([start, stop]) => [
        iso(start),
        iso(stop),
      ]),
    ).toEqual([['2022-12-12T08:00:00.000Z', '2022-12-12T14:00:00.000Z']]);
  });

  test('a working-time leave with a lower sequence wins the overlap', () => {
    const plan = planVersionAttendanceWorkEntries({
      versions: [version()],
      attendances: [
        attendance({
          checkIn: at('2022-12-12T08:00:00Z'),
          checkOut: at('2022-12-12T12:00:00Z'),
          workEntryType: wet(2n, 25),
        }),
      ],
      workingTimeLeaves: [workingTimeLeave()],
    });
    // 08-12 is covered by the leave of sequence 10: skipped.
    expect(plan.attendanceValues).toEqual([]);
    expect(plan.attCoverageIntervals.get(1n)?.isEmpty ?? true).toBe(true);
    // time_on holds both the leave and the attendance, united to the leave span.
    expect(
      [...(plan.timeOnIntervals.get(1n) ?? [])].map(([start, stop]) => [iso(start), iso(stop)]),
    ).toEqual([['2022-12-12T08:00:00.000Z', '2022-12-12T17:00:00.000Z']]);
  });

  test('an attendance with a lower sequence keeps the overlap', () => {
    const plan = planVersionAttendanceWorkEntries({
      versions: [version()],
      attendances: [
        attendance({
          checkIn: at('2022-12-12T08:00:00Z'),
          checkOut: at('2022-12-12T12:00:00Z'),
          workEntryType: wet(2n, 5),
        }),
      ],
      workingTimeLeaves: [workingTimeLeave()],
    });
    expect(plan.attendanceValues).toHaveLength(1);
    expect(plan.attendanceValues[0]!.workEntryTypeId).toBe(2n);
    expect(plan.attendanceValues[0]!.attendanceIds).toEqual([100n]);
    expect(
      [...(plan.attCoverageIntervals.get(1n) ?? [])].map(([start, stop]) => [
        iso(start),
        iso(stop),
      ]),
    ).toEqual([['2022-12-12T08:00:00.000Z', '2022-12-12T12:00:00.000Z']]);
  });

  test('a static version knocks out the local days of an attendance', () => {
    const plan = planVersionAttendanceWorkEntries({
      versions: [version({ tz: 'Europe/Brussels' })],
      attendances: [
        attendance({ checkIn: at('2022-12-12T22:00:00Z'), checkOut: at('2022-12-13T06:00:00Z') }),
      ],
      workingTimeLeaves: [],
    });
    expect(
      [...(plan.knockedDayIntervals.get(1n) ?? [])].map(([start, stop]) => [iso(start), iso(stop)]),
    ).toEqual([['2022-12-11T23:00:00.000Z', '2022-12-13T22:59:59.999Z']]);
  });

  test('the knocked days follow the local day, not the UTC day', () => {
    const plan = planVersionAttendanceWorkEntries({
      versions: [version({ tz: 'Europe/Brussels' })],
      attendances: [
        // 23:30Z is already 2022-12-13 00:30 in Brussels: the check-in day is the 13th.
        attendance({ checkIn: at('2022-12-12T23:30:00Z'), checkOut: at('2022-12-13T06:00:00Z') }),
      ],
      workingTimeLeaves: [],
    });
    expect(
      [...(plan.knockedDayIntervals.get(1n) ?? [])].map(([start, stop]) => [iso(start), iso(stop)]),
    ).toEqual([['2022-12-12T23:00:00.000Z', '2022-12-13T22:59:59.999Z']]);
  });

  test('the knocked end day follows the local day too', () => {
    const plan = planVersionAttendanceWorkEntries({
      versions: [version({ tz: 'Europe/Brussels' })],
      attendances: [
        // 22:30Z is the 12th locally; 23:30Z is already the 13th.
        attendance({ checkIn: at('2022-12-12T22:30:00Z'), checkOut: at('2022-12-12T23:30:00Z') }),
      ],
      workingTimeLeaves: [],
    });
    expect(
      [...(plan.knockedDayIntervals.get(1n) ?? [])].map(([start, stop]) => [iso(start), iso(stop)]),
    ).toEqual([['2022-12-11T23:00:00.000Z', '2022-12-13T22:59:59.999Z']]);
  });

  test('the knocked days match Odoo test_timezones', () => {
    // Odoo 20 tests/test_work_entry_attendance.py:46-63: 2024-10-20T22:00Z
    // (7:00 Monday in Asia/Tokyo) to 2024-10-21T06:00Z, 8 hours.
    const plan = planVersionAttendanceWorkEntries({
      versions: [version({ tz: 'Asia/Tokyo' })],
      attendances: [
        attendance({ checkIn: at('2024-10-20T22:00:00Z'), checkOut: at('2024-10-21T06:00:00Z') }),
      ],
      workingTimeLeaves: [],
    });
    expect(
      [...(plan.knockedDayIntervals.get(1n) ?? [])].map(([start, stop]) => [iso(start), iso(stop)]),
    ).toEqual([['2024-10-20T15:00:00.000Z', '2024-10-21T14:59:59.999Z']]);
  });

  test('an attendance-based version knocks out nothing', () => {
    const plan = planVersionAttendanceWorkEntries({
      versions: [version({ attendanceBased: true })],
      attendances: [attendance()],
      workingTimeLeaves: [],
    });
    expect(plan.knockedDayIntervals.size).toBe(0);
    expect(plan.timeOnIntervals.get(1n)?.length).toBe(1);
  });

  test('a deficit output starting after its source does not count as worked time', () => {
    const plan = planVersionAttendanceWorkEntries({
      versions: [version()],
      attendances: [
        attendance({
          id: 1n,
          checkIn: at('2022-12-12T10:00:00Z'),
          checkOut: at('2022-12-12T12:00:00Z'),
          sourceAttendanceCheckOut: at('2022-12-12T12:00:00Z'),
        }),
        attendance({
          id: 2n,
          checkIn: at('2022-12-12T12:00:00Z'),
          checkOut: at('2022-12-12T14:00:00Z'),
          sourceAttendanceCheckOut: at('2022-12-12T12:00:00Z'),
        }),
      ],
      workingTimeLeaves: [],
    });
    expect(
      [...(plan.timeOnIntervals.get(1n) ?? [])].map(([start, stop]) => [iso(start), iso(stop)]),
    ).toEqual([['2022-12-12T10:00:00.000Z', '2022-12-12T12:00:00.000Z']]);
  });

  test('adjacent attendances stay distinct in the context intervals', () => {
    const plan = planVersionAttendanceWorkEntries({
      versions: [version()],
      attendances: [
        attendance({
          id: 1n,
          checkIn: at('2022-12-12T08:00:00Z'),
          checkOut: at('2022-12-12T12:00:00Z'),
        }),
        attendance({
          id: 2n,
          checkIn: at('2022-12-12T12:00:00Z'),
          checkOut: at('2022-12-12T16:00:00Z'),
        }),
      ],
      workingTimeLeaves: [],
    });
    // keep_distinct=True: the touching spans are not united.
    expect(plan.timeOnIntervals.get(1n)?.length).toBe(2);
  });

  test('a split segment falls back on the source attendance that contains it', () => {
    const plan = planVersionAttendanceWorkEntries({
      versions: [version()],
      attendances: [
        attendance({
          checkIn: at('2022-12-12T08:00:00Z'),
          checkOut: at('2022-12-12T12:00:00Z'),
          workEntryType: wet(2n, 25),
        }),
      ],
      workingTimeLeaves: [
        workingTimeLeave({
          dateFrom: at('2022-12-12T08:00:00Z'),
          dateTo: at('2022-12-12T10:00:00Z'),
          numberOfHours: 2,
        }),
      ],
    });
    expect(plan.attendanceValues).toHaveLength(1);
    expect(iso(plan.attendanceValues[0]!.dateStart)).toBe('2022-12-12T10:00:00.000Z');
    expect(plan.attendanceValues[0]!.attendanceIds).toEqual([100n]);
  });

  test('an attendance without a type uses the version default', () => {
    const plan = planVersionAttendanceWorkEntries({
      versions: [version({ defaultWorkEntryType: wet(9n, 50) })],
      attendances: [attendance({ workEntryType: null })],
      workingTimeLeaves: [],
    });
    expect(plan.attendanceValues[0]!.workEntryTypeId).toBe(9n);
  });

  test('a zero-hour working-time leave contributes nothing', () => {
    const plan = planVersionAttendanceWorkEntries({
      versions: [version()],
      attendances: [],
      workingTimeLeaves: [workingTimeLeave({ numberOfHours: 0 })],
    });
    expect(plan.timeOnIntervals.size).toBe(0);
    expect(plan.attendanceValues).toEqual([]);
  });
});
