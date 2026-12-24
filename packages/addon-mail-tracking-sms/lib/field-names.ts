// Pure ports of the mail_tracking_sms MailThread field-name extensions.
// Source: odoo-old/addons/mail_tracking_sms/models/mail_thread.py (pinned
// 67611077d3ee): _get_message_create_valid_field_names :7-10,
// _get_log_valid_parameters :12-15.

export const SOURCE_SMS_TEMPLATE_FIELD = 'source_sms_template_id' as const;

/**
 * _get_message_create_valid_field_names (mail_thread.py:7-10): the SMS
 * source field is accepted when creating a message, in addition to whatever
 * the base (mail, mail_tracking) already allows.
 */
export function getMessageCreateValidFieldNames(
  base: ReadonlySet<string>,
): ReadonlySet<string> {
  return new Set([...base, SOURCE_SMS_TEMPLATE_FIELD]);
}

/**
 * _get_log_valid_parameters (mail_thread.py:12-15): the SMS source field is
 * accepted as a log parameter, in addition to the base set.
 */
export function getLogValidParameters(base: ReadonlySet<string>): ReadonlySet<string> {
  return new Set([...base, SOURCE_SMS_TEMPLATE_FIELD]);
}
