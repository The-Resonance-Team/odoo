// Pure port of Odoo 20 mailing.mailing.action_redirect_to_leads_and_opportunities
// (odoo-old/addons/mass_mailing_crm/models/mailing_mailing.py:38-55).

export interface RedirectToLeadsInput {
  readonly useLeads: boolean;
  readonly mailings: readonly { readonly model: string; readonly id: number | bigint | string }[];
}

export interface RedirectToLeadsAction {
  readonly context: {
    readonly active_test: false;
    readonly create: false;
    readonly search_default_group_by_create_date_day: true;
    readonly crm_lead_view_hide_month: true;
  };
  readonly domain: readonly [readonly ['utm_reference', 'in', string[]]];
  readonly help: string;
  readonly name: string;
  readonly res_model: 'crm.lead';
  readonly type: 'ir.actions.act_window';
  readonly view_mode: string;
}

/**
 * Build the action. help is the Markup template Odoo renders.
 */
export function buildRedirectToLeadsAndOpportunitiesAction(
  input: RedirectToLeadsInput,
): RedirectToLeadsAction {
  const text = input.useLeads ? 'Leads' : 'Opportunities';
  const helperHeader = 'No ' + text + ' yet!';
  const helperMessage =
    'Note that Odoo cannot track replies if they are sent towards email addresses to this database.';
  const help =
    '<p class="o_view_nocontent_smiling_face">' +
    helperHeader +
    '</p><p>' +
    helperMessage +
    '</p>';
  const references = input.mailings.map((mailing) => mailing.model + ',' + String(mailing.id));
  return {
    context: {
      active_test: false,
      create: false,
      search_default_group_by_create_date_day: true,
      crm_lead_view_hide_month: true,
    },
    domain: [['utm_reference', 'in', references]],
    help,
    name: 'Leads Analysis',
    res_model: 'crm.lead',
    type: 'ir.actions.act_window',
    view_mode: 'list,pivot,graph,form',
  };
}
