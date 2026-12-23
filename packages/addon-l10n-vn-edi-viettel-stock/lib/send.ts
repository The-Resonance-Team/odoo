// Pure port of the SInvoice transfer-note sending decisions of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel_stock/models/stock_picking.py
//   _l10n_vn_edi_send_transfer_note :310-342
// (Odoo 20 @ 67611077d3ee).
// The company lock, access token, SInvoiceService session, cr.commit() and the
// ORM write stay in the caller; the functions decide what to send and what to
// store afterwards.

export interface InvoiceLookup<InvoiceData> {
  /** SInvoice's lookup result; Odoo reads its first element. */
  readonly result?: readonly InvoiceData[];
}

/**
 * The invoice-data selection of _l10n_vn_edi_send_transfer_note
 * (stock_picking.py:320-324): an existing transaction id is looked up and its
 * first result reused. Odoo would raise IndexError on an empty result list;
 * the port treats it like no result, as the parent SInvoice port does.
 */
export function lookupInvoiceData<InvoiceData>(
  lookup: InvoiceLookup<InvoiceData> | null | undefined,
): InvoiceData | null {
  return lookup?.result?.[0] ?? null;
}

export type TransferNoteSendPlan<InvoiceData> =
  | { readonly action: 'reuse'; readonly invoiceData: InvoiceData }
  | { readonly action: 'create'; readonly transactionId: string };

/**
 * The create-or-reuse decision of _l10n_vn_edi_send_transfer_note
 * (stock_picking.py:320-330): when the transaction id still resolves to an
 * invoice, it is reused; otherwise a new invoice is created and the JSON
 * transaction uuid becomes the stored transaction id.
 */
export function planTransferNoteSend<InvoiceData>(input: {
  readonly transactionId: string | null;
  readonly lookup: InvoiceLookup<InvoiceData> | null;
  readonly jsonTransactionUuid: string;
}): TransferNoteSendPlan<InvoiceData> {
  if (input.transactionId) {
    const invoiceData = lookupInvoiceData(input.lookup);
    if (invoiceData) {
      return { action: 'reuse', invoiceData };
    }
  }
  return { action: 'create', transactionId: input.jsonTransactionUuid };
}

/**
 * The error mapping of _l10n_vn_edi_send_transfer_note
 * (stock_picking.py:331-334): SInvoice's generic bad-request code is replaced
 * by an actionable message about the template fields; any other error is
 * returned unchanged.
 */
export function transferNoteErrorMessage(errorMessage: string): string {
  if (errorMessage.includes('BAD_REQUEST_STRING_VALUE_INFO_UPDATE_REQUIRED')) {
    return 'Some required template fields are missing or have invalid values. Please check the required template fields and try again.';
  }
  return errorMessage;
}

export interface SentTransferNoteValues {
  readonly reservationCode: string | null;
  readonly invoiceNumber: string | null;
  readonly isSent: true;
}

/**
 * The write after a successful create of _l10n_vn_edi_send_transfer_note
 * (stock_picking.py:336-340): the secret code and invoice number returned by
 * SInvoice mark the transfer note sent. Odoo writes None to a Char as false;
 * the port keeps null for the caller to store.
 */
export function sentTransferNoteValues(invoiceData: {
  readonly reservationCode?: string | null;
  readonly invoiceNo?: string | null;
}): SentTransferNoteValues {
  return {
    reservationCode: invoiceData.reservationCode ?? null,
    invoiceNumber: invoiceData.invoiceNo ?? null,
    isSent: true,
  };
}
