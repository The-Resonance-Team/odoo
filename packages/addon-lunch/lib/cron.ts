// The ir.cron nextcall decision shared by lunch.alert._sync_cron and
// lunch.supplier._sync_cron (addons/lunch/models/lunch_alert.py:93-118,
// lunch_supplier.py:94-119, pinned 67611077d3ee).
// The cron record and its writes are the caller's; this plans the values.

import {
  addCalendarDays,
  calendarDateAt,
  floatToTime,
  formatOdooDateTime,
  type OdooDateTime,
  wallClockToUtc,
} from './dates';

export interface CronSyncInput {
  /** The current instant, fields.Datetime.now() as real UTC. */
  readonly now: Date;
  /** ir.cron.lastcall as a UTC instant, or null when never called. */
  readonly lastCall: Date | null;
  /** The record timezone (alert.tz / supplier.tz). */
  readonly timeZone: string;
  /** notification_time or automatic_email_time, in hours. */
  readonly time: number;
  /** cron_required: whether the cron should be active. */
  readonly active: boolean;
  readonly name: string;
  readonly code: string;
}

export interface CronSyncValues {
  readonly active: boolean;
  readonly name: string;
  readonly nextCall: OdooDateTime;
  readonly code: string;
}

/**
 * The sendat computation of _sync_cron: today's time in the record timezone,
 * moved one day later when it is not in the future (compared by date against
 * the last call, or as a datetime against now when the cron never ran), then
 * written as naive UTC.
 */
export function planCronSync(input: CronSyncInput): CronSyncValues {
  const time = floatToTime(input.time);
  let sendAtDay = calendarDateAt(input.now, input.timeZone);
  let sendAt = wallClockToUtc(sendAtDay, time, input.timeZone);

  if (input.lastCall) {
    const sendAtDate = calendarDateAt(sendAt, input.timeZone);
    const lastCallDate = calendarDateAt(input.lastCall, input.timeZone);
    if (sendAtDate <= lastCallDate) {
      sendAtDay = addCalendarDays(sendAtDay, 1);
      sendAt = wallClockToUtc(sendAtDay, time, input.timeZone);
    }
  } else if (sendAt.getTime() <= input.now.getTime()) {
    sendAtDay = addCalendarDays(sendAtDay, 1);
    sendAt = wallClockToUtc(sendAtDay, time, input.timeZone);
  }

  return {
    active: input.active,
    name: input.name,
    nextCall: formatOdooDateTime(sendAt),
    code: input.code,
  };
}
