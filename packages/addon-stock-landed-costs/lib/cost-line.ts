// Pure ports of stock.landed.cost.lines onchanges and computes.
// Source: odoo-old/addons/stock_landed_costs/models/stock_landed_cost.py
// (pinned 67611077d3ee):
//   onchange_product_id          :323-330
//   _compute_apply_on_product_ids :331-336
// The product account lookup, the onchange cache and the many2many write stay
// in the caller.

import type { SplitMethod } from './split-method';

export interface CostLineProductOnchangeInput {
  readonly productName: string | null;
  readonly productStandardPrice: number;
  /** product.product_tmpl_id.split_method_landed_cost. */
  readonly productSplitMethodLandedCost: SplitMethod | null;
  /** The line's current split_method. */
  readonly currentSplitMethod: SplitMethod | null;
  /** product_tmpl_id.get_product_accounts()['expense'].id. */
  readonly expenseAccountId: bigint | null;
}

export interface CostLineProductOnchange {
  readonly name: string;
  readonly splitMethod: SplitMethod;
  readonly priceUnit: number;
  readonly accountId: bigint | null;
}

/**
 * `onchange_product_id` (:323-330): the description and expense account come
 * from the product, the split method from the product default, else the
 * current value, else equal, and the price from the standard price (0 when
 * unset).
 */
export function computeCostLineProductOnchange(
  input: CostLineProductOnchangeInput,
): CostLineProductOnchange {
  return {
    name: input.productName ?? '',
    splitMethod: input.productSplitMethodLandedCost ?? input.currentSplitMethod ?? 'equal',
    priceUnit: input.productStandardPrice || 0.0,
    accountId: input.expenseAccountId,
  };
}

export interface ApplyOnProductIdsInput {
  /** line.apply_on_product_ids._origin: the stored ids. */
  readonly currentIds: readonly bigint[];
  /** line.product_id.landed_cost_on_product_ids. */
  readonly productLandedCostOnProductIds: readonly bigint[];
  /** line.cost_id.allowed_product_ids._origin: the products of the targeted moves. */
  readonly allowedProductIds: readonly bigint[];
}

/**
 * `_compute_apply_on_product_ids` (:331-336):
 * `(current | product defaults) & allowed`. The field is a many2many, so the
 * result is a set; the order here is current ids then product defaults,
 * filtered to the allowed products.
 */
export function computeApplyOnProductIds(input: ApplyOnProductIdsInput): bigint[] {
  const allowed = new Set(input.allowedProductIds);
  const result: bigint[] = [];
  const seen = new Set<bigint>();
  for (const id of [...input.currentIds, ...input.productLandedCostOnProductIds]) {
    if (seen.has(id) || !allowed.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  return result;
}
