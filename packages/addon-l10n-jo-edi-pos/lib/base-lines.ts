// Pure port of the Jordan POS base-line helpers.
// Source: odoo-old/addons/l10n_jo_edi_pos/models/pos_edi_ubl_21_jo.py (Odoo 20
// @ 67611077d3ee):
//   _add_base_lines_edi_ids  :67-96
//   _add_pos_order_base_lines_vals :98-131 (the Jordan-specific parts)
//
// Base lines are plain values: the caller computes their tax details first
// (pkg-tax or the account tax engine), exactly like
// _add_pos_order_base_lines_vals does.

import { isDocumentAllowanceCharge } from '@odoo/addon-account-edi-ubl-cii';
import type { JoBaseLineRef, JoDecimalPrecisions } from '@odoo/addon-l10n-jo-edi';
import { floatCompare } from '@odoo/pkg-currency/float-round';

/**
 * _add_base_lines_edi_ids (pos_edi_ubl_21_jo.py:67-96): a refund line reuses
 * the EDI id of a reversed order line with the same product, price unit and
 * discount and an invoice quantity no smaller than the refund's absolute
 * quantity, picking the smallest matching invoice quantity; without a match
 * it gets an id after the order's last one. Document allowance-charge lines of
 * the refund are skipped when numbering. The returned map is 1-based refund
 * line index to EDI id.
 */
export function joPosBaseLinesEdiIds(input: {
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
          floatCompare(baseLine.quantity, Math.abs(refundBaseLine.quantity), {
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
