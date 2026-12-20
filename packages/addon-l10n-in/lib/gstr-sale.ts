// GSTR-1 sale-line classification of Odoo 20's l10n_in
// (l10n_in/models/account_move_line.py:108-220).

import type { GstrLine, GstrTaxTags } from './gstr-types';
import {
  amountLimit,
  flattenHierarchy,
  isLutTax,
  isReverseChargeTax,
  tagsHave,
  transactionType,
} from './gstr-line';

/**
 * `get_sales_section` (account_move_line.py:108-220): the GSTR-1 section of one
 * sale line, from the move's GST treatment, the tax tags, reverse-charge and
 * LUT flags, the place-of-supply transaction type and the invoice amount.
 */
export function saleGstrSection(line: GstrLine, tags: GstrTaxTags): string {
  const { move } = line;
  const gstTreatment = move.gstTreatment;
  const transaction = transactionType(move);
  const lineTags = line.taxTagIds;
  const isInv = move.isInbound && !move.debitOriginId;
  const limit = amountLimit(line);

  if (tagsHave(lineTags, ['eco_9_5'], tags)) return 'sale_eco_9_5';

  if (gstTreatment !== 'overseas') {
    if (line.taxes.some((tax) => tax.taxType === 'nil_rated')) return 'sale_nil_rated';
    if (line.taxes.some((tax) => tax.taxType === 'exempt')) return 'sale_exempt';
    if (line.taxes.some((tax) => tax.taxType === 'non_gst')) return 'sale_non_gst_supplies';
  }

  if (move.registrationType === 'composition') {
    const hasGst = flattenHierarchy(line.taxes).some((tax) => tax.taxType === 'gst');
    if (gstTreatment !== 'overseas' && transaction === 'intra_state' && !hasGst) {
      return 'sale_composition_supplies';
    }
    return 'sale_out_of_scope';
  }

  if (gstTreatment === 'unregistered' || gstTreatment === 'consumer') {
    if (!isReverseChargeTax(line)) {
      const smallInterState =
        transaction === 'inter_state' &&
        tagsHave(lineTags, ['igst', 'cess'], tags) &&
        !isLutTax(line) &&
        ((isInv && move.amountTotal <= limit) ||
          (move.debitOriginId !== null && (move.debitOriginAmountTotal ?? 0) <= limit) ||
          (move.reversedEntryId !== null && (move.reversedEntryAmountTotal ?? 0) <= limit));
      if (
        (transaction === 'intra_state' && tagsHave(lineTags, ['sgst', 'cgst', 'cess'], tags)) ||
        smallInterState
      ) {
        return 'sale_b2cs';
      }
    }
  }

  if (!lineTags.length || !tagsHave(lineTags, ['sgst', 'cgst', 'igst', 'cess', 'eco_9_5'], tags)) {
    return 'sale_out_of_scope';
  }
  const hasGstTag = tagsHave(lineTags, ['sgst', 'cgst', 'igst', 'cess'], tags);

  if (isInv) {
    if (
      (gstTreatment === 'regular' ||
        gstTreatment === 'composition' ||
        gstTreatment === 'uin_holders') &&
      hasGstTag &&
      !isLutTax(line)
    ) {
      return isReverseChargeTax(line) ? 'sale_b2b_rcm' : 'sale_b2b_regular';
    }
    if (!isReverseChargeTax(line)) {
      if (
        (gstTreatment === 'unregistered' || gstTreatment === 'consumer') &&
        tagsHave(lineTags, ['igst', 'cess'], tags) &&
        !isLutTax(line) &&
        transaction === 'inter_state' &&
        move.amountTotal > limit
      ) {
        return 'sale_b2cl';
      }
      if (gstTreatment === 'overseas' && tagsHave(lineTags, ['igst', 'cess'], tags)) {
        return isLutTax(line) ? 'sale_exp_wop' : 'sale_exp_wp';
      }
      if (gstTreatment === 'special_economic_zone' && tagsHave(lineTags, ['igst', 'cess'], tags)) {
        return isLutTax(line) ? 'sale_sez_wop' : 'sale_sez_wp';
      }
      if (gstTreatment === 'deemed_export' && hasGstTag && !isLutTax(line)) {
        return 'sale_deemed_export';
      }
    }
  }

  if (!isInv) {
    if (
      (gstTreatment === 'regular' ||
        gstTreatment === 'composition' ||
        gstTreatment === 'uin_holders') &&
      hasGstTag &&
      !isLutTax(line)
    ) {
      return isReverseChargeTax(line) ? 'sale_cdnr_rcm' : 'sale_cdnr_regular';
    }
    if (!isReverseChargeTax(line)) {
      if (gstTreatment === 'special_economic_zone' && tagsHave(lineTags, ['igst', 'cess'], tags)) {
        return isLutTax(line) ? 'sale_cdnr_sez_wop' : 'sale_cdnr_sez_wp';
      }
      if (gstTreatment === 'deemed_export' && hasGstTag && !isLutTax(line)) {
        return 'sale_cdnr_deemed_export';
      }
      if (
        (gstTreatment === 'unregistered' || gstTreatment === 'consumer') &&
        tagsHave(lineTags, ['igst', 'cess'], tags) &&
        !isLutTax(line) &&
        transaction === 'inter_state' &&
        ((move.debitOriginId !== null && (move.debitOriginAmountTotal ?? 0) > limit) ||
          (move.reversedEntryId !== null && (move.reversedEntryAmountTotal ?? 0) > limit) ||
          (move.reversedEntryId === null && !move.isInbound))
      ) {
        return 'sale_cdnur_b2cl';
      }
      if (gstTreatment === 'overseas' && tagsHave(lineTags, ['igst', 'cess'], tags)) {
        return isLutTax(line) ? 'sale_cdnur_exp_wop' : 'sale_cdnur_exp_wp';
      }
    }
  }
  return 'sale_out_of_scope';
}
