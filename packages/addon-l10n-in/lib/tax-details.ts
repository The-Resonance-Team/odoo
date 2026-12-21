// GST tax-line codes of Odoo 20's l10n_in
// (l10n_in/models/account_tax.py:35-55 and account_invoice.py:503-594).

import type { GstTreatment } from './gst';
import { floatIsZero } from './rounding';
import type { GstTaxType } from './hsn-summary';

/** The four GST tag ids the tax type mapping reads (account_tax.py:36-55). */
export interface GstTagIds {
  readonly igst: number;
  readonly cgst: number;
  readonly sgst: number;
  readonly cess: number;
  readonly stateCess?: number;
}

/**
 * `_compute_l10n_in_gst_tax_type` (account_tax.py:35-55): the first GST tag
 * found on the invoice repartition lines, in Odoo's igst, cgst, sgst, cess
 * order.
 */
export function gstTaxType(tags: GstTagIds, tagIds: readonly number[]): GstTaxType | null {
  const mapping: readonly (readonly [GstTaxType, number])[] = [
    ['igst', tags.igst],
    ['cgst', tags.cgst],
    ['sgst', tags.sgst],
    ['cess', tags.cess],
  ];
  for (const [code, tagId] of mapping) {
    if (tagIds.includes(tagId)) return code;
  }
  return null;
}

/**
 * The `line_code` of `_l10n_in_prepare_tax_details`'s grouping key
 * (account_invoice.py:504-547): a zero amount stays 'other'; a cess or state
 * cess tag picks the cess line (non-ad-valorem when the amount is not a
 * percentage); otherwise every matching GST tag reassigns the code in Odoo's
 * cgst, sgst, igst order (no break, so the last match wins), with an `_rc`
 * suffix for reverse charge.
 */
export function gstLineCode(input: {
  readonly taxAmountCurrency: number;
  readonly currencyRounding: number;
  readonly tagIds: readonly number[];
  readonly tags: GstTagIds;
  readonly amountType: string;
  readonly reverseCharge: boolean;
}): string {
  let lineCode = 'other';
  if (!floatIsZero(input.taxAmountCurrency, input.currencyRounding)) {
    if (input.tagIds.includes(input.tags.cess)) {
      lineCode = input.amountType !== 'percent' ? 'cess_non_advol' : 'cess';
    } else if (input.tags.stateCess !== undefined && input.tagIds.includes(input.tags.stateCess)) {
      lineCode = input.amountType !== 'percent' ? 'state_cess_non_advol' : 'state_cess';
    } else {
      for (const gst of ['cgst', 'sgst', 'igst'] as const) {
        if (input.tagIds.includes(input.tags[gst])) {
          lineCode = input.reverseCharge ? `${gst}_rc` : gst;
        }
      }
    }
  }
  return lineCode;
}

/**
 * `is_reverse_charge` override of the grouping key
 * (account_invoice.py:504-521): for overseas/SEZ moves Odoo clears the reverse
 * charge when every tax repartition line carries the IGST tag. `all([])` is
 * true, so an empty repartition list also clears it. Returns the effective flag.
 */
export function gstReverseChargeForTax(input: {
  readonly gstTreatment: GstTreatment | null;
  readonly isReverseCharge: boolean;
  readonly igstTagId: number;
  /** Tag ids of each invoice repartition line with repartition_type 'tax'. */
  readonly taxRepartitionTagIds: readonly (readonly number[])[];
}): boolean {
  if (input.gstTreatment !== 'overseas' && input.gstTreatment !== 'special_economic_zone') {
    return input.isReverseCharge;
  }
  return input.taxRepartitionTagIds.every((tagIds) => tagIds.includes(input.igstTagId))
    ? false
    : input.isReverseCharge;
}

/** One entry of `_get_l10n_in_tax_details_by_line_code`'s input (account_invoice.py:581-594). */
export interface GstTaxDetail {
  readonly lineCode: string;
  readonly taxAmount: number;
  readonly taxAmountCurrency: number;
  readonly tax: {
    readonly amount: number;
    readonly reverseCharge: boolean;
  };
}

/**
 * `_get_l10n_in_tax_details_by_line_code` (account_invoice.py:581-594):
 * collapses the per-repartition tax details into `<code>_rate`,
 * `<code>_amount` and `<code>_amount_currency` entries plus
 * `is_reverse_charge`, keeping the first rate and adding the amounts.
 */
export function gstTaxDetailsByLineCode(
  taxDetails: Iterable<GstTaxDetail>,
): Record<string, number | boolean> {
  const result: Record<string, number | boolean> = {};
  const amount = (key: string): number => (result[key] as number | undefined) ?? 0.0;
  for (const detail of taxDetails) {
    if (detail.tax.reverseCharge) result.is_reverse_charge = true;
    const rateKey = `${detail.lineCode}_rate`;
    const amountKey = `${detail.lineCode}_amount`;
    const currencyKey = `${detail.lineCode}_amount_currency`;
    if (!(rateKey in result)) result[rateKey] = detail.tax.amount;
    if (!(amountKey in result)) result[amountKey] = 0.0;
    if (!(currencyKey in result)) result[currencyKey] = 0.0;
    result[amountKey] = amount(amountKey) + detail.taxAmount;
    result[currencyKey] = amount(currencyKey) + detail.taxAmountCurrency;
  }
  return result;
}
