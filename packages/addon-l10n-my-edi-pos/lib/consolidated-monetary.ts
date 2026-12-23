// Pure monetary and tax grouping values for PoS consolidated invoices.
// Source: odoo-old/addons/l10n_my_edi_pos/models/account_edi_xml_ubl_my.py
// The surrounding monetary total computation (tax engine) and XML
// serialization stay in the caller.

import { formatFloat } from '@odoo/addon-account-edi-ubl-cii';

/**
 * The override shared by `_add_myinvois_document_monetary_total_nodes`
 * (account_edi_xml_ubl_my.py:25-39) and
 * `_add_consolidated_invoice_monetary_total_nodes` (:372-382): no prepaid
 * payment node, and a payable amount equal to the tax-inclusive amount.
 */
export interface PosMonetaryTotalOverride {
  readonly prepaidPayment: null;
  readonly payableAmount: string | null;
}

export function posPayableAmount(input: {
  readonly taxInclusiveAmount: number;
  readonly currencyDecimalPlaces: number;
}): PosMonetaryTotalOverride {
  return {
    prepaidPayment: null,
    payableAmount: formatFloat(input.taxInclusiveAmount, input.currencyDecimalPlaces),
  };
}

export interface ConsolidatedTaxSnapshot {
  readonly taxType?: string | null;
  readonly exemptionReason?: string | null;
  readonly amount: number;
  readonly amountType: string;
}

export interface ConsolidatedTaxGroupingKey {
  readonly taxCategoryCode: string | null;
  readonly taxExemptionReason: string | null;
  readonly amount: number;
  readonly amountType: string;
}

/** `total_grouping_function` (account_edi_xml_ubl_my.py:206-207): every tax is in the total. */
export function consolidatedTotalGrouping(): true {
  return true;
}

/**
 * `tax_grouping_function` (account_edi_xml_ubl_my.py:210-224): a fixed tax is
 * left out when fixed taxes are reported as allowance charges; otherwise the
 * grouping key carries the MyInvois category (default '06' without a tax),
 * the exemption reason only for an exempt tax, and the tax amount/type.
 */
export function consolidatedTaxGrouping(input: {
  readonly tax?: ConsolidatedTaxSnapshot | null;
  readonly fixedTaxesAsAllowanceCharges: boolean;
}): ConsolidatedTaxGroupingKey | null {
  const tax = input.tax ?? null;
  if (input.fixedTaxesAsAllowanceCharges && tax && tax.amountType === 'fixed') {
    return null;
  }
  return {
    taxCategoryCode: tax ? (tax.taxType ?? null) : '06',
    taxExemptionReason: tax && tax.taxType === 'E' ? (tax.exemptionReason ?? null) : null,
    amount: tax ? tax.amount : 0.0,
    amountType: tax ? tax.amountType : 'percent',
  };
}
