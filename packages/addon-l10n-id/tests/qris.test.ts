import { describe, expect, test } from 'bun:test';

import {
  checkIdQrCode,
  idQrCodeGenerationParams,
  idQrErrorMessage,
  idQrMethodEntries,
  idQrisReusableContent,
  ID_QR_METHOD,
} from '@odoo/addon-l10n-id';

describe('l10n_id QRIS bank decisions (res_bank.py)', () => {
  test('appends the QRIS method to the available methods', () => {
    expect(ID_QR_METHOD).toEqual(['id_qr', 'QRIS', 40]);
    expect(idQrMethodEntries([['sct', 'SEPA', 10]])).toEqual([
      ['sct', 'SEPA', 10],
      ['id_qr', 'QRIS', 40],
    ]);
    expect(idQrMethodEntries([])).toEqual([['id_qr', 'QRIS', 40]]);
  });

  test('checks country, currency and credentials in Odoo order', () => {
    const base = {
      qrMethod: 'id_qr',
      countryCode: 'ID',
      currencyName: 'IDR',
      hasApiKey: true,
      hasMerchantId: true,
    };
    expect(idQrErrorMessage(base)).toBeNull();
    expect(idQrErrorMessage({ ...base, countryCode: 'VN' })).toBe(
      'You cannot generate a QRIS QR code with a bank account that is not in Indonesia.',
    );
    // The country message wins over the currency and credential messages.
    expect(
      idQrErrorMessage({ ...base, countryCode: null, currencyName: 'USD', hasApiKey: false }),
    ).toBe('You cannot generate a QRIS QR code with a bank account that is not in Indonesia.');
    expect(idQrErrorMessage({ ...base, currencyName: 'USD' })).toBe(
      'You cannot generate a QRIS QR code with a currency other than IDR',
    );
    expect(idQrErrorMessage({ ...base, hasApiKey: false })).toBe(
      "To use QRIS QR code, Please setup the QRIS API Key and Merchant ID on the bank's configuration",
    );
    expect(idQrErrorMessage({ ...base, hasMerchantId: false })).toBe(
      "To use QRIS QR code, Please setup the QRIS API Key and Merchant ID on the bank's configuration",
    );
    // Another localization owns its method; this module returns no message.
    expect(idQrErrorMessage({ ...base, qrMethod: 'sct', countryCode: 'VN' })).toBeNull();
  });

  test('requires a non-zero amount for QRIS', () => {
    expect(checkIdQrCode('id_qr', 0)).toBe('The amount must be set to generate a QR code.');
    expect(checkIdQrCode('id_qr', null)).toBe('The amount must be set to generate a QR code.');
    expect(checkIdQrCode('id_qr', 100)).toBeNull();
    // Other methods fall through to the base checks.
    expect(checkIdQrCode('sct', 0)).toBeNull();
  });

  test('reuses a QR only for the same amount inside the 25 minute window', () => {
    const now = new Date('2024-02-27T04:15:00Z');
    const latest = {
      amount: 100,
      createdAt: new Date('2024-02-27T03:50:01Z'), // 1499 s
      content: 'Test Content',
    };
    expect(idQrisReusableContent({ latest, amount: 100, now })).toBe('Test Content');
    // int(100.9) == 100.
    expect(idQrisReusableContent({ latest, amount: 100.9, now })).toBe('Test Content');
    expect(
      idQrisReusableContent({
        latest: { ...latest, createdAt: new Date('2024-02-27T03:50:00Z') }, // exactly 1500 s
        amount: 100,
        now,
      }),
    ).toBeNull();
    expect(idQrisReusableContent({ latest, amount: 101, now })).toBeNull();
    expect(idQrisReusableContent({ latest: null, amount: 100, now })).toBeNull();
    expect(idQrisReusableContent({ latest, amount: 100, now, maxReuseSeconds: 1499 })).toBeNull();
  });

  test('builds QR generation params only for online QRIS', () => {
    const input = { qrMethod: 'id_qr', isOnlineQr: true, qrValue: 'Test Content' };
    expect(idQrCodeGenerationParams(input)).toEqual({
      barcode_type: 'QR',
      quiet: 0,
      width: 120,
      height: 120,
      value: 'Test Content',
    });
    expect(idQrCodeGenerationParams({ ...input, isOnlineQr: false })).toEqual({});
    expect(idQrCodeGenerationParams({ ...input, qrMethod: 'sct' })).toEqual({});
  });
});
