import { describe, expect, test } from 'bun:test';
import { createDecipheriv } from 'node:crypto';

import {
  QFPAY_AES_IV,
  QFPAY_CURRENCY,
  QFPAY_NOTIFY_ACTION,
  QFPAY_PAYMENT_TYPES,
  QFPAY_POS_DATA_FIELDS,
  QFPAY_PROVIDER,
  TERMINAL_PROVIDER_QFPAY,
  addQfpayTerminalProvider,
  buildQfpaySignedRequest,
  buildQfpayWebhookNotification,
  checkQfpayHkdCurrency,
  computeQfpayDigest,
  computeQfpayPosDataFields,
  encryptQfpayPayload,
  formatQfpaySignPayload,
  formatQfpayTradeNo,
  parseQfpayTradeNo,
  verifyQfpayNotificationSignature,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_qfpay/models/pos_payment_method.py
//   _get_terminal_provider_selection :17-18
//   _load_pos_data_fields            :42-46
//   _check_qfpay_terminal            :48-52
//   qfpay_sign_request               :54-90
//   _qfpay_handle_webhook            :92-98
// Odoo 20 source: odoo-old/addons/pos_qfpay/controllers/main.py
//   qfpay_notify                     :16-56

describe('provider selection and POS fields', () => {
  test('adds the QFPay terminal provider without mutating the base selection', () => {
    const base = [['adyen', 'Adyen']] as const;
    const out = addQfpayTerminalProvider(base);
    expect(out).toEqual([
      ['adyen', 'Adyen'],
      ['qfpay', 'QFPay'],
    ]);
    expect(base).toEqual([['adyen', 'Adyen']]);
    expect(TERMINAL_PROVIDER_QFPAY).toEqual([QFPAY_PROVIDER, 'QFPay']);
  });

  test('appends the QFPay POS data fields', () => {
    const base = ['name', 'type'];
    const out = computeQfpayPosDataFields(base);
    expect(out).toEqual(['name', 'type', 'qfpay_terminal_ip_address', 'qfpay_payment_type']);
    expect(base).toEqual(['name', 'type']);
    expect(QFPAY_POS_DATA_FIELDS).toEqual(['qfpay_terminal_ip_address', 'qfpay_payment_type']);
  });

  test('exposes the Odoo payment type codes', () => {
    expect(QFPAY_PAYMENT_TYPES).toEqual([
      'card_payment',
      'wx',
      'alipay',
      'payme',
      'union',
      'fps',
      'octopus',
      'unionpay_card',
      'amex_card',
    ]);
  });
});

describe('checkQfpayHkdCurrency', () => {
  test('rejects a qfpay method whose company currency is not HKD', () => {
    expect(checkQfpayHkdCurrency({ paymentProvider: 'qfpay', currencyName: 'USD' })).toEqual({
      ok: false,
      reason: 'qfpay-hkd-only',
    });
  });

  test('accepts qfpay in HKD', () => {
    expect(
      checkQfpayHkdCurrency({ paymentProvider: 'qfpay', currencyName: QFPAY_CURRENCY }),
    ).toEqual({
      ok: true,
    });
  });

  test('ignores non-qfpay providers', () => {
    expect(checkQfpayHkdCurrency({ paymentProvider: 'adyen', currencyName: 'USD' })).toEqual({
      ok: true,
    });
    expect(checkQfpayHkdCurrency({ paymentProvider: null, currencyName: null })).toEqual({
      ok: true,
    });
  });
});

describe('trade number format/parse', () => {
  test('formats the out_trade_no as uuid--session--pm', () => {
    expect(formatQfpayTradeNo({ paymentUuid: 'u1', sessionId: '5', paymentMethodId: '7' })).toBe(
      'u1--5--7',
    );
  });

  test('parses a valid out_trade_no', () => {
    expect(parseQfpayTradeNo('u1--5--7')).toEqual({
      paymentUuid: 'u1',
      sessionId: '5',
      paymentMethodId: '7',
    });
  });

  test('rejects malformed trade numbers', () => {
    expect(parseQfpayTradeNo('u1--5')).toBeNull();
    expect(parseQfpayTradeNo('u1--5--7--8')).toBeNull();
    expect(parseQfpayTradeNo('')).toBeNull();
    expect(parseQfpayTradeNo(null)).toBeNull();
    expect(parseQfpayTradeNo(undefined)).toBeNull();
    expect(parseQfpayTradeNo('u1----7')).toBeNull();
  });
});

describe('request signing', () => {
  const key = 'my_qfpay_pos_key';
  const payload = {
    func_type: 1001,
    amt: 10.5,
    channel: 'card_payment',
    out_trade_no: 'u1--5--7',
  };

  test('formats payload sorted by key with quoted strings and bare numbers', () => {
    // Source: qfpay_sign_request sorts items, quotes strings, emits numbers bare.
    expect(formatQfpaySignPayload(payload)).toBe(
      "{amt=10.5,channel='card_payment',func_type=1001,out_trade_no='u1--5--7'}",
    );
  });

  test('treats null/undefined values as empty strings', () => {
    expect(formatQfpaySignPayload({ b: undefined, a: null, c: 'x' })).toBe("{a='',b='',c='x'}");
  });

  test('computes the uppercase MD5 digest over formatted payload + key', () => {
    const formatted = formatQfpaySignPayload(payload);
    expect(computeQfpayDigest(formatted, key)).toBe('258C41D57473B53C7466924F4269DAB2');
  });

  test('encrypts with AES-128-CBC PKCS7 and fixed IV, decryptable back to the plaintext', () => {
    const formatted = formatQfpaySignPayload(payload);
    const digest = computeQfpayDigest(formatted, key);
    const plaintext = '{content:' + formatted + ", digest:'" + digest + "'}";
    const encrypted = encryptQfpayPayload(plaintext, key);
    // Value pinned by running the Odoo algorithm against the same inputs.
    expect(encrypted).toBe(
      'R8EnB7i8qH55P7/TYiQA9sCFsgE8mNmzGsWY7kN600X7v+ww+KDRyjWekpi9SmgbpSWsMbYOGOletpXCeAUU3JfpfKAnnEq/ryAZHUb4xKqZEJn6teQY9pF5wl8A4puQ6D2/hIAuDTHFYb0Raf0dwtkMDYp9HhLmXJY5UntQoNY=',
    );

    const decipher = createDecipheriv(
      'aes-128-cbc',
      Buffer.from(key, 'utf8'),
      Buffer.from(QFPAY_AES_IV, 'utf8'),
    );
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encrypted, 'base64')),
      decipher.final(),
    ]).toString('utf8');
    expect(decrypted).toBe(plaintext);
  });

  test('buildQfpaySignedRequest produces the full signed request', () => {
    const encrypted = buildQfpaySignedRequest(payload, key);
    const decipher = createDecipheriv(
      'aes-128-cbc',
      Buffer.from(key, 'utf8'),
      Buffer.from(QFPAY_AES_IV, 'utf8'),
    );
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encrypted, 'base64')),
      decipher.final(),
    ]).toString('utf8');
    expect(decrypted).toBe(
      "{content:{amt=10.5,channel='card_payment',func_type=1001,out_trade_no='u1--5--7'}, digest:'258C41D57473B53C7466924F4269DAB2'}",
    );
  });
});

describe('notification signature verification', () => {
  const notificationKey = 'my_qfpay_notification_key';
  const rawBody = '{"out_trade_no":"u1--5--7","status":"1"}';

  function sign(body: string, key: string): string {
    return new Bun.CryptoHasher('md5')
      .update(body + key)
      .digest('hex')
      .toUpperCase();
  }

  test('accepts a valid signature', () => {
    const signature = sign(rawBody, notificationKey);
    expect(
      verifyQfpayNotificationSignature({
        rawBody,
        notificationKey,
        signatureHeader: signature,
      }),
    ).toBe(true);
  });

  test('rejects a wrong signature', () => {
    expect(
      verifyQfpayNotificationSignature({
        rawBody,
        notificationKey,
        signatureHeader: 'BAD',
      }),
    ).toBe(false);
  });

  test('rejects a missing signature header', () => {
    expect(
      verifyQfpayNotificationSignature({ rawBody, notificationKey, signatureHeader: null }),
    ).toBe(false);
    expect(
      verifyQfpayNotificationSignature({ rawBody, notificationKey, signatureHeader: undefined }),
    ).toBe(false);
  });

  test('accepts a Uint8Array body (raw bytes as received)', () => {
    const bodyBytes = new TextEncoder().encode(rawBody);
    const signature = sign(rawBody, notificationKey);
    expect(
      verifyQfpayNotificationSignature({
        rawBody: bodyBytes,
        notificationKey,
        signatureHeader: signature,
      }),
    ).toBe(true);
  });
});

describe('webhook notification payload', () => {
  test('builds the POS notification shape', () => {
    expect(
      buildQfpayWebhookNotification({
        response: { status: '1', syssn: 'S1' },
        lineUuid: 'line-1',
      }),
    ).toEqual({
      response: { status: '1', syssn: 'S1' },
      line_uuid: 'line-1',
    });
    expect(QFPAY_NOTIFY_ACTION).toBe('QFPAY_LATEST_RESPONSE');
  });
});
