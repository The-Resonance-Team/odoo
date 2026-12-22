// Pure port of the SInvoice invoice-file fetching of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel/models/account_move.py
//   _l10n_vn_edi_fetch_invoice_xml_file_data :173-200
//   _l10n_vn_edi_fetch_invoice_pdf_file_data :202-229
//   _l10n_vn_edi_fetch_invoice_files         :231-282
// (Odoo 20 @ 67611077d3ee).
// The access token, the SInvoiceService HTTP session and the ir.attachment
// creation stay in the caller; the functions decode and plan.

import { extractXmlFromZip, type SinvoiceXmlFile } from './zip-xml';

export interface XmlAttachment extends SinvoiceXmlFile {
  readonly resField: 'l10n_vn_edi_sinvoice_xml_file';
}

export interface PdfAttachment {
  readonly name: string;
  readonly mimetype: 'application/pdf';
  readonly raw: Uint8Array;
  readonly resField: 'l10n_vn_edi_sinvoice_pdf_file';
}

export interface FileResult<T> {
  readonly file: T | null;
  readonly error: string | null;
}

/** The UserError message of _l10n_vn_edi_fetch_invoice_files (account_move.py:240-241). */
export function fetchFilesGuard(invoiceState: string | false | null): string | null {
  return invoiceState === 'sent'
    ? null
    : 'Please send the invoice to SInvoice before fetching the tax invoice files.';
}

function accessGuard(isSent: boolean, document: 'XML' | 'PDF'): string | null {
  return isSent
    ? null
    : `In order to download the invoice's ${document} file, you must first send it to SInvoice`;
}

function decodeBase64(value: string): Uint8Array {
  return new Uint8Array(Buffer.from(value, 'base64'));
}

/**
 * _l10n_vn_edi_fetch_invoice_xml_file_data (account_move.py:173-200): the
 * invoice must be sent, the service error wins, an empty file is 'XML file
 * not yet available from Viettel.', and the ZIP is decoded and searched for
 * its XML. Odoo tags the result with the binary field's res_field.
 */
export function xmlFileFromZipResponse(input: {
  readonly isSent: boolean;
  readonly serviceError?: string | null;
  readonly zipData?: { readonly fileToBytes?: string | null } | null;
}): FileResult<XmlAttachment> {
  const guard = accessGuard(input.isSent, 'XML');
  if (guard) {
    return { file: null, error: guard };
  }
  if (input.serviceError) {
    return { file: null, error: input.serviceError };
  }
  if (!input.zipData?.fileToBytes) {
    return { file: null, error: 'XML file not yet available from Viettel.' };
  }
  const extracted = extractXmlFromZip(decodeBase64(input.zipData.fileToBytes));
  if (!extracted.file) {
    return { file: null, error: extracted.error };
  }
  return {
    file: { ...extracted.file, resField: 'l10n_vn_edi_sinvoice_xml_file' },
    error: null,
  };
}

/**
 * _l10n_vn_edi_fetch_invoice_pdf_file_data (account_move.py:202-229): the same
 * sent guard and service error, then the decoded PDF tagged with res_field.
 */
export function pdfFileFromResponse(input: {
  readonly isSent: boolean;
  readonly serviceError?: string | null;
  readonly fileData: { readonly fileName: string; readonly fileToBytes: string };
}): FileResult<PdfAttachment> {
  const guard = accessGuard(input.isSent, 'PDF');
  if (guard) {
    return { file: null, error: guard };
  }
  if (input.serviceError) {
    return { file: null, error: input.serviceError };
  }
  return {
    file: {
      name: input.fileData.fileName,
      mimetype: 'application/pdf',
      raw: decodeBase64(input.fileData.fileToBytes),
      resField: 'l10n_vn_edi_sinvoice_pdf_file',
    },
    error: null,
  };
}

export interface AttachmentData {
  readonly name: string;
  readonly raw: Uint8Array;
  readonly mimetype: string;
  readonly resModel: string;
  readonly resId: number;
  readonly resField: string;
}

export interface FetchedAttachmentsPlan {
  readonly attachments: readonly AttachmentData[];
  readonly error: { readonly errorTitle: string; readonly errors: readonly string[] } | null;
}

/**
 * _l10n_vn_edi_fetch_invoice_files (account_move.py:245-282): build one
 * attachment per file that arrived without error; any error becomes the
 * 'Error when receiving SInvoice files.' report carrying the non-empty
 * messages.
 */
export function planFetchedAttachments(input: {
  readonly xml: FileResult<XmlAttachment>;
  readonly pdf: FileResult<PdfAttachment>;
  readonly resModel: string;
  readonly resId: number;
}): FetchedAttachmentsPlan {
  const attachments: AttachmentData[] = [];
  const errors: string[] = [];
  for (const [file, error] of [
    [input.xml.file, input.xml.error],
    [input.pdf.file, input.pdf.error],
  ] as const) {
    if (error) {
      errors.push(error);
    }
    if (error || !file) {
      continue;
    }
    attachments.push({
      name: file.name,
      raw: file.raw,
      mimetype: file.mimetype,
      resModel: input.resModel,
      resId: input.resId,
      resField: file.resField,
    });
  }
  return {
    attachments,
    error: errors.length ? { errorTitle: 'Error when receiving SInvoice files.', errors } : null,
  };
}
