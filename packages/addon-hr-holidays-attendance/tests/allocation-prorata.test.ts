import { describe, expect, test } from 'bun:test';

import { computeWorkEntryProrata } from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays_attendance/models/hr_leave_allocation.py:13-40.
// Odoo cases: tests/test_accrual_allocations.py
// test_accrual_allocation_with_overlapping_attendance,
// test_accrual_allocation_with_overlapping_attendance_timezone and
// test_accrual_allocation_based_on_attendance.

describe('computeWorkEntryProrata (_get_accrual_plan_level_work_entry_prorata, :13-40)', () => {
  test('a non worked-hours level keeps the base prorata', () => {
    expect(
      computeWorkEntryProrata({
        frequency: 'daily',
        startDate: '2024-04-01',
        endDate: '2024-04-02',
        attendances: [
          { checkIn: new Date('2024-04-01T08:00:00Z'), checkOut: new Date('2024-04-01T12:00:00Z') },
        ],
        baseProrata: 1.5,
      }),
    ).toBe(1.5);
  });

  test('the attendance span is clipped to the period', () => {
    // The Odoo case: 22:00 -> 07:00 next day. On 01/04 only 2h count.
    const attendance = {
      checkIn: new Date('2024-04-01T22:00:00Z'),
      checkOut: new Date('2024-04-02T07:00:00Z'),
    };
    expect(
      computeWorkEntryProrata({
        frequency: 'worked_hours',
        startDate: '2024-04-01',
        endDate: '2024-04-02',
        attendances: [attendance],
        baseProrata: 0,
      }),
    ).toBe(2);
    // The next day counts the whole 9h.
    expect(
      computeWorkEntryProrata({
        frequency: 'worked_hours',
        startDate: '2024-04-01',
        endDate: '2024-04-03',
        attendances: [attendance],
        baseProrata: 0,
      }),
    ).toBe(9);
  });

  test('overlapping attendances are united', () => {
    expect(
      computeWorkEntryProrata({
        frequency: 'worked_hours',
        startDate: '2024-04-01',
        endDate: '2024-04-02',
        attendances: [
          { checkIn: new Date('2024-04-01T08:00:00Z'), checkOut: new Date('2024-04-01T12:00:00Z') },
          { checkIn: new Date('2024-04-01T10:00:00Z'), checkOut: new Date('2024-04-01T14:00:00Z') },
        ],
        baseProrata: 0,
      }),
    ).toBe(6);
  });

  test('the end date is exclusive at midnight and other days do not count', () => {
    expect(
      computeWorkEntryProrata({
        frequency: 'worked_hours',
        startDate: '2024-04-01',
        endDate: '2024-04-02',
        attendances: [
          { checkIn: new Date('2024-04-02T08:00:00Z'), checkOut: new Date('2024-04-02T12:00:00Z') },
        ],
        baseProrata: 0,
      }),
    ).toBe(0);
    expect(
      computeWorkEntryProrata({
        frequency: 'worked_hours',
        startDate: '2024-04-01',
        endDate: '2024-04-02',
        attendances: [],
        baseProrata: 0,
      }),
    ).toBe(0);
  });
});
