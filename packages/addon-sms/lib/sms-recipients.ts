// Pure port of the _message_sms recipient resolution.
// Source: odoo-old/addons/sms/models/mail_thread.py (pinned 67611077d3ee),
// _message_sms :96-136, recipient part :113-126, on top of
// _phone_get_recipients_info (phone_validation/models/models.py:147-251),
// whose decision is ported in @odoo/addon-phone-validation. Recordsets,
// rendering, message_post and DML stay in the caller.

import type { RecipientInfo } from '@odoo/addon-phone-validation';

export interface SmsRecipientPartner {
  readonly id: bigint;
}

export interface SmsRecipientResolutionInput {
  /** _phone_get_recipients_info(force_field=numberField)[record.id]. */
  readonly info: RecipientInfo;
  /** _mail_get_partners()[record.id], in order. */
  readonly partners: readonly SmsRecipientPartner[];
  /** The partner_ids argument; null is Odoo's False. */
  readonly partnerIds?: readonly bigint[] | null;
  /** The sms_numbers argument; null is Odoo's None. */
  readonly smsNumbers?: readonly (string | null)[] | null;
  /** The sms_pid_to_number argument, updated in place by the source. */
  readonly smsPidToNumber?: ReadonlyMap<bigint, string> | null;
}

export interface SmsRecipientResolution {
  readonly partnerIds: readonly bigint[];
  readonly smsNumbers: readonly (string | null)[];
  readonly smsPidToNumber: ReadonlyMap<bigint, string>;
}

/**
 * _message_sms recipient part (mail_thread.py:113-126): given the record's
 * recipient info, a sanitized number wins over the raw one; it is forced for
 * the first partner, that partner is prepended to partner_ids, and when no
 * partner is found the number is prepended to sms_numbers or, with neither
 * number nor sms numbers, a void number is queued so the notification can be
 * fixed from the SMS wizards. The caller decides whether the branch runs
 * (number_field given, or partner_ids is false and sms_numbers is none), and
 * the info's partner is the one at partnerIndex.
 */
export function resolveSmsRecipients(input: SmsRecipientResolutionInput): SmsRecipientResolution {
  const smsPidToNumber = new Map(input.smsPidToNumber ?? []);
  let partnerIds = [...(input.partnerIds ?? [])];
  let smsNumbers = [...(input.smsNumbers ?? [])];

  const partner =
    input.info.partnerIndex === null ? undefined : input.partners[input.info.partnerIndex];
  const infoPartnerIds = partner ? [partner.id] : [];
  const infoNumber = input.info.sanitized || input.info.number;

  if (infoPartnerIds.length > 0 && infoNumber) {
    smsPidToNumber.set(infoPartnerIds[0], infoNumber);
  }
  if (infoPartnerIds.length > 0) {
    partnerIds = [...infoPartnerIds, ...partnerIds];
  } else if (infoNumber) {
    smsNumbers = [infoNumber, ...smsNumbers];
  } else if (smsNumbers.length === 0) {
    smsNumbers = [null];
  }

  return { partnerIds, smsNumbers, smsPidToNumber };
}
