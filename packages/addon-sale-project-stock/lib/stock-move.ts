// Pure port of Odoo 20 sale_project_stock stock.move reinvoice and project
// propagation helpers. Source:
// odoo-old/addons/sale_project_stock/models/stock_move.py (pinned 67611077d3ee)
//   _sale_get_invoice_price       :10-37
//   _sale_prepare_sale_line_values :39-58
//   _get_new_picking_values       :60-64
//   _assign_picking_values        :66-70
//   _prepare_procurement_values   :72-77
// Pricelist prices, currency conversion and super() values are caller inputs.

import { roundCurrency } from '@odoo/pkg-currency';
import { isZeroProductUnit } from '@odoo/addon-uom';

export const REINVOICABLE_POLICIES = ['sales_price', 'cost'] as const;

export function isReinvoicablePolicy(policy: string | false | null | undefined): boolean {
  return policy === 'sales_price' || policy === 'cost';
}

export interface SaleInvoicePriceInput {
  /** self.product_id.reinvoice_policy */
  readonly reinvoicePolicy: string | false | null;
  /** order.pricelist_id._get_product_price(...) for 'sales_price' (:17-22). */
  readonly salesPrice: number | null;
  /** self.quantity */
  readonly quantity: number;
  /** env['decimal.precision'].precision_get('Product Unit') (:24) */
  readonly uomPrecisionDigits: number;
  /** self.product_id.standard_price (:28) */
  readonly standardPrice: number;
  /** self.company_id.currency_id.id */
  readonly moveCompanyCurrencyId: bigint | null;
  /** order.currency_id.id */
  readonly orderCurrencyId: bigint | null;
  /** order.currency_id.rounding, for currency_id.round (:32) */
  readonly orderCurrencyRounding: number | null;
  /** currency_id._convert(...) when the currencies differ (:36) */
  readonly convertedStandardPrice: number | null;
}

/**
 * _sale_get_invoice_price (:10-37): sales price from the caller's pricelist,
 * zero for a zero quantity at Product Unit precision, rounded standard price
 * when move and order share a currency, converted standard price otherwise.
 */
export function selectSaleInvoicePrice(input: SaleInvoicePriceInput): number {
  if (input.reinvoicePolicy === 'sales_price') {
    if (input.salesPrice === null) {
      throw new Error('salesPrice is required when reinvoice_policy is sales_price');
    }
    return input.salesPrice;
  }
  if (isZeroProductUnit(input.quantity, input.uomPrecisionDigits)) return 0.0;

  let priceUnit = input.standardPrice;
  const moveCurrency = input.moveCompanyCurrencyId;
  const orderCurrency = input.orderCurrencyId;
  if (moveCurrency && priceUnit && moveCurrency === orderCurrency) {
    if (input.orderCurrencyRounding === null) {
      throw new Error('orderCurrencyRounding is required when currencies match');
    }
    return roundCurrency(priceUnit, input.orderCurrencyRounding);
  }
  if (moveCurrency && orderCurrency && moveCurrency !== orderCurrency) {
    if (input.convertedStandardPrice === null) {
      throw new Error('convertedStandardPrice is required when currencies differ');
    }
    return input.convertedStandardPrice;
  }
  return priceUnit;
}

export interface ReinvoiceSaleLineInput {
  /** order.id (sudo) */
  readonly orderId: bigint;
  /** self.reference */
  readonly name: string;
  /** last_sequence */
  readonly sequence: number;
  /** _sale_get_invoice_price result */
  readonly priceUnit: number;
  /** fpos.map_tax(product_taxes) resolved by the caller (:44-46) */
  readonly taxIds: readonly bigint[];
  /** self.product_id.id */
  readonly productId: bigint;
  /** self.product_uom_qty */
  readonly productUomQty: number;
  /** self.quantity */
  readonly qtyDelivered: number;
}

export interface ReinvoiceSaleLineValues {
  readonly order_id: bigint;
  readonly name: string;
  readonly sequence: number;
  readonly price_unit: number;
  readonly tax_ids: readonly bigint[];
  readonly discount: number;
  readonly product_id: bigint;
  readonly product_uom_qty: number;
  readonly qty_delivered: number;
}

/** _sale_prepare_sale_line_values (:39-58): create values for one sale line. */
export function prepareSaleLineValues(input: ReinvoiceSaleLineInput): ReinvoiceSaleLineValues {
  return {
    order_id: input.orderId,
    name: input.name,
    sequence: input.sequence,
    price_unit: input.priceUnit,
    tax_ids: [...input.taxIds],
    discount: 0.0,
    product_id: input.productId,
    product_uom_qty: input.productUomQty,
    qty_delivered: input.qtyDelivered,
  };
}

/** _get_new_picking_values (:60-64): only fills an unset project_id. */
export function applyProjectToNewPickingValues(
  superVals: Record<string, unknown>,
  projectId: bigint | false | null,
): Record<string, unknown> {
  if (superVals.project_id != null && superVals.project_id !== false) return superVals;
  if (!projectId) return superVals;
  return { ...superVals, project_id: projectId };
}

/** _assign_picking_values (:66-70): project_id always mirrors self[:1]'s project. */
export function applyProjectToAssignPickingValues(
  superVals: Record<string, unknown>,
  projectId: bigint | false | null,
): Record<string, unknown> {
  return { ...superVals, project_id: projectId || false };
}

/** _prepare_procurement_values (:72-77): adds project_id only when set. */
export function applyProjectToProcurementValues(
  superVals: Record<string, unknown>,
  projectId: bigint | false | null,
): Record<string, unknown> {
  return projectId ? { ...superVals, project_id: projectId } : superVals;
}
