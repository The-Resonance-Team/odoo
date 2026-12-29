// Pure ports of Odoo 20 product.product bridges in
// mrp_subcontracting_purchase. Source:
// odoo-old/addons/mrp_subcontracting_purchase/models/product_product.py
//   _is_last_po_fallback_applicable          :10-14
//   _get_monthly_demand_moves_location_domain :16-26

export interface DomainLeaf {
  readonly field: string;
  readonly operator: string;
  readonly value: unknown;
}

export type DomainExpression =
  | readonly DomainLeaf[]
  | {
      readonly op: 'and' | 'or';
      readonly operands: readonly [DomainExpression, DomainExpression];
    };

/**
 * _is_last_po_fallback_applicable (product_product.py:10-14): a past vendor is
 * not necessarily a subcontractor, so the last-PO fallback is disabled when
 * subcontractor ids are among the search params.
 */
export function isLastPoFallbackApplicable(
  params:
    | ({ readonly subcontractorIds?: readonly unknown[] } & Readonly<Record<string, unknown>>)
    | false,
  superResult: boolean,
): boolean {
  if (params && params.subcontractorIds && params.subcontractorIds.length > 0) return false;
  return superResult;
}

/**
 * _get_monthly_demand_moves_location_domain (product_product.py:16-26): add
 * demand moving into a subcontracting location, excluding moves that start in
 * one (internal resupply transfers).
 */
export function buildMonthlyDemandMovesLocationDomain(input: {
  readonly baseDomain: readonly DomainLeaf[];
  /** companies.subcontracting_location_id.child_internal_location_ids.ids. */
  readonly subcontractingLocationIds: readonly bigint[];
}): DomainExpression {
  return {
    op: 'and',
    operands: [
      {
        op: 'or',
        operands: [
          input.baseDomain,
          [
            {
              field: 'location_dest_id',
              operator: 'in',
              value: [...input.subcontractingLocationIds],
            },
          ],
        ],
      },
      [
        {
          field: 'location_id',
          operator: 'not in',
          value: [...input.subcontractingLocationIds],
        },
      ],
    ],
  };
}
