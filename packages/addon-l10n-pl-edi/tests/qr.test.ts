import { describe, expect, test } from 'bun:test';

import {
  buildKsefQrLink,
  formatKsefQrDate,
  ksefQrHost,
  ksefXmlHash,
  parseKsefQrXmlValues,
} from '@odoo/addon-l10n-pl-edi';

import { QR_DOCUMENT } from './fixtures/ksef-xml';

// account_move.py:309-352 and test_l10n_pl_edi.py:1245-1265, 1389-1404.
// The hash is the base64url SHA-256 of QR_DOCUMENT, computed independently
// with Python's hashlib/base64, as Odoo's test does.
const QR_HASH = 't6BFd1l_NmlAMawzYucI98WQsCSpV8rKT2OMFzzF5vk';

describe('KSeF QR link', () => {
  test('the host depends on the mode', () => {
    expect(ksefQrHost('prod')).toBe('qr.ksef.mf.gov.pl');
    expect(ksefQrHost('test')).toBe('qr-test.ksef.mf.gov.pl');
    expect(ksefQrHost('anything-else')).toBe('qr-test.ksef.mf.gov.pl');
  });

  test('the hash is urlsafe base64 SHA-256 without padding', () => {
    expect(ksefXmlHash(QR_DOCUMENT)).toBe(QR_HASH);
    expect(ksefXmlHash('')).toBe('');
  });

  test('the seller NIP and P_1 come from the XML', () => {
    expect(parseKsefQrXmlValues(QR_DOCUMENT)).toEqual({
      sellerNip: '1234567883',
      invoiceDate: '2026-01-23',
    });
  });

  test('an unreadable XML has no values', () => {
    expect(parseKsefQrXmlValues('not an XML')).toEqual({ sellerNip: null, invoiceDate: null });
    expect(parseKsefQrXmlValues('')).toEqual({ sellerNip: null, invoiceDate: null });
    expect(
      parseKsefQrXmlValues(
        '<Faktura><Podmiot1><DaneIdentyfikacyjne><NIP>1</NIP></DaneIdentyfikacyjne></Podmiot1><Fa/></Faktura>',
      ),
    ).toEqual({ sellerNip: '1', invoiceDate: null });
  });

  test('the link is the KSeF invoice URL', () => {
    expect(buildKsefQrLink({ countryCode: 'PL', xml: QR_DOCUMENT, mode: 'test' })).toBe(
      `https://qr-test.ksef.mf.gov.pl/invoice/1234567883/23-01-2026/${QR_HASH}`,
    );
    expect(buildKsefQrLink({ countryCode: 'PL', xml: QR_DOCUMENT, mode: 'prod' })).toBe(
      `https://qr.ksef.mf.gov.pl/invoice/1234567883/23-01-2026/${QR_HASH}`,
    );
  });

  test('no link outside Poland or without readable content', () => {
    expect(buildKsefQrLink({ countryCode: 'DE', xml: QR_DOCUMENT, mode: 'test' })).toBe('');
    expect(buildKsefQrLink({ countryCode: null, xml: QR_DOCUMENT, mode: 'test' })).toBe('');
    expect(buildKsefQrLink({ countryCode: 'PL', xml: '', mode: 'test' })).toBe('');
    expect(buildKsefQrLink({ countryCode: 'PL', xml: 'not an XML', mode: 'test' })).toBe('');
  });

  test('the date is formatted dd-mm-yyyy', () => {
    expect(formatKsefQrDate('2026-01-23')).toBe('23-01-2026');
    expect(formatKsefQrDate('2026-1-3')).toBeNull();
    expect(formatKsefQrDate('')).toBeNull();
  });
});
