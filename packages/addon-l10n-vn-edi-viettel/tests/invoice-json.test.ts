import { describe, expect, test } from 'bun:test';

import { generateInvoiceJson, generalInvoiceInfo } from '../index';
import { buyer, general, invoiceJson, seller } from './invoice-fixtures';

// Ported from odoo-old/addons/l10n_vn_edi_viettel/tests/test_edi.py
// (test_json_data_generation, test_json_data_company_without_email,
// test_adjustment_invoice, test_replacement_invoice,
// test_invoice_foreign_currency, test_invoice_foreign_currency_manual_rate),
// Odoo 20 @ 67611077d3ee. Odoo builds these through the ORM; the rewrite
// passes the same field values.

describe('generateInvoiceJson (account_move.py:429-442)', () => {
  test('full payload of test_json_data_generation', () => {
    expect(generateInvoiceJson(invoiceJson())).toEqual({
      generalInvoiceInfo: {
        transactionUuid: 'uuid-1',
        templateCode: '1/001',
        invoiceSeries: 'K24TUT',
        invoiceIssuedDate: 1704067200000,
        currencyCode: 'VND',
        adjustmentType: '1',
        paymentStatus: false,
        cusGetInvoiceRight: true,
        validation: 1,
      },
      buyerInfo: {
        buyerName: 'partner_a',
        buyerLegalName: 'partner_a',
        buyerTaxCode: '0100109106-505',
        buyerAddressLine: '121 Hang Bac Street, Hà Nội, Hà Nội Vietnam',
        buyerPhoneNumber: '38257670',
        buyerEmail: 'partner_a@gmail.com',
        buyerCityName: 'Hà Nội',
        buyerCountryCode: 'VN',
        buyerNotGetInvoice: 0,
      },
      sellerInfo: {
        sellerLegalName: 'company_1_data',
        sellerTaxCode: '0100109106-506',
        sellerAddressLine: '3 Alley 45 Phan Dinh Phung, Quan Thanh Ward, Hà Nội Vietnam',
        sellerPhoneNumber: '62661275',
        sellerEmail: 'test_company@gmail.com',
        sellerDistrictName: 'Hà Nội',
        sellerCountryCode: 'VN',
        sellerWebsite: 'http://test_company.com',
      },
      payments: [{ paymentMethodName: 'TM/CK' }],
      itemInfo: [
        {
          itemCode: 'BN/1035',
          itemName: 'product_a',
          unitName: 'Units',
          unitPrice: 1000,
          quantity: 1,
          itemTotalAmountWithoutTax: 1000,
          taxPercentage: 10,
          taxAmount: 100,
          discount: 0,
          itemTotalAmountAfterDiscount: 1000,
          itemTotalAmountWithTax: 1100,
          selection: 1,
        },
      ],
      taxBreakdowns: [
        {
          taxPercentage: 10,
          taxableAmount: 1000,
          taxAmount: 100,
          taxableAmountPos: true,
          taxAmountPos: true,
        },
      ],
    });
  });

  test('a paid invoice sets paymentStatus (account_move.py:462)', () => {
    const info = generalInvoiceInfo(general({ paymentState: 'in_payment' }));
    expect((info as { paymentStatus: boolean }).paymentStatus).toBe(true);
    expect(generalInvoiceInfo(general({ paymentState: 'paid' })).paymentStatus).toBe(true);
    expect(generalInvoiceInfo(general({ paymentState: 'partial' })).paymentStatus).toBe(false);
  });
});

describe('buyer/seller blocks (account_move.py:495-550)', () => {
  test('a company without email sends an empty seller email (test_json_data_company_without_email)', () => {
    const json = generateInvoiceJson(invoiceJson({ seller: seller({ companyEmail: null }) }));
    expect(json.sellerInfo.sellerEmail).toBe('');
  });

  test('buyer and seller defaults fall back like Odoo', () => {
    const json = generateInvoiceJson(
      invoiceJson({
        buyer: buyer({
          commercialPartnerVat: null,
          commercialPartnerPhone: null,
          commercialPartnerEmail: null,
          city: null,
          stateName: 'Hà Nội',
          countryCode: null,
        }),
      }),
    );
    expect(json.buyerInfo.buyerTaxCode).toBe('');
    expect(json.buyerInfo.buyerPhoneNumber).toBe('');
    expect(json.buyerInfo.buyerEmail).toBe('');
    expect(json.buyerInfo.buyerCityName).toBe('Hà Nội');
    expect(json.buyerInfo.buyerCountryCode).toBe(false);
  });

  test('bank details are added when a partner bank is set', () => {
    const bank = { bankName: 'Vietcombank', accountNumber: '0123456789' };
    const json = generateInvoiceJson(
      invoiceJson({
        buyer: buyer({ partnerBank: bank }),
        seller: seller({ partnerBank: { ...bank, proxyType: 'merchant_id', proxyValue: 'M001' } }),
      }),
    );
    expect(json.buyerInfo.buyerBankName).toBe('Vietcombank');
    expect(json.buyerInfo.buyerBankAccount).toBe('0123456789');
    expect(json.sellerInfo.sellerBankName).toBe('Vietcombank');
    expect(json.sellerInfo.merchantCode).toBe('M001');
    expect(json.sellerInfo.merchantName).toBe('company_1_data');
    expect(json.sellerInfo.merchantCity).toBe('Hà Nội');
  });

  test('a non-merchant bank adds no merchant fields', () => {
    const json = generateInvoiceJson(
      invoiceJson({
        seller: seller({
          partnerBank: { bankName: 'VCB', accountNumber: '1', proxyType: 'bank_acc' },
        }),
      }),
    );
    expect(json.sellerInfo.merchantCode).toBeUndefined();
  });
});

describe('adjustment and replacement blocks (account_move.py:469-493)', () => {
  const origin = {
    invoiceNumber: 'K24TUT01',
    issueDate: new Date('2024-01-01T00:00:00Z'),
    templateCode: '1/001',
  };

  test('a credit note is adjustment type 5 (test_adjustment_invoice)', () => {
    const json = generateInvoiceJson(
      invoiceJson({
        general: general({
          moveType: 'out_refund',
          adjustmentType: '1',
          reversedEntry: origin,
          agreementDocumentName: 'N/A',
          agreementDocumentDate: new Date('2024-01-01T00:00:00Z'),
        }),
      }),
    );
    expect(json.generalInvoiceInfo).toMatchObject({
      adjustmentType: '5',
      adjustmentInvoiceType: '1',
      originalInvoiceId: 'K24TUT01',
      originalInvoiceIssueDate: 1704067200000,
      originalTemplateCode: '1/001',
      additionalReferenceDesc: 'N/A',
      additionalReferenceDate: 1704067200000,
    });
  });

  test('a replacement is adjustment type 3 (test_replacement_invoice)', () => {
    const json = generateInvoiceJson(
      invoiceJson({
        general: general({
          replacementOrigin: origin,
          adjustmentType: '1',
          agreementDocumentName: 'N/A',
          agreementDocumentDate: new Date('2024-01-01T00:00:00Z'),
        }),
      }),
    );
    expect(json.generalInvoiceInfo).toMatchObject({
      adjustmentType: '3',
      adjustmentInvoiceType: '1',
      originalInvoiceId: 'K24TUT01',
      originalTemplateCode: '1/001',
    });
  });

  test('an unsent credit note with no reversed entry has no adjustment block', () => {
    const info = generalInvoiceInfo(general({ moveType: 'out_refund' }));
    expect(info.adjustmentType).toBe('1');
    expect(info.originalInvoiceId).toBeUndefined();
  });

  test('a missing adjustment type becomes an empty string', () => {
    const info = generalInvoiceInfo(general({ moveType: 'out_refund', reversedEntry: origin }));
    expect(info.adjustmentInvoiceType).toBe('');
    expect(info.additionalReferenceDesc).toBe(false);
    expect(info.additionalReferenceDate).toBe(0);
  });
});

describe('foreign currency exchange rate (account_move.py:465-481)', () => {
  test('company currency VND uses the invoice rate (test_invoice_foreign_currency)', () => {
    const info = generalInvoiceInfo(
      general({ currencyName: 'EUR', companyCurrencyName: 'VND', invoiceCurrencyRate: 2 }),
    );
    expect(info.exchangeRate).toBe('0.50');
  });

  test('a manual invoice rate wins (test_invoice_foreign_currency_manual_rate)', () => {
    const info = generalInvoiceInfo(
      general({ currencyName: 'EUR', companyCurrencyName: 'VND', invoiceCurrencyRate: 0.4 }),
    );
    expect(info.exchangeRate).toBe('2.50');
  });

  test('another company currency uses the conversion rate', () => {
    const info = generalInvoiceInfo(
      general({ currencyName: 'EUR', companyCurrencyName: 'USD', conversionRate: 25_000 }),
    );
    expect(info.exchangeRate).toBe('25000.00');
  });

  test('the rate is half-up rounded to two decimals', () => {
    const info = generalInvoiceInfo(
      general({ currencyName: 'EUR', companyCurrencyName: 'USD', conversionRate: 0.125 }),
    );
    expect(info.exchangeRate).toBe('0.13');
  });

  test('VND invoices have no exchange rate', () => {
    expect(generalInvoiceInfo(general()).exchangeRate).toBeUndefined();
  });
});
