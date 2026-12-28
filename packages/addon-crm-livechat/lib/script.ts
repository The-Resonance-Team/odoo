// Pure port of crm_livechat chatbot.script lead stats and res.users store flag.
// Sources:
//   odoo-old/addons/crm_livechat/models/chatbot_script.py  (lead_count, action)
//   odoo-old/addons/crm_livechat/models/res_users.py       (store flag)
// ORM/search/action dispatch stay in the caller: these functions only decide
// values and domains.

export const CHATBOT_SCRIPT_MODEL = 'chatbot.script';
export const CRM_LEAD_ALL_LEADS_ACTION = 'crm.crm_lead_all_leads';
export const SALES_MANAGER_GROUP = 'sales_team.group_sale_salesman';

/** UTM/reference key used by crm_livechat (chatbot_script.py:19, :27). */
export function chatbotUtmReference(scriptModelName: string, scriptId: bigint): string {
  return `${scriptModelName},${scriptId.toString()}`;
}

export interface LeadCountInput {
  readonly scriptModelName: string;
  readonly scriptId: bigint;
  /** Counts keyed by utm_reference, as returned by _read_group. */
  readonly countsByUtmReference: ReadonlyMap<string, number>;
}

/**
 * _compute_lead_count (chatbot_script.py:12-21): count leads whose
 * utm_reference matches "model,id" (including inactive leads).
 */
export function computeChatbotLeadCount(input: LeadCountInput): number {
  const ref = chatbotUtmReference(input.scriptModelName, input.scriptId);
  return input.countsByUtmReference.get(ref) ?? 0;
}

export interface LeadActionDomainCondition {
  readonly field: 'utm_reference';
  readonly operator: '=';
  readonly value: string;
}

/**
 * action_view_leads (chatbot_script.py:23-28): opens crm.crm_lead_all_leads
 * filtered to the script's utm_reference, with create disabled.
 */
export function planChatbotLeadsAction(input: {
  readonly scriptModelName: string;
  readonly scriptId: bigint;
}): {
  readonly actionXmlId: typeof CRM_LEAD_ALL_LEADS_ACTION;
  readonly domain: readonly [LeadActionDomainCondition];
  readonly context: { readonly create: false };
} {
  const ref = chatbotUtmReference(input.scriptModelName, input.scriptId);
  return {
    actionXmlId: CRM_LEAD_ALL_LEADS_ACTION,
    domain: [{ field: 'utm_reference', operator: '=', value: ref }],
    context: { create: false },
  };
}

/**
 * res.users._store_init_global_fields (res_users.py:10-12): exposes
 * has_access_create_lead from the sales_team.group_sale_salesman group.
 */
export function computeHasAccessCreateLead(input: { readonly hasSalesmanGroup: boolean }): boolean {
  return input.hasSalesmanGroup;
}
