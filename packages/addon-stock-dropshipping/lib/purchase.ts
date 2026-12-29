// Pure ports of the stock_dropshipping purchase decisions.
// Source: odoo-old/addons/stock_dropshipping/models/purchase.py (pinned
// 67611077d3ee), lines cited per function.

/** `_is_dropshipped` (purchase.py:41-43 and 92-93): a dropship picking type. */
export function isDropshipPickingType(pickingTypeCode: string | null): boolean {
  return pickingTypeCode === 'dropship';
}

/** `_should_set_dest_address` (purchase.py:45-46): super or a dropship order. */
export function shouldSetDestAddress(superValue: boolean, dropshipped: boolean): boolean {
  return superValue || dropshipped;
}

/** `_get_allowed_picking_code` (purchase.py:30-32): the base codes plus dropship. */
export function getAllowedPickingCodes(base: readonly string[]): string[] {
  return [...base, 'dropship'];
}

export interface ReferenceVals {
  /** purchase.order.sale_ids target ids; Command.link is the caller's write. */
  readonly saleIds?: readonly bigint[];
}

/**
 * `_prepare_reference_vals` (purchase.py:34-39): when the order lines belong to
 * exactly one sale order, that order is linked on the reference. Otherwise the
 * base values are kept.
 */
export function prepareReferenceVals<T extends object>(
  base: T,
  saleOrderIds: readonly bigint[],
): T & ReferenceVals {
  const uniqueSaleOrderIds = [...new Set(saleOrderIds)];
  if (uniqueSaleOrderIds.length !== 1) {
    return base;
  }
  return { ...base, saleIds: [uniqueSaleOrderIds[0]] };
}

export interface MultiSaleOrderPickingInput {
  /** purchase.order.state. */
  readonly state: string;
  /** picking_type_id.code; null when unset. */
  readonly pickingTypeCode: string | null;
  /** Count of distinct sale orders on the lines (sale_line_id.order_id). */
  readonly saleOrderCount: number;
  /** A picking in a state other than done or cancel exists. */
  readonly hasOpenPicking: boolean;
  /** order_line.product_id.type values. */
  readonly productTypes: readonly string[];
}

/**
 * `_create_picking` (purchase.py:48-57): the multi-sale-order filter. Only a
 * confirmed or done dropship order whose lines span several sale orders, with
 * no open picking and at least one consumable product, is taken out of the
 * super() call and split per sale order.
 */
export function shouldSplitDropshipPicking(input: MultiSaleOrderPickingInput): boolean {
  return (
    (input.state === 'purchase' || input.state === 'done') &&
    input.pickingTypeCode === 'dropship' &&
    input.saleOrderCount > 1 &&
    !input.hasOpenPicking &&
    input.productTypes.includes('consu')
  );
}

export interface SaleOrderLineRef {
  /** purchase.order.line.sale_line_id.order_id. */
  readonly saleOrderId: bigint;
}

export interface SaleOrderLineGroup<T> {
  readonly saleOrderId: bigint;
  readonly lines: T[];
}

/**
 * `_create_picking` (purchase.py:61-65): order lines are grouped per sale
 * order in a defaultdict, so groups keep first-seen order and every line lands
 * in exactly one group (`lines_by_so[so] |= line`).
 */
export function groupPurchaseLinesBySaleOrder<T extends SaleOrderLineRef>(
  lines: readonly T[],
): SaleOrderLineGroup<T>[] {
  const groups = new Map<bigint, T[]>();
  for (const line of lines) {
    const group = groups.get(line.saleOrderId);
    if (group) {
      group.push(line);
    } else {
      groups.set(line.saleOrderId, [line]);
    }
  }
  return [...groups].map(([saleOrderId, groupLines]) => ({ saleOrderId, lines: groupLines }));
}

export interface DatedMove {
  readonly id: bigint;
  /** stock.move.date; ISO strings compare in the same order as Odoo datetimes. */
  readonly date: string;
}

export interface MoveSequence {
  readonly id: bigint;
  readonly sequence: number;
}

/**
 * `_create_picking` (purchase.py:73-74): the confirmed moves are sorted by date
 * and numbered 5, 10, 15... in that order. Python's sorted is stable, so equal
 * dates keep the input (move creation) order.
 */
export function assignMoveSequences(moves: readonly DatedMove[]): MoveSequence[] {
  return [...moves]
    .sort((left, right) => (left.date < right.date ? -1 : left.date > right.date ? 1 : 0))
    .map((move, index) => ({ id: move.id, sequence: (index + 1) * 5 }));
}
