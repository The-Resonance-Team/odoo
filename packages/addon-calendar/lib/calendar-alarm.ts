// Pure ports of Odoo 20 calendar.alarm field computes, search and onchange.
// Source: odoo-old/addons/calendar/models/calendar_alarm.py (pinned
// 67611077d3ee). Recordsets, ORM compute/store wiring, searches and writes
// stay in the caller; docs/diff/calendar.md maps every method.

import type { Domain } from '@odoo/addon-mail';

export type AlarmInterval = 'minutes' | 'hours' | 'days';
export type AlarmType = 'notification' | 'email';

/** `_interval_selection` (:11), the untranslated labels. */
export const ALARM_INTERVAL_LABELS: Readonly<Record<AlarmInterval, string>> = {
  minutes: 'Minutes',
  hours: 'Hours',
  days: 'Days',
};

/** The `alarm_type` selection labels, English. */
export const ALARM_TYPE_LABELS: Readonly<Record<AlarmType, string>> = {
  notification: 'Notification',
  email: 'Email',
};

export interface DurationMinutesInput {
  readonly interval: string | null;
  readonly duration: number;
}

/**
 * `_compute_duration_minutes` (calendar_alarm.py:32-42): the reminder offset
 * in minutes; an unknown or empty unit yields 0.
 */
export function computeDurationMinutes(input: DurationMinutesInput): number {
  if (input.interval === 'minutes') return input.duration;
  if (input.interval === 'hours') return input.duration * 60;
  if (input.interval === 'days') return input.duration * 60 * 24;
  return 0;
}

export interface MailTemplateIdInput {
  readonly alarmType: AlarmType | string | null;
  readonly mailTemplateId: number | null;
  /** `calendar.calendar_template_meeting_reminder`'s id. */
  readonly defaultTemplateId: number | null;
}

/**
 * `_compute_mail_template_id` (calendar_alarm.py:44-49): an email alarm without
 * a template gets the default reminder template; a non-email alarm or a
 * missing template clears it; otherwise the existing template is kept.
 */
export function computeMailTemplateId(input: MailTemplateIdInput): number | null {
  if (input.alarmType === 'email' && !input.mailTemplateId) {
    return input.defaultTemplateId ?? null;
  }
  if (input.alarmType !== 'email' || !input.mailTemplateId) {
    return null;
  }
  return input.mailTemplateId;
}

function orDomains(domains: readonly Domain[]): Domain {
  let result: Domain = domains[0] ?? [];
  for (const domain of domains.slice(1)) {
    result = ['|', ...result, ...domain];
  }
  return result;
}

/**
 * `_search_duration_minutes` (calendar_alarm.py:51-66): the search domain for
 * `duration_minutes`. Returns null where Odoo returns NotImplemented. The
 * duration is compared in each unit with the same divisions Odoo uses
 * (including the minutes branch, which Odoo also leaves undivided only for
 * the value itself).
 */
export function searchDurationMinutes(
  operator: string,
  value: number | readonly number[] | null,
): Domain | null {
  if (operator === 'in') {
    const values = Array.isArray(value) ? value : [];
    return orDomains(values.map((entry) => searchDurationMinutes('=', entry) ?? []));
  }
  if (operator === '=') {
    if (!value) {
      return [['duration', '=', null]];
    }
  } else if (operator !== '>=' && operator !== '<=' && operator !== '<' && operator !== '>') {
    return null;
  }
  const numeric = value as number;
  return [
    '|',
    '|',
    '&',
    ['interval', '=', 'minutes'],
    ['duration', operator, numeric],
    '&',
    ['interval', '=', 'hours'],
    ['duration', operator, numeric / 60],
    '&',
    ['interval', '=', 'days'],
    ['duration', operator, numeric / 60 / 24],
  ];
}

export interface OnchangeDurationIntervalInput {
  readonly interval: string | null;
  readonly duration: number;
  readonly alarmType: string | null;
  readonly notifyResponsible: boolean;
  readonly intervalLabels?: Partial<Record<AlarmInterval, string>>;
  readonly alarmTypeLabels?: Partial<Record<AlarmType, string>>;
}

export interface OnchangeDurationIntervalValues {
  readonly name: string;
  readonly notifyResponsible: boolean;
}

/**
 * `_onchange_duration_interval` (calendar_alarm.py:68-80): notify-responsible
 * is cleared for the two reminder types that can be sent, and the name is
 * rebuilt as "<type> - <duration> <unit>" plus the notify suffix.
 */
export function computeOnchangeDurationInterval(
  input: OnchangeDurationIntervalInput,
): OnchangeDurationIntervalValues {
  const intervalLabels = { ...ALARM_INTERVAL_LABELS, ...input.intervalLabels };
  const alarmTypeLabels = { ...ALARM_TYPE_LABELS, ...input.alarmTypeLabels };
  let notifyResponsible = input.notifyResponsible;
  if (notifyResponsible && (input.alarmType === 'email' || input.alarmType === 'notification')) {
    notifyResponsible = false;
  }
  const displayInterval = intervalLabels[input.interval as AlarmInterval] ?? '';
  const displayAlarmType = alarmTypeLabels[input.alarmType as AlarmType] ?? '';
  let name = `${displayAlarmType} - ${input.duration} ${displayInterval}`;
  if (notifyResponsible) {
    name += ' - Notify Responsible';
  }
  return { name, notifyResponsible };
}
