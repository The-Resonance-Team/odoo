import { describe, expect, test } from 'bun:test';
import { getCrc8, getTbaiId, getTbaiQr } from '@odoo/addon-l10n-es-edi-tbai';

// Independent bitwise CRC-8 (polynomial 0x07, initial value 0): the reference
// for the table-driven Odoo implementation. The standard check value of this
// CRC is 0xF4 for "123456789".
function referenceCrc8(data: string): string {
  let crc = 0;
  for (const char of data) {
    crc ^= char.charCodeAt(0);
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x80 ? ((crc << 1) ^ 0x07) & 0xff : (crc << 1) & 0xff;
    }
  }
  return String(crc).padStart(3, '0');
}

describe('getCrc8 (l10n_es_edi_tbai_document.py:870-874)', () => {
  test('the CRC-8/ATM check value', () => {
    expect(getCrc8('123456789')).toBe('244');
  });

  test('matches the independent bitwise implementation', () => {
    for (const value of [
      '',
      'TBAI',
      'TBAI-A12345674-010125-abcdefghijklm-',
      'https://batuz.eus/QRTBAI/?id=x&s=y',
    ]) {
      expect(getCrc8(value)).toBe(referenceCrc8(value));
    }
  });

  test('is always three digits', () => {
    expect(getCrc8('')).toBe('000');
  });
});

describe('getTbaiId (l10n_es_edi_tbai_document.py:836-851)', () => {
  const input = {
    isInChain: true,
    companyVat: 'ESA12345674',
    registrationDate: new Date(Date.UTC(2025, 0, 1)),
    signature: 'abcdefghijklmnop',
  };

  test('TBAI-NIF-ddmmyy-13 signature chars-CRC8', () => {
    const withoutCrc = 'TBAI-A12345674-010125-abcdefghijklm-';
    expect(getTbaiId(input)).toBe(withoutCrc + referenceCrc8(withoutCrc));
  });

  test('empty when the document is not in the chain', () => {
    expect(getTbaiId({ ...input, isInChain: false })).toBe('');
  });
});

describe('getTbaiQr (l10n_es_edi_tbai_document.py:853-868)', () => {
  const input = {
    agency: 'gipuzkoa' as const,
    isTestEnv: true,
    isInChain: true,
    tbaiId: 'TBAI-A12345674-010125-abcdefghijklm-123',
    sequence: 'INVTEST',
    number: '01',
    importe: '4840.00',
  };

  test('the agency QR URL with its CRC8 suffix', () => {
    const withoutCrc =
      'https://tbai.prep.gipuzkoa.eus/qr/?id=TBAI-A12345674-010125-abcdefghijklm-123&s=INVTEST&nf=01&i=4840.00';
    expect(getTbaiQr(input)).toBe(withoutCrc + '&cr=' + referenceCrc8(withoutCrc));
  });

  test('uses the production URL outside the test environment', () => {
    const withoutCrc =
      'https://tbai.egoitza.gipuzkoa.eus/qr/?id=TBAI-A12345674-010125-abcdefghijklm-123&s=INVTEST&nf=01&i=4840.00';
    expect(getTbaiQr({ ...input, isTestEnv: false })).toBe(
      withoutCrc + '&cr=' + referenceCrc8(withoutCrc),
    );
  });

  test('empty when the document is not in the chain', () => {
    expect(getTbaiQr({ ...input, isInChain: false })).toBe('');
  });
});
