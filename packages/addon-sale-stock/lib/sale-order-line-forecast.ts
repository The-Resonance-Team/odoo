// Pure port of the confirmed-order branch of the Odoo 20 sale_stock
// extension of sale.order.line._compute_qty_at_date. Source:
// odoo-old/addons/sale_stock/models/sale_order_line.py (pinned 67611077d3ee).
// The draft/sent branch reads product quantities from the database and is not
// ported (see docs/diff/sale-stock.md).

import { getMainUom } from '@odoo/addon-product';
import { computeQuantityProductUom } from '@odoo/addon-stock';

import type { ProductUomFields } from '@odoo/addon-product';

import type { UomRef } from './sale-order-line';

// ---------------------------------------------------------------------------
// _compute_qty_at_date (:73-150), the confirmed-order branch (:88-112)
// ---------------------------------------------------------------------------

export interface ForecastMove {
  readonly state: string;
  /** move.product_id == line.product_id. */
  readonly productMatches: boolean;
  /** move.quantity, in the move UoM. */
  readonly quantity: number;
  readonly uom: UomRef;
  /** move.forecast_availability, in the product UoM. */
  readonly forecastAvailability: number;
  readonly forecastExpectedDate: Date | null;
}

export interface SaleLineForecastInput {
  /** line.product_id, whose main UoM is product_id.uom_id. */
  readonly product: ProductUomFields;
  /** line.product_id.uom_id, resolved with its factor. */
  readonly productUom: UomRef;
  /** line.product_uom_id. */
  readonly lineUom: UomRef;
  /** line.move_ids | rollup of originate moves, already gathered. */
  readonly moves: readonly ForecastMove[];
  /** line.order_id.commitment_date or line._expected_date(). */
  readonly scheduledDate: Date | null;
  /** Product Unit decimal precision. */
  readonly digits: number;
}

export interface SaleLineForecast {
  readonly forecastExpectedDate: Date | null;
  readonly qtyAvailableToday: number;
  readonly freeQtyToday: number;
  readonly scheduledDate: Date | null;
}

/**
 * The state == 'sale' branch of _compute_qty_at_date
 * (sale_order_line.py:88-112): only non-cancelled, non-done moves of the line
 * product count. The forecast date is the latest expected date of those
 * moves. Available quantities add the move quantities converted to the line
 * UoM, and the free quantities add the forecast availability converted from
 * the product UoM - only converted when the line UoM differs, like Odoo, so
 * an identical UoM does not round. The draft/sent branch reads product
 * quantities from the database and is not ported.
 */
export function computeSaleLineForecast(input: SaleLineForecastInput): SaleLineForecast {
  const productUomId = getMainUom(input.product);
  const moves = input.moves.filter(
    (move) => move.productMatches && move.state !== 'cancel' && move.state !== 'done',
  );
  const expectedTimes = moves
    .map((move) => move.forecastExpectedDate)
    .filter((date): date is Date => date !== null)
    .map((date) => date.getTime());
  const convertToLineUom = (quantity: number, uom: UomRef): number =>
    computeQuantityProductUom({
      quantity,
      uom,
      productUom: input.lineUom,
      digits: input.digits,
    });
  const needsConversion = input.lineUom.id !== productUomId;
  let qtyAvailableToday = 0;
  let freeQtyToday = 0;
  for (const move of moves) {
    qtyAvailableToday += convertToLineUom(move.quantity, move.uom);
    freeQtyToday += needsConversion
      ? convertToLineUom(move.forecastAvailability, input.productUom)
      : move.forecastAvailability;
  }
  return {
    forecastExpectedDate: expectedTimes.length === 0 ? null : new Date(Math.max(...expectedTimes)),
    qtyAvailableToday,
    freeQtyToday,
    scheduledDate: input.scheduledDate,
  };
}
