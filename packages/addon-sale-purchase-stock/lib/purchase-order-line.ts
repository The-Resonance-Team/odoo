// purchase.order.line extension (odoo-old/addons/sale_purchase_stock/models/
// purchase_order.py):
//   _prepare_stock_moves         :21-30
//   _get_sale_order_line_product :32-33 (a plain accessor, not ported)
//
// The move creation, the browse and the ORM writes stay in the caller. The
// inherited move values are the ones @odoo/addon-purchase-stock prepareStockMoves
// produces.

import type { PreparedStockMove } from '@odoo/addon-purchase-stock';

export interface SalePreparedStockMove extends PreparedStockMove {
  /** The prepared values' forecasted_location_id, null when unset. */
  readonly forecastedLocationId?: bigint | null;
  /** stock.location.usage of that forecasted location. */
  readonly forecastedLocationUsage?: string | null;
}

export interface SaleLineMoveFacts {
  /** purchase.order.line.sale_line_id, null when unset. */
  readonly saleLineId: bigint | null;
  /** sale_line_id.route_ids.ids; the caller wraps each id in Command.link. */
  readonly routeIds: readonly bigint[];
}

export interface SaleLineMoveValues {
  /** Set on a move whose forecasted destination is a customer or transit one. */
  readonly saleLineId?: bigint;
  /** Replaces the move route ids; each id is a Command.link. */
  readonly routeIdsToLink?: readonly bigint[];
}

/**
 * _prepare_stock_moves: after the inherited preparation, a move that forecasts
 * a customer or transit destination is linked to the sale line (to map the
 * delivered quantities to the sale order line), and every move of a sale line
 * with routes links those routes. Other values are untouched.
 */
export function applySaleLineToStockMoveValues(
  moves: readonly SalePreparedStockMove[],
  facts: SaleLineMoveFacts,
): (SalePreparedStockMove & SaleLineMoveValues)[] {
  return moves.map((move) => {
    let result: SalePreparedStockMove & SaleLineMoveValues = move;
    const forecastedLocationId = move.forecastedLocationId ?? null;
    if (
      facts.saleLineId !== null &&
      forecastedLocationId !== null &&
      (move.forecastedLocationUsage === 'customer' || move.forecastedLocationUsage === 'transit')
    ) {
      result = { ...result, saleLineId: facts.saleLineId };
    }
    if (facts.routeIds.length > 0) {
      result = { ...result, routeIdsToLink: [...facts.routeIds] };
    }
    return result;
  });
}
