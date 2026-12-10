import { describe, expect, test } from 'bun:test';

import { computeTimeRuleTimeRange, floatToTime, formatTimeOfDay, TIME_MAX } from '../index';

// Odoo 20 source: odoo-old/odoo/tools/date_utils.py:77-90 (float_to_time) and
// odoo-old/addons/hr_holidays/models/hr_leave.py:272-281
// (_compute_time_rule_time_range).

describe('floatToTime (date_utils.py:77-90)', () => {
  test('whole and fractional hours', () => {
    expect(floatToTime(0)).toEqual({ hour: 0, minute: 0 });
    expect(floatToTime(8)).toEqual({ hour: 8, minute: 0 });
    expect(floatToTime(8.5)).toEqual({ hour: 8, minute: 30 });
    expect(floatToTime(8.25)).toEqual({ hour: 8, minute: 15 });
  });

  test('rounded minutes carry into the hour', () => {
    // 16.9959 -> 59.75 minutes -> 60 -> 17:00.
    expect(floatToTime(16.9959)).toEqual({ hour: 17, minute: 0 });
    expect(floatToTime(8.999)).toEqual({ hour: 9, minute: 0 });
  });

  test('24 hours is time.max', () => {
    expect(floatToTime(24)).toEqual(TIME_MAX);
    expect(TIME_MAX).toEqual({ hour: 23, minute: 59 });
    expect(floatToTime(23.999)).toEqual(TIME_MAX);
  });

  test('a value outside a day throws, like Python time()', () => {
    expect(() => floatToTime(25)).toThrow(RangeError);
    expect(() => floatToTime(-1)).toThrow(RangeError);
  });
});

describe('formatTimeOfDay', () => {
  test('pads to HH:MM', () => {
    expect(formatTimeOfDay({ hour: 8, minute: 5 })).toBe('08:05');
    expect(formatTimeOfDay({ hour: 23, minute: 59 })).toBe('23:59');
  });
});

describe('computeTimeRuleTimeRange (_compute_time_rule_time_range, :272-281)', () => {
  test('a plain leave has no range', () => {
    expect(
      computeTimeRuleTimeRange({
        requestHourFrom: 8,
        requestHourTo: 17,
        isTimeRuleTrimmed: false,
        hasSourceLeave: false,
      }),
    ).toBeNull();
  });

  test('a trimmed leave shows its hours', () => {
    expect(
      computeTimeRuleTimeRange({
        requestHourFrom: 8.5,
        requestHourTo: 12,
        isTimeRuleTrimmed: true,
        hasSourceLeave: false,
      }),
    ).toBe('08:30 → 12:00');
  });

  test('a rule output shows its hours', () => {
    expect(
      computeTimeRuleTimeRange({
        requestHourFrom: 8,
        requestHourTo: 24,
        isTimeRuleTrimmed: false,
        hasSourceLeave: true,
      }),
    ).toBe('08:00 → 23:59');
  });
});
