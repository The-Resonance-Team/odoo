import { describe, expect, test } from 'bun:test';

import type { XmlNode } from '@odoo/addon-account-edi-ubl-cii';

import {
  getAeCreditNoteDocumentValues,
  getAeDeliveryNode,
  getAeInvoiceDocumentValues,
  getAeInvoicePeriodNode,
  getAeTaxExchangeRateNode,
  roundHalfEven,
} from '@odoo/addon-l10n-ae-ubl-pint';

// Ported from odoo-old/addons/l10n_ae_ubl_pint/models/account_edi_xml_pint_ae.py
// (Odoo 20 @ 67611077d3ee).

describe('roundHalfEven (account_edi_xml_pint_ae.py:453)', () => {
  test('halfway cases round to even, like Python round()', () => {
    expect(roundHalfEven(2.5, 0)).toBe(2);
    expect(roundHalfEven(3.5, 0)).toBe(4);
    expect(roundHalfEven(-2.5, 0)).toBe(-2);
  });

  test('the binary value decides a decimal tie', () => {
    expect(roundHalfEven(2.675, 2)).toBe(2.67);
    expect(roundHalfEven(1.005, 2)).toBe(1);
  });

  test('the exports exchange rate is 3.6725', () => {
    expect(roundHalfEven(1 / (1 / 3.6725), 6)).toBe(3.6725);
  });
});

describe('invoice document values (account_edi_xml_pint_ae.py:380-387)', () => {
  test('UUID and ProfileExecutionID are always written', () => {
    expect(getAeInvoiceDocumentValues({}, { uuid: 'u-1', transactionTypeCode: false })).toEqual({
      'cbc:UUID': { _text: 'u-1' },
      'cbc:ProfileExecutionID': { _text: '00000000' },
    });
  });

  test('the Beneficiary and Principal blocks are added when set', () => {
    // free_trade_zone.xml:81-85 and disclosed_agent_billing.xml.
    expect(
      getAeInvoiceDocumentValues(
        {},
        {
          uuid: 'u-1',
          transactionTypeCode: '10000001',
          beneficiaryId: '189098765401003',
          principalId: '155667745601003',
        },
      ),
    ).toEqual({
      'cbc:UUID': { _text: 'u-1' },
      'cbc:ProfileExecutionID': { _text: '10000001' },
      'cac:BuyerCustomerParty': {
        'cac:Party': { 'cac:PartyIdentification': { 'cbc:ID': { _text: '189098765401003' } } },
      },
      'cac:SellerSupplierParty': {
        'cac:Party': { 'cac:PartyIdentification': { 'cbc:ID': { _text: '155667745601003' } } },
      },
    });
  });

  test('other document keys are kept', () => {
    expect(
      getAeInvoiceDocumentValues({ 'cbc:ID': { _text: 'INV/1' } }, { uuid: 'u-1' }),
    ).toMatchObject({ 'cbc:ID': { _text: 'INV/1' } });
  });
});

describe('credit note document values (account_edi_xml_pint_ae.py:389-404)', () => {
  test('the reason and the reversed invoice are written', () => {
    expect(
      getAeCreditNoteDocumentValues(
        { 'cac:BillingReference': [] },
        {
          uuid: 'u-1',
          transactionTypeCode: '00000001',
          creditNoteReason: 'DL8.61.1.A',
          reversedEntryName: 'INV/2025/00002',
        },
      ),
    ).toEqual({
      'cbc:UUID': { _text: 'u-1' },
      'cbc:ProfileExecutionID': { _text: '00000001' },
      'cac:DiscrepancyResponse': { 'cbc:ResponseCode': { _text: 'DL8.61.1.A' } },
      'cac:BillingReference': [
        { 'cac:InvoiceDocumentReference': { 'cbc:ID': { _text: 'INV/2025/00002' } } },
      ],
    });
  });

  test('a Volume Discount reason clears the references', () => {
    expect(
      getAeCreditNoteDocumentValues(
        {
          'cac:BillingReference': [
            { 'cac:InvoiceDocumentReference': { 'cbc:ID': { _text: 'INV/1' } } },
          ],
        },
        { uuid: 'u-1', creditNoteReason: 'VD', reversedEntryName: 'INV/2' },
      )['cac:BillingReference'],
    ).toEqual([]);
  });
});

describe('tax exchange rate (account_edi_xml_pint_ae.py:435-461)', () => {
  const documentNode = { 'cbc:ID': { _text: 'INV/2025/00001' } };

  test('the same currency leaves the document untouched', () => {
    expect(
      getAeTaxExchangeRateNode(documentNode, {
        documentCurrency: 'AED',
        companyCurrency: 'AED',
        invoiceCurrencyRate: 1,
        invoiceDate: '2025-03-05',
        amountTotalSigned: 1050,
      }),
    ).toEqual(documentNode);
  });

  test('a foreign currency writes the rate and the AED total', () => {
    // exports.xml:107-112 and :12-15.
    const node = getAeTaxExchangeRateNode(documentNode, {
      documentCurrency: 'USD',
      companyCurrency: 'AED',
      invoiceCurrencyRate: 1 / 3.6725,
      invoiceDate: '2025-03-05',
      amountTotalSigned: -3672.5,
    });
    expect(node['cac:TaxExchangeRate']).toEqual({
      'cbc:SourceCurrencyCode': { _text: 'USD' },
      'cbc:TargetCurrencyCode': { _text: 'AED' },
      'cbc:CalculationRate': { _text: 3.6725 },
      'cbc:Date': { _text: '2025-03-05' },
    });
    expect(node['cac:AdditionalDocumentReference']).toEqual([
      {
        'cbc:ID': { _text: 'aedtotal-incl-vat' },
        'cbc:DocumentTypeCode': { _text: 'aedtotal-incl-vat' },
        'cbc:DocumentDescription': { _text: '3672.50' },
      },
    ]);
  });

  test('no rate keeps the falsy rate, as Odoo and-round does', () => {
    expect(
      getAeTaxExchangeRateNode(documentNode, {
        documentCurrency: 'USD',
        companyCurrency: 'AED',
        invoiceCurrencyRate: false,
      })['cac:TaxExchangeRate'],
    ).toMatchObject({ 'cbc:CalculationRate': { _text: false } });
  });
});

describe('delivery terms (account_edi_xml_pint_ae.py:680-694)', () => {
  test('no incoterm leaves the delivery node alone', () => {
    expect(getAeDeliveryNode({ 'cac:DeliveryLocation': {} }, null)).toEqual({
      'cac:DeliveryLocation': {},
    });
    expect(getAeDeliveryNode(undefined, 'CIF')).toBeNull();
  });

  test('an incoterm is added under every delivery node', () => {
    const expected = {
      'cac:DeliveryLocation': {},
      'cac:DeliveryTerms': { 'cbc:ID': { _text: 'CIF' } },
    };
    expect(getAeDeliveryNode({ 'cac:DeliveryLocation': {} }, 'CIF')).toEqual(expected);
    expect(getAeDeliveryNode([{ 'cac:DeliveryLocation': {} }], 'CIF')).toEqual([expected]);
  });
});

describe('invoice period (account_edi_xml_pint_ae.py:696-728)', () => {
  const basePeriod: XmlNode = {};

  test('no Summary and no billing frequency leaves the period alone', () => {
    expect(
      getAeInvoicePeriodNode(basePeriod, {
        transactionTypeCodes: [],
        billingFrequency: null,
        linePeriods: [],
      }),
    ).toEqual({});
  });

  test('a billing frequency writes the invoice date when no line has a period', () => {
    // test_export_billing_frequency (test_export_pint_ae.py).
    expect(
      getAeInvoicePeriodNode(basePeriod, {
        transactionTypeCodes: [],
        billingFrequency: 'OTH',
        linePeriods: [],
        invoiceDate: '2025-03-05',
      }),
    ).toEqual({
      'cbc:StartDate': { _text: '2025-03-05' },
      'cbc:EndDate': { _text: '2025-03-05' },
      'cbc:DescriptionCode': { _text: 'OTH' },
    });
  });

  test('a Summary invoice writes the period even without a frequency', () => {
    expect(
      getAeInvoicePeriodNode(basePeriod, {
        transactionTypeCodes: ['00010000'],
        linePeriods: [],
        invoiceDate: '2025-03-05',
      })['cbc:DescriptionCode'],
    ).toEqual({ _text: null });
  });

  test('every line period gives the earliest start and latest end', () => {
    expect(
      getAeInvoicePeriodNode(basePeriod, {
        transactionTypeCodes: [],
        billingFrequency: 'MTH',
        linePeriods: [
          { startDate: '2025-01-03', endDate: '2025-01-10' },
          { startDate: '2025-01-01', endDate: '2025-01-02' },
        ],
        deliveryDate: '2025-02-01',
        invoiceDate: '2025-03-05',
      }),
    ).toMatchObject({
      'cbc:StartDate': { _text: '2025-01-01' },
      'cbc:EndDate': { _text: '2025-01-10' },
    });
  });

  test('a partial line period falls back to the delivery date', () => {
    expect(
      getAeInvoicePeriodNode(basePeriod, {
        transactionTypeCodes: [],
        billingFrequency: 'MTH',
        linePeriods: [{ startDate: '2025-01-03', endDate: null }],
        deliveryDate: '2025-02-01',
        invoiceDate: '2025-03-05',
      }),
    ).toMatchObject({
      'cbc:StartDate': { _text: '2025-02-01' },
      'cbc:EndDate': { _text: '2025-02-01' },
    });
  });
});
