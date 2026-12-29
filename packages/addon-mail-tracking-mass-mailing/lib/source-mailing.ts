// Pure ports of Odoo 20 `mail_tracking_mass_mailing`.
// Source: odoo-old/addons/mail_tracking_mass_mailing (pinned 67611077d3ee):
//   models/mail_thread.py:1-12   MailThread._get_message_create_valid_field_names / _get_log_valid_parameters
//   models/mail_message.py:1-12  MailMessage.source_mailing_id field
//   wizard/mail_compose_message.py:1-12  MailComposeMessage._prepare_mail_values_static
// ORM wiring, storage, views and mail sending stay with the caller; this
// module exposes the field name, the augmented valid-name sets and the value
// propagation as plain data. See docs/diff/mail_tracking_mass_mailing.md.

/** Field name added to `mail.message` by the addon (models/mail_message.py:6). */
export const SOURCE_MAILING_FIELD = 'source_mailing_id';

/** Target model of `source_mailing_id` (Many2one, models/mail_message.py:6). */
export const SOURCE_MAILING_TARGET_MODEL = 'mailing.mailing';

/** Search filter name added to the message search view (views/mail_message_views.xml). */
export const SOURCE_MAILING_GROUP_FILTER = 'group_by_source_mailing_id';

/**
 * `MailThread._get_message_create_valid_field_names` (mail_thread.py:5-8):
 * the base set unioned with {`source_mailing_id`}. Returns a new set; the
 * input is not mutated.
 */
export function addSourceMailingToMessageCreateValidFieldNames(
  base: ReadonlySet<string> | readonly string[],
): Set<string> {
  const result = new Set(base);
  result.add(SOURCE_MAILING_FIELD);
  return result;
}

/**
 * `MailThread._get_log_valid_parameters` (mail_thread.py:9-12): the base set
 * unioned with {`source_mailing_id`}. Returns a new set.
 */
export function addSourceMailingToLogValidParameters(
  base: ReadonlySet<string> | readonly string[],
): Set<string> {
  const result = new Set(base);
  result.add(SOURCE_MAILING_FIELD);
  return result;
}

/**
 * `MailComposeMessage._prepare_mail_values_static` (mail_compose_message.py:8-12):
 * propagates the composer's `mass_mailing_id` onto the outgoing message
 * values as `source_mailing_id`. Returns a shallow copy with the field set;
 * an empty/missing mailing becomes `null` (Odoo's `False`).
 */
export function propagateSourceMailingId<T extends Record<string, unknown>>(
  values: T,
  massMailingId: number | null | undefined,
): T & { readonly source_mailing_id: number | null } {
  return { ...values, source_mailing_id: massMailingId ?? null };
}

/** Convenience predicate for the augmented field name. */
export function isSourceMailingField(name: string): boolean {
  return name === SOURCE_MAILING_FIELD;
}
