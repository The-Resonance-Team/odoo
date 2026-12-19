// Pure ports of the crm.lead visitor page view compute and action.
// Source: odoo-old/addons/website_crm/models/crm_lead.py
//   _compute_visitor_page_count :13-30
//   action_redirect_to_page_views :32-39
// The SQL query, the flushes and the ir.actions xml lookup stay in the caller.

export interface LeadPageViewCount {
  readonly leadId: bigint;
  readonly pageViewCount: number;
}

/**
 * _compute_visitor_page_count (crm_lead.py:13-30): the SQL groups
 * website.track rows per lead; every lead then reads its count or 0 when the
 * query returned no row for it. `pageData` is the dictfetchall result and
 * `leadIds` is `self.ids`.
 */
export function computeVisitorPageCount(
  leadIds: readonly bigint[],
  pageData: readonly LeadPageViewCount[],
): Map<bigint, number> {
  const counts = new Map<bigint, number>();
  for (const row of pageData) {
    counts.set(row.leadId, row.pageViewCount);
  }
  return new Map(leadIds.map((leadId) => [leadId, counts.get(leadId) ?? 0]));
}

export interface VisitorPageViewsDomainCondition {
  readonly op: 'condition';
  readonly field: 'visitor_id';
  readonly operator: 'in';
  readonly value: readonly bigint[];
}

export interface VisitorPageViewsActionInput {
  /** `self.visitor_ids.ids`. */
  readonly visitorIds: readonly bigint[];
  /** `len(visitors.website_track_ids)`: the track rows, not distinct pages. */
  readonly trackCount: number;
  /** The distinct ids of `visitors.website_track_ids.page_id`. */
  readonly pageIds: readonly bigint[];
}

interface NoGroupingAction {
  readonly domain: readonly VisitorPageViewsDomainCondition[];
  readonly groupByPage: false;
}

interface GroupingAction {
  readonly domain: readonly VisitorPageViewsDomainCondition[];
  readonly groupByPage: true;
  readonly context: { readonly search_default_group_by_page: '1' };
}

export type VisitorPageViewsAction = NoGroupingAction | GroupingAction;

/**
 * action_redirect_to_page_views (crm_lead.py:32-39): the action domain is the
 * visitors' ids, and the page grouping is only asked for when there are more
 * than 15 track rows across more than one page. Odoo replaces the action
 * context only in the grouping branch; the union keeps that distinction
 * instead of returning Odoo's always-present action dict.
 */
export function planVisitorPageViewsAction(
  input: VisitorPageViewsActionInput,
): VisitorPageViewsAction {
  const domain: VisitorPageViewsDomainCondition[] = [
    { op: 'condition', field: 'visitor_id', operator: 'in', value: [...input.visitorIds] },
  ];
  if (input.trackCount > 15 && input.pageIds.length > 1) {
    return { domain, groupByPage: true, context: { search_default_group_by_page: '1' } };
  }
  return { domain, groupByPage: false };
}
