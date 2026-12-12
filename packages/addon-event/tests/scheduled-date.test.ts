import { describe, expect, test } from 'bun:test';

import type { IntervalUnit } from '../index';
import type { ExecuteScheduler, IntervalType } from '../mail';
import { computeMailState, computeScheduledDate, planExecute } from '../mail';

// Odoo 20 source: odoo-old/addons/event/models/event_mail.py (pinned
// 67611077d3ee)
//   _compute_scheduled_date :72-85
//   _compute_mail_state     :88-103
//   execute                 :110-125
// Odoo cases: odoo-old/addons/event/tests/test_event_mail_schedule.py
//   test_scheduled_date                       :848-900
//   test_scheduled_date_execution             :902-944
//   test_assert_initial_values                :109-151
//   test_scheduler_on_archived_cancelled_event :1044-1119

const dt = (iso: string): Date => new Date(iso);

describe('computeScheduledDate (_compute_scheduled_date, :72-81)', () => {
  const now = dt('2021-03-20T14:30:15Z');
  const start = dt('2021-03-21T14:30:15Z');
  const end = dt('2021-03-25T14:30:15Z');
  const cases: [IntervalType, IntervalUnit, number, Date][] = [
    ['after_sub', 'now', 3, now],
    ['after_sub', 'hours', 3, dt('2021-03-20T17:30:15Z')],
    ['after_sub', 'days', 3, dt('2021-03-23T14:30:15Z')],
    ['after_sub', 'weeks', 3, dt('2021-04-10T14:30:15Z')],
    ['after_sub', 'months', 3, dt('2021-06-20T14:30:15Z')],
    ['before_event', 'now', 3, start],
    ['before_event', 'hours', 3, dt('2021-03-21T11:30:15Z')],
    ['before_event', 'days', 3, dt('2021-03-18T14:30:15Z')],
    ['before_event', 'weeks', 3, dt('2021-02-28T14:30:15Z')],
    ['before_event', 'months', 3, dt('2020-12-21T14:30:15Z')],
    ['after_event_start', 'now', 3, start],
    ['after_event_start', 'hours', 3, dt('2021-03-21T17:30:15Z')],
    ['after_event_start', 'days', 3, dt('2021-03-24T14:30:15Z')],
    ['after_event_start', 'weeks', 3, dt('2021-04-11T14:30:15Z')],
    ['after_event_start', 'months', 3, dt('2021-06-21T14:30:15Z')],
    ['after_event', 'now', 3, end],
    ['after_event', 'hours', 3, dt('2021-03-25T17:30:15Z')],
    ['after_event', 'days', 3, dt('2021-03-28T14:30:15Z')],
    ['after_event', 'weeks', 3, dt('2021-04-15T14:30:15Z')],
    ['after_event', 'months', 3, dt('2021-06-25T14:30:15Z')],
    ['before_event_end', 'now', 3, end],
    ['before_event_end', 'hours', 3, dt('2021-03-25T11:30:15Z')],
    ['before_event_end', 'days', 3, dt('2021-03-22T14:30:15Z')],
    ['before_event_end', 'weeks', 3, dt('2021-03-04T14:30:15Z')],
    ['before_event_end', 'months', 3, dt('2020-12-25T14:30:15Z')],
  ];
  for (const [intervalType, intervalUnit, intervalNbr, expected] of cases) {
    test(`${intervalType} ${intervalUnit} ${intervalNbr}`, () => {
      expect(
        computeScheduledDate({
          intervalType,
          intervalUnit,
          intervalNbr,
          createDate: now,
          dateBegin: start,
          dateEnd: end,
        }),
      ).toEqual(expected);
    });
  }

  test('the microseconds are dropped before the interval is added', () => {
    expect(
      computeScheduledDate({
        intervalType: 'after_sub',
        intervalUnit: 'now',
        intervalNbr: 1,
        createDate: dt('2021-03-20T14:30:15.123456Z'),
        dateBegin: null,
        dateEnd: null,
      }),
    ).toEqual(now);
  });

  test('a missing event date gives Odoo False', () => {
    expect(
      computeScheduledDate({
        intervalType: 'before_event',
        intervalUnit: 'days',
        intervalNbr: 1,
        createDate: now,
        dateBegin: null,
        dateEnd: end,
      }),
    ).toBeNull();
  });

  test('month arithmetic clamps the day like relativedelta', () => {
    // Derived from dateutil: 2021-01-31 + 1 month is 2021-02-28.
    expect(
      computeScheduledDate({
        intervalType: 'after_sub',
        intervalUnit: 'months',
        intervalNbr: 1,
        createDate: dt('2021-01-31T10:00:00Z'),
        dateBegin: null,
        dateEnd: null,
      }),
    ).toEqual(dt('2021-02-28T10:00:00Z'));
  });
});

describe('computeMailState (_compute_mail_state, :88-103)', () => {
  const base = {
    errorDatetime: null,
    mailDone: false,
    eventKanbanState: 'normal',
    intervalType: 'before_event' as const,
  };

  test('a subscription scheduler is running (test_assert_initial_values:109-151)', () => {
    expect(computeMailState({ ...base, intervalType: 'after_sub' })).toBe('running');
  });

  test('an event scheduler is scheduled until done (test_assert_initial_values)', () => {
    expect(computeMailState(base)).toBe('scheduled');
    expect(computeMailState({ ...base, mailDone: true })).toBe('sent');
  });

  test('a cancelled event cancels its pending schedulers (test_scheduler_on_archived_cancelled_event)', () => {
    expect(computeMailState({ ...base, eventKanbanState: 'cancel' })).toBe('cancelled');
    expect(computeMailState({ ...base, eventKanbanState: 'cancel', mailDone: true })).toBe('sent');
  });

  test('an error wins over every other state', () => {
    // Derived from :91-92; the failure tests check error_datetime is set.
    expect(
      computeMailState({
        ...base,
        errorDatetime: dt('2021-03-20T14:30:15Z'),
        eventKanbanState: 'cancel',
      }),
    ).toBe('error');
  });
});

describe('planExecute (execute, :110-125)', () => {
  const now = dt('2021-03-20T14:30:15Z');
  const start = dt('2021-03-21T14:30:15Z');
  const end = dt('2021-03-25T14:30:15Z');
  const scheduler = (values: Partial<ExecuteScheduler>): ExecuteScheduler => ({
    id: 1,
    intervalType: 'before_event',
    mailDone: false,
    scheduledDate: new Date(start.getTime() - 2 * 3_600_000),
    eventIsMultiSlots: false,
    eventDateEnd: end,
    ...values,
  });

  // test_scheduled_date_execution:902-944, interval of 2 hours on start and end.
  const startCases: [IntervalType, Date, boolean][] = [
    ['before_event', dt('2021-03-21T11:30:15Z'), false], // 3h before start
    ['before_event', dt('2021-03-21T12:30:15Z'), true], // 2h before start
    ['before_event', dt('2021-03-25T14:30:15Z'), false], // event over
    ['after_event_start', dt('2021-03-21T15:30:15Z'), false], // 1h after start
    ['after_event_start', dt('2021-03-21T16:30:15Z'), true], // 2h after start
    ['after_event_start', dt('2021-03-25T14:30:15Z'), false], // event over
  ];
  for (const [intervalType, testNow, expected] of startCases) {
    test(`${intervalType} at ${testNow.toISOString()} → ${expected}`, () => {
      const scheduledDate =
        intervalType === 'before_event'
          ? new Date(start.getTime() - 2 * 3_600_000)
          : new Date(start.getTime() + 2 * 3_600_000);
      expect(planExecute([scheduler({ intervalType, scheduledDate })], testNow)[0]?.action).toBe(
        expected ? 'event' : 'skip',
      );
    });
  }

  test('after_event still runs once the event is over', () => {
    expect(
      planExecute(
        [
          scheduler({
            intervalType: 'after_event',
            scheduledDate: new Date(end.getTime() + 2 * 3_600_000),
          }),
        ],
        dt('2021-04-30T00:00:00Z'),
      )[0]?.action,
    ).toBe('event');
  });

  test('the done flag only skips event-based schedulers', () => {
    expect(planExecute([scheduler({ mailDone: true })], now)[0]?.action).toBe('skip');
    expect(
      planExecute([scheduler({ mailDone: true, intervalType: 'after_sub' })], now)[0]?.action,
    ).toBe('attendee');
  });

  test('a multi-slot event runs slot-based even when done', () => {
    expect(
      planExecute([scheduler({ eventIsMultiSlots: true, mailDone: true })], now)[0]?.action,
    ).toBe('slot');
  });
});
