// Pure ports of the pos_sale extensions on pos.order.line and of
// `_prepare_account_move_line_data` on pos.order
// (odoo-old/addons/pos_sale/models/pos_order_line.py:6-55 and
// pos_order.py:132-163, pinned 67611077d3ee).

import { sameId } from './types';

import type { MaybeId } from './types';

/**
 * `_compute_qty_delivered` (pos_order_line.py:29-35): a paid or done POS
 * order delivers the line quantity; every other state delivers zero.
 */
export function computeQtyDelivered(orderState: string, qty: number): number {
  return ['paid', 'done'].includes(orderState) ? qty : 0;
}

/**
 * `_compute_has_default_product` (pos_order_line.py:24-27): the line sells the
 * config's default product, used for description-only sale order lines.
 */
export function computeHasDefaultProduct(productId: MaybeId, defaultProductId: MaybeId): boolean {
  return sameId(productId, defaultProductId);
}

/**
 * `_prepare_refund_data` (pos_order_line.py:49-55): the refund line drops the
 * source sale order line link so the frontend refund stays coherent.
 */
export function prepareRefundData<T extends Record<string, unknown>>(
  base: T,
): T & { readonly saleOrderLineId: null } {
  return { ...base, saleOrderLineId: null };
}

/** `_load_pos_data_fields` (pos_order_line.py:37-47): the fields appended to the base list. */
export const POS_ORDER_LINE_SALE_FIELDS = [
  'sale_order_origin_id',
  'sale_order_line_id',
  'down_payment_details',
  'has_default_product',
  'sale_order_line_name',
] as const;

export function posOrderLineSaleLoadFields(base: readonly string[]): string[] {
  return [...base, ...POS_ORDER_LINE_SALE_FIELDS];
}

/** The POS line metadata `_prepare_account_move_line_data` reads (pos_order.py:132-163). */
export interface PosMoveLineMeta {
  /** `meta.get('line')`; null for a line note or section. */
  readonly line?: {
    readonly saleOrderOriginId?: MaybeId;
    readonly displayName: string;
    /**
     * `down_payment_details` already parsed. Odoo runs `ast.literal_eval` on
     * the Text field; the literal parser is the caller's.
     */
    readonly downPaymentDetails?: readonly { readonly percentageValue?: number }[] | null;
    readonly saleOrderLineId?: MaybeId;
    readonly productId?: MaybeId;
  } | null;
}

/** One `(move values, metadata)` pair of the super result. */
export interface PosMoveLineData {
  readonly accountMoveLine: Readonly<Record<string, unknown>>;
  readonly metadata?: PosMoveLineMeta | null;
}

export interface PrepareAccountMoveLineDataInput {
  readonly aggregate: boolean;
  readonly lines: readonly PosMoveLineData[];
  /** `self.config_id.down_payment_product_id`. */
  readonly downPaymentProductId: MaybeId;
}

export interface PrepareAccountMoveLineDataResult {
  readonly lines: readonly PosMoveLineData[];
  /**
   * The move lines whose name comes from a sale order line, with that sale
   * order line: `origin_line._set_analytic_distribution(move)` is the caller's.
   */
  readonly analyticAssignments: readonly {
    readonly lineIndex: number;
    readonly saleOrderLineId: MaybeId;
  }[];
}

/**
 * `_prepare_account_move_line_data` (pos_order.py:132-163): aggregated lines
 * are already grouped by tax and revenue account and stay untouched. For each
 * non-aggregated line with a POS line: a sale-order line renames the move line
 * to its display name, appends ` of <n>%` for a down payment with a truthy
 * percentage, and asks for the analytic distribution; a line selling the
 * config's down payment product is flagged `is_downpayment`. The moves are
 * copied, not mutated.
 */
export function prepareAccountMoveLineData(
  input: PrepareAccountMoveLineDataInput,
): PrepareAccountMoveLineDataResult {
  if (input.aggregate) return { lines: input.lines, analyticAssignments: [] };

  const analyticAssignments: Array<{ lineIndex: number; saleOrderLineId: MaybeId }> = [];
  const lines = input.lines.map((entry, lineIndex) => {
    const posLine = entry.metadata?.line;
    if (!posLine) return entry;

    let accountMoveLine = entry.accountMoveLine;
    if (posLine.saleOrderOriginId) {
      let name = posLine.displayName;
      const extraTaxData = accountMoveLine.extra_tax_data as
        | { readonly computation_key?: string }
        | undefined;
      const percentage = posLine.downPaymentDetails?.[0]?.percentageValue;
      if (extraTaxData?.computation_key === 'down_payment' && percentage) {
        name += ` of ${String(percentage)}%`;
      }
      accountMoveLine = { ...accountMoveLine, name };
      analyticAssignments.push({ lineIndex, saleOrderLineId: posLine.saleOrderLineId ?? null });
    }
    if (sameId(input.downPaymentProductId, posLine.productId)) {
      accountMoveLine = { ...accountMoveLine, is_downpayment: true };
    }
    return { ...entry, accountMoveLine };
  });
  return { lines, analyticAssignments };
}
