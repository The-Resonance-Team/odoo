import { describe, expect, test } from 'bun:test';
import {
  Asn1Reader,
  bitArrayToByte,
  byteToBitArray,
  removeSignature,
  removeSignatureFallback,
} from '@odoo/addon-l10n-it-edi';

// The signed FatturaPA from Odoo's tests/import_xmls/IT01234567890_FPR01.xml.p7m.
const signed = new Uint8Array(
  await Bun.file(`${import.meta.dir}/fixtures/IT01234567890_FPR01.xml.p7m`).arrayBuffer(),
);

describe('PKCS#7 signature removal', () => {
  test('bit arrays convert both ways', () => {
    // remove_signature.py:36-45.
    expect(byteToBitArray(0b1010_0101)).toEqual([1, 0, 1, 0, 0, 1, 0, 1]);
    expect(bitArrayToByte([1, 0, 1, 0, 0, 1, 0, 1])).toBe(0b1010_0101);
  });

  test('the ASN1 reader finds the root sequence', () => {
    // remove_signature.py:239-370: a non-primitive node keeps Odoo's
    // 'Indefinite'/'Container' kind instead of its universal tag name.
    const reader = new Asn1Reader();
    for (const _node of reader.buildFromStream(signed)) {
      // drain the generator
    }
    expect(reader.root?.kind).toBe('Indefinite');
    expect(reader.root?.cls).toBe('Universal');
    expect(reader.root?.length).toBe(signed.length);
  });

  test('the fallback extracts the invoice content from the p7m', () => {
    // remove_signature.py:84-114.
    const content = new TextDecoder().decode(removeSignatureFallback(signed));
    expect(content.trimStart().startsWith('<?xml')).toBe(true);
    expect(content).toContain('<FatturaElettronicaHeader>');
    expect(content).toContain('DITTA BETA');
  });

  test('a failed OpenSSL strategy falls back to the ASN1 parser', () => {
    // remove_signature.py:23-30.
    const content = removeSignature(signed, () => {
      throw new Error('openssl is unavailable');
    });
    expect(new TextDecoder().decode(content!).trimStart().startsWith('<?xml')).toBe(true);
    expect(removeSignature(signed, () => new TextEncoder().encode('<kept/>'))).toEqual(
      new TextEncoder().encode('<kept/>'),
    );
  });

  test('content that is not PKCS#7 is refused', () => {
    expect(() => removeSignatureFallback(new TextEncoder().encode('not signed'))).toThrow(
      'ASN1 Header not found',
    );
    expect(removeSignature(new TextEncoder().encode('not signed'))).toBeUndefined();
  });
});
