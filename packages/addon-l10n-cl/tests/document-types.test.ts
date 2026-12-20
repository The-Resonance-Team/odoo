import { describe, expect, test } from 'bun:test';

import {
  CL_DOCUMENT_TYPES,
  documentTypeByXmlid,
  formatDocumentNumber,
  isDocTypeElectronicTicket,
  isDocTypeExport,
  isDocTypeVendor,
} from '@odoo/addon-l10n-cl';

describe('l10n_latam.document.type decisions (l10n_cl/models/l10n_latam_document_type.py)', () => {
  test('_format_document_number zero-fills the folio to 6 digits for Chile', () => {
    expect(formatDocumentNumber('CL', '123')).toBe('000123');
    expect(formatDocumentNumber('CL', '1')).toBe('000001');
    expect(formatDocumentNumber('CL', '123456')).toBe('123456');
    expect(formatDocumentNumber('CL', '1234567')).toBe('1234567');
    // Python zfill keeps a sign in front of the padding.
    expect(formatDocumentNumber('CL', '-123')).toBe('-00123');
  });

  test('an empty folio stays false and a non-CL country delegates to the base module', () => {
    expect(formatDocumentNumber('CL', null)).toBe(false);
    expect(formatDocumentNumber('CL', '')).toBe(false);
    expect(formatDocumentNumber('PE', '123')).toBeNull();
  });

  test('_is_doc_type_vendor is only code 46', () => {
    expect(isDocTypeVendor('46')).toBe(true);
    for (const code of ['33', '61', '110', '', null]) expect(isDocTypeVendor(code)).toBe(false);
  });

  test('_is_doc_type_export covers 110/111/112 in Chile only', () => {
    for (const code of ['110', '111', '112']) {
      expect(isDocTypeExport(code, 'CL')).toBe(true);
      expect(isDocTypeExport(code, 'PE')).toBe(false);
    }
    expect(isDocTypeExport('33', 'CL')).toBe(false);
  });

  test('_is_doc_type_electronic_ticket covers 39/41 in Chile only', () => {
    for (const code of ['39', '41']) {
      expect(isDocTypeElectronicTicket(code, 'CL')).toBe(true);
      expect(isDocTypeElectronicTicket(code, 'PE')).toBe(false);
    }
    expect(isDocTypeElectronicTicket('33', 'CL')).toBe(false);
  });

  test('the bundle carries the document types the decisions read', () => {
    expect(documentTypeByXmlid('dc_a_f_dte')?.code).toBe('33');
    expect(documentTypeByXmlid('dc_fc_f_dte')?.code).toBe('46');
    expect(documentTypeByXmlid('dc_fe_dte')?.code).toBe('110');
    expect(documentTypeByXmlid('nope')).toBeUndefined();
    expect(CL_DOCUMENT_TYPES.every((row) => row.countryCode === 'CL')).toBe(true);
  });
});
