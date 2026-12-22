// Pure ZATCA monetary-total arithmetic.
// Source: odoo-old/addons/l10n_sa_edi/models/account_edi_xml_ubl_21_zatca.py
//   _add_invoice_monetary_total_nodes :125-160

import { formatFloat } from '@odoo/addon-account-edi-ubl-cii';

import type { AggregatedTaxDetail } from './prepayment';

/**
 * Prepaid amount (account_edi_xml_ubl_21_zatca.py:133-147): the sum of the
 * base and tax amounts of every truthy grouping key over all prepayment
 * moves. Withholding groups (null key) are skipped.
 */
export function prepaidAmount(aggregatedTaxDetails: readonly AggregatedTaxDetail[]): number {
  let amount = 0;
  for (const detail of aggregatedTaxDetails) {
    if (detail.groupingKey) {
      amount += detail.baseAmountCurrency + detail.taxAmountCurrency;
    }
  }
  return amount;
}

/**
 * Payable amount (account_edi_xml_ubl_21_zatca.py:154-157): tax-inclusive
 * total minus what was prepaid, plus the cash-rounding base amount.
 */
export function payableAmount(input: {
  readonly taxInclusiveAmountCurrency: number;
  readonly prepaid: number;
  readonly cashRoundingBaseAmountCurrency: number;
}): number {
  return input.taxInclusiveAmountCurrency - input.prepaid + input.cashRoundingBaseAmountCurrency;
}

/**
 * AllowanceTotalAmount (account_edi_xml_ubl_21_zatca.py:149-152): always
 * present, even when 0.0.
 */
export function allowanceTotalAmount(
  totalAllowanceCurrency: number,
  currencyDp: number,
): string | null {
  return formatFloat(totalAllowanceCurrency, currencyDp);
}
