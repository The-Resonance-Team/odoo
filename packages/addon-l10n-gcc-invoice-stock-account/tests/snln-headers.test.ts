import { describe, expect, test } from 'bun:test';

import {
  GCC_INVOICE_DOCUMENT_TEMPLATE,
  SNLN_COLUMNS,
  SNLN_HEADER_LABELS,
  SNLN_INVOICE_TEMPLATE,
  snlnHeader,
  snlnHeaderExtras,
  type SnlnColumn,
  type SnlnDisplay,
} from '@odoo/addon-l10n-gcc-invoice-stock-account';

/**
 * Expected header texts transcribed from
 * l10n_gcc_invoice_stock_account/views/report_invoice.xml:4-15.
 */
const AR: Record<SnlnColumn, string> = {
  product: 'المنتج',
  quantity: 'الكمية',
  lot: 'الرقم التسلسلي/رقم الدفعة',
};

const EN: Record<SnlnColumn, string> = {
  product: 'Product',
  quantity: 'Quantity',
  lot: 'SN/LN',
};

const columns = Object.keys(AR) as SnlnColumn[];

const AR_ONLY: SnlnDisplay = { displayInAr: true, displayInEn: false };
const EN_ONLY: SnlnDisplay = { displayInAr: false, displayInEn: true };
const NONE: SnlnDisplay = { displayInAr: false, displayInEn: false };

describe('SNLN_HEADER_LABELS', () => {
  test('holds the literal Arabic and English span texts', () => {
    for (const column of columns) {
      expect(SNLN_HEADER_LABELS[column].ar).toBe(AR[column]);
      expect(SNLN_HEADER_LABELS[column].en).toBe(EN[column]);
    }
  });
});

describe('snlnHeaderExtras', () => {
  test('appends the Arabic span when display_in_ar is true', () => {
    for (const column of columns) {
      expect(snlnHeaderExtras(column, AR_ONLY)).toEqual([{ column, lang: 'ar', text: AR[column] }]);
    }
  });

  test('appends the English span when display_in_en is true', () => {
    for (const column of columns) {
      expect(snlnHeaderExtras(column, EN_ONLY)).toEqual([{ column, lang: 'en', text: EN[column] }]);
    }
  });

  test('appends nothing when both flags are false', () => {
    for (const column of columns) {
      expect(snlnHeaderExtras(column, NONE)).toEqual([]);
    }
  });

  test('keeps both independent t-if spans, Arabic first, if both flags are true', () => {
    // display_in_ar and display_in_en are mutually exclusive in the parent
    // template (lang_sec is one code), but the two t-if conditions are
    // independent in the source, so the literal reading is pinned here.
    for (const column of columns) {
      expect(snlnHeaderExtras(column, { displayInAr: true, displayInEn: true })).toEqual([
        { column, lang: 'ar', text: AR[column] },
        { column, lang: 'en', text: EN[column] },
      ]);
    }
  });
});

describe('snlnHeader', () => {
  test('returns the three columns in document order', () => {
    expect(SNLN_COLUMNS).toEqual(['product', 'quantity', 'lot']);
    expect(snlnHeader(NONE).map((cell) => cell.column)).toEqual(['product', 'quantity', 'lot']);
  });

  test('carries each column its own Arabic span', () => {
    expect(snlnHeader(AR_ONLY)).toEqual([
      { column: 'product', extras: [{ column: 'product', lang: 'ar', text: AR.product }] },
      { column: 'quantity', extras: [{ column: 'quantity', lang: 'ar', text: AR.quantity }] },
      { column: 'lot', extras: [{ column: 'lot', lang: 'ar', text: AR.lot }] },
    ]);
  });

  test('carries each column its own English span', () => {
    expect(snlnHeader(EN_ONLY)).toEqual([
      { column: 'product', extras: [{ column: 'product', lang: 'en', text: EN.product }] },
      { column: 'quantity', extras: [{ column: 'quantity', lang: 'en', text: EN.quantity }] },
      { column: 'lot', extras: [{ column: 'lot', lang: 'en', text: EN.lot }] },
    ]);
  });

  test('is empty for every column when both flags are false', () => {
    expect(snlnHeader(NONE).every((cell) => cell.extras.length === 0)).toBe(true);
  });
});

describe('template identity', () => {
  test('matches the inherit_id and id of the Odoo template', () => {
    expect(GCC_INVOICE_DOCUMENT_TEMPLATE).toBe('l10n_gcc_invoice.l10n_gcc_report_invoice_document');
    expect(SNLN_INVOICE_TEMPLATE).toBe('l10n_gcc_report_invoice_document_with_snln');
  });
});
