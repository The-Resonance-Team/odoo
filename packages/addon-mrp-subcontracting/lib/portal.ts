// Pure port of Odoo 20 mrp_subcontracting portal controller data.
// Source: odoo-old/addons/mrp_subcontracting/controllers/portal.py (pinned
// 67611077d3ee). Rendering, request handling and pagination stay with the
// caller; these helpers return the searchbar maps, domains and counter values.

import type { OdooDomain } from './domain';

export type PortalProductionFilterKey = 'all' | 'done' | 'ready';
export type PortalProductionSortKey = 'date' | 'name';

export interface PortalProductionFilter {
  readonly key: PortalProductionFilterKey;
  readonly label: string;
  readonly domain: OdooDomain;
}

export interface PortalProductionSorting {
  readonly key: PortalProductionSortKey;
  readonly label: string;
  readonly order: string;
}

/**
 * The searchbar filters of portal_my_productions (portal.py:38-42), in the
 * displayed order: OrderedDict(sorted(searchbar_filters.items())).
 */
export function portalProductionFilters(): readonly PortalProductionFilter[] {
  const filters: PortalProductionFilter[] = [
    { key: 'all', label: 'All', domain: [] },
    { key: 'done', label: 'Done', domain: [['state', '=', 'done']] },
    { key: 'ready', label: 'Ready', domain: [['state', '=', 'assigned']] },
  ];
  return filters.sort((left, right) => (left.key < right.key ? -1 : left.key > right.key ? 1 : 0));
}

/** The searchbar sortings of portal_my_productions (portal.py:44-47). */
export function portalProductionSortings(): readonly PortalProductionSorting[] {
  return [
    { key: 'date', label: 'Newest', order: 'create_date desc, id desc' },
    { key: 'name', label: 'Name', order: 'name asc, id asc' },
  ];
}

export interface PortalProductionDomainInput {
  /** request.env.user.partner_id.commercial_partner_id. */
  readonly commercialPartnerId: bigint;
  /** The date_begin URL argument, or null. */
  readonly dateBegin: string | null;
  /** The date_end URL argument, or null. */
  readonly dateEnd: string | null;
  readonly filterby: PortalProductionFilterKey;
}

/**
 * The domain of portal_my_productions (portal.py:29-43): subcontract receipts
 * of the commercial partner, optionally restricted to a creation period and to
 * the selected searchbar filter.
 */
export function buildPortalProductionDomain(input: PortalProductionDomainInput): OdooDomain {
  const domain: (readonly [string, string, unknown])[] = [
    ['partner_id.commercial_partner_id', '=', input.commercialPartnerId],
    ['move_ids.is_subcontract', '=', true],
  ];
  if (input.dateBegin && input.dateEnd) {
    domain.push(['create_date', '>', input.dateBegin], ['create_date', '<=', input.dateEnd]);
  }
  const filter = portalProductionFilters().find((entry) => entry.key === input.filterby);
  if (filter) domain.push(...filter.domain);
  return domain;
}

export interface PortalCounterValues {
  readonly model: string;
  readonly domain: OdooDomain;
  readonly operation: string;
}

/**
 * _prepare_portal_counter_values (portal.py:14-20): the production counter
 * counts the partner's subcontract receipts. Other counters are the base
 * controller's (null here).
 */
export function preparePortalCounterValues(
  counter: string,
  commercialPartnerId: bigint,
): PortalCounterValues | null {
  if (counter !== 'production_count') return null;
  return {
    model: 'stock.picking',
    domain: [
      ['partner_id.commercial_partner_id', '=', commercialPartnerId],
      ['move_ids.is_subcontract', '=', true],
    ],
    operation: 'read',
  };
}
