import { describe, expect, test } from 'bun:test';

import {
  CL_DOCUMENT_TYPES,
  clDocumentTypeByXmlid,
  clDocumentTypesByCode,
  formatDocumentNumber,
  isDocTypeElectronicTicket,
  isDocTypeExport,
  isDocTypeVendor,
} from '@odoo/addon-l10n-cl';

describe('Chile document type data (l10n_latam.document.type.csv)', () => {
  test('carries every CSV row with the Chile country', () => {
    expect(CL_DOCUMENT_TYPES).toHaveLength(58);
    expect(CL_DOCUMENT_TYPES.every((row) => row.countryCode === 'CL')).toBe(true);
    expect(CL_DOCUMENT_TYPES.filter((row) => row.active)).toHaveLength(40);
    // l10n_cl_active: 33, 34, 61, 56, 39, 71, 41.
    expect(CL_DOCUMENT_TYPES.filter((row) => row.l10nClActive).map((row) => row.code)).toEqual([
      '33',
      '34',
      '61',
      '56',
      '39',
      '71',
      '41',
    ]);
  });

  test('exposes the document types the move logic names', () => {
    expect(clDocumentTypeByXmlid('dc_a_f_dte')?.code).toBe('33');
    expect(clDocumentTypeByXmlid('dc_fc_f_dte')?.code).toBe('46');
    expect(clDocumentTypeByXmlid('dc_b_f_dte')?.code).toBe('39');
    expect(clDocumentTypeByXmlid('dc_fe_dte')?.code).toBe('110');
    expect(clDocumentTypeByXmlid('missing')).toBeUndefined();
    expect(clDocumentTypesByCode('46').map((row) => row.xmlid)).toEqual(['dc_fc_f_dte']);
    expect(clDocumentTypesByCode('999')).toEqual([]);
  });
});

describe('isDocTypeVendor (l10n_latam_document_type.py:36-37)', () => {
  test('only code 46 is a vendor document', () => {
    expect(isDocTypeVendor('46')).toBe(true);
    for (const code of ['33', '34', '39', '41', '61', '70', '110', '111', '112']) {
      expect(isDocTypeVendor(code)).toBe(false);
    }
    expect(isDocTypeVendor(null)).toBe(false);
    expect(isDocTypeVendor(undefined)).toBe(false);
  });
});

describe('isDocTypeExport (l10n_latam_document_type.py:39-40)', () => {
  test('export invoices 110/111/112 of a CL document type only', () => {
    for (const code of ['110', '111', '112']) {
      expect(isDocTypeExport(code, 'CL')).toBe(true);
      expect(isDocTypeExport(code, 'AR')).toBe(false);
      expect(isDocTypeExport(code, null)).toBe(false);
    }
    expect(isDocTypeExport('33', 'CL')).toBe(false);
    expect(isDocTypeExport('39', 'CL')).toBe(false);
  });
});

describe('isDocTypeElectronicTicket (l10n_latam_document_type.py:42-43)', () => {
  test('receipts 39/41 of a CL document type only', () => {
    for (const code of ['39', '41']) {
      expect(isDocTypeElectronicTicket(code, 'CL')).toBe(true);
      expect(isDocTypeElectronicTicket(code, 'PE')).toBe(false);
    }
    expect(isDocTypeElectronicTicket('33', 'CL')).toBe(false);
    expect(isDocTypeElectronicTicket('110', 'CL')).toBe(false);
  });
});

describe('formatDocumentNumber (l10n_latam_document_type.py:22-34)', () => {
  test('pads a Chile document number to six digits', () => {
    expect(formatDocumentNumber('1', 'CL')).toBe('000001');
    expect(formatDocumentNumber('25', 'CL')).toBe('000025');
    expect(formatDocumentNumber('10512', 'CL')).toBe('010512');
    expect(formatDocumentNumber('123456', 'CL')).toBe('123456');
    expect(formatDocumentNumber('1234567', 'CL')).toBe('1234567');
  });

  test('leaves an empty number falsy', () => {
    expect(formatDocumentNumber('', 'CL')).toBeNull();
    expect(formatDocumentNumber(null, 'CL')).toBeNull();
    expect(formatDocumentNumber(undefined, 'CL')).toBeNull();
  });

  test('non-CL document types keep the base behavior (unchanged)', () => {
    expect(formatDocumentNumber('123', 'AR')).toBe('123');
    expect(formatDocumentNumber('123', null)).toBe('123');
  });
});
