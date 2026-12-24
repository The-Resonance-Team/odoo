// Pure port of Odoo 20 sale_project_stock stock.picking button_validate
// reinvoicing decisions. Source:
// odoo-old/addons/sale_project_stock/models/stock_picking.py (pinned
// 67611077d3ee), button_validate :10-61.
// The actual super().button_validate(), search_read and create are caller-owned.

import {
  isReinvoicablePolicy,
  prepareSaleLineValues,
  type ReinvoiceSaleLineValues,
} from './stock-move';

export type ReinvoiceOrderBlocker = 'not_validated' | 'cancelled' | 'locked';

export interface ReinvoicingPickingContext {
  /** project.sudo().reinvoiced_sale_order_id */
  readonly projectId: bigint | false | null;
  readonly reinvoicedSaleOrderId: bigint | false | null;
  /** picking.picking_type_id.analytic_costs */
  readonly pickingTypeAnalyticCosts: boolean;
}

/** The reinvoicable move filter of button_validate (:20). */
export function selectReinvoicableMoves<
  T extends { readonly reinvoicePolicy: string | false | null | undefined },
>(moves: readonly T[]): T[] {
  return moves.filter((move) => isReinvoicablePolicy(move.reinvoicePolicy));
}

/** The three guards at :16-22 before reinvoicing runs. */
export function shouldReinvoicePicking(
  context: ReinvoicingPickingContext,
  moves: readonly { readonly reinvoicePolicy: string | false | null | undefined }[],
): boolean {
  return (
    Boolean(
      context.projectId && context.reinvoicedSaleOrderId && context.pickingTypeAnalyticCosts,
    ) && selectReinvoicableMoves(moves).length > 0
  );
}

/**
 * The sales-order guards of button_validate (:24-45), in Odoo's order:
 * draft/sent, cancel, then locked. Caller raises UserError with the message
 * from reinvoiceOrderErrorMessage.
 */
export function findReinvoiceOrderBlocker(order: {
  readonly state: string;
  readonly locked: boolean;
}): ReinvoiceOrderBlocker | null {
  if (order.state === 'draft' || order.state === 'sent') return 'not_validated';
  if (order.state === 'cancel') return 'cancelled';
  if (order.locked) return 'locked';
  return null;
}

export interface ReinvoiceOrder {
  readonly name: string;
  readonly state: string;
  readonly locked: boolean;
}

/** Odoo's English UserError texts (:25-45); translated texts are caller inputs. */
export function reinvoiceOrderErrorMessage(
  blocker: ReinvoiceOrderBlocker,
  orderName: string,
  projectName: string,
): string {
  switch (blocker) {
    case 'not_validated':
      return (
        'The Sales Order ' +
        orderName +
        ' linked to the Project ' +
        projectName +
        ' must be validated before validating the stock picking.'
      );
    case 'cancelled':
      return (
        'The Sales Order ' +
        orderName +
        ' linked to the Project ' +
        projectName +
        ' is cancelled. You cannot validate a stock picking on a cancelled Sales Order.'
      );
    case 'locked':
      return (
        'The Sales Order ' +
        orderName +
        ' linked to the Project ' +
        projectName +
        ' is currently locked. You cannot validate a stock picking on a locked Sales Order.' +
        ' Please create a new SO linked to this Project.'
      );
  }
}

/** :49-53: first sequence from search_read(..., order='sequence desc', limit=1). */
export function resolveLastSaleLineSequence(foundSequences: readonly number[]): number {
  return foundSequences[0] ?? 100;
}

export interface ReinvoicingMoveInput {
  /** stock_move.reference */
  readonly reference: string;
  /** _sale_get_invoice_price(sale_order) */
  readonly priceUnit: number;
  /** fpos.map_tax(...) ids */
  readonly taxIds: readonly bigint[];
  readonly productId: bigint;
  readonly productUomQty: number;
  readonly quantity: number;
}

export interface ReinvoicingLinesInput {
  readonly orderId: bigint;
  readonly lastSaleLineSequences: readonly number[];
  /** The reinvoicable moves, in picking.move_ids order. */
  readonly moves: readonly ReinvoicingMoveInput[];
}

/**
 * :47-61: the batch of sale.line create values, numbered from last_sequence
 * upwards. Creating the lines with skip_procurement=True is the caller's.
 */
export function prepareReinvoicingSaleLines(
  input: ReinvoicingLinesInput,
): ReinvoiceSaleLineValues[] {
  let sequence = resolveLastSaleLineSequence(input.lastSaleLineSequences);
  return input.moves.map((move) =>
    prepareSaleLineValues({
      orderId: input.orderId,
      name: move.reference,
      sequence: sequence++,
      priceUnit: move.priceUnit,
      taxIds: move.taxIds,
      productId: move.productId,
      productUomQty: move.productUomQty,
      qtyDelivered: move.quantity,
    }),
  );
}
