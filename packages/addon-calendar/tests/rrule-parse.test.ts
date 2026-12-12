import { describe, expect, test } from 'bun:test';

import {
  computeUntilDate,
  freqToRrule,
  freqToSelect,
  parseRrule,
  RRULE_WEEKDAYS,
  weekdayToField,
} from '../index';

// Odoo 20 source: odoo-old/addons/calendar/models/calendar_recurrence.py
//   freq_to_select :81-82, freq_to_rrule :85-86, weekday_to_field :89-90,
//   _rrule_parse :398-446, _inverse_rrule :218-226.
// Odoo cases: odoo-old/addons/calendar/tests/test_recurrence_rule.py
//   TestRruleUntilTimezone :9-38, test_event_recurrence.py
//   test_change_week_day_rrule :529, test_rrule_x_params :535,
//   test_rrule_x_params_no_rrule_prefix :540.

describe('frequency and weekday mappings', () => {
  // :19-43 and :81-90.
  test('each selection maps to its dateutil frequency and back', () => {
    for (const freq of ['daily', 'weekly', 'monthly', 'yearly'] as const) {
      expect(freqToSelect(freqToRrule(freq))).toBe(freq);
    }
    expect(freqToRrule('weekly')).toBe('WEEKLY');
  });

  test('weekday index to field name, 0 is Monday', () => {
    expect(weekdayToField(0)).toBe('mon');
    expect(weekdayToField(6)).toBe('sun');
    expect(weekdayToField(7)).toBeNull();
    expect(weekdayToField(-1)).toBeNull();
  });

  test('the selection-to-dateutil weekday map', () => {
    expect(RRULE_WEEKDAYS.MON).toBe('MO');
    expect(RRULE_WEEKDAYS.SUN).toBe('SU');
  });
});

describe('parseRrule', () => {
  test('reads back a weekly rule from an RRULE string', () => {
    // test_change_week_day_rrule :529: 'FREQ=WEEKLY;COUNT=3;BYDAY=WE' from TU to WE.
    const parsed = parseRrule('FREQ=WEEKLY;COUNT=3;BYDAY=WE');
    expect(parsed.rruleType).toBe('weekly');
    expect(parsed.count).toBe(3);
    expect(parsed.interval).toBe(1);
    expect(parsed.weekdayFlags?.wed).toBe(true);
    expect(parsed.weekdayFlags?.tue).toBe(false);
    expect(parsed.endType).toBe('count');
  });

  test('skips X- RRULE extensions anywhere in the string', () => {
    // test_rrule_x_params :535.
    const parsed = parseRrule(
      'RRULE;X-EVOLUTION-ENDDATE=20191112;X-OTHER-PARAM=0:X-AMAZING=1;FREQ=WEEKLY;COUNT=3;X-MAIL-special=1;BYDAY=WE;X-RELATIVE=True',
    );
    expect(parsed.rruleType).toBe('weekly');
    expect(parsed.weekdayFlags?.wed).toBe(true);
    expect(parsed.weekdayFlags?.tue).toBe(false);
    expect(parsed.count).toBe(3);
  });

  test('works without the RRULE prefix', () => {
    // test_rrule_x_params_no_rrule_prefix :540.
    const parsed = parseRrule(
      'X-EVOLUTION-ENDDATE=20371102T114500Z:FREQ=WEEKLY;COUNT=720;BYDAY=MO',
    );
    expect(parsed.rruleType).toBe('weekly');
    expect(parsed.weekdayFlags?.mon).toBe(true);
    expect(parsed.weekdayFlags?.tue).toBe(false);
    expect(parsed.count).toBe(720);
  });

  test('a monthly BYDAY with a position is a monthly day rule', () => {
    // _rrule_parse :429-435.
    const parsed = parseRrule('FREQ=MONTHLY;COUNT=3;BYDAY=3TU');
    expect(parsed.rruleType).toBe('monthly');
    expect(parsed.monthBy).toBe('day');
    expect(parsed.weekday).toBe('TUE');
    expect(parsed.byday).toBe('3');
  });

  test('a monthly BYMONTHDAY is a monthly date rule', () => {
    // _rrule_parse :437-439.
    const parsed = parseRrule('FREQ=MONTHLY;BYMONTHDAY=15;COUNT=3');
    expect(parsed.rruleType).toBe('monthly');
    expect(parsed.monthBy).toBe('date');
    expect(parsed.day).toBe(15);
  });

  test('no count and no until is an endless rule', () => {
    const parsed = parseRrule('FREQ=DAILY;INTERVAL=2');
    expect(parsed.endType).toBe('forever');
    expect(parsed.count).toBeNull();
    expect(parsed.until).toBeNull();
    expect(parsed.interval).toBe(2);
    // Odoo only writes the weekday and month-day values it parsed.
    expect(parsed.weekdayFlags).toBeNull();
    expect(parsed.monthBy).toBeNull();
    expect(parsed.day).toBeNull();
  });

  test('an unknown FREQ raises like freq_to_select', () => {
    expect(() => parseRrule('FREQ=HOURLY')).toThrow('unsupported RRULE frequency HOURLY');
  });
});

describe('computeUntilDate', () => {
  // test_until_conversion :11-38: a UTC UNTIL is converted to the recurrence
  // timezone before its date is stored; a naive UNTIL keeps its date.
  const cases: readonly [string, string, string, string][] = [
    [
      'UTC-3: Oct 25 local',
      'FREQ=WEEKLY;BYDAY=TH;UNTIL=20231026T025959Z',
      'America/Argentina/Buenos_Aires',
      '2023-10-25',
    ],
    ['UTC: Oct 26', 'FREQ=WEEKLY;BYDAY=TH;UNTIL=20231026T025959Z', 'UTC', '2023-10-26'],
    [
      'UTC+5:30: Oct 26',
      'FREQ=WEEKLY;BYDAY=TH;UNTIL=20231026T025959Z',
      'Asia/Kolkata',
      '2023-10-26',
    ],
    [
      'UTC+5:30 crossing midnight',
      'FREQ=WEEKLY;BYDAY=TH;UNTIL=20231025T185959Z',
      'Asia/Kolkata',
      '2023-10-26',
    ],
    [
      'naive UNTIL',
      'FREQ=WEEKLY;BYDAY=TH;UNTIL=20231026T025959',
      'America/Argentina/Buenos_Aires',
      '2023-10-26',
    ],
    [
      'date-only UNTIL',
      'FREQ=WEEKLY;BYDAY=TH;UNTIL=20231026',
      'America/Argentina/Buenos_Aires',
      '2023-10-26',
    ],
  ];
  for (const [label, rule, timeZone, expected] of cases) {
    test(label, () => {
      const parsed = parseRrule(rule);
      expect(parsed.until).not.toBeNull();
      expect(computeUntilDate(parsed.until!, parsed.untilIsUtc, timeZone)).toBe(expected);
    });
  }
});
