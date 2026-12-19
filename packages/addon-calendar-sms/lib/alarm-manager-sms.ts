// Pure port of the Odoo 20 calendar_sms extension of calendar.alarm_manager.
// Source: odoo-old/addons/calendar_sms/models/calendar_alarm_manager.py
// (pinned 67611077d3ee): _send_reminder :10-24.
// The SQL selection (_get_events_by_alarm_to_notify), the ORM browses, the SMS
// send and the recurrent alarm setup stay in the caller;
// docs/diff/calendar-sms.md maps every method.

/** One alarm and the events it must remind, in the events_by_alarm order. */
export interface SmsAlarmDispatch {
  readonly alarmId: bigint;
  readonly eventIds: readonly bigint[];
}

/** The SMS part of the _send_reminder override, after super(). */
export interface SmsReminderDispatch {
  /**
   * Every event id once, first-seen order. Odoo builds it from a set only to
   * prefetch the browsed events; the order is not observable there.
   */
  readonly allEventIds: readonly bigint[];
  /** One entry per alarm, each reminded before the recurrent alarm setup. */
  readonly alarms: readonly SmsAlarmDispatch[];
}

/**
 * `_send_reminder` (:10-24): after the base email reminders, the SMS events
 * grouped by alarm are dispatched. An empty grouping stops the override
 * (:16-17); otherwise each alarm reminds its events (:20-23) and the recurrent
 * alarms are set up (:24). The grouping is the SQL result, an input here.
 */
export function planSmsReminderDispatch(
  eventsByAlarm: ReadonlyMap<bigint, readonly bigint[]>,
): SmsReminderDispatch | null {
  if (eventsByAlarm.size === 0) {
    return null;
  }
  const seen = new Set<bigint>();
  const allEventIds: bigint[] = [];
  const alarms: SmsAlarmDispatch[] = [];
  for (const [alarmId, eventIds] of eventsByAlarm) {
    alarms.push({ alarmId, eventIds: [...eventIds] });
    for (const eventId of eventIds) {
      if (!seen.has(eventId)) {
        seen.add(eventId);
        allEventIds.push(eventId);
      }
    }
  }
  return { allEventIds, alarms };
}
