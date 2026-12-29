// Pure ports of the crm.lead.forward.to.partner wizard.
// Source: odoo-old/addons/website_crm_partner_assign/wizard/crm_forward_to_partner.py
//   _convert_to_assignation_line :16-34
//   default_get                  :36-57
//   get_lead_portal_url          :115-120
//   forward_type selection       :122-125
// The grouping, email checks and onchanges are in forward-grouping.ts.
// Recordsets, templates, mail sending, subscribes and writes stay in the
// caller: these functions only decide values.

export type ForwardType = 'single' | 'assigned';

export interface SelectionEntry<T extends string> {
  readonly value: T;
  readonly label: string;
}

/** The `forward_type` selection (crm_forward_to_partner.py:122-125). */
export const FORWARD_TYPE_SELECTION: readonly SelectionEntry<ForwardType>[] = Object.freeze([
  Object.freeze({ value: 'single', label: 'a single partner: manual selection of partner' }),
  Object.freeze({
    value: 'assigned',
    label: "several partners: automatic assignment, using GPS coordinates and partner's grades",
  }),
]);

/** The selection default: `context.get('forward_type') or 'single'`. */
export function defaultForwardType(contextForwardType: string | null | undefined): string {
  return contextForwardType || 'single';
}

/** `get_lead_portal_url` (crm_forward_to_partner.py:115-120). */
export function getLeadPortalUrl(baseUrl: string, type: string, id: bigint): string {
  return `${baseUrl}/my/${type}/${id}`;
}

export interface ForwardLead {
  readonly id: bigint;
  readonly countryName: string | null;
  readonly city: string | null;
  readonly type: string;
  readonly partnerAssignedId: bigint | null;
  /** `get_lead_portal_url` output. */
  readonly portalUrl: string;
}

export interface ForwardPartner {
  readonly id: bigint;
  readonly name: string;
  readonly email: string | null;
  readonly countryName: string | null;
  readonly city: string | null;
  readonly userId: bigint | null;
}

export interface AssignationLine {
  readonly leadId: bigint;
  readonly leadLocation: string;
  readonly partnerAssignedId: bigint | null;
  readonly partnerLocation: string;
  readonly leadLink: string;
}

export function joinLocation(countryName: string | null, city: string | null): string {
  return [countryName, city].filter((value): value is string => Boolean(value)).join(', ');
}

/**
 * `_convert_to_assignation_line` (crm_forward_to_partner.py:16-34): the
 * country and city of the lead and of the partner, joined with ", ".
 */
export function convertToAssignationLine(
  lead: ForwardLead,
  partner: ForwardPartner | null,
): AssignationLine {
  return {
    leadId: lead.id,
    leadLocation: joinLocation(lead.countryName, lead.city),
    partnerAssignedId: partner ? partner.id : null,
    partnerLocation: partner ? joinLocation(partner.countryName, partner.city) : '',
    leadLink: lead.portalUrl,
  };
}

/** An Odoo `(0, 0, values)` one2many command. */
export type AssignationLineCommand = readonly [0, 0, AssignationLine];

export interface ForwardDefaultInput {
  readonly activeIds: readonly bigint[];
  /** `context.get('default_composition_mode')`. */
  readonly compositionMode: string | null;
  readonly leads: readonly ForwardLead[];
  readonly partnerById: ReadonlyMap<bigint, ForwardPartner>;
  /** `search_geo_partner()` output, used in mass mail mode. */
  readonly geoPartnerByLeadId: ReadonlyMap<bigint, bigint>;
}

export interface ForwardDefaultValues {
  /** Set only in the manual mode (Odoo writes False when no partner). */
  readonly partnerId?: bigint | null;
  /** Absent when there are no active ids, as in Odoo. */
  readonly assignationLines?: readonly AssignationLineCommand[];
}

/**
 * `default_get` (crm_forward_to_partner.py:36-57): one assignation line per
 * active lead, using the geo partner in mass mail mode and the lead's
 * assigned partner otherwise. The template body is the caller's.
 */
export function computeForwardAssignationDefaults(
  input: ForwardDefaultInput,
): ForwardDefaultValues {
  if (input.activeIds.length === 0) {
    return {};
  }
  const partnerByLead = new Map<bigint, bigint>();
  let partnerId: bigint | null | undefined;
  if (input.compositionMode === 'mass_mail') {
    for (const [leadId, assignedId] of input.geoPartnerByLeadId) {
      partnerByLead.set(leadId, assignedId);
    }
  } else {
    for (const lead of input.leads) {
      if (lead.partnerAssignedId !== null) {
        partnerByLead.set(lead.id, lead.partnerAssignedId);
      }
    }
    partnerId = input.leads[0]?.partnerAssignedId ?? null;
  }
  const assignationLines: AssignationLineCommand[] = [];
  for (const lead of input.leads) {
    const assignedId = partnerByLead.get(lead.id) ?? null;
    const partner = assignedId !== null ? (input.partnerById.get(assignedId) ?? null) : null;
    assignationLines.push([0, 0, convertToAssignationLine(lead, partner)]);
  }
  return partnerId === undefined ? { assignationLines } : { partnerId, assignationLines };
}
