import { describe, expect, test } from 'bun:test';
import { computeAutoCheckOutSpecificTime } from '@odoo/addon-hr-attendance';

// Odoo 20 source: odoo-old/addons/hr_attendance/models/hr_attendance.py
// (pinned 67611077d3ee) and odoo-old/addons/hr_attendance/tests/
// test_hr_attendance_process.py.

function specific(
  checkIn: string,
  employeeTz: string,
  specificTime: number,
  now: string,
): string | null {
  const checkOut = computeAutoCheckOutSpecificTime({
    checkIn: new Date(checkIn),
    employeeTz,
    specificTime,
    now: new Date(now),
  });
  return checkOut?.toISOString() ?? null;
}

describe('specific-time auto check-out', () => {
  // _cron_auto_check_out_specific_time (:642-689). Odoo cases:
  // test_auto_check_out_specific_time (test_hr_attendance_process.py:352-381),
  // test_auto_check_out_specific_time_old_attendances (:383-399) and
  // test_auto_check_out_specific_time_edge_times (:401-421).
  test('the first cutoff after the check-in is the check-out', () => {
    expect(specific('2026-02-25T22:00:00Z', 'UTC', 6, '2026-02-26T07:00:00Z')).toBe(
      '2026-02-26T06:00:00.000Z',
    );
    expect(specific('2026-02-26T01:00:00Z', 'UTC', 6, '2026-02-26T07:00:00Z')).toBe(
      '2026-02-26T06:00:00.000Z',
    );
  });

  test('the cutoff is a wall clock in the employee timezone', () => {
    // 06:00 JST is 21:00 UTC the day before.
    expect(specific('2026-02-25T15:00:00Z', 'Asia/Tokyo', 6, '2026-02-26T07:00:00Z')).toBe(
      '2026-02-25T21:00:00.000Z',
    );
    // 06:00 HST is 16:00 UTC.
    expect(specific('2026-02-25T12:00:00Z', 'Pacific/Honolulu', 6, '2026-02-26T07:00:00Z')).toBe(
      '2026-02-25T16:00:00.000Z',
    );
  });

  test('old and multiday attendances check out at their first cutoff', () => {
    expect(specific('2026-02-24T01:00:00Z', 'UTC', 6, '2026-02-27T13:00:00Z')).toBe(
      '2026-02-24T06:00:00.000Z',
    );
    expect(specific('2026-02-25T02:00:00Z', 'UTC', 6, '2026-02-27T13:00:00Z')).toBe(
      '2026-02-25T06:00:00.000Z',
    );
  });

  test('a fractional cutoff rounds to the minute, HALF-UP', () => {
    // float_to_time(23.98) is 23:59.
    expect(specific('2026-02-26T04:30:00Z', 'UTC', 23.98, '2026-02-27T00:30:00Z')).toBe(
      '2026-02-26T23:59:00.000Z',
    );
    // float_to_time(0.0); the check-in time is after 00:00, so the next day.
    expect(specific('2026-02-25T16:30:00Z', 'UTC', 0, '2026-02-26T07:00:00Z')).toBe(
      '2026-02-26T00:00:00.000Z',
    );
  });

  test('the cutoff is not reached yet', () => {
    expect(specific('2026-02-26T05:00:00Z', 'UTC', 6, '2026-02-26T05:30:00Z')).toBeNull();
  });

  test('the check-out is at least one second after the check-in', () => {
    expect(specific('2026-02-26T05:59:59.500Z', 'UTC', 6, '2026-02-26T07:00:00Z')).toBe(
      '2026-02-26T06:00:00.500Z',
    );
  });

  test('the cutoff follows the DST offset', () => {
    // Europe/Brussels springs forward on 2026-03-29: 06:00 is CEST (04:00 UTC).
    expect(specific('2026-03-28T23:00:00Z', 'Europe/Brussels', 6, '2026-03-29T12:00:00Z')).toBe(
      '2026-03-29T04:00:00.000Z',
    );
  });
});
