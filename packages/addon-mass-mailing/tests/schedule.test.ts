import { describe, expect, test } from 'bun:test';

import {
  computeCalendarDate,
  computeNextDeparture,
  computeQueueTriggerDates,
  computeScheduleDate,
  planCancel,
  planLaunch,
  planScheduleAction,
  planScheduleWizard,
} from '../index';

const at = (hour: number, minute = 0): Date => new Date(Date.UTC(2023, 1, 17, hour, minute));

describe('_compute_schedule_date (mailing.py:489-493)', () => {
  test('no date when sending now or unset', () => {
    expect(computeScheduleDate({ scheduleType: 'now', scheduleDate: at(11) })).toBe(false);
    expect(computeScheduleDate({ scheduleType: 'scheduled', scheduleDate: false })).toBe(false);
    expect(computeScheduleDate({ scheduleType: 'scheduled', scheduleDate: at(11) })).toEqual(
      at(11),
    );
  });
});

describe('_compute_next_departure (mailing.py:370-391)', () => {
  test('a scheduled date in the future is the departure', () => {
    const result = computeNextDeparture({ scheduleDate: at(11), state: 'in_queue', now: at(9) });
    expect(result.nextDeparture).toEqual(at(11));
    expect(result.nextDepartureIsPast).toBe(false);
  });

  test('a past date is clamped to now, and can be past when time moves', () => {
    const result = computeNextDeparture({
      scheduleDate: at(8),
      state: 'in_queue',
      now: at(9),
      checkNow: at(9, 5),
    });
    expect(result.nextDeparture).toEqual(at(9));
    expect(result.nextDepartureIsPast).toBe(true);
  });

  test('no date leaves now; only in_queue is checked for past', () => {
    const result = computeNextDeparture({ scheduleDate: false, state: 'draft', now: at(9) });
    expect(result.nextDeparture).toEqual(at(9));
    expect(result.nextDepartureIsPast).toBe(false);
  });
});

describe('_compute_calendar_date (mailing.py:495-505)', () => {
  test('per state', () => {
    const input = { sentDate: at(8), nextDeparture: at(10), now: at(12) };
    expect(computeCalendarDate({ ...input, state: 'done' })).toEqual(at(8));
    expect(computeCalendarDate({ ...input, state: 'in_queue' })).toEqual(at(10));
    expect(computeCalendarDate({ ...input, state: 'sending' })).toEqual(at(12));
    expect(computeCalendarDate({ ...input, state: 'draft' })).toBe(false);
  });
});

describe('actions (mailing.py:675-699)', () => {
  test('launch always sends now', () => {
    expect(planLaunch()).toEqual({ scheduleType: 'now' });
  });

  test('a future schedule queues, otherwise the wizard opens', () => {
    expect(planScheduleAction({ scheduleDate: at(11), now: at(9) })).toBe('queue');
    expect(planScheduleAction({ scheduleDate: at(8), now: at(9) })).toBe('wizard');
    expect(planScheduleAction({ scheduleDate: false, now: at(9) })).toBe('wizard');
  });

  test('the wizard writes the scheduled date', () => {
    expect(planScheduleWizard({ scheduleDate: at(9) })).toEqual({
      scheduleType: 'scheduled',
      scheduleDate: at(9),
    });
  });

  test('cancel resets the schedule', () => {
    expect(planCancel()).toEqual({
      state: 'draft',
      scheduleDate: false,
      scheduleType: 'now',
      nextDeparture: false,
    });
  });

  test('queue triggers use each schedule date or now (mailing.py:690-696)', () => {
    expect(computeQueueTriggerDates([false, at(11)], at(9))).toEqual([at(9), at(11)]);
  });
});
