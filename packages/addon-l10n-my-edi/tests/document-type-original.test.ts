import { describe, expect, test } from 'bun:test';

import {
  billingReferences,
  getOriginalDocumentId,
  selfBilledDocumentRef,
  usesSupplierDocumentRef,
} from '@odoo/addon-l10n-my-edi';

// Ported from odoo-old/addons/l10n_my_edi/models/account_edi_xml_ubl_my.py
// (Odoo 20 @ 67611077d3ee): _get_original_document_id :351-368,
// cac:BillingReference :390-397 and the self-billed document reference
// :130-135, 406-408.

describe('original document id (account_edi_xml_ubl_my.py:351-368)', () => {
  test('only adjustments with an original document have one', () => {
    expect(
      getOriginalDocumentId({ documentTypeCode: '01', originalDocument: { name: 'INV/1' } }),
    ).toBeNull();
    expect(getOriginalDocumentId({ documentTypeCode: '02' })).toBeNull();
  });

  test('the sent XML wins, as the bill reference may have changed', () => {
    expect(
      getOriginalDocumentId({
        documentTypeCode: '02',
        originalDocument: {
          hasFile: true,
          decodedOriginalDocumentId: 'Initial Reference',
          name: 'INV/1',
          firstInvoiceRef: 'Changed',
        },
      }),
    ).toBe('Initial Reference');
  });

  test('self-billed adjustments fall back to the invoice reference, then the name', () => {
    expect(
      getOriginalDocumentId({
        documentTypeCode: '12',
        originalDocument: { firstInvoiceRef: 'BILL-123', name: 'INV/1' },
      }),
    ).toBe('BILL-123');
    expect(
      getOriginalDocumentId({
        documentTypeCode: '02',
        originalDocument: { firstInvoiceRef: 'BILL-123', name: 'INV/1' },
      }),
    ).toBe('INV/1');
    expect(
      getOriginalDocumentId({ documentTypeCode: '04', originalDocument: { hasFile: true } }),
    ).toBeNull();
  });
});

describe('billing references (account_edi_xml_ubl_my.py:390-397)', () => {
  test('none for regular documents', () => {
    expect(
      billingReferences({ documentTypeCode: '01', originalDocuments: [{ name: 'INV/1' }] }),
    ).toBeNull();
  });

  test('a placeholder when the adjustment has no original document', () => {
    expect(billingReferences({ documentTypeCode: '02', originalDocuments: [] })).toEqual([
      { id: 'NA', uuid: 'NA' },
    ]);
  });

  test('one reference per original document', () => {
    expect(
      billingReferences({
        documentTypeCode: '02',
        originalDocuments: [{ name: 'INV/1', externalUuid: 'uuid-1' }],
      }),
    ).toEqual([{ id: 'INV/1', uuid: 'uuid-1' }]);
  });
});

describe('self-billed document reference (account_edi_xml_ubl_my.py:130-135, 406-408)', () => {
  test('the references are joined for self-billed documents', () => {
    expect(selfBilledDocumentRef({ documentTypeCode: '11', invoiceRefs: ['A', null, 'B'] })).toBe(
      'A,B',
    );
    expect(selfBilledDocumentRef({ documentTypeCode: '11', invoiceRefs: [null] })).toBeNull();
    expect(selfBilledDocumentRef({ documentTypeCode: '01', invoiceRefs: ['A'] })).toBeNull();
  });

  test('the supplier reference replaces the document name except when consolidated', () => {
    expect(
      usesSupplierDocumentRef({ documentTypeCode: '11', documentRef: 'A', isConsolidated: false }),
    ).toBe(true);
    expect(
      usesSupplierDocumentRef({ documentTypeCode: '11', documentRef: 'A', isConsolidated: true }),
    ).toBe(false);
    expect(
      usesSupplierDocumentRef({ documentTypeCode: '11', documentRef: null, isConsolidated: false }),
    ).toBe(false);
    expect(
      usesSupplierDocumentRef({ documentTypeCode: '01', documentRef: 'A', isConsolidated: false }),
    ).toBe(false);
  });
});
