import { describe, expect, test } from 'bun:test';

import { buildSimplifiedPhase2Qr, encodeQrField, standardPhase2Qr } from '@odoo/addon-l10n-sa-edi';

// Ported from odoo-old/addons/l10n_sa_edi/models/l10n_sa_edi_document.py:480-547.
// There is no Odoo unit test for the QR payload; the expectations follow the
// ZATCA tag specification quoted by the source (tags 1-9, TLV).

describe('QR field encoding (l10n_sa_edi_document.py:480-487)', () => {
  test('tag, one-byte length and UTF-8 value', () => {
    expect(Array.from(encodeQrField(1, 'SA'))).toEqual([1, 2, 83, 65]);
  });

  test('the length is the byte length, not the character length', () => {
    expect(Array.from(encodeQrField(2, 'م'))).toEqual([2, 2, 0xd9, 0x85]);
  });

  test('a multi-byte length field is big-endian', () => {
    expect(Array.from(encodeQrField(6, new Uint8Array([1, 2, 3]), 2))).toEqual([6, 0, 3, 1, 2, 3]);
  });
});

/** Parse a TLV payload into tag to raw value bytes. */
function tlv(payload: Uint8Array): Map<number, Uint8Array> {
  const fields = new Map<number, Uint8Array>();
  let offset = 0;
  while (offset < payload.length) {
    const tag = payload[offset];
    const length = payload[offset + 1];
    fields.set(tag, payload.slice(offset + 2, offset + 2 + length));
    offset += 2 + length;
  }
  return fields;
}

describe('simplified phase 2 QR (l10n_sa_edi_document.py:489-530)', () => {
  const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

  test('tags 1 to 9 in order', () => {
    const payload = buildSimplifiedPhase2Qr({
      invoiceDateTime: '2022-09-05T08:20:02',
      sellerName: 'SA Company',
      vat: '311111111111113',
      amountTotal: 115,
      amountTax: 15,
      invoiceHash: 'aGFzaA==',
      signature: 'c2ln',
      publicKey: new Uint8Array([1, 2]),
      certificateSignature: new Uint8Array([3, 4]),
    });
    const fields = tlv(Buffer.from(payload, 'base64'));
    expect([...fields.keys()]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(text(fields.get(1)!)).toBe('SA Company');
    expect(text(fields.get(2)!)).toBe('311111111111113');
    expect(text(fields.get(3)!)).toBe('2022-09-05T08:20:02');
    expect(text(fields.get(4)!)).toBe('115.00');
    expect(text(fields.get(5)!)).toBe('15.00');
    expect(text(fields.get(6)!)).toBe('aGFzaA==');
    expect(text(fields.get(7)!)).toBe('c2ln');
    expect([...fields.get(8)!]).toEqual([1, 2]);
    expect([...fields.get(9)!]).toEqual([3, 4]);
  });

  test('negative amounts are encoded as absolute values', () => {
    const payload = buildSimplifiedPhase2Qr({
      invoiceDateTime: '2022-09-05T08:20:02',
      vat: 'V',
      amountTotal: -115,
      amountTax: -15,
      invoiceHash: 'h',
      signature: 's',
      publicKey: new Uint8Array([1]),
      certificateSignature: new Uint8Array([1]),
    });
    const fields = tlv(Buffer.from(payload, 'base64'));
    expect(text(fields.get(4)!)).toBe('115.00');
    expect(text(fields.get(5)!)).toBe('15.00');
  });

  test('missing timestamp, VAT, signature or certificate encodes nothing', () => {
    const base = {
      invoiceDateTime: '2022-09-05T08:20:02',
      vat: 'V',
      signature: 's',
      certificateSignature: new Uint8Array([1]),
    };
    expect(buildSimplifiedPhase2Qr({ ...base, vat: null })).toBe('');
    expect(buildSimplifiedPhase2Qr({ ...base, invoiceDateTime: null })).toBe('');
    expect(buildSimplifiedPhase2Qr({ ...base, signature: null })).toBe('');
    expect(buildSimplifiedPhase2Qr({ ...base, certificateSignature: null })).toBe('');
  });
});

describe('standard phase 2 QR (l10n_sa_edi_document.py:532-537)', () => {
  test('only an accepted document with an attachment has one', () => {
    expect(standardPhase2Qr({ state: 'accepted', documentXml: '<x/>', qrText: 'QR' })).toBe('QR');
    expect(standardPhase2Qr({ state: 'warning', documentXml: '<x/>', qrText: 'QR' })).toBe('QR');
    expect(standardPhase2Qr({ state: 'rejected', documentXml: '<x/>', qrText: 'QR' })).toBe('');
    expect(standardPhase2Qr({ state: 'accepted', documentXml: null, qrText: 'QR' })).toBe('');
  });
});
