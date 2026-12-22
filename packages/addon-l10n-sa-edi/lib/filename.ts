// ZATCA invoice file names.
// Source: odoo-old/addons/l10n_sa_edi/models/zatca_ubl_mixin.py
//   _export_invoice_filename :442-453
// and odoo-old/addons/l10n_sa_edi/models/account_move.py
//   _is_l10n_sa_eligibile_invoice :232-234
//   _get_report_base_filename   :246-253
//   _get_invoice_report_filename :255-258

import { riyadhFileStamp } from './datetime';
import { eligibleInvoice } from './document';

/**
 * _export_invoice_filename (zatca_ubl_mixin.py:442-453): Seller VAT, Riyadh
 * date-time, invoice number with every run outside [a-zA-Z0-9 -] replaced by
 * one dash, then the context file format extension when truthy.
 */
export function exportInvoiceFilename(input: {
  readonly sellerVat: string;
  readonly confirmationDatetime: Date;
  readonly name: string;
  /** `self.env.context.get('l10n_sa_file_format', 'xml')`; false disables the extension. */
  readonly fileFormat?: string | false;
}): string {
  const recordNumber = input.name.replace(/[^a-zA-Z0-9 -]+/g, '-');
  const base = `${input.sellerVat}_${riyadhFileStamp(input.confirmationDatetime)}_${recordNumber}`;
  const fileFormat = input.fileFormat === undefined ? 'xml' : input.fileFormat;
  return fileFormat ? `${base}.${fileFormat}` : base;
}

export interface ReportFilenameInput {
  readonly isInvoice: boolean;
  readonly confirmationDatetime: Date | string | null | undefined;
  readonly countryCode: string | null | undefined;
  readonly sellerVat: string;
  readonly name: string;
}

/**
 * _get_report_base_filename / _get_invoice_report_filename
 * (account_move.py:246-258): an eligible ZATCA invoice uses the ZATCA name,
 * with no extension for the base name and the report extension otherwise;
 * other invoices keep Odoo's own naming (null here).
 */
export function reportBaseFilename(input: ReportFilenameInput): string | null {
  if (
    !eligibleInvoice({
      isInvoice: input.isInvoice,
      confirmationDatetime: input.confirmationDatetime,
      countryCode: input.countryCode,
    })
  ) {
    return null;
  }
  return exportInvoiceFilename({
    sellerVat: input.sellerVat,
    confirmationDatetime: input.confirmationDatetime as Date,
    name: input.name,
    fileFormat: false,
  });
}

export function invoiceReportFilename(
  input: ReportFilenameInput & { readonly extension: string },
): string | null {
  if (
    !eligibleInvoice({
      isInvoice: input.isInvoice,
      confirmationDatetime: input.confirmationDatetime,
      countryCode: input.countryCode,
    })
  ) {
    return null;
  }
  return exportInvoiceFilename({
    sellerVat: input.sellerVat,
    confirmationDatetime: input.confirmationDatetime as Date,
    name: input.name,
    fileFormat: input.extension,
  });
}
