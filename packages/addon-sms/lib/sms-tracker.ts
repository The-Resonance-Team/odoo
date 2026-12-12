// Pure ports of the sms.tracker decisions.
// Source: odoo-old/addons/sms/models/sms_tracker.py (pinned 67611077d3ee):
// - SMS_STATE_TO_NOTIFICATION_STATUS  :22-31
// - _action_update_from_provider_error :41-56
// - _action_update_from_sms_state     :58-61
// - _update_sms_sms                   :63-75
// - _update_sms_notifications         :77-99
// The searches, writes and mail notifications are ORM side effects; these
// functions return the records to update and the values to write.

import type { NotificationStatus } from '@odoo/addon-mail';

/** `sms.sms.state` (sms_sms.py:47-54). */
export type SmsState = 'outgoing' | 'process' | 'pending' | 'sent' | 'error' | 'canceled';

/** `mail.notification.notification_status`, extended by sms states. */
export type SmsNotificationStatus = NotificationStatus | 'process' | 'pending';

/** `sms.sms.BOUNCE_DELIVERY_ERRORS` (sms_sms.py:33-35). */
export const SMS_BOUNCE_DELIVERY_ERRORS: ReadonlySet<string> = new Set([
  'sms_invalid_destination',
  'sms_not_allowed',
  'sms_rejected',
]);

/** `sms.sms.DELIVERY_ERRORS` (sms_sms.py:37-39). */
export const SMS_DELIVERY_ERRORS: ReadonlySet<string> = new Set([
  'sms_expired',
  'sms_not_delivered',
  ...SMS_BOUNCE_DELIVERY_ERRORS,
]);

/** `SMS_STATE_TO_NOTIFICATION_STATUS` (sms_tracker.py:22-31). */
export const SMS_STATE_TO_NOTIFICATION_STATUS: Readonly<Record<SmsState, SmsNotificationStatus>> = {
  canceled: 'canceled',
  process: 'process',
  error: 'exception',
  outgoing: 'ready',
  sent: 'sent',
  pending: 'pending',
};

/** `SMS_STATE_TO_NOTIFICATION_STATUS[sms_state]` (sms_tracker.py:59). */
export function smsStateToNotificationStatus(smsState: SmsState): SmsNotificationStatus {
  return SMS_STATE_TO_NOTIFICATION_STATUS[smsState];
}

export interface ProviderErrorUpdate {
  /** `error_status`: 'bounce' or null (sms_tracker.py:48, 52-53). */
  readonly errorStatus: 'bounce' | null;
  /** `failure_type` after the delivery-error check (sms_tracker.py:47-53). */
  readonly failureType: string;
  readonly failureReason: string | null;
  /** `error_status or 'exception'` (sms_tracker.py:55). */
  readonly notificationStatus: 'bounce' | 'exception';
}

/**
 * `_action_update_from_provider_error` (sms_tracker.py:41-56): derive the
 * notification values from a provider error. Unknown errors become
 * 'unknown' and fall back to the provider error as the reason; bounce errors
 * become 'bounce', the rest 'exception'. Odoo False is null.
 */
export function planProviderErrorUpdate(
  providerError: string,
  failureReason: string | null = null,
  deliveryErrors: ReadonlySet<string> = SMS_DELIVERY_ERRORS,
  bounceDeliveryErrors: ReadonlySet<string> = SMS_BOUNCE_DELIVERY_ERRORS,
): ProviderErrorUpdate {
  let failureType = `sms_${providerError}`;
  let reason = failureReason;
  let errorStatus: 'bounce' | null = null;
  if (!deliveryErrors.has(failureType)) {
    failureType = 'unknown';
    reason = reason || providerError;
  } else if (bounceDeliveryErrors.has(failureType)) {
    errorStatus = 'bounce';
  }
  return {
    errorStatus,
    failureType,
    failureReason: reason,
    notificationStatus: errorStatus ?? 'exception',
  };
}

export interface SmsWriteValues {
  readonly state: 'sent';
  readonly failure_type: string | null;
}

/**
 * `_update_sms_sms` (sms_tracker.py:63-75): only a 'sent' update writes the
 * matching SMS records; the caller does the search and the write.
 */
export function planSmsWriteFromState(
  smsState: SmsState,
  failureType: string | null = null,
): SmsWriteValues | null {
  return smsState === 'sent' ? { state: 'sent', failure_type: failureType } : null;
}

const NOTIFICATION_STATUSES_TO_IGNORE: Readonly<
  Record<SmsNotificationStatus, readonly SmsNotificationStatus[]>
> = {
  canceled: ['canceled', 'process', 'pending', 'sent'],
  ready: ['ready', 'process', 'pending', 'sent'],
  process: ['process', 'pending', 'sent'],
  pending: ['pending', 'sent'],
  bounce: ['bounce', 'sent'],
  sent: ['sent'],
  exception: ['exception'],
};

/**
 * The status map of `_update_sms_notifications` (sms_tracker.py:80-88): the
 * statuses that already went further than the new one and must be kept.
 */
export function getIgnoredNotificationStatuses(
  notificationStatus: SmsNotificationStatus,
): readonly SmsNotificationStatus[] {
  return NOTIFICATION_STATUSES_TO_IGNORE[notificationStatus];
}

export interface NotificationWriteValues {
  readonly notification_status: SmsNotificationStatus;
  readonly failure_type: string | null;
  readonly failure_reason: string | null;
}

export interface NotificationUpdatePlan {
  /** Indexes of the notifications to write, in input order. */
  readonly indexesToUpdate: readonly number[];
  /** The values to write, or null when no notification is updated. */
  readonly writeValues: NotificationWriteValues | null;
  /** `_notify_message_notification_update` is called unless the context skips it. */
  readonly notifyMessage: boolean;
}

/**
 * `_update_sms_notifications` (sms_tracker.py:77-99): keep the notifications
 * whose status is not already past the new one, then write the status, failure
 * type and reason. `skipMessageNotification` is the
 * `sms_skip_msg_notification` context key; the mail notification itself is
 * the caller's.
 */
export function planNotificationUpdate(
  notificationStatus: SmsNotificationStatus,
  failureType: string | null = null,
  failureReason: string | null = null,
  currentStatuses: readonly (SmsNotificationStatus | null)[] = [],
  skipMessageNotification = false,
): NotificationUpdatePlan {
  const ignored = getIgnoredNotificationStatuses(notificationStatus);
  const indexesToUpdate = currentStatuses
    .map((status, index) => ({ status, index }))
    .filter(({ status }) => status === null || !ignored.includes(status))
    .map(({ index }) => index);
  const hasUpdates = indexesToUpdate.length > 0;
  return {
    indexesToUpdate,
    writeValues: hasUpdates
      ? {
          notification_status: notificationStatus,
          failure_type: failureType,
          failure_reason: failureReason,
        }
      : null,
    notifyMessage: hasUpdates && !skipMessageNotification,
  };
}

export interface SmsStateUpdatePlan {
  readonly notificationStatus: SmsNotificationStatus;
  readonly smsWrite: SmsWriteValues | null;
  readonly notificationUpdate: NotificationUpdatePlan;
}

/**
 * `_action_update_from_sms_state` (sms_tracker.py:58-61): map the SMS state,
 * then plan the SMS write and the notification update.
 */
export function planSmsStateUpdate(
  smsState: SmsState,
  failureType: string | null = null,
  failureReason: string | null = null,
  currentStatuses: readonly (SmsNotificationStatus | null)[] = [],
  skipMessageNotification = false,
): SmsStateUpdatePlan {
  const notificationStatus = smsStateToNotificationStatus(smsState);
  return {
    notificationStatus,
    smsWrite: planSmsWriteFromState(smsState, failureType),
    notificationUpdate: planNotificationUpdate(
      notificationStatus,
      failureType,
      failureReason,
      currentStatuses,
      skipMessageNotification,
    ),
  };
}
