import { describe, expect, test } from 'bun:test';

import {
  exportInvoiceFilename,
  formatRiyadh,
  invoiceReportFilename,
  reportBaseFilename,
  riyadhFileStamp,
  riyadhParts,
} from '@odoo/addon-l10n-sa-edi';

// Ported from odoo-old/addons/l10n_sa_edi/models/zatca_ubl_mixin.py:442-453
// and account_move.py:232-258. The vector date comes from
// test_edi_zatca.py:177-181 (2022-09-05 08:20:02 Asia/Riyadh).

const confirmation = new Date('2022-09-05T05:20:02Z');

describe('Asia/Riyadh conversion (l10n_sa_edi_document.py:92-93)', () => {
  test('UTC+3 with no DST', () => {
    expect(riyadhParts(confirmation)).toEqual({
      year: 2022,
      month: 9,
      day: 5,
      hour: 8,
      minute: 20,
      second: 2,
    });
  });

  test('the Odoo formats', () => {
    expect(formatRiyadh(confirmation)).toBe('2022-09-05 08:20:02');
    expect(formatRiyadh(confirmation, 'T')).toBe('2022-09-05T08:20:02');
    expect(riyadhFileStamp(confirmation)).toBe('20220905T082002');
  });
});

describe('invoice file name (zatca_ubl_mixin.py:442-453)', () => {
  test('VAT, Riyadh date-time, sanitized number and format', () => {
    expect(
      exportInvoiceFilename({
        sellerVat: '311111111111113',
        confirmationDatetime: confirmation,
        name: 'INV/2022/00014',
      }),
    ).toBe('311111111111113_20220905T082002_INV-2022-00014.xml');
  });

  test('runs of forbidden characters collapse into one dash', () => {
    expect(
      exportInvoiceFilename({
        sellerVat: 'V',
        confirmationDatetime: confirmation,
        name: 'A//B_ C-D',
      }),
    ).toBe('V_20220905T082002_A-B- C-D.xml');
  });

  test('a falsy file format means no extension', () => {
    expect(
      exportInvoiceFilename({
        sellerVat: 'V',
        confirmationDatetime: confirmation,
        name: 'INV 1',
        fileFormat: false,
      }),
    ).toBe('V_20220905T082002_INV 1');
  });

  test('an explicit format is used', () => {
    expect(
      exportInvoiceFilename({
        sellerVat: 'V',
        confirmationDatetime: confirmation,
        name: 'INV 1',
        fileFormat: 'pdf',
      }),
    ).toBe('V_20220905T082002_INV 1.pdf');
  });
});

describe('report file names (account_move.py:232-258)', () => {
  const eligible = {
    isInvoice: true,
    confirmationDatetime: confirmation,
    countryCode: 'SA',
    sellerVat: '311111111111113',
    name: 'INV/2022/00014',
  };

  test('an eligible invoice uses the ZATCA base name without extension', () => {
    expect(reportBaseFilename(eligible)).toBe('311111111111113_20220905T082002_INV-2022-00014');
  });

  test('the report file name carries the extension', () => {
    expect(invoiceReportFilename({ ...eligible, extension: 'pdf' })).toBe(
      '311111111111113_20220905T082002_INV-2022-00014.pdf',
    );
  });

  test('a non-eligible invoice keeps Odoo naming', () => {
    expect(reportBaseFilename({ ...eligible, countryCode: 'DE' })).toBeNull();
    expect(reportBaseFilename({ ...eligible, confirmationDatetime: null })).toBeNull();
    expect(invoiceReportFilename({ ...eligible, isInvoice: false, extension: 'pdf' })).toBeNull();
  });
});
