// Pure ports of the ir.model SMS extension.
// Source: odoo-old/addons/sms/models/ir_model.py (pinned 67611077d3ee):
// - _compute_is_mail_thread_sms :16-25
// - _search_is_mail_thread_sms  :27-40
// The env lookups, field registries and search are the caller's; these
// functions take plain model descriptions.

import { getNumberFields } from '@odoo/addon-phone-validation';

export interface MailThreadSmsModel {
  /** `ir.model.model`: the technical model name. */
  readonly model: string;
  /** `ir.model.is_mail_thread`. */
  readonly isMailThread: boolean;
  /** `ModelObject._fields` keys. */
  readonly fields: readonly string[];
  /** `ModelObject._mail_get_partner_fields()`. */
  readonly partnerFields: readonly string[];
}

export interface MailThreadSmsCandidate extends MailThreadSmsModel {
  /** `ir.model.id`. */
  readonly id: number;
}

/**
 * `_phone_get_number_fields() + _mail_get_partner_fields()`
 * (ir_model.py:21 and :36): the fields that can carry a recipient.
 */
export function smsPotentialFields(
  fields: readonly string[],
  partnerFields: readonly string[],
): string[] {
  return [...getNumberFields(fields), ...partnerFields];
}

/**
 * `_compute_is_mail_thread_sms` (ir_model.py:16-25): a mail-thread model
 * supports SMS when it has a phone number field or a partner field. A
 * non-mail-thread model is false.
 */
export function isMailThreadSms(model: MailThreadSmsModel): boolean {
  if (!model.isMailThread) {
    return false;
  }
  return smsPotentialFields(model.fields, model.partnerFields).some((fname) =>
    model.fields.includes(fname),
  );
}

/** The domain returned by `_search_is_mail_thread_sms` (ir_model.py:40). */
export type MailThreadSmsDomain = readonly ['id', 'in', readonly number[]];

/**
 * `_search_is_mail_thread_sms` (ir_model.py:27-40): only the 'in' operator is
 * implemented; Odoo ignores the searched value. Thread models whose model is
 * not in the environment are skipped, then the SMS-capable ones are kept.
 * Returns null for the operators Odoo leaves to the ORM (NotImplemented).
 */
export function planMailThreadSmsSearch(
  operator: string,
  threadModels: readonly MailThreadSmsCandidate[],
  knownModels: ReadonlySet<string>,
): MailThreadSmsDomain | null {
  if (operator !== 'in') {
    return null;
  }
  const ids = threadModels
    .filter((model) => knownModels.has(model.model))
    .filter((model) => isMailThreadSms(model))
    .map((model) => model.id);
  return ['id', 'in', ids];
}
