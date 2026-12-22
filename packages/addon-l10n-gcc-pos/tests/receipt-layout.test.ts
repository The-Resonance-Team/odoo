import { describe, expect, test } from 'bun:test';

import {
  GCC_RECEIPT_LABELS,
  receiptHeaderTitle,
  receiptLabel,
  taxInvoiceTitle,
  type GccReceiptLabelName,
} from '@odoo/addon-l10n-gcc-pos';

/**
 * Expected text transcribed from
 * l10n_gcc_pos/receipt/pos_order_receipt.xml:5-96 and the base labels in
 * point_of_sale/receipt/pos_order_receipt.xml:31-83.
 */
const BILINGUAL: Record<GccReceiptLabelName, string> = {
  served_by: 'Served by / خدم بواسطة',
  ticket: 'Ticket / تذكرة',
  subtotal: 'Subtotal / الإجمالي الفرعي',
  rounding: 'Rounding / التقريب',
  total: 'Total / اﻹجمالي',
  discount: 'Discount / الخصومات',
  change: 'Change / الباقي',
};

const BASE: Record<GccReceiptLabelName, string> = {
  served_by: 'Served by:',
  ticket: 'Ticket',
  subtotal: 'Subtotal:',
  rounding: 'Rounding:',
  total: 'Total:',
  discount: 'Discount:',
  change: 'Change:',
};

const names = Object.keys(BILINGUAL) as GccReceiptLabelName[];

describe('receiptLabel', () => {
  test('uses the bilingual label in a GCC company with dual-language receipts', () => {
    for (const name of names) {
      expect(receiptLabel(name, { gccCountry: true, dualLanguageReceipt: true })).toBe(
        BILINGUAL[name],
      );
      expect(GCC_RECEIPT_LABELS[name].bilingual).toBe(BILINGUAL[name]);
    }
  });

  test('keeps the base label outside a GCC country', () => {
    for (const name of names) {
      expect(receiptLabel(name, { gccCountry: false, dualLanguageReceipt: true })).toBe(BASE[name]);
    }
  });

  test('keeps the base label without dual-language receipts', () => {
    for (const name of names) {
      expect(receiptLabel(name, { gccCountry: true, dualLanguageReceipt: false })).toBe(BASE[name]);
    }
  });
});

describe('receiptHeaderTitle', () => {
  const normal = {
    dualLanguageReceipt: true,
    basicReceipt: false,
    showTitle: true,
    showSimplifiedTitle: false,
    partnerLang: 'en_US',
  };

  test('renders the dual-language tax invoice title', () => {
    expect(receiptHeaderTitle(normal)).toBe('Tax Invoice / الفاتورة الضريبية');
  });

  test('renders the dual-language simplified title when showSimplifiedTitle', () => {
    expect(receiptHeaderTitle({ ...normal, showSimplifiedTitle: true })).toBe(
      'Simplified Tax Invoice / فاتورة ضريبية مبسطة',
    );
  });

  test('is hidden for basic receipts', () => {
    expect(receiptHeaderTitle({ ...normal, basicReceipt: true })).toBeNull();
  });

  test('is hidden when showTitle is false', () => {
    expect(receiptHeaderTitle({ ...normal, showTitle: false })).toBeNull();
  });

  test('is hidden without dual-language receipts', () => {
    expect(receiptHeaderTitle({ ...normal, dualLanguageReceipt: false })).toBeNull();
  });
});

describe('taxInvoiceTitle', () => {
  test('uses partner language when not dual-language', () => {
    expect(
      taxInvoiceTitle({
        dualLanguageReceipt: false,
        showSimplifiedTitle: false,
        partnerLang: 'ar_001',
      }),
    ).toBe('الفاتورة الضريبية');
    expect(
      taxInvoiceTitle({
        dualLanguageReceipt: false,
        showSimplifiedTitle: false,
        partnerLang: 'en_US',
      }),
    ).toBe('Tax Invoice');
  });

  test('uses partner language for the simplified title too', () => {
    expect(
      taxInvoiceTitle({
        dualLanguageReceipt: false,
        showSimplifiedTitle: true,
        partnerLang: 'ar_001',
      }),
    ).toBe('فاتورة ضريبية مبسطة');
    expect(
      taxInvoiceTitle({
        dualLanguageReceipt: false,
        showSimplifiedTitle: true,
        partnerLang: 'fr_FR',
      }),
    ).toBe('Simplified Tax Invoice');
  });

  test('prefers the dual-language text over partner language', () => {
    expect(
      taxInvoiceTitle({
        dualLanguageReceipt: true,
        showSimplifiedTitle: false,
        partnerLang: 'ar_001',
      }),
    ).toBe('Tax Invoice / الفاتورة الضريبية');
  });
});
