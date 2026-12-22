// Send decisions and attachment helpers for Facturae.
//
// Source: odoo-old/addons/l10n_es_edi_facturae (Odoo 20 @ 67611077d3ee):
// models/account_move_send.py:13-88, models/account_move.py:834-844,
// 897-920, wizard/account_move_reversal.py:13-33 and
// wizard/account_move_send_wizard.py:7-17. The mailing itself, the ORM
// attachments and the wizard records stay in the caller.

import { getFacturaeFilename } from './invoice';

/** The move fields _is_es_facturae_applicable reads. */
export interface EsFacturaeApplicableInput {
  readonly hasInvoicePdfReport: boolean;
  readonly hasFacturaeXml: boolean;
  readonly invoiceType: string | null;
  readonly isInvoice: boolean;
  readonly countryCode: string | null;
  readonly hasFacturaeCertificate: boolean;
}

/**
 * _is_es_facturae_applicable (account_move_send.py:13-22): no PDF and no
 * Facturae XML yet, not a simplified invoice (F2/R5), an invoice or receipt,
 * a Spanish move and a company certificate.
 */
export function isEsFacturaeApplicable(input: EsFacturaeApplicableInput): boolean {
  return (
    !input.hasInvoicePdfReport &&
    !input.hasFacturaeXml &&
    input.invoiceType !== 'F2' &&
    input.invoiceType !== 'R5' &&
    input.isInvoice &&
    input.countryCode === 'ES' &&
    input.hasFacturaeCertificate
  );
}

/**
 * _get_default_extra_edis (account_move_send.py:36-46): Facturae is never on
 * by default just because it is applicable; it is removed unless the partner
 * opted in with invoice_edi_format 'es_facturae'. Like list.remove, only the
 * first occurrence is removed.
 */
export function defaultExtraEdis(
  extraEdis: readonly string[],
  partnerInvoiceEdiFormat: string | null | undefined,
): string[] {
  const result = [...extraEdis];
  if (result.includes('es_facturae') && partnerInvoiceEdiFormat !== 'es_facturae') {
    result.splice(result.indexOf('es_facturae'), 1);
  }
  return result;
}

/** The two places Facturae is considered requested (account_move_send.py:52, 96). */
export interface FacturaeRequestInput {
  readonly extraEdis: readonly string[];
  readonly invoiceEdiFormat: string | null | undefined;
}

/** `'es_facturae' in extra_edis or invoice_edi_format == 'es_facturae'`. */
export function esFacturaeRequested(input: FacturaeRequestInput): boolean {
  return input.extraEdis.includes('es_facturae') || input.invoiceEdiFormat === 'es_facturae';
}

/** The extra EDI checkboxes of the send wizard. */
export type ExtraEdiCheckboxes = Readonly<
  Record<string, { readonly checked: boolean } | undefined>
>;

/**
 * The send wizard hook (account_move_send_wizard.py:7-17): after sending, the
 * partner's invoice_edi_format becomes 'es_facturae' when its checkbox was
 * checked.
 */
export function shouldSetPartnerEdiFormat(
  checkboxes: ExtraEdiCheckboxes | null | undefined,
): boolean {
  return checkboxes?.es_facturae?.checked === true;
}

/** What the reversal ref reads. */
export interface ReversalRefInput {
  readonly countryCode: string | null | undefined;
  readonly reasonCode: string | null | undefined;
  readonly moveName: string;
  /** The reason's selection label, already translated by the caller. */
  readonly reasonDescription: string;
}

/**
 * _prepare_default_reversal (account_move_reversal.py:13-24): the refund's
 * ref is "Reversal of: <move>, <reason>" for a Spanish move with a reason
 * code. The _() translation is not ported: pass the translated description.
 */
export function getReversalRef(input: ReversalRefInput): string | null {
  if (input.countryCode !== 'ES' || !input.reasonCode) return null;
  return `Reversal of: ${input.moveName}, ${input.reasonDescription}`;
}

/**
 * reverse_moves (account_move_reversal.py:26-33): the new moves that get the
 * wizard's reason code are the Spanish ones.
 */
export function isSpanishMove(countryCode: string | null | undefined): boolean {
  return countryCode === 'ES';
}

/** A download action for the Facturae attachments. */
export interface FacturaeDownloadAction {
  readonly type: 'ir.actions.act_url';
  readonly url: string;
  readonly target: 'download';
}

/** An invoice as the download helpers read it. */
export interface FacturaeInvoiceRef {
  readonly id: number;
  readonly hasFacturaeXml: boolean;
}

/**
 * action_invoice_download_facturae (account_move.py:834-844): the download
 * action for the invoices that already have a Facturae attachment, or null
 * when none has (Odoo returns False).
 */
export function downloadFacturaeAction(
  invoices: readonly FacturaeInvoiceRef[],
): FacturaeDownloadAction | null {
  const withXml = invoices.filter((invoice) => invoice.hasFacturaeXml);
  if (!withXml.length) return null;
  return {
    type: 'ir.actions.act_url',
    url: `/account/download_invoice_documents/${withXml.map((invoice) => invoice.id).join(',')}/facturae`,
    target: 'download',
  };
}

/** One extra print item of the invoice report. */
export interface FacturaePrintItem extends FacturaeDownloadAction {
  readonly key: 'download_xml_facturae';
  readonly description: 'Factura-e XML';
}

/**
 * get_extra_print_items (account_move.py:909-920): the Factura-e XML download
 * item, only when a Facturae attachment exists.
 */
export function facturaePrintItem(
  invoices: readonly FacturaeInvoiceRef[],
): FacturaePrintItem | null {
  const action = downloadFacturaeAction(invoices);
  if (!action) return null;
  return { key: 'download_xml_facturae', description: 'Factura-e XML', ...action };
}

/** One legal document entry. */
export interface FacturaeLegalDocument {
  readonly filename: string;
  readonly filetype: 'xml';
  readonly content: string;
}

/**
 * _get_invoice_legal_documents (account_move.py:897-907): for the 'facturae'
 * filetype the stored attachment is the legal document. With no attachment
 * Odoo falls back to super(), which returns nothing for this filetype; the
 * port returns [] then and null for any other filetype (call super there).
 */
export function facturaeLegalDocument(
  filetype: string,
  attachment: { readonly name: string; readonly raw: string } | null,
): FacturaeLegalDocument[] | null {
  if (filetype !== 'facturae') return null;
  if (!attachment) return [];
  return [{ filename: attachment.name, filetype: 'xml', content: attachment.raw }];
}

/** A placeholder attachment of the send wizard. */
export interface FacturaePlaceholderAttachment {
  readonly id: string;
  readonly name: string;
  readonly mimetype: 'application/xml';
  readonly placeholder: true;
}

/**
 * _get_placeholder_mail_attachments_data (account_move_send.py:68-88): the
 * placeholder shown for the signed Facturae file, using the same file name as
 * the real attachment. The caller decides whether Facturae was requested and
 * is applicable.
 */
export function placeholderMailAttachment(moveName: string): FacturaePlaceholderAttachment {
  const filename = getFacturaeFilename(moveName);
  return {
    id: `placeholder_${filename}`,
    name: filename,
    mimetype: 'application/xml',
    placeholder: true,
  };
}
