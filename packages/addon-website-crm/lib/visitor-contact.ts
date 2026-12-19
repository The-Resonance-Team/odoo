// Pure ports of the website.visitor contact and message composer decisions.
// Source: odoo-old/addons/website_crm/models/website_visitor.py
//   _compute_email_phone              :18-31
//   _check_for_message_composer       :33-43
//   _prepare_message_composer_context :58-69
// The base website.visitor methods are not ported in this repo: the caller
// supplies the super() outcome and performs the partner assignment writes.

import type { ConfidenceLead } from './lead-sort';
import { sortLeadsByConfidence } from './lead-sort';

export interface VisitorContactLead {
  readonly id: bigint;
  /** `create_date`, ISO-sortable; the override sorts it descending. */
  readonly createDate: string;
  /** `email_normalized` (computed by crm.lead, supplied by the caller). */
  readonly emailNormalized: string | false;
  readonly phone: string | false;
}

export interface VisitorContactInput {
  readonly partnerId: bigint | false;
  /** `partner_id.email_normalized`; false when the partner has no email. */
  readonly partnerEmailNormalized: string | false;
  /** `partner_id.phone`; false when the partner has no phone. */
  readonly partnerPhone: string | false;
  /** `visitor.lead_ids.ids` in recordset order. */
  readonly leadIds: readonly bigint[];
  /** The lead records; entries outside `leadIds` are ignored. */
  readonly leads: readonly VisitorContactLead[];
}

export interface VisitorContactValues {
  readonly email: string | false;
  readonly mobile: string | false;
}

/**
 * _compute_email_phone (website_visitor.py:18-31): the super() compute takes
 * the partner's email/phone. When either is still empty, the visitor's leads
 * are sorted by `create_date` descending and the first lead with an email
 * fills `email`, the first with a phone fills `mobile`; each field fills
 * independently. Ties keep the input order (Odoo's stable `sorted`), and the
 * port models one visitor, so the cross-visitor tie order is not reproduced.
 */
export function computeEmailPhone(input: VisitorContactInput): VisitorContactValues {
  let email: string | false = input.partnerId ? input.partnerEmailNormalized || false : false;
  let mobile: string | false = input.partnerId ? input.partnerPhone || false : false;
  if (email && mobile) {
    return { email, mobile };
  }

  const leadIds = new Set(input.leadIds);
  const seen = new Set<bigint>();
  const leads: VisitorContactLead[] = [];
  for (const lead of input.leads) {
    if (leadIds.has(lead.id) && !seen.has(lead.id)) {
      seen.add(lead.id);
      leads.push(lead);
    }
  }
  leads.sort((a, b) => (a.createDate === b.createDate ? 0 : a.createDate < b.createDate ? 1 : -1));

  if (!email) {
    email = leads.find((lead) => lead.emailNormalized)?.emailNormalized ?? false;
  }
  if (!mobile) {
    mobile = leads.find((lead) => lead.phone)?.phone ?? false;
  }
  return { email, mobile };
}

export interface MessageComposerLead extends ConfidenceLead {
  readonly partnerId: bigint | false;
}

export interface MessageComposerCheckInput {
  /** `super()._check_for_message_composer()`: a partner with an email. */
  readonly superCheck: boolean;
  /** `visitor.lead_ids` in recordset order. */
  readonly leads: readonly MessageComposerLead[];
}

export type MessageComposerCheckPlan =
  | { readonly needsComposer: false }
  | { readonly needsComposer: true; readonly partnerPlan: null }
  | {
      readonly needsComposer: true;
      readonly partnerPlan: {
        /** `self.lead_ids[0]`, the unsorted first lead. */
        readonly mainLeadId: bigint;
        /** `_handle_partner_assignment(create_missing=True)`. */
        readonly createMissing: true;
        /** Then `self.partner_id = main_lead.partner_id.id`. */
        readonly assignVisitorPartner: true;
      };
    };

/**
 * _check_for_message_composer (website_visitor.py:33-43): the super() check
 * wins. Otherwise, with leads, the composer is offered; when no lead has a
 * partner, a partner is created for the first lead (recordset order) and
 * assigned to the visitor. When some lead already has a partner, Odoo returns
 * true without assigning anything to the visitor.
 */
export function planMessageComposerCheck(
  input: MessageComposerCheckInput,
): MessageComposerCheckPlan {
  if (input.superCheck) {
    return { needsComposer: true, partnerPlan: null };
  }
  if (input.leads.length === 0) {
    return { needsComposer: false };
  }
  const sortedLeads = sortLeadsByConfidence(input.leads, true);
  if (sortedLeads.some((lead) => lead.partnerId)) {
    return { needsComposer: true, partnerPlan: null };
  }
  return {
    needsComposer: true,
    partnerPlan: {
      mainLeadId: input.leads[0].id,
      createMissing: true,
      assignVisitorPartner: true,
    },
  };
}

export interface MessageComposerContextInput {
  readonly partnerId: bigint | false;
  /** `visitor.lead_ids` in recordset order. */
  readonly leads: readonly MessageComposerLead[];
}

export interface LeadMessageComposerContext {
  readonly default_model: 'crm.lead';
  readonly default_res_id: bigint;
  readonly default_partner_ids: readonly bigint[];
}

/**
 * _prepare_message_composer_context (website_visitor.py:58-69): when the
 * visitor has no partner and some lead does, the composer targets the
 * best-confidence lead and its partner (the first partner in that order).
 * Returning null means Odoo falls back to the base res.partner context.
 */
export function prepareMessageComposerContext(
  input: MessageComposerContextInput,
): LeadMessageComposerContext | null {
  if (input.partnerId || input.leads.length === 0) {
    return null;
  }
  const sortedLeads = sortLeadsByConfidence(input.leads, true);
  const partnerIds: bigint[] = [];
  const seen = new Set<bigint>();
  for (const lead of sortedLeads) {
    if (lead.partnerId && !seen.has(lead.partnerId)) {
      seen.add(lead.partnerId);
      partnerIds.push(lead.partnerId);
    }
  }
  const partnerId = partnerIds[0];
  if (partnerId === undefined) {
    return null;
  }
  return {
    default_model: 'crm.lead',
    default_res_id: sortedLeads[0].id,
    default_partner_ids: [partnerId],
  };
}
