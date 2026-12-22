import { describe, expect, test } from 'bun:test';

import {
  codeOfTaxError,
  fetchFilesGuard,
  pdfFileFromResponse,
  planFetchedAttachments,
  taxCodeFetchError,
  xmlFileFromZipResponse,
} from '../index';
import { buildZip } from './zip-fixtures';

// Ported from odoo-old/addons/l10n_vn_edi_viettel/models/account_move.py
// (_l10n_vn_edi_fetch_invoice_* :173-282, l10n_vn_edi_fetch_files_with_tax_code
// :641-664), Odoo 20 @ 67611077d3ee, with test_edi.py's unzip and empty-file
// vectors.

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function base64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64');
}

function xmlZip(xml = '<invoice>test xml content</invoice>'): string {
  return base64(buildZip([{ name: 'sinvoice.xml', data: encoder.encode(xml) }]));
}

describe('fetchFilesGuard (account_move.py:240-241)', () => {
  test('only a sent invoice may fetch files', () => {
    expect(fetchFilesGuard('sent')).toBeNull();
    expect(fetchFilesGuard('ready_to_send')).toBe(
      'Please send the invoice to SInvoice before fetching the tax invoice files.',
    );
    expect(fetchFilesGuard(false)).toBe(
      'Please send the invoice to SInvoice before fetching the tax invoice files.',
    );
  });
});

describe('xmlFileFromZipResponse (account_move.py:173-200)', () => {
  test('an unsent invoice cannot download', () => {
    expect(xmlFileFromZipResponse({ isSent: false }).error).toBe(
      "In order to download the invoice's XML file, you must first send it to SInvoice",
    );
  });

  test('a service error is returned as is', () => {
    expect(
      xmlFileFromZipResponse({
        isSent: true,
        serviceError: 'timeout',
        zipData: { fileToBytes: xmlZip() },
      }).error,
    ).toBe('timeout');
  });

  test('an empty file is not yet available', () => {
    expect(xmlFileFromZipResponse({ isSent: true, zipData: { fileToBytes: '' } }).error).toBe(
      'XML file not yet available from Viettel.',
    );
    expect(xmlFileFromZipResponse({ isSent: true, zipData: null }).error).toBe(
      'XML file not yet available from Viettel.',
    );
  });

  test('a ZIP response is decoded and tagged with res_field (test_unzip_single_zip_response)', () => {
    const result = xmlFileFromZipResponse({ isSent: true, zipData: { fileToBytes: xmlZip() } });
    expect(result.error).toBeNull();
    expect(result.file).toMatchObject({
      name: 'sinvoice.xml',
      mimetype: 'application/xml',
      resField: 'l10n_vn_edi_sinvoice_xml_file',
    });
    expect(decoder.decode(result.file?.raw)).toBe('<invoice>test xml content</invoice>');
  });

  test('an invalid ZIP keeps the extraction error (test_non_zip_sinvoice_file_is_an_error)', () => {
    const result = xmlFileFromZipResponse({
      isSent: true,
      zipData: { fileToBytes: base64(encoder.encode('<html>Service unavailable</html>')) },
    });
    expect(result.file).toBeNull();
    expect(result.error).toBe(
      'The file received from SInvoice is not a valid ZIP archive. Please try again later.',
    );
  });
});

describe('pdfFileFromResponse (account_move.py:202-229)', () => {
  test('an unsent invoice cannot download', () => {
    expect(
      pdfFileFromResponse({ isSent: false, fileData: { fileName: 'a.pdf', fileToBytes: 'cGRm' } })
        .error,
    ).toBe("In order to download the invoice's PDF file, you must first send it to SInvoice");
  });

  test('the PDF is decoded and tagged', () => {
    const result = pdfFileFromResponse({
      isSent: true,
      fileData: { fileName: 'sinvoice.pdf', fileToBytes: base64(encoder.encode('pdf file')) },
    });
    expect(result.error).toBeNull();
    expect(result.file?.name).toBe('sinvoice.pdf');
    expect(result.file?.mimetype).toBe('application/pdf');
    expect(result.file?.resField).toBe('l10n_vn_edi_sinvoice_pdf_file');
    expect(decoder.decode(result.file?.raw)).toBe('pdf file');
  });

  test('a service error is returned as is', () => {
    expect(
      pdfFileFromResponse({
        isSent: true,
        serviceError: 'SInvoice returned an empty file for this invoice. Please try again later.',
        fileData: { fileName: 'a.pdf', fileToBytes: 'cGRm' },
      }).error,
    ).toBe('SInvoice returned an empty file for this invoice. Please try again later.');
  });
});

describe('planFetchedAttachments (account_move.py:245-282)', () => {
  const xml = {
    name: 'sinvoice.xml',
    raw: encoder.encode('<a/>'),
    mimetype: 'application/xml' as const,
    resField: 'l10n_vn_edi_sinvoice_xml_file' as const,
  };
  const pdf = {
    name: 'sinvoice.pdf',
    raw: encoder.encode('pdf'),
    mimetype: 'application/pdf' as const,
    resField: 'l10n_vn_edi_sinvoice_pdf_file' as const,
  };

  test('both files become attachments', () => {
    const plan = planFetchedAttachments({
      xml: { file: xml, error: null },
      pdf: { file: pdf, error: null },
      resModel: 'account.move',
      resId: 42,
    });
    expect(plan.error).toBeNull();
    expect(plan.attachments).toEqual([
      {
        name: 'sinvoice.xml',
        raw: xml.raw,
        mimetype: 'application/xml',
        resModel: 'account.move',
        resId: 42,
        resField: 'l10n_vn_edi_sinvoice_xml_file',
      },
      {
        name: 'sinvoice.pdf',
        raw: pdf.raw,
        mimetype: 'application/pdf',
        resModel: 'account.move',
        resId: 42,
        resField: 'l10n_vn_edi_sinvoice_pdf_file',
      },
    ]);
  });

  test('an errored file is skipped and reported', () => {
    const plan = planFetchedAttachments({
      xml: { file: null, error: 'bad xml' },
      pdf: { file: pdf, error: null },
      resModel: 'account.move',
      resId: 1,
    });
    expect(plan.attachments).toHaveLength(1);
    expect(plan.error).toEqual({
      errorTitle: 'Error when receiving SInvoice files.',
      errors: ['bad xml'],
    });
  });

  test('two errors are both reported (test_empty_sinvoice_file_is_an_error)', () => {
    const plan = planFetchedAttachments({
      xml: { file: null, error: 'xml missing' },
      pdf: { file: null, error: 'pdf missing' },
      resModel: 'account.move',
      resId: 1,
    });
    expect(plan.attachments).toEqual([]);
    expect(plan.error?.errors).toEqual(['xml missing', 'pdf missing']);
  });
});

describe('tax code guards (account_move.py:641-664)', () => {
  test('only C symbols can fetch a tax code', () => {
    expect(taxCodeFetchError('C24TUT01')).toBeNull();
    expect(taxCodeFetchError('K24TUT01')).toBe(
      "This invoice uses a symbol without the tax authority's code. There is no code to be fetched.",
    );
    expect(taxCodeFetchError(null)).toBe(
      "This invoice uses a symbol without the tax authority's code. There is no code to be fetched.",
    );
  });

  test('the tax code must exist on SInvoice side', () => {
    expect(codeOfTaxError('1234567890')).toBeNull();
    expect(codeOfTaxError('')).toBe(
      'The Code Of Tax is not available for this invoice. Please make sure it has been processed on SInvoice side.',
    );
    expect(codeOfTaxError(null)).toBe(
      'The Code Of Tax is not available for this invoice. Please make sure it has been processed on SInvoice side.',
    );
  });
});
