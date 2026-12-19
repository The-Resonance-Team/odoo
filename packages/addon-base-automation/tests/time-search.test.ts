import { describe, expect, test } from 'bun:test';

import { computeTimeSearchPlan, filterCalendarRecords } from '../index';

// Odoo 20 source: odoo-old/addons/base_automation/models/base_automation.py
//   _search_time_based_automation_records :1077-1158
const at = (value: string) => new Date(value);

describe('computeTimeSearchPlan (:1077-1158)', () => {
  const base = {
    until: at('2024-03-15T12:00:00Z'),
    lastRun: at('2024-03-10T00:00:00Z'),
    range: 2,
    rangeType: 'day',
    rangeMode: 'after',
    isDateAutomationLast: false,
    today: at('2024-06-24T15:30:00Z'),
  } as const;

  test('datetime fields use an inclusive lower and exclusive upper bound', () => {
    expect(computeTimeSearchPlan({ ...base, fieldType: 'datetime' })).toEqual({
      window: {
        lower: at('2024-03-08T00:00:00Z'),
        lowerInclusive: true,
        upper: at('2024-03-13T12:00:00Z'),
        upperInclusive: false,
      },
    });
  });

  test('date fields compare whole days, exclusive lower and inclusive upper', () => {
    expect(computeTimeSearchPlan({ ...base, fieldType: 'date' })).toEqual({
      window: {
        lower: at('2024-03-08T00:00:00Z'),
        lowerInclusive: false,
        upper: at('2024-03-13T00:00:00Z'),
        upperInclusive: true,
      },
    });
  });

  test('before mode adds the delay instead of subtracting it', () => {
    expect(computeTimeSearchPlan({ ...base, fieldType: 'datetime', rangeMode: 'before' })).toEqual({
      window: {
        lower: at('2024-03-12T00:00:00Z'),
        lowerInclusive: true,
        upper: at('2024-03-17T12:00:00Z'),
        upperInclusive: false,
      },
    });
  });

  test('months clamp the day like relativedelta', () => {
    expect(
      computeTimeSearchPlan({
        ...base,
        until: at('2024-03-31T00:00:00Z'),
        lastRun: at('2024-01-31T00:00:00Z'),
        range: 1,
        rangeType: 'month',
        fieldType: 'datetime',
      }),
    ).toEqual({
      window: {
        lower: at('2023-12-31T00:00:00Z'),
        lowerInclusive: true,
        upper: at('2024-02-29T00:00:00Z'),
        upperInclusive: false,
      },
    });
  });

  test('a missing last run uses the epoch default', () => {
    expect(
      computeTimeSearchPlan({
        ...base,
        lastRun: null,
        range: 1,
        rangeType: 'month',
        fieldType: 'datetime',
      }),
    ).toEqual({
      window: {
        lower: at('1969-12-01T00:00:00Z'),
        lowerInclusive: true,
        upper: at('2024-02-15T12:00:00Z'),
        upperInclusive: false,
      },
    });
  });

  test('date_automation_last adds the create_date fallback', () => {
    const datePlan = computeTimeSearchPlan({
      ...base,
      fieldType: 'date',
      isDateAutomationLast: true,
    });
    expect(datePlan.createDateWindow).toEqual({
      lower: at('2024-03-08T00:00:00Z'),
      lowerInclusive: false,
      // relative_until.today(): the current date, not relative_until's day
      upper: at('2024-06-24T00:00:00Z'),
      upperInclusive: true,
    });
    const datetimePlan = computeTimeSearchPlan({
      ...base,
      fieldType: 'datetime',
      isDateAutomationLast: true,
    });
    expect(datetimePlan.createDateWindow).toEqual({
      lower: at('2024-03-08T00:00:00Z'),
      lowerInclusive: true,
      upper: at('2024-03-13T12:00:00Z'),
      upperInclusive: false,
    });
  });
});

describe('filterCalendarRecords (calendar branch :1110-1148)', () => {
  const until = at('2024-06-24T00:00:00Z');
  const lastRun = at('2024-06-20T00:00:00Z');
  const addDays = (days: number, value: Date) => new Date(value.getTime() + days * 86_400_000);

  test('no planned working days keeps no record (Odoo no-working-days test)', () => {
    // tests/test_automation.py test_search_time_based_automation_records_with_no_working_days
    const records = [{ id: 1, date: at('2024-06-24T00:00:00Z'), calendarId: 1 }];
    expect(
      filterCalendarRecords({
        records,
        dateRange: 1,
        until,
        lastRun,
        planDays: () => false,
        getCalendarId: (record) => record.calendarId,
        getRecordDate: (record) => record.date,
      }),
    ).toEqual([]);
  });

  test('keeps past_last_run <= record < past_until', () => {
    const records = [
      { id: 1, date: at('2024-06-20T00:00:00Z'), calendarId: 1 }, // before
      { id: 2, date: at('2024-06-21T00:00:00Z'), calendarId: 1 }, // lower bound, kept
      { id: 3, date: at('2024-06-24T23:59:00Z'), calendarId: 1 }, // inside
      { id: 4, date: at('2024-06-25T00:00:00Z'), calendarId: 1 }, // upper bound, excluded
      { id: 5, date: null, calendarId: 1 }, // unset
    ];
    const filtered = filterCalendarRecords({
      records,
      dateRange: 1,
      until,
      lastRun,
      planDays: addDays,
      getCalendarId: (record) => record.calendarId,
      getRecordDate: (record) => record.date,
    });
    expect(filtered.map((record) => record.id)).toEqual([2, 3]);
  });

  test('planDays is cached per calendar and skipped for unset dates', () => {
    const calls: string[] = [];
    const planDays = (days: number, value: Date) => {
      calls.push(value.toISOString());
      return addDays(days, value);
    };
    filterCalendarRecords({
      records: [
        { id: 1, date: at('2024-06-24T00:00:00Z'), calendarId: 1 },
        { id: 2, date: at('2024-06-24T00:00:00Z'), calendarId: 1 },
        { id: 3, date: null, calendarId: 1 },
        { id: 4, date: at('2024-06-24T00:00:00Z'), calendarId: 2 },
      ],
      dateRange: 1,
      until,
      lastRun,
      planDays,
      getCalendarId: (record) => record.calendarId,
      getRecordDate: (record) => record.date,
    });
    // two calls (until then last_run) for calendar 1, two for calendar 2
    expect(calls).toEqual([
      until.toISOString(),
      lastRun.toISOString(),
      until.toISOString(),
      lastRun.toISOString(),
    ]);
  });
});
