// Pure port of the SMS part of Odoo 20 mail.followers.
// Source: odoo-old/addons/sms/models/mail_followers.py (pinned
// 67611077d3ee): _get_recipient_data :10-29.
// The super() SQL, the recordset and the ORM stay in the caller: this module
// only rewrites the notification method of matching recipient rows.

/** The recipient data the source mutates: each partner row carries a notif. */
export interface SmsRecipientInfo {
  notif: string;
}

/**
 * A record the recipients are fetched for. partnerIds is the already resolved
 * records._mail_get_partners()[record].ids (res.partner ids following the
 * record).
 */
export interface SmsFollowerRecord {
  readonly id: bigint;
  readonly partnerIds: readonly bigint[];
}

export interface SmsRecipientDataValues<T extends SmsRecipientInfo> {
  /** The recipients_data returned by the super() implementation. */
  readonly recipientsData: ReadonlyMap<bigint, ReadonlyMap<bigint, T>>;
  /** mail.message.message_type. */
  readonly messageType: string | null;
  /** Optional partner ids restricting the recipients; null is Odoo None. */
  readonly pids?: readonly bigint[] | null;
  readonly records: readonly SmsFollowerRecord[];
}

/**
 * _get_recipient_data (mail_followers.py:10-29): for an SMS message with
 * pids or records, every recipient whose partner is one of the record's SMS
 * partners gets notif = 'sms'. records_pids comes from
 * _mail_get_partners() when pids is None, is pids for every record when pids
 * is given, and is the single key 0 otherwise. Returns a fresh structure with
 * the same keys; the source mutates its dicts in place.
 */
export function computeSmsRecipientData<T extends SmsRecipientInfo>(
  values: SmsRecipientDataValues<T>,
): Map<bigint, Map<bigint, T>> {
  const recipients = new Map<bigint, Map<bigint, T>>();
  for (const [recordId, rows] of values.recipientsData) {
    const copied = new Map<bigint, T>();
    for (const [partnerId, row] of rows) {
      copied.set(partnerId, { ...row });
    }
    recipients.set(recordId, copied);
  }

  const hasPids = values.pids !== null && values.pids !== undefined && values.pids.length > 0;
  if (values.messageType !== 'sms' || (!hasPids && values.records.length === 0)) {
    return recipients;
  }

  let recordsPids: Map<bigint, readonly bigint[]>;
  if (values.pids === null || values.pids === undefined) {
    recordsPids = new Map(values.records.map((record) => [record.id, record.partnerIds]));
  } else if (hasPids && values.records.length > 0) {
    recordsPids = new Map(
      values.records.map((record) => [record.id, values.pids as readonly bigint[]]),
    );
  } else {
    recordsPids = new Map([[0n, values.pids ?? []]]);
  }

  for (const [recordId, rows] of recipients) {
    const smsPids = recordsPids.get(recordId) ?? [];
    for (const [partnerId, row] of rows) {
      if (smsPids.includes(partnerId)) {
        rows.set(partnerId, { ...row, notif: 'sms' });
      }
    }
  }
  return recipients;
}
