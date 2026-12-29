// Pure port of crm.lead._merge_get_fields extension.
// Source: odoo-old/addons/website_crm_iap_reveal/models/crm_lead.py:14-15

/** Fields reveal adds to the crm.lead merge whitelist (crm_lead.py:15). */
export const REVEAL_MERGE_FIELDS = ['reveal_ip', 'reveal_iap_credits', 'reveal_rule_id'] as const;

export type RevealMergeField = (typeof REVEAL_MERGE_FIELDS)[number];

/** Append the reveal merge fields to a parent merge field list (crm_lead.py:14-15). */
export function mergeGetFields(parent: readonly string[]): readonly string[] {
  return [...parent, ...REVEAL_MERGE_FIELDS];
}
