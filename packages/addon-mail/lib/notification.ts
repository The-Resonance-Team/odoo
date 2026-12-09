// Pure ports of the mail.message notification recipient computes.
// Source: odoo-old/addons/mail/models/mail_message.py:385-393
// (_compute_needaction) and :402-407 (_compute_has_error).

export type NotificationStatus = 'ready' | 'sent' | 'bounce' | 'exception' | 'canceled';

export interface MessageNotification {
  /** mail.notification.res_partner_id. */
  readonly partnerId: number | null;
  /** mail.notification.is_read. */
  readonly isRead: boolean;
  /** mail.notification.notification_status. */
  readonly status: NotificationStatus | null;
}

/**
 * _compute_needaction (mail_message.py:385-393): needaction is true when the
 * current partner has an unread notification on the message. Odoo searches
 * notifications of the message recordset; the caller passes one message's
 * notifications.
 */
export function computeNeedaction(
  notifications: readonly MessageNotification[],
  partnerId: number,
): boolean {
  return notifications.some(
    (notification) => notification.partnerId === partnerId && !notification.isRead,
  );
}

/**
 * _compute_has_error (mail_message.py:402-407): has_error is true when any
 * notification of the message bounced or raised an exception.
 */
export function computeHasError(notifications: readonly MessageNotification[]): boolean {
  return notifications.some(
    (notification) => notification.status === 'bounce' || notification.status === 'exception',
  );
}
