// GSTR-2 purchase-line classification of Odoo 20's l10n_in
// (l10n_in/models/account_move_line.py:222-311).

import type { GstrLine, GstrTaxTags } from './gstr-types';
import { allTaxes, isReverseChargeTax, tagsHave, transactionType } from './gstr-line';

/**
 * `get_purchase_section` (account_move_line.py:222-311): the GSTR-2 section of
 * one purchase line, from the GST treatment, tax tags, reverse-charge flag,
 * tax scope and whether the move is a bill or a credit note.
 */
export function purchaseGstrSection(line: GstrLine, tags: GstrTaxTags): string {
  const { move } = line;
  const gstTreatment = move.gstTreatment;
  const lineTags = line.taxTagIds;
  const isBill = move.isOutbound && !move.debitOriginId;

  if (gstTreatment !== 'overseas') {
    if (line.taxes.some((tax) => tax.taxType === 'nil_rated')) return 'purchase_nil_rated';
    if (line.taxes.some((tax) => tax.taxType === 'exempt')) return 'purchase_exempt';
    if (line.taxes.some((tax) => tax.taxType === 'non_gst')) return 'purchase_non_gst_supplies';
  }

  if (
    gstTreatment === 'composition' &&
    line.taxes.length === 0 &&
    !line.taxLine &&
    transactionType(move) === 'intra_state'
  ) {
    return 'purchase_composition_supplies';
  }

  if (
    gstTreatment === 'overseas' &&
    allTaxes(line).some((tax) => tax.taxScope === 'service') &&
    tagsHave(lineTags, ['igst', 'cess'], tags)
  ) {
    return isReverseChargeTax(line) ? 'purchase_imp_services' : 'purchase_out_of_scope';
  }

  if (!lineTags.length || !tagsHave(lineTags, ['sgst', 'cgst', 'igst', 'cess'], tags)) {
    return 'purchase_out_of_scope';
  }
  const hasGstTag = tagsHave(lineTags, ['sgst', 'cgst', 'igst', 'cess'], tags);

  if (isBill) {
    if ((gstTreatment === 'regular' || gstTreatment === 'uin_holders') && hasGstTag) {
      return isReverseChargeTax(line) ? 'purchase_b2b_rcm' : 'purchase_b2b_regular';
    }
    if (
      !isReverseChargeTax(line) &&
      ((gstTreatment === 'deemed_export' && hasGstTag) ||
        (gstTreatment === 'special_economic_zone' && tagsHave(lineTags, ['igst', 'cess'], tags)))
    ) {
      return 'purchase_b2b_regular';
    }
    if (
      (gstTreatment === 'unregistered' || gstTreatment === 'consumer') &&
      hasGstTag &&
      isReverseChargeTax(line)
    ) {
      return 'purchase_b2c_rcm';
    }
    if (
      gstTreatment === 'overseas' &&
      tagsHave(lineTags, ['igst', 'cess'], tags) &&
      !isReverseChargeTax(line)
    ) {
      return 'purchase_imp_goods';
    }
  }

  if (!isBill) {
    if ((gstTreatment === 'regular' || gstTreatment === 'uin_holders') && hasGstTag) {
      return isReverseChargeTax(line) ? 'purchase_cdnr_rcm' : 'purchase_cdnr_regular';
    }
    if (
      (gstTreatment === 'unregistered' || gstTreatment === 'consumer') &&
      hasGstTag &&
      isReverseChargeTax(line)
    ) {
      return 'purchase_cdnur_rcm';
    }
    if (
      !isReverseChargeTax(line) &&
      ((gstTreatment === 'deemed_export' && hasGstTag) ||
        (gstTreatment === 'special_economic_zone' && tagsHave(lineTags, ['igst', 'cess'], tags)))
    ) {
      return 'purchase_cdnr_regular';
    }
  }
  return 'purchase_out_of_scope';
}
