// Pure port of Odoo 20 mailing.mailing.action_create_mailing_template_with_leads
// (odoo-old/addons/mass_mailing_crm/models/mailing_mailing.py:21-36).

export interface MailingTemplateWithLeadsAction {
  readonly type: 'ir.actions.act_window';
  readonly res_model: 'mailing.mailing';
  readonly name: string;
  readonly views: readonly [readonly [false, 'form']];
  readonly context: {
    readonly default_mailing_model_id: number;
    readonly default_reply_to: string | false;
    readonly default_reply_to_mode: 'new';
  };
}

export interface MailingTemplateWithLeadsInput {
  /** crm.team._get_default_team_id().alias_email (or null/False). */
  readonly defaultTeamAliasEmail: string | null | false;
  /** env.user.sale_team_id.alias_email (or null/False). */
  readonly userSaleTeamAliasEmail: string | null | false;
  /** ir.model._get_id('res.partner'), resolved by the caller. */
  readonly mailingModelId: number;
}

/**
 * Build the action. reply_to is the first truthy alias email, else False.
 */
export function buildMailingTemplateWithLeadsAction(
  input: MailingTemplateWithLeadsInput,
): MailingTemplateWithLeadsAction {
  const replyTo =
    input.defaultTeamAliasEmail || input.userSaleTeamAliasEmail || false;
  return {
    type: 'ir.actions.act_window',
    res_model: 'mailing.mailing',
    name: 'Lead Recall',
    views: [[false, 'form']],
    context: {
      default_mailing_model_id: input.mailingModelId,
      default_reply_to: replyTo === false ? false : String(replyTo),
      default_reply_to_mode: 'new',
    },
  };
}
