// Pure ports of the pos_sale extensions on sale.order and sale.order.line
// (odoo-old/addons/pos_sale/models/sale_order.py, pinned 67611077d3ee).
// The ORM writes, recordset arithmetic and the sale super computes stay in
// the caller: each function receives already-resolved values.

import { unique } from './types';

import type { Id, MaybeId } from './types';

/**
 * `_count_pos_order` (:46-49): `len(pos_order_line_ids.mapped('order_id'))`,
 * a recordset `mapped` so each POS order counts once.
 */
export function countLinkedPosOrders(posOrderIds: readonly Id[]): number {
  return unique(posOrderIds).length;
}

/** One POS order line as the amount computes read it. */
export interface PosAmountLine {
  readonly id: Id;
  /** `price_subtotal_incl`. */
  readonly priceSubtotalIncl: number;
  /** `order_id.is_refund`. */
  readonly isRefund?: boolean;
}

/**
 * `_compute_amount_unpaid` (:63-72): the sale order's unpaid amount minus
 * what the POS collected. A refund line is subtracted with the opposite sign
 * (`-price_subtotal_incl if is_refund`), and the result never goes negative.
 */
export function computeAmountUnpaid(
  baseAmountUnpaid: number,
  posLines: readonly PosAmountLine[],
): number {
  const totalPosPaid = posLines.reduce(
    (total, line) => total + (line.isRefund ? -line.priceSubtotalIncl : line.priceSubtotalIncl),
    0,
  );
  return Math.max(baseAmountUnpaid - totalPosPaid, 0);
}

/**
 * `_compute_amount_to_invoice` (:75-85): subtract the POS lines' tax-included
 * subtotal, except down payment lines whose sale order line is already
 * invoiced by a posted move. `pos.saleOrderLineIsDownpayment` is
 * `sale_order_line_id.is_downpayment` and
 * `pos.saleOrderLineHasPostedInvoice` the `any(aml.move_id.state == 'posted')`
 * over `sale_order_line_id.invoice_lines`; `pos_lines -= already_invoiced`
 * removes every line with a matching id.
 */
export interface PosInvoiceAmountLine extends PosAmountLine {
  readonly saleOrderLineIsDownpayment?: boolean;
  readonly saleOrderLineHasPostedInvoice?: boolean;
}

export function computeAmountToInvoice(
  baseAmountToInvoice: number,
  posLines: readonly PosInvoiceAmountLine[],
): number {
  const alreadyInvoiced = new Set(
    posLines
      .filter((line) => line.saleOrderLineIsDownpayment && line.saleOrderLineHasPostedInvoice)
      .map((line) => line.id),
  );
  const remaining = posLines.filter((line) => !alreadyInvoiced.has(line.id));
  return baseAmountToInvoice - remaining.reduce((total, line) => total + line.priceSubtotalIncl, 0);
}

/** A POS line counted in `_compute_amount_invoiced`, with its refunds. */
export interface PosInvoicedLine {
  readonly id: Id;
  readonly priceSubtotalIncl: number;
  readonly qty: number;
  /** `order_id.state`. */
  readonly orderState: string;
}

/**
 * `_compute_amount_invoiced` (:88-99): an order already `invoiced` keeps the
 * super amount; otherwise the down payment POS lines (and their refund lines,
 * unioned by record id) whose order is paid, done or invoiced add
 * `price_subtotal_incl * qty`. The refund lines are `refund_orderline_ids`
 * resolved by the caller.
 */
export function computeAmountInvoiced(input: {
  readonly baseAmountInvoiced: number;
  /** `order.invoice_status`. */
  readonly invoiceStatus: string;
  readonly downpaymentLines: readonly PosInvoicedLine[];
  readonly refundLines?: readonly PosInvoicedLine[];
}): number {
  if (input.invoiceStatus === 'invoiced') return input.baseAmountInvoiced;
  const lines = unique([
    ...input.downpaymentLines.map((line) => line.id),
    ...(input.refundLines ?? []).map((line) => line.id),
  ]);
  const byId = new Map<Id, PosInvoicedLine>();
  for (const line of input.downpaymentLines) byId.set(line.id, line);
  for (const line of input.refundLines ?? []) if (!byId.has(line.id)) byId.set(line.id, line);
  const orderAmount = lines
    .map((id) => byId.get(id)!)
    .filter((line) => ['paid', 'done', 'invoiced'].includes(line.orderState))
    .reduce((total, line) => total + line.priceSubtotalIncl * line.qty, 0);
  return input.baseAmountInvoiced + orderAmount;
}

/**
 * `_compute_untaxed_amount_invoiced` (:226-229): every linked POS line adds
 * its `price_subtotal`, with no state filter.
 */
export function computeUntaxedAmountInvoiced(
  baseUntaxedAmountInvoiced: number,
  posLines: readonly { readonly priceSubtotal: number }[],
): number {
  return (
    baseUntaxedAmountInvoiced + posLines.reduce((total, line) => total + line.priceSubtotal, 0)
  );
}

/**
 * `_get_downpayment_line_price_unit` (:231-234): the super price unit plus
 * every linked POS line's `price_unit`.
 */
export function computeDownpaymentPriceUnit(
  basePriceUnit: number,
  posLines: readonly { readonly priceUnit: number }[],
): number {
  return basePriceUnit + posLines.reduce((total, line) => total + line.priceUnit, 0);
}

/** The pure part of `_prepare_down_payment_line_values_from_base_line` (:101-118). */
export interface DownPaymentLineValuesInput {
  /** `base_line['product_id'].id`. */
  readonly productId: MaybeId;
  /** `pos_order_line.name`. */
  readonly posOrderLineName: string;
  readonly posOrderLineIds: readonly Id[];
  /** `pos_order_line.order_id.date_order`. */
  readonly orderDate: Date | string;
  /** Odoo's `format_date(env, date)`; locale formatting is the caller's. */
  readonly formatDate: (date: Date | string) => string;
}

export interface DownPaymentLineValues {
  readonly product_id: MaybeId;
  readonly name: string;
  readonly pos_order_line_ids: readonly Id[];
}

/**
 * `_prepare_down_payment_line_values_from_base_line` (:101-118) when the base
 * line's record is a `pos.order.line`: the product, the translated name
 * `Down payment (ref: <ref> on \n <date>)` and the POS line ids (Odoo wraps
 * them in `Command.set`, which is the caller's). The English label replaces
 * `_`; the base-line record guard and the super values are the caller's.
 */
export function prepareDownPaymentLineValues(
  input: DownPaymentLineValuesInput,
): DownPaymentLineValues {
  return {
    product_id: input.productId,
    name: `Down payment (ref: ${input.posOrderLineName} on \n ${input.formatDate(input.orderDate)})`,
    pos_order_line_ids: [...input.posOrderLineIds],
  };
}

/** The `ir.actions.act_window` dict `action_view_pos_order` returns (:51-59). */
export interface PosOrderWindowAction {
  readonly type: 'ir.actions.act_window';
  readonly name: string;
  readonly res_model: 'pos.order';
  readonly view_mode: string;
  readonly domain: readonly (readonly ['id', 'in', readonly Id[]])[];
}

/** `action_view_pos_order` (:51-59): the window action over the linked POS orders. */
export function actionViewPosOrder(linkedOrderIds: readonly Id[]): PosOrderWindowAction {
  return {
    type: 'ir.actions.act_window',
    name: 'Linked POS Orders',
    res_model: 'pos.order',
    view_mode: 'list,form',
    domain: [['id', 'in', [...linkedOrderIds]]],
  };
}

/**
 * `_compute_name` (:237-244) for a sale line with POS lines: every sale line
 * refunded by one of its POS lines is renamed `<name> (Cancelled)`. Odoo
 * `mapped` dedupes the targets; the plan keeps the first-seen order and each
 * line's current name. A sale line without POS lines is the super compute's.
 */
export interface CancelledDownpaymentLine {
  readonly id: Id;
  readonly name: string;
  /** `pos_order_line_ids.refunded_orderline_id.sale_order_line_id` ids. */
  readonly refundedSaleOrderLineIds: readonly Id[];
}

export function planCancelledDownpaymentNames(
  lines: readonly CancelledDownpaymentLine[],
): Array<{ readonly lineId: Id; readonly name: string }> {
  const names = new Map<Id, string>();
  for (const line of lines) names.set(line.id, line.name);
  const plan: Array<{ lineId: Id; name: string }> = [];
  const written = new Set<Id>();
  for (const line of lines) {
    if (line.refundedSaleOrderLineIds.length === 0) continue;
    for (const targetId of unique(line.refundedSaleOrderLineIds)) {
      if (written.has(targetId)) continue;
      const current = names.get(targetId);
      if (current === undefined) continue;
      const name = `${current} (Cancelled)`;
      names.set(targetId, name);
      written.add(targetId);
      plan.push({ lineId: targetId, name });
    }
  }
  return plan;
}

/**
 * `_prepare_invoice_line` (:246-253): a non-down payment line keeps the super
 * values; a down payment line takes the first down payment invoice line's
 * account (`downpayment_lines.account_id[:1].id`), and keeps its account when
 * there is none.
 */
export function prepareInvoiceLineAccountId(input: {
  readonly isDownpayment: boolean;
  readonly currentAccountId: MaybeId;
  readonly downpaymentInvoiceLines: readonly { readonly accountId: MaybeId }[];
}): MaybeId {
  if (!input.isDownpayment) return input.currentAccountId;
  const first = input.downpaymentInvoiceLines[0];
  return first ? first.accountId : input.currentAccountId;
}

/** The lines `unlink` protects (:220-223): down payments with POS lines. */
export interface SaleLineUnlinkCheck {
  readonly id: Id;
  readonly isDownpayment: boolean;
  readonly hasPosOrderLines: boolean;
}

/**
 * `unlink` (:220-223): `self - pos_downpayment_lines` is deleted, so the
 * protected set stays. Returns both sets by id.
 */
export function planSaleLineUnlink(lines: readonly SaleLineUnlinkCheck[]): {
  readonly protectedIds: readonly Id[];
  readonly unlinkIds: readonly Id[];
} {
  const protectedIds = lines
    .filter((line) => line.isDownpayment && line.hasPosOrderLines)
    .map((line) => line.id);
  const protectedSet = new Set(protectedIds);
  return {
    protectedIds,
    unlinkIds: lines.filter((line) => !protectedSet.has(line.id)).map((line) => line.id),
  };
}
