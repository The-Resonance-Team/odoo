import { describe, expect, test } from 'bun:test';

import {
  POS_FBR_SETTINGS_FIELDS,
  pkCashPaymentMethodCode,
  pkDateTimeString,
  pkGeneratePayload,
  pkInvoiceQr,
  pkOrderUsin,
  pkPayloadJson,
  pkPaymentMode,
  pkPosBaseLines,
  pkPosCredentials,
  pkQrCodeSrc,
  pkReceiptQrValue,
  pkServiceFeeProductIds,
} from '@odoo/addon-l10n-pk-edi-pos';

import { config, line, order, payment, product, SANDBOX_TOKEN } from './fixtures';

describe('_l10n_pk_edi_pos_usin (models/pos_order.py:185-187)', () => {
  test('the POS reference without spaces, else the order name', () => {
    expect(pkOrderUsin({ posReference: 'Order 00005-001', name: 'POS/0005' })).toBe(
      'Order00005-001',
    );
    expect(pkOrderUsin({ posReference: '', name: 'POS/0005' })).toBe('POS/0005');
    expect(pkOrderUsin({ posReference: null, name: 'POS/0005' })).toBe('POS/0005');
  });
});

describe('_l10n_pk_edi_pos_credentials (models/pos_config.py:40-46)', () => {
  test('the sandbox uses the test shop id and the sandbox token', () => {
    expect(pkPosCredentials(config({ sandbox: true }), SANDBOX_TOKEN)).toEqual({
      posid: 900005,
      token: SANDBOX_TOKEN,
    });
  });

  test('production uses the shop id and shop token', () => {
    expect(pkPosCredentials(config({ sandbox: false }))).toEqual({
      posid: 110014,
      token: 'prod-token',
    });
  });

  test('unset values stay null', () => {
    expect(pkPosCredentials(config({ sandbox: true, testIdentifier: null }), null)).toEqual({
      posid: null,
      token: null,
    });
  });
});

describe('_l10n_pk_edi_pos_payment_mode (models/pos_order.py:189-198)', () => {
  test('no payment is cash, one code is that code, several are mixed', () => {
    expect(pkPaymentMode([])).toBe(1);
    expect(pkPaymentMode([payment('1')])).toBe(1);
    expect(pkPaymentMode([payment('2')])).toBe(2);
    expect(pkPaymentMode([payment('1'), payment('1')])).toBe(1);
    expect(pkPaymentMode([payment('2'), payment('6')])).toBe(5);
  });

  test('an unset code is in the set, so a lone one is int(False) = 0', () => {
    expect(pkPaymentMode([payment(null)])).toBe(0);
    expect(pkPaymentMode([payment('1'), payment(null)])).toBe(5);
  });
});

describe('_create_cash_payment_method (models/pos_config.py:48-53)', () => {
  test('a Pakistani company gets the cash code', () => {
    expect(pkCashPaymentMethodCode('PK')).toBe('1');
    expect(pkCashPaymentMethodCode('US')).toBeNull();
    expect(pkCashPaymentMethodCode(null)).toBeNull();
  });
});

describe('_get_special_products (models/pos_config.py:55-62)', () => {
  test('the default fee product and every config fee product', () => {
    expect([...pkServiceFeeProductIds(7, [8, 9, null, 8])]).toEqual([7, 8, 9]);
    expect([...pkServiceFeeProductIds(null, [])]).toEqual([]);
  });
});

describe('FBR field mappings', () => {
  test('the settings fields mirror the pos.config fields', () => {
    expect(POS_FBR_SETTINGS_FIELDS).toHaveLength(7);
    expect(POS_FBR_SETTINGS_FIELDS[0]).toEqual([
      'pos_l10n_pk_edi_pos_enabled',
      'l10n_pk_edi_pos_enabled',
    ]);
    expect(POS_FBR_SETTINGS_FIELDS[6]).toEqual([
      'pos_l10n_pk_edi_pos_sandbox',
      'l10n_pk_edi_pos_sandbox',
    ]);
  });

  test('the receipt gets the order QR only in Pakistan and when it exists', () => {
    expect(pkReceiptQrValue('PK', 'FBR-QR')).toBe('FBR-QR');
    expect(pkReceiptQrValue('US', 'FBR-QR')).toBeNull();
    expect(pkReceiptQrValue('PK', null)).toBeNull();
  });
});

describe('the invoice FBR QR (models/account_move.py:9-23)', () => {
  test('the first POS order QR wins', () => {
    expect(pkInvoiceQr([null, 'QR-1', 'QR-2'])).toBe('QR-1');
    expect(pkInvoiceQr([])).toBeNull();
    expect(pkInvoiceQr([null, ''])).toBeNull();
  });

  test('the barcode source is urlencoded in Odoo field order', () => {
    expect(pkQrCodeSrc('9000052011142444901')).toBe(
      '/report/barcode/?barcode_type=QR&quiet=0&value=9000052011142444901&width=200&height=200',
    );
  });
});

describe('datetime and payload JSON', () => {
  test('DateTime is the UTC string fields.Datetime.to_string gives', () => {
    expect(pkDateTimeString(new Date('2026-05-01T10:20:30Z'))).toBe('2026-05-01 10:20:30');
    expect(pkDateTimeString(new Date('2026-05-01T23:59:59.999Z'))).toBe('2026-05-01 23:59:59');
  });

  test('the JSON keeps Python int and float shapes', () => {
    const payload = pkGeneratePayload(order());
    const json = pkPayloadJson(payload);
    expect(JSON.parse(json)).toEqual(payload);
    expect(json.split('\n')[0]).toBe('{');
    expect(json.split('\n')[1]).toBe('    "InvoiceNumber": "",');
    expect(json).toContain('"POSID": 900005');
    expect(json).toContain('"PaymentMode": 1');
    expect(json).toContain('"InvoiceType": 1');
    expect(json).toContain('"Quantity": 2.0');
    expect(json).toContain('"TaxRate": 17.0');
    expect(json).toContain('"TotalBillAmount": 234.0');
  });

  test('an empty order keeps the int zero of sum() for TotalQuantity', () => {
    const empty = pkGeneratePayload(order({ lines: [], payments: [] }));
    expect(empty.TotalQuantity).toBe(0);
    expect(pkPayloadJson(empty)).toContain('"TotalQuantity": 0,');
  });

  test('non-ASCII is escaped like ensure_ascii', () => {
    const unicode = pkGeneratePayload(order({ lines: [line({ fullProductName: 'Ürün' })] }));
    expect(pkPayloadJson(unicode)).toContain('"ItemName": "\\u00dcr\\u00fcn"');
  });
});

describe('_prepare_base_lines_for_taxes_computation (point_of_sale/models/pos_order_line.py:286-334)', () => {
  test('a refund document flips the stored negative quantity back', () => {
    const [refund] = pkPosBaseLines(order({ isRefund: true, amountTotal: -234 }), [
      line({ qty: -2, discount: 10 }),
    ]);
    expect(refund).toMatchObject({ quantity: 2, priceUnit: 100, discount: 10, isRefund: true });
  });

  test('a sale keeps the quantity and defaults the discount', () => {
    const [sale] = pkPosBaseLines(order({ isRefund: false, amountTotal: 234 }), [line({ qty: 2 })]);
    expect(sale).toMatchObject({ quantity: 2, discount: 0, isRefund: false });
  });

  test('the grouped-invoice document type overrides the order sign', () => {
    const [grouped] = pkPosBaseLines(
      order({ isRefund: false, amountTotal: 234, isRefundDocument: true }),
      [line({ qty: 2 })],
    );
    expect(grouped!.quantity).toBe(-2);
  });

  test('the product of a line is not part of the base line', () => {
    const [sale] = pkPosBaseLines(order(), [line({ product: product({ id: 42 }) })]);
    expect(sale).not.toHaveProperty('productId');
  });
});
