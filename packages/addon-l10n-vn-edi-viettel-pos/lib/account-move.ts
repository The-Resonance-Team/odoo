// Pure port of the `account.move` extension. Source:
// odoo-old/addons/l10n_vn_edi_viettel_pos/models/account_move.py.
// Attachments, the SInvoice HTTP client and the chatter stay in the caller.

import type { SinvoiceAttachment, SinvoiceJsonValues } from './types';

/** A legal document returned to the invoice report/print flow. */
export interface LegalDocument {
  readonly filename: string;
  readonly filetype: 'pdf';
  readonly content: Uint8Array | string;
}

export interface InvoiceLegalDocumentsValues {
  /** Requested `filetype` ('pdf', 'xml', ...). */
  readonly filetype: string;
  /** `bool(self.pos_order_ids)`. */
  readonly hasPosOrders: boolean;
  /** `l10n_vn_edi_sinvoice_pdf_file_id` (`ir.attachment`); falsy when unset. */
  readonly sinvoicePdfAttachment: SinvoiceAttachment | null | undefined;
}

/**
 * `_get_invoice_legal_documents` (account_move.py:9-16): a POS invoice asked
 * for its PDF gets the stored SInvoice PDF attachment. `null` means Odoo
 * falls back to the base implementation (the port has no base to call).
 */
export function posInvoiceLegalDocuments(
  values: InvoiceLegalDocumentsValues,
): LegalDocument[] | null {
  if (values.filetype === 'pdf' && values.hasPosOrders && values.sinvoicePdfAttachment) {
    return [
      {
        filename: values.sinvoicePdfAttachment.name,
        filetype: 'pdf',
        content: values.sinvoicePdfAttachment.raw,
      },
    ];
  }
  return null;
}

export interface PosBuyerInformationValues {
  /** The payload already filled by the parent's
   * `_l10n_vn_edi_add_buyer_information`; mutated like Odoo's dict. */
  readonly jsonValues: SinvoiceJsonValues;
  /** `self.partner_id == partner_walk_in_customer` (account_move.py:22). */
  readonly partnerIsWalkInCustomer: boolean;
}

/**
 * `_l10n_vn_edi_add_buyer_information` (account_move.py:18-24): the walk-in
 * customer has no address, so its address line is removed and the buyer is
 * flagged as not wanting the invoice. The parent fills the rest.
 *
 * Odoo uses `del`, which raises `KeyError` when a key is missing; the port
 * throws an `Error` with the same key name, so the strictness is preserved.
 */
export function applyPosBuyerInformation(values: PosBuyerInformationValues): SinvoiceJsonValues {
  const { jsonValues } = values;
  if (!values.partnerIsWalkInCustomer) {
    return jsonValues;
  }
  const buyerInfo = jsonValues.buyerInfo;
  if (buyerInfo === undefined) {
    throw new Error("KeyError: 'buyerInfo'");
  }
  if (!Object.hasOwn(buyerInfo, 'buyerAddressLine')) {
    throw new Error("KeyError: 'buyerAddressLine'");
  }
  delete buyerInfo.buyerAddressLine;
  buyerInfo.buyerNotGetInvoice = 1;
  return jsonValues;
}

/**
 * `l10n_vn_edi_fetch_invoice_files` (account_move.py:26-31) delegates to
 * `l10n_vn_edi_viettel`'s `_l10n_vn_edi_fetch_invoice_files`, which raises a
 * `UserError` unless the invoice was sent
 * (l10n_vn_edi_viettel/models/account_move.py:237-238). The port returns that
 * message instead of raising; `null` means fetching may proceed.
 */
export function sinvoiceFetchFilesStateError(
  invoiceState: string | null | undefined,
): string | null {
  if (invoiceState === 'sent') {
    return null;
  }
  return 'Please send the invoice to SInvoice before fetching the tax invoice files.';
}
