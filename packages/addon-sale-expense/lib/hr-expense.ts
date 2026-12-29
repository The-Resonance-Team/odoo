// Pure ports of the sale_expense extensions of hr.expense.
// Source: odoo-old/addons/sale_expense/models/hr_expense.py (pinned
// 67611077d3ee)
//   _compute_can_be_reinvoiced          :36-39
//   _compute_sale_order_id             :41-45
//   _onchange_sale_order_id            :47-51
//   _sale_expense_reset_sol_quantities  :53-66
//   _get_split_values                  :68-73
//   _do_approve                        :75-84
//   action_open_sale_order             :86-96
// ORM writes, the analytic account creation and the view lookup stay in the
// caller.

import { clearCommand } from './x2many';

import type { SplitExpenseValues } from '@odoo/addon-hr-expense';
import type { X2manyCommand } from './x2many';

/**
 * The shared body of hr.expense._compute_can_be_reinvoiced (:36-39) and
 * hr.expense.split._compute_can_be_reinvoiced
 * (hr_expense_split.py:18-21): only a sales-price or cost policy reinvoices.
 */
export function canBeReinvoiced(reinvoicePolicy: string | null): boolean {
  return reinvoicePolicy === 'sales_price' || reinvoicePolicy === 'cost';
}

export interface SaleOrderIdValues {
  readonly canBeReinvoiced: boolean;
  readonly saleOrderId: bigint | null;
  readonly saleOrderLineId: bigint | null;
}

export interface SaleOrderIdResult {
  readonly saleOrderId: bigint | null;
  readonly saleOrderLineId: bigint | null;
}

/**
 * _compute_sale_order_id (:41-45): a non-reinvoicable expense loses both its
 * sale order and its sale order line; the others keep their values.
 */
export function computeSaleOrderId(values: SaleOrderIdValues): SaleOrderIdResult {
  if (!values.canBeReinvoiced) {
    return { saleOrderId: null, saleOrderLineId: null };
  }
  return { saleOrderId: values.saleOrderId, saleOrderLineId: values.saleOrderLineId };
}

/** A line with its `env.is_protected` result for analytic_distribution. */
export interface ProtectedLine {
  readonly id: bigint;
  readonly isProtected: boolean;
}

/**
 * _onchange_sale_order_id (:47-51): the lines whose analytic distribution is
 * not protected are invalidated and scheduled for recomputation. The
 * invalidate and compute calls are the caller's.
 */
export function getAnalyticDistributionResetIds(lines: readonly ProtectedLine[]): bigint[] {
  return lines.filter((line) => !line.isProtected).map((line) => line.id);
}

/** The sale order line values reset when an expense or its move is reset. */
export interface ResetSolValues {
  readonly qtyDelivered: 0;
  readonly productUomQty: 0;
  readonly expenseIds: readonly X2manyCommand[];
}

export interface ResetSolPlan {
  /** `self.sudo().sale_order_line_id`, deduplicated in first-occurrence order. */
  readonly saleOrderLineIds: readonly bigint[];
  readonly values: ResetSolValues;
}

/**
 * _sale_expense_reset_sol_quantities (:53-66): the linked sale order lines
 * have their delivered and ordered quantities zeroed and their expenses
 * cleared. The write access check and the sudo write are the caller's; the
 * recordset union preserves first-occurrence order (odoo/orm/models.py:6081).
 */
export function planResetSolQuantities(
  expenses: readonly { readonly saleOrderLineId: bigint | null }[],
): ResetSolPlan {
  const saleOrderLineIds: bigint[] = [];
  const seen = new Set<bigint>();
  for (const expense of expenses) {
    const lineId = expense.saleOrderLineId;
    if (lineId === null || seen.has(lineId)) continue;
    seen.add(lineId);
    saleOrderLineIds.push(lineId);
  }
  return {
    saleOrderLineIds,
    values: {
      qtyDelivered: 0,
      productUomQty: 0,
      expenseIds: [clearCommand()],
    },
  };
}

export interface SplitValueWithSaleOrder extends SplitExpenseValues {
  readonly saleOrderId: bigint | null;
}

/**
 * _get_split_values (:68-73): every split line built by hr_expense carries the
 * expense's sale order (the empty many2one is null).
 */
export function getSplitValuesWithSaleOrder(
  splitValues: readonly SplitExpenseValues[],
  saleOrderId: bigint | null,
): SplitValueWithSaleOrder[] {
  return splitValues.map((splitValue) => ({ ...splitValue, saleOrderId }));
}

/** An expense read by the approve analytic plan. */
export interface ApproveAnalyticExpense {
  readonly id: bigint;
  readonly saleOrderId: bigint | null;
  /** `analytic_distribution`; an empty object is Odoo's falsy value too. */
  readonly analyticDistribution: Readonly<Record<string, number>> | null;
}

function hasAnalyticDistribution(distribution: Readonly<Record<string, number>> | null): boolean {
  return distribution !== null && Object.keys(distribution).length > 0;
}

/**
 * _do_approve (:75-84): an expense with a sale order but no analytic
 * distribution first creates an analytic account from the sale order and
 * distributes 100% to it. Returns the expense ids needing that account.
 */
export function getExpenseIdsNeedingAnalyticAccount(
  expenses: readonly ApproveAnalyticExpense[],
): bigint[] {
  return expenses
    .filter(
      (expense) =>
        expense.saleOrderId !== null && !hasAnalyticDistribution(expense.analyticDistribution),
    )
    .map((expense) => expense.id);
}

/**
 * _do_approve (:83): the distribution written once the account exists, 100%
 * on the created account. Odoo keys the dict by the integer id; JSON
 * distributions use the string form.
 */
export function getSaleOrderAnalyticDistribution(
  analyticAccountId: bigint,
): Record<string, number> {
  return { [String(analyticAccountId)]: 100 };
}

export interface OpenSaleOrderActionValues {
  readonly saleOrderId: bigint;
  readonly displayName: string;
  /** `env.ref("sale.view_order_form").id`. */
  readonly viewId: bigint;
}

/** The window action dict of action_open_sale_order (:86-96). */
export interface OpenSaleOrderAction {
  readonly type: 'ir.actions.act_window';
  readonly res_model: 'sale.order';
  readonly views: readonly (readonly [bigint, 'form'])[];
  readonly view_mode: 'form';
  readonly target: 'current';
  readonly name: string;
  readonly res_id: bigint;
}

/** action_open_sale_order (:86-96): open the linked sale order form. */
export function getOpenSaleOrderAction(values: OpenSaleOrderActionValues): OpenSaleOrderAction {
  return {
    type: 'ir.actions.act_window',
    res_model: 'sale.order',
    views: [[values.viewId, 'form']],
    view_mode: 'form',
    target: 'current',
    name: values.displayName,
    res_id: values.saleOrderId,
  };
}
