// Pure ports of the crm_lead extension of crm_iap_mine.
// Source: odoo-old/addons/crm_iap_mine/models/crm_lead.py

export const LEAD_MINING_REQUEST_FIELD = 'lead_mining_request_id';

/**
 * `_merge_get_fields` (crm_lead.py:12-13): the base field list plus the lead
 * mining request link, order and duplicates preserved.
 */
export function mergeGetFields(baseFields: readonly string[]): readonly string[] {
  return [...baseFields, LEAD_MINING_REQUEST_FIELD];
}

export interface GenerateLeadsAction {
  readonly name: string;
  readonly type: 'ir.actions.act_window';
  readonly res_model: 'crm.iap.lead.mining.request';
  readonly target: 'new';
  readonly views: readonly (readonly [false, 'form'])[];
  readonly context: { readonly is_modal: true };
}

/**
 * `action_generate_leads` (crm_lead.py:16-24): the window action that opens a
 * new lead mining request in a modal. The name is the English msgid.
 */
export function actionGenerateLeads(): GenerateLeadsAction {
  return {
    name: 'Need help reaching your target?',
    type: 'ir.actions.act_window',
    res_model: 'crm.iap.lead.mining.request',
    target: 'new',
    views: [[false, 'form']],
    context: { is_modal: true },
  };
}
