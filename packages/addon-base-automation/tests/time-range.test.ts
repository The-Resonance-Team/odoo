import { describe, expect, test } from 'bun:test';

import {
  TIME_RANGE_FACTORS,
  addDateRange,
  addMonths,
  computeTrgDateRangeData,
  cronIntervalForAutomations,
  cronWriteValues,
  dateRangeFactor,
  intervalMinutes,
  keepsTrgDateCalendar,
  onchangeTrgDateRange,
} from '../index';

// Odoo 20 source: odoo-old/addons/base_automation/models/base_automation.py.
const day = (value: string) => new Date(`${value}T00:00:00Z`);

describe('DATE_RANGE_FACTOR (:65-71)', () => {
  test('each unit in minutes, False is zero', () => {
    expect(TIME_RANGE_FACTORS).toEqual({ minutes: 1, hour: 60, day: 1440, month: 43200 });
    expect(dateRangeFactor('minutes')).toBe(1);
    expect(dateRangeFactor('hour')).toBe(60);
    expect(dateRangeFactor('day')).toBe(1440);
    expect(dateRangeFactor('month')).toBe(43200);
    expect(dateRangeFactor(false)).toBe(0);
  });
});

describe('DATE_RANGE relativedelta arithmetic (:57-63)', () => {
  test('days, hours and minutes are exact spans', () => {
    expect(addDateRange(day('2024-01-01'), 'day', 2)).toEqual(day('2024-01-03'));
    expect(addDateRange(day('2024-01-01'), 'day', -2)).toEqual(day('2023-12-30'));
    expect(addDateRange(new Date('2024-01-01T10:30:00Z'), 'hour', 1)).toEqual(
      new Date('2024-01-01T11:30:00Z'),
    );
    expect(addDateRange(new Date('2024-01-01T10:30:00Z'), 'minutes', -15)).toEqual(
      new Date('2024-01-01T10:15:00Z'),
    );
    expect(addDateRange(day('2024-01-01'), false, 5)).toEqual(day('2024-01-01'));
  });

  test('months clamp the day like dateutil', () => {
    expect(addMonths(new Date('2024-01-31T10:00:00Z'), 1)).toEqual(
      new Date('2024-02-29T10:00:00Z'),
    );
    expect(addMonths(new Date('2023-01-31T10:00:00Z'), 1)).toEqual(
      new Date('2023-02-28T10:00:00Z'),
    );
    expect(addMonths(new Date('2024-03-31T10:00:00Z'), -1)).toEqual(
      new Date('2024-02-29T10:00:00Z'),
    );
    expect(addDateRange(day('2024-01-31'), 'month', 1)).toEqual(day('2024-02-29'));
  });
});

describe('_get_cron_interval (:704-719)', () => {
  test('no time automation keeps the 4 hour default', () => {
    expect(cronIntervalForAutomations([])).toEqual({ number: 4, type: 'hours' });
  });

  test('10% of the smallest delay, from the Odoo scheduled action test', () => {
    // tests/test_automation.py test_scheduled_action_updates_for_timebased_automations
    expect(cronIntervalForAutomations([{ range: 2, rangeType: 'hour' }])).toEqual({
      number: 12,
      type: 'minutes',
    });
    expect(
      cronIntervalForAutomations([
        { range: 2, rangeType: 'hour' },
        { range: 1, rangeType: 'hour' },
      ]),
    ).toEqual({ number: 6, type: 'minutes' });
  });

  test('whole hours are expressed in hours and the interval is clamped', () => {
    expect(cronIntervalForAutomations([{ range: 10, rangeType: 'hour' }])).toEqual({
      number: 1,
      type: 'hours',
    });
    // 100 hours -> 6000 minutes -> 600 -> capped at 240 (4 hours)
    expect(cronIntervalForAutomations([{ range: 100, rangeType: 'hour' }])).toEqual({
      number: 4,
      type: 'hours',
    });
    // a tiny delay still yields at least one minute
    expect(cronIntervalForAutomations([{ range: 1, rangeType: 'minutes' }])).toEqual({
      number: 1,
      type: 'minutes',
    });
    // zero and unset delays are ignored
    expect(
      cronIntervalForAutomations([
        { range: 0, rangeType: 'hour' },
        { range: false, rangeType: 'hour' },
        { range: 5, rangeType: false },
      ]),
    ).toEqual({ number: 4, type: 'hours' });
  });
});

describe('_update_cron write values (:639-663)', () => {
  test('TIMEDELTA_TYPES durations in minutes (:73-79)', () => {
    expect(intervalMinutes({ number: 12, type: 'minutes' })).toBe(12);
    expect(intervalMinutes({ number: 4, type: 'hours' })).toBe(240);
    expect(intervalMinutes({ number: 1, type: 'days' })).toBe(1440);
    expect(intervalMinutes({ number: 1, type: 'weeks' })).toBe(10080);
    expect(intervalMinutes({ number: 1, type: 'months' })).toBe(43200);
  });

  test('the cron is active with automations and its interval only shrinks', () => {
    // 4 hours -> 12 minutes
    expect(
      cronWriteValues({
        hasAutomations: true,
        actual: { number: 4, type: 'hours' },
        next: { number: 12, type: 'minutes' },
      }),
    ).toEqual({ active: true, intervalNumber: 12, intervalType: 'minutes' });
    // 12 -> 6 minutes
    expect(
      cronWriteValues({
        hasAutomations: true,
        actual: { number: 12, type: 'minutes' },
        next: { number: 6, type: 'minutes' },
      }),
    ).toEqual({ active: true, intervalNumber: 6, intervalType: 'minutes' });
    // a longer delay leaves the interval alone
    expect(
      cronWriteValues({
        hasAutomations: true,
        actual: { number: 6, type: 'minutes' },
        next: { number: 12, type: 'minutes' },
      }),
    ).toEqual({ active: true });
    // an equal delay too
    expect(
      cronWriteValues({
        hasAutomations: true,
        actual: { number: 6, type: 'minutes' },
        next: { number: 6, type: 'minutes' },
      }),
    ).toEqual({ active: true });
    // no automation deactivates the cron but does not lengthen the interval
    expect(
      cronWriteValues({
        hasAutomations: false,
        actual: { number: 6, type: 'minutes' },
        next: { number: 4, type: 'hours' },
      }),
    ).toEqual({ active: false });
  });
});

describe('_onchange_trg_date_range_data (:330-335)', () => {
  test('a negative delay is negated and only on_time flips the mode', () => {
    // tests/test_automation.py test_computed_on_scheduled_action
    expect(onchangeTrgDateRange({ trigger: 'on_time', range: -2, mode: 'after' })).toEqual({
      range: 2,
      mode: 'before',
    });
    expect(onchangeTrgDateRange({ trigger: 'on_time', range: 3, mode: 'before' })).toEqual({
      range: 3,
      mode: 'before',
    });
    expect(onchangeTrgDateRange({ trigger: 'on_time', range: -3, mode: 'before' })).toEqual({
      range: 3,
      mode: 'after',
    });
    expect(onchangeTrgDateRange({ trigger: 'on_time', range: -2, mode: 'after' })).toEqual({
      range: 2,
      mode: 'before',
    });
    expect(onchangeTrgDateRange({ trigger: 'on_time_created', range: -2, mode: 'after' })).toEqual({
      range: 2,
      mode: 'after',
    });
  });
});

describe('_compute_trg_date_range_data (:337-348)', () => {
  test('non-time triggers clear everything', () => {
    expect(
      computeTrgDateRangeData({
        trigger: 'on_create',
        range: 2,
        rangeType: 'hour',
        rangeMode: 'before',
      }),
    ).toEqual({ range: false, rangeType: false, rangeMode: false });
  });

  test('defaults are hour and after; only on_time keeps before', () => {
    expect(
      computeTrgDateRangeData({
        trigger: 'on_time',
        range: 2,
        rangeType: false,
        rangeMode: false,
      }),
    ).toEqual({ range: 2, rangeType: 'hour', rangeMode: 'after' });
    expect(
      computeTrgDateRangeData({
        trigger: 'on_time',
        range: 2,
        rangeType: 'day',
        rangeMode: 'before',
      }),
    ).toEqual({ range: 2, rangeType: 'day', rangeMode: 'before' });
    // Odoo tests 'on_time_created' not in 'on_time' (a substring test): forced to after.
    expect(
      computeTrgDateRangeData({
        trigger: 'on_time_created',
        range: 2,
        rangeType: 'day',
        rangeMode: 'before',
      }),
    ).toEqual({ range: 2, rangeType: 'day', rangeMode: 'after' });
  });
});

describe('_compute_trg_date_calendar_id (:350-355)', () => {
  test('kept only for a time trigger, a date field and a day unit', () => {
    expect(keepsTrgDateCalendar({ trigger: 'on_time', hasDateField: true, rangeType: 'day' })).toBe(
      true,
    );
    expect(
      keepsTrgDateCalendar({ trigger: 'on_time', hasDateField: true, rangeType: 'hour' }),
    ).toBe(false);
    expect(
      keepsTrgDateCalendar({ trigger: 'on_time', hasDateField: false, rangeType: 'day' }),
    ).toBe(false);
    expect(
      keepsTrgDateCalendar({ trigger: 'on_create', hasDateField: true, rangeType: 'day' }),
    ).toBe(false);
  });
});
