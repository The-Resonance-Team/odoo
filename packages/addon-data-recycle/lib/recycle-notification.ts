// Pure port of the data_recycle.model notification scheduling and recipient
// selection.
// Source: odoo-old/addons/data_recycle/models/data_recycle_model.py
// (pinned 67611077d3ee):
//   _notify_records_to_recycle :183-199
//   _send_notification         :201-225
// The search, the last_notification write, the mail.thread notification, the
// QWeb rendering and the menu lookup stay in the caller.

import type { CalendarDate } from './date-delta';
import { negateRelativedelta, shiftCalendarDate, shiftNaiveDateTime } from './date-delta';

export interface NotifyDelta {
  readonly days?: number;
  readonly weeks?: number;
  readonly months?: number;
}

/** The relativedelta of _notify_records_to_recycle (:189-194). */
export function computeNotifyDelta(frequency: number, period: string): NotifyDelta {
  if (period === 'days') {
    return { days: frequency };
  }
  if (period === 'weeks') {
    return { weeks: frequency };
  }
  return { months: frequency };
}

export interface NotificationDueInput {
  /** len(notify_user_ids); an empty many2many is falsy (:186). */
  readonly notifyUserCount: number;
  readonly notifyFrequency: number;
  readonly notifyFrequencyPeriod: string;
  readonly lastNotification: Date | null;
  readonly now: Date;
}

/**
 * The due decision of _notify_records_to_recycle (:186-197): there must be
 * users and a frequency, a never-notified rule is due, and an old one is due
 * only when last_notification + delta < now (strict).
 */
export function isNotificationDue(input: NotificationDueInput): boolean {
  if (!input.notifyUserCount || !input.notifyFrequency) {
    return false;
  }
  if (!input.lastNotification) {
    return true;
  }
  const delta = computeNotifyDelta(input.notifyFrequency, input.notifyFrequencyPeriod);
  const next = shiftNaiveDateTime(input.lastNotification, delta);
  return next.getTime() < input.now.getTime();
}

/**
 * The lower bound of _send_notification (:203): fields.Date.today() - delta,
 * used to count suggestions created since then.
 */
export function computeNotificationCutoff(today: CalendarDate, delta: NotifyDelta): CalendarDate {
  return shiftCalendarDate(today, negateRelativedelta(delta));
}

/**
 * _send_notification (:208): no partner is notified when no suggestion was
 * created in the period.
 */
export function selectNotificationPartnerIds(
  partnerIds: readonly number[],
  recordsCount: number,
): number[] {
  return recordsCount ? [...partnerIds] : [];
}
