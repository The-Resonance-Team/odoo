// _compute_amount (odoo-old/addons/purchase/models/purchase_order_line.py:152-165)
// and _compute_price_subtotal_to_invoice (:241-244).
//
// line._prepare_base_line_for_taxes_computation (:167-186) is the caller's:
// the input is already a pkg-tax base line. The monetary amounts are pkg-tax's
// computeBaseLinesTaxDetails, not a new computation. The non_deductible_tax
// field is a gap (pkg-tax does not expose the tax non-deductible amount).

import { computeBaseLinesTaxDetails } from '@odoo/pkg-tax';

import type { BaseLineInput, CompanyInput } from '@odoo/pkg-tax';

export interface PurchaseLineAmounts {
  readonly priceSubtotal: number;
  readonly priceTotal: number;
  readonly priceTax: number;
}

/** _compute_amount: the rounded document-currency totals of one base line. */
export function computePurchaseLineAmount(
  baseLine: BaseLineInput,
  company: CompanyInput,
): PurchaseLineAmounts {
  const [line] = computeBaseLinesTaxDetails([baseLine], company);
  const priceSubtotal = line.taxDetails.totalExcludedCurrency;
  const priceTotal = line.taxDetails.totalIncludedCurrency;
  return { priceSubtotal, priceTotal, priceTax: priceTotal - priceSubtotal };
}

/** _compute_price_subtotal_to_invoice: the invoiced share of the line subtotal. */
export function computePurchaseLinePriceSubtotalToInvoice(
  priceSubtotal: number,
  productQty: number,
  qtyToInvoice: number,
): number {
  return productQty ? (priceSubtotal / productQty) * qtyToInvoice : 0;
}
