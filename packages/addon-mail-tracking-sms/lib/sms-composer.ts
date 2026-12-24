// Pure ports of the mail_tracking_sms SmsComposer prepare-value extensions.
// Source: odoo-old/addons/mail_tracking_sms/wizard/sms_composer.py (pinned
// 67611077d3ee): _action_send_sms_comment_prepare_values :7-10,
// _prepare_mass_log_values :12-15.

/**
 * _action_send_sms_comment_prepare_values (sms_composer.py:7-10): the base
 * composer values are extended with the template id that generated the SMS.
 * templateId is self.template_id.id (null when no template is set).
 */
export function prepareSmsCommentValues(
  base: Readonly<Record<string, unknown>>,
  templateId: bigint | null,
): Record<string, unknown> {
  return { ...base, 'source_sms_template_id': templateId };
}

/**
 * _prepare_mass_log_values (sms_composer.py:12-15): as for comment mode, the
 * mass-log values are extended with the generating template id.
 */
export function prepareMassLogValues(
  base: Readonly<Record<string, unknown>>,
  templateId: bigint | null,
): Record<string, unknown> {
  return { ...base, 'source_sms_template_id': templateId };
}
