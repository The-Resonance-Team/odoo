// Pure ports of mailing.mailing schedule / departure computes.
// Source: odoo-old/addons/mass_mailing/models/mailing.py
//   _compute_schedule_date   :489-493
//   _compute_calendar_date   :495-505
//   _compute_next_departure  :370-391
//   action_launch            :675-677
//   action_schedule          :682-688
//   action_put_in_queue      :690-696
//   action_cancel            :698-699
// Cron triggers and writes stay with the caller; dates are plain Date values
// in UTC, compared by time.

/** `_compute_schedule_date` (mailing.py:489-493): no date when sending now or unset. */
export function computeScheduleDate(input: {
  scheduleType: 'now' | 'scheduled';
  scheduleDate: Date | false | null;
}): Date | false {
  if (input.scheduleType === 'now' || !input.scheduleDate) {
    return false;
  }
  return input.scheduleDate;
}

/** `_compute_next_departure` (mailing.py:370-391). */
export function computeNextDeparture(input: {
  scheduleDate: Date | false | null;
  state: string;
  /** fields.Datetime.now() used by the compute. */
  now: Date;
  /** fields.Datetime.now() used by the is-past filter; defaults to now. */
  checkNow?: Date;
}): { nextDeparture: Date; nextDepartureIsPast: boolean } {
  const nextDeparture = input.scheduleDate
    ? new Date(Math.max(input.scheduleDate.getTime(), input.now.getTime()))
    : input.now;
  const checkNow = input.checkNow ?? input.now;
  const nextDepartureIsPast =
    input.state === 'in_queue' && nextDeparture.getTime() < checkNow.getTime();
  return { nextDeparture, nextDepartureIsPast };
}

/** `_compute_calendar_date` (mailing.py:495-505). */
export function computeCalendarDate(input: {
  state: string;
  sentDate: Date | false | null;
  nextDeparture: Date | false | null;
  now: Date;
}): Date | false {
  if (input.state === 'done') {
    return input.sentDate || false;
  }
  if (input.state === 'in_queue') {
    return input.nextDeparture || false;
  }
  if (input.state === 'sending') {
    return input.now;
  }
  return false;
}

/** `action_launch` (mailing.py:675-677): write then put in queue. */
export function planLaunch(): { scheduleType: 'now' } {
  return { scheduleType: 'now' };
}

/**
 * `action_schedule` (mailing.py:682-688): a future date queues directly,
 * otherwise the schedule-date wizard opens.
 */
export function planScheduleAction(input: {
  scheduleDate: Date | false | null;
  now: Date;
}): 'queue' | 'wizard' {
  if (input.scheduleDate && input.scheduleDate.getTime() > input.now.getTime()) {
    return 'queue';
  }
  return 'wizard';
}

/** `mailing.mailing.schedule.date.action_schedule_date` (wizard/mailing_mailing_schedule_date.py:14-16). */
export function planScheduleWizard(input: { scheduleDate: Date | false | null }): {
  scheduleType: 'scheduled';
  scheduleDate: Date | false;
} {
  return { scheduleType: 'scheduled', scheduleDate: input.scheduleDate || false };
}

/** `action_cancel` (mailing.py:698-699). */
export function planCancel(): {
  state: 'draft';
  scheduleDate: false;
  scheduleType: 'now';
  nextDeparture: false;
} {
  return { state: 'draft', scheduleDate: false, scheduleType: 'now', nextDeparture: false };
}

/**
 * `action_put_in_queue` (mailing.py:690-696): the cron is triggered at each
 * scheduled date, or at now for a mailing without one.
 */
export function computeQueueTriggerDates(
  scheduleDates: readonly (Date | false | null)[],
  now: Date,
): Date[] {
  return scheduleDates.map((scheduleDate) => scheduleDate || now);
}
