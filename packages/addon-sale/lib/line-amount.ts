// _compute_amount (odoo-old/addons/sale/models/sale_order_line.py:1079-1089).
//
// line._prepare_base_line_for_taxes_computation (:1063-1095) is the caller's:
// the input is already a pkg-tax base line. The monetary amounts are pkg-tax's
// computeBaseLinesTaxDetails, not a new computation.

import { computeBaseLinesTaxDetails } from '@odoo/pkg-tax';

import type { BaseLineInput, CompanyInput } from '@odoo/pkg-tax';

export interface SaleLineAmounts {
  readonly priceSubtotal: number;
  readonly priceTotal: number;
  readonly priceTax: number;
}

/** _compute_amount: the rounded document-currency totals of one base line. */
export function computeSaleLineAmount(
  baseLine: BaseLineInput,
  company: CompanyInput,
): SaleLineAmounts {
  const [line] = computeBaseLinesTaxDetails([baseLine], company);
  const priceSubtotal = line.taxDetails.totalExcludedCurrency;
  const priceTotal = line.taxDetails.totalIncludedCurrency;
  return { priceSubtotal, priceTotal, priceTax: priceTotal - priceSubtotal };
}
