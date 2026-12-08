// Pure ports of Odoo 20 stock.move quantity and availability computes.
// Sources: odoo-old/addons/stock/models/stock_move.py
//   _compute_quantity_product_uom :264-268
//   _quantity_sml                 :428-434
//   _compute_quantity             :434-465
//   _compute_product_availability :515-527
//
// The functions take plain values: no recordset, ORM cache, database or
// access. UoM conversion and Product Unit rounding come from @odoo/addon-uom.

import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';

export interface QuantityProductUomInput {
  /** move.quantity, in the move's UoM. */
  readonly quantity: number;
  /** move.uom_id. */
  readonly uom: UnitOfMeasure;
  /** move.product_id.uom_id. */
  readonly productUom: UnitOfMeasure;
  /** decimal.precision 'Product Unit' digits. */
  readonly digits: number;
}

/**
 * _compute_quantity_product_uom (stock_move.py:264-268): convert the move
 * quantity from the move UoM to the product UoM, rounding HALF-UP at the
 * Product Unit precision.
 */
export function computeQuantityProductUom(input: QuantityProductUomInput): number {
  return computeQuantity(input.uom, input.quantity, input.productUom, {
    digits: input.digits,
    roundingMethod: 'HALF-UP',
  });
}

export interface MoveLineQuantity {
  /** stock.move.line.quantity. */
  readonly quantity: number;
  /** stock.move.line.uom_id. */
  readonly uom: UnitOfMeasure;
}

export interface MoveQuantityInput {
  /** stock.move.uom_id. */
  readonly moveUom: UnitOfMeasure;
  /** The move lines of one move. */
  readonly lines: readonly MoveLineQuantity[];
  /**
   * True for a stored move (the compute branch), false for a new move (the
   * onchange branch). Defaults to true.
   */
  readonly persisted?: boolean;
}

/**
 * _quantity_sml (stock_move.py:428-434) and its two callers in
 * _compute_quantity (stock_move.py:434-465):
 *
 * - onchange (persisted false): the per-line quantities are converted to the
 *   move UoM with round=False and added in line order;
 * - compute (persisted true): move lines are grouped by UoM, each group sum is
 *   converted to the move UoM with round=False, and the groups are added.
 *
 * Conversion never rounds here: the field keeps the real sum so a later
 * done/backorder decision is not distorted (the method's docstring).
 */
export function computeMoveQuantity(input: MoveQuantityInput): number {
  if (!(input.persisted ?? true)) {
    let quantity = 0;
    for (const line of input.lines) {
      quantity += computeQuantity(line.uom, line.quantity, input.moveUom, { round: false });
    }
    return quantity;
  }

  // stock.move.line._read_group(..., ['move_id', 'uom_id'], ['quantity:sum'])
  const groups = new Map<bigint, { uom: UnitOfMeasure; quantity: number }>();
  for (const line of input.lines) {
    const group = groups.get(line.uom.id);
    if (group) {
      group.quantity += line.quantity;
    } else {
      groups.set(line.uom.id, { uom: line.uom, quantity: line.quantity });
    }
  }

  let quantity = 0;
  for (const group of groups.values()) {
    quantity += computeQuantity(group.uom, group.quantity, input.moveUom, { round: false });
  }
  return quantity;
}

export interface ProductAvailabilityInput {
  /** move.state. */
  readonly state: string;
  /** move.product_qty, in the product UoM. */
  readonly productQty: number;
  /** Whether move.product_id is set. A move without product has 0 availability. */
  readonly hasProduct: boolean;
  /**
   * stock.quant._get_available_quantity(move.product_id, move.location_id).
   * Required when hasProduct is true. The quant gather itself is not ported:
   * it is an ORM search over locations, lots, packages and owners.
   */
  readonly totalAvailability?: number;
}

/**
 * _compute_product_availability (stock_move.py:515-527): a done move
 * reports the quantity it actually moved; any other move reports at most the
 * unreserved quantity available in its source location.
 */
export function computeProductAvailability(input: ProductAvailabilityInput): number {
  if (input.state === 'done') return input.productQty;
  let totalAvailability = 0.0;
  if (input.hasProduct) {
    const availability = input.totalAvailability;
    if (typeof availability !== 'number' || !Number.isFinite(availability)) {
      throw new Error(
        'total availability is required when the move has a product: resolve stock.quant._get_available_quantity first',
      );
    }
    totalAvailability = availability;
  }
  return Math.min(input.productQty, totalAvailability);
}
