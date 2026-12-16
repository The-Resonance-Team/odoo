// Pure port of the Odoo 20 res.company production cost default in mrp_account.
// Source: odoo-old/addons/mrp_account/models/res_company.py:8-13 and
// odoo-old/odoo/addons/base/models/res_company.py:19-57 (company_default_for).
// The ir.default inverse and the SQL compute stay in the caller.

export interface ProductionCostAccountDefaultInput {
  /** product.category.property_stock_account_production_cost_id for the company. */
  readonly categoryFallbackAccountId: bigint | null;
  /** account.account ids that exist. */
  readonly existingAccountIds: ReadonlySet<bigint>;
}

/**
 * _compute_from_ir_default (base res_company.py:23-29) for the many2one
 * production cost account: the company-dependent fallback, filtered by
 * exists().
 */
export function computeProductionCostAccountDefault(
  input: ProductionCostAccountDefaultInput,
): bigint | null {
  const accountId = input.categoryFallbackAccountId;
  return accountId !== null && input.existingAccountIds.has(accountId) ? accountId : null;
}
