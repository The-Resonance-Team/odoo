import { describe, expect, test } from 'bun:test';

import {
  checkQrIbanRange,
  formatAccountNumber,
  getIbanPart,
  normalizeAccountNumber,
  prepareQrIban,
  qrIbanFromAccountNumber,
  sanitizeAccountNumber,
  validateIban,
  validateQrIban,
} from '@odoo/addon-l10n-ch';

// IBANs from the Odoo l10n_ch tests (test_swissqr.py:14-15) and the classic
// German example of the Odoo IBAN template table.
const CH_IBAN = 'CH15 3881 5158 3845 3843 7';
const QR_IBAN = 'CH21 3080 8001 2345 6782 7';
const DE_IBAN = 'DE89 3704 0044 0532 0130 00';

describe('IBAN helpers (bank_account_number.py)', () => {
  test('normalize removes separators, underscore and case', () => {
    expect(normalizeAccountNumber(CH_IBAN)).toBe('CH1538815158384538437');
    expect(normalizeAccountNumber('ab_1-2 .')).toBe('AB12');
    expect(normalizeAccountNumber(null)).toBe('');
  });

  test('sanitize keeps underscore, unlike normalize (res_partner_bank.py:8-11)', () => {
    expect(sanitizeAccountNumber('ab_1-2 .')).toBe('AB_12');
    expect(sanitizeAccountNumber('')).toBe('');
  });

  test('getIbanPart reads the bank part of the Swiss template', () => {
    expect(getIbanPart(QR_IBAN, 'bank')).toBe('30808');
    expect(getIbanPart(CH_IBAN, 'bank')).toBe('38815');
    expect(getIbanPart(QR_IBAN, 'check')).toBe('21');
    expect(getIbanPart(QR_IBAN, 'unknown')).toBeNull();
  });

  test('valid Swiss IBANs normalize to their compact form', () => {
    expect(validateIban(CH_IBAN)).toEqual({ ok: true, iban: 'CH1538815158384538437' });
    expect(validateIban('CH4431999123000889012')).toEqual({
      ok: true,
      iban: 'CH4431999123000889012',
    });
    expect(validateIban(DE_IBAN)).toEqual({ ok: true, iban: 'DE89370400440532013000' });
  });

  test('invalid IBANs return the Odoo message', () => {
    expect(validateIban('')).toEqual({ ok: false, message: 'There is no IBAN code.' });
    expect(validateIban('XX00 1234')).toEqual({
      ok: false,
      message: 'The IBAN is invalid, it should begin with the country code',
    });
    expect(validateIban('CH15 3881 5158 3845 3843 8')).toEqual({
      ok: false,
      message: 'This IBAN does not pass the validation check, please verify it.',
    });
    const wrongLength = validateIban('CH15 3881');
    expect(wrongLength.ok).toBe(false);
    if (!wrongLength.ok) {
      expect(wrongLength.message).toContain(
        'You should have entered something like this CHkk BBBB BCCC CCCC CCCC C',
      );
      expect(wrongLength.message).toContain('Where B = National bank code');
    }
  });

  test('formatAccountNumber groups a valid IBAN by four', () => {
    expect(formatAccountNumber('CH2130808001234567827')).toBe(QR_IBAN);
    expect(formatAccountNumber('not an iban')).toBe('not an iban');
  });

  test('QR-IBAN range is the 30000-31999 IID', () => {
    expect(checkQrIbanRange(QR_IBAN)).toBe(true);
    expect(checkQrIbanRange(CH_IBAN)).toBe(false);
    expect(checkQrIbanRange(null)).toBe(false);
    expect(checkQrIbanRange('CH21')).toBe(false);
  });

  test('validateQrIban requires a valid Swiss/LI QR-IBAN', () => {
    expect(validateQrIban(QR_IBAN)).toEqual({ ok: true, iban: 'CH2130808001234567827' });
    expect(validateQrIban(CH_IBAN)).toEqual({
      ok: false,
      message: 'QR-IBAN \u201cCH15 3881 5158 3845 3843 7\u201d is invalid.',
    });
    expect(validateQrIban(DE_IBAN)).toEqual({
      ok: false,
      message: 'QR-IBAN numbers are only available in Switzerland.',
    });
  });

  test('prepareQrIban validates then formats, as create/write do', () => {
    expect(prepareQrIban('CH2130808001234567827')).toEqual({ ok: true, value: QR_IBAN });
    expect(prepareQrIban(CH_IBAN).ok).toBe(false);
  });

  test('qrIbanFromAccountNumber stores only a valid QR-IBAN', () => {
    expect(qrIbanFromAccountNumber(QR_IBAN)).toBe('CH2130808001234567827');
    expect(qrIbanFromAccountNumber(CH_IBAN)).toBeNull();
  });
});
