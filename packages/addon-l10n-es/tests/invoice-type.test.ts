import { describe, expect, test } from 'bun:test';

import {
  INVOICE_TYPES_BY_USE,
  availableInvoiceTypes,
  computeInvoiceType,
  invoiceTypeSelection,
  isDua,
  isSimplifiedInvoiceType,
  refundReasonSelection,
  reverseInvoiceType,
  type EsInvoiceTypeInput,
} from '@odoo/addon-l10n-es';

function input(values: Partial<EsInvoiceTypeInput> = {}): EsInvoiceTypeInput {
  return {
    moveType: 'out_invoice',
    state: 'draft',
    currentInvoiceType: false,
    companyFiscalCountryCode: 'ES',
    partnerIsSimplified: false,
    commercialPartnerCountryCode: 'ES',
    commercialPartnerHasIdentification: true,
    productLinePriceTotals: [],
    simplifiedInvoiceLimit: 400,
    currencyRounding: 0.01,
    lineTaxTypes: [],
    flattenedTaxTypes: [],
    ...values,
  };
}

describe('invoice type catalogs', () => {
  test('available types follow the move type', () => {
    expect(availableInvoiceTypes('out_invoice')).toEqual(['F1', 'F2', 'F4']);
    expect(availableInvoiceTypes('in_invoice')).toEqual(['F1', 'F2', 'F4', 'F5', 'F6', 'LC']);
    expect(availableInvoiceTypes('out_refund')).toEqual(['R1', 'R2', 'R3', 'R4', 'R5']);
    expect(availableInvoiceTypes('in_refund')).toEqual(['R1', 'R2', 'R3', 'R4', 'R5']);
    expect(availableInvoiceTypes('entry')).toEqual([]);
    expect(INVOICE_TYPES_BY_USE.sale).toEqual(['F1', 'F2', 'F4']);
  });

  test('the selection is every code sorted by code', () => {
    expect(invoiceTypeSelection().map(([code]) => code)).toEqual([
      'F1',
      'F2',
      'F4',
      'F5',
      'F6',
      'LC',
      'R1',
      'R2',
      'R3',
      'R4',
      'R5',
    ]);
    expect(invoiceTypeSelection()[0]).toEqual(['F1', 'F1 Invoice']);
  });

  test('the refund reasons are the Article 80 labels', () => {
    expect(refundReasonSelection().map(([code]) => code)).toEqual(['R1', 'R2', 'R3', 'R4', 'R5']);
    expect(refundReasonSelection()[0]).toEqual([
      'R1',
      'R1: Art. 80.1, 80.2, 80.6 and rights founded error',
    ]);
  });

  test('F2 and R5 are the simplified types', () => {
    expect(isSimplifiedInvoiceType('F2')).toBe(true);
    expect(isSimplifiedInvoiceType('R5')).toBe(true);
    expect(isSimplifiedInvoiceType('F1')).toBe(false);
    expect(isSimplifiedInvoiceType(false)).toBe(false);
  });

  test('a reversal defaults to R5 for a simplified source and R4 otherwise', () => {
    expect(reverseInvoiceType('F2')).toBe('R5');
    expect(reverseInvoiceType('R5')).toBe('R5');
    expect(reverseInvoiceType('F1')).toBe('R4');
    expect(reverseInvoiceType(false)).toBe('R4');
  });

  test('DUA detection looks at the flattened tax types', () => {
    expect(isDua(['sujeto', 'dua'])).toBe(true);
    expect(isDua(['sujeto'])).toBe(false);
  });
});

describe('computeInvoiceType', () => {
  test('a posted move keeps its type, a non-Spanish company gets none', () => {
    expect(computeInvoiceType(input({ state: 'posted', currentInvoiceType: 'F1' }))).toBe('F1');
    expect(
      computeInvoiceType(input({ companyFiscalCountryCode: 'FR', currentInvoiceType: 'F1' })),
    ).toBe(false);
    expect(computeInvoiceType(input({ companyFiscalCountryCode: null }))).toBe(false);
  });

  test('sale invoice: identified partner F1, unidentified EU partner F2', () => {
    expect(computeInvoiceType(input())).toBe('F1');
    expect(
      computeInvoiceType(
        input({ commercialPartnerCountryCode: 'BE', commercialPartnerHasIdentification: false }),
      ),
    ).toBe('F2');
  });

  test('the simplified partner forces F2 and R5', () => {
    expect(computeInvoiceType(input({ partnerIsSimplified: true }))).toBe('F2');
    expect(computeInvoiceType(input({ moveType: 'out_refund', partnerIsSimplified: true }))).toBe(
      'R5',
    );
  });

  test('an identified EU partner over the limit is normalized back to F1', () => {
    expect(
      computeInvoiceType(
        input({
          currentInvoiceType: 'F2',
          productLinePriceTotals: [500],
          simplifiedInvoiceLimit: 400,
        }),
      ),
    ).toBe('F1');
  });

  test('an unidentified EU partner under the limit is simplified', () => {
    expect(
      computeInvoiceType(
        input({
          currentInvoiceType: 'F1',
          commercialPartnerHasIdentification: false,
          productLinePriceTotals: [399.99],
        }),
      ),
    ).toBe('F2');
  });

  test('an unidentified EU partner over the limit keeps F1 (no explicit regular)', () => {
    expect(
      computeInvoiceType(
        input({
          currentInvoiceType: 'F1',
          commercialPartnerCountryCode: 'BE',
          commercialPartnerHasIdentification: false,
          productLinePriceTotals: [500],
        }),
      ),
    ).toBe('F1');
    expect(
      computeInvoiceType(
        input({
          commercialPartnerCountryCode: 'BE',
          commercialPartnerHasIdentification: false,
          productLinePriceTotals: [500],
        }),
      ),
    ).toBe('F2');
  });

  test('the amount limit is compared at the currency rounding', () => {
    const values = {
      currentInvoiceType: 'F2' as const,
      productLinePriceTotals: [400.004],
      simplifiedInvoiceLimit: 400,
    };
    expect(computeInvoiceType(input({ ...values, currencyRounding: 0.01 }))).toBe('F2');
    expect(computeInvoiceType(input({ ...values, currencyRounding: 0.001 }))).toBe('F1');
  });

  test('purchase invoice: F1 by default, F6 for REAGYP and F5 for DUA', () => {
    expect(computeInvoiceType(input({ moveType: 'in_invoice' }))).toBe('F1');
    expect(
      computeInvoiceType(input({ moveType: 'in_invoice', lineTaxTypes: ['sujeto_agricultura'] })),
    ).toBe('F6');
    expect(computeInvoiceType(input({ moveType: 'in_invoice', flattenedTaxTypes: ['dua'] }))).toBe(
      'F5',
    );
  });

  test('REAGYP wins over DUA and only flattened taxes count for DUA', () => {
    expect(
      computeInvoiceType(
        input({
          moveType: 'in_invoice',
          lineTaxTypes: ['sujeto_agricultura'],
          flattenedTaxTypes: ['dua'],
        }),
      ),
    ).toBe('F6');
    expect(computeInvoiceType(input({ moveType: 'in_invoice', lineTaxTypes: ['dua'] }))).toBe('F1');
  });

  test('an explicit type is not overwritten by the REAGYP/DUA adjustment', () => {
    expect(
      computeInvoiceType(
        input({
          moveType: 'in_invoice',
          currentInvoiceType: 'F2',
          lineTaxTypes: ['sujeto_agricultura'],
        }),
      ),
    ).toBe('F2');
  });

  test('refunds: R4 by default, R5 for an unidentified EU partner', () => {
    expect(computeInvoiceType(input({ moveType: 'out_refund' }))).toBe('R4');
    expect(computeInvoiceType(input({ moveType: 'in_refund' }))).toBe('R4');
    expect(
      computeInvoiceType(
        input({
          moveType: 'out_refund',
          commercialPartnerCountryCode: 'BE',
          commercialPartnerHasIdentification: false,
        }),
      ),
    ).toBe('R5');
  });

  test('an identified EU partner over the limit is normalized back to R4', () => {
    expect(
      computeInvoiceType(
        input({
          moveType: 'out_refund',
          currentInvoiceType: 'R5',
          productLinePriceTotals: [500],
        }),
      ),
    ).toBe('R4');
  });

  test('receipts are always F2 and other move types have no type', () => {
    expect(computeInvoiceType(input({ moveType: 'out_receipt' }))).toBe('F2');
    expect(computeInvoiceType(input({ moveType: 'in_receipt', currentInvoiceType: 'F1' }))).toBe(
      'F2',
    );
    expect(computeInvoiceType(input({ moveType: 'entry', currentInvoiceType: 'F1' }))).toBe(false);
  });
});
