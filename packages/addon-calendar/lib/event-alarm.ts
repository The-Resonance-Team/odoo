// Pure port of the calendar.event alarm link compute.
// Source: odoo-old/addons/calendar/models/calendar_event.py (pinned
// 67611077d3ee), _compute_alarm_ids :381-388.
// The default alarm record, the many2many commands and the ORM stay in the
// caller; the port only decides the linked ids.

export interface AlarmLinkValues {
  /** `alarm_ids.ids`, the current compute value. */
  readonly alarmIds: readonly number[];
  /** `alarm_ids._origin.ids`: the stored alarms, empty on a new record. */
  readonly originAlarmIds: readonly number[];
  /** `env.ref('calendar.alarm_notif_1').id`; null when the alarm is missing. */
  readonly defaultAlarmId: number | null;
  readonly allday: boolean;
}

/** Odoo recordset equality between `_origin` and the default alarm (possibly empty). */
function isSameAlarmSet(origin: readonly number[], defaultAlarmId: number | null): boolean {
  if (defaultAlarmId === null) {
    return origin.length === 0;
  }
  return origin.length === 1 && origin[0] === defaultAlarmId;
}

/**
 * `_compute_alarm_ids` (calendar_event.py:381-388): keep the alarms the user
 * set (anything whose stored value is not just the default); otherwise link
 * the default alarm, or none for an all-day event.
 */
export function computeAlarmIds(values: AlarmLinkValues): number[] {
  if (values.alarmIds.length > 0 && !isSameAlarmSet(values.originAlarmIds, values.defaultAlarmId)) {
    return [...values.alarmIds];
  }
  if (values.allday || values.defaultAlarmId === null) {
    return [];
  }
  return [values.defaultAlarmId];
}
