// Pure ports of the sale_expense extensions of the hr.expense split wizard.
// Source: odoo-old/addons/sale_expense/models/hr_expense_split.py (pinned
// 67611077d3ee)
//   _get_values               :12-16
//   _compute_can_be_reinvoiced :18-21 (shared canBeReinvoiced)
//   _compute_sale_order_id    :23-26
// The wizard, its writes and the sale order domain stay in the caller.

/**
 * hr.expense.split._compute_sale_order_id (:23-26): a split that cannot be
 * reinvoiced loses its sale order, otherwise it keeps it.
 */
export function computeSplitSaleOrderId(values: {
  readonly canBeReinvoiced: boolean;
  readonly saleOrderId: bigint | null;
}): bigint | null {
  return values.canBeReinvoiced ? values.saleOrderId : null;
}

/**
 * hr.expense.split._get_values (:12-16): the wizard values carry the split's
 * sale order (the empty many2one is null).
 */
export function getSplitWizardValues<Values extends object>(
  baseValues: Values,
  saleOrderId: bigint | null,
): Values & { readonly saleOrderId: bigint | null } {
  return { ...baseValues, saleOrderId };
}
