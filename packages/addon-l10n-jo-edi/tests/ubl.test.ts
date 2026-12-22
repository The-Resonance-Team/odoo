import { describe, expect, test } from 'bun:test';

import {
  JO_CURRENCY,
  JO_MAX_DP,
  joAddressNode,
  joCustomerContactNode,
  joFormatFloat,
  joInvoiceConfigVals,
  joInvoiceHeaderValues,
  joPartyNode,
  joPaymentMeansNode,
  joSanitizePhone,
  joSellerSupplierPartyNode,
  joTaxCategoryCode,
  joTaxCategoryNode,
} from '@odoo/addon-l10n-jo-edi';

describe('Jordan UBL values', () => {
  test('the 9-decimal currency rounds and compares at JO_MAX_DP', () => {
    expect(JO_MAX_DP).toBe(9);
    expect(JO_CURRENCY.name).toBe('JO');
    expect(JO_CURRENCY.rounding).toBe(1e-9);
    expect(JO_CURRENCY.decimalPlaces).toBe(9);
    expect(JO_CURRENCY.round(1.0000000004)).toBe(1);
    expect(JO_CURRENCY.isZero(1e-10)).toBe(true);
    expect(JO_CURRENCY.isZero(1e-8)).toBe(false);
  });

  test('format_float keeps 3 to 9 decimals, trailing zeros dropped', () => {
    expect(joFormatFloat(100)).toBe('100.000');
    expect(joFormatFloat(1.5)).toBe('1.500');
    expect(joFormatFloat(0)).toBe('0.000');
    expect(joFormatFloat(-2.25)).toBe('-2.250');
    expect(joFormatFloat(0.000000001)).toBe('0.000000001');
    expect(joFormatFloat(100.1234567894)).toBe('100.123456789');
    expect(joFormatFloat(1.234567891234)).toBe('1.234567891');
  });

  test('tax category code: exempt Z, taxed S, zero O', () => {
    expect(joTaxCategoryCode({ amount: 10, isExempt: true })).toBe('Z');
    expect(joTaxCategoryCode({ amount: 10, isExempt: false })).toBe('S');
    expect(joTaxCategoryCode({ amount: 0, isExempt: false })).toBe('O');
    expect(joTaxCategoryCode(null)).toBe('O');
  });

  test('phone sanitizing keeps at most 15 digits', () => {
    expect(joSanitizePhone('+962 795-5585-949')).toBe('9627955585949');
    expect(joSanitizePhone('12345678901234567890')).toBe('123456789012345');
    expect(joSanitizePhone(null)).toBe('');
    expect(joSanitizePhone('(06) 123 4567')).toBe('061234567');
  });

  test('the invoice config forces invoices and keeps fixed taxes as taxes', () => {
    expect(joInvoiceConfigVals()).toEqual({
      documentType: 'invoice',
      fixedTaxesAsAllowanceCharges: false,
    });
  });

  test('header of a sales invoice (type_3.xml)', () => {
    const header = joInvoiceHeaderValues({
      invoiceName: 'TestEIN022',
      uuid: 'uuid-1',
      invoiceId: 7,
      moveType: 'out_invoice',
      invoiceType: 'local',
      journalType: 'bank',
      taxPayerType: 'sales',
      currencyName: 'JOD',
    });
    expect(header['cbc:UBLVersionID']).toBeNull();
    expect(header['cbc:ProfileID']).toEqual({ _text: 'reporting:1.0' });
    expect(header['cbc:ID']).toEqual({ _text: 'TestEIN022' });
    expect(header['cbc:UUID']).toEqual({ _text: 'uuid-1' });
    expect(header['cbc:DueDate']).toBeNull();
    expect(header['cbc:InvoiceTypeCode']).toEqual({ _text: '388', name: '022' });
    expect(header['cbc:DocumentCurrencyCode']).toEqual({ _text: 'JOD' });
    expect(header['cbc:TaxCurrencyCode']).toEqual({ _text: 'JOD' });
    expect(header['cbc:BuyerReference']).toBeNull();
    expect(header['cac:OrderReference']).toBeNull();
    expect(header['cac:BillingReference']).toBeUndefined();
    expect(header['cac:AdditionalDocumentReference']).toEqual({
      'cbc:ID': { _text: 'ICV' },
      'cbc:UUID': { _text: 7 },
    });
  });

  test('header of a refund (type_4.xml): code 381 and the reversed invoice reference', () => {
    const header = joInvoiceHeaderValues({
      invoiceName: 'TestEIN022R',
      uuid: 'uuid-2',
      invoiceId: 8,
      moveType: 'out_refund',
      invoiceType: 'local',
      journalType: 'bank',
      taxPayerType: 'sales',
      currencyName: 'USD',
      reversedEntry: { name: 'TestEIN022', uuid: 'uuid-1', amountTotal: -990 },
    });
    expect(header['cbc:InvoiceTypeCode']).toEqual({ _text: '381', name: '022' });
    expect(header['cac:BillingReference']).toEqual({
      'cac:InvoiceDocumentReference': {
        'cbc:ID': { _text: 'TestEIN022' },
        'cbc:UUID': { _text: 'uuid-1' },
        'cbc:DocumentDescription': { _text: '990.000' },
      },
    });
  });

  test('header ids replace slashes', () => {
    const header = joInvoiceHeaderValues({
      invoiceName: 'EIN/998833/0',
      uuid: null,
      invoiceId: 1,
      moveType: 'out_invoice',
      invoiceType: null,
      journalType: null,
      taxPayerType: null,
      currencyName: 'JOD',
      reversedEntry: { name: 'EIN/1', uuid: null, amountTotal: 0 },
    });
    expect(header['cbc:ID']).toEqual({ _text: 'EIN_998833_0' });
    expect(header['cbc:InvoiceTypeCode']).toEqual({ _text: '388', name: '021' });
    const billing = header['cac:BillingReference'] as Record<string, Record<string, unknown>>;
    expect(billing['cac:InvoiceDocumentReference']!['cbc:ID']).toEqual({ _text: 'EIN_1' });
  });

  test('address node reports only postal zone, state and country', () => {
    expect(joAddressNode({ zip: '94538', stateCode: 'JO-AZ', countryCode: 'JO' })).toEqual({
      'cbc:PostalZone': { _text: '94538' },
      'cbc:CountrySubentityCode': { _text: 'JO-AZ' },
      'cac:Country': { 'cbc:IdentificationCode': { _text: 'JO' } },
    });
  });

  test('party node of a customer (type_3.xml)', () => {
    const partner = {
      vat: '54321',
      countryCode: 'JO',
      name: 'Ahmad',
      zip: '94538',
      stateCode: 'JO-AZ',
    };
    expect(joPartyNode(partner, 'customer')).toEqual({
      'cac:PartyIdentification': {
        'cbc:ID': { _text: '54321', schemeID: 'TN' },
      },
      'cac:PostalAddress': {
        'cbc:PostalZone': { _text: '94538' },
        'cbc:CountrySubentityCode': { _text: 'JO-AZ' },
        'cac:Country': { 'cbc:IdentificationCode': { _text: 'JO' } },
      },
      'cac:PartyTaxScheme': {
        'cbc:CompanyID': { _text: '54321' },
        'cac:TaxScheme': { 'cbc:ID': { _text: 'VAT' } },
      },
      'cac:PartyLegalEntity': {
        'cbc:RegistrationName': { _text: 'Ahmad' },
      },
    });
  });

  test('supplier party has no identification; non-Jordan customer uses PN', () => {
    const partner = {
      vat: null,
      countryCode: 'JO',
      name: 'Jordan Company',
      zip: null,
      stateCode: null,
    };
    expect(joPartyNode(partner, 'supplier')['cac:PartyIdentification']).toBeNull();
    const foreign = joPartyNode({ ...partner, countryCode: 'SA', vat: '/' }, 'customer');
    expect(foreign['cac:PartyIdentification']).toEqual({
      'cbc:ID': { _text: '', schemeID: 'PN' },
    });
  });

  test('customer contact, seller supplier party and payment means', () => {
    expect(joCustomerContactNode('+962 795-5585-949')).toEqual({
      'cac:AccountingContact': {
        'cbc:Telephone': { _text: '9627955585949' },
      },
    });
    expect(joSellerSupplierPartyNode('16683693')).toEqual({
      'cac:SellerSupplierParty': {
        'cac:Party': {
          'cac:PartyIdentification': { 'cbc:ID': { _text: '16683693' } },
        },
      },
    });
    expect(joPaymentMeansNode({ moveType: 'out_invoice', ref: null })).toBeNull();
    expect(
      joPaymentMeansNode({
        moveType: 'out_refund',
        ref: 'Reversal of: TestEIN022, Test/Return',
      }),
    ).toEqual({
      'cac:PaymentMeans': {
        'cbc:PaymentMeansCode': { _text: 10, listID: 'UN/ECE 4461' },
        'cbc:InstructionNote': {
          _text: 'Reversal of: TestEIN022, Test_Return',
        },
      },
    });
  });

  test('tax category node: VAT percent with Percent, other taxes OTH without', () => {
    expect(
      joTaxCategoryNode({
        key: 'p',
        taxCategoryCode: 'S',
        amount: 10,
        amountType: 'percent',
      }),
    ).toEqual({
      'cbc:ID': {
        _text: 'S',
        schemeID: 'UN/ECE 5305',
        schemeAgencyID: '6',
      },
      'cbc:Percent': { _text: 10 },
      'cac:TaxScheme': {
        'cbc:ID': {
          _text: 'VAT',
          schemeID: 'UN/ECE 5153',
          schemeAgencyID: '6',
        },
      },
    });
    expect(
      joTaxCategoryNode({ key: 'f', taxCategoryCode: 'S', amount: 10, amountType: 'fixed' }),
    ).toEqual({
      'cbc:ID': {
        _text: 'S',
        schemeID: 'UN/ECE 5305',
        schemeAgencyID: '6',
      },
      'cbc:Percent': null,
      'cac:TaxScheme': {
        'cbc:ID': {
          _text: 'OTH',
          schemeID: 'UN/ECE 5153',
          schemeAgencyID: '6',
        },
      },
    });
  });
});
