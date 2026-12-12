// Pure port of the SMS parts of Odoo 20 mail.notification.
// Source: odoo-old/addons/sms/models/mail_notification.py (pinned
// 67611077d3ee):
// - notification_type selection_add('sms') and the SMS failure types :10-33
// - _compute_sms_id :35-45
// The selections are storage/data; only the compute has behavior to port.

/** A mail.notification row, reduced to the fields _compute_sms_id reads. */
export interface SmsIdNotification {
  /** mail.notification.notification_type. */
  readonly notificationType: string | null;
  /** mail.notification.sms_id_int. */
  readonly smsIdInt: bigint | null;
}

/** An sms.sms row, reduced to the fields the sms_id search reads. */
export interface SmsRecordRef {
  readonly id: bigint;
  /** sms.sms.to_delete. */
  readonly toDelete?: boolean | null;
}

/**
 * _compute_sms_id (mail_notification.py:35-45): sms_id starts empty and is
 * only set for SMS notifications whose sms_id_int points at an sms.sms record
 * that still exists (the search excludes to_delete = True). Returns one value
 * per notification, in the given order; null is Odoo False.
 */
export function computeSmsIdAssignment(
  notifications: readonly SmsIdNotification[],
  smsRecords: readonly SmsRecordRef[],
): readonly (bigint | null)[] {
  const candidates = new Set<bigint>();
  for (const notification of notifications) {
    if (notification.notificationType === 'sms' && notification.smsIdInt !== null) {
      candidates.add(notification.smsIdInt);
    }
  }
  const existing = new Set<bigint>();
  for (const sms of smsRecords) {
    if (sms.toDelete !== true && candidates.has(sms.id)) {
      existing.add(sms.id);
    }
  }
  return notifications.map((notification) =>
    notification.notificationType === 'sms' &&
    notification.smsIdInt !== null &&
    existing.has(notification.smsIdInt)
      ? notification.smsIdInt
      : null,
  );
}
