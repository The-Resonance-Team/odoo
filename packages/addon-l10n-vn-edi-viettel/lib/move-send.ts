// Pure port of the SInvoice send-and-print decisions of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel/models/account_move_send.py
//   _is_vn_edi_applicable                     :12-13
//   _get_all_extra_edis                      :15-20
//   _generate_sinvoice_file_date            :59-82
//   _call_web_service_before_invoice_pdf_render :89-118
//   _call_web_service_after_invoice_pdf_render  :120-144
// (Odoo 20 @ 67611077d3ee).
// The mail composer, the API session and the ORM writes stay in the caller.

export interface ExtraEdiDefinition {
  readonly label: string;
  readonly isApplicable: boolean;
}

/**
 * _is_vn_edi_applicable (account_move_send.py:12-13): the SInvoice option is
 * offered for a ready-to-send invoice whose company (or parent) has credentials.
 */
export function isVnEdiApplicable(input: {
  readonly invoiceState: string | false | null;
  readonly hasCredentials: boolean;
}): boolean {
  return input.invoiceState === 'ready_to_send' && input.hasCredentials;
}

/** _get_all_extra_edis (account_move_send.py:15-20): the 'vn_sinvoice_send' extra EDI. */
export function extraEdiDefinition(applicable: boolean): ExtraEdiDefinition {
  return { label: 'Send to SInvoice', isApplicable: applicable };
}

/** _generate_sinvoice_file_date (account_move_send.py:64-67): whether the file is needed. */
export function needsSinvoiceFile(input: {
  readonly invoiceEdiFormat: string | null;
  readonly hasCredentials: boolean;
  readonly extraEdis: readonly string[];
}): boolean {
  return (
    (input.invoiceEdiFormat === 'vn_sinvoice' && input.hasCredentials) ||
    input.extraEdis.includes('vn_sinvoice_send')
  );
}

export type SinvoiceFileDecision =
  | { readonly kind: 'none' }
  | { readonly kind: 'error'; readonly errors: readonly string[] }
  | { readonly kind: 'generate' };

/**
 * _generate_sinvoice_file_date (account_move_send.py:69-82): an existing
 * stored file is kept; configuration errors replace generation with the
 * 'Error when generating SInvoice file.' report; otherwise the JSON is built.
 */
export function sinvoiceFileDecision(input: {
  readonly needFile: boolean;
  readonly hasExistingFile: boolean;
  readonly configurationErrors: readonly string[];
}): SinvoiceFileDecision {
  if (!input.needFile || input.hasExistingFile) {
    return { kind: 'none' };
  }
  if (input.configurationErrors.length) {
    return { kind: 'error', errors: input.configurationErrors };
  }
  return { kind: 'generate' };
}

export type SinvoiceSendPlan =
  | { readonly kind: 'none' }
  | { readonly kind: 'error'; readonly errors: readonly string[] }
  | { readonly kind: 'regenerate' }
  | { readonly kind: 'send'; readonly jsonData: unknown };

/**
 * _call_web_service_before_invoice_pdf_render (account_move_send.py:89-118):
 * for the send extra EDI, validate first, then send the attachment JSON, the
 * stored file JSON, or regenerate it when neither is available. A truthy JSON
 * is sent; errors from the send become the report.
 */
export function planSinvoiceSend(input: {
  readonly wantsSend: boolean;
  readonly configurationErrors: readonly string[];
  readonly attachmentJson?: unknown;
  readonly fileJson?: unknown;
}): SinvoiceSendPlan {
  if (!input.wantsSend) {
    return { kind: 'none' };
  }
  if (input.configurationErrors.length) {
    return { kind: 'error', errors: input.configurationErrors };
  }
  // Presence, not truthiness, decides the source: a stored empty JSON is
  // still the stored one and is not regenerated.
  let jsonData: unknown;
  if (input.attachmentJson !== undefined) {
    jsonData = input.attachmentJson;
  } else if (input.fileJson !== undefined) {
    jsonData = input.fileJson;
  } else {
    return { kind: 'regenerate' };
  }
  return jsonData ? { kind: 'send', jsonData } : { kind: 'none' };
}

/**
 * _call_web_service_after_invoice_pdf_render (account_move_send.py:120-144):
 * the JSON attachment is created when the invoice has none yet.
 */
export function shouldCreateJsonAttachment(input: {
  readonly hasExistingFile: boolean;
  readonly hasJsonAttachmentData: boolean;
}): boolean {
  return !input.hasExistingFile && input.hasJsonAttachmentData;
}

/**
 * _call_web_service_after_invoice_pdf_render (account_move_send.py:134-142):
 * only a sent invoice fetches its files, and the caller's context may skip it.
 */
export function shouldFetchSinvoiceFiles(input: {
  readonly invoiceState: string | false | null;
  readonly skipFetch: boolean;
}): boolean {
  return input.invoiceState === 'sent' && !input.skipFetch;
}
