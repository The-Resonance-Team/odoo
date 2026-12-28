// Pure port of crm_livechat /lead command decisions.
// Source: odoo-old/addons/crm_livechat/models/discuss_channel.py
//   execute_command_lead :37-60
// Bus notification delivery, lead creation and message posting stay in the
// caller: these functions only decide the command outcome.

export const LEAD_COMMAND = '/lead';

export type LeadCommandOutcome =
  | { readonly kind: 'help' }
  | { readonly kind: 'create'; readonly key: string };

/**
 * execute_command_lead (discuss_channel.py:37-60): a body whose stripped form
 * is exactly "/lead" shows the usage hint; any other body creates a lead
 * (the original key is passed through).
 */
export function parseLeadCommand(body: string): LeadCommandOutcome {
  if (body.trim() === LEAD_COMMAND) {
    return { kind: 'help' };
  }
  return { kind: 'create', key: body };
}

/** The transient help message content (discuss_channel.py:41-49). */
export function buildLeadCommandHelpMessage(): string {
  return 'Create a new lead with: ' + '<pre>/lead <i>lead title</i></pre>';
}

/**
 * Notification body posted after lead creation (discuss_channel.py:55-59).
 * The caller supplies the lead HTML link (Odoo uses _get_html_link_with_href).
 */
export function buildLeadCreatedNotification(leadHtmlLink: string): string {
  return (
    '<div class="o_mail_notification" data-oe-type="create-lead">' +
    `created a new lead: ${leadHtmlLink}</div>`
  );
}
