// Pure ports of the sale order UBL/BIS3 import helpers of Odoo 20.
// Source: odoo-old/addons/sale_edi_ubl/models/sale_edi_xml_ubl_bis3.py
//   _retrieve_line_vals                    :323-334
//   _import_product                       :336-345
//   _retrieve_order_vals                  :347-390 (pure decisions)
//   _import_order_ubl                     :392-400 (recompute plan)
//   _get_product_xpaths                   :402-410
//
// The XML tree reads, the partner/line/allowance import, the logs and the ORM
// writes stay with the caller.

import { computeSaleLinePriceUnit } from '@odoo/addon-sale';

import type { SaleLinePriceUnitInput, SaleLinePriceUnitResult } from '@odoo/addon-sale';

import { findProductMatchingReference } from './customer-product-reference';

import type { CustomerProductReference } from './customer-product-reference';
import type { RecordId } from './types';

// -------------------------------------------------------------------------
// XPaths
// -------------------------------------------------------------------------

/** order_vals['client_order_ref'] = tree.findtext('./{*}ID') (:363). */
export const ORDER_ID_XPATH = './{*}ID';

/** order_vals['origin'] = tree.findtext('./{*}QuotationDocumentReference/{*}ID') (:364). */
export const ORDER_ORIGIN_XPATH = './{*}QuotationDocumentReference/{*}ID';

/** _import_lines(..., './{*}OrderLine/{*}LineItem', ...) (:374). */
export const ORDER_LINE_XPATH = './{*}OrderLine/{*}LineItem';

/** The three product xpaths this addon adds (:402-410). */
export const SALE_PRODUCT_XPATHS = {
  variant_barcode: './cac:Item/cac:StandardItemIdentification/cbc:ExtendedID',
  variant_default_code: './cac:Item/cac:SellersItemIdentification/cbc:ExtendedID',
  edi_customer_product_ref: './cac:Item/cac:BuyersItemIdentification/cbc:ID',
} as const;

/** _get_product_xpaths (:402-410): the base xpaths plus the variant and customer reference ones. */
export function getSaleProductXpaths(
  baseXpaths: Readonly<Record<string, string>>,
): Record<string, string> {
  return { ...baseXpaths, ...SALE_PRODUCT_XPATHS };
}

// -------------------------------------------------------------------------
// Line values
// -------------------------------------------------------------------------

export interface ImportLineVals {
  readonly [field: string]: unknown;
  readonly name?: string | null;
  readonly product_id?: RecordId | null;
  readonly quantity?: number | null;
  readonly discount?: number | null;
  readonly deferred_start_date?: unknown;
  readonly deferred_end_date?: unknown;
}

/**
 * _retrieve_line_vals (:323-334): the base line values with quantity renamed
 * to product_uom_qty; a line without a product carries the buyer's item
 * identification as edi_customer_product_ref (the xpath value, null when the
 * tree has none).
 */
export function retrieveSaleLineVals(
  lineVals: ImportLineVals,
  buyerItemId?: string | null,
): ImportLineVals {
  const { quantity, ...rest } = lineVals;
  const result: Record<string, unknown> = { ...rest, product_uom_qty: quantity };
  if (!result.product_id) {
    result.edi_customer_product_ref = buyerItemId ?? null;
  }
  return result;
}

/**
 * _import_product (:336-345): the product found by the usual import wins;
 * otherwise the customer product reference of the partner resolves it.
 */
export function importSaleProduct(
  baseProductId: RecordId | null | undefined,
  references: readonly CustomerProductReference[],
  partnerId: RecordId,
  ediCustomerProductReference: string | null | undefined,
): RecordId | null {
  if (baseProductId) {
    return baseProductId;
  }
  if (!ediCustomerProductReference) {
    return null;
  }
  return findProductMatchingReference(references, partnerId, ediCustomerProductReference);
}

// -------------------------------------------------------------------------
// Order values
// -------------------------------------------------------------------------

/** order_vals.pop('note', False) (:354): the sale order terms take precedence. */
export function stripOrderNote(
  orderVals: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const { note: _note, ...rest } = orderVals;
  return rest;
}

/** The partner assignment (:360-361): only a found partner is written. */
export function setOrderPartnerId(
  orderVals: Readonly<Record<string, unknown>>,
  partnerId: RecordId | null | undefined,
): Record<string, unknown> {
  if (!partnerId) {
    return { ...orderVals };
  }
  return { ...orderVals, partner_id: partnerId };
}

export interface AdaptedSaleOrderLine {
  readonly lineVals: ImportLineVals;
  /** English message; Odoo translates it with the user language. */
  readonly warning: string | null;
}

/**
 * The line adaptation loop (:376-383): the deferred dates are dropped, a
 * line without a product warns, and a discount is dropped so the imported
 * price is the sale price.
 */
export function adaptSaleOrderLineVals(lineVals: ImportLineVals): AdaptedSaleOrderLine {
  const line: Record<string, unknown> = { ...lineVals };
  delete line.deferred_start_date;
  delete line.deferred_end_date;
  let warning: string | null = null;
  if (!line.product_id) {
    warning = 'Could not retrieve the product named: ' + String(line.name);
  }
  if (line.discount) {
    delete line.discount;
  }
  return { lineVals: line, warning };
}

/** lines_vals += allowance_charges_line_vals (:384): the allowance lines follow the imported ones. */
export function mergeOrderLinesAndAllowances<Line>(
  linesVals: readonly Line[],
  allowanceChargesLineVals: readonly Line[],
): Line[] {
  return [...linesVals, ...allowanceChargesLineVals];
}

/** Odoo Command.create(vals) is (0, 0, vals). */
export type CreateCommand<Values> = readonly [0, 0, Values];

/** order_vals['order_line'] = [Command.create(line_vals) ...] (:387). */
export function buildOrderLineCommands<Values>(
  linesVals: readonly Values[],
): CreateCommand<Values>[] {
  return linesVals.map((values) => [0, 0, values] as const);
}

export interface ImportedSaleLine {
  readonly lineId: RecordId;
  readonly productId: RecordId | null;
  /** Everything addon-sale's computeSaleLinePriceUnit reads for the line. */
  readonly priceUnitInput: SaleLinePriceUnitInput;
}

export interface ImportedSaleLineRecompute {
  readonly lineId: RecordId;
  readonly priceUnit: SaleLinePriceUnitResult;
  /** _compute_discount still runs; addon-sale has no discount port. */
  readonly recomputeDiscount: true;
}

/**
 * _import_order_ubl (:392-400): after the import, lines with a product have
 * their price unit and discount recomputed from the sale price. The price
 * unit compute is addon-sale's computeSaleLinePriceUnit; the discount compute
 * stays a sale gap.
 */
export function recomputeImportedSaleLines(
  lines: readonly ImportedSaleLine[],
): ImportedSaleLineRecompute[] {
  return lines
    .filter((line) => Boolean(line.productId))
    .map((line) => ({
      lineId: line.lineId,
      priceUnit: computeSaleLinePriceUnit(line.priceUnitInput),
      recomputeDiscount: true,
    }));
}
