import { describe, expect, test } from 'bun:test';

import { certificateQrPath } from '@odoo/addon-l10n-pl-edi-offline';

// account_move.py:158-187.

const VALID = {
  host: 'qr-test.ksef.mf.gov.pl',
  hasCertificate: true,
  hasPrivateKey: true,
  invoiceHash: 'HASH',
  sellerNip: '1234567890',
  companyNip: '9876543210',
  serialNumber: '255',
};

describe('certificate QR path (account_move.py:158-187)', () => {
  test('the serial is 16 uppercase hex digits', () => {
    expect(certificateQrPath(VALID)).toBe(
      'qr-test.ksef.mf.gov.pl/certificate/Nip/9876543210/1234567890/00000000000000FF/HASH',
    );
  });

  test('a larger serial is padded to 16 digits', () => {
    expect(certificateQrPath({ ...VALID, serialNumber: '65535' })).toContain('/000000000000FFFF/');
  });

  test('a missing certificate, key, hash or seller NIP gives an empty path', () => {
    expect(certificateQrPath({ ...VALID, hasCertificate: false })).toBe('');
    expect(certificateQrPath({ ...VALID, hasPrivateKey: false })).toBe('');
    expect(certificateQrPath({ ...VALID, invoiceHash: '' })).toBe('');
    expect(certificateQrPath({ ...VALID, sellerNip: null })).toBe('');
  });

  test('a non-decimal serial raises like int()', () => {
    expect(() => certificateQrPath({ ...VALID, serialNumber: 'abc' })).toThrow();
    expect(() => certificateQrPath({ ...VALID, serialNumber: '' })).toThrow();
  });
});
