import { describe, expect, test } from 'bun:test';

import { computeEtaUuid, serializeEtaDocument } from '@odoo/addon-l10n-eg-edi-eta';

// Ported from odoo-old/addons/l10n_eg_edi_eta/tools/eta_serialize.py:5-22
// (Odoo 20 @ 67611077d3ee). Odoo runs this over ORM-built payload dicts; the
// rewrite calls it with the same plain JSON values.
describe('serializeEtaDocument (eta_serialize.py:5-18)', () => {
  test('uppercases keys and repeats a list key before every element', () => {
    expect(serializeEtaDocument({ b: 'x', a: [{ c: 1.0 }, 'y'], n: null, t: true, f: 1.5 })).toBe(
      '"B""x""A""A""C""1.0""A""y""N""None""T""True""F""1.5"',
    );
  });

  test('a non-dict payload is JSON encoded from str()', () => {
    expect(serializeEtaDocument('abc')).toBe('"abc"');
    expect(serializeEtaDocument(14.0)).toBe('"14.0"');
    expect(serializeEtaDocument(true)).toBe('"True"');
    expect(serializeEtaDocument(null)).toBe('"None"');
  });

  test('the empty payload serializes to nothing', () => {
    expect(serializeEtaDocument({})).toBe('');
  });
});

describe('computeEtaUuid (eta_serialize.py:21-22)', () => {
  test('is the SHA-256 hex of the canonical string', () => {
    // sha256 of '"ISSUER""ID""1""LINES""LINES""AMOUNT""14.0"'
    expect(computeEtaUuid({ issuer: { id: '1' }, lines: [{ amount: 14.0 }] })).toBe(
      '14a45947885eae13273a35c90d77e8e79abcbfb68744640fcfd4db175bf064e3',
    );
  });

  test('is stable for a reordered-equal payload only when the order is equal', () => {
    expect(computeEtaUuid({ a: '1', b: '2' })).not.toBe(computeEtaUuid({ b: '2', a: '1' }));
  });
});
