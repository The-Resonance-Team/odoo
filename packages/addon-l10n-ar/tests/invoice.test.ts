import { describe, expect, test } from 'bun:test';

import {
  AFIP_INVOICE_CONCEPTS,
  afipConcept,
  afipServiceDates,
  firstArgentineanInvoiceTaxError,
  foreignVendorDocumentType,
  invoiceReportName,
  missingPartnerResponsibilityWarning,
  movesUseDocumentsError,
  preprintedJournalAlert,
} from '@odoo/addon-l10n-ar';

describe('AFIP concept (account_move.py:78-113)', () => {
  test('pins the four concepts', () => {
    expect(AFIP_INVOICE_CONCEPTS.map((concept) => concept.value)).toEqual(['1', '2', '3', '4']);
  });

  test('suggests the concept from the product types', () => {
    expect(afipConcept({ productTypes: ['service'], expoInvoice: false, zonaFranca: false })).toBe(
      '2',
    );
    expect(afipConcept({ productTypes: ['consu'], expoInvoice: false, zonaFranca: false })).toBe(
      '1',
    );
    expect(
      afipConcept({ productTypes: ['consu', 'service'], expoInvoice: false, zonaFranca: false }),
    ).toBe('3');
    // Mixed products are allowed on an export invoice: it stays "products".
    expect(
      afipConcept({ productTypes: ['consu', 'service'], expoInvoice: true, zonaFranca: false }),
    ).toBe('1');
    expect(afipConcept({ productTypes: [], expoInvoice: false, zonaFranca: false })).toBe('1');
  });

  test('a Zona Franca partner on an export invoice is concept 4', () => {
    // WSFEX 1668 - IVA Liberado Ley 19.640.
    expect(afipConcept({ productTypes: ['consu'], expoInvoice: true, zonaFranca: true })).toBe('4');
    expect(afipConcept({ productTypes: ['service'], expoInvoice: true, zonaFranca: true })).toBe(
      '4',
    );
    expect(afipConcept({ productTypes: ['service'], expoInvoice: false, zonaFranca: true })).toBe(
      '2',
    );
  });
});

describe('AFIP service dates (account_move.py:157-162)', () => {
  test('defaults to the invoice month for service concepts', () => {
    expect(afipServiceDates({ invoiceDate: '2021-03-20', concept: '2' })).toEqual({
      start: '2021-03-01',
      end: '2021-03-31',
    });
    expect(afipServiceDates({ invoiceDate: '2021-02-10', concept: '3' })).toEqual({
      start: '2021-02-01',
      end: '2021-02-28',
    });
    expect(afipServiceDates({ invoiceDate: '2020-02-10', concept: '4' })).toEqual({
      start: '2020-02-01',
      end: '2020-02-29',
    });
  });

  test('keeps existing dates and ignores non-service concepts', () => {
    expect(
      afipServiceDates({ invoiceDate: '2021-03-20', concept: '2', serviceStart: '2021-01-01' }),
    ).toEqual({ start: '2021-01-01', end: '2021-03-31' });
    expect(afipServiceDates({ invoiceDate: '2021-03-20', concept: '1' })).toEqual({
      start: null,
      end: null,
    });
    expect(afipServiceDates({ invoiceDate: null, concept: '2' })).toEqual({
      start: null,
      end: null,
    });
  });
});

describe('Argentinean invoice tax check (account_move.py:139-155)', () => {
  const base = { companyRequiresVat: true, moveType: 'out_invoice', invoiceId: 42 };

  test('needs exactly one VAT tax per line', () => {
    expect(
      firstArgentineanInvoiceTaxError({
        ...base,
        lines: [{ name: 'A', vatTaxGroupAfipCodes: ['5'] }],
      }),
    ).toBeNull();
    const multiple = firstArgentineanInvoiceTaxError({
      ...base,
      lines: [{ name: 'Line A', vatTaxGroupAfipCodes: ['5', '4'] }],
    });
    expect(multiple).toContain('There should be a single tax from the “VAT“ tax group per line');
    expect(multiple).toContain('line “Line A”');
    expect(
      firstArgentineanInvoiceTaxError({
        ...base,
        lines: [{ name: 'A', vatTaxGroupAfipCodes: [null] }],
      }),
    ).toContain('There should be a single tax');
  });

  test('honors purchase_aliquots on vendor bills', () => {
    const zeroDocument = { ...base, moveType: 'in_invoice', purchaseAliquots: 'zero' };
    expect(
      firstArgentineanInvoiceTaxError({
        ...zeroDocument,
        lines: [{ name: 'A', vatTaxGroupAfipCodes: ['5'] }],
      }),
    ).toContain('you must use VAT Not Applicable on every line');
    expect(
      firstArgentineanInvoiceTaxError({
        ...zeroDocument,
        lines: [{ name: 'A', vatTaxGroupAfipCodes: ['0'] }],
      }),
    ).toBeNull();
    expect(
      firstArgentineanInvoiceTaxError({
        ...base,
        moveType: 'in_invoice',
        purchaseAliquots: 'not_zero',
        lines: [{ name: 'A', vatTaxGroupAfipCodes: ['0'] }],
      }),
    ).toContain('you must use a VAT tax that is not VAT Not Applicable');
  });

  test('does nothing for a non-VAT company, and a sale ignores purchase_aliquots', () => {
    expect(
      firstArgentineanInvoiceTaxError({
        companyRequiresVat: false,
        moveType: 'out_invoice',
        lines: [{ name: 'A', vatTaxGroupAfipCodes: [] }],
      }),
    ).toBeNull();
    expect(
      firstArgentineanInvoiceTaxError({
        ...base,
        purchaseAliquots: 'zero',
        lines: [{ name: 'A', vatTaxGroupAfipCodes: ['5'] }],
      }),
    ).toBeNull();
  });
});

describe('invoice checks and alerts (account_move.py:53-282)', () => {
  test('a documents-only journal accepts invoices only', () => {
    expect(
      movesUseDocumentsError({
        fiscalCountryCode: 'AR',
        journalType: 'sale',
        useDocuments: true,
        isInvoice: false,
      }),
    ).toContain("The selected Journal can't be used in this transaction");
    expect(
      movesUseDocumentsError({
        fiscalCountryCode: 'AR',
        journalType: 'sale',
        useDocuments: true,
        isInvoice: true,
      }),
    ).toBeNull();
    expect(
      movesUseDocumentsError({
        fiscalCountryCode: 'US',
        journalType: 'sale',
        useDocuments: true,
        isInvoice: false,
      }),
    ).toBeNull();
    expect(
      movesUseDocumentsError({
        fiscalCountryCode: 'AR',
        journalType: 'cash',
        useDocuments: true,
        isInvoice: false,
      }),
    ).toBeNull();
  });

  test('warns when the partner has no ARCA responsibility', () => {
    expect(
      missingPartnerResponsibilityWarning({
        fiscalCountryCode: 'AR',
        useDocuments: true,
        partnerName: 'ADHOC',
        hasResponsibility: false,
      }),
    ).toEqual({
      title: 'Missing Partner Configuration',
      message: 'Please configure the ARCA Responsibility for "ADHOC" in order to continue',
    });
    expect(
      missingPartnerResponsibilityWarning({
        fiscalCountryCode: 'AR',
        useDocuments: true,
        partnerName: 'ADHOC',
        hasResponsibility: true,
      }),
    ).toBeNull();
    expect(
      missingPartnerResponsibilityWarning({
        fiscalCountryCode: 'US',
        useDocuments: true,
        partnerName: 'ADHOC',
        hasResponsibility: false,
      }),
    ).toBeNull();
  });

  test('foreign vendor bills are forced to the foreign document type', () => {
    const base = {
      fiscalCountryCode: 'AR',
      state: 'draft',
      moveType: 'in_invoice',
      hasDocumentType: true,
      partnerResponsibilityCode: '8',
    };
    expect(foreignVendorDocumentType(base)).toBe(true);
    expect(foreignVendorDocumentType({ ...base, partnerResponsibilityCode: '1' })).toBe(false);
    expect(foreignVendorDocumentType({ ...base, state: 'posted' })).toBe(false);
    expect(foreignVendorDocumentType({ ...base, moveType: 'out_invoice' })).toBe(false);
  });

  test('the AR invoice report and the pre-printed POS alert', () => {
    expect(invoiceReportName({ useDocuments: true, fiscalCountryCode: 'AR' })).toBe(
      'l10n_ar.report_invoice_document',
    );
    expect(invoiceReportName({ useDocuments: false, fiscalCountryCode: 'AR' })).toBeNull();
    expect(preprintedJournalAlert({ isArPos: true, posSystem: 'II_IM' })).toEqual({
      key: 'l10n_ar_apos_sys_preprinted_warning',
      level: 'warning',
      message: expect.stringContaining('Pre-Printed Journals'),
    });
    expect(preprintedJournalAlert({ isArPos: false, posSystem: 'II_IM' })).toBeNull();
    expect(preprintedJournalAlert({ isArPos: true, posSystem: 'RLI_RLM' })).toBeNull();
  });
});
