// Pure port of crm_mail_plugin's contact data extension.
// Source: odoo-old/addons/crm_mail_plugin/controllers/mail_plugin.py
//   _get_contact_data :43-74
// The base mail_plugin contact values, the crm.lead access check, the lead
// search and email_normalize stay in the caller.

import { domainCondition, isTrueDomain, orDomains, type CrmLeadDomain } from './domain';
import type { LeadFormatValues } from './lead-format';

export interface ContactLeadDomainInput {
  /** `partner.id` when a partner was found; Odoo's empty recordset is null. */
  readonly partnerId: bigint | null;
  /** `partner.email_normalized`. */
  readonly partnerEmailNormalized: string | null;
  /** `partner.email`. */
  readonly partnerEmail: string | null;
  /** The email argument of the endpoint. */
  readonly email: string | null;
  /** `email_normalize(email)`; null when it does not normalize. */
  readonly emailNormalized: string | null;
}

/**
 * The lead domain of `_get_contact_data` (:54-66). A found partner searches
 * on its id plus its normalized (or raw) email; without a partner the email
 * argument is used normalized first and raw as a fallback. With nothing to
 * search on the result is Odoo's empty list domain `[]` (TRUE), which the
 * controller treats as "do not search".
 */
export function buildContactLeadDomain(input: ContactLeadDomainInput): CrmLeadDomain {
  if (input.partnerId !== null) {
    const byPartner = domainCondition('partner_id', '=', input.partnerId);
    if (input.partnerEmailNormalized) {
      return orDomains([
        byPartner,
        domainCondition('email_normalized', '=', input.partnerEmailNormalized),
      ]);
    }
    if (input.partnerEmail) {
      return orDomains([byPartner, domainCondition('email', '=', input.partnerEmail)]);
    }
    return byPartner;
  }
  if (input.emailNormalized) {
    return domainCondition('email_normalized', '=', input.emailNormalized);
  }
  if (input.email) {
    return domainCondition('email', '=', input.email);
  }
  return { op: 'and', operands: [] };
}

export interface ContactLeadValuesInput {
  /** `crm.lead.has_access('create')` (:51). */
  readonly canCreateLead: boolean;
  readonly domain: CrmLeadDomain;
  /** The `_search_and_format_leads` page; read only when the domain is not empty. */
  readonly leads: readonly LeadFormatValues[];
  readonly leadCount: number;
}

export interface ContactLeadValues {
  readonly leads?: readonly LeadFormatValues[];
  readonly lead_count?: number;
}

/**
 * The keys added to the contact values (:51-72). No create access adds no key
 * at all; an empty domain adds `leads: []` without a count; otherwise both the
 * formatted page and the total count are added.
 */
export function computeContactLeadValues(input: ContactLeadValuesInput): ContactLeadValues {
  if (!input.canCreateLead) {
    return {};
  }
  if (isTrueDomain(input.domain)) {
    return { leads: [] };
  }
  return { leads: input.leads, lead_count: input.leadCount };
}
