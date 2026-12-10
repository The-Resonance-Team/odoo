import { describe, expect, test } from 'bun:test';
import {
  checkBreakDuration,
  checkValidity,
  checkValidityCheckInCheckOut,
} from '@odoo/addon-hr-attendance';

// Odoo 20 source: odoo-old/addons/hr_attendance/models/hr_attendance.py
// (pinned 67611077d3ee) and odoo-old/addons/hr_attendance/tests/.

describe('break duration', () => {
  const checkIn = new Date('2024-01-01T08:00:00Z');
  const checkOut = new Date('2024-01-01T17:00:00Z'); // 9 hours

  // _check_break_duration (:211-227). Odoo case:
  // test_break_duration_updates_worked_hours
  // (tests/test_hr_attendance_process.py:179-196) rejects -1 and 12 for a
  // 9-hour attendance.
  test('a negative break is refused', () => {
    expect(checkBreakDuration({ breakDuration: -1, checkIn, checkOut })).toBe(
      'Break duration cannot be negative.',
    );
  });

  test('a break needs a check-out', () => {
    expect(checkBreakDuration({ breakDuration: 0.5, checkIn, checkOut: null })).toBe(
      'You can only set a break duration once the employee has checked out.',
    );
    expect(checkBreakDuration({ breakDuration: 0, checkIn, checkOut: null })).toBeNull();
  });

  test('a break longer than the attendance is refused', () => {
    expect(checkBreakDuration({ breakDuration: 12, checkIn, checkOut })).toBe(
      'Breaks cannot be longer than the attendance time',
    );
    expect(checkBreakDuration({ breakDuration: 9, checkIn, checkOut })).toBeNull();
  });

  test('the comparison is at four digits', () => {
    expect(checkBreakDuration({ breakDuration: 9.00001, checkIn, checkOut })).toBeNull();
    expect(checkBreakDuration({ breakDuration: 9.0001, checkIn, checkOut })).toBe(
      'Breaks cannot be longer than the attendance time',
    );
  });
});

describe('check-in before check-out', () => {
  // _check_validity_check_in_check_out (:230-238). Odoo case:
  // test_attendance_in_before_out (tests/test_hr_attendance_constraints.py:26-33).
  test('a check-out before the check-in is refused', () => {
    expect(
      checkValidityCheckInCheckOut({
        checkIn: new Date('2024-02-10T12:00:00Z'),
        checkOut: new Date('2024-02-10T11:00:00Z'),
      }),
    ).toBe('"Check Out" time cannot be earlier than "Check In" time.');
  });

  test('equal or missing bounds pass', () => {
    const bound = new Date('2024-02-10T12:00:00Z');
    expect(checkValidityCheckInCheckOut({ checkIn: bound, checkOut: bound })).toBeNull();
    expect(checkValidityCheckInCheckOut({ checkIn: null, checkOut: bound })).toBeNull();
    expect(checkValidityCheckInCheckOut({ checkIn: bound, checkOut: null })).toBeNull();
  });
});

describe('validity against the employee attendances', () => {
  const previous = {
    id: 1,
    checkIn: new Date('2024-02-10T07:30:00Z'),
    checkOut: new Date('2024-02-10T09:00:00Z') as Date | null,
  };

  // _check_validity (:241-288). Odoo cases:
  // tests/test_hr_attendance_constraints.py:35-82.
  test('an overlap with the previous attendance is refused', () => {
    // test_attendance_1: 08:30-09:30 overlaps 07:30-09:00.
    expect(
      checkValidity({
        id: 2,
        employeeName: 'Jacky',
        checkIn: new Date('2024-02-10T08:30:00Z'),
        checkOut: new Date('2024-02-10T09:30:00Z'),
        others: [previous],
      }),
    ).toBe(
      'Cannot create new attendance record for Jacky, the employee was already checked in on 2024-02-10 07:30:00',
    );
  });

  test('a second open attendance is refused', () => {
    // test_attendance_no_check_out: an open 10:00 attendance exists.
    expect(
      checkValidity({
        id: 2,
        employeeName: 'Jacky',
        checkIn: new Date('2024-02-10T11:00:00Z'),
        checkOut: null,
        others: [{ id: 1, checkIn: new Date('2024-02-10T10:00:00Z'), checkOut: null }],
      }),
    ).toBe(
      "Cannot create new attendance record for Jacky, the employee hasn't checked out since 2024-02-10 10:00:00",
    );
  });

  test('closing an open attendance inside another one is refused', () => {
    // test_new_attendances: the open 10:00 attendance is closed at 11:30
    // while a 11:00-12:00 attendance exists.
    expect(
      checkValidity({
        id: 1,
        employeeName: 'Jacky',
        checkIn: new Date('2024-02-10T10:00:00Z'),
        checkOut: new Date('2024-02-10T11:30:00Z'),
        others: [
          { id: 1, checkIn: new Date('2024-02-10T10:00:00Z'), checkOut: null },
          {
            id: 2,
            checkIn: new Date('2024-02-10T11:00:00Z'),
            checkOut: new Date('2024-02-10T12:00:00Z'),
          },
        ],
      }),
    ).toBe(
      'Cannot create new attendance record for Jacky, the employee was already checked in on 2024-02-10 11:00:00',
    );
  });

  test('a check-in equal to the previous one still overlaps', () => {
    expect(
      checkValidity({
        id: 2,
        employeeName: 'Jacky',
        checkIn: new Date('2024-02-10T07:30:00Z'),
        checkOut: new Date('2024-02-10T08:00:00Z'),
        others: [previous],
      }),
    ).toBe(
      'Cannot create new attendance record for Jacky, the employee was already checked in on 2024-02-10 07:30:00',
    );
  });

  test('a non-overlapping attendance passes', () => {
    expect(
      checkValidity({
        id: 2,
        employeeName: 'Jacky',
        checkIn: new Date('2024-02-10T09:00:00Z'),
        checkOut: new Date('2024-02-10T10:00:00Z'),
        others: [previous],
      }),
    ).toBeNull();
  });

  test('the message uses the given datetime formatter', () => {
    // test_overlap_error_names_conflicting_check_in
    // (tests/test_hr_attendance_constraints.py:69-82) asserts the formatted
    // check-in is in the error.
    const message = checkValidity({
      id: 2,
      employeeName: 'Overlap',
      checkIn: new Date('2024-02-05T10:00:00Z'),
      checkOut: new Date('2024-02-05T13:00:00Z'),
      others: [
        {
          id: 1,
          checkIn: new Date('2024-02-05T07:30:00Z'),
          checkOut: new Date('2024-02-05T12:00:00Z'),
        },
      ],
      formatDateTime: (value) => `F(${value.toISOString()})`,
    });
    expect(message).toContain('F(2024-02-05T07:30:00.000Z)');
  });

  test('the time rule pipeline skips the check', () => {
    expect(
      checkValidity({
        id: 2,
        employeeName: 'Jacky',
        checkIn: new Date('2024-02-10T08:30:00Z'),
        checkOut: new Date('2024-02-10T09:30:00Z'),
        others: [previous],
        skipTimeRules: true,
      }),
    ).toBeNull();
  });
});
