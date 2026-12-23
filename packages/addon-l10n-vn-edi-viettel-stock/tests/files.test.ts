import { describe, expect, test } from 'bun:test';

import {
  accessTokenFetchError,
  fetchFilesGuard,
  pdfFileFromResponse,
  planFetchedAttachments,
  publicFetchFilesError,
  transferNoteFileErrorBody,
  xmlFileFromZipResponse,
} from '../index';

// Odoo source: odoo-old/addons/l10n_vn_edi_viettel_stock/models/stock_picking.py
// (l10n_vn_edi_fetch_files :344-350, _l10n_vn_edi_fetch_files :352-416) and its
// test test_send_transfer_note_success.

const xmlExtraction = {
  file: { name: 'inv.xml', mimetype: 'application/xml', raw: new TextEncoder().encode('<xml/>') },
  error: null,
};

describe('fetchFilesGuard', () => {
  test('files are only fetched after sending', () => {
    expect(fetchFilesGuard(false)).toBe(
      'Please send the transfer note to SInvoice before fetching the files.',
    );
    expect(fetchFilesGuard(true)).toBeNull();
  });
});

describe('accessTokenFetchError', () => {
  test('Odoo report shape', () => {
    expect(accessTokenFetchError('Auth failed')).toEqual({
      errorTitle: 'Cannot get access token.',
      errors: ['Auth failed'],
    });
  });
});

describe('xmlFileFromZipResponse', () => {
  test('the ZIP service error wins', () => {
    expect(
      xmlFileFromZipResponse({
        zipError: 'Service down',
        zipData: { fileToBytes: 'AA==' },
        extraction: xmlExtraction,
      }),
    ).toEqual({ file: null, error: 'Service down' });
  });

  test('no file bytes is the Viettel-not-yet message', () => {
    expect(
      xmlFileFromZipResponse({ zipData: { fileToBytes: null }, extraction: xmlExtraction }),
    ).toEqual({ file: null, error: 'XML file not yet available from Viettel.' });
  });

  test('the extracted XML is tagged with its binary field', () => {
    const result = xmlFileFromZipResponse({
      zipData: { fileToBytes: 'AA==' },
      extraction: xmlExtraction,
    });
    expect(result.error).toBeNull();
    expect(result.file).toMatchObject({
      name: 'inv.xml',
      mimetype: 'application/xml',
      resField: 'l10n_vn_edi_sinvoice_xml_file_id',
    });
  });

  test('an extraction error is reported', () => {
    expect(
      xmlFileFromZipResponse({
        zipData: { fileToBytes: 'AA==' },
        extraction: { file: null, error: 'not a zip' },
      }),
    ).toEqual({ file: null, error: 'not a zip' });
  });
});

describe('pdfFileFromResponse', () => {
  const fileToBytes = Buffer.from('pdf-bytes').toString('base64');

  test('the PDF is decoded and tagged', () => {
    const result = pdfFileFromResponse({
      pdfFileData: { fileName: 'inv.pdf', fileToBytes },
    });
    expect(result.error).toBeNull();
    expect(result.file?.name).toBe('inv.pdf');
    expect(result.file?.mimetype).toBe('application/pdf');
    expect(result.file?.resField).toBe('l10n_vn_edi_sinvoice_pdf_file_id');
    expect(Buffer.from(result.file!.raw).toString()).toBe('pdf-bytes');
  });

  test('a service error is kept', () => {
    expect(
      pdfFileFromResponse({
        pdfError: 'Service down',
        pdfFileData: { fileName: 'x', fileToBytes },
      }),
    ).toEqual({ file: null, error: 'Service down' });
  });

  test('missing bytes is neither a file nor an error', () => {
    expect(pdfFileFromResponse({ pdfFileData: null })).toEqual({ file: null, error: null });
  });
});

describe('planFetchedAttachments', () => {
  const pdf = pdfFileFromResponse({
    pdfFileData: { fileName: 'inv.pdf', fileToBytes: Buffer.from('pdf').toString('base64') },
  });

  test('one attachment per received file', () => {
    const plan = planFetchedAttachments({
      xml: xmlFileFromZipResponse({ zipData: { fileToBytes: 'AA==' }, extraction: xmlExtraction }),
      pdf,
      resModel: 'stock.picking',
      resId: 7,
    });
    expect(plan.error).toBeNull();
    expect(plan.attachments).toHaveLength(2);
    expect(plan.attachments[0]).toMatchObject({
      name: 'inv.xml',
      resModel: 'stock.picking',
      resId: 7,
      resField: 'l10n_vn_edi_sinvoice_xml_file_id',
    });
  });

  test('an error on one file still keeps the other attachment', () => {
    const plan = planFetchedAttachments({
      xml: { file: null, error: 'not a zip' },
      pdf,
      resModel: 'stock.picking',
      resId: 7,
    });
    expect(plan.attachments).toHaveLength(1);
    expect(plan.error).toEqual({
      errorTitle: 'Error when receiving SInvoice files.',
      errors: ['not a zip'],
    });
  });

  test('no file and no error is an empty plan', () => {
    const plan = planFetchedAttachments({
      xml: { file: null, error: null },
      pdf: { file: null, error: null },
      resModel: 'stock.picking',
      resId: 7,
    });
    expect(plan).toEqual({ attachments: [], error: null });
  });
});

describe('error text', () => {
  const error = {
    errorTitle: 'Error when receiving SInvoice files.',
    errors: ['xml error', 'pdf error'],
  };

  test('the raised and posted bodies join title and errors with newlines', () => {
    const text = 'Error when receiving SInvoice files.\nxml error\npdf error';
    expect(publicFetchFilesError(error)).toBe(text);
    expect(transferNoteFileErrorBody(error)).toBe(text);
  });
});
