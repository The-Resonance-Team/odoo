// Pure port of the Odoo 20 mail.bot help-request decision.
// Source: odoo-old/addons/mail_bot/models/mail_bot.py (pinned 67611077d3ee)
//   _is_help_requested :330-334

/**
 * `_is_help_requested` (:330-334): a body mentioning help or a question mark,
 * or a user whose last onboarding answer failed. Odoo checks both the source
 * token and its translation; only the English msgid is ported here, so
 * `_('help')` is the same 'help'. Translations stay with the caller.
 */
export function isHelpRequested(body: string, odoobotFailed = false): boolean {
  return body.includes('help') || body.includes('?') || odoobotFailed;
}
