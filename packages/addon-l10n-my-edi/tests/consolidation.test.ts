import { describe, expect, test } from 'bun:test';

import {
  GENERAL_PUBLIC_TIN,
  consolidatedLineName,
  generalPublicPartnerValues,
  isConsolidatedInvoice,
  isConsolidatedInvoiceRefund,
  isRefundDocument,
  moveTypeCheckError,
  splitConsolidatedInvoiceRecordInLines,
  splitInvoicesInLines,
  type InvoiceSequence,
} from '@odoo/addon-l10n-my-edi';

// Ported from odoo-old/addons/l10n_my_edi/models/myinvois_document.py
// (Odoo 20 @ 67611077d3ee): _is_refund_document :720-725,
// _is_consolidated_invoice :838-864, _is_consolidated_invoice_refund :866-875,
// _split_invoices_in_lines :895-921 and the consolidated line name :807-810.

const seq = (
  id: number,
  sequenceNumber: number,
  overrides: Partial<InvoiceSequence> = {},
): InvoiceSequence => ({
  id,
  journalId: 1,
  sequencePrefix: 'INV/2025/',
  sequenceNumber,
  ...overrides,
});

describe('consolidated invoice flags', () => {
  test('refund document: exactly one refund invoice (myinvois_document.py:720-725)', () => {
    expect(isRefundDocument({ invoiceIds: [1], invoiceIsRefund: true })).toBe(true);
    expect(isRefundDocument({ invoiceIds: [1, 2], invoiceIsRefund: true })).toBe(false);
    expect(isRefundDocument({ invoiceIds: [1], invoiceIsRefund: false })).toBe(false);
    expect(isRefundDocument({ invoiceIds: [], invoiceIsRefund: true })).toBe(false);
  });

  test('consolidated invoice (myinvois_document.py:838-864)', () => {
    expect(isConsolidatedInvoice({ invoiceIds: [1, 2], commercialPartnerEligible: false })).toBe(
      true,
    );
    // Created from the invoice itself: same name, never consolidated.
    expect(
      isConsolidatedInvoice({
        invoiceIds: [1],
        name: 'INV/1',
        firstInvoiceName: 'INV/1',
        commercialPartnerEligible: true,
      }),
    ).toBe(false);
    expect(
      isConsolidatedInvoice({
        invoiceIds: [1],
        name: 'CINV/1',
        firstInvoiceName: 'INV/1',
        commercialPartnerEligible: true,
      }),
    ).toBe(true);
    expect(
      isConsolidatedInvoice({
        invoiceIds: [1],
        name: 'CINV/1',
        firstInvoiceName: 'INV/1',
        commercialPartnerEligible: false,
      }),
    ).toBe(false);
    expect(isConsolidatedInvoice({ invoiceIds: [], commercialPartnerEligible: true })).toBe(false);
  });

  test('consolidated refund (myinvois_document.py:866-875)', () => {
    expect(
      isConsolidatedInvoiceRefund({ isRefundDocument: true, refundedDocumentInvoiceIds: [1, 2] }),
    ).toBe(true);
    expect(
      isConsolidatedInvoiceRefund({ isRefundDocument: true, refundedDocumentInvoiceIds: [1] }),
    ).toBe(false);
    expect(
      isConsolidatedInvoiceRefund({ isRefundDocument: false, refundedDocumentInvoiceIds: [1, 2] }),
    ).toBe(false);
  });
});

describe('split invoices in lines (myinvois_document.py:895-921)', () => {
  test('a gap in the sequence starts a new line', () => {
    // test_consolidating_broken_sequence: 14 invoices, 6-9 and 13 sent
    // individually, so 1-5, 10-12 and 14 remain.
    const remaining = [1, 2, 3, 4, 5, 10, 11, 12, 14];
    const result = splitInvoicesInLines(remaining.map((number) => seq(number, number)));
    expect(result.get('1:INV/2025/')).toEqual([[1, 2, 3, 4, 5], [10, 11, 12], [14]]);
  });

  test('continuous invoices stay a single line', () => {
    const result = splitInvoicesInLines([seq(1, 1), seq(2, 2), seq(3, 3)]);
    expect(result.get('1:INV/2025/')).toEqual([[1, 2, 3]]);
  });

  test('a first invoice numbered after 1 opens a line, and its successor joins it', () => {
    expect(splitInvoicesInLines([seq(7, 7), seq(8, 8)]).get('1:INV/2025/')).toEqual([[7, 8]]);
    // 9 has no immediate predecessor 8 in the group: a new line starts.
    expect(splitInvoicesInLines([seq(7, 7), seq(9, 9)]).get('1:INV/2025/')).toEqual([[7], [9]]);
  });

  test('journals and prefixes are separate groups', () => {
    const result = splitInvoicesInLines([
      seq(1, 1),
      seq(2, 1, { journalId: 2 }),
      seq(3, 2, { sequencePrefix: 'OTHER/' }),
    ]);
    expect([...result.keys()]).toEqual(['1:INV/2025/', '2:INV/2025/', '1:OTHER/']);
    expect(result.get('2:INV/2025/')).toEqual([[2]]);
  });

  test('the consolidated document takes the first journal group', () => {
    const invoices = [seq(1, 1), seq(2, 2), seq(3, 1, { journalId: 2 })];
    expect(splitConsolidatedInvoiceRecordInLines(invoices)).toEqual([[1, 2]]);
    expect(splitConsolidatedInvoiceRecordInLines([])).toEqual([]);
  });
});

describe('consolidated line name (myinvois_document.py:807-810)', () => {
  test('first-last in sequence order, or the single name', () => {
    expect(
      consolidatedLineName([
        { sequenceNumber: 3, name: 'INV/3' },
        { sequenceNumber: 1, name: 'INV/1' },
        { sequenceNumber: 2, name: 'INV/2' },
      ]),
    ).toBe('INV/1-INV/3');
    expect(consolidatedLineName([{ sequenceNumber: 1, name: 'INV/1' }])).toBe('INV/1');
    expect(consolidatedLineName([])).toBe('');
  });
});

describe('general public fallback partner (account_edi_xml_ubl_my.py:96-118)', () => {
  test('the temporary partner mirrors the loaded General Public data', () => {
    expect(generalPublicPartnerValues()).toEqual({
      name: 'General Public',
      vat: GENERAL_PUBLIC_TIN,
      countryCode: 'MY',
      stateCode: 'MY-01',
      phone: 'NA',
      street: 'NA',
      city: 'NA',
      identificationType: 'BRN',
      identificationNumber: 'NA',
      industrialClassification: { code: '00000', name: 'NOT APPLICABLE' },
    });
    expect(GENERAL_PUBLIC_TIN).toBe('EI00000000010');
  });
});

describe('move type check (myinvois_document.py:256-262)', () => {
  test('all invoices must share the document move type', () => {
    expect(
      moveTypeCheckError({
        invoiceMoveTypes: ['out_invoice', 'out_invoice'],
        documentMoveType: 'out_invoice',
      }),
    ).toBeNull();
    expect(
      moveTypeCheckError({ invoiceMoveTypes: [], documentMoveType: 'out_invoice' }),
    ).toBeNull();
    expect(
      moveTypeCheckError({ invoiceMoveTypes: ['out_invoice'], documentMoveType: null }),
    ).toBeNull();
    expect(
      moveTypeCheckError({
        invoiceMoveTypes: ['out_invoice', 'out_refund'],
        documentMoveType: 'out_invoice',
      }),
    ).toBe('All invoices linked to a same MyInvois Document must have the same move_type.');
    expect(
      moveTypeCheckError({ invoiceMoveTypes: ['out_refund'], documentMoveType: 'out_invoice' }),
    ).toBe('All invoices linked to a same MyInvois Document must have the same move_type.');
  });
});
