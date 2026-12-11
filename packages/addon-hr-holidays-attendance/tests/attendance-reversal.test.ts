import { describe, expect, test } from 'bun:test';

import {
  attendanceIdsOnUnlink,
  COMPANY_ATTENDANCE_WORK_ENTRY_TYPE_DOMAIN,
  getAttendanceWorkEntryTypeDomain,
  planAttendanceCreditReversal,
  TIME_FIELDS,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays_attendance/models/hr_attendance.py:5-40
// and res_company.py:9-11. Odoo cases: tests/test_time_rule_allocation_log.py
// test_source_write_reverses_inplace_credit and
// test_source_write_no_change_when_non_time_field; tests/test_time_rule_pipeline.py
// test_skip_time_rules_context_prevents_trigger.

const attendances = [
  { id: 1n, state: 'validated' },
  { id: 2n, state: 'draft' },
  { id: 3n, state: 'validated' },
];

describe('planAttendanceCreditReversal (hr.attendance.write, :18-35)', () => {
  test('a time-field write reverses every attendance', () => {
    expect(TIME_FIELDS).toEqual(['check_in', 'check_out', 'employee_id']);
    expect(
      planAttendanceCreditReversal({
        attendances,
        vals: { check_out: new Date('2022-12-10T10:00:00Z') },
        skipTimeRules: false,
      }),
    ).toEqual([1n, 2n, 3n]);
  });

  test('a non-time-field write reverses nothing', () => {
    expect(
      planAttendanceCreditReversal({
        attendances,
        vals: { in_mode: 'kiosk' },
        skipTimeRules: false,
      }),
    ).toEqual([]);
  });

  test('skip_time_rules suppresses the time-field reversal', () => {
    expect(
      planAttendanceCreditReversal({
        attendances,
        vals: { check_out: new Date('2022-12-10T10:00:00Z') },
        skipTimeRules: true,
      }),
    ).toEqual([]);
  });

  test('refusing or drafting reverses the validated attendances only', () => {
    for (const state of ['refused', 'draft']) {
      expect(
        planAttendanceCreditReversal({ attendances, vals: { state }, skipTimeRules: false }),
      ).toEqual([1n, 3n]);
    }
    expect(
      planAttendanceCreditReversal({
        attendances,
        vals: { state: 'validated' },
        skipTimeRules: false,
      }),
    ).toEqual([]);
  });

  test('the union of both triggers keeps recordset order without duplicates', () => {
    expect(
      planAttendanceCreditReversal({
        attendances,
        vals: { check_in: new Date('2022-12-10T08:00:00Z'), state: 'refused' },
        skipTimeRules: false,
      }),
    ).toEqual([1n, 2n, 3n]);
    expect(
      planAttendanceCreditReversal({
        attendances: [],
        vals: { check_in: new Date() },
        skipTimeRules: false,
      }),
    ).toEqual([]);
  });
});

describe('attendanceIdsOnUnlink (_reverse_credits_on_unlink, :37-40)', () => {
  test('the deleted attendances are the reversed ids', () => {
    expect(attendanceIdsOnUnlink([{ id: 4n }, { id: 5n }])).toEqual([4n, 5n]);
    expect(attendanceIdsOnUnlink([])).toEqual([]);
  });
});

describe('work entry type domains', () => {
  test('the attendance domain adds the no-allocation filter to the base', () => {
    expect(getAttendanceWorkEntryTypeDomain()).toEqual([
      ['count_as', '=', 'working_time'],
      ['country_id', 'in', [null]],
      ['requires_allocation', '=', false],
    ]);
    expect(getAttendanceWorkEntryTypeDomain({ countryIds: [1, 2] })).toEqual([
      ['count_as', '=', 'working_time'],
      ['country_id', 'in', [1, 2]],
      ['requires_allocation', '=', false],
    ]);
    expect(getAttendanceWorkEntryTypeDomain({ employeeCompanyCountryId: 5 })).toEqual([
      ['count_as', '=', 'working_time'],
      ['country_id', 'in', [5]],
      ['requires_allocation', '=', false],
    ]);
    expect(getAttendanceWorkEntryTypeDomain({ countryIds: [] })).toEqual([
      ['count_as', '=', 'working_time'],
      ['country_id', '=', false],
      ['requires_allocation', '=', false],
    ]);
  });

  test('the company field domain is a working-time type without allocation', () => {
    expect(COMPANY_ATTENDANCE_WORK_ENTRY_TYPE_DOMAIN).toEqual([
      ['requires_allocation', '=', false],
      ['count_as', '=', 'working_time'],
    ]);
  });
});
