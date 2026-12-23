/**
 * Send-side values of a delivery note, from Odoo 20
 * `l10n_gr_edi_delivery_note/models/stock_picking.py:393-431`.
 *
 * The HTTP request, the document creation and the PDF rendering are not
 * ported; only the strings and selections those flows build are.
 */
import type { PreErrorEntry } from '@odoo/addon-l10n-gr-edi';

/**
 * Name of the delivery-slip PDF attached to the chatter.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_picking.py:399`
 * (`_l10n_gr_edi_attach_report_picking`): `mydata_<name with / replaced by
 * _>.pdf`.
 */
export function deliveryNoteAttachmentName(pickingName: string): string {
  return `mydata_${pickingName.replaceAll('/', '_')}.pdf`;
}

/**
 * Chatter message posted after a successful send.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_picking.py:407-410`
 * (`_l10n_gr_edi_attach_report_picking`), including Odoo's typo.
 */
export const DELIVERY_NOTE_SENT_MESSAGE = 'Delivery note successfuly sent to myDATA';

/**
 * Message of the UserError raised when the send failed.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_picking.py:420-423`
 * (`_l10n_gr_edi_send_delivery_note`): a fixed prefix naming the picking,
 * then the message of the latest document.
 */
export function deliveryNoteSendError(pickingName: string, documentMessage: string): string {
  return `Error when sending delivery note ${pickingName} to myDATA:\n\n${documentMessage}`;
}

/**
 * Message of the ValidationError raised before sending, or `null` when the
 * pre-send checks are clean.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_picking.py:426-431`
 * (`action_l10n_gr_edi_try_send_delivery_note`): any pre-error blocks the
 * send.
 */
export function deliveryNoteSendGuard(
  preErrors: Readonly<Record<string, PreErrorEntry>>,
): string | null {
  if (Object.keys(preErrors).length === 0) {
    return null;
  }
  return 'Please resolve all warnings before sending the Delivery Note to myDATA.';
}

/**
 * Message of the document the send error reports.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_picking.py:422`:
 * `l10n_gr_edi_document_ids.sorted('create_date', reverse=True)[0].message`.
 * The sort is stable in both Python and JavaScript, so documents sharing a
 * date keep their model order; `createDate` is an ISO string, which compares
 * chronologically. Odoo raises IndexError on an empty selection; here the
 * message is `null`.
 */
export function latestDocumentMessage(
  documents: readonly { createDate: string; message: string }[],
): string | null {
  const sorted = [...documents].sort((first, second) => {
    if (first.createDate === second.createDate) {
      return 0;
    }
    return first.createDate < second.createDate ? 1 : -1;
  });
  return sorted[0]?.message ?? null;
}
