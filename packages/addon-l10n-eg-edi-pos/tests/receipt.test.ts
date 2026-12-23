import { describe, expect, test } from 'bun:test';

import {
  buildEtaReceipt,
  buildEtaReceiptHeader,
  etaReceiptSignatures,
  formatEtaDateTime,
  type EtaReceiptInput,
} from '@odoo/addon-l10n-eg-edi-pos';

// Ported from odoo-old/addons/l10n_eg_edi_pos/models/pos_order.py:168-229 and
// tests/test_payload_builders.py (Odoo 20 @ 67611077d3ee).

describe('date formatting (pos_order.py:213,340)', () => {
  test('formats the naive UTC datetime in the ETA shape', () => {
    expect(formatEtaDateTime(new Date(Date.UTC(2026, 0, 2, 3, 4, 5)))).toBe('2026-01-02T03:04:05Z');
    expect(formatEtaDateTime(new Date(Date.UTC(2026, 11, 31, 23, 59, 59)))).toBe(
      '2026-12-31T23:59:59Z',
    );
  });
});

describe('_l10n_eg_edi_pos_build_header (pos_order.py:203-229)', () => {
  const base = {
    dateOrder: new Date(Date.UTC(2026, 0, 2, 3, 4, 5)),
    posReference: 'POS/0001',
    currencyName: 'EGP',
    sameCurrency: true,
    amountTotal: 114.86,
    orderName: 'Order 00001-001-0001',
    lastUuid: null,
    receiptUuid: null,
    isRefund: false,
  };

  test('the same-currency header has a zero exchange rate and the Odoo key order', () => {
    const header = buildEtaReceiptHeader(base);
    expect(header).toEqual({
      dateTimeIssued: '2026-01-02T03:04:05Z',
      receiptNumber: 'POS/0001',
      uuid: '',
      currency: 'EGP',
      exchangeRate: 0,
      sOrderNameCode: 'Order 00001-001-0001',
      orderdeliveryMode: 'FC',
      grossWeight: 0,
      netWeight: 0,
      previousUUID: '',
    });
    expect(Object.keys(header)).toEqual([
      'dateTimeIssued',
      'receiptNumber',
      'uuid',
      'currency',
      'exchangeRate',
      'sOrderNameCode',
      'orderdeliveryMode',
      'grossWeight',
      'netWeight',
      'previousUUID',
    ]);
  });

  test('a foreign currency uses abs(converted / total)', () => {
    // test_exchange_rate_computed_when_different_currency: 0.5 when 100 EUR converts to 50 EGP.
    expect(
      buildEtaReceiptHeader({
        ...base,
        sameCurrency: false,
        amountTotal: 100,
        amountTotalCompanyCurrency: 50,
      }).exchangeRate,
    ).toBe(0.5);
    expect(
      buildEtaReceiptHeader({
        ...base,
        sameCurrency: false,
        amountTotal: 100,
        amountTotalCompanyCurrency: 250,
      }).exchangeRate,
    ).toBe(2.5);
  });

  test('a zero total avoids the division', () => {
    expect(
      buildEtaReceiptHeader({
        ...base,
        sameCurrency: false,
        amountTotal: 0,
        amountTotalCompanyCurrency: 50,
      }).exchangeRate,
    ).toBe(0);
  });

  test('the chain head and the previous uuid are carried', () => {
    const header = buildEtaReceiptHeader({
      ...base,
      lastUuid: 'chain-uuid',
      receiptUuid: 'previous-uuid',
    });
    expect(header.previousUUID).toBe('chain-uuid');
    expect(header.referenceOldUUID).toBe('previous-uuid');
  });

  test('a refund references the original uuid, unset included', () => {
    expect(
      buildEtaReceiptHeader({ ...base, isRefund: true, refundedOrderUuid: 'original-uuid' })
        .referenceUUID,
    ).toBe('original-uuid');
    expect(
      buildEtaReceiptHeader({ ...base, isRefund: true, refundedOrderUuid: null }).referenceUUID,
    ).toBeNull();
  });
});

describe('_l10n_eg_edi_pos_build_receipt (pos_order.py:168-201)', () => {
  const input: EtaReceiptInput = {
    header: {
      dateOrder: new Date(Date.UTC(2026, 0, 2, 3, 4, 5)),
      posReference: 'POS/0001',
      currencyName: 'EGP',
      sameCurrency: true,
      amountTotal: 11.4,
      orderName: 'Order 00001-001-0001',
      lastUuid: null,
      receiptUuid: null,
      isRefund: false,
    },
    seller: {
      branchVat: '111222333',
      branchName: 'EG Branch',
      branchIdentifier: '0',
      branchCountryCode: 'EG',
      branchStateName: 'Cairo',
      branchCity: 'Cairo',
      branchStreet: 'Tahrir 1',
      branchBuildingNo: '7',
      branchZip: '11511',
      deviceSerialNumber: 'POS-SN-001',
      activityCode: '8121',
    },
    buyer: {
      isRefund: false,
      hasPartner: true,
      commercialPartnerCountryCode: 'EG',
      amountTotal: 11.4,
      invoicingThreshold: 150000,
      partnerNin: '12345678901234',
      partnerVat: 'EG-VAT',
      partnerName: 'Buyer',
    },
    lines: [
      {
        priceUnit: 10,
        discount: 0,
        qty: 1,
        priceSubtotal: 10,
        priceSubtotalIncl: 11.4,
        taxes: [{ id: 1, etaCode: 't1_v009', amount: 14, amountType: 'percent', taxAmount: 1.4 }],
        productId: 7,
        productName: 'Widget',
        itemCode: 'EG-1',
        uomCode: 'C62',
      },
    ],
    isRefund: false,
    paymentMethodCodes: ['V'],
  };

  test('assembles the receipt with its totals and tax totals', () => {
    expect(buildEtaReceipt(input)).toEqual({
      header: {
        dateTimeIssued: '2026-01-02T03:04:05Z',
        receiptNumber: 'POS/0001',
        uuid: '',
        currency: 'EGP',
        exchangeRate: 0,
        sOrderNameCode: 'Order 00001-001-0001',
        orderdeliveryMode: 'FC',
        grossWeight: 0,
        netWeight: 0,
        previousUUID: '',
      },
      documentType: { receiptType: 's', typeVersion: '1.2' },
      seller: {
        rin: '111222333',
        companyTradeName: 'EG Branch',
        branchCode: '0',
        branchAddress: {
          country: 'EG',
          governate: 'Cairo',
          regionCity: 'Cairo',
          street: 'Tahrir 1',
          buildingNumber: '7',
          postalCode: '11511',
        },
        deviceSerialNumber: 'POS-SN-001',
        activityCode: '8121',
      },
      buyer: { type: 'P', paymentNumber: '' },
      itemData: [
        {
          internalCode: '7',
          description: 'Widget',
          itemType: 'GS1',
          itemCode: 'EG-1',
          unitType: 'C62',
          quantity: 1,
          unitPrice: 10,
          netSale: 10,
          totalSale: 10,
          total: 11.4,
          taxableItems: [{ taxType: 'T1', amount: 1.4, subType: 'V009', rate: 14 }],
          commercialDiscountData: [],
        },
      ],
      extraReceiptDiscountData: [],
      totalSales: 10,
      netAmount: 10,
      totalAmount: 11.4,
      taxTotals: [{ taxType: 'T1', amount: 1.4 }],
      paymentMethod: 'V',
      totalCommercialDiscount: 0,
    });
  });

  test('a refund is receipt type r and keeps the original buyer', () => {
    const originalBuyer = { type: 'F', paymentNumber: '', id: 'US123456', name: 'Original' };
    const receipt = buildEtaReceipt({
      ...input,
      isRefund: true,
      header: { ...input.header, isRefund: true, refundedOrderUuid: 'original-uuid' },
      buyer: { ...input.buyer, isRefund: true, originalBuyer },
    });
    expect(receipt.documentType).toEqual({ receiptType: 'r', typeVersion: '1.2' });
    expect(receipt.header.referenceUUID).toBe('original-uuid');
    expect(receipt.buyer).toEqual(originalBuyer);
  });
});

describe('_l10n_eg_edi_pos_get_signatures (pos_order.py:328-329)', () => {
  test('one placeholder signature, a fresh list each call', () => {
    expect(etaReceiptSignatures()).toEqual([{ signatureType: 'I', value: '' }]);
    expect(etaReceiptSignatures()).not.toBe(etaReceiptSignatures());
  });
});
