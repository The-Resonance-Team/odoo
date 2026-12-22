import { describe, expect, test } from 'bun:test';

import {
  PDP_CUSTOMIZATION_ID,
  CPRO_CUSTOMIZATION_ID,
  EN16931_CUSTOMIZATION_ID,
  CPRO_INVOICE_IDENTIFIER,
  canInvoiceB2g,
  isB2g,
  needsB2gFields,
  getUblExportFilename,
  getExportConstraints,
  getUblNotes,
  getInvoiceTypeCode,
  getCreditNoteBillingReference,
  getDownpaymentBillingReferences,
  getInvoiceDueDate,
  getPaymentMeansDueDate,
  getB2gHeaderReferences,
} from '../index';

const partner = (
  overrides: Partial<
    Parameters<typeof getExportConstraints>[0]['partners'][number]['partner']
  > = {},
) => ({
  displayName: 'SUPER FRENCH PARTNER',
  routingScheme: '0225',
  routingEndpoint: '968515759',
  preferredIdentifier: { scheme: '0225', value: '968515759' },
  ...overrides,
});

describe('UBL French constants and B2G (account_edi_xml_ubl_21_fr.py:6-38)', () => {
  test('customization ids and the Chorus Pro identifier', () => {
    expect(PDP_CUSTOMIZATION_ID).toBe(CPRO_CUSTOMIZATION_ID);
    expect(EN16931_CUSTOMIZATION_ID).toBe('urn:cen.eu:en16931:2017');
    expect(CPRO_INVOICE_IDENTIFIER).toBe(
      'busdox-docid-qns::urn:oasis:names:specification:ubl:schema:xsd:Invoice-2::Invoice##' +
        CPRO_CUSTOMIZATION_ID +
        '::2.1',
    );
  });

  test('B2G needs the marker and the Chorus Pro module', () => {
    expect(canInvoiceB2g(true)).toBe(true);
    expect(canInvoiceB2g(false)).toBe(false);
    expect(isB2g([CPRO_INVOICE_IDENTIFIER])).toBe(true);
    expect(isB2g([])).toBe(false);
    expect(isB2g(null)).toBe(false);
    expect(
      needsB2gFields({ chorusProInstalled: true, supportedDocuments: [CPRO_INVOICE_IDENTIFIER] }),
    ).toBe(true);
    expect(
      needsB2gFields({ chorusProInstalled: false, supportedDocuments: [CPRO_INVOICE_IDENTIFIER] }),
    ).toBe(false);
  });
});

describe('UBL export constraints (account_edi_xml_ubl_21_fr.py:39-64)', () => {
  const base = {
    partners: [
      { partnerType: 'supplier' as const, partner: partner() },
      { partnerType: 'customer' as const, partner: partner() },
    ],
    documentType: 'invoice',
    invoiceName: 'INV/2025/001',
    customerIsB2g: false,
    customerCanInvoiceB2g: false,
    cproModuleDisplayName: 'France - Factur-X Chorus Pro',
  };

  test('a complete partner set has no constraint', () => {
    expect(getExportConstraints(base)).toEqual({});
  });

  test('missing routing or preferred identifier adds one constraint per partner', () => {
    const constraints = getExportConstraints({
      ...base,
      partners: [
        { partnerType: 'supplier', partner: partner({ routingScheme: null }) },
        {
          partnerType: 'customer',
          partner: partner({ preferredIdentifier: { scheme: null, value: null } }),
        },
      ],
    });
    expect(constraints.ubl_21_fr_supplier_pdp_identifier_required).toBe(
      "The following partner's French e-invoicing identifier is missing: SUPER FRENCH PARTNER",
    );
    expect(constraints.ubl_21_fr_customer_siret_required).toBe(
      "The following partner's SIREN or SIRET is missing: SUPER FRENCH PARTNER",
    );
  });

  test('a credit note needs its original invoice; the key reuses the last partner type', () => {
    const constraints = getExportConstraints({
      ...base,
      documentType: 'credit_note',
      reversedEntryName: null,
      reversedEntryDate: null,
    });
    expect(constraints.ubl_21_fr_customer_refund_invoice_reference).toBe(
      'You cannot create a Credit Note without an original invoice: INV/2025/001',
    );
    expect(
      getExportConstraints({
        ...base,
        documentType: 'credit_note',
        reversedEntryName: 'INV/1',
        reversedEntryDate: '2025-01-01',
      }),
    ).toEqual({});
  });

  test('a B2G customer without the module adds the module constraint', () => {
    const constraints = getExportConstraints({ ...base, customerIsB2g: true });
    expect(constraints.ubl_21_fr_cpro_module_missing).toBe(
      "This partner is behind Chorus PRO. Please install the module 'France - Factur-X Chorus Pro'",
    );
    expect(
      getExportConstraints({ ...base, customerIsB2g: true, customerCanInvoiceB2g: true }),
    ).toEqual({});
  });

  test('the export filename replaces slashes', () => {
    expect(getUblExportFilename('INV/2025/001')).toBe('INV_2025_001_ubl_21_fr.xml');
  });
});

describe('UBL header decisions (account_edi_xml_ubl_21_fr.py:70-186)', () => {
  const notesInput = {
    isFrenchCompany: true,
    paymentTermNotePlaintext: null,
    earlyDiscount: false,
    hasTaxUnit: false,
  };

  test('notes are listified, extended with #CODE# defaults and capped at 1024', () => {
    const notes = getUblNotes({ _text: 'existing' }, notesInput);
    expect(notes[0]).toEqual({ _text: 'existing' });
    expect(notes[1]).toEqual({
      _text:
        '#PMT#In the event of late payment, a flat-rate fee of €40 for collection costs will be charged (Articles L.441-10 and D.441-5 of the Code de commerce).',
    });
    expect(notes.map((note) => note._text.slice(0, 4))).toEqual(['exis', '#PMT', '#PMD', '#AAB']);

    const longNotes = getUblNotes({ _text: 'x'.repeat(1025) }, notesInput);
    expect(longNotes[0]._text.length).toBe(1024);
  });

  test('type codes: downpayment invoice 386, downpayment credit note 503', () => {
    expect(getInvoiceTypeCode('invoice', true, '380')).toBe(386);
    expect(getInvoiceTypeCode('credit_note', true, '381')).toBe(503);
    expect(getInvoiceTypeCode('invoice', false, '380')).toBe('380');
    expect(getInvoiceTypeCode('credit_note', false, '381')).toBe('381');
  });

  test('billing references', () => {
    expect(
      getCreditNoteBillingReference({
        documentType: 'credit_note',
        reversedEntryName: 'INV/1',
        reversedEntryDate: '2025-01-01',
      }),
    ).toEqual({ id: 'INV/1', issueDate: '2025-01-01' });
    expect(
      getCreditNoteBillingReference({ documentType: 'invoice', reversedEntryName: 'INV/1' }),
    ).toBeNull();
    const moves = [
      { name: 'DP/1', invoiceDate: '2025-01-01' },
      { name: 'DP/2', invoiceDate: '2025-02-01' },
    ];
    expect(getDownpaymentBillingReferences('B4', moves)).toEqual([
      { id: 'DP/1', issueDate: '2025-01-01' },
      { id: 'DP/2', issueDate: '2025-02-01' },
    ]);
    expect(getDownpaymentBillingReferences('S4', moves)).toHaveLength(2);
    expect(getDownpaymentBillingReferences('M4', moves)).toHaveLength(2);
    expect(getDownpaymentBillingReferences('B1', moves)).toBeNull();
  });

  test('due dates', () => {
    expect(
      getInvoiceDueDate({
        profileId: 'B2',
        documentType: 'invoice',
        paymentDate: '2025-03-01',
        invoiceDate: '2025-01-01',
      }),
    ).toBe('2025-03-01');
    expect(
      getInvoiceDueDate({
        profileId: 'S2',
        documentType: 'invoice',
        paymentDate: null,
        invoiceDate: '2025-01-01',
      }),
    ).toBe('2025-01-01');
    expect(
      getInvoiceDueDate({
        profileId: 'B2',
        documentType: 'credit_note',
        paymentDate: '2025-03-01',
        invoiceDate: '2025-01-01',
      }),
    ).toBeNull();
    expect(
      getPaymentMeansDueDate({
        profileId: 'B2',
        documentType: 'credit_note',
        paymentDate: null,
        invoiceDate: '2025-01-01',
      }),
    ).toBe('2025-01-01');
    expect(
      getPaymentMeansDueDate({
        profileId: 'B2',
        documentType: 'invoice',
        paymentDate: '2025-03-01',
        invoiceDate: '2025-01-01',
      }),
    ).toBeNull();
  });

  test('B2G header references', () => {
    expect(getB2gHeaderReferences({ buyerReference: 'BR', purchaseOrderReference: 'PO' })).toEqual({
      buyerReference: { 'cbc:BuyerReference': { _text: 'BR' } },
      orderReference: { 'cac:OrderReference': { 'cbc:ID': { _text: 'PO' } } },
    });
    expect(getB2gHeaderReferences({})).toEqual({});
  });
});
