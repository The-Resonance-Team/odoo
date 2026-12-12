// Pure ports of Odoo 20 calendar.alarm_manager alert selection and
// notification formatting. Source:
// odoo-old/addons/calendar/models/calendar_alarm_manager.py (pinned
// 67611077d3ee). SQL, ORM reads, access rules, cron and bus sending stay in
// the caller; docs/diff/calendar.md maps every method.

import { formatNaiveDatetime } from './datetime';

export interface AlarmForCheck {
  readonly id: number;
  readonly alarmType: string;
  /** `duration_minutes`. */
  readonly durationMinutes: number;
}

export interface AlarmCheckEvent {
  readonly id: number;
  readonly alarms: readonly AlarmForCheck[];
}

export interface AlarmCheckInput {
  /** `one_date`: the occurrence start being checked, not the event's stored start. */
  readonly oneDate: Date;
  readonly event: AlarmCheckEvent;
  /** `event_maxdelta`: the biggest alarm offset of the event, in minutes. */
  readonly eventMaxDelta: number;
  readonly inTheNextXSeconds: number;
  readonly alarmType: string;
  /** `after`: partner's last notification ack; only later alarms are kept. */
  readonly after: Date | null;
  /** `missing`: also report alarms already past. */
  readonly missing: boolean;
  readonly now: Date;
}

export interface AlarmCheck {
  readonly alarmId: number;
  readonly eventId: number;
  readonly notifyAt: Date;
}

/**
 * `do_check_alarm_for_one_date` (calendar_alarm_manager.py:93-124): the alarms
 * of `alarmType` due for one occurrence. `missing` widens the past window to
 * the full alarm offset; `after` drops alarms at or before the last ack.
 */
export function checkAlarmsForOneDate(input: AlarmCheckInput): AlarmCheck[] {
  const result: AlarmCheck[] = [];
  const future = new Date(input.now.getTime() + input.inTheNextXSeconds * 1000);
  let past = new Date(input.oneDate.getTime() - (input.missing ? input.eventMaxDelta : 0) * 60_000);
  if (future.getTime() <= past.getTime()) {
    return result;
  }
  for (const alarm of input.event.alarms) {
    if (alarm.alarmType !== input.alarmType) {
      continue;
    }
    past = new Date(input.oneDate.getTime() - (input.missing ? alarm.durationMinutes : 0) * 60_000);
    if (future.getTime() <= past.getTime()) {
      continue;
    }
    if (input.after && past.getTime() <= input.after.getTime()) {
      continue;
    }
    result.push({
      alarmId: alarm.id,
      eventId: input.event.id,
      notifyAt: new Date(input.oneDate.getTime() - alarm.durationMinutes * 60_000),
    });
  }
  return result;
}

export interface NotificationMessageInput {
  /** `context_timestamp(event, event.start).date() == context_today(event)`. */
  readonly isEventToday: boolean;
  /** `get_formatted_date_and_time(start, "d MMMM", "short")` parts. */
  readonly dateStart: string;
  readonly timeStart: string;
  readonly dateStop: string;
  readonly timeStop: string;
  /** `event.duration`, in hours. */
  readonly durationHours: number;
  readonly location: string | null;
  readonly body: string | null;
}

/**
 * `_format_notification_message` (calendar_alarm_manager.py:244-267): the HTML
 * body of a notification reminder. Formatted dates and times are inputs
 * (`calendar.event.get_formatted_date_and_time` is not in this slice).
 */
export function formatNotificationMessage(input: NotificationMessageInput): string {
  let schedule: string;
  if (input.isEventToday) {
    schedule =
      input.dateStart === input.dateStop
        ? `${input.timeStart} - ${input.timeStop}`
        : `${input.timeStart} - ${input.dateStop}, ${input.timeStop}`;
  } else if (input.durationHours < 24) {
    schedule = `${input.dateStart}, ${input.timeStart} - ${input.timeStop}`;
  } else {
    schedule = `${input.dateStart}, ${input.timeStart} - ${input.dateStop}, ${input.timeStop}`;
  }
  const location = input.location || 'Online';
  const body = input.body || '';
  // Odoo builds a Markup and markupsafe escapes every plain-str argument.
  return `<br/>${escapeMarkup(schedule)}<br/>${escapeMarkup(location)}<br/>${escapeMarkup(body)}`;
}

/** markupsafe.escape for a plain string. */
function escapeMarkup(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&#34;')
    .replaceAll("'", '&#39;');
}

export interface NotificationReminderInput {
  readonly alert: {
    readonly alarmId: number;
    readonly eventId: number;
    readonly notifyAt: Date;
  };
  readonly alarmType: string;
  readonly eventTitle: string;
  /** Already rendered by `formatNotificationMessage`. */
  readonly message: string;
  readonly now: Date;
}

export interface NotificationReminder {
  readonly alarmId: number;
  readonly eventId: number;
  readonly title: string;
  readonly message: string;
  /** Seconds until the alarm, as Python's `delta.seconds + delta.days * 86400`. */
  readonly timer: number;
  readonly notifyAt: string;
}

/**
 * `do_notif_reminder` (calendar_alarm_manager.py:217-232): the bus payload for
 * a notification alarm; null for any other alarm type.
 */
export function computeNotificationReminder(
  input: NotificationReminderInput,
): NotificationReminder | null {
  if (input.alarmType !== 'notification') {
    return null;
  }
  const timer = Math.floor((input.alert.notifyAt.getTime() - input.now.getTime()) / 1000);
  return {
    alarmId: input.alert.alarmId,
    eventId: input.alert.eventId,
    title: input.eventTitle,
    message: input.message,
    timer,
    notifyAt: formatNaiveDatetime(input.alert.notifyAt),
  };
}
