import { describe, expect, test } from 'bun:test';

import {
  CURRENCY_MAPPING,
  codePointLength,
  crc16,
  currencyCode,
  serialize,
  truncateCodePoints,
} from '@odoo/addon-account-qr-code-emv';

// account_qr_code_emv ships no tests/ directory; these cases come from the
// source (Odoo 20 @ 67611077d3ee) and from the localizations that exercise the
// base helpers: addons/l10n_vn/tests/test_l10n_vn_emv_qr.py.
describe('_serialize (res_bank.py:30-35)', () => {
  test('tag and code-point length are two digits each', () => {
    expect(serialize(0, '01')).toBe('000201');
    expect(serialize(1, '12')).toBe('010212');
    expect(serialize(52, '0000')).toBe('52040000');
  });

  test('None and empty string are omitted, 0 is kept', () => {
    expect(serialize(54, null)).toBe('');
    expect(serialize(54, '')).toBe('');
    expect(serialize(62, 0)).toBe('62010');
  });

  test('the length counts code points, not UTF-16 units', () => {
    expect(serialize(59, 'café')).toBe('5904café');
    expect(serialize(59, 'a😀b')).toBe('5903a😀b');
  });

  test('a value with a None tag is a TypeError like Python f-formatting', () => {
    expect(() => serialize(null, 'x')).toThrow();
  });
});

describe('_get_crc16 (res_bank.py:66-76)', () => {
  test('CCITT-FALSE check value for "123456789" is 0x29B1', () => {
    expect(crc16(new TextEncoder().encode('123456789'))).toBe(0x29b1);
  });

  test('the VietQR payload CRC matches the l10n_vn test vector (test file:89-102)', () => {
    const payload =
      '00020101021238590010A0000007270129000697042201156607040600001290208QRIBFTTA52040000530370454031005802VN5914company_1_data6007Vietnam62150811INVTEST000163042656';
    const body = new TextEncoder().encode(payload.slice(0, -4));
    expect(crc16(body).toString(16).padStart(4, '0').toUpperCase()).toBe('2656');
  });

  test('the accented payload CRC matches the l10n_vn test vector (test file:109-123)', () => {
    const payload =
      '00020101021238590010A0000007270129000697042201156607040600001290208QRIBFTTA52040000530370454031005802VN5914aAeEoOiIuUyYdD6007Vietnam62150811INVTEST00026304E1C2';
    const body = new TextEncoder().encode(payload.slice(0, -4));
    expect(crc16(body).toString(16).padStart(4, '0').toUpperCase()).toBe('E1C2');
  });

  test('polynomial and initial value are parameters', () => {
    // CRC-16/ARC-style parameters are not the Odoo ones; only the default is
    // verified against Odoo. This pins that the parameters are honoured.
    const data = new TextEncoder().encode('123456789');
    expect(crc16(data, 0x1021, 0xffff)).toBe(0x29b1);
    expect(crc16(data, 0x1021, 0x0000)).not.toBe(0x29b1);
  });
});

describe('const.py currency mapping', () => {
  test('known codes', () => {
    expect(currencyCode('EUR')).toBe('978');
    expect(currencyCode('USD')).toBe('840');
    expect(currencyCode('VND')).toBe('704');
    expect(CURRENCY_MAPPING.EUR).toBe('978');
  });

  test('an unknown currency raises like the Python KeyError', () => {
    expect(() => currencyCode('XXX')).toThrow('no EMV currency code for XXX');
  });
});

describe('code point helpers', () => {
  test('codePointLength counts code points', () => {
    expect(codePointLength('abc')).toBe(3);
    expect(codePointLength('a😀b')).toBe(3);
  });

  test('truncateCodePoints slices like Python value[:max]', () => {
    expect(truncateCodePoints('abcdef', 3)).toBe('abc');
    expect(truncateCodePoints('abc', 3)).toBe('abc');
    expect(truncateCodePoints('a😀b😀', 2)).toBe('a😀');
  });
});
