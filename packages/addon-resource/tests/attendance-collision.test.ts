import { describe, expect, test } from 'bun:test';

import { checkVariableCalendarAttendances, type RecurrentAttendance } from '../index';

// Odoo 20 source:
// odoo-old/addons/resource/models/resource_calendar_attendance.py
// _check_attendances_variable_for_calendar :141-199, with the collision cases of
// odoo-old/addons/resource/tests/test_variable_resource_calendar.py
// (setup_collision :155-183, tests :185-309) and
// test_stress_check_collision.py.

const date = (year: number, month: number, day: number): Date =>
  new Date(Date.UTC(year, month - 1, day));

const line = (
  values: Partial<RecurrentAttendance> & Pick<RecurrentAttendance, 'id'>,
): RecurrentAttendance => ({
  hourFrom: 0,
  hourTo: 0,
  durationHours: 0,
  durationBased: false,
  dayofweek: '0',
  date: null,
  recurrency: false,
  recurrencyType: null,
  recurrencyInterval: null,
  recurrencyUntil: null,
  recurrencyExcludedOccurrences: null,
  ...values,
});

/**
 * Odoo setup_collision (:155-183):
 * R1: every day from 2025-01-02, 6-8h, until 2025-01-25
 * R2: every week from 2025-01-01, 8-16h, until 2025-01-31
 * R4: every 2 days from 2025-01-03, 16-17h, forever
 * R8: every 2 days from 2025-01-26, 2h duration based
 */
function setupCollision(): RecurrentAttendance[] {
  return [
    line({
      id: 1,
      hourFrom: 6,
      hourTo: 8,
      durationHours: 2,
      recurrency: true,
      date: date(2025, 1, 2),
      recurrencyType: 'days',
      recurrencyInterval: 1,
      recurrencyUntil: date(2025, 1, 25),
    }),
    line({
      id: 2,
      hourFrom: 8,
      hourTo: 16,
      durationHours: 8,
      recurrency: true,
      date: date(2025, 1, 1),
      recurrencyType: 'weeks',
      recurrencyInterval: 1,
      recurrencyUntil: date(2025, 1, 31),
    }),
    line({
      id: 4,
      hourFrom: 16,
      hourTo: 17,
      durationHours: 1,
      recurrency: true,
      date: date(2025, 1, 3),
      recurrencyType: 'days',
      recurrencyInterval: 2,
    }),
    line({
      id: 8,
      durationBased: true,
      durationHours: 2,
      recurrency: true,
      date: date(2025, 1, 26),
      recurrencyType: 'days',
      recurrencyInterval: 2,
    }),
  ];
}

describe('checkVariableCalendarAttendances (:141-199)', () => {
  test('an ad-hoc line overlapping a recurrence collision', () => {
    // test_collision_overlap_adhoc_recurrence (:185-196): R1 and R2 collide on
    // 2025-01-08, where the new 7-9h ad-hoc overlaps both.
    const adHoc = line({ id: 9, hourFrom: 7, hourTo: 9, durationHours: 2, date: date(2025, 1, 8) });
    expect(checkVariableCalendarAttendances([...setupCollision(), adHoc], new Set([9]))).toBe(
      'Issue on 2025-01-08:\nOverlap of attendances',
    );
  });

  test('a new recurrence overlapping another recurrence', () => {
    // test_collision_overlap_recurrence_recurrence (:197-211).
    const recurrence = line({
      id: 9,
      hourFrom: 7,
      hourTo: 9,
      durationHours: 2,
      recurrency: true,
      date: date(2025, 1, 8),
      recurrencyType: 'weeks',
      recurrencyInterval: 1,
    });
    expect(checkVariableCalendarAttendances([...setupCollision(), recurrence], new Set([9]))).toBe(
      'Issue on 2025-01-08:\nOverlap of attendances',
    );
  });

  test('two ad-hoc lines on the same date', () => {
    // test_collision_overlap_adhoc_adhoc (:212-230).
    const attendances = [
      line({ id: 1, hourFrom: 7, hourTo: 9, durationHours: 2, date: date(2024, 12, 31) }),
      line({ id: 2, hourFrom: 8, hourTo: 10, durationHours: 2, date: date(2024, 12, 31) }),
    ];
    expect(checkVariableCalendarAttendances(attendances, new Set([2]))).toBe(
      'Issue on 2024-12-31:\nOverlap of attendances',
    );
  });

  test('an ad-hoc line overlapping a recurrence', () => {
    // test_collision_overlap_recurrence_adhoc (:231-252).
    const attendances = [
      line({
        id: 1,
        hourFrom: 7,
        hourTo: 9,
        durationHours: 2,
        recurrency: true,
        date: date(2024, 12, 1),
        recurrencyType: 'days',
        recurrencyInterval: 1,
      }),
      line({ id: 2, hourFrom: 8, hourTo: 10, durationHours: 2, date: date(2024, 12, 31) }),
    ];
    expect(checkVariableCalendarAttendances(attendances, new Set([2]))).toBe(
      'Issue on 2024-12-31:\nOverlap of attendances',
    );
  });

  test('an ad-hoc duration pushing three colliding recurrences over 24 hours', () => {
    // test_collision_duration_adhoc_on_3recurrences (:253-277): on 2025-01-15
    // R1 (2h) + R2 (8h) + R4 (1h) = 11h, so 13.1h more is too much and 13h fits.
    const durationBased = setupCollision().map((attendance) => ({
      ...attendance,
      hourFrom: 0,
      hourTo: 0,
      durationBased: true,
    }));
    const tooLong = line({
      id: 9,
      durationBased: true,
      durationHours: 13.1,
      date: date(2025, 1, 15),
    });
    expect(checkVariableCalendarAttendances([...durationBased, tooLong], new Set([9]))).toBe(
      'Issue on 2025-01-15:\nTotal duration of attendances cannot exceed 24 hours',
    );
    const fits = line({ id: 9, durationBased: true, durationHours: 13, date: date(2025, 1, 15) });
    expect(checkVariableCalendarAttendances([...durationBased, fits], new Set([9]))).toBeNull();
  });

  test('an excluded occurrence is not a collision', () => {
    // test_exclusion_allows_new_adhoc_on_excluded_date (:325-345).
    const recurrence = line({
      id: 1,
      hourFrom: 8,
      hourTo: 12,
      durationHours: 4,
      recurrency: true,
      date: date(2025, 1, 1),
      recurrencyType: 'days',
      recurrencyInterval: 1,
      recurrencyExcludedOccurrences: ['2025-01-05'],
    });
    const adHoc = line({
      id: 2,
      hourFrom: 9,
      hourTo: 11,
      durationHours: 2,
      date: date(2025, 1, 5),
    });
    expect(checkVariableCalendarAttendances([recurrence, adHoc], new Set([2]))).toBeNull();
  });

  test('without the exclusion the same ad-hoc overlaps', () => {
    const recurrence = line({
      id: 1,
      hourFrom: 8,
      hourTo: 12,
      durationHours: 4,
      recurrency: true,
      date: date(2025, 1, 1),
      recurrencyType: 'days',
      recurrencyInterval: 1,
    });
    const adHoc = line({
      id: 2,
      hourFrom: 9,
      hourTo: 11,
      durationHours: 2,
      date: date(2025, 1, 5),
    });
    expect(checkVariableCalendarAttendances([recurrence, adHoc], new Set([2]))).toBe(
      'Issue on 2025-01-05:\nOverlap of attendances',
    );
  });

  test('non colliding dates have no issue', () => {
    const recurrence = line({
      id: 1,
      hourFrom: 8,
      hourTo: 12,
      durationHours: 4,
      recurrency: true,
      date: date(2025, 1, 3),
      recurrencyType: 'days',
      recurrencyInterval: 2,
    });
    const adHoc = line({
      id: 2,
      hourFrom: 9,
      hourTo: 11,
      durationHours: 2,
      date: date(2025, 1, 4),
    });
    expect(checkVariableCalendarAttendances([recurrence, adHoc], new Set([2]))).toBeNull();
  });

  test('a collision of a line that is not being saved is not validated', () => {
    // The tree only checks a collision when it involves an id being saved (:172-175).
    const attendances = [
      line({
        id: 1,
        hourFrom: 8,
        hourTo: 12,
        durationHours: 4,
        recurrency: true,
        date: date(2025, 1, 1),
        recurrencyType: 'days',
        recurrencyInterval: 1,
      }),
      line({
        id: 2,
        hourFrom: 9,
        hourTo: 11,
        durationHours: 2,
        recurrency: true,
        date: date(2025, 1, 5),
        recurrencyType: 'days',
        recurrencyInterval: 1,
      }),
    ];
    expect(checkVariableCalendarAttendances(attendances, new Set())).toBeNull();
    expect(checkVariableCalendarAttendances(attendances, new Set([2]))).toBe(
      'Issue on 2025-01-05:\nOverlap of attendances',
    );
  });

  test('ten mutually colliding recurrences hit the complexity cap', () => {
    // test_stress_10_colliding_recurrences_hits_cap: 2^10 - 1 nodes > 1000 (:159-162).
    const attendances = Array.from({ length: 10 }, (_, index) =>
      line({
        id: index + 1,
        durationBased: true,
        durationHours: 1,
        recurrency: true,
        date: date(2025, 1, 1),
        recurrencyType: 'days',
        recurrencyInterval: 1,
        recurrencyUntil: date(2025, 12, 31),
      }),
    );
    expect(checkVariableCalendarAttendances(attendances, new Set([1]))).toBe(
      'Too Complex Calendar',
    );
  });
});
