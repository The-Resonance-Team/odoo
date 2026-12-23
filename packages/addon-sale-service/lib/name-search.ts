// sale_service sale.order.line name_search optimization
// (odoo-old/addons/sale_service/models/sale_order_line.py:81-91).

import type { DomainLeaf } from './service-line';

/** The fixed order of the optimized service search (:88). */
export const SERVICE_NAME_SEARCH_ORDER = 'order_id.id DESC, sequence, id';

/** The fields fetched by the optimized service search (:88). */
export const SERVICE_NAME_SEARCH_FIELDS = ['display_name'] as const;

export interface ServiceNameSearchInput {
  /** The searched name; defaults to '' like the Odoo signature. */
  readonly name?: string;
  /** The incoming domain; null or absent is empty. */
  readonly domain?: readonly DomainLeaf[] | null;
  /** Defaults to 'ilike' like the Odoo signature. */
  readonly operator?: string;
  /** Defaults to 100; null disables the optimization (limit is not None). */
  readonly limit?: number | null;
}

export interface ServiceNameSearchPlan {
  /** display_name <operator> name, ANDed before the incoming domain. */
  readonly domain: readonly DomainLeaf[];
  readonly fields: typeof SERVICE_NAME_SEARCH_FIELDS;
  readonly limit: number;
  readonly order: typeof SERVICE_NAME_SEARCH_ORDER;
}

/** The optimization needs the exact is_service = true leaf in the domain. */
function hasServiceLeaf(domain: readonly DomainLeaf[]): boolean {
  return domain.some((leaf) => leaf[0] === 'is_service' && leaf[1] === '=' && leaf[2] === true);
}

/**
 * name_search (:81-91): when the domain has the is_service = true leaf, the
 * operator is like/ilike and the limit is not null, search display_name with
 * the fixed order instead of joining sale_order. Returns null when Odoo falls
 * back to the base name_search. The AND is flattened: Odoo's Domain &
 * serializes it with '&' prefixes, which is the same conjunction.
 */
export function planServiceLineNameSearch(
  input: ServiceNameSearchInput = {},
): ServiceNameSearchPlan | null {
  const domain = input.domain ?? [];
  const operator = input.operator ?? 'ilike';
  const limit = input.limit === undefined ? 100 : input.limit;
  if (
    domain.length === 0 ||
    !hasServiceLeaf(domain) ||
    (operator !== 'like' && operator !== 'ilike') ||
    limit === null
  ) {
    return null;
  }
  return {
    domain: [['display_name', operator, input.name ?? ''], ...domain],
    fields: SERVICE_NAME_SEARCH_FIELDS,
    limit,
    order: SERVICE_NAME_SEARCH_ORDER,
  };
}
