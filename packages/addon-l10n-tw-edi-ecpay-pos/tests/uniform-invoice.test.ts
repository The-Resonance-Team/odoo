import { describe, expect, test } from 'bun:test';

import {
  uniformInvoiceCall,
  uniformInvoicePlan,
  type EcpayUniformInvoiceResponse,
} from '@odoo/addon-l10n-tw-edi-ecpay-pos';

const qr = (data: string | null): string => `qr:${data}`;

const fullResponse: EcpayUniformInvoiceResponse = {
  RtnCode: 1,
  RtnMsg: 'Success',
  IIS_Create_Date: '2026-01-15+10:00:00',
  IIS_Number: 'AB11100099',
  IIS_Random_Number: '6868',
  IIS_Sales_Amount: 1050,
  IIS_Tax_Amount: 50,
  IIS_Carrier_Num: '12345678',
  IIS_Carrier_Type: '1',
  PosBarCode: 'POS123',
  QRCode_Left: 'LEFT',
  QRCode_Right: 'RIGHT',
  IIS_Identifier: 'identifier',
  IIS_Category: 'B2C',
};

describe('ECPay uniform invoice mapping', () => {
  test('the API call carries the endpoint, merchant, related number and B2B flag', () => {
    expect(
      uniformInvoiceCall({ merchantId: '1234', relateNumber: '20250106000000020', isB2b: true }),
    ).toEqual({
      endpoint: '/GetIssue',
      payload: { MerchantID: '1234', RelateNumber: '20250106000000020' },
      isB2b: true,
    });
  });

  test('no linked invoice is an error', () => {
    expect(
      uniformInvoicePlan({
        hasInvoice: false,
        invoiceName: false,
        response: {},
        companyVat: false,
        generateQrCode: qr,
      }),
    ).toEqual({
      kind: 'error',
      ecpayError: true,
      message: 'No invoice found linked to this record.',
    });
  });

  test('a failed response returns the Odoo error template', () => {
    expect(
      uniformInvoicePlan({
        hasInvoice: true,
        invoiceName: 'INV/2026/00001',
        response: { RtnCode: 2, RtnMsg: 'Failed' },
        companyVat: '12345678',
        generateQrCode: qr,
      }),
    ).toEqual({
      kind: 'error',
      ecpayError: true,
      message: '\n Invoice number: INV/2026/00001 \n Error: Failed',
    });
  });

  test('missing invoice name and RtnMsg format as Python None/False', () => {
    expect(
      uniformInvoicePlan({
        hasInvoice: true,
        invoiceName: false,
        response: { RtnCode: 0 },
        companyVat: false,
        generateQrCode: qr,
      }),
    ).toEqual({
      kind: 'error',
      ecpayError: true,
      message: '\n Invoice number: False \n Error: None',
    });
  });

  test('a successful response maps the order values and the returned JSON', () => {
    const plan = uniformInvoicePlan({
      hasInvoice: true,
      invoiceName: 'INV/2026/00001',
      response: fullResponse,
      companyVat: '12345678',
      generateQrCode: qr,
    });
    expect(plan.kind).toBe('success');
    if (plan.kind !== 'success') {
      throw new Error('expected success');
    }
    expect(plan.ecpayError).toBe(false);
    expect(plan.values).toEqual({
      invoice_month: '115年1-2月',
      iis_number: 'AB11100099',
      iis_create_date: '2026-01-15 02:00:00',
      iis_random_number: '6868',
      l10n_tw_edi_invoice_amount: 1050,
      iis_tax_amount: 50,
      l10n_tw_edi_ecpay_seller_identifier: '12345678',
      l10n_tw_edi_carrier_number: '12345678',
      l10n_tw_edi_carrier_type: '1',
      pos_barcode: 'POS123',
      qrcode_left: 'qr:LEFT',
      qrcode_right: 'qr:RIGHT',
    });
    expect(plan.jsonResponse).toEqual({
      invoice_month: '115年1-2月',
      iis_number: 'AB11100099',
      iis_create_date: '2026-01-15 02:00:00',
      iis_random_number: '6868',
      iis_tax_amount: 50,
      l10n_tw_edi_invoice_amount: 1050,
      iis_identifier: 'identifier',
      l10n_tw_edi_carrier_type: '1',
      l10n_tw_edi_carrier_number: '12345678',
      iis_category: 'B2C',
      l10n_tw_edi_ecpay_seller_identifier: '12345678',
      pos_barcode: 'POS123',
      qrcode_left: 'qr:LEFT',
      qrcode_right: 'qr:RIGHT',
    });
  });

  test('without a creation date the month and date stay false', () => {
    const plan = uniformInvoicePlan({
      hasInvoice: true,
      invoiceName: 'INV/1',
      response: { RtnCode: 1 },
      companyVat: '12345678',
      generateQrCode: qr,
    });
    if (plan.kind !== 'success') {
      throw new Error('expected success');
    }
    expect(plan.values.invoice_month).toBe(false);
    expect(plan.values.iis_create_date).toBe(false);
    expect(plan.values.iis_number).toBe(false);
    expect(plan.values.iis_random_number).toBe(false);
    expect(plan.values.l10n_tw_edi_invoice_amount).toBe(0);
    expect(plan.values.iis_tax_amount).toBe(0);
    expect(plan.values.l10n_tw_edi_carrier_number).toBe(false);
    expect(plan.values.l10n_tw_edi_carrier_type).toBe(false);
    expect(plan.values.pos_barcode).toBe(false);
    expect(plan.values.qrcode_left).toBe('qr:null');
    expect(plan.values.qrcode_right).toBe('qr:null');
    expect(plan.jsonResponse.iis_identifier).toBeNull();
    expect(plan.jsonResponse.iis_category).toBeNull();
  });

  test('an empty carrier type is false', () => {
    const plan = uniformInvoicePlan({
      hasInvoice: true,
      invoiceName: 'INV/1',
      response: { RtnCode: 1, IIS_Carrier_Type: '' },
      companyVat: false,
      generateQrCode: qr,
    });
    if (plan.kind !== 'success') {
      throw new Error('expected success');
    }
    expect(plan.values.l10n_tw_edi_carrier_type).toBe(false);
    expect(plan.values.l10n_tw_edi_ecpay_seller_identifier).toBe(false);
  });
});
