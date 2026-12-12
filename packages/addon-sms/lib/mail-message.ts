// Pure ports of the SMS parts of Odoo 20 mail.message.
// Source: odoo-old/addons/sms/models/mail_message.py (pinned 67611077d3ee):
// - _compute_has_sms_error :18-24
// - _search_has_sms_error  :26-32
// The notification search, the field write and the recordset iteration stay in
// the caller.

import type { Domain } from './domain';

/** A mail.notification row, reduced to the fields _compute_has_sms_error reads. */
export interface SmsErrorNotification {
  /** mail.notification.notification_type. */
  readonly notificationType: string | null;
  /** mail.notification.mail_message_id. */
  readonly mailMessageId: bigint;
  /** mail.notification.notification_status. */
  readonly notificationStatus: string | null;
}

/**
 * _compute_has_sms_error (mail_message.py:18-24): the searched notifications
 * are the SMS ones of these messages whose status is 'exception'; each
 * message is flagged when it appears in that set. Returns the flagged message
 * ids (the source sets has_sms_error True for them and False otherwise).
 */
export function computeHasSmsError(
  messageIds: readonly bigint[],
  notifications: readonly SmsErrorNotification[],
): ReadonlySet<bigint> {
  const wanted = new Set(messageIds);
  const flagged = new Set<bigint>();
  for (const notification of notifications) {
    if (
      notification.notificationType === 'sms' &&
      notification.notificationStatus === 'exception' &&
      wanted.has(notification.mailMessageId)
    ) {
      flagged.add(notification.mailMessageId);
    }
  }
  return flagged;
}

/**
 * _search_has_sms_error (mail_message.py:26-32): only the 'in' operator is
 * supported; anything else is NotImplemented (null here). The domain matches
 * messages having an exception SMS notification.
 */
export function searchHasSmsError(operator: string): Domain | null {
  if (operator !== 'in') {
    return null;
  }
  return [
    [
      'notification_ids',
      'any',
      [
        ['notification_status', '=', 'exception'],
        ['notification_type', '=', 'sms'],
      ],
    ],
  ];
}
