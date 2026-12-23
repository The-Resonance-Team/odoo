import { describe, expect, test } from 'bun:test';

import {
  generateTransferNoteJson,
  type TransferNoteInput,
  type TransferNotePartner,
} from '../index';

// Odoo source: odoo-old/addons/l10n_vn_edi_viettel_stock/models/stock_picking.py
// and its tests: odoo-old/addons/l10n_vn_edi_viettel_stock/tests/test_stock_edi.py
// (test_json_general_seller_buyer_info, test_json_buyer_not_get_invoice_flag,
// test_json_item_info_and_tax_breakdowns).

const transactionUuid = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';

const partner: TransferNotePartner = {
  name: 'Test Buyer',
  commercialPartnerName: 'Test Buyer',
  commercialPartnerVat: null,
  phone: '0912345678',
  email: 'buyer@example.vn',
  city: null,
  stateName: null,
  countryCode: 'VN',
  addressLine: '10 Pho Hue, Vietnam',
};

const input: TransferNoteInput = {
  transactionUuid,
  issueDate: new Date('2026-01-01T00:00:00.000Z'),
  symbol: { name: 'K24NTU', templateCode: '1/001' },
  company: {
    name: 'VN Test Company',
    vat: '0100109106-506',
    phone: '6266 1275',
    email: 'test@test.vn',
    stateName: null,
    countryCode: 'VN',
    addressLine: '3 Alley 45 Phan Dinh Phung, Vietnam',
    currencyName: 'VND',
    currencyRounding: 0.01,
  },
  partner,
  pickingState: 'done',
  moves: [
    {
      productCode: 'PROD-A',
      productName: 'Product A',
      uomName: 'Units',
      unitPrice: 500_000,
      productUomQty: 3,
      quantity: 3,
    },
  ],
};

describe('generateTransferNoteJson general information', () => {
  test('header values', () => {
    expect(generateTransferNoteJson(input).generalInvoiceInfo).toEqual({
      transactionUuid,
      templateCode: '1/001',
      invoiceSeries: 'K24NTU',
      invoiceIssuedDate: 1767225600000,
      currencyCode: 'VND',
      adjustmentType: '1',
      paymentStatus: true,
      cusGetInvoiceRight: true,
    });
  });

  test('a company without currency name falls back to VND', () => {
    const json = generateTransferNoteJson({
      ...input,
      company: { ...input.company, currencyName: null },
    });
    expect(json.generalInvoiceInfo.currencyCode).toBe('VND');
  });
});

describe('generateTransferNoteJson buyer and seller', () => {
  test('buyer and seller blocks', () => {
    const json = generateTransferNoteJson(input);
    expect(json.buyerInfo).toEqual({
      buyerName: 'Test Buyer',
      buyerLegalName: 'Test Buyer',
      buyerTaxCode: '',
      buyerAddressLine: '10 Pho Hue, Vietnam',
      buyerPhoneNumber: '0912345678',
      buyerEmail: 'buyer@example.vn',
      buyerCityName: '',
      buyerCountryCode: 'VN',
    });
    expect(json.sellerInfo).toEqual({
      sellerLegalName: 'VN Test Company',
      sellerTaxCode: '0100109106-506',
      sellerAddressLine: '3 Alley 45 Phan Dinh Phung, Vietnam',
      sellerPhoneNumber: '62661275',
      sellerEmail: 'test@test.vn',
      sellerDistrictName: '',
      sellerCountryCode: 'VN',
    });
  });

  test('city falls back to the state name and the phone keeps only digits', () => {
    const json = generateTransferNoteJson({
      ...input,
      partner: { ...partner, city: null, stateName: 'Ha Noi', phone: '+84 912 345 678' },
    });
    expect(json.buyerInfo).toMatchObject({
      buyerCityName: 'Ha Noi',
      buyerPhoneNumber: '0084912345678',
    });
  });

  test('no partner sets buyerNotGetInvoice', () => {
    const json = generateTransferNoteJson({ ...input, partner: null });
    expect(json.buyerInfo).toEqual({ buyerNotGetInvoice: 1 });
  });
});

describe('generateTransferNoteJson items and tax', () => {
  test('one item with no tax', () => {
    const json = generateTransferNoteJson(input);
    expect(json.itemInfo).toEqual([
      {
        itemCode: 'PROD-A',
        itemName: 'Product A',
        unitName: 'Units',
        unitPrice: 500_000,
        quantity: 3,
        itemTotalAmountWithoutTax: 1_500_000,
        taxPercentage: -2,
        taxAmount: 0,
      },
    ]);
    expect(json.taxBreakdowns).toEqual([
      {
        taxPercentage: -2,
        taxableAmount: 1_500_000,
        taxAmount: 0,
        taxableAmountPos: true,
        taxAmountPos: true,
      },
    ]);
  });

  test('zero-quantity moves are skipped and a draft picking uses the demand', () => {
    const move = input.moves[0]!;
    const json = generateTransferNoteJson({
      ...input,
      pickingState: 'draft',
      moves: [
        { ...move, productUomQty: 2, quantity: 0 },
        { ...move, productUomQty: 0, quantity: 4 },
      ],
    });
    expect(json.itemInfo.map((item) => item.quantity)).toEqual([2]);
  });

  test('a done picking uses the quantity', () => {
    const move = input.moves[0]!;
    const json = generateTransferNoteJson({
      ...input,
      pickingState: 'done',
      moves: [{ ...move, productUomQty: 2, quantity: 4 }],
    });
    expect(json.itemInfo.map((item) => item.quantity)).toEqual([4]);
  });

  test('line totals are rounded at the company currency', () => {
    const json = generateTransferNoteJson({
      ...input,
      moves: [{ ...input.moves[0]!, unitPrice: 0.1, quantity: 3 }],
    });
    expect(json.itemInfo[0]!.itemTotalAmountWithoutTax).toBe(0.3);
  });

  test('the tax breakdown sums every item', () => {
    const move = input.moves[0]!;
    const json = generateTransferNoteJson({
      ...input,
      moves: [
        { ...move, unitPrice: 500_000, quantity: 1 },
        { ...move, unitPrice: 250_000, quantity: 2 },
      ],
    });
    expect(json.taxBreakdowns[0]!.taxableAmount).toBe(1_000_000);
  });

  test('keeps an empty item list and a zero breakdown', () => {
    const json = generateTransferNoteJson({ ...input, moves: [] });
    expect(json.itemInfo).toEqual([]);
    expect(json.taxBreakdowns[0]!.taxableAmount).toBe(0);
  });

  test('unit name and item code fall back', () => {
    const json = generateTransferNoteJson({
      ...input,
      moves: [{ ...input.moves[0]!, uomName: null, productCode: null }],
    });
    expect(json.itemInfo[0]).toMatchObject({ unitName: 'Unit', itemCode: '' });
  });

  test('payments are always TM/CK', () => {
    expect(generateTransferNoteJson(input).payments).toEqual([{ paymentMethodName: 'TM/CK' }]);
  });
});

describe('generateTransferNoteJson metadata', () => {
  test('valued or required template fields are sent', () => {
    const json = generateTransferNoteJson({
      ...input,
      templateFieldLines: [
        {
          keyTag: 'economicContractNo',
          keyLabel: 'Economic Contract No.',
          value: 'WH/INT/0001',
          valueType: 'text',
          isRequired: false,
          isSeller: true,
        },
        {
          keyTag: 'otherRequired',
          keyLabel: 'Other Required',
          value: null,
          valueType: 'text',
          isRequired: true,
          isSeller: false,
        },
        {
          keyTag: 'emptyOptional',
          keyLabel: 'Empty Optional',
          value: '',
          valueType: 'text',
          isRequired: false,
          isSeller: false,
        },
      ],
    });
    expect(json.metadata).toEqual([
      {
        keyTag: 'economicContractNo',
        stringValue: 'WH/INT/0001',
        valueType: 'text',
        keyLabel: 'Economic Contract No.',
        isRequired: false,
        isSeller: true,
      },
      {
        keyTag: 'otherRequired',
        stringValue: '',
        valueType: 'text',
        keyLabel: 'Other Required',
        isRequired: true,
        isSeller: false,
      },
    ]);
  });

  test('without template fields metadata is an empty list', () => {
    expect(generateTransferNoteJson(input).metadata).toEqual([]);
  });
});
