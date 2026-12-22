import { describe, expect, test } from 'bun:test';

import {
  getCiiBusinessProcessNode,
  getCiiDateTimeNode,
  getCiiIncludedNoteNodes,
  truncateCiiNoteNodes,
  truncateCiiItemName,
  truncateCiiAddressNode,
  getCiiDownpaymentDocumentNode,
  getCiiReferencedDocumentNodes,
  getCiiConstraints,
  getCiiSellerTradePartyGlobalId,
  getCiiTaxRepresentativeNode,
  getCiiImportDocumentAmountSign,
} from '../index';

describe('CII business process and dates (account_edi_cii.py:9-28)', () => {
  test('the profile id is a business process only for the PDP', () => {
    expect(getCiiBusinessProcessNode({ proxyType: 'pdp', profileId: 'B1' })).toEqual({
      'ram:BusinessProcessSpecifiedDocumentContextParameter': {
        'ram:ID': { _text: 'B1' },
      },
    });
    expect(getCiiBusinessProcessNode({ proxyType: 'peppol', profileId: 'B1' })).toBeNull();
  });

  test('date-time node uses format 102', () => {
    expect(getCiiDateTimeNode('2025-09-01')).toEqual({
      'udt:DateTimeString': { _text: '20250901', format: '102' },
    });
    expect(getCiiDateTimeNode(null)).toEqual({ 'udt:DateTimeString': null });
  });
});

describe('CII notes and caps (account_edi_cii.py:200-211; account_edi_xml_cii_facturx.py:25-68)', () => {
  test('invoice note first, then default notes with their subject code', () => {
    expect(
      getCiiIncludedNoteNodes({
        invoiceNote: 'Test narration',
        defaultNotes: { PMT: 'pay', AAB: 'no discount' },
      }),
    ).toEqual([
      { 'ram:Content': { _text: 'Test narration' } },
      { 'ram:Content': { _text: 'pay' }, 'ram:SubjectCode': { _text: 'PMT' } },
      { 'ram:Content': { _text: 'no discount' }, 'ram:SubjectCode': { _text: 'AAB' } },
    ]);
    expect(getCiiIncludedNoteNodes({ invoiceNote: null, defaultNotes: {} })).toEqual([]);
  });

  test('notes are capped at 1024 characters', () => {
    const [node] = truncateCiiNoteNodes([{ 'ram:Content': { _text: 'x'.repeat(1025) } }]);
    expect(((node['ram:Content'] as Record<string, unknown>)._text as string).length).toBe(1024);
    // Nodes without a string content are returned unchanged.
    const empty = { 'ram:Content': {} };
    expect(truncateCiiNoteNodes([empty])[0]).toEqual(empty);
  });

  test('item name is capped at 255', () => {
    const node = truncateCiiItemName({ 'ram:Name': { _text: 'n'.repeat(300) } });
    expect(((node['ram:Name'] as Record<string, unknown>)._text as string).length).toBe(255);
  });

  test('address lines are capped at 255 and the postcode at 10', () => {
    const node = truncateCiiAddressNode({
      'ram:LineOne': { _text: 'a'.repeat(300) },
      'ram:LineTwo': { _text: 'b' },
      'ram:CityName': { _text: 'Paris' },
      'ram:PostcodeCode': { _text: '12345678901' },
    });
    expect(((node['ram:LineOne'] as Record<string, unknown>)._text as string).length).toBe(255);
    expect((node['ram:LineTwo'] as Record<string, unknown>)._text).toBe('b');
    expect((node['ram:CityName'] as Record<string, unknown>)._text).toBe('Paris');
    expect((node['ram:PostcodeCode'] as Record<string, unknown>)._text).toBe('1234567890');
  });
});

describe('CII downpayment documents (account_edi_cii.py:17-48)', () => {
  const base = {
    isDownpayment: true,
    proxyType: 'pdp',
    moveType: 'out_invoice',
    name: 'DP/2025/001',
    invoiceDate: '2025-09-01',
    includedNotes: [{ 'ram:Content': { _text: 'note' } }],
  };

  test('downpayments are 386 on invoices and 503 on credit notes, PDP only', () => {
    expect(getCiiDownpaymentDocumentNode(base)).toEqual({
      'ram:ID': { _text: 'DP/2025/001' },
      'ram:TypeCode': { _text: '386' },
      'ram:IssueDateTime': { 'udt:DateTimeString': { _text: '20250901', format: '102' } },
      'ram:IncludedNote': [{ 'ram:Content': { _text: 'note' } }],
    });
    expect(
      (
        getCiiDownpaymentDocumentNode({ ...base, moveType: 'out_refund' }) as Record<
          string,
          Record<string, unknown>
        >
      )['ram:TypeCode']._text,
    ).toBe('503');
    expect(getCiiDownpaymentDocumentNode({ ...base, isDownpayment: false })).toBeNull();
    expect(getCiiDownpaymentDocumentNode({ ...base, proxyType: 'peppol' })).toBeNull();
  });

  test('final invoices reference their downpayments for B4, S4 and M4', () => {
    const moves = [{ name: 'DP/1', invoiceDate: '2025-01-01', moveType: 'out_invoice' }];
    expect(
      getCiiReferencedDocumentNodes({ profileId: 'B4', proxyType: 'pdp', downpaymentMoves: moves }),
    ).toEqual([
      {
        'ram:IssuerAssignedID': { _text: 'DP/1' },
        'ram:FormattedIssueDateTime': {
          'qdt:DateTimeString': { _text: '20250101', format: '102' },
        },
        'ram:TypeCode': { _text: 386 },
      },
    ]);
    expect(
      (
        getCiiReferencedDocumentNodes({
          profileId: 'S4',
          proxyType: 'pdp',
          downpaymentMoves: [{ name: 'DP/2', invoiceDate: '2025-02-01', moveType: 'out_refund' }],
        }) as Record<string, Record<string, unknown>>[]
      )[0]['ram:TypeCode']._text,
    ).toBe(503);
    expect(
      getCiiReferencedDocumentNodes({ profileId: 'M4', proxyType: 'pdp', downpaymentMoves: moves }),
    ).toHaveLength(1);
    expect(
      getCiiReferencedDocumentNodes({ profileId: 'B1', proxyType: 'pdp', downpaymentMoves: moves }),
    ).toBeNull();
    expect(
      getCiiReferencedDocumentNodes({
        profileId: 'B4',
        proxyType: 'peppol',
        downpaymentMoves: moves,
      }),
    ).toBeNull();
  });
});

describe('CII constraints and tax unit (account_edi_cii.py:49-84; account_edi_xml_cii_facturx.py:69-107)', () => {
  test('PDP requires the narration and both routing identifiers', () => {
    const constraints = getCiiConstraints({
      proxyType: 'pdp',
      invoice: { narration: 'note' },
      buyer: { routing_scheme: '0225', routing_endpoint: '123' },
      seller: { routing_scheme: '0225', routing_endpoint: '456' },
    });
    expect(Object.keys(constraints)).toEqual([
      'narration',
      'buyer_peppol_eas',
      'buyer_peppol_endpoint',
      'seller_peppol_eas',
      'seller_peppol_endpoint',
    ]);
    expect(Object.values(constraints).every((check) => check.ok)).toBe(true);
    const missing = getCiiConstraints({ proxyType: 'pdp', invoice: {}, buyer: {}, seller: {} });
    expect(missing.narration).toEqual({ ok: false, fieldNames: ['narration'], message: null });
    expect(missing.buyer_peppol_eas.ok).toBe(false);
    expect(getCiiConstraints({ proxyType: 'peppol', invoice: {}, buyer: {}, seller: {} })).toEqual(
      {},
    );
  });

  test('tax unit SIREN and representative party', () => {
    expect(getCiiSellerTradePartyGlobalId({ hasTaxUnit: true, taxUnitSiren: '567740408' })).toEqual(
      {
        _text: '567740408',
        schemeID: '0231',
      },
    );
    expect(
      getCiiSellerTradePartyGlobalId({ hasTaxUnit: false, taxUnitSiren: '567740408' }),
    ).toBeNull();
    expect(
      getCiiTaxRepresentativeNode({
        hasTaxUnit: true,
        taxUnitName: 'company_1_data',
        taxUnitVat: 'FR05677404089',
        addressNode: { 'ram:PostalTradeAddress': {} },
      }),
    ).toEqual({
      'ram:SellerTaxRepresentativeTradeParty': {
        'ram:Name': { _text: 'company_1_data' },
        'ram:PostalTradeAddress': { 'ram:PostalTradeAddress': {} },
        'ram:SpecifiedTaxRegistration': [{ 'ram:ID': { _text: 'FR05677404089', schemeID: 'VA' } }],
      },
    });
    expect(
      getCiiTaxRepresentativeNode({
        hasTaxUnit: false,
        taxUnitName: 'x',
        taxUnitVat: 'y',
        addressNode: {},
      }),
    ).toBeNull();
  });
});

describe('CII import amount sign (account_edi_xml_cii_facturx.py:108-123)', () => {
  test('the generic decision wins when present', () => {
    expect(
      getCiiImportDocumentAmountSign({
        fallback: { moveType: 'refund', qtyFactor: 1 },
        typeCode: '503',
        grandTotalAmount: null,
      }),
    ).toEqual({ moveType: 'refund', qtyFactor: 1 });
  });

  test('503 is a refund and 386 depends on the grand total sign', () => {
    expect(
      getCiiImportDocumentAmountSign({ fallback: null, typeCode: '503', grandTotalAmount: null }),
    ).toEqual({
      moveType: 'refund',
      qtyFactor: 1,
    });
    expect(
      getCiiImportDocumentAmountSign({ fallback: null, typeCode: '386', grandTotalAmount: -10 }),
    ).toEqual({
      moveType: 'refund',
      qtyFactor: -1,
    });
    expect(
      getCiiImportDocumentAmountSign({ fallback: null, typeCode: '386', grandTotalAmount: 10 }),
    ).toEqual({
      moveType: 'invoice',
      qtyFactor: 1,
    });
    expect(
      getCiiImportDocumentAmountSign({ fallback: null, typeCode: '386', grandTotalAmount: null }),
    ).toEqual({
      moveType: 'invoice',
      qtyFactor: 1,
    });
    expect(
      getCiiImportDocumentAmountSign({ fallback: null, typeCode: '380', grandTotalAmount: 10 }),
    ).toBeNull();
    expect(
      getCiiImportDocumentAmountSign({ fallback: null, typeCode: null, grandTotalAmount: 10 }),
    ).toBeNull();
  });
});
