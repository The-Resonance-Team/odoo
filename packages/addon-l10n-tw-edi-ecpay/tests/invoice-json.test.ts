import { describe, expect, test } from 'bun:test';

import {
  generateInvoiceJson,
  generateIssueAllowanceJson,
  type EcpayItemLine,
  type EcpayPayloadPartner,
} from '@odoo/addon-l10n-tw-edi-ecpay';

const line: EcpayItemLine = {
  label: 'product_a',
  quantity: 1,
  uomName: 'Units',
  taxes: [{ taxType: '1', priceInclude: false }],
  rawTotalExcluded: 1000,
  rawTotalIncluded: 1050,
  firstTaxAmount: 50,
};

const partner: EcpayPayloadPartner = {
  vat: false,
  addressInline: 'street七美, 中正區 TPC, Taiwan',
  email: 'partner_a@tsointsoin',
  phone: '+886 123 456 789',
  name: 'partner_a',
};

const baseInvoice = {
  merchantId: '1234',
  relateNumber: 'RELATE',
  invoiceType: '07' as const,
  partner,
  isB2b: false,
  isPrint: false,
  firstLineHasTax: true,
  firstLineTaxPriceInclude: false,
  currencyRounding: 0.01,
  amountUntaxedSigned: 1000,
  amountTotalSigned: 1050,
  lines: [line],
};

describe('generateInvoiceJson B2C', () => {
  // test_01 values, transcribed from the Odoo test.
  test('test_01 vector: customer fields, phone, address and SalesAmount', () => {
    const json = generateInvoiceJson(baseInvoice);
    expect(json.MerchantID).toBe('1234');
    expect(json.CustomerName).toBe('partner_a');
    expect(json.CustomerEmail).toBe('partner_a@tsointsoin');
    expect(json.CustomerPhone).toBe('0123456789');
    expect(json.CustomerAddr).toBe('street七美, 中正區 TPC, Taiwan');
    expect(json.CustomerIdentifier).toBe('');
    expect(json.SalesAmount).toBe(1050);
    expect(json.InvType).toBe('07');
    expect(json.TaxType).toBe('1');
    expect(json.Print).toBe('0');
    expect(json.Donation).toBe('0');
    expect(json.LoveCode).toBe('');
    expect(json.CarrierType).toBe('');
    expect(json.CarrierNum).toBe('');
    expect(json.CarrierNum2).toBe('');
    expect(json.vat).toBe('0');
    expect(json).not.toHaveProperty('InvoiceRemark');
    expect(json).not.toHaveProperty('TotalAmount');
    expect(json.Items).toEqual([
      {
        ItemSeq: 1,
        ItemName: 'product_a',
        ItemCount: 1,
        ItemWord: 'Units',
        ItemPrice: 1000,
        ItemTaxType: '1',
        ItemAmount: 1000,
        ItemRemark: '商品單位: Units',
      },
    ]);
  });

  test('the move reference becomes InvoiceRemark', () => {
    expect(
      generateInvoiceJson({ ...baseInvoice, invoiceRemark: 'Test Reference' }).InvoiceRemark,
    ).toBe('Test Reference');
  });

  test('carrier numbers depend on the carrier type', () => {
    const type2 = generateInvoiceJson({ ...baseInvoice, carrierType: '2', carrierNumber: 'A' });
    expect(type2.CarrierNum).toBe('A');
    expect(type2.CarrierNum2).toBe('');
    const type4 = generateInvoiceJson({
      ...baseInvoice,
      carrierType: '4',
      carrierNumber: 'A',
      carrierNumber2: 'B',
    });
    expect(type4.CarrierNum).toBe('A');
    expect(type4.CarrierNum2).toBe('B');
    const type1 = generateInvoiceJson({ ...baseInvoice, carrierType: '1', carrierNumber: 'A' });
    expect(type1.CarrierNum).toBe('');
    expect(type1.CarrierNum2).toBe('');
  });

  test('a love code turns on the donation', () => {
    const json = generateInvoiceJson({ ...baseInvoice, loveCode: '123' });
    expect(json.Donation).toBe('1');
    expect(json.LoveCode).toBe('123');
  });

  test('zero tax carries the clearance mark and reason', () => {
    const zeroLine: EcpayItemLine = {
      ...line,
      taxes: [{ taxType: '2', amount: 0, priceInclude: false }],
      rawTotalExcluded: 100,
      rawTotalIncluded: 100,
      firstTaxAmount: 0,
    };
    const json = generateInvoiceJson({
      ...baseInvoice,
      lines: [zeroLine],
      amountUntaxedSigned: 100,
      amountTotalSigned: 100,
      clearanceMark: '1',
      zeroTaxRateReason: '71',
    });
    expect(json.TaxType).toBe('2');
    expect(json.ClearanceMark).toBe('1');
    expect(json.ZeroTaxRateReason).toBe('71');
    const without = generateInvoiceJson({
      ...baseInvoice,
      lines: [zeroLine],
      amountUntaxedSigned: 100,
      amountTotalSigned: 100,
    });
    expect(without.ClearanceMark).toBe(false);
    expect(without.ZeroTaxRateReason).toBe(false);
  });
});

describe('generateInvoiceJson B2B', () => {
  const b2bPartner: EcpayPayloadPartner = {
    ...partner,
    vat: '24153791',
    name: 'partner_b',
  };

  test('uses the VAT identifier, the excluded amounts and TotalAmount', () => {
    const json = generateInvoiceJson({
      ...baseInvoice,
      partner: b2bPartner,
      isB2b: true,
    });
    expect(json.CustomerIdentifier).toBe('24153791');
    expect(json.SalesAmount).toBe(1000);
    expect(json.TaxAmount).toBe(50);
    expect(json.TotalAmount).toBe(1050);
    expect(json).not.toHaveProperty('CustomerName');
    expect(json).not.toHaveProperty('Print');
    expect(json).not.toHaveProperty('vat');
  });
});

describe('generateIssueAllowanceJson', () => {
  const baseAllowance = {
    merchantId: '1234',
    isB2b: false,
    lines: [line],
    amountUntaxedSigned: 1000,
    amountTotalSigned: 1050,
    currencyRounding: 0.01,
    ecpayInvoiceId: 'AB11100099',
    invoiceCreateDate: new Date(Date.UTC(2025, 0, 6, 15, 0, 0)),
  };

  test('B2C offline allowance with e-mail notification', () => {
    const json = generateIssueAllowanceJson({
      ...baseAllowance,
      refundAgreementType: 'offline',
      allowanceNotifyWay: 'email',
      partnerEmail: 'partner_a@x',
    });
    expect(json.AllowanceAmount).toBe(1050);
    expect(json.InvoiceNo).toBe('AB11100099');
    expect(json.InvoiceDate).toBe('2025-01-06');
    expect(json.AllowanceNotify).toBe('E');
    expect(json.NotifyMail).toBe('partner_a@x');
    expect(json).not.toHaveProperty('ReturnURL');
  });

  test('online agreement adds the portal return URL', () => {
    const json = generateIssueAllowanceJson({
      ...baseAllowance,
      refundAgreementType: 'online',
      baseUrl: 'https://example.com',
      invoiceId: 42,
      portalToken: 'tok',
    });
    expect(json.ReturnURL).toBe(
      'https://example.com/invoice/ecpay/agreed_invoice_allowance/42?access_token=tok',
    );
  });

  test('phone notification strips the plus and spaces', () => {
    const json = generateIssueAllowanceJson({
      ...baseAllowance,
      allowanceNotifyWay: 'phone',
      partnerPhone: '+886 123 456 789',
    });
    expect(json.AllowanceNotify).toBe('S');
    expect(json.NotifyPhone).toBe('886123456789');
  });

  test('B2B allowance writes Details and CustomerEmail, with no invoice date fields', () => {
    const json = generateIssueAllowanceJson({
      ...baseAllowance,
      isB2b: true,
      lines: [{ ...line, itemSequence: 1 }],
      originalInvoiceNumber: 'AB11100099',
      originalInvoiceDate: new Date(Date.UTC(2025, 0, 6, 15, 0, 0)),
      partnerEmail: 'company@x',
    });
    expect(json.Details).toHaveLength(1);
    expect(json.CustomerEmail).toBe('company@x');
    expect(json.TotalAmount).toBe(1000);
    expect(json.TaxAmount).toBe(50);
    expect(json).not.toHaveProperty('InvoiceNo');
    expect(json).not.toHaveProperty('InvoiceDate');
  });
});
