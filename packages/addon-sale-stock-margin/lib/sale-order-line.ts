// Pure port of odoo-old/addons/sale_stock_margin/models/sale_order_line.py:11-36
// and sale/models/sale_order_line.py:2224-2240 (_convert_to_sol_currency).
// Recordsets, ORM compute wiring, with_company and reads/writes stay with the caller.

import { hasValuedMoveIds } from '@odoo/addon-sale-stock';
import { computePrice, type UnitOfMeasure } from '@odoo/addon-uom';
import { convertUnrounded, type RateRow } from '@odoo/pkg-currency';

/** Inputs to sale.order.line._convert_to_sol_currency (sale_order_line.py:2224-2240). */
export interface ConvertToSolCurrencyInput {
  /** The amount to convert. */
  readonly amount: number;
  /** product.cost_currency_id, or null. */
  readonly fromCurrencyId: bigint | null;
  /** line.currency_id or line.order_id.currency_id, or null. */
  readonly toCurrencyId: bigint | null;
  /** res.currency.rate rows; rate selection (incl. company scoping) is the caller's. */
  readonly rateRows: readonly RateRow[];
  /** Root company for rate selection (line.with_company(line.company_id)). */
  readonly rootCompanyId: bigint;
  /** line.order_id.date_order as an ISO day. */
  readonly day: string;
}

/** Conversion inputs shared with the purchase-price decision. */
export type SolCurrencyConversion = Omit<ConvertToSolCurrencyInput, 'amount'>;

/**
 * _convert_to_sol_currency (sale_order_line.py:2224-2240): convert from the
 * product's cost currency to the SO(L) currency without rounding
 * (res_currency.py:359-378, round=False). No conversion when either currency
 * is missing or both currencies are the same.
 */
export function convertToSolCurrency(input: ConvertToSolCurrencyInput): number {
  const { amount, fromCurrencyId, toCurrencyId, rateRows, rootCompanyId, day } = input;
  if (!fromCurrencyId || !toCurrencyId || fromCurrencyId === toCurrencyId) return amount;
  return convertUnrounded(amount, fromCurrencyId, toCurrencyId, rateRows, rootCompanyId, day);
}

/**
 * The outcome of sale_stock_margin's _compute_purchase_price override:
 * - 'delegate': the line goes into line_ids_to_pass for the sale_margin
 *   super compute (:17, :35);
 * - 'delivery': the override assigns line.purchase_price from the valued
 *   delivery moves (:19-32);
 * - 'keep': no branch matches, so neither an assignment nor a super compute
 *   happens and the line's existing purchase_price stays unchanged.
 */
export type PurchasePriceDecision =
  | { readonly kind: 'delegate' }
  | { readonly kind: 'delivery'; readonly purchasePrice: number }
  | { readonly kind: 'keep' };

export interface SaleStockMarginPurchasePriceInput {
  /** line.move_ids mapped to move.state; sale_stock.has_valued_move_ids (:16). */
  readonly moveStates: readonly string[];
  /** product.categ_id.property_cost_method, or null when product/category is absent (:18). */
  readonly costMethod: string | null;
  /** line.qty_delivered, in the line UoM (:20). */
  readonly qtyDelivered: number;
  /** line.product_uom_qty, in the line UoM (:26, :33). */
  readonly productUomQty: number;
  /** product.standard_price in the line's company context (:24, :26). */
  readonly standardPrice: number;
  /**
   * line.move_ids.filtered(state == 'done')._get_price_unit_delivery(product=product)
   * (:21). In product.cost_currency_id, per product.uom_id; the caller resolves
   * it with @odoo/addon-stock-account's computePriceUnitDelivery.
   */
  readonly priceUnitFromDelivery: number;
  /** product.uom_id (source UoM of the final _compute_price, :28). */
  readonly productUom: UnitOfMeasure;
  /** line.product_uom_id (target UoM of the final _compute_price, :28). */
  readonly lineUom: UnitOfMeasure;
  /** Conversion of purch_price_uom to the SO(L) currency (:29-32). */
  readonly conversion: SolCurrencyConversion;
}

/**
 * _compute_purchase_price (sale_stock_margin/models/sale_order_line.py:11-36):
 * when a line has valued moves and a non-standard cost method, blend the
 * delivered valuation with the standard price of the undelivered quantity;
 * otherwise delegate to sale_margin's super compute or leave the line alone.
 *
 * Source :22 calls product.uom_id._compute_price(price_unit_from_delivery,
 * product.uom_id); both UoMs are identical, so Odoo returns the price as-is
 * (uom_uom.py:192-198) and no conversion is performed here.
 */
export function computeSaleStockMarginPurchasePrice(
  input: SaleStockMarginPurchasePriceInput,
): PurchasePriceDecision {
  if (!hasValuedMoveIds(input.moveStates)) return { kind: 'delegate' };

  const { costMethod, qtyDelivered, productUomQty, standardPrice, productUom, lineUom } = input;
  if (costMethod !== null && costMethod !== 'standard') {
    const priceUnitFromDelivery = qtyDelivered > 0 ? input.priceUnitFromDelivery : 0;
    const qtyFromStdPrice = qtyDelivered > 0 ? Math.max(productUomQty - qtyDelivered, 0) : 0;
    const purchPrice =
      qtyDelivered <= 0
        ? standardPrice
        : (qtyDelivered * priceUnitFromDelivery + qtyFromStdPrice * standardPrice) /
          (qtyDelivered + qtyFromStdPrice);
    const purchPriceUom = computePrice(purchPrice, productUom, lineUom);
    return {
      kind: 'delivery',
      purchasePrice: convertToSolCurrency({ amount: purchPriceUom, ...input.conversion }),
    };
  }

  if (!productUomQty && qtyDelivered) return { kind: 'delegate' };
  return { kind: 'keep' };
}
