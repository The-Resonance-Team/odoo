// Pure ports of the crm.lead.forward.to.partner grouping and onchanges.
// Source: odoo-old/addons/website_crm_partner_assign/wizard/crm_forward_to_partner.py
//   action_forward               :59-113
//   _onchange_lead_id            :142-153
//   _onchange_partner_assigned_id :155-166
// Mail sending, subscribes and writes stay in the caller.

import { joinLocation, type ForwardPartner } from './forward-wizard';

export interface ForwardLinePartner {
  readonly partnerAssignedId: bigint | null;
  readonly partnerName: string | null;
  readonly partnerEmail: string | null;
}

export interface MissingEmailInput {
  readonly forwardType: string;
  readonly lines: readonly ForwardLinePartner[];
  readonly selectedPartner: { readonly name: string | null; readonly email: string | null } | null;
}

export interface MissingEmailResult {
  /** Names without an email, in first-seen order (Odoo's set order is arbitrary). */
  readonly missingNames: readonly string[];
  /** Odoo's English UserError message, or null. */
  readonly error: string | null;
}

/**
 * The checks of `action_forward` (crm_forward_to_partner.py:67-75): in the
 * automatic mode every assigned partner needs an email; in the single mode
 * the selected partner needs one. The caller raises the error.
 */
export function collectMissingPartnerEmails(input: MissingEmailInput): MissingEmailResult {
  const missing = new Set<string>();
  if (input.forwardType !== 'single') {
    for (const line of input.lines) {
      if (line.partnerAssignedId !== null && !line.partnerEmail) {
        missing.add(line.partnerName ?? 'False');
      }
    }
    if (missing.size > 0) {
      const names = [...missing];
      return {
        missingNames: names,
        error: `Set an email address for the partner(s): ${names.join(', ')}`,
      };
    }
  }
  if (input.forwardType === 'single' && !input.selectedPartner?.email) {
    return {
      missingNames: [],
      error: `Set an email address for the partner ${input.selectedPartner?.name ?? 'False'}`,
    };
  }
  return { missingNames: [], error: null };
}

export interface ForwardAssignationLine {
  readonly partnerAssignedId: bigint | null;
  readonly leadLink: string;
  readonly leadId: bigint;
}

export interface ForwardPartnerGroup {
  readonly partnerId: bigint;
  readonly leads: readonly { readonly leadLink: string; readonly leadId: bigint }[];
}

/**
 * The grouping of `action_forward` (crm_forward_to_partner.py:77-89): the
 * partner is `forward_type == 'single' and partner_id or lead.partner_assigned_id`,
 * so a single forward without a selected partner falls back to the line's
 * partner. Lines without a partner are dropped; groups keep first-seen order.
 */
export function groupAssignationLinesByPartner(input: {
  readonly forwardType: string;
  readonly selectedPartnerId: bigint | null;
  readonly lines: readonly ForwardAssignationLine[];
}): ForwardPartnerGroup[] {
  const groups = new Map<bigint, { leadLink: string; leadId: bigint }[]>();
  for (const line of input.lines) {
    const selected = input.forwardType === 'single' ? input.selectedPartnerId : null;
    const partnerId = selected ?? line.partnerAssignedId;
    if (partnerId === null) {
      continue;
    }
    const details = { leadLink: line.leadLink, leadId: line.leadId };
    const leads = groups.get(partnerId);
    if (leads) {
      leads.push(details);
    } else {
      groups.set(partnerId, [details]);
    }
  }
  return [...groups].map(([partnerId, leads]) => ({ partnerId, leads }));
}

export interface ForwardWriteValues {
  readonly partnerAssignedId: bigint;
  readonly userId: bigint | null;
}

/** The write values of `action_forward` (crm_forward_to_partner.py:109-110). */
export function computeForwardWriteValues(
  group: ForwardPartnerGroup,
  partnerById: ReadonlyMap<bigint, ForwardPartner>,
): ForwardWriteValues {
  return {
    partnerAssignedId: group.partnerId,
    userId: partnerById.get(group.partnerId)?.userId ?? null,
  };
}

export interface PortalContact {
  readonly userIds: readonly bigint[];
  /** `user_ids[0].all_group_ids`. */
  readonly firstUserGroupIds: readonly bigint[];
}

export interface PartnerInPortalInput {
  readonly childContacts: readonly PortalContact[];
  readonly partnerContacts: readonly PortalContact[];
  readonly portalGroupId: bigint | null;
}

/**
 * The `in_portal` loop of `action_forward` (crm_forward_to_partner.py:91-99):
 * contacts with users are checked through their first user, and the last one
 * wins because Odoo reassigns `in_portal` on every iteration. The
 * `child_ids or partner` fallback is modelled by passing both lists.
 */
export function computePartnerInPortal(input: PartnerInPortalInput): boolean {
  if (input.portalGroupId === null) {
    return false;
  }
  const contacts = input.childContacts.length > 0 ? input.childContacts : input.partnerContacts;
  let inPortal = false;
  for (const contact of contacts) {
    if (contact.userIds.length === 0) {
      continue;
    }
    inPortal = contact.firstUserGroupIds.includes(input.portalGroupId);
  }
  return inPortal;
}

export interface LocationLead {
  readonly countryName: string | null;
  readonly city: string | null;
}

export interface LocationPartner {
  readonly countryName: string | null;
  readonly city: string | null;
}

export interface LeadOnchangeValues {
  readonly leadLocation: string | null;
}

/**
 * `_onchange_lead_id` (crm_forward_to_partner.py:142-153): the location is the
 * country then city, or False without a lead.
 */
export function applyLeadOnchange(input: {
  readonly lead: LocationLead | null;
  readonly leadLocation: string | null;
}): LeadOnchangeValues {
  return {
    leadLocation: input.lead ? joinLocation(input.lead.countryName, input.lead.city) : null,
  };
}

export interface PartnerAssignedOnchangeInput {
  readonly partner: LocationPartner | null;
  readonly leadLocation: string | null;
  readonly partnerLocation: string | null;
}

export interface PartnerAssignedOnchangeValues {
  readonly leadLocation: string | null;
  readonly partnerLocation: string | null;
}

/**
 * `_onchange_partner_assigned_id` (crm_forward_to_partner.py:155-166): the
 * partner location is recomputed, and Odoo's no-partner branch resets
 * `lead_location` (not `partner_location`) - ported as is.
 */
export function applyPartnerAssignedOnchange(
  input: PartnerAssignedOnchangeInput,
): PartnerAssignedOnchangeValues {
  if (!input.partner) {
    return { leadLocation: null, partnerLocation: input.partnerLocation };
  }
  return {
    leadLocation: input.leadLocation,
    partnerLocation: joinLocation(input.partner.countryName, input.partner.city),
  };
}
