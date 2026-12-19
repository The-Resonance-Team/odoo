// Pure ports of the crm.lead._process_leads loop decisions.
// Source: odoo-old/addons/crm_iap_enrich/models/crm_lead.py (pinned
// 67611077d3ee) :51-81, including the template xmlids at :64-67 and :74-77.
// `tools.email_normalize` is not ported: the caller supplies its result, as in
// addon-crm's contact compute.

import { isGenericMailProvider } from './mail-providers';

/** The mail template posted when a lead is marked done: crm_lead.py:64-67, :74-77. */
export type LeadEnrichTemplate = 'no-email' | 'notfound';

export type LeadEnrichAction =
  | { readonly action: 'skip'; readonly reason: 'won-or-done' | 'no-email' }
  | { readonly action: 'mark-done'; readonly template: LeadEnrichTemplate }
  | { readonly action: 'enrich'; readonly domain: string };

export interface LeadEnrichCandidate {
  readonly probability: number | null;
  readonly iapEnrichDone: boolean;
  readonly emailFrom: string | null;
  /**
   * `tools.email_normalize(email_from)`, which is not ported. When omitted the
   * raw email is used; an explicit null means normalization failed.
   */
  readonly emailFromNormalized?: string | null;
}

function domainOf(normalizedEmail: string): string {
  const domain = normalizedEmail.split('@')[1];
  if (domain === undefined) {
    // Odoo would raise IndexError; a normalized email always has a domain.
    throw new Error(`normalized email has no domain: ${normalizedEmail}`);
  }
  return domain;
}

/**
 * One lead of `_process_leads` (crm_lead.py:53-79): won or already enriched
 * leads are skipped, a lead without email is skipped, an email that does not
 * normalize or whose domain is a generic provider is marked done (with the
 * no-email or notfound template), and anything else is sent for enrichment
 * with its domain.
 */
export function classifyLeadEnrichment(lead: LeadEnrichCandidate): LeadEnrichAction {
  if (lead.probability === 100 || lead.iapEnrichDone) {
    return { action: 'skip', reason: 'won-or-done' };
  }
  if (!lead.emailFrom) {
    return { action: 'skip', reason: 'no-email' };
  }
  const normalizedEmail =
    lead.emailFromNormalized === undefined ? lead.emailFrom : lead.emailFromNormalized;
  if (!normalizedEmail) {
    return { action: 'mark-done', template: 'no-email' };
  }
  const domain = domainOf(normalizedEmail);
  if (isGenericMailProvider(domain)) {
    return { action: 'mark-done', template: 'notfound' };
  }
  return { action: 'enrich', domain };
}

export interface LeadEnrichRecord extends LeadEnrichCandidate {
  readonly id: bigint;
}

export interface LeadEnrichPlanEntry {
  readonly leadId: bigint;
  readonly domain: string;
}

export interface LeadEnrichDoneEntry {
  readonly leadId: bigint;
  readonly template: LeadEnrichTemplate;
}

export interface LeadEnrichBatchPlan {
  /** The `lead_emails` dict (crm_lead.py:52, :79), in insertion order. */
  readonly enrich: readonly LeadEnrichPlanEntry[];
  /** Leads marked done with a template before the request (crm_lead.py:63-77). */
  readonly markDone: readonly LeadEnrichDoneEntry[];
}

/**
 * The loop of `_process_leads` over a recordset (crm_lead.py:52-81). It keeps
 * the lead_emails dict semantics: keyed by lead id, later duplicates keep the
 * key's first position and the last domain. An empty `enrich` list is Odoo's
 * `if not lead_emails: return empty` (:80-81), so the caller makes no request.
 */
export function planLeadEnrichment(leads: readonly LeadEnrichRecord[]): LeadEnrichBatchPlan {
  const enrich = new Map<bigint, string>();
  const markDone: LeadEnrichDoneEntry[] = [];
  for (const lead of leads) {
    const action = classifyLeadEnrichment(lead);
    if (action.action === 'enrich') {
      enrich.set(lead.id, action.domain);
    } else if (action.action === 'mark-done') {
      markDone.push({ leadId: lead.id, template: action.template });
    }
  }
  return {
    enrich: [...enrich].map(([leadId, domain]) => ({ leadId, domain })),
    markDone,
  };
}
