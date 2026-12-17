// Pure ports of the product_expiry extensions of stock.move.line.
// Source: odoo-old/addons/product_expiry/models/stock_move_line.py (pinned
// 67611077d3ee):
//   _compute_expiration_date :20-31
//   _compute_removal_date    :33-42
//   _prepare_new_lot_vals    :44-48
// The ORM relations are already-resolved values in the inputs.

import { addDays, type OdooDateTime } from './dates';

export interface MoveLineExpirationInput {
  /** Whether quant_id.lot_id or lot_id is set (the walrus target). */
  readonly hasLot: boolean;
  /** The chosen lot's expiration_date; null for Odoo False. */
  readonly lotExpirationDate: OdooDateTime | null;
  /** picking_type_id.use_create_lots. */
  readonly pickingTypeUseCreateLots: boolean;
  readonly productUseExpirationDate: boolean;
  readonly productExpirationTime: number;
  readonly currentExpirationDate: OdooDateTime | null;
  readonly pickingScheduledDate: OdooDateTime | null;
  readonly today: OdooDateTime;
}

/**
 * `_compute_expiration_date` (:20-31): a lot's own expiration date wins; for a
 * receipt that creates lots an expirable product without a date gets the
 * picking's scheduled date (or today) plus the product expiration time, and a
 * non-expirable product is cleared. Anything else keeps the current value.
 */
export function computeMoveLineExpirationDate(input: MoveLineExpirationInput): OdooDateTime | null {
  if (input.hasLot) return input.lotExpirationDate;
  if (!input.pickingTypeUseCreateLots) return input.currentExpirationDate;
  if (!input.productUseExpirationDate) return null;
  if (input.currentExpirationDate) return input.currentExpirationDate;
  const fromDate = input.pickingScheduledDate ?? input.today;
  return addDays(fromDate, input.productExpirationTime);
}

export interface MoveLineRemovalInput {
  readonly lotRemovalDate: OdooDateTime | null;
  readonly pickingTypeUseCreateLots: boolean;
  readonly productUseExpirationDate: boolean;
  readonly productRemovalTime: number;
  readonly expirationDate: OdooDateTime | null;
  readonly currentRemovalDate: OdooDateTime | null;
}

/**
 * `_compute_removal_date` (:33-42): a lot's removal date wins; for a receipt
 * that creates lots an expirable product with an expiration date gets it
 * minus the product removal time, and a non-expirable product or missing date
 * is cleared. Anything else keeps the current value.
 */
export function computeMoveLineRemovalDate(input: MoveLineRemovalInput): OdooDateTime | null {
  if (input.lotRemovalDate) return input.lotRemovalDate;
  if (!input.pickingTypeUseCreateLots) return input.currentRemovalDate;
  if (input.productUseExpirationDate && input.expirationDate) {
    return addDays(input.expirationDate, -input.productRemovalTime);
  }
  return null;
}

/**
 * `_prepare_new_lot_vals` (:44-48): the move line's expiration date is copied
 * into the new lot values when it is set.
 */
export function computeNewLotVals<T extends Readonly<Record<string, unknown>>>(
  baseVals: T,
  expirationDate: OdooDateTime | null,
): T | (T & { readonly expiration_date: OdooDateTime }) {
  if (!expirationDate) return baseVals;
  return { ...baseVals, expiration_date: expirationDate };
}
