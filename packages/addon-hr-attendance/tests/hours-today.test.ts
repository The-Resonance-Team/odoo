import { describe, expect, test } from 'bun:test';
import { computeHoursToday } from '@odoo/addon-hr-attendance';

// Odoo 20 source: odoo-old/addons/hr_attendance/models/hr_employee.py
// (pinned 67611077d3ee), _compute_hours_today (:240-288). Odoo case:
// test_hours_today (addons/hr_attendance/tests/test_hr_attendance_process.py).

describe('hours today', () => {
  const now = new Date('2024-02-05T12:00:00Z');

  test('closed and open attendances are summed and split on the last one', () => {
    const result = computeHoursToday({
      now,
      tz: 'UTC',
      lastAttendanceId: 2,
      attendances: [
        {
          id: 1,
          checkIn: new Date('2024-02-05T08:00:00Z'),
          checkOut: new Date('2024-02-05T10:00:00Z'),
          breakDuration: 0.5,
          tz: 'UTC',
        },
        {
          id: 2,
          checkIn: new Date('2024-02-05T11:00:00Z'),
          checkOut: null,
          breakDuration: 0,
          tz: 'UTC',
        },
      ],
    });
    expect(result.todayAttendanceIds).toEqual([1, 2]);
    expect(result.hoursToday).toBe(2.5);
    expect(result.lastAttendanceWorkedHours).toBe(1);
    expect(result.hoursPreviouslyToday).toBe(1.5);
  });

  test('an attendance started yesterday counts the part inside today', () => {
    const result = computeHoursToday({
      now,
      tz: 'UTC',
      lastAttendanceId: null,
      attendances: [
        {
          id: 1,
          checkIn: new Date('2024-02-04T23:00:00Z'),
          checkOut: new Date('2024-02-05T01:00:00Z'),
          breakDuration: 0,
          tz: 'UTC',
        },
      ],
    });
    expect(result.hoursToday).toBe(1);
  });

  test('the break is prorated to the elapsed part of the day', () => {
    const result = computeHoursToday({
      now: new Date('2024-02-05T09:00:00Z'),
      tz: 'UTC',
      lastAttendanceId: null,
      attendances: [
        {
          id: 1,
          checkIn: new Date('2024-02-05T08:00:00Z'),
          checkOut: new Date('2024-02-05T10:00:00Z'),
          breakDuration: 0.5,
          tz: 'UTC',
        },
      ],
    });
    expect(result.hoursToday).toBe(0.75);
  });

  test('the day starts at local midnight, not UTC midnight', () => {
    // 2019-03-02 00:30 in Brussels (UTC+1) is 2019-03-01 23:30 UTC.
    const result = computeHoursToday({
      now: new Date('2019-03-01T23:30:00Z'),
      tz: 'Europe/Brussels',
      lastAttendanceId: null,
      attendances: [
        {
          id: 1,
          checkIn: new Date('2019-03-01T22:00:00Z'),
          checkOut: new Date('2019-03-01T23:15:00Z'),
          breakDuration: 0,
          tz: 'Europe/Brussels',
        },
      ],
    });
    expect(result.hoursToday).toBe(0.25);
  });
});
