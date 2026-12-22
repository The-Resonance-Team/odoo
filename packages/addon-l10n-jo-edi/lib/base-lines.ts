// Pure port of the Jordan base-line helpers.
// Source: odoo-old/addons/l10n_jo_edi/models/account_edi_xml_ubl_21_jo.py
// (Odoo 20 @ 67611077d3ee):
//   _add_base_lines_edi_ids                              :44-73
//   _add_document_line_gross_subtotal_and_discount_vals   :381-402
//
// Base lines are plain values: the caller computes their tax details first
// (pkg-tax or the account tax engine), exactly like Odoo's
// _add_invoice_base_lines_vals does.

import { isDocumentAllowanceCharge } from '@odoo/addon-account-edi-ubl-cii';
import { floatCompare } from '@odoo/pkg-currency/float-round';

import { JO_CURRENCY } from './precision';
import type { JoBaseLineRef, JoDecimalPrecisions } from './types';

/**
 * _add_base_lines_edi_ids (account_edi_xml_ubl_21_jo.py:44-73): a refund line
 * reuses the EDI id of a reversed invoice line with the same product, price
 * unit and discount and a quantity no larger, picking the smallest matching
 * invoice quantity; without a match it gets an id after the invoice's last
 * one. Document allowance-charge lines are skipped. The returned map is
 * 1-based refund line index to EDI id.
 */
export function joBaseLinesEdiIds(input: {
  readonly invoiceBaseLines: readonly JoBaseLineRef[];
  readonly refundBaseLines: readonly JoBaseLineRef[];
  readonly precisions: JoDecimalPrecisions;
}): Record<number, number> {
  const invoiceEdiIdXBaseLine = new Map<number, JoBaseLineRef>();
  input.invoiceBaseLines.forEach((baseLine, index) => {
    invoiceEdiIdXBaseLine.set(index + 1, baseLine);
  });
  let overflowEdiId = invoiceEdiIdXBaseLine.size + 1;
  const ediIds: Record<number, number> = {};
  const refundBaseLines = input.refundBaseLines.filter((line) => !isDocumentAllowanceCharge(line));
  refundBaseLines.forEach((refundBaseLine, index) => {
    const lineIdx = index + 1;
    const matchingEdiIds = [...invoiceEdiIdXBaseLine.entries()]
      .filter(
        ([, baseLine]) =>
          baseLine.productId === refundBaseLine.productId &&
          floatCompare(baseLine.priceUnit, refundBaseLine.priceUnit, {
            precisionDigits: input.precisions.productPrice,
          }) === 0 &&
          floatCompare(baseLine.discount, refundBaseLine.discount, {
            precisionDigits: input.precisions.discount,
          }) === 0 &&
          floatCompare(baseLine.quantity, refundBaseLine.quantity, {
            precisionDigits: input.precisions.productUnit,
          }) >= 0,
      )
      .map(([lineId]) => lineId);
    if (matchingEdiIds.length) {
      const ediId = matchingEdiIds.reduce((smallest, lineId) =>
        invoiceEdiIdXBaseLine.get(lineId)!.quantity < invoiceEdiIdXBaseLine.get(smallest)!.quantity
          ? lineId
          : smallest,
      );
      ediIds[lineIdx] = ediId;
      invoiceEdiIdXBaseLine.delete(ediId);
    } else {
      ediIds[lineIdx] = overflowEdiId;
      overflowEdiId += 1;
    }
  });
  return ediIds;
}

export interface JoGrossSubtotalResult {
  readonly grossPriceUnitCurrency: number;
  readonly grossSubtotalCurrency: number;
  readonly discountAmountCurrency: number;
}

/**
 * _add_document_line_gross_subtotal_and_discount_vals
 * (account_edi_xml_ubl_21_jo.py:381-402): because of JoFotara's precision
 * requirements the gross unit price is rounded to 9 decimals first, the gross
 * subtotal is recomputed from it, and the discount is the difference with the
 * line's tax-excluded total.
 */
export function joGrossSubtotalAndDiscount(input: {
  readonly priceUnit: number;
  readonly quantity: number;
  readonly discount: number;
  readonly rawTotalExcludedCurrency: number;
  readonly totalExcludedCurrency: number;
}): JoGrossSubtotalResult {
  const discountFactor = 1 - input.discount / 100.0;
  let grossSubtotalCurrency: number;
  if (discountFactor !== 0.0) {
    grossSubtotalCurrency = JO_CURRENCY.round(input.rawTotalExcludedCurrency / discountFactor);
  } else {
    grossSubtotalCurrency = JO_CURRENCY.round(input.priceUnit * input.quantity);
  }
  const grossPriceUnitCurrency = input.quantity
    ? JO_CURRENCY.round(grossSubtotalCurrency / input.quantity)
    : 0.0;
  grossSubtotalCurrency = JO_CURRENCY.round(grossPriceUnitCurrency * input.quantity);
  return {
    grossPriceUnitCurrency,
    grossSubtotalCurrency,
    discountAmountCurrency: grossSubtotalCurrency - input.totalExcludedCurrency,
  };
}
