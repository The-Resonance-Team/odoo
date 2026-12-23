import { describe, expect, test } from 'bun:test';

import {
  computeSaQrCode,
  computeSaReceiptQrCode,
  encodeZatcaField,
  formatZatcaTimestamp,
  qrSvgAttributes,
  zatcaQrPayload,
} from '@odoo/addon-l10n-sa-pos';

/** Decode the ZATCA TLV bytes back to (tag, value) pairs. */
function decodeTlv(base64: string): Array<[number, string]> {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  const fields: Array<[number, string]> = [];
  let offset = 0;
  while (offset < bytes.length) {
    const tag = bytes[offset];
    const length = bytes[offset + 1];
    const value = new TextDecoder().decode(bytes.subarray(offset + 2, offset + 2 + length));
    fields.push([tag, value]);
    offset += 2 + length;
  }
  return fields;
}

// The Odoo unit test (static/tests/unit/sa_pos_unit.test.js:7) builds a local
// DateTime; its expected payload carries the KSA wall clock 12:15:17, i.e.
// 09:15:17Z. The base64 below is the expected value at line 10.
const ODOO_TEST_INSTANT = new Date('2025-03-07T09:15:17Z');
const ODOO_EXPECTED_QR =
  'AQpTQSBDb21wYW55Ag8xMjM0NTY3ODkwMTIzNDUDFDAzLzA3LzIwMjUsIDEyOjE1OjE3BAMxMDAFATA=';

describe('_compute_qr_code_field (pos_order_receipt.py:50-55, qr.js:52-58)', () => {
  test('tag, byte length, then UTF-8 bytes', () => {
    expect(encodeZatcaField(1, 'SA Company')).toEqual([
      1,
      10,
      ...Array.from('SA Company', (char) => char.charCodeAt(0)),
    ]);
  });

  test('the length counts UTF-8 bytes, not UTF-16 units', () => {
    // Four Arabic letters, two UTF-8 bytes each.
    expect(encodeZatcaField(1, 'متجر')[1]).toBe(8);
    // One emoji is four UTF-8 bytes but two UTF-16 units.
    expect(encodeZatcaField(1, '😀')[1]).toBe(4);
  });

  test('a tag out of one byte raises', () => {
    expect(() => encodeZatcaField(256, 'x')).toThrow(RangeError);
    expect(() => encodeZatcaField(-1, 'x')).toThrow(RangeError);
    expect(() => encodeZatcaField(1.5, 'x')).toThrow(RangeError);
  });

  test('a value above 255 bytes cannot be length-prefixed', () => {
    expect(() => encodeZatcaField(1, 'x'.repeat(255))).not.toThrow();
    expect(() => encodeZatcaField(1, 'x'.repeat(256))).toThrow(RangeError);
  });
});

describe('formatZatcaTimestamp (qr.js:7-10, pos_order_receipt.py:27-28)', () => {
  test('Riyadh is UTC+3', () => {
    expect(formatZatcaTimestamp(ODOO_TEST_INSTANT)).toBe('03/07/2025, 12:15:17');
  });

  test('no daylight saving in summer', () => {
    expect(formatZatcaTimestamp(new Date('2025-07-01T00:00:00Z'))).toBe('07/01/2025, 03:00:00');
  });

  test('the KSA date can roll over', () => {
    expect(formatZatcaTimestamp(new Date('2025-12-31T21:30:05Z'))).toBe('01/01/2026, 00:30:05');
  });

  test('every field is padded, midnight is 00', () => {
    expect(formatZatcaTimestamp(new Date('2025-01-02T21:00:00Z'))).toBe('01/03/2025, 00:00:00');
  });

  test('the timezone is a parameter', () => {
    expect(formatZatcaTimestamp(ODOO_TEST_INSTANT, 'UTC')).toBe('03/07/2025, 09:15:17');
  });
});

describe('computeSAQRCode (qr.js:3-30)', () => {
  test('the Odoo unit vector (sa_pos_unit.test.js:7-10) matches', () => {
    expect(computeSaQrCode('SA Company', '123456789012345', ODOO_TEST_INSTANT, 100.0, 0)).toBe(
      ODOO_EXPECTED_QR,
    );
  });

  test('the payload is tags 1-5 in order', () => {
    expect(decodeTlv(ODOO_EXPECTED_QR)).toEqual([
      [1, 'SA Company'],
      [2, '123456789012345'],
      [3, '03/07/2025, 12:15:17'],
      [4, '100'],
      [5, '0'],
    ]);
  });

  test('numbers stringify like Number.prototype.toString', () => {
    const fields = decodeTlv(computeSaQrCode('SA Company', '', ODOO_TEST_INSTANT, 100.5, 15.25));
    expect(fields[3][1]).toBe('100.5');
    expect(fields[4][1]).toBe('15.25');
  });

  test('an Arabic seller name keeps its UTF-8 bytes', () => {
    const fields = decodeTlv(
      computeSaQrCode('متجر الرياض', '311111111111113', ODOO_TEST_INSTANT, 1, 0),
    );
    expect(fields[0]).toEqual([1, 'متجر الرياض']);
  });
});

describe('compute_sa_qr_code (pos_order_receipt.py:21-48)', () => {
  test('the server receipt keeps the raw total strings', () => {
    const fields = decodeTlv(
      computeSaReceiptQrCode('Generic SA', '311111111111113', ODOO_TEST_INSTANT, '100.0', '15.0'),
    );
    expect(fields).toEqual([
      [1, 'Generic SA'],
      [2, '311111111111113'],
      [3, '03/07/2025, 12:15:17'],
      [4, '100.0'],
      [5, '15.0'],
    ]);
  });

  test('the same totals differ from the JS client: str(float) keeps .0', () => {
    const receipt = decodeTlv(
      computeSaReceiptQrCode('Generic SA', '311111111111113', ODOO_TEST_INSTANT, '100.0', '0.0'),
    );
    const client = decodeTlv(
      computeSaQrCode('Generic SA', '311111111111113', ODOO_TEST_INSTANT, 100.0, 0),
    );
    expect(receipt[3][1]).toBe('100.0');
    expect(client[3][1]).toBe('100');
    expect(receipt[4][1]).toBe('0.0');
    expect(client[4][1]).toBe('0');
  });

  test('a missing VAT becomes the empty string', () => {
    const fields = decodeTlv(
      computeSaReceiptQrCode('Generic SA', false, ODOO_TEST_INSTANT, '1.0', '0.0'),
    );
    expect(fields[1]).toEqual([2, '']);
  });
});

describe('zatcaQrPayload (pos_order_receipt.py:38-48, qr.js:18-29)', () => {
  test('an explicit timestamp reproduces the Odoo vector', () => {
    expect(
      zatcaQrPayload({
        sellerName: 'SA Company',
        vat: '123456789012345',
        timestamp: '03/07/2025, 12:15:17',
        amountTotal: '100',
        amountTax: '0',
      }),
    ).toBe(ODOO_EXPECTED_QR);
  });
});

describe('renderQRCodeDataURL attributes (qr.js:41-50)', () => {
  test('the natural size becomes the viewBox, the requested size the box', () => {
    expect(qrSvgAttributes(29, 29, 200)).toEqual({
      viewBox: '0 0 29 29',
      width: 200,
      height: 200,
      shapeRendering: 'crispEdges',
    });
    expect(qrSvgAttributes(33, 33, 150)).toEqual({
      viewBox: '0 0 33 33',
      width: 150,
      height: 150,
      shapeRendering: 'crispEdges',
    });
  });
});
