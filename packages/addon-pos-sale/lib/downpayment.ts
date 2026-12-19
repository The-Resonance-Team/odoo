// Pure helpers of the pos_sale frontend down payment flow
// (odoo-old/addons/pos_sale/static/src/app/services/pos_store.js and
// models/pos_order_line.js, pinned 67611077d3ee). These are model/utility
// functions, not OWL components; dialogs, records and RPC stay in the caller.

import { sameId } from './types';

import type { Id, MaybeId } from './types';

/**
 * `getConvertedQuantityFromSaleOrderline` (pos_store.js:84-87): the sale line
 * quantity to move into the POS order, `product_uom_qty - qty_invoiced`, so an
 * already delivered but unpaid line is not delivered twice. The `_soLine`
 * argument is unused by Odoo too.
 */
export function getConvertedQuantityFromSaleOrderLine(convertedLine: {
  readonly product_uom_qty: number;
  readonly qty_invoiced: number;
}): number {
  return convertedLine.product_uom_qty - convertedLine.qty_invoiced;
}

/** `isSaleOrderLineNote` (pos_store.js:413-415): only `line_note` is a note. */
export function isSaleOrderLineNote(line: { readonly displayType?: string | null }): boolean {
  return line.displayType === 'line_note';
}

/** A down payment detail as the POS stores it (pos_order_line.js `saleDetails`). */
export interface DownPaymentDetail {
  readonly product_uom_qty?: number;
  readonly product_name?: string;
  readonly total?: number;
  readonly price_unit?: number;
  readonly percentage_value?: number;
}

/**
 * `saleDetails` parsing (pos_order_line.js:18-31): `JSON.parse` the stored text,
 * falling back to the raw value; `?.map` then only maps an array, so a
 * non-array value yields no details. Returns null where Odoo yields undefined.
 */
export function parseDownPaymentDetails(value: unknown): DownPaymentDetail[] | null {
  let details = value;
  if (typeof value === 'string') {
    try {
      details = JSON.parse(value);
    } catch {
      return null;
    }
  }
  return Array.isArray(details) ? (details as DownPaymentDetail[]) : null;
}

export interface SaleDetail {
  readonly product_uom_qty?: number;
  readonly product_name?: string;
  readonly total?: string;
}

/**
 * `saleDetails` mapping (pos_order_line.js:18-31): quantity, product name and the
 * total formatted by the caller's `formatCurrency` (the POS currency is the
 * caller's). The Odoo property always calls the formatter with `detail.total`,
 * even when it is undefined.
 */
export function computeSaleDetails(
  details: readonly DownPaymentDetail[],
  formatCurrency: (amount: number | undefined) => string,
): SaleDetail[] {
  return details.map((detail) => ({
    product_uom_qty: detail.product_uom_qty,
    product_name: detail.product_name,
    total: formatCurrency(detail.total),
  }));
}

/**
 * `orderDisplayProductName` (pos_order_line.js:8-16): a line selling the config's
 * default product displays the source sale order line name with no attribute
 * string. Returns null when Odoo would use the super getter.
 */
export function resolveOrderDisplayProductName(input: {
  readonly isDefaultProduct: boolean;
  readonly saleOrderLineName: string | null;
}): { readonly name: string | null; readonly attributeString: '' } | null {
  if (!input.isDefaultProduct) return null;
  return { name: input.saleOrderLineName, attributeString: '' };
}

/**
 * `setUnitPrice` (pos_order_line.js:33-38): a sale order line keeps the full unit
 * price, as the sale order does not round it;
 * `(isNaN(price) ? parseFloat("" + price) : Number(price)) || 0`.
 */
export function computePosLineUnitPrice(input: {
  readonly price: number | string;
  readonly isSaleOrderLine: boolean;
  readonly superPrice: number;
}): number {
  if (!input.isSaleOrderLine) return input.superPrice;
  const numeric = typeof input.price === 'number' ? input.price : Number(input.price);
  const value = Number.isNaN(numeric) ? Number.parseFloat(String(input.price)) : numeric;
  return value || 0;
}

/** `prepareSoBaseLineForTaxesComputationExtraValues` (pos_store.js:229-241). */
export interface SaleLineTaxExtraValuesInput {
  readonly isDownpayment: boolean;
  /** `soLine.product_uom_qty`. */
  readonly productUomQty: number;
  readonly taxIds: readonly Id[];
  readonly partnerId: MaybeId;
  readonly productId: MaybeId;
  readonly extraTaxData: unknown;
  /** `so.currency_id || company.currency_id`. */
  readonly currencyId: Id;
  /** `accountTaxHelpers.reverse_quantity_base_line_extra_tax_data` (a pkg-tax gap). */
  readonly reverseExtraTaxData: (extraTaxData: unknown) => unknown;
}

export interface SaleLineTaxExtraValues {
  readonly currency_id: Id;
  readonly quantity: number;
  readonly tax_ids: readonly Id[];
  readonly partner_id: MaybeId;
  readonly product_id: MaybeId;
  readonly extra_tax_data: unknown;
}

/**
 * `prepareSoBaseLineForTaxesComputationExtraValues` (pos_store.js:229-241): a down
 * payment line carries quantity -1 and the sign-reversed extra tax data, so
 * settling an order deducts the down payment; other lines keep their quantity.
 */
export function prepareSaleLineExtraValuesForTaxes(
  input: SaleLineTaxExtraValuesInput,
): SaleLineTaxExtraValues {
  return {
    currency_id: input.currencyId,
    quantity: input.isDownpayment ? -1 : input.productUomQty,
    tax_ids: [...input.taxIds],
    partner_id: input.partnerId,
    product_id: input.productId,
    extra_tax_data: input.isDownpayment
      ? input.reverseExtraTaxData(input.extraTaxData)
      : input.extraTaxData,
  };
}

/**
 * The percentage/fixed conversion of `downPaymentSO` (pos_store.js:274-307, :316):
 * `isPercentage ? getDownPaymentBaseAmount(baseLines) * amount / 100 : amount`.
 */
export function computeDownPaymentAmount(
  baseAmount: number,
  amount: number,
  isPercentage: boolean,
): number {
  return isPercentage ? (baseAmount * amount) / 100.0 : amount;
}

/** One sale order line as the down payment detail builder reads it. */
export interface DownpaymentSaleOrderLine {
  readonly productId: MaybeId;
  readonly taxIds: readonly Id[];
  readonly productName: string;
  readonly productUomQty: number;
  readonly priceUnit: number;
  readonly priceTotal: number;
}

export interface DownPaymentDetailValues {
  readonly product_name: string;
  readonly product_uom_qty: number;
  readonly price_unit: number;
  readonly total: number;
  readonly percentage_value: number;
}

/**
 * `addDownPaymentProductOrderlineToOrder` (pos_store.js:308-379): the sale order lines
 * detailed on a down payment line are the ones whose tax id set equals the
 * base line's, skipping lines without product or selling the down payment
 * product itself. The percentage is stored only for a percentage down
 * payment, zero otherwise.
 */
export function buildDownPaymentDetails(input: {
  readonly baseLineTaxIds: readonly Id[];
  readonly saleOrderLines: readonly DownpaymentSaleOrderLine[];
  readonly downPaymentProductId: MaybeId;
  readonly percentageValue: number;
}): DownPaymentDetailValues[] {
  const taxIds = new Set(input.baseLineTaxIds);
  const details: DownPaymentDetailValues[] = [];
  for (const line of input.saleOrderLines) {
    if (line.productId == null || sameId(line.productId, input.downPaymentProductId)) continue;
    if (line.taxIds.length === taxIds.size && line.taxIds.every((taxId) => taxIds.has(taxId))) {
      details.push({
        product_name: line.productName,
        product_uom_qty: line.productUomQty,
        price_unit: line.priceUnit,
        total: line.priceTotal,
        percentage_value: input.percentageValue,
      });
    }
  }
  return details;
}

/**
 * `_getIgnoredProductIdsTotalDiscount` (pos_order.js:6-12): the down payment
 * product is excluded from the total discount when the config has one.
 */
export function ignoredProductIdsForTotalDiscount(
  baseProductIds: readonly Id[],
  downPaymentProductId: MaybeId,
): Id[] {
  return downPaymentProductId == null
    ? [...baseProductIds]
    : [...baseProductIds, downPaymentProductId];
}
