// Pure ports of Odoo 20 account.move bridges in mrp_subcontracting_purchase.
// Source: odoo-old/addons/mrp_subcontracting_purchase/models/account_move.py
//   _get_price_difference_lines_vals :7-35
//   _post                           :37-46
// super() results and ORM creates/posts stay with the caller.

import { computeQuantity, isZeroProductUnit } from '@odoo/addon-uom';
import { isCurrencyZero, roundCurrency } from '@odoo/pkg-currency';

import type { CostMethod } from '@odoo/addon-stock-account';
import type { UnitOfMeasure } from '@odoo/addon-uom';

export interface PriceDifferenceLineVals {
  readonly cogs_origin_id?: bigint;
  readonly balance: number;
  readonly [key: string]: unknown;
}

export interface SubcontractPriceDifferenceInput {
  /** super()._get_price_difference_lines_vals(). */
  readonly linesVals: readonly PriceDifferenceLineVals[];
  /** account.move.line.id of the invoice line. */
  readonly lineId: bigint;
  /** product_id.cost_method. */
  readonly costMethod: CostMethod;
  /** line.purchase_line_id (null when absent). */
  readonly purchaseLineId: bigint | null;
  /** sum(subcontract_production.move_raw_ids.mapped('value')) (signed: raw consumption is negative). */
  readonly componentsCost: number;
  /** Done subcontract productions with qty_producing in their UoM. */
  readonly doneProductions: readonly {
    readonly uom: UnitOfMeasure;
    readonly qtyProducing: number;
  }[];
  /** line.product_uom_id. */
  readonly lineUom: UnitOfMeasure;
  readonly lineQuantity: number;
  /** move.direction_sign of the bill. */
  readonly directionSign: number;
  /** company_currency_id.rounding. */
  readonly currencyRounding: number;
  /** decimal.precision('Product Unit') digits. */
  readonly uomDigits: number;
}

/**
 * _get_price_difference_lines_vals (account_move.py:7-35): for a standard-cost
 * subcontracted bill line, the components consumed by the subcontractor are
 * apportioned by this bill's quantity over the produced quantity, and the
 * delta moves balance between the price-difference and correction lines.
 * Returns a new list of line vals; the caller writes them to the move.
 */
export function applySubcontractPriceDifference(
  input: SubcontractPriceDifferenceInput,
): PriceDifferenceLineVals[] {
  const linesVals = input.linesVals.map((vals) => ({ ...vals }));
  if (input.costMethod !== 'standard' || input.purchaseLineId === null) return linesVals;
  const matches = linesVals.filter((vals) => vals.cogs_origin_id === input.lineId);
  if (matches.length === 0) return linesVals;
  if (matches.length < 2) {
    throw new Error('expected price-difference and correction lines for ' + input.lineId);
  }
  const [pdiffVals, correctionVals] = matches;

  let qty = 0;
  for (const mo of input.doneProductions) {
    qty += computeQuantity(mo.uom, mo.qtyProducing, input.lineUom, { round: false });
  }
  if (isZeroProductUnit(qty, input.uomDigits)) return linesVals;

  const delta = roundCurrency(
    (input.directionSign * input.componentsCost * input.lineQuantity) / qty,
    input.currencyRounding,
  );
  if (isCurrencyZero(delta, input.currencyRounding)) return linesVals;
  pdiffVals.balance -= delta;
  correctionVals.balance += delta;
  return linesVals;
}

export interface PostedPurchaseMove {
  readonly isPurchaseDocument: boolean;
  /** Done productions of invoice_line_ids.purchase_line_id.move_ids. */
  readonly productionIds: readonly {
    readonly id: bigint;
    readonly state: string;
  }[];
}

/** _post (account_move.py:37-46): the done subcontract productions to revalue. */
export function selectDoneSubcontractProductionIds(
  postedMoves: readonly PostedPurchaseMove[],
): bigint[] {
  const productionIds = new Set<bigint>();
  for (const move of postedMoves) {
    if (!move.isPurchaseDocument) continue;
    for (const production of move.productionIds) {
      if (production.state === 'done') productionIds.add(production.id);
    }
  }
  return [...productionIds];
}
