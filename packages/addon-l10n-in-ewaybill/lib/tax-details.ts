// Pure port of the e-waybill tax detail aggregation.
// Sources: odoo-old/addons/l10n_in_ewaybill/models/l10n_in_ewaybill.py:595-619,
// 702-734 and odoo-old/addons/l10n_in/models/account_invoice.py:582-593
// (Odoo 20 @ 67611077d3ee).
import { extractDigits, l10nInRoundValue } from './rounding';
import { truncateCodePoints } from './text';
import type { EwaybillLine, EwaybillTaxDetails, TaxDetailMap, TaxDetailsByCode } from './types';

const GST_TYPES = ['cgst', 'sgst', 'igst'] as const;

/** The numeric value of a line code entry; boolean flags count as absent. */
function codeNumber(details: TaxDetailsByCode, code: string): number {
  const value = details[code];
  return typeof value === 'number' ? value : 0;
}

/**
 * `_get_l10n_in_tax_details_by_line_code`
 * (l10n_in/models/account_invoice.py:582-593): group the tax detail entries by
 * line code, keeping the first rate and summing company-currency and document
 * amounts. `is_reverse_charge` is set when any entry is reverse-charged.
 */
export function getTaxDetailsByLineCode(taxDetails: TaxDetailMap): TaxDetailsByCode {
  const details: Record<string, number | boolean> = {};
  for (const taxDetail of Object.values(taxDetails)) {
    if (taxDetail.tax.reverseCharge) details.is_reverse_charge = true;
    const { lineCode } = taxDetail;
    if (!(`${lineCode}_rate` in details)) details[`${lineCode}_rate`] = taxDetail.tax.amount;
    if (!(`${lineCode}_amount` in details)) details[`${lineCode}_amount`] = 0.0;
    if (!(`${lineCode}_amount_currency` in details)) details[`${lineCode}_amount_currency`] = 0.0;
    details[`${lineCode}_amount`] = codeNumber(details, `${lineCode}_amount`) + taxDetail.taxAmount;
    details[`${lineCode}_amount_currency`] =
      codeNumber(details, `${lineCode}_amount_currency`) + taxDetail.taxAmountCurrency;
  }
  return details;
}

/**
 * `_get_l10n_in_ewaybill_line_details` (l10n_in_ewaybill.py:595-619): one
 * `itemList` entry. Rates come from the line's own tax details; when no GST
 * rate is set all three GST rate keys are 0.00. `isInbound` is
 * `move.is_inbound()`, which flips the sign of the taxable amount.
 */
export function getEwaybillLineDetails(
  line: EwaybillLine,
  taxDetails: TaxDetailMap,
  isInbound: boolean,
): Record<string, unknown> {
  const sign = isInbound ? -1 : 1;
  const detailsByCode = getTaxDetailsByLineCode(taxDetails);
  const details: Record<string, unknown> = {
    productName: line.productId !== null ? truncateCodePoints(line.productName ?? '', 100) : '',
    hsnCode: extractDigits(line.hsnCode),
    productDesc: truncateCodePoints(line.name ?? '', 100),
    quantity: line.quantity,
    qtyUnit: line.uomCode ? line.uomCode.split('-')[0] : 'OTH',
    taxableAmount: l10nInRoundValue(line.balance * sign),
  };
  let hasGstRate = false;
  for (const gstType of GST_TYPES) {
    const rate = codeNumber(detailsByCode, `${gstType}_rate`);
    if (rate) {
      details[`${gstType}Rate`] = l10nInRoundValue(rate);
      hasGstRate = true;
    }
  }
  if (!hasGstRate) {
    for (const gstType of GST_TYPES) details[`${gstType}Rate`] = 0.0;
  }
  const cessRate = codeNumber(detailsByCode, 'cess_rate');
  if (cessRate) details.cessRate = l10nInRoundValue(cessRate);
  return details;
}

export interface EwaybillTaxPayloadInput {
  /** `account_move_id._l10n_in_prepare_tax_details()` */
  readonly taxDetails: EwaybillTaxDetails;
  /** `balance` of every `account.move.line` with display_type 'rounding' */
  readonly roundingBalances: readonly number[];
  /** `account_move_id.is_inbound()` */
  readonly isInbound: boolean;
  /** `account_move_id.l10n_in_gst_treatment` */
  readonly gstTreatment: string | null;
  /** `partner_ship_to_id.country_id.code` */
  readonly shipToCountryCode: string | null;
}

/**
 * `_prepare_ewaybill_tax_details_json_payload`
 * (l10n_in_ewaybill.py:702-734): item lines, tax totals and the invoice total.
 * For an overseas move delivered outside India, reverse-charge amounts (stored
 * negative) are subtracted so they add to the total invoice value.
 */
export function prepareEwaybillTaxDetailsJsonPayload(
  input: EwaybillTaxPayloadInput,
): Record<string, unknown> {
  const sign = input.isInbound ? -1 : 1;
  const detailsByCode = getTaxDetailsByLineCode(input.taxDetails.taxDetails);
  const perRecord = [...input.taxDetails.taxDetailsPerRecord.entries()].filter(
    ([line]) => line.hsnCode && line.taxIds.length,
  );
  const otherBaseValues =
    [...input.taxDetails.taxDetailsPerRecord.keys()]
      .filter((line) => !(line.hsnCode && line.taxIds.length))
      .reduce((sum, line) => sum + line.balance, 0) * sign;
  const roundingAmount = input.roundingBalances.reduce((sum, balance) => sum + balance, 0) * sign;
  let totalInvoiceValue = input.taxDetails.baseAmount + input.taxDetails.taxAmount + roundingAmount;
  if (input.gstTreatment === 'overseas' && input.shipToCountryCode !== 'IN') {
    const adjustingRcAmount =
      codeNumber(detailsByCode, 'cgst_rc_amount') +
      codeNumber(detailsByCode, 'sgst_rc_amount') +
      codeNumber(detailsByCode, 'igst_rc_amount');
    totalInvoiceValue -= adjustingRcAmount;
  }
  return {
    itemList: perRecord.map(([line, taxDetails]) =>
      getEwaybillLineDetails(line, taxDetails, input.isInbound),
    ),
    totalValue: l10nInRoundValue(input.taxDetails.baseAmount),
    cgstValue: l10nInRoundValue(codeNumber(detailsByCode, 'cgst_amount')),
    sgstValue: l10nInRoundValue(codeNumber(detailsByCode, 'sgst_amount')),
    igstValue: l10nInRoundValue(codeNumber(detailsByCode, 'igst_amount')),
    cessValue: l10nInRoundValue(codeNumber(detailsByCode, 'cess_amount')),
    cessNonAdvolValue: l10nInRoundValue(codeNumber(detailsByCode, 'cess_non_advol_amount')),
    otherValue: l10nInRoundValue(
      codeNumber(detailsByCode, 'other_amount') + roundingAmount + otherBaseValues,
    ),
    totInvValue: l10nInRoundValue(totalInvoiceValue + otherBaseValues),
  };
}
