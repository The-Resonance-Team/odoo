import { describe, expect, test } from 'bun:test';
import {
  getSourceExtraFieldsDomain,
  getTimeRuleBreakHours,
  getTimeRuleDeficitOccupied,
  getTimeRuleOutputVals,
  getTimeRuleRemainderVals,
  getWriteSourceExtraSourceFields,
  type TimeRuleOutputArgs,
} from '@odoo/addon-hr-attendance';

// Odoo 20 source: odoo-old/addons/hr_attendance/models/hr_attendance.py
// (pinned 67611077d3ee) and odoo-old/addons/hr_attendance/tests/
// test_hr_time_rule_pipeline.py, test_oman_overtime.py.

describe('deficit occupied intervals', () => {
  // _get_time_rule_deficit_occupied (:744-757).
  test('overlapping attendances merge, adjacent ones stay distinct', () => {
    const occupied = getTimeRuleDeficitOccupied({
      employeeId: 1,
      start: new Date('2024-01-01T08:00:00Z'),
      periodEnd: new Date('2024-01-01T18:00:00Z'),
      attendances: [
        {
          employeeId: 1,
          checkIn: new Date('2024-01-01T09:00:00Z'),
          checkOut: new Date('2024-01-01T11:00:00Z'),
          state: 'validated',
        },
        {
          employeeId: 1,
          checkIn: new Date('2024-01-01T10:00:00Z'),
          checkOut: new Date('2024-01-01T12:00:00Z'),
          state: 'validated',
        },
        {
          employeeId: 1,
          checkIn: new Date('2024-01-01T13:00:00Z'),
          checkOut: new Date('2024-01-01T15:00:00Z'),
          state: 'validated',
        },
        {
          employeeId: 1,
          checkIn: new Date('2024-01-01T15:00:00Z'),
          checkOut: new Date('2024-01-01T16:00:00Z'),
          state: 'validated',
        },
      ],
    });
    expect([...occupied].map(([start, stop]) => [start.toISOString(), stop.toISOString()])).toEqual(
      [
        ['2024-01-01T09:00:00.000Z', '2024-01-01T12:00:00.000Z'],
        ['2024-01-01T13:00:00.000Z', '2024-01-01T15:00:00.000Z'],
        ['2024-01-01T15:00:00.000Z', '2024-01-01T16:00:00.000Z'],
      ],
    );
  });

  test('the search domain is replayed: employee, overlap, not refused, closed', () => {
    const occupied = getTimeRuleDeficitOccupied({
      employeeId: 1,
      start: new Date('2024-01-01T08:00:00Z'),
      periodEnd: new Date('2024-01-01T18:00:00Z'),
      attendances: [
        {
          employeeId: 2,
          checkIn: new Date('2024-01-01T09:00:00Z'),
          checkOut: new Date('2024-01-01T10:00:00Z'),
          state: 'validated',
        },
        {
          employeeId: 1,
          checkIn: new Date('2024-01-01T07:00:00Z'),
          checkOut: new Date('2024-01-01T08:00:00Z'),
          state: 'validated',
        },
        {
          employeeId: 1,
          checkIn: new Date('2024-01-01T18:00:00Z'),
          checkOut: new Date('2024-01-01T19:00:00Z'),
          state: 'validated',
        },
        {
          employeeId: 1,
          checkIn: new Date('2024-01-01T09:00:00Z'),
          checkOut: new Date('2024-01-01T10:00:00Z'),
          state: 'refused',
        },
        {
          employeeId: 1,
          checkIn: new Date('2024-01-01T11:00:00Z'),
          checkOut: null,
          state: 'validated',
        },
        {
          employeeId: 1,
          checkIn: new Date('2024-01-01T12:00:00Z'),
          checkOut: new Date('2024-01-01T13:00:00Z'),
          state: 'draft',
        },
      ],
    });
    expect([...occupied].map(([start, stop]) => [start.toISOString(), stop.toISOString()])).toEqual(
      [['2024-01-01T12:00:00.000Z', '2024-01-01T13:00:00.000Z']],
    );
  });
});

describe('time rule output values', () => {
  // _get_time_rule_output_vals (:759-765). Odoo case:
  // test_partial_overtime_break_stays_on_source_else_branch
  // (test_hr_time_rule_pipeline.py) creates the overtime tail this values
  // builder describes; test_oman_overtime.py guards the no-overtime case.
  test('the rule receives the employee, span, source and premium pay ids', () => {
    const calls: TimeRuleOutputArgs[] = [];
    const checkIn = new Date('2026-06-09T17:00:00Z');
    const checkOut = new Date('2026-06-09T19:00:00Z');
    const result = getTimeRuleOutputVals({
      rule: {
        getOutputAttendanceVals: (args) => {
          calls.push(args);
          return { ...args, workEntryTypeId: 7 };
        },
      },
      employeeId: 10,
      checkIn,
      checkOut,
      sourceAttendanceId: 3,
      accumulatedPp: new Set([5]),
    });

    expect(result.workEntryTypeId).toBe(7);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.employeeId).toBe(10);
    expect(calls[0]?.checkIn).toEqual(checkIn);
    expect(calls[0]?.checkOut).toEqual(checkOut);
    expect(calls[0]?.sourceAttendanceId).toBe(3);
    expect([...(calls[0]?.accumulatedPp ?? [])]).toEqual([5]);
  });
});

describe('time rule remainder values', () => {
  // _get_time_rule_remainder_vals (:767-778). Odoo case:
  // test_multiday_else_branch_break_prorated_over_source_type_slices
  // (test_hr_time_rule_pipeline.py) checks the remainder's source link.
  test('the remainder keeps the source link and span', () => {
    const checkIn = new Date('2026-06-09T00:00:00Z');
    const checkOut = new Date('2026-06-09T02:00:00Z');
    expect(
      getTimeRuleRemainderVals({
        employeeId: 10,
        checkIn,
        checkOut,
        sourceAttendanceId: 3,
      }),
    ).toEqual({ employeeId: 10, checkIn, checkOut, sourceAttendanceId: 3 });
  });
});

describe('time rule source fields', () => {
  // _get_source_extra_fields_domain (:780-785), _get_time_rule_break_hours
  // (:787-792), _get_write_source_extra_source_fields (:794-799).
  test('only validated attendances are sources', () => {
    expect(getSourceExtraFieldsDomain()).toEqual([['state', '=', 'validated']]);
  });

  test('the break hours are the break or zero', () => {
    // test_cross_midnight_break_prorated_across_days
    // (test_hr_time_rule_pipeline.py) splits a 3h break.
    expect(getTimeRuleBreakHours(3)).toBe(3);
    expect(getTimeRuleBreakHours(0)).toBe(0);
    expect(getTimeRuleBreakHours(null)).toBe(0);
  });

  test('writing the time type, state or break re-runs the rules', () => {
    expect([...getWriteSourceExtraSourceFields()].sort()).toEqual([
      'break_duration',
      'state',
      'work_entry_type_id',
    ]);
  });
});
