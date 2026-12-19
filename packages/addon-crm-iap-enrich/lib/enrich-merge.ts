// Pure port of the crm.lead merge entry contributed by crm_iap_enrich.
// Source: odoo-old/addons/crm_iap_enrich/models/crm_lead.py (pinned
// 67611077d3ee) :209-213.

export interface MergeIapEnrichLead {
  readonly iapEnrichDone: boolean;
}

/**
 * `_merge_get_fields_specific` (crm_lead.py:209-213): the merged lead gets
 * `iap_enrich_done` when any lead being merged has it set. Odoo's `any` over an
 * empty sequence is false. The rest of the merge framework is the caller's.
 */
export function computeMergeIapEnrichDone(leads: readonly MergeIapEnrichLead[]): boolean {
  return leads.some((lead) => lead.iapEnrichDone);
}
