// Pure ports of the Odoo 20 stock_account COGS price-unit decisions.
// Source: odoo-old/addons/stock_account/models/account_move_line.py (pinned 20.0).
//   _get_cogs_value :48-65
//   _get_cogs_qty   :67-72

import type { MoveType } from '@odoo/addon-account';
import { computeQuantity, isZeroProductUnit, type UnitOfMeasure } from '@odoo/addon-uom';

import { computePriceUnit, type PriceUnitMove } from './price-unit';

export interface CogsQtyInput {
  /** account.move.line.quantity. */
  readonly quantity: number;
  /** account.move.line.product_uom_id. */
  readonly productUom: UnitOfMeasure;
  /** product.product.uom_id. */
  readonly uom: UnitOfMeasure;
  /** account.move.move_type. */
  readonly moveType: MoveType;
  readonly digits: number;
}

/**
 * _get_cogs_qty (account_move_line.py:67-72): the line quantity in the
 * product UoM, negated for a customer refund.
 */
export function computeCogsQty(input: CogsQtyInput): number {
  const quantity = computeQuantity(input.productUom, input.quantity, input.uom, {
    digits: input.digits,
  });
  return quantity * (input.moveType === 'out_refund' ? -1 : 1);
}

export interface CogsValueInput {
  /** product.product, absent on a line without product. */
  readonly product?: {
    readonly costMethod: 'standard' | 'average' | 'fifo';
    readonly standardPrice: number;
    readonly uom: UnitOfMeasure;
  };
  /** account.move.line.product_uom_id. */
  readonly productUom: UnitOfMeasure;
  /** account.move.line.quantity. */
  readonly quantity: number;
  /** account.move.line.price_unit, the fallback. */
  readonly priceUnit: number;
  readonly moveType: MoveType;
  readonly digits: number;
  /** The COGS stock moves, when the line has some. */
  readonly cogsMoves?: readonly PriceUnitMove[];
  /** product._get_fifo_value(cogsQty) / cogsQty, resolved by the caller. */
  readonly fifoUnitValue?: number;
}

/**
 * _get_cogs_value (account_move_line.py:48-65): the COGS price unit in the
 * product's default UoM. Without a product or with a zero line quantity the
 * line price unit is kept. COGS moves give their own unit price; otherwise
 * standard and average cost use the product standard price and FIFO uses the
 * FIFO unit value. The result is expressed per line UoM.
 */
export function computeCogsValue(input: CogsValueInput): number {
  if (!input.product || isZeroProductUnit(input.quantity, input.digits)) {
    return input.priceUnit;
  }

  const cogsQuantity = computeCogsQty({
    quantity: input.quantity,
    productUom: input.productUom,
    uom: input.product.uom,
    moveType: input.moveType,
    digits: input.digits,
  });

  let priceUnit: number;
  if (input.cogsMoves && input.cogsMoves.length > 0) {
    priceUnit = computePriceUnit({
      moves: input.cogsMoves,
      product: { standardPrice: input.product.standardPrice },
      includeConsigned: true,
      digits: input.digits,
    });
  } else if (input.product.costMethod === 'standard' || input.product.costMethod === 'average') {
    priceUnit = input.product.standardPrice;
  } else {
    priceUnit = input.fifoUnitValue ?? 0;
  }

  const lineQuantityUom = computeQuantity(input.productUom, input.quantity, input.product.uom, {
    digits: input.digits,
  });
  if (!lineQuantityUom) {
    throw new Error('float division by zero: COGS line quantity in the product UoM');
  }
  return Math.abs((priceUnit * cogsQuantity) / lineQuantityUom);
}
