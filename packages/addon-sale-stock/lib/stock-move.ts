// Pure ports of the Odoo 20 sale_stock extensions of stock.move and
// stock.move.line. Source: odoo-old/addons/sale_stock/models/stock.py (pinned
// 67611077d3ee). Recordsets, searches, writes and message posts stay in the
// caller.

// ---------------------------------------------------------------------------
// _compute_origin_company_id (:39-45)
// ---------------------------------------------------------------------------

export interface OriginCompanyInput {
  /** move.sale_line_id.company_id. */
  readonly saleLineCompanyId: bigint | null;
  readonly moveCompanyId: bigint;
  /** The value super() computed. */
  readonly currentOriginCompanyId: bigint | null;
}

/**
 * _compute_origin_company_id (stock.py:39-45): a sale line from another
 * company than the move makes that company the origin's.
 */
export function computeOriginCompanyId(input: OriginCompanyInput): bigint | null {
  if (input.saleLineCompanyId !== null && input.saleLineCompanyId !== input.moveCompanyId) {
    return input.saleLineCompanyId;
  }
  return input.currentOriginCompanyId;
}

export interface OrderPartnerInput {
  /** move.sale_line_id.company_id. */
  readonly saleLineCompanyId: bigint | null;
  readonly moveCompanyId: bigint;
  /** move.sale_line_id.company_id.partner_id. */
  readonly saleLineCompanyPartnerId: bigint | null;
  /** The value super() computed. */
  readonly currentOrderPartnerId: bigint | null;
}

/**
 * _compute_order_partner_id (stock.py:46-50): a sale line from another company
 * than the move makes that company's partner the order partner.
 */
export function computeOrderPartnerId(input: OrderPartnerInput): bigint | null {
  if (input.saleLineCompanyId !== null && input.saleLineCompanyId !== input.moveCompanyId) {
    return input.saleLineCompanyPartnerId;
  }
  return input.currentOrderPartnerId;
}

// ---------------------------------------------------------------------------
// _compute_packaging_uom_id (:76-82)
// ---------------------------------------------------------------------------

/**
 * _compute_packaging_uom_id (stock.py:76-82): a move linked to a sale line
 * takes the line's UoM as packaging UoM.
 */
export function computePackagingUomId(saleLineProductUomId: bigint | null): bigint | null {
  return saleLineProductUomId;
}

// ---------------------------------------------------------------------------
// _compute_description_picking (:83-91)
// ---------------------------------------------------------------------------

export interface DescriptionPickingInput {
  readonly hasSaleLine: boolean;
  readonly manualDescription: boolean;
  readonly currentDescription: string;
  /** move.product_id.display_name. */
  readonly productDisplayName: string;
  /** sale line's multiline description variants, in the order partner language. */
  readonly multilineDescription: string;
}

/**
 * _compute_description_picking (stock.py:83-91): without a manual description
 * a sale-linked move prefixes the sale line's multiline description; the
 * product display name placeholder is dropped first when there is a
 * multiline description. Odoo's record write becomes the returned string.
 */
export function computeDescriptionPicking(input: DescriptionPickingInput): string {
  if (!input.hasSaleLine || input.manualDescription) return input.currentDescription;
  const current =
    input.currentDescription === input.productDisplayName && input.multilineDescription
      ? ''
      : input.currentDescription;
  return (input.multilineDescription + '\n' + current).trim();
}

// ---------------------------------------------------------------------------
// _prepare_merge_moves_distinct_fields (:148-151)
// ---------------------------------------------------------------------------

/** _prepare_merge_moves_distinct_fields: moves of different sale lines never merge. */
export function computeMergeMovesDistinctFields(baseFields: readonly string[]): string[] {
  return [...baseFields, 'sale_line_id'];
}

// ---------------------------------------------------------------------------
// _prepare_procurement_values (:205-212)
// ---------------------------------------------------------------------------

export interface MoveProcurementSaleValues {
  readonly saleLineId?: bigint;
  readonly analyticDistribution?: unknown;
}

/**
 * _prepare_procurement_values (stock.py:205-212): a move made for a sale line
 * carries that line, and its analytic distribution when set, to the generated
 * procurement.
 */
export function selectMoveProcurementSaleValues(
  saleLineId: bigint | null,
  analyticDistribution: unknown,
): MoveProcurementSaleValues {
  if (saleLineId === null) return {};
  if (analyticDistribution) return { saleLineId, analyticDistribution };
  return { saleLineId };
}

// ---------------------------------------------------------------------------
// _reassign_sale_lines (:214-233)
// ---------------------------------------------------------------------------

export interface MoveProduct {
  readonly moveId: bigint;
  readonly productId: bigint;
}

export interface SaleLineReassignmentInput {
  /** The orders of the moves' sale lines. */
  readonly currentOrderIds: readonly bigint[];
  readonly targetOrderId: bigint | null;
  readonly moves: readonly MoveProduct[];
  /** Sale line ids of the target order, grouped by product, in _read_group order. */
  readonly lineIdsByProduct: ReadonlyMap<bigint, readonly bigint[]>;
}

export interface SaleLineAssignment {
  readonly moveId: bigint;
  readonly saleLineId: bigint | null;
}

/**
 * _reassign_sale_lines (stock.py:214-233): only when the moves belong to at
 * most one sale line order and that order differs from the target. Without a
 * target every line is cleared; otherwise each move takes the first line of
 * its product in the target order, or is cleared when there is none. Returns
 * only the moves whose sale line changes.
 */
export function planSaleLineReassignment(
  input: SaleLineReassignmentInput,
): readonly SaleLineAssignment[] {
  const singleOrder = new Set(input.currentOrderIds).size <= 1;
  const sameOrder =
    input.targetOrderId !== null &&
    input.currentOrderIds.length === 1 &&
    input.currentOrderIds[0] === input.targetOrderId;
  if (!singleOrder || sameOrder) return [];
  if (input.targetOrderId === null) {
    return input.moves.map((move) => ({ moveId: move.moveId, saleLineId: null }));
  }
  return input.moves.map((move) => {
    const lineId = input.lineIdsByProduct.get(move.productId)?.[0] ?? null;
    return { moveId: move.moveId, saleLineId: lineId };
  });
}

// ---------------------------------------------------------------------------
// write (:197-203)
// ---------------------------------------------------------------------------

export interface ProductChangeInput {
  readonly hasSaleLine: boolean;
  readonly productChanged: boolean;
  readonly orderState: string;
}

/**
 * write (stock.py:197-203): a move whose product changes loses its sale line,
 * except while the order is still draft.
 */
export function shouldClearSaleLineOnProductChange(input: ProductChangeInput): boolean {
  return input.hasSaleLine && input.productChanged && input.orderState !== 'draft';
}

// ---------------------------------------------------------------------------
// _prepare_return_data (:235-249)
// ---------------------------------------------------------------------------

export interface ReturnDataInput {
  readonly moveId: bigint;
  readonly pickingName: string;
  /** move.quantity. */
  readonly quantity: number;
  /** Sum of the done returned move quantities. */
  readonly returnedDoneQty: number;
  readonly lotNames: readonly string[];
}

export interface ReturnData {
  readonly moveId: bigint;
  readonly pickingName: string;
  readonly remainingDeliveredQty: number;
  readonly lotName: string;
}

/**
 * _prepare_return_data (stock.py:235-249): the portal return line: remaining
 * delivered quantity is the move quantity minus its done returns, and the lot
 * names are joined for display.
 */
export function computeReturnData(input: ReturnDataInput): ReturnData {
  return {
    moveId: input.moveId,
    pickingName: input.pickingName,
    remainingDeliveredQty: input.quantity - input.returnedDoneQty,
    lotName: input.lotNames.join(', '),
  };
}
