// Pure port of the website_crm_livechat discuss.channel visitor-to-lead link.
// Source: odoo-old/addons/website_crm_livechat/models/discuss_channel.py
//   _convert_visitor_to_lead :10-20
// The crm_livechat super() lead creation and the ORM writes are the caller's;
// this returns the overlay plan (visitor link + country fallback).

export interface VisitorLeadLinkInput {
  /** The lead created by super()._convert_visitor_to_lead. */
  readonly lead: {
    readonly id: bigint;
    readonly countryId: bigint | null;
  };
  /** The channel's livechat visitor (sudo in Odoo), or null when absent. */
  readonly visitor: {
    readonly id: bigint;
    readonly countryId: bigint | null;
  } | null;
}

export interface VisitorLeadLinkPlan {
  /** (4, lead.id) to write on visitor.lead_ids, or null when no visitor. */
  readonly visitorLeadCommand: readonly [4, bigint] | null;
  /** The lead country after the fallback: lead.country_id or visitor.country_id. */
  readonly leadCountryId: bigint | null;
  /** True when the fallback changes the lead country. */
  readonly leadCountryChanged: boolean;
}

/**
 * _convert_visitor_to_lead (discuss_channel.py:10-20): when a livechat visitor
 * exists, the created lead is linked to it and inherits the visitor's country
 * only if the lead has no country yet. Without a visitor the lead is unchanged.
 * The sudo() access is out of scope.
 */
export function planConvertVisitorToLeadOverlay(input: VisitorLeadLinkInput): VisitorLeadLinkPlan {
  if (input.visitor === null) {
    return {
      visitorLeadCommand: null,
      leadCountryId: input.lead.countryId,
      leadCountryChanged: false,
    };
  }
  const leadCountryId = input.lead.countryId ?? input.visitor.countryId;
  return {
    visitorLeadCommand: [4, input.lead.id] as const,
    leadCountryId,
    leadCountryChanged: leadCountryId !== input.lead.countryId,
  };
}
