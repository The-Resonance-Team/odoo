// `normalizeFormula`, `checkFormula` (strip, `0.0` default, predicate) and `formulaDecodedInfo`.
import { describe, expect, test } from 'bun:test';

import { checkFormula, formulaDecodedInfo, normalizeFormula } from '../formula';
import { fixturePredicate } from './formula-fixture';

describe('normalizeFormula', () => {
  test('rewrites product.x and collects sorted fields per model', () => {
    const result = normalizeFormula(
      "uom.b + product.z + product['a'] + uom['a'] + product.a + product.é",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.normalized).toBe(
      "uom['b'] + product['z'] + product['a'] + uom['a'] + product['a'] + product['é']",
    );
    expect(result.accessedFields).toEqual({
      'product.product': ['a', 'z', 'é'],
      'uom.uom': ['a', 'b'],
    });
  });

  test('fields sort by code point, not by UTF-16 unit', () => {
    const result = normalizeFormula("product['\\U0001F600'] + product['\\uffff']");
    expect(result.ok && result.accessedFields['product.product']).toEqual(['\uffff', '\u{1F600}']);
  });

  test('only product and uom are collected, but any name is rewritten', () => {
    const result = normalizeFormula('foo.bar + product.x');
    expect(result.ok && result.normalized).toBe("foo['bar'] + product['x']");
    expect(result.ok && result.accessedFields).toEqual({ 'product.product': ['x'], 'uom.uom': [] });
  });

  test('collects inside nodes the validator rejects later', () => {
    const result = normalizeFormula('lambda: product.a, [uom.b for x in product.c]');
    expect(result.ok && result.accessedFields).toEqual({
      'product.product': ['a', 'c'],
      'uom.uom': ['b'],
    });
  });

  test('Attribute on a non-Name is kept, as are a subscript on an attribute', () => {
    const result = normalizeFormula("product.a.b + product['c'].d + (1).e");
    expect(result.ok && result.normalized).toBe("product['a'].b + product['c'].d + 1 .e");
    expect(result.ok && result.accessedFields['product.product']).toEqual(['a', 'c']);
  });

  test('the predicate decides field_not_accessible, before the validator', () => {
    const result = normalizeFormula('product.volume + product.nope + x', fixturePredicate);
    expect(result.ok).toBe(false);
    if (!result.ok)
      expect(result.error).toEqual({ code: 'field_not_accessible', params: { field: 'nope' } });
  });

  test('a syntax error comes before the predicate', () => {
    const result = normalizeFormula('product.nope +', () => false);
    expect(result.ok ? 'ok' : result.error.code).toBe('invalid_formula');
  });

  test('without a predicate every field is accepted', () => {
    expect(normalizeFormula('product.nope').ok).toBe(true);
  });
});

describe('checkFormula', () => {
  test('an empty or missing formula is 0.0', () => {
    for (const text of ['', null, undefined]) {
      const result = checkFormula(text);
      expect(result.ok && result.normalized).toBe('0.0');
    }
  });

  test('strips what Python strips, and only that', () => {
    expect(
      checkFormula(
        '\t\n\v\f\r\x1c\x1d\x1e\x1f \x85\xa0\u1680\u2000\u200a\u2028\u2029\u202f\u205f\u30001\u3000 ',
      ).ok,
    ).toBe(true);
    expect(checkFormula('\ufeff1').ok).toBe(false);
    expect(checkFormula('\u200b1').ok).toBe(false);
    expect(checkFormula(' ').ok).toBe(false); // '  '.strip() is '' and `ast.parse('')` fails; only '' means 0.0
  });

  test('returns the decoded info of the normalized text', () => {
    const result = checkFormula(' product.volume * uom.factor + product.weight ', {
      fieldPredicate: fixturePredicate,
    });
    expect(result.ok && result.info).toEqual({
      jsFormula: "product['volume'] * uom['factor'] + product['weight']",
      pyFormula: "product['volume'] * uom['factor'] + product['weight']",
      productFields: ['volume', 'weight'],
      productUomFields: ['factor'],
    });
  });

  test('is idempotent', () => {
    const first = checkFormula('product . volume * ((1 + 2)) / 3.0', {
      fieldPredicate: fixturePredicate,
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = checkFormula(first.normalized, { fieldPredicate: fixturePredicate });
    expect(second.ok && second.normalized).toBe(first.normalized);
  });

  test('a failure carries a typed error and never throws', () => {
    const result = checkFormula('product.volume %% 2');
    expect(result.ok ? 'ok' : result.error.code).toBe('invalid_formula');
    const typed = checkFormula('1 % 2');
    expect(typed.ok ? 'ok' : typed.error).toEqual({
      code: 'invalid_node',
      params: { node: 'Mod' },
    });
  });
});

describe('formulaDecodedInfo', () => {
  test('is the info of a valid formula and the error of an invalid one', () => {
    const info = formulaDecodedInfo('uom.factor', { fieldPredicate: fixturePredicate });
    expect(info.ok && info.info.productUomFields).toEqual(['factor']);
    const bad = formulaDecodedInfo('uom.nope', { fieldPredicate: fixturePredicate });
    expect(bad.ok ? 'ok' : bad.error.code).toBe('field_not_accessible');
  });
});
