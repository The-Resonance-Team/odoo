// Pure ports of the stock_landed_costs extension of account.move and
// account.move.line.
// Source: odoo-old/addons/stock_landed_costs/models/account_move.py (pinned
// 67611077d3ee):
//   _compute_landed_costs_visible    :13-19
//   button_create_landed_costs      :21-44
//   action_view_landed_costs        :46-54
//   _catalog_prepare_new_line_vals  :56-60
//   _onchange_product_id_landed_costs :69-74
//   _onchange_is_landed_costs_line  :76-79
// The searches, the create, the action rendering and the translation stay in
// the caller.

import { roundCurrency } from '@odoo/pkg-currency';

import type { SplitMethod } from './split-method';

/**
 * `_compute_landed_costs_visible` (:13-19): the button is hidden when the move
 * already has landed costs, otherwise shown when a line is a landed cost line.
 */
export function computeLandedCostsVisible(input: {
  readonly landedCostIds: readonly bigint[];
  readonly lineIsLandedCostsLine: readonly boolean[];
}): boolean {
  if (input.landedCostIds.length) return false;
  return input.lineIsLandedCostsLine.some(Boolean);
}

/** `button_create_landed_costs` (:26): the journal item lines flagged as landed cost lines. */
export function selectLandedCostLines<T extends { readonly isLandedCostsLine: boolean }>(
  lines: readonly T[],
): T[] {
  return lines.filter((line) => line.isLandedCostsLine);
}

/** `button_create_landed_costs` (:31): a vendor refund reverses the sign. */
export function computeLandedCostLineSign(moveType: string): 1 | -1 {
  return moveType === 'in_refund' ? -1 : 1;
}

/**
 * `button_create_landed_costs` (:39): `sign * round(price_subtotal / currency_rate)`
 * in the company currency. A zero rate is Python's ZeroDivisionError; it
 * throws here too instead of returning Infinity.
 */
export function computeLandedCostLinePriceUnit(input: {
  readonly priceSubtotal: number;
  readonly currencyRate: number;
  readonly sign: 1 | -1;
  readonly currencyRounding: number;
}): number {
  if (input.currencyRate === 0) {
    throw new Error('float division by zero');
  }
  return (
    input.sign * roundCurrency(input.priceSubtotal / input.currencyRate, input.currencyRounding)
  );
}

/** One bill line as button_create_landed_costs reads it (:35-41). */
export interface BillLandedCostLine {
  readonly productId: bigint;
  readonly productName: string;
  /** product_tmpl_id.get_product_accounts()['expense'].id. */
  readonly expenseAccountId: bigint | null;
  /** price_subtotal, in the bill currency. */
  readonly priceSubtotal: number;
  /** currency_rate of the bill. */
  readonly currencyRate: number;
  /** product_id.split_method_landed_cost. */
  readonly splitMethodLandedCost: SplitMethod | null;
}

/** The values of one `stock.landed.cost.lines` create command (:35-41). */
export interface LandedCostLineValues {
  readonly productId: bigint;
  readonly name: string;
  readonly accountId: bigint | null;
  readonly priceUnit: number;
  readonly splitMethod: SplitMethod;
}

/** `button_create_landed_costs` (:35-41): one cost line per landed cost bill line. */
export function buildLandedCostLineValues(input: {
  readonly billLines: readonly BillLandedCostLine[];
  readonly sign: 1 | -1;
  readonly currencyRounding: number;
}): LandedCostLineValues[] {
  return input.billLines.map((line) => ({
    productId: line.productId,
    name: line.productName,
    accountId: line.expenseAccountId,
    priceUnit: computeLandedCostLinePriceUnit({
      priceSubtotal: line.priceSubtotal,
      currencyRate: line.currencyRate,
      sign: input.sign,
      currencyRounding: input.currencyRounding,
    }),
    splitMethod: line.splitMethodLandedCost ?? 'equal',
  }));
}

/**
 * `button_create_landed_costs` (:27-29): the transfers of the invoice lines'
 * purchase orders that have at least one valued move, deduplicated like the
 * recordset union. The caller gathers the pickings.
 */
export function selectLandedCostPickingIds(
  pickings: readonly {
    readonly id: bigint;
    readonly moveIsValued: readonly boolean[];
  }[],
): bigint[] {
  const pickingIds: bigint[] = [];
  const seen = new Set<bigint>();
  for (const picking of pickings) {
    if (seen.has(picking.id) || !picking.moveIsValued.some(Boolean)) continue;
    seen.add(picking.id);
    pickingIds.push(picking.id);
  }
  return pickingIds;
}

/** A one2many create command for a cost line. */
export type CostLineCommand = readonly [command: 0, id: 0, values: LandedCostLineValues];

/** The create values of `button_create_landed_costs` (:32-42). */
export interface LandedCostCreateValues {
  readonly vendorBillId: bigint;
  readonly pickingIds: readonly bigint[];
  readonly costLines: readonly CostLineCommand[];
}

export function buildLandedCostCreateValues(input: {
  readonly vendorBillId: bigint;
  readonly pickingIds: readonly bigint[];
  readonly costLines: readonly LandedCostLineValues[];
}): LandedCostCreateValues {
  return {
    vendorBillId: input.vendorBillId,
    pickingIds: input.pickingIds,
    costLines: input.costLines.map((values) => [0, 0, values] as const),
  };
}

/** A view reference as Odoo actions carry them: `(id or False, view type)`. */
export type ViewRef = readonly [id: bigint | false, viewType: string];

/**
 * `action_view_landed_costs` (:49-51): a single landed cost opens its form,
 * otherwise the list, form and kanban views are offered.
 */
export function selectLandedCostsViews(input: {
  readonly landedCostCount: number;
  readonly treeViewId: bigint;
}): readonly ViewRef[] {
  if (input.landedCostCount === 1) return [[false, 'form']];
  return [
    [input.treeViewId, 'list'],
    [false, 'form'],
    [false, 'kanban'],
  ];
}

/** `_catalog_prepare_new_line_vals` (:56-60): the catalog line mirrors the product flag. */
export function computeCatalogLineVals<T extends object>(
  baseVals: T,
  productLandedCostOk: boolean,
): T & { readonly is_landed_costs_line: boolean } {
  return { ...baseVals, is_landed_costs_line: productLandedCostOk };
}

/** `_onchange_product_id_landed_costs` (:69-74): the flag follows the product. */
export function computeOnchangeProductLandedCostsLine(productLandedCostOk: boolean): boolean {
  return productLandedCostOk;
}

/**
 * `_onchange_is_landed_costs_line` (:76-79): a storable or consumable
 * product cannot be billed as a landed cost line, only a service can.
 */
export function computeOnchangeIsLandedCostsLine(input: {
  readonly isLandedCostsLine: boolean;
  readonly hasProduct: boolean;
  readonly productType: string;
}): boolean {
  if (input.isLandedCostsLine && input.hasProduct && input.productType !== 'service') {
    return false;
  }
  return input.isLandedCostsLine;
}
