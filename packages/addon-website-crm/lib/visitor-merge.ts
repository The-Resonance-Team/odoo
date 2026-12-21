// Pure ports of the website.visitor lead count and inactivity domain.
// Source: odoo-old/addons/website_crm/models/website_visitor.py
//   _compute_lead_count      :13-16
//   _inactive_visitors_domain :45-47
// The ORM search, the cron and the unlink stay in the caller.

export interface VisitorDomainCondition {
  readonly op: 'condition';
  readonly field: string;
  readonly operator: '=' | '<' | 'in';
  readonly value: bigint | boolean | string | readonly bigint[];
}

export interface VisitorDomainGroup {
  readonly op: 'and' | 'or';
  readonly operands: readonly VisitorDomain[];
}

export type VisitorDomain = VisitorDomainCondition | VisitorDomainGroup;

/**
 * _compute_lead_count (website_visitor.py:13-16): the count is the length of
 * the `lead_ids` recordset; the caller passes its unique ids.
 */
export function computeLeadCount(leadIds: readonly bigint[]): number {
  return leadIds.length;
}

/**
 * _inactive_visitors_domain (website_visitor.py:45-47):
 * `super()._inactive_visitors_domain() & Domain('lead_ids', '=', False)`.
 * Visitors tied to a lead are always active, so they are never unlinked. The
 * base domain (activity deadline and no partner, website_visitor.py:336-350)
 * is built by the base addon and passed in; the port only adds the AND leaf.
 */
export function computeInactiveVisitorsDomain(baseDomain: VisitorDomain): VisitorDomainGroup {
  return {
    op: 'and',
    operands: [baseDomain, { op: 'condition', field: 'lead_ids', operator: '=', value: false }],
  };
}
