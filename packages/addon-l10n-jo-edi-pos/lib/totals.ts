// Pure port of the Jordan POS document and line totals.
// Source: odoo-old/addons/l10n_jo_edi_pos/models/pos_edi_ubl_21_jo.py (Odoo 20
// @ 67611077d3ee):
//   _add_document_line_gross_subtotal_and_discount_vals :133-154
//   _add_pos_order_discount_vals                        :156-162
//   _sum_tax_details                                    :330-337
//   _get_tax_total_node                                 :339-361
//   _get_tax_subtotal_node                              :363-380
//   _get_tax_category_node                              :382-394
// on top of account_edi_xml_ubl_20.py and the pkg-tax aggregation.

import type { XmlNode } from '@odoo/addon-account-edi-ubl-cii';
import {
  joGrossSubtotalAndDiscount,
  joTaxCategoryNode,
  type JoTaxGroupingKey,
} from '@odoo/addon-l10n-jo-edi';

import { joPosFormatFloat } from './ubl';
import type { JoPosTaxEntry } from './types';

export interface JoPosGrossLine {
  readonly priceUnit: number;
  readonly quantity: number;
  readonly discount: number;
  readonly rawTotalExcludedCurrency: number;
  readonly totalExcludedCurrency: number;
}

export interface JoPosGrossSubtotalResult {
  readonly grossPriceUnitCurrency: number;
  readonly grossSubtotalCurrency: number;
  readonly discountAmountCurrency: number;
}

/**
 * _add_document_line_gross_subtotal_and_discount_vals
 * (pos_edi_ubl_21_jo.py:133-154): because JoFotara has no tolerance the exact
 * gross unit price is rounded to 9 decimals first, the gross subtotal is
 * recomputed from it, and the discount is the difference with the line's
 * tax-excluded total.
 */
export function joPosGrossSubtotalAndDiscount(line: JoPosGrossLine): JoPosGrossSubtotalResult {
  return joGrossSubtotalAndDiscount({
    priceUnit: line.priceUnit,
    quantity: line.quantity,
    discount: line.discount,
    rawTotalExcludedCurrency: line.rawTotalExcludedCurrency,
    totalExcludedCurrency: line.totalExcludedCurrency,
  });
}

/**
 * _add_pos_order_discount_vals (pos_edi_ubl_21_jo.py:156-162): the document
 * discount is the sum of the absolute per-line discounts.
 */
export function joPosDiscountAmount(lines: readonly JoPosGrossLine[]): number {
  let discountAmount = 0;
  for (const line of lines) {
    discountAmount += Math.abs(joPosGrossSubtotalAndDiscount(line).discountAmountCurrency);
  }
  return discountAmount;
}

/**
 * _sum_tax_details (pos_edi_ubl_21_jo.py:330-337): sum one raw amount over the
 * aggregated tax groups, skipping ungrouped entries and, unless asked, fixed
 * taxes.
 */
export function joPosSumTaxDetails(
  entries: readonly JoPosTaxEntry[],
  includeFixed = false,
): number {
  let total = 0;
  for (const entry of entries) {
    if (!entry.groupingKey) {
      continue;
    }
    if (!includeFixed && entry.groupingKey.amountType === 'fixed') {
      continue;
    }
    total += entry.rawTaxAmountCurrency;
  }
  return total;
}

export interface JoPosTaxSubtotalInput {
  readonly groupingKey: JoTaxGroupingKey;
  readonly taxableAmountCurrency: number;
  readonly taxAmountCurrency: number;
  readonly currencyName: string;
}

/** _get_tax_subtotal_node (pos_edi_ubl_21_jo.py:363-380) for a line or a document group. */
export function joPosTaxSubtotalNode(input: JoPosTaxSubtotalInput): XmlNode {
  return {
    'cbc:TaxableAmount': {
      _text: joPosFormatFloat(input.taxableAmountCurrency),
      currencyID: input.currencyName,
    },
    'cbc:TaxAmount': {
      _text: joPosFormatFloat(input.taxAmountCurrency),
      currencyID: input.currencyName,
    },
    'cac:TaxCategory': joTaxCategoryNode(input.groupingKey),
  };
}

/** _get_tax_category_node (pos_edi_ubl_21_jo.py:382-394): the parent tax-category node, reused as-is. */
export function joPosTaxCategoryNode(groupingKey: JoTaxGroupingKey): XmlNode {
  return joTaxCategoryNode(groupingKey);
}

export interface JoPosTaxTotalInput {
  readonly role: 'line' | 'document';
  readonly isRefund: boolean;
  readonly isSales: boolean;
  readonly entries: readonly JoPosTaxEntry[];
  /** The line's raw tax-included total; required for the line role. */
  readonly baseLineRawTotalIncluded?: number;
  /** The line's raw tax-excluded total; required for the line role. */
  readonly baseLineRawTotalExcluded?: number;
  readonly currencyName: string;
}

/**
 * _get_tax_total_node (pos_edi_ubl_21_jo.py:339-361): the TaxAmount sums the
 * percent taxes only, RoundingAmount appears on lines only, and TaxSubtotal
 * appears on lines or on a sales refund. The income-taxpayer skip is
 * joPosShouldEmitTaxTotals.
 */
export function joPosTaxTotalNode(input: JoPosTaxTotalInput): XmlNode {
  const totalTaxAmount = joPosSumTaxDetails(input.entries);
  const showSubtotals = input.role === 'line' || (input.isRefund && input.isSales);
  return {
    'cbc:TaxAmount': {
      _text: joPosFormatFloat(totalTaxAmount),
      currencyID: input.currencyName,
    },
    'cbc:RoundingAmount':
      input.role === 'line'
        ? {
            _text: joPosFormatFloat(input.baseLineRawTotalIncluded ?? 0),
            currencyID: input.currencyName,
          }
        : null,
    'cac:TaxSubtotal': showSubtotals
      ? input.entries
          .filter((entry) => entry.groupingKey)
          .map((entry) =>
            joPosTaxSubtotalNode({
              groupingKey: entry.groupingKey!,
              taxableAmountCurrency:
                input.role === 'line'
                  ? (input.baseLineRawTotalExcluded ?? 0)
                  : entry.rawTotalExcludedCurrency,
              taxAmountCurrency: entry.rawTaxAmountCurrency,
              currencyName: input.currencyName,
            }),
          )
      : null,
  };
}

/**
 * _add_pos_order_tax_total_nodes and _add_pos_order_line_tax_total_nodes
 * (pos_edi_ubl_21_jo.py:263-266, 325-328): income-taxpayer documents emit no
 * TaxTotal, neither at document level nor on lines.
 */
export function joPosShouldEmitTaxTotals(isIncome: boolean): boolean {
  return !isIncome;
}
