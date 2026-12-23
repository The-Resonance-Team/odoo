// Pure port of the SInvoice file fetching of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel_stock/models/stock_picking.py
//   l10n_vn_edi_fetch_files    :344-350
//   _l10n_vn_edi_fetch_files   :352-416
// (Odoo 20 @ 67611077d3ee).
// The access token, the SInvoiceService session, ZIP/XML extraction (parent
// addon behavior) and ir.attachment creation stay in the caller: it passes the
// service responses and the already extracted XML.

export interface FileResult<File> {
  readonly file: File | null;
  readonly error: string | null;
}

export interface XmlAttachment {
  readonly name: string;
  readonly mimetype: string;
  readonly raw: Uint8Array;
  readonly resField: 'l10n_vn_edi_sinvoice_xml_file_id';
}

export interface PdfAttachment {
  readonly name: string;
  readonly mimetype: 'application/pdf';
  readonly raw: Uint8Array;
  readonly resField: 'l10n_vn_edi_sinvoice_pdf_file_id';
}

/**
 * The UserError guard of _l10n_vn_edi_fetch_files (stock_picking.py:355-356):
 * files can only be fetched after the transfer note was sent.
 */
export function fetchFilesGuard(isSent: boolean): string | null {
  return isSent ? null : 'Please send the transfer note to SInvoice before fetching the files.';
}

export interface FetchFilesError {
  readonly errorTitle: string;
  readonly errors: readonly string[];
}

/**
 * _l10n_vn_edi_fetch_files (stock_picking.py:358-360): when the access token
 * cannot be obtained, the returned report has this title and one error.
 */
export function accessTokenFetchError(error: string): FetchFilesError {
  return { errorTitle: 'Cannot get access token.', errors: [error] };
}

export interface XmlExtraction {
  readonly file: {
    readonly name: string;
    readonly raw: Uint8Array;
    readonly mimetype: string;
  } | null;
  readonly error: string | null;
}

/**
 * _l10n_vn_edi_fetch_files (stock_picking.py:367-379): the ZIP response is
 * turned into the XML attachment. The service error wins; no file bytes means
 * 'XML file not yet available from Viettel.'; otherwise the extracted XML is
 * tagged with the binary field it fills.
 */
export function xmlFileFromZipResponse(input: {
  readonly zipError?: string | null;
  readonly zipData?: { readonly fileToBytes?: string | null } | null;
  readonly extraction: XmlExtraction;
}): FileResult<XmlAttachment> {
  if (input.zipError) {
    return { file: null, error: input.zipError };
  }
  if (!input.zipData?.fileToBytes) {
    return { file: null, error: 'XML file not yet available from Viettel.' };
  }
  if (!input.extraction.file) {
    return { file: null, error: input.extraction.error };
  }
  return {
    file: {
      name: input.extraction.file.name,
      mimetype: input.extraction.file.mimetype,
      raw: input.extraction.file.raw,
      resField: 'l10n_vn_edi_sinvoice_xml_file_id',
    },
    error: null,
  };
}

function decodeBase64(value: string): Uint8Array {
  return new Uint8Array(Buffer.from(value, 'base64'));
}

/**
 * _l10n_vn_edi_fetch_files (stock_picking.py:381-388): the PDF response is
 * decoded into the PDF attachment. A service error or missing bytes yields no
 * file and, in the missing-bytes case, no error either (Odoo leaves both
 * untouched).
 */
export function pdfFileFromResponse(input: {
  readonly pdfError?: string | null;
  readonly pdfFileData?: { readonly fileName: string; readonly fileToBytes: string } | null;
}): FileResult<PdfAttachment> {
  if (input.pdfError || !input.pdfFileData?.fileToBytes) {
    return { file: null, error: input.pdfError ?? null };
  }
  return {
    file: {
      name: input.pdfFileData.fileName,
      mimetype: 'application/pdf',
      raw: decodeBase64(input.pdfFileData.fileToBytes),
      resField: 'l10n_vn_edi_sinvoice_pdf_file_id',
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
  readonly error: FetchFilesError | null;
}

/**
 * _l10n_vn_edi_fetch_files (stock_picking.py:390-416): one attachment per file
 * that arrived without error, and the 'Error when receiving SInvoice files.'
 * report carrying every non-empty error. Odoo creates the attachments and
 * posts the chatter message only when the list is non-empty; that is left to
 * the caller.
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

/** l10n_vn_edi_fetch_files (stock_picking.py:347-350): the raised UserError text. */
export function publicFetchFilesError(error: FetchFilesError): string {
  return `${error.errorTitle}\n${error.errors.join('\n')}`;
}

/** The wizard chatter body (l10n_vn_edi_send_wizard.py:54-58) for file errors. */
export function transferNoteFileErrorBody(error: FetchFilesError): string {
  return `${error.errorTitle}\n${error.errors.join('\n')}`;
}
