// Pure port of Odoo 20 sale_project_stock_account stock.move extension.
// Source: odoo-old/addons/sale_project_stock_account/models/stock_move.py
//   (pinned 67611077d3ee)
//   _get_valid_moves_domain :12-19
// The base domain is project_stock_account._get_valid_moves_domain()
// (['picking_id.project_id', '!=', False]); composing it with super() and the
// ORM Domain.AND/OR evaluation stay in the caller.

/** Reinvoice policies that make a product reinvoiced to the customer (:17). */
export const REINVOICED_POLICIES = ['sales_price', 'cost'] as const;

export type ReinvoicedPolicy = (typeof REINVOICED_POLICIES)[number];

export interface ReinvoiceAnalyticMoveInput {
  /** `move.company_id.anglo_saxon_accounting`. */
  readonly angloSaxonAccounting: boolean;
  /**
   * `move.product_id.reinvoice_policy`. Null/undefined means no policy is set
   * (not reinvoiced).
   */
  readonly reinvoicePolicy: string | null | undefined;
}

/**
 * Whether the product reinvoice policy is one that re-invoices the product to
 * the customer (:17, `reinvoice_policy in ('sales_price', 'cost')`).
 */
export function isReinvoicedPolicy(policy: string | null | undefined): policy is ReinvoicedPolicy {
  return policy === 'sales_price' || policy === 'cost';
}

/**
 * _get_valid_moves_domain (:12-19): a move is excluded from analytic line
 * creation when the company uses anglo-saxon accounting AND the product is
 * reinvoiced. Under anglo-saxon accounting the cost of a re-invoiced product is
 * already carried by the customer invoice, so the project must not be charged.
 */
export function isExcludedReinvoicedMoveForAnalytic(input: ReinvoiceAnalyticMoveInput): boolean {
  return input.angloSaxonAccounting && isReinvoicedPolicy(input.reinvoicePolicy);
}

/**
 * The positive form of the reinvoice/anglo-saxon filter in
 * _get_valid_moves_domain (:14-18): a move passes this bridge's condition when
 * anglo-saxon accounting is off OR the product is not reinvoiced. This is the
 * OR the method ANDs onto the base valid-moves domain.
 */
export function isValidMoveForReinvoiceAnalytic(input: ReinvoiceAnalyticMoveInput): boolean {
  return !isExcludedReinvoicedMoveForAnalytic(input);
}
