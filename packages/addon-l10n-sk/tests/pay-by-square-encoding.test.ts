import { describe, expect, test } from 'bun:test';

import {
  SK_PAY_BY_SQUARE_LZMA1_FILTER,
  base32hexDecode,
  base32hexEncode,
  concatBytes,
  crc32,
  skAvailableQrMethod,
  skPayBySquareFrame,
  skPayBySquarePaymentData,
  skQrErrorMessage,
  skQrGenerationError,
  skQrGenerationParams,
} from '@odoo/addon-l10n-sk';

import { lzma1Decode } from './helpers/lzma1-decode';
import { EUR, ODOO_QR_VECTORS, bank, invoice } from './helpers/pay-by-square-fixtures';

describe('PAY by square framing (l10n_sk res_bank.py:26-45)', () => {
  const identity = (data: Uint8Array): Uint8Array => data;

  test('writes the CRC-32, header and base32hex without padding', () => {
    const data = '\t1\t1\t1.00\tEUR';
    const code = skPayBySquareFrame(data, identity);
    expect(code).not.toContain('=');
    const raw = base32hexDecode(code);
    const payload = new TextEncoder().encode(data);
    expect(raw[0]).toBe(0);
    expect(raw[1]).toBe(0);
    expect(raw[2] | (raw[3] << 8)).toBe(payload.length + 4);
    const checksum = crc32(payload);
    const expected = concatBytes(
      Uint8Array.from([
        checksum & 0xff,
        (checksum >>> 8) & 0xff,
        (checksum >>> 16) & 0xff,
        (checksum >>> 24) & 0xff,
      ]),
      payload,
    );
    expect(Array.from(raw.slice(4))).toEqual(Array.from(expected));
  });

  test('compresses exactly the CRC-prefixed payload', () => {
    const captured: Uint8Array[] = [];
    const compress = (data: Uint8Array): Uint8Array => {
      captured.push(data);
      return Uint8Array.from([1, 2, 3]);
    };
    const code = skPayBySquareFrame('abc', compress);
    const seen = captured[0];
    if (!seen) throw new Error('compressor was not called');
    expect(Array.from(seen.slice(4))).toEqual(Array.from(new TextEncoder().encode('abc')));
    expect(Array.from(base32hexDecode(code).slice(4))).toEqual([1, 2, 3]);
  });

  test('rejects a payload whose checked length does not fit the header', () => {
    expect(() => skPayBySquareFrame('a'.repeat(0x10000), identity)).toThrow(RangeError);
  });

  test('exposes the LZMA1 filter settings Odoo compresses with', () => {
    expect(SK_PAY_BY_SQUARE_LZMA1_FILTER).toEqual({
      id: 'LZMA1',
      lc: 3,
      lp: 0,
      pb: 2,
      dictSize: 128 * 1024,
    });
  });

  test('generation params match the Odoo barcode settings', () => {
    const params = skQrGenerationParams(invoice(), identity);
    expect(params.barcodeType).toBe('QR');
    expect(params.quiet).toBe(0);
    expect(params.width).toBe(128);
    expect(params.height).toBe(128);
    expect(params.value).toBe(skPayBySquareFrame(skPayBySquarePaymentData(invoice()), identity));
  });

  test('Odoo reference codes carry the same header and payload length', () => {
    for (const [paymentData, code] of ODOO_QR_VECTORS) {
      const raw = base32hexDecode(code);
      const payload = new TextEncoder().encode(paymentData);
      expect(raw[0]).toBe(0);
      expect(raw[1]).toBe(0);
      expect(raw[2] | (raw[3] << 8)).toBe(payload.length + 4);
      expect(base32hexEncode(raw).replace(/=+$/, '')).toBe(code);
    }
  });

  test('Odoo reference codes decompress to the same data model and CRC', () => {
    for (const [paymentData, code] of ODOO_QR_VECTORS) {
      const raw = base32hexDecode(code);
      const checked = lzma1Decode(raw.slice(4));
      const payload = new TextEncoder().encode(paymentData);
      expect(Array.from(checked.slice(4))).toEqual(Array.from(payload));
      const checksum =
        ((checked[0] as number) |
          ((checked[1] as number) << 8) |
          ((checked[2] as number) << 16) |
          ((checked[3] as number) << 24)) >>>
        0;
      expect(checksum).toBe(crc32(payload));
      expect(new TextDecoder().decode(checked.slice(4))).toBe(paymentData);
    }
  });
});

describe('PAY by square eligibility (l10n_sk res_bank.py:100-127)', () => {
  test('a Slovak IBAN in EUR is eligible', () => {
    expect(skQrErrorMessage(bank(), EUR)).toBeNull();
    expect(skQrGenerationError(bank())).toBeNull();
  });

  test('reports each ineligibility, joined by CRLF', () => {
    expect(skQrErrorMessage(bank({ countryCode: 'BE' }), EUR)).toBe(
      'The bank account must be located in Slovakia to generate a PAY by square QR code.',
    );
    expect(skQrErrorMessage(bank(), { ...EUR, name: 'USD' })).toBe(
      'The currency must be EUR to generate a PAY by square QR code.',
    );
    expect(skQrErrorMessage(bank({ accountType: 'bank' }), EUR)).toBe(
      'The bank account type must be IBAN to generate a PAY by square QR code.',
    );
    expect(
      skQrErrorMessage(bank({ countryCode: 'BE', accountType: 'bank' }), { ...EUR, name: 'USD' }),
    ).toBe(
      'The bank account must be located in Slovakia to generate a PAY by square QR code.\r\n' +
        'The currency must be EUR to generate a PAY by square QR code.\r\n' +
        'The bank account type must be IBAN to generate a PAY by square QR code.',
    );
  });

  test('requires a holder or partner name', () => {
    expect(skQrGenerationError(bank({ holderName: null, partnerName: null }))).toBe(
      'The account receiving the payment must have an account holder name or partner name set.',
    );
    expect(skQrGenerationError(bank({ holderName: 'Holder', partnerName: null }))).toBeNull();
  });

  test('PAY by square is appended with priority 15', () => {
    expect(skAvailableQrMethod()).toEqual(['sk_qr', 'PAY by square', 15]);
  });
});
