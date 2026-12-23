import { describe, expect, test } from 'bun:test';

import {
  JO_POS_CURRENCY,
  joPosConfigVals,
  joPosCurrencyName,
  joPosFormatFloat,
  joPosHeaderValues,
  joPosSanitizePhone,
  joPosTaxCategoryCode,
} from '@odoo/addon-l10n-jo-edi-pos';

// Ported from odoo-old/addons/l10n_jo_edi_pos/models/pos_edi_ubl_21_jo.py
// (Odoo 20 @ 67611077d3ee). The XML expectations are transcribed from the
// Jordan test files (l10n_jo_edi/tests/test_files/type_*.xml) where the POS
// values match the invoice ones.

describe('9-decimal currency and formatting (pos_edi_ubl_21_jo.py:25-27, 53-65)', () => {
  test('the POS currency is the JOD namespace at 9 decimals', () => {
    expect(JO_POS_CURRENCY.name).toBe('JOD');
    expect(JO_POS_CURRENCY.rounding).toBe(1e-9);
    expect(JO_POS_CURRENCY.decimalPlaces).toBe(9);
    expect(JO_POS_CURRENCY.round(1.0000000004)).toBe(1);
    expect(JO_POS_CURRENCY.isZero(1e-10)).toBe(true);
    expect(JO_POS_CURRENCY.isZero(1e-8)).toBe(false);
  });

  test('format_float keeps 3 to 9 decimals', () => {
    expect(joPosFormatFloat(100)).toBe('100.000');
    expect(joPosFormatFloat(1.5)).toBe('1.500');
    expect(joPosFormatFloat(0)).toBe('0.000');
    expect(joPosFormatFloat(0.000000001)).toBe('0.000000001');
    expect(joPosFormatFloat(100.1234567894)).toBe('100.123456789');
  });

  test('tax category code: exempt Z, taxed S, zero O', () => {
    expect(joPosTaxCategoryCode({ amount: 10, isExempt: true })).toBe('Z');
    expect(joPosTaxCategoryCode({ amount: 10, isExempt: false })).toBe('S');
    expect(joPosTaxCategoryCode({ amount: 0, isExempt: false })).toBe('O');
    expect(joPosTaxCategoryCode(null)).toBe('O');
  });

  test('phone sanitizing keeps at most 15 digits', () => {
    expect(joPosSanitizePhone('+962 795-5585-949')).toBe('9627955585949');
    expect(joPosSanitizePhone('12345678901234567890')).toBe('123456789012345');
    expect(joPosSanitizePhone(null)).toBe('');
  });

  test('the currency name is JO', () => {
    expect(joPosCurrencyName()).toBe('JO');
  });
});

describe('POS config flags (pos_edi_ubl_21_jo.py:44-61)', () => {
  test('the base document type decides is_refund before being overwritten', () => {
    expect(joPosConfigVals({ documentType: 'credit_note', taxPayerType: null })).toEqual({
      documentType: 'invoice',
      fixedTaxesAsAllowanceCharges: false,
      isRefund: true,
      isSales: false,
      isIncome: false,
    });
    expect(joPosConfigVals({ documentType: 'invoice', taxPayerType: null }).isRefund).toBe(false);
  });

  test('sales and income flags follow the taxpayer type exactly', () => {
    expect(joPosConfigVals({ documentType: null, taxPayerType: 'sales' })).toMatchObject({
      isSales: true,
      isIncome: false,
    });
    expect(joPosConfigVals({ documentType: null, taxPayerType: 'income' })).toMatchObject({
      isSales: false,
      isIncome: true,
    });
    expect(joPosConfigVals({ documentType: null, taxPayerType: 'special' })).toMatchObject({
      isSales: false,
      isIncome: false,
    });
  });
});

describe('POS header (pos_edi_ubl_21_jo.py:167-192)', () => {
  const base = {
    orderName: 'TestEIN022',
    uuid: 'uuid-1',
    dateOrder: '2023-11-10 12:34:56',
    testingMode: false,
    isRefund: false,
    paymentMethodCode: '022',
    note: 'Test General',
    currencyName: 'JOD',
    orderId: 7,
  } as const;

  test('invoice header values', () => {
    const header = joPosHeaderValues(base);
    expect(header['cbc:ProfileID']).toEqual({ _text: 'reporting:1.0' });
    expect(header['cbc:ID']).toEqual({ _text: 'TestEIN022' });
    expect(header['cbc:UUID']).toEqual({ _text: 'uuid-1' });
    expect(header['cbc:IssueDate']).toEqual({ _text: '2023-11-10' });
    expect(header['cbc:InvoiceTypeCode']).toEqual({ _text: 388, name: '022' });
    expect(header['cbc:Note']).toEqual({ _text: 'Test General' });
    expect(header['cbc:DocumentCurrencyCode']).toEqual({ _text: 'JOD' });
    expect(header['cbc:TaxCurrencyCode']).toEqual({ _text: 'JOD' });
    expect(header['cac:BillingReference']).toBeNull();
    expect(header['cac:AdditionalDocumentReference']).toEqual({
      'cbc:ID': { _text: 'ICV' },
      'cbc:UUID': { _text: 7 },
    });
  });

  test('testing mode pins the issue date to 2020-01-01', () => {
    expect(joPosHeaderValues({ ...base, testingMode: true })['cbc:IssueDate']).toEqual({
      _text: '2020-01-01',
    });
  });

  test('refund header: code 381 and the refunded order reference', () => {
    const header = joPosHeaderValues({
      ...base,
      isRefund: true,
      refundedOrder: { name: 'EIN/998833/0', uuid: 'uuid-9', amountTotal: -990 },
    });
    expect(header['cbc:InvoiceTypeCode']).toEqual({ _text: 381, name: '022' });
    expect(header['cac:BillingReference']).toEqual({
      'cac:InvoiceDocumentReference': {
        'cbc:ID': { _text: 'EIN_998833_0' },
        'cbc:UUID': { _text: 'uuid-9' },
        'cbc:DocumentDescription': { _text: '990.000' },
      },
    });
  });

  test('order names have their slashes replaced', () => {
    expect(joPosHeaderValues({ ...base, orderName: 'EIN/998833/0' })['cbc:ID']).toEqual({
      _text: 'EIN_998833_0',
    });
  });
});
