// Pure ports of the sale_expense extensions of product.template.
// Source: odoo-old/addons/sale_expense/models/product_template.py (pinned
// 67611077d3ee)
//   _compute_expense_policy_tooltip    :12-29
//   _compute_visible_reinvoice_policy :31-35
//   _compute_reinvoice_policy         :37-40
// The group check and the base computes are inputs; translations are the
// caller's (the tooltip returns Odoo's English msgid).

export interface ExpensePolicyTooltipValues {
  readonly canBeExpensed: boolean;
  readonly reinvoicePolicy: string | null;
}

/**
 * _compute_expense_policy_tooltip (:12-29): no tooltip without an expensable
 * product or a policy; otherwise one msgid per policy. An unknown policy
 * leaves the field unset (null).
 */
export function computeExpensePolicyTooltip(values: ExpensePolicyTooltipValues): string | null {
  if (!values.canBeExpensed || !values.reinvoicePolicy) return null;
  switch (values.reinvoicePolicy) {
    case 'no':
      return 'Expenses of this product may not be added to a Sales Order.';
    case 'cost':
      return 'Expenses will be added to the Sales Order at their actual cost when posted.';
    case 'sales_price':
      return 'Expenses will be added to the Sales Order at their sales price (product price, pricelist, etc.) when posted.';
    default:
      return null;
  }
}

export interface VisibleReinvoicePolicyValues {
  /** `super()._compute_visible_reinvoice_policy()` for this record. */
  readonly visibleReinvoicePolicy: boolean;
  readonly canBeExpensed: boolean;
  /** `env.user.has_group('hr_expense.group_hr_expense_user')`. */
  readonly hasExpenseUserGroup: boolean;
}

/**
 * _compute_visible_reinvoice_policy (:31-35): an HR expense user sees the
 * policy on every expensable product; other products keep the base value.
 */
export function computeVisibleReinvoicePolicy(values: VisibleReinvoicePolicyValues): boolean {
  return values.hasExpenseUserGroup && values.canBeExpensed ? true : values.visibleReinvoicePolicy;
}

export interface ReinvoicePolicyValues {
  /** `super()._compute_reinvoice_policy()` for this record. */
  readonly reinvoicePolicy: string;
  readonly canBeExpensed: boolean;
}

/**
 * _compute_reinvoice_policy (:37-40): a product that cannot be expensed has
 * no reinvoice policy.
 */
export function computeReinvoicePolicy(values: ReinvoicePolicyValues): string {
  return values.canBeExpensed ? values.reinvoicePolicy : 'no';
}
