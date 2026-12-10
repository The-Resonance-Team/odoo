import { describe, expect, test } from 'bun:test';

import { checkVariableCalendarAttendances, type RecurrentAttendance } from '../index';

// Odoo 20 source:
// odoo-old/addons/resource/models/resource_calendar_attendance.py (pinned
// 67611077d3ee): _check_attendances_variable_for_calendar :141-199,
// _format_attendance :91-100. Cases follow
// odoo-old/addons/resource/tests/test_variable_resource_calendar.py
// (setup_collision :159-183 and the collision tests :185-309) and
// odoo-old/addons/resource/tests/test_stress_check_collision.py.

const date = (year: number, month: number, dayOfMonth: number): Date =>
  new Date(Date.UTC(year, month - 1, dayOfMonth));

const line = (values: Partial<RecurrentAttendance> & { id: number }): RecurrentAttendance => ({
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
 * The four recurrences of Odoo's setup_collision:
 * R1 daily 6-8 from 2025-01-02 until 01-25,
 * R2 weekly 8-16 from 2025-01-01 until 01-31,
 * R4 every 2 days 16-17 from 2025-01-03 (forever),
 * R8 every 2 days, 2 hours, from 2025-01-26 (forever).
 */
const setupCollision = (): RecurrentAttendance[] => [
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

describe('checkVariableCalendarAttendances (:141-199)', () => {
  test('ad-hoc overlapping a recurrence', () => {
    // test_collision_overlap_adhoc_recurrence (:185-195): a 7-9 ad-hoc on
    // 2025-01-08 meets R1 6-8 and R2 8-16.
    const adHoc = line({
      id: 32,
      hourFrom: 7,
      hourTo: 9,
      durationHours: 2,
      date: date(2025, 1, 8),
    });
    expect(checkVariableCalendarAttendances([...setupCollision(), adHoc], new Set([32]))).toBe(
      'Issue on 2025-01-08:\nOverlap of attendances',
    );
  });

  test('recurrence overlapping a recurrence', () => {
    // test_collision_overlap_recurrence_recurrence (:197-210): a weekly 7-9
    // recurrence from 2025-01-08.
    const recurring = line({
      id: 32,
      hourFrom: 7,
      hourTo: 9,
      durationHours: 2,
      recurrency: true,
      date: date(2025, 1, 8),
      recurrencyType: 'weeks',
      recurrencyInterval: 1,
    });
    expect(checkVariableCalendarAttendances([...setupCollision(), recurring], new Set([32]))).toBe(
      'Issue on 2025-01-08:\nOverlap of attendances',
    );
  });

  test('ad-hoc overlapping an ad-hoc', () => {
    // test_collision_overlap_adhoc_adhoc (:212-229).
    const first = line({
      id: 1,
      hourFrom: 7,
      hourTo: 9,
      durationHours: 2,
      date: date(2024, 12, 31),
    });
    const second = line({
      id: 2,
      hourFrom: 8,
      hourTo: 10,
      durationHours: 2,
      date: date(2024, 12, 31),
    });
    expect(checkVariableCalendarAttendances([first, second], new Set([2]))).toBe(
      'Issue on 2024-12-31:\nOverlap of attendances',
    );
  });

  test('ad-hoc overlapping a recurrence on its date', () => {
    // test_collision_overlap_recurrence_adhoc (:231-251).
    const recurring = line({
      id: 1,
      hourFrom: 7,
      hourTo: 9,
      durationHours: 2,
      recurrency: true,
      date: date(2024, 12, 1),
      recurrencyType: 'days',
      recurrencyInterval: 1,
    });
    const adHoc = line({
      id: 2,
      hourFrom: 8,
      hourTo: 10,
      durationHours: 2,
      date: date(2024, 12, 31),
    });
    expect(checkVariableCalendarAttendances([recurring, adHoc], new Set([2]))).toBe(
      'Issue on 2024-12-31:\nOverlap of attendances',
    );
  });

  test('a day gathering three recurrences plus an ad-hoc exceeds 24 hours', () => {
    // test_collision_duration_adhoc_on_3recurrences (:253-277): on
    // 2025-01-15 R1 + R2 + R4 = 11h; 13.1h more is too much, 13h is exactly 24.
    const durationBased = setupCollision().map((attendance) => ({
      ...attendance,
      durationBased: true,
    }));
    const tooLong = line({
      id: 32,
      durationBased: true,
      durationHours: 13.1,
      date: date(2025, 1, 15),
    });
    expect(checkVariableCalendarAttendances([...durationBased, tooLong], new Set([32]))).toBe(
      'Issue on 2025-01-15:\nTotal duration of attendances cannot exceed 24 hours',
    );
    const exactly = line({
      id: 33,
      durationBased: true,
      durationHours: 13,
      date: date(2025, 1, 15),
    });
    expect(checkVariableCalendarAttendances([...durationBased, exactly], new Set([33]))).toBeNull();
  });

  test('an excluded occurrence does not collide', () => {
    // test_exclusion_allows_new_adhoc_on_excluded_date (:325-343).
    const recurring = line({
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
    expect(checkVariableCalendarAttendances([recurring, adHoc], new Set([2]))).toBeNull();
    const withoutExclusion = { ...recurring, recurrencyExcludedOccurrences: null };
    expect(checkVariableCalendarAttendances([withoutExclusion, adHoc], new Set([2]))).toBe(
      'Issue on 2025-01-05:\nOverlap of attendances',
    );
  });

  test('only collisions involving a saved id are reported', () => {
    // :165-167: ids_to_check.isdisjoint(new_ids) skips the check.
    const recurring = line({
      id: 1,
      hourFrom: 8,
      hourTo: 12,
      durationHours: 4,
      recurrency: true,
      date: date(2025, 1, 1),
      recurrencyType: 'days',
      recurrencyInterval: 1,
    });
    const other = line({
      id: 2,
      hourFrom: 9,
      hourTo: 11,
      durationHours: 2,
      recurrency: true,
      date: date(2025, 1, 5),
      recurrencyType: 'days',
      recurrencyInterval: 1,
    });
    expect(checkVariableCalendarAttendances([recurring, other], new Set([2]))).not.toBeNull();
    expect(checkVariableCalendarAttendances([recurring, other], new Set())).toBeNull();
  });
});

describe('the collision tree cap (test_stress_check_collision.py)', () => {
  const colliding = (count: number): RecurrentAttendance[] =>
    Array.from({ length: count }, (_, index) =>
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

  test('nine mutually colliding recurrences build 511 nodes without an issue', () => {
    const attendances = colliding(9);
    expect(
      checkVariableCalendarAttendances(attendances, new Set(attendances.map((a) => a.id))),
    ).toBeNull();
  });

  test('ten mutually colliding recurrences hit the 1000 node cap', () => {
    // :160-162 raises UserError("Too Complex Calendar").
    const attendances = colliding(10);
    expect(
      checkVariableCalendarAttendances(attendances, new Set(attendances.map((a) => a.id))),
    ).toBe('Too Complex Calendar');
  });
});
