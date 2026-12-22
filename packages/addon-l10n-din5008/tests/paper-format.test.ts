import { describe, expect, test } from 'bun:test';

import {
  DIN5008_PAPERFORMATS,
  DIN5008_PAPERFORMAT_TYPE_A,
  DIN5008_PAPERFORMAT_TYPE_B,
  isDin5008Paperformat,
  isDin5008PdfLayout,
  matchesDin5008PaperformatName,
  selectPaperformat,
  type PaperformatRef,
} from '../index';

const euro: PaperformatRef = { xmlId: 'base.paperformat_euro', name: 'European A4' };
const other: PaperformatRef = { xmlId: 'l10n_xx.other_format', name: 'Other' };

describe('DIN 5008 paper formats', () => {
  test('type A carries the Odoo data values (din5008_report.xml:6-18)', () => {
    expect(DIN5008_PAPERFORMAT_TYPE_A).toEqual({
      xmlId: 'l10n_din5008.paperformat_euro_din_a',
      name: 'European A4 for DIN5008 Type A',
      isDefault: false,
      format: 'A4',
      orientation: 'Portrait',
      marginTop: 27,
      marginBottom: 40,
      marginLeft: 20,
      marginRight: 10,
      dpi: 70,
      headerLine: false,
      headerSpacing: 27,
    });
  });

  test('type B carries the Odoo data values (din5008_report.xml:20-32)', () => {
    expect(DIN5008_PAPERFORMAT_TYPE_B).toEqual({
      xmlId: 'l10n_din5008.paperformat_euro_din',
      name: 'European A4 for DIN5008 Type B',
      isDefault: false,
      format: 'A4',
      orientation: 'Portrait',
      marginTop: 45,
      marginBottom: 40,
      marginLeft: 20,
      marginRight: 10,
      dpi: 70,
      headerLine: false,
      headerSpacing: 45,
    });
  });

  test('both formats are listed in data order', () => {
    expect(DIN5008_PAPERFORMATS).toEqual([DIN5008_PAPERFORMAT_TYPE_A, DIN5008_PAPERFORMAT_TYPE_B]);
  });
});

describe('matchesDin5008PaperformatName', () => {
  test('matches the ilike substring case-insensitively', () => {
    expect(matchesDin5008PaperformatName('European A4 for DIN5008 Type A')).toBe(true);
    expect(matchesDin5008PaperformatName('a din5008 format')).toBe(true);
    expect(matchesDin5008PaperformatName('European A4')).toBe(false);
    expect(matchesDin5008PaperformatName('')).toBe(false);
    expect(matchesDin5008PaperformatName(null)).toBe(false);
  });
});

describe('isDin5008Paperformat', () => {
  test('identifies the two DIN 5008 formats by xmlid', () => {
    expect(isDin5008Paperformat(DIN5008_PAPERFORMAT_TYPE_A)).toBe(true);
    expect(isDin5008Paperformat(DIN5008_PAPERFORMAT_TYPE_B)).toBe(true);
    expect(isDin5008Paperformat(euro)).toBe(false);
    expect(isDin5008Paperformat(null)).toBe(false);
  });

  test('compares against the given search result', () => {
    expect(isDin5008Paperformat(DIN5008_PAPERFORMAT_TYPE_A, [euro])).toBe(false);
    expect(isDin5008Paperformat(other, [other])).toBe(true);
  });
});

describe('isDin5008PdfLayout', () => {
  test('only a pdf report on a DIN 5008 format gets the pdf class', () => {
    expect(isDin5008PdfLayout({ paperformat: DIN5008_PAPERFORMAT_TYPE_A, reportType: 'pdf' })).toBe(
      true,
    );
    expect(
      isDin5008PdfLayout({ paperformat: DIN5008_PAPERFORMAT_TYPE_A, reportType: 'html' }),
    ).toBe(false);
    expect(isDin5008PdfLayout({ paperformat: euro, reportType: 'pdf' })).toBe(false);
    expect(isDin5008PdfLayout({ paperformat: null, reportType: 'pdf' })).toBe(false);
  });
});

describe('selectPaperformat', () => {
  test('a PDF export of a DIN 5008 format falls back to the European A4 format', () => {
    expect(
      selectPaperformat({
        paperformat: DIN5008_PAPERFORMAT_TYPE_A,
        euroPaperformat: euro,
        accountReportPdfExport: true,
      }),
    ).toBe(euro);
  });

  test('without the export context the format is kept', () => {
    expect(
      selectPaperformat({
        paperformat: DIN5008_PAPERFORMAT_TYPE_A,
        euroPaperformat: euro,
        accountReportPdfExport: false,
      }),
    ).toBe(DIN5008_PAPERFORMAT_TYPE_A);
  });

  test('a non-DIN format is kept even for a PDF export', () => {
    expect(
      selectPaperformat({
        paperformat: other,
        euroPaperformat: euro,
        accountReportPdfExport: true,
      }),
    ).toBe(other);
  });
});
