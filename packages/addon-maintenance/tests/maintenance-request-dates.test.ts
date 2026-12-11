import { describe, expect, test } from 'bun:test';

import {
  REPEAT_INTERVAL_MESSAGE,
  SCHEDULE_BOTH_MESSAGE,
  SCHEDULE_ORDER_MESSAGE,
  checkRepeatInterval,
  checkScheduleInterval,
  compareRequestOrder,
  computeDuration,
  computeRecurringMaintenance,
  computeScheduleEnd,
} from '../index';

// Odoo 20 source: odoo-old/addons/maintenance/models/maintenance.py (pinned
// 67611077d3ee), maintenance.request at lines 244 and 339-365. Odoo cases:
// addons/maintenance/tests/test_maintenance.py
// (test_maintenance_request_default_schedule_dates,
// test_schedule_date_and_end_must_be_set_together) and
// addons/maintenance/tests/test_calendar_with_recurrence.py
// (test_dblclick_event_from_calendar asserts a 2-hour duration).

describe('computeScheduleEnd (_compute_schedule_end, :348-350)', () => {
  test('the end is one hour after the start', () => {
    // test_maintenance_request_default_schedule_dates:
    // schedule_end == schedule_date + timedelta(hours=1).
    expect(computeScheduleEnd('2026-01-05 09:00:00')).toBe('2026-01-05 10:00:00');
  });

  test('no start means no end', () => {
    expect(computeScheduleEnd(null)).toBeNull();
  });
});

describe('computeDuration (_compute_duration, :353-359)', () => {
  test('the difference is in hours', () => {
    expect(computeDuration('2026-01-05 09:00:00', '2026-01-05 11:00:00')).toBe(2);
  });

  test('the result is rounded to two decimals', () => {
    expect(computeDuration('2026-01-05 09:00:00', '2026-01-05 09:07:00')).toBe(0.12);
    // Binary ties round half-even like Python: 0.125 -> 0.12, 1.125 -> 1.12.
    expect(computeDuration('2026-01-05 09:00:00', '2026-01-05 09:07:30')).toBe(0.12);
    expect(computeDuration('2026-01-05 09:00:00', '2026-01-05 10:07:30')).toBe(1.12);
  });

  test('a missing bound means zero', () => {
    expect(computeDuration(null, '2026-01-05 11:00:00')).toBe(0);
    expect(computeDuration('2026-01-05 09:00:00', null)).toBe(0);
  });
});

describe('checkScheduleInterval (_check_schedule_interval, :340-345)', () => {
  test('both bounds or neither', () => {
    // test_schedule_date_and_end_must_be_set_together.
    expect(checkScheduleInterval({ scheduleDate: '2026-01-05 09:00:00', scheduleEnd: null })).toBe(
      SCHEDULE_BOTH_MESSAGE,
    );
    expect(checkScheduleInterval({ scheduleDate: null, scheduleEnd: '2026-01-05 09:00:00' })).toBe(
      SCHEDULE_BOTH_MESSAGE,
    );
    expect(checkScheduleInterval({ scheduleDate: null, scheduleEnd: null })).toBeNull();
  });

  test('the end cannot be before the start', () => {
    expect(
      checkScheduleInterval({
        scheduleDate: '2026-01-05 10:00:00',
        scheduleEnd: '2026-01-05 09:00:00',
      }),
    ).toBe(SCHEDULE_ORDER_MESSAGE);
  });

  test('equal bounds are valid', () => {
    expect(
      checkScheduleInterval({
        scheduleDate: '2026-01-05 09:00:00',
        scheduleEnd: '2026-01-05 09:00:00',
      }),
    ).toBeNull();
  });
});

describe('checkRepeatInterval (_check_repeat_interval, :362-365)', () => {
  test('an interval below one is rejected', () => {
    expect(checkRepeatInterval(0)).toBe(REPEAT_INTERVAL_MESSAGE);
    expect(checkRepeatInterval(-1)).toBe(REPEAT_INTERVAL_MESSAGE);
  });

  test('one or more is valid', () => {
    expect(checkRepeatInterval(1)).toBeNull();
    expect(checkRepeatInterval(4)).toBeNull();
  });
});

describe('compareRequestOrder (_order = "id desc", :244)', () => {
  test('the higher id comes first', () => {
    expect(compareRequestOrder(9n, 4n)).toBe(-1);
    expect(compareRequestOrder(4n, 9n)).toBe(1);
    expect(compareRequestOrder(4n, 4n)).toBe(0);
  });
});

describe('computeRecurringMaintenance (_compute_recurring_maintenance, :426-429)', () => {
  test('a non-preventive request is never recurring', () => {
    expect(
      computeRecurringMaintenance({ maintenanceType: 'corrective', recurringMaintenance: true }),
    ).toBe(false);
    expect(
      computeRecurringMaintenance({ maintenanceType: 'corrective', recurringMaintenance: false }),
    ).toBe(false);
  });

  test('a preventive request keeps its value', () => {
    expect(
      computeRecurringMaintenance({ maintenanceType: 'preventive', recurringMaintenance: true }),
    ).toBe(true);
    expect(
      computeRecurringMaintenance({ maintenanceType: 'preventive', recurringMaintenance: false }),
    ).toBe(false);
  });
});
