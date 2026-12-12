// Pure ports of the SMS notification parts of Odoo 20 mail.thread.
// Source: odoo-old/addons/sms/models/mail_thread.py (pinned 67611077d3ee):
// - _notify_thread_by_sms        :146-230
// - _get_notify_valid_parameters :232-236
// - notify_cancel_by_type        :238-243
// The ORM creates, sends and bus delivery stay in the caller.

export interface SmsMessageRef {
  readonly id: bigint;
  readonly authorId: bigint | null;
}

/** A recipients_data row: only the partner id and notification method matter. */
export interface SmsRecipientRow {
  readonly id: bigint;
  readonly notif: string;
}

/** A res.partner row, reduced to the fields the SMS notification reads. */
export interface PartnerPhone {
  readonly id: bigint;
  readonly phone?: string | null;
}

export interface SmsNotificationValues {
  readonly message: SmsMessageRef;
  /** The recipients_data returned by _notify_get_recipients. */
  readonly recipientsData: readonly SmsRecipientRow[];
  /** res.partner browse(partner_ids), in the recipients order. */
  readonly partners: readonly PartnerPhone[];
  /** html2plaintext(message.body); the conversion is not ported. */
  readonly bodyPlain: string;
  /** The plaintext body passed to message_post as sms_content. */
  readonly smsContent?: string | null;
  readonly smsNumbers?: readonly (string | null)[] | null;
  readonly smsPidToNumber?: ReadonlyMap<bigint, string> | null;
  readonly putInQueue?: boolean;
  readonly smsType?: string | null;
  /** partner._phone_format(number=...) / self._phone_format(...). */
  readonly formatPhone: (number: string | null) => string | null;
}

/** One planned sms.sms create value. id and uuid are assigned by the create. */
export interface PlannedSms {
  readonly body: string;
  readonly mailMessageId: bigint;
  readonly state: 'outgoing' | 'error';
  readonly smsType: string | null;
  readonly partnerId: bigint | null;
  readonly number: string | null;
  readonly failureType: 'sms_number_missing' | null;
}

/**
 * One planned mail.notification create value. sms_id_int and the tracker uuid
 * come from the created sms.sms; trackSms is the source's Command.create when
 * the SMS is outgoing.
 */
export interface PlannedSmsNotification {
  readonly authorId: bigint | null;
  readonly mailMessageId: bigint;
  readonly partnerId: bigint | null;
  readonly smsNumber: string | null;
  readonly notificationType: 'sms';
  readonly isRead: true;
  readonly notificationStatus: 'ready' | 'exception';
  readonly failureType: 'sms_number_missing' | null;
  readonly trackSms: boolean;
}

export interface SmsNotificationPlan {
  readonly sms: readonly PlannedSms[];
  readonly notifications: readonly PlannedSmsNotification[];
  /** The source's `if sms_all and not put_in_queue` guard; send the outgoing ones. */
  readonly queue: boolean;
}

/**
 * _notify_thread_by_sms (mail_thread.py:146-230): the SMS body is sms_content
 * when given, the plaintext body otherwise. Every 'sms' recipient becomes an
 * outgoing SMS to its forced number or phone (formatted when possible);
 * additional numbers are formatted, become outgoing when truthy and a
 * sms_number_missing error otherwise, and are skipped when a partner already
 * has that number. Each SMS plans one ready or exception notification.
 */
export function planSmsNotifications(values: SmsNotificationValues): SmsNotificationPlan {
  const body = values.smsContent || values.bodyPlain;
  const smsType = values.smsType ?? null;
  const pidToNumber = values.smsPidToNumber ?? new Map<bigint, string>();
  const partners = new Map(values.partners.map((partner) => [partner.id, partner]));
  const sms: PlannedSms[] = [];
  const partnerNumbers = new Set<string | null>();

  for (const recipient of values.recipientsData) {
    if (recipient.notif !== 'sms') {
      continue;
    }
    const partner = partners.get(recipient.id);
    if (!partner) {
      continue;
    }
    const raw = pidToNumber.get(partner.id) || partner.phone || null;
    const number = values.formatPhone(raw) || raw;
    sms.push({
      body,
      mailMessageId: values.message.id,
      state: 'outgoing',
      smsType,
      partnerId: partner.id,
      number,
      failureType: null,
    });
    partnerNumbers.add(number);
  }

  const additional = (values.smsNumbers ?? []).map(
    (number) => values.formatPhone(number) || number,
  );
  for (const number of additional) {
    if (partnerNumbers.has(number)) {
      continue;
    }
    sms.push({
      body,
      mailMessageId: values.message.id,
      state: number ? 'outgoing' : 'error',
      smsType,
      partnerId: null,
      number,
      failureType: number ? null : 'sms_number_missing',
    });
  }

  return {
    sms,
    notifications: sms.map((entry) => ({
      authorId: values.message.authorId,
      mailMessageId: values.message.id,
      partnerId: entry.partnerId,
      smsNumber: entry.number,
      notificationType: 'sms',
      isRead: true,
      notificationStatus: entry.state === 'outgoing' ? 'ready' : 'exception',
      failureType: entry.failureType,
      trackSms: entry.state === 'outgoing',
    })),
    queue: sms.length > 0 && !values.putInQueue,
  };
}

/**
 * _get_notify_valid_parameters (mail_thread.py:232-236): the SMS parameters
 * are accepted by _notify_thread in addition to the base ones.
 */
export function getNotifyValidParameters(base: ReadonlySet<string>): ReadonlySet<string> {
  return new Set([
    ...base,
    'put_in_queue',
    'sms_numbers',
    'sms_pid_to_number',
    'sms_content',
    'sms_type',
  ]);
}

/**
 * notify_cancel_by_type (mail_thread.py:238-243): an SMS cancellation also
 * cancels the pending SMS notifications through the generic helper.
 */
export function shouldCancelSmsNotifications(notificationType: string): boolean {
  return notificationType === 'sms';
}
