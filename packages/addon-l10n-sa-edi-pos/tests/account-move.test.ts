import { describe, expect, test } from 'bun:test';

import {
  invoicePdfPlan,
  paymentMeansCode,
  posMoveDataWithAlerts,
  qrCodeStr,
  resourceFieldMapping,
} from '@odoo/addon-l10n-sa-edi-pos';

describe('paymentMeansCode (account_edi_xml_ubl_21_zatca.py:7-14)', () => {
  test('a simplified invoice uses the first POS payment method type', () => {
    expect(
      paymentMeansCode({
        baseCode: 'unknown',
        invoiceType: 'simplified',
        posPaymentMethodTypes: ['cash', 'bank'],
      }),
    ).toBe('cash');
  });

  test('a simplified invoice without POS payments keeps the base code', () => {
    expect(
      paymentMeansCode({
        baseCode: 'card',
        invoiceType: 'simplified',
        posPaymentMethodTypes: [],
      }),
    ).toBe('card');
  });

  test('a non-simplified invoice keeps the base code even with POS payments', () => {
    expect(
      paymentMeansCode({
        baseCode: 'unknown',
        invoiceType: 'tax',
        posPaymentMethodTypes: ['bank'],
      }),
    ).toBe('unknown');
  });
});

describe('qrCodeStr (account_move.py:7-12)', () => {
  test('a settlement or deposit POS order clears the QR code', () => {
    expect(qrCodeStr({ baseQrCode: 'base-qr', posOrderSettleOrDeposit: [false, true] })).toBeNull();
  });

  test('without such an order the inherited value is kept', () => {
    expect(qrCodeStr({ baseQrCode: 'base-qr', posOrderSettleOrDeposit: [false] })).toBe('base-qr');
    expect(qrCodeStr({ baseQrCode: 'base-qr', posOrderSettleOrDeposit: [] })).toBe('base-qr');
  });

  test('an unset base value stays null', () => {
    expect(qrCodeStr({ baseQrCode: null, posOrderSettleOrDeposit: [false] })).toBeNull();
  });
});

describe('posMoveDataWithAlerts (account_move.py:40-49)', () => {
  const country = 'SA';
  const alerts = new Map<number, Readonly<Record<string, { readonly message: string }>>>([
    [
      7,
      {
        l10n_sa_edi_invalid_partner: { message: 'Supplier and Buyer are the same.' },
        l10n_sa_edi_no_tax_lines: { message: 'No tax.' },
      },
    ],
    [8, {}],
  ]);

  test('a Saudi company reduces each alert to its message, in order', () => {
    expect(
      posMoveDataWithAlerts({
        data: [
          { id: 7, name: 'INV/1' },
          { id: 8, name: 'INV/2' },
          { id: 9, name: 'INV/3' },
        ],
        companyCountryCode: country,
        alertsById: alerts,
      }),
    ).toEqual([
      {
        id: 7,
        name: 'INV/1',
        _l10n_sa_alerts: [{ message: 'Supplier and Buyer are the same.' }, { message: 'No tax.' }],
      },
      { id: 8, name: 'INV/2' },
      { id: 9, name: 'INV/3' },
    ]);
  });

  test('another company keeps the data unchanged', () => {
    expect(
      posMoveDataWithAlerts({
        data: [{ id: 7 }],
        companyCountryCode: 'AE',
        alertsById: alerts,
      }),
    ).toEqual([{ id: 7 }]);
  });

  test('an empty data list stays empty', () => {
    expect(
      posMoveDataWithAlerts({ data: [], companyCountryCode: country, alertsById: alerts }),
    ).toEqual([]);
  });

  test('does not mutate the input records', () => {
    const record = { id: 7 };
    posMoveDataWithAlerts({ data: [record], companyCountryCode: country, alertsById: alerts });
    expect(record).toEqual({ id: 7 });
  });
});

describe('resourceFieldMapping (l10n_sa_edi_document.py:8-12)', () => {
  test('adds the pos.order resource field to the inherited mapping', () => {
    expect(resourceFieldMapping({ 'account.move': 'account_move_id' })).toEqual({
      'account.move': 'account_move_id',
      'pos.order': 'pos_order_id',
    });
  });

  test('overrides an existing pos.order entry like the Python dict literal', () => {
    expect(resourceFieldMapping({ 'pos.order': 'old' })).toEqual({ 'pos.order': 'pos_order_id' });
  });

  test('does not mutate the inherited mapping', () => {
    const base = { 'account.move': 'account_move_id' };
    resourceFieldMapping(base);
    expect(base).toEqual({ 'account.move': 'account_move_id' });
  });
});

describe('invoicePdfPlan (account_move.py:24-38)', () => {
  test('generates the PDF with no sending method when the invoice has none', () => {
    expect(invoicePdfPlan(false)).toEqual({ generateAndSend: true, sendingMethods: [] });
  });

  test('does nothing when a PDF already exists', () => {
    expect(invoicePdfPlan(true)).toEqual({ generateAndSend: false, sendingMethods: [] });
  });
});
