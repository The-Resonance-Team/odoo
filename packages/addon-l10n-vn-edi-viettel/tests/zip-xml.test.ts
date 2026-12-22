import { describe, expect, test } from 'bun:test';

import { extractXmlFromZip, SINVOICE_MAX_FILE_SIZE } from '../index';
import { buildZip, patchCentralUncompressedSize } from './zip-fixtures';

// Ported from odoo-old/addons/l10n_vn_edi_viettel/models/sinvoice_service.py
// extract_xml_from_zip (:256-303) and the test_edi.py cases
// test_unzip_single_zip_response, test_unzip_double_zip_response,
// test_unzip_no_xml_in_zip and test_non_zip_sinvoice_file_is_an_error.

const encoder = new TextEncoder();
const decoder = new TextDecoder();

describe('extractXmlFromZip (sinvoice_service.py:256-303)', () => {
  test('single zip returns its XML entry', () => {
    const zip = buildZip([
      { name: 'sinvoice.xml', data: encoder.encode('<invoice>test xml content</invoice>') },
    ]);
    const result = extractXmlFromZip(zip);
    expect(result.error).toBeNull();
    expect(result.file?.name).toBe('sinvoice.xml');
    expect(result.file?.mimetype).toBe('application/xml');
    expect(decoder.decode(result.file?.raw)).toBe('<invoice>test xml content</invoice>');
  });

  test('stored (uncompressed) entries are read too', () => {
    const zip = buildZip([
      { name: 'readme.txt', data: encoder.encode('no xml here'), method: 0 },
      { name: 'invoice.xml', data: encoder.encode('<a/>'), method: 0 },
    ]);
    expect(decoder.decode(extractXmlFromZip(zip).file?.raw)).toBe('<a/>');
  });

  test('nested zip is searched on the second layer', () => {
    const inner = buildZip([
      { name: 'sinvoice.xml', data: encoder.encode('<invoice>nested xml content</invoice>') },
    ]);
    const outer = buildZip([{ name: 'sinvoice.zip', data: inner }]);
    const result = extractXmlFromZip(outer);
    expect(result.error).toBeNull();
    expect(result.file?.name).toBe('sinvoice.xml');
    expect(decoder.decode(result.file?.raw)).toBe('<invoice>nested xml content</invoice>');
  });

  test('outer XML wins over a nested zip', () => {
    const inner = buildZip([{ name: 'inner.xml', data: encoder.encode('<inner/>') }]);
    const outer = buildZip([
      { name: 'outer.xml', data: encoder.encode('<outer/>') },
      { name: 'nested.zip', data: inner },
    ]);
    expect(decoder.decode(extractXmlFromZip(outer).file?.raw)).toBe('<outer/>');
  });

  test('no XML in the zip is an error', () => {
    const zip = buildZip([{ name: 'readme.txt', data: encoder.encode('no xml here') }]);
    const result = extractXmlFromZip(zip);
    expect(result.file).toBeNull();
    expect(result.error).toBe('No XML file found in the SInvoice ZIP response.');
  });

  test('non-zip bytes are an error', () => {
    const result = extractXmlFromZip(encoder.encode('<html>Service unavailable</html>'));
    expect(result.file).toBeNull();
    expect(result.error).toBe(
      'The file received from SInvoice is not a valid ZIP archive. Please try again later.',
    );
  });

  test('an XML entry above the size limit is refused', () => {
    const zip = patchCentralUncompressedSize(
      buildZip([{ name: 'sinvoice.xml', data: encoder.encode('<a/>') }]),
      SINVOICE_MAX_FILE_SIZE + 1,
    );
    const result = extractXmlFromZip(zip);
    expect(result.file).toBeNull();
    expect(result.error).toBe('SInvoice ZIP entry exceeds maximum allowed file size.');
  });

  test('a nested zip above the size limit is refused', () => {
    const inner = buildZip([{ name: 'sinvoice.xml', data: encoder.encode('<a/>') }]);
    const outer = patchCentralUncompressedSize(
      buildZip([{ name: 'sinvoice.zip', data: inner }]),
      SINVOICE_MAX_FILE_SIZE + 1,
    );
    expect(extractXmlFromZip(outer).error).toBe(
      'SInvoice ZIP entry exceeds maximum allowed file size.',
    );
  });

  test('an invalid nested zip reports the generic failure', () => {
    const outer = buildZip([{ name: 'nested.zip', data: encoder.encode('not a zip') }]);
    const result = extractXmlFromZip(outer);
    expect(result.file).toBeNull();
    expect(result.error?.startsWith('Failed to extract XML from SInvoice ZIP:')).toBe(true);
  });
});
