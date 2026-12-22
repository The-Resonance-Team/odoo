// Pure port of the SInvoice attachment names of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel/models/account_move_send.py
//   _get_placeholder_mail_attachments_data :36-57
//   _generate_sinvoice_file_date          :59-82
// (Odoo 20 @ 67611077d3ee).
// The mail composer and the ir.attachment records stay in the caller.

export interface PlaceholderAttachment {
  readonly id: string;
  readonly name: string;
  readonly mimetype: string;
  readonly placeholder: true;
}

/**
 * _get_fields_to_detach (account_move.py:167-171): the SInvoice binaries are
 * detached rather than deleted when the invoice is reset.
 */
export function fieldsToDetach(base: readonly string[]): string[] {
  return [
    ...base,
    'l10n_vn_edi_sinvoice_file',
    'l10n_vn_edi_sinvoice_xml_file',
    'l10n_vn_edi_sinvoice_pdf_file',
  ];
}

/** _generate_sinvoice_file_date (account_move_send.py:73): the JSON file name. */
export function sinvoiceJsonFileName(invoiceName: string): string {
  return `${invoiceName.replaceAll('/', '_')}_sinvoice.json`;
}

/**
 * _get_placeholder_mail_attachments_data (account_move_send.py:40-55): the
 * PDF and XML placeholders shown before SInvoice returns the real files. The
 * name is `{company vat}-{symbol name}101.{ext}`.
 */
export function placeholderSinvoiceAttachments(input: {
  readonly vat: string | null;
  readonly symbolName: string;
}): PlaceholderAttachment[] {
  const baseName = `${input.vat}-${input.symbolName}101`;
  return [
    {
      id: 'placeholder_sinvoice.pdf',
      name: `${baseName}.pdf`,
      mimetype: 'application/pdf',
      placeholder: true,
    },
    {
      id: 'placeholder_sinvoice.xml',
      name: `${baseName}.xml`,
      mimetype: 'application/xml',
      placeholder: true,
    },
  ];
}
