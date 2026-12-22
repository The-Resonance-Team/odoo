// Pure port of the SInvoice create/send decisions of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel/models/account_move.py
//   _l10n_vn_edi_send_invoice :385-427
// (Odoo 20 @ 67611077d3ee).
// The API session, the company lock and the ORM write stay in the caller.

export interface SendInvoiceLookup {
  readonly result?: readonly Record<string, unknown>[];
}

export interface SendInvoicePlan {
  /** The transaction id the caller stores (the existing one, or the JSON's). */
  readonly transactionId: string;
  /** Odoo performs the lookup API call for an existing transaction id. */
  readonly lookup: boolean;
  /** Odoo calls create_invoice with the JSON document. */
  readonly create: boolean;
  /** The invoice already found on SInvoice, or {} when none was found. */
  readonly invoiceData: Record<string, unknown>;
}

/**
 * _l10n_vn_edi_send_invoice (account_move.py:398-416): an invoice that already
 * has a transaction id is looked up first (a timeout may have saved it on the
 * other side); without one the JSON's transactionUuid is stored. When the
 * lookup found nothing, the invoice is created.
 */
export function planInvoiceCreation(input: {
  readonly transactionId: string | null;
  readonly jsonTransactionUuid: string;
  readonly lookupResult?: SendInvoiceLookup | null;
}): SendInvoicePlan {
  const hasTransactionId = Boolean(input.transactionId);
  const invoiceData =
    hasTransactionId && input.lookupResult?.result?.[0] ? input.lookupResult.result[0] : {};
  return {
    transactionId: hasTransactionId ? input.transactionId! : input.jsonTransactionUuid,
    lookup: hasTransactionId,
    create: Object.keys(invoiceData).length === 0,
    invoiceData,
  };
}

export interface SentInvoiceValues {
  readonly l10n_vn_edi_reservation_code: string | null;
  readonly l10n_vn_edi_invoice_number: string | null;
  readonly l10n_vn_edi_invoice_state: 'sent';
}

/**
 * _l10n_vn_edi_send_invoice (account_move.py:418-422): the values written
 * after a successful creation, read from SInvoice's answer.
 */
export function sentInvoiceValues(invoiceData: Record<string, unknown>): SentInvoiceValues {
  return {
    l10n_vn_edi_reservation_code: (invoiceData.reservationCode as string | undefined) ?? null,
    l10n_vn_edi_invoice_number: (invoiceData.invoiceNo as string | undefined) ?? null,
    l10n_vn_edi_invoice_state: 'sent',
  };
}
