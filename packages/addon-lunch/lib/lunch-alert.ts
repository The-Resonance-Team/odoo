// Pure port of lunch.alert (addons/lunch/models/lunch_alert.py, pinned
// 67611077d3ee): weekday/until availability, its search domain, the sync cron
// decision and the chat notification plan. Recordsets, crons, mail and DML
// stay with the caller.

import {
  ALL_WEEKDAYS,
  andDomains,
  domainLeaf,
  orDomains,
  type OdooDomain,
  type Weekdays,
  WEEKDAY_TO_NAME,
} from './common';
import { planCronSync, type CronSyncValues } from './cron';
import { addCalendarDays, calendarDateAt, type CalendarDate, weekdayIndexOf } from './dates';

export const ALERT_MODES = {
  alert: 'Alert in app',
  chat: 'Chat notification',
} as const;
export type AlertMode = keyof typeof ALERT_MODES;

export const ALERT_RECIPIENTS = {
  everyone: 'Everyone',
  last_week: 'Employee who ordered last week',
  last_month: 'Employee who ordered last month',
  last_year: 'Employee who ordered last year',
} as const;
export type AlertRecipient = keyof typeof ALERT_RECIPIENTS;

export const ALERT_NOTIFICATION_TIME_RANGE_MESSAGE = 'Notification time must be between 0 and 24';

/** The ir.cron fields whose write re-syncs the alert cron (CRON_DEPENDS). */
export const ALERT_CRON_DEPENDS = [
  'name',
  'active',
  'mode',
  'until',
  'notification_time',
  'tz',
] as const;

export interface AlertDefaults {
  readonly mode: 'alert';
  readonly recipients: 'everyone';
  readonly notificationTime: number;
  readonly timeZone: string;
  readonly weekdays: Weekdays;
  readonly active: true;
}

/** The field defaults of lunch.alert; the timezone falls back to UTC. */
export function computeAlertDefaults(userTimeZone: string | null): AlertDefaults {
  return {
    mode: 'alert',
    recipients: 'everyone',
    notificationTime: 10.0,
    timeZone: userTimeZone || 'UTC',
    weekdays: ALL_WEEKDAYS,
    active: true,
  };
}

export interface AlertAvailabilityValues {
  readonly until: CalendarDate | null;
  readonly weekdays: Weekdays;
}

/** _compute_available_today: until (when set) is strictly in the future and the weekday is on. */
export function computeAlertAvailableToday(
  values: AlertAvailabilityValues,
  today: CalendarDate,
): boolean {
  const weekday = WEEKDAY_TO_NAME[weekdayIndexOf(today)];
  return (values.until ? values.until > today : true) && values.weekdays[weekday];
}

/** _search_available_today: only the 'in' operator is implemented. */
export function searchAlertAvailableToday(
  operator: string,
  value: unknown,
  today: CalendarDate,
): OdooDomain | null {
  if (operator !== 'in') return null;
  const fieldname = WEEKDAY_TO_NAME[weekdayIndexOf(today)];
  return andDomains(
    domainLeaf(fieldname, operator, value),
    orDomains(domainLeaf('until', '=', false), domainLeaf('until', '>', today)),
  );
}

/** The cron_required truth value of _sync_cron. */
export function isAlertCronRequired(values: {
  readonly active: boolean;
  readonly mode: AlertMode;
  readonly until: CalendarDate | null;
  readonly today: CalendarDate;
}): boolean {
  return values.active && values.mode === 'chat' && (!values.until || values.today <= values.until);
}

export function alertCronName(alertName: string): string {
  return `Lunch: alert chat notification (${alertName})`;
}

export function alertCronCode(alertId: number): string {
  return [
    '# This cron is dynamically controlled by Lunch Alert.',
    '# Do NOT modify this cron, modify the related record instead.',
    `env['lunch.alert'].browse([${alertId}])._notify_chat()`,
  ].join('\n');
}

export interface AlertCronSyncInput {
  readonly now: Date;
  readonly lastCall: Date | null;
  readonly timeZone: string;
  readonly notificationTime: number;
  readonly active: boolean;
  readonly mode: AlertMode;
  readonly until: CalendarDate | null;
  readonly alertName: string;
  readonly alertId: number;
}

/** _sync_cron, with the cron record reduced to its lastcall. */
export function planAlertCronSync(input: AlertCronSyncInput): CronSyncValues {
  const today = calendarDateAt(input.now, input.timeZone);
  return planCronSync({
    now: input.now,
    lastCall: input.lastCall,
    timeZone: input.timeZone,
    time: input.notificationTime,
    active: isAlertCronRequired({
      active: input.active,
      mode: input.mode,
      until: input.until,
      today,
    }),
    name: alertCronName(input.alertName),
    code: alertCronCode(input.alertId),
  });
}

/** Weeks of history kept for a recipient selection; null for everyone. */
export function computeAlertRecipientWeeks(recipient: AlertRecipient): number | null {
  switch (recipient) {
    case 'everyone':
      return null;
    case 'last_week':
      return 1;
    case 'last_month':
      return 4;
    case 'last_year':
      return 52;
  }
}

export interface AlertOrderRow {
  readonly state: string;
  readonly date: CalendarDate;
  readonly locationId: number | null;
  readonly partnerId: number | null;
}

/** The lunch.order domain _notify_chat searches. */
export function buildAlertOrderDomain(values: {
  readonly locationIds: readonly number[];
  readonly recipients: AlertRecipient;
  readonly today: CalendarDate;
}): OdooDomain {
  let domain: OdooDomain = [domainLeaf('state', '!=', 'cancelled')];
  if (values.locationIds.length) {
    domain = andDomains(
      domain,
      domainLeaf('user_id.last_lunch_location_id', 'in', values.locationIds),
    );
  }
  const weeks = computeAlertRecipientWeeks(values.recipients);
  if (weeks !== null) {
    domain = andDomains(
      domain,
      domainLeaf('date', '>=', addCalendarDays(values.today, -7 * weeks)),
    );
  }
  return domain;
}

export interface AlertNotificationInput {
  readonly availableToday: boolean;
  readonly active: boolean;
  readonly mode: AlertMode;
  readonly until: CalendarDate | null;
  readonly today: CalendarDate;
  readonly hasCron: boolean;
  readonly locationIds: readonly number[];
  readonly recipients: AlertRecipient;
  readonly orders: readonly AlertOrderRow[];
}

export type AlertNotificationPlan =
  | { readonly action: 'skip'; readonly unlinkCron: boolean }
  | { readonly action: 'error'; readonly message: string }
  | {
      readonly action: 'notify';
      readonly domain: OdooDomain;
      readonly partnerIds: readonly number[];
    };

/**
 * The pure decisions of _notify_chat: a not-available alert skips (and drops an
 * expired cron), an inactive or non-chat alert raises, otherwise the orders of
 * the domain select the partner ids to notify.
 */
export function planAlertChatNotification(input: AlertNotificationInput): AlertNotificationPlan {
  if (!input.availableToday) {
    return {
      action: 'skip',
      unlinkCron: input.hasCron && input.until !== null && input.today > input.until,
    };
  }
  if (!input.active || input.mode !== 'chat') {
    return { action: 'error', message: 'Cannot send a chat notification in the current state' };
  }
  const domain = buildAlertOrderDomain({
    locationIds: input.locationIds,
    recipients: input.recipients,
    today: input.today,
  });
  const weeks = computeAlertRecipientWeeks(input.recipients);
  const weeksAgo = weeks === null ? null : addCalendarDays(input.today, -7 * weeks);
  const partnerIds: number[] = [];
  for (const order of input.orders) {
    if (order.state === 'cancelled') continue;
    if (
      input.locationIds.length &&
      (order.locationId === null || !input.locationIds.includes(order.locationId))
    ) {
      continue;
    }
    if (weeksAgo !== null && order.date < weeksAgo) continue;
    if (order.partnerId !== null && !partnerIds.includes(order.partnerId)) {
      partnerIds.push(order.partnerId);
    }
  }
  return { action: 'notify', domain, partnerIds };
}

/** The notification_time range constraint, as a message or null. */
export function checkAlertNotificationTime(value: number): string | null {
  return value >= 0 && value <= 24 ? null : ALERT_NOTIFICATION_TIME_RANGE_MESSAGE;
}
