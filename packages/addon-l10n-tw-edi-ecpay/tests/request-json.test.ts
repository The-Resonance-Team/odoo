import { describe, expect, test } from 'bun:test';

import {
  ecpayRelateNumber,
  generateCreateBuyerJson,
  generateInvalidInvoiceJson,
  generatePrintInvoiceJson,
  generateQueryInvoiceInfoJson,
} from '@odoo/addon-l10n-tw-edi-ecpay';

describe('ecpayRelateNumber', () => {
  test('is the first 20 characters of the url-safe base64 uuid bytes', () => {
    expect(ecpayRelateNumber(new Uint8Array(16))).toBe('AAAAAAAAAAAAAAAAAAAA');
    expect(ecpayRelateNumber(Uint8Array.from({ length: 16 }, (_, index) => index))).toBe(
      'AAECAwQFBgcICQoLDA0O',
    );
  });
});

describe('generateCreateBuyerJson', () => {
  test('full buyer document', () => {
    expect(
      generateCreateBuyerJson({
        merchantId: '1234',
        commercialPartner: {
          vat: '24153791',
          name: 'Company',
          email: 'company@x',
          addressInline: 'street七美, 中正區 TPC, Taiwan',
          phone: '+886 123 456 789',
        },
      }),
    ).toEqual({
      MerchantID: '1234',
      Action: 'Add',
      Type: '1',
      Identifier: '24153791',
      CompanyName: 'Company',
      TradingSlang: '24153791',
      ExchangeMode: '0',
      EmailAddress: 'company@x',
      Address: 'street七美, 中正區 TPC, Taiwan',
      TelephoneNumber: '0123456789',
    });
  });

  test('address and phone are omitted when empty', () => {
    const json = generateCreateBuyerJson({
      merchantId: '1234',
      commercialPartner: {
        vat: '24153791',
        name: 'Company',
        email: '',
        addressInline: '',
        phone: '',
      },
    });
    expect(json).not.toHaveProperty('Address');
    expect(json).not.toHaveProperty('TelephoneNumber');
    expect(json.EmailAddress).toBe('');
  });
});

describe('generatePrintInvoiceJson', () => {
  test('picks the B2B or B2C print style and converts the date', () => {
    const common = {
      merchantId: '1234',
      ecpayInvoiceId: 'AB11100099',
      invoiceCreateDate: new Date(Date.UTC(2026, 0, 5, 18, 0, 0)),
      printFormatB2c: '1',
      printFormatB2b: '2',
    };
    expect(generatePrintInvoiceJson({ ...common, isB2b: false })).toEqual({
      MerchantID: '1234',
      InvoiceNo: 'AB11100099',
      InvoiceDate: '2026-01-06',
      PrintStyle: '1',
      IsShowingDetail: '1',
    });
    expect(generatePrintInvoiceJson({ ...common, isB2b: true }).PrintStyle).toBe('2');
  });
});

describe('generateQueryInvoiceInfoJson', () => {
  test('B2C only sends the related number', () => {
    expect(
      generateQueryInvoiceInfoJson({ merchantId: '1234', relateNumber: 'R', isB2b: false }),
    ).toEqual({ MerchantID: '1234', RelateNumber: 'R' });
  });

  test('B2B adds the invoice category, number and date', () => {
    expect(
      generateQueryInvoiceInfoJson({
        merchantId: '1234',
        relateNumber: 'R',
        isB2b: true,
        ecpayInvoiceId: 'AB11100099',
        invoiceCreateDate: new Date(Date.UTC(2026, 0, 5, 18, 0, 0)),
      }),
    ).toEqual({
      MerchantID: '1234',
      RelateNumber: 'R',
      InvoiceCategory: 0,
      InvoiceNumber: 'AB11100099',
      InvoiceDate: '2026-01-06',
    });
  });
});

describe('generateInvalidInvoiceJson', () => {
  const common = {
    merchantId: '1234',
    ecpayInvoiceId: 'AB11100099',
    invoiceCreateDate: new Date(Date.UTC(2026, 0, 5, 18, 0, 0)),
    invalidateReason: 'refund',
  };

  test('B2B uses InvoiceNumber', () => {
    expect(generateInvalidInvoiceJson({ ...common, isB2b: true })).toEqual({
      MerchantID: '1234',
      InvoiceDate: '2026-01-06',
      Reason: 'refund',
      InvoiceNumber: 'AB11100099',
    });
  });

  test('B2C uses InvoiceNo', () => {
    const json = generateInvalidInvoiceJson({ ...common, isB2b: false });
    expect(json.InvoiceNo).toBe('AB11100099');
    expect(json).not.toHaveProperty('InvoiceNumber');
  });
});
