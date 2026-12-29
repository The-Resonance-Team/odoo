// Pure ports of the sale_expense extensions of account.move.line.
// Source: odoo-old/addons/sale_expense/models/account_move_line.py (pinned
// 67611077d3ee)
//   _sale_can_be_reinvoice          :9-20
//   _get_so_mapping_from_expense   :22-26
//   _sale_determine_order          :28-33
//   _sale_prepare_sale_line_values :35-49
//   _sale_create_reinvoice_sale_line :51-58
// The recordset searches, the write access check and the creation of the sale
// lines stay in the ORM layer.

import { setCommand } from './x2many';

import type { X2manyCommand } from './x2many';

export interface ReinvoiceExpense {
  /** `expense_id.product_id.reinvoice_policy`. */
  readonly reinvoicePolicy: string | null;
  /** `expense_id.sale_order_id`, null when empty. */
  readonly saleOrderId: bigint | null;
  /** The move line `display_type`. */
  readonly displayType: string | null;
}

/**
 * The expense branch of _sale_can_be_reinvoice (:14-19): the expense product
 * reinvoices at sales price or cost, the expense has a sale order, and the
 * move line is a product line. The non-expense branch delegates to sale's own
 * method, which addon-sale does not port (a gap there, not here).
 */
export function canReinvoiceExpense(expense: ReinvoiceExpense | null): boolean {
  return (
    expense !== null &&
    (expense.reinvoicePolicy === 'sales_price' || expense.reinvoicePolicy === 'cost') &&
    expense.saleOrderId !== null &&
    expense.displayType === 'product'
  );
}

/** A move line with its linked expense, when any. */
export interface ExpenseMoveLine {
  readonly id: bigint;
  readonly expense: { readonly saleOrderId: bigint | null } | null;
}

/**
 * _get_so_mapping_from_expense (:22-26): every expense-backed move line maps
 * to its expense's sale order, or to null when the expense has none (Odoo's
 * `or None`). Lines without an expense are absent from the map.
 */
export function getSoMappingFromExpense(
  moveLines: readonly ExpenseMoveLine[],
): Map<bigint, bigint | null> {
  const mapping = new Map<bigint, bigint | null>();
  for (const moveLine of moveLines) {
    if (moveLine.expense === null) continue;
    mapping.set(moveLine.id, moveLine.expense.saleOrderId ?? null);
  }
  return mapping;
}

/**
 * _sale_determine_order (:28-33): the invoice mapping, overridden by the
 * expense mapping for expense-backed lines. JS Map#set keeps an existing
 * key's position, like Python's dict#update.
 */
export function determineOrder(
  invoiceMapping: ReadonlyMap<bigint, bigint | null>,
  moveLines: readonly ExpenseMoveLine[],
): Map<bigint, bigint | null> {
  const mapping = new Map(invoiceMapping);
  for (const [moveLineId, saleOrderId] of getSoMappingFromExpense(moveLines)) {
    mapping.set(moveLineId, saleOrderId);
  }
  return mapping;
}

/** The expense values _sale_prepare_sale_line_values reads. */
export interface ExpenseSaleLine {
  readonly id: bigint;
  /** The move line name. */
  readonly name: string | null;
  readonly analyticDistribution: Readonly<Record<string, number>> | null;
  readonly reinvoicePolicy: string | null;
  /** `product_id.standard_price`. */
  readonly standardPrice: number;
  /** `expense_id.quantity`. */
  readonly quantity: number;
}

/** A sale order line creation value; unknown fields pass through. */
export interface SaleLineValues {
  readonly name?: string | null;
  readonly expenseIds?: readonly X2manyCommand[];
  readonly analyticDistribution?: Readonly<Record<string, number>> | null;
  readonly productUomQty?: number;
  readonly [field: string]: unknown;
}

export interface PrepareSaleLineValuesInput {
  /** `super()._sale_prepare_sale_line_values(order, price)`. */
  readonly baseValues: Readonly<SaleLineValues>;
  readonly expense: ExpenseSaleLine | null;
}

/**
 * _sale_prepare_sale_line_values (:35-49): an expense line carries its own
 * name, a set command on its expense, and its analytic distribution; a
 * sales-price expense with a non-zero standard price also forces its
 * quantity. Odoo's truthiness of standard_price is kept (0 does not update).
 */
export function prepareSaleLineValues(input: PrepareSaleLineValuesInput): SaleLineValues {
  const { baseValues, expense } = input;
  if (expense === null) return baseValues;
  const values: SaleLineValues = {
    ...baseValues,
    name: expense.name,
    expenseIds: [setCommand([expense.id])],
    analyticDistribution: expense.analyticDistribution,
  };
  if (expense.reinvoicePolicy === 'sales_price' && expense.standardPrice) {
    return { ...values, productUomQty: expense.quantity };
  }
  return values;
}

/** One batch of move lines reinvoiced with a shared context. */
export interface ReinvoiceBatch {
  readonly moveLineIds: readonly bigint[];
  /** The `force_split_lines` context of the batch. */
  readonly forceSplitLines: boolean;
}

export interface ReinvoiceMoveLine {
  readonly id: bigint;
  readonly hasExpense: boolean;
}

/**
 * _sale_create_reinvoice_sale_line (:51-58): expense-backed lines are
 * reinvoiced in their own batch with `force_split_lines`, so each expense gets
 * its own sale line; the other lines use the normal batch. Both recordset
 * subtractions preserve the source order (odoo/orm/models.py:6055-6066), and
 * the two super calls are kept even when a batch is empty.
 */
export function getReinvoiceBatchPlan(
  moveLines: readonly ReinvoiceMoveLine[],
): readonly [ReinvoiceBatch, ReinvoiceBatch] {
  return [
    {
      moveLineIds: moveLines.filter((line) => !line.hasExpense).map((line) => line.id),
      forceSplitLines: false,
    },
    {
      moveLineIds: moveLines.filter((line) => line.hasExpense).map((line) => line.id),
      forceSplitLines: true,
    },
  ];
}
