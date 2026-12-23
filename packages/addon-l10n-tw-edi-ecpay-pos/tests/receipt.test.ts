import { describe, expect, test } from 'bun:test';

import {
  ECPAY_RECEIPT_TEMPLATE_IDS,
  ecpayPrintPlan,
  printerLineAmounts,
  receiptExtraData,
  receiptLineAmounts,
  receiptTemplatesToRender,
  shouldPrintEcpayInvoice,
  type EcpayReceiptState,
  type ReceiptExtraInput,
} from '@odoo/addon-l10n-tw-edi-ecpay-pos';

const format = (value: number): string => value.toFixed(2);

const printable: EcpayReceiptState = {
  fiscalCountryCode: 'TW',
  isEcpayEnabled: true,
  isPrint: true,
  isB2b: false,
  ecpayError: false,
};

function extraInput(overrides: Partial<ReceiptExtraInput> = {}): ReceiptExtraInput {
  return {
    ...printable,
    invoiceMonth: '115年1-2月',
    iisNumber: 'AB11100099',
    iisCreateDate: new Date(Date.UTC(2026, 0, 15, 2, 0, 0)),
    iisRandomNumber: '6868',
    invoiceAmount: 1050,
    taxAmount: 50,
    carrierNumber: '12345678',
    carrierType: '1',
    sellerIdentifier: '12345678',
    posBarcode: 'POS/1 A',
    qrcodeLeft: 'LEFT',
    qrcodeRight: 'RIGHT',
    baseUrl: 'https://example.test',
    formatCurrency: format,
    ...overrides,
  };
}

function baseReceipt(): {
  extra_data: Record<string, unknown>;
  image: Record<string, unknown>;
  order: { name: string };
} {
  return { extra_data: { existing: 1 }, image: { logo: 'logo' }, order: { name: 'O1' } };
}

describe('ECPay POS receipt', () => {
  test('line data always uses the tax-included amount', () => {
    expect(receiptLineAmounts([{ priceSubtotalIncl: 1050, qty: 2 }], format)).toEqual([
      { price_subtotal_incl_custom: '1050.00', price_unit_incl_custom: '525.00' },
    ]);
    expect(receiptLineAmounts([{ priceSubtotalIncl: 100, qty: 0 }], format)).toEqual([
      { price_subtotal_incl_custom: '100.00', price_unit_incl_custom: '0.00' },
    ]);
  });

  test('the printer line data keeps the JS defensive differences', () => {
    expect(printerLineAmounts([undefined], format)).toEqual([
      { price_subtotal_incl_custom: '0.00', price_unit_incl_custom: '0.00' },
    ]);
    expect(printerLineAmounts([{ priceSubtotalIncl: 100, qty: 0 }], format)).toEqual([
      { price_subtotal_incl_custom: '100.00', price_unit_incl_custom: '0.00' },
    ]);
    // A present quantity without a subtotal divides undefined: NaN in JS.
    expect(printerLineAmounts([{ qty: 2 }], format)).toEqual([
      { price_subtotal_incl_custom: '0.00', price_unit_incl_custom: 'NaN' },
    ]);
  });

  test('the print decision is the negation of the Odoo guard', () => {
    expect(shouldPrintEcpayInvoice(printable)).toBe(true);
    expect(shouldPrintEcpayInvoice({ ...printable, fiscalCountryCode: 'VN' })).toBe(false);
    expect(shouldPrintEcpayInvoice({ ...printable, fiscalCountryCode: null })).toBe(false);
    expect(shouldPrintEcpayInvoice({ ...printable, isEcpayEnabled: false })).toBe(false);
    expect(shouldPrintEcpayInvoice({ ...printable, isPrint: false })).toBe(false);
    expect(shouldPrintEcpayInvoice({ ...printable, isB2b: true })).toBe(false);
    expect(shouldPrintEcpayInvoice({ ...printable, ecpayError: true })).toBe(false);
    expect(shouldPrintEcpayInvoice({ ...printable, ecpayError: 'boom' })).toBe(false);
  });

  test('the two ECPay templates render only for a printable receipt', () => {
    expect(receiptTemplatesToRender(printable)).toEqual([...ECPAY_RECEIPT_TEMPLATE_IDS]);
    expect(receiptTemplatesToRender({ ...printable, isPrint: false })).toEqual([]);
  });

  test('the printer fetches and prints only for a printable order', () => {
    const all = {
      isPrintEcpayInvoice: true,
      ecpayError: false,
      isOffline: false,
      printBillActionTriggered: false,
    };
    expect(ecpayPrintPlan(all)).toEqual({
      fetchUniformInvoice: true,
      printEcpayReceipts: true,
    });
    expect(ecpayPrintPlan({ ...all, isOffline: true })).toEqual({
      fetchUniformInvoice: false,
      printEcpayReceipts: false,
    });
    expect(ecpayPrintPlan({ ...all, printBillActionTriggered: true })).toEqual({
      fetchUniformInvoice: false,
      printEcpayReceipts: false,
    });
    expect(ecpayPrintPlan({ ...all, isPrintEcpayInvoice: false })).toEqual({
      fetchUniformInvoice: false,
      printEcpayReceipts: false,
    });
    expect(ecpayPrintPlan({ ...all, ecpayError: 'boom' })).toEqual({
      fetchUniformInvoice: false,
      printEcpayReceipts: false,
    });
  });

  test('the extra data and images are the Odoo ones', () => {
    const base = baseReceipt();
    const result = receiptExtraData(base, extraInput());
    expect(result.extra_data).toEqual({
      existing: 1,
      isPrintEcpayInvoice: true,
      ecpay_error: false,
      account_fiscal_country_code: 'TW',
      invoice_month: '115年1-2月',
      iis_number: 'AB11100099',
      iis_create_date: '2026-01-15 10:00:00',
      iis_random_number: '6868',
      l10n_tw_edi_invoice_amount: '1050.00',
      iis_tax_amount: '50.00',
      total_amount: '1000.00',
      l10n_tw_edi_carrier_number: '12345678',
      l10n_tw_edi_carrier_type: '1',
      l10n_tw_edi_ecpay_seller_identifier: '12345678',
    });
    expect(result.image).toEqual({
      logo: 'logo',
      pos_barcode: 'POS/1 A',
      // Python quote keeps "/" and escapes the space.
      pos_barcode_src: 'https://example.test/report/barcode/Code128/POS/1%20A',
      qrcode_left: 'data:image/png;base64,LEFT',
      qrcode_right: 'data:image/png;base64,RIGHT',
    });
    expect(base).toEqual(baseReceipt());
  });

  test('a non-printable receipt is returned unchanged', () => {
    const base = baseReceipt();
    expect(receiptExtraData(base, extraInput({ isPrint: false }))).toBe(base);
  });

  test('the barcode URL and QR images are only added when present', () => {
    const result = receiptExtraData(
      baseReceipt(),
      extraInput({ posBarcode: null, qrcodeLeft: false, qrcodeRight: null, iisCreateDate: false }),
    );
    expect('pos_barcode_src' in result.image).toBe(false);
    expect('qrcode_left' in result.image).toBe(false);
    expect('qrcode_right' in result.image).toBe(false);
    expect(result.extra_data.iis_create_date).toBe(false);
  });
});
