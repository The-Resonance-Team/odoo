// Context building and the stored-formula re-check of `_eval_tax_amount_formula` (C1 items 14, 16, 17).
import { describe, expect, test } from 'bun:test';

import { evaluateFormula, type FormulaContext, type FormulaFieldMap } from '../formula';
import { CONTEXT, errorCode, run, show } from './formula-eval-helpers';

const product: FormulaFieldMap = {
  volume: { type: 'float', value: 100 },
  weight: { type: 'float', value: null },
  zero: { type: 'float', value: -0 },
  price: { type: 'monetary', value: 12.5 },
  count: { type: 'integer', value: 9007199254740993n },
  none: { type: 'integer', value: null },
  flag: { type: 'other' },
};
const withProduct: FormulaContext = { ...CONTEXT, product };

describe('product and uom maps', () => {
  const cases: readonly (readonly [string, string])[] = [
    ["product['volume']", 'float:100.0'],
    ['product.volume * 2', 'float:200.0'],
    ["product['weight']", 'float:0.0'],
    ["product['zero']", 'float:0.0'],
    ["product['price'] + 1", 'float:13.5'],
    ["product['count']", 'int:9007199254740993'],
    ["product['count'] + 1", 'int:9007199254740994'],
    ["product['none']", 'int:0'],
    ["product['none'] / 4", 'float:0.0'],
    ["product['volume'] and product['none']", 'int:0'],
    ["product['volume'] and product", 'dict:1'],
  ];
  for (const [formula, expected] of cases) {
    test(formula, () => expect(run(formula, withProduct)).toBe(expected));
  }

  test('uom reads its own map', () => {
    const context: FormulaContext = {
      ...CONTEXT,
      uom: { relative_factor: { type: 'float', value: 42 } },
    };
    expect(run("uom['relative_factor'] / 2 + uom.relative_factor", context)).toBe('float:63.0');
  });

  test('no product: the typed fields give their default, the int 0 or the float 0.0', () => {
    const none: FormulaContext = {
      ...CONTEXT,
      product: { color: { type: 'integer', value: null }, volume: { type: 'float', value: null } },
      uom: { relative_factor: { type: 'float', value: null } },
    };
    expect(run('product.color', none)).toBe('int:0');
    expect(run('product.color + 1', none)).toBe('int:1');
    expect(run('product.volume + 1', none)).toBe('float:1.0');
    expect(run('uom.relative_factor', none)).toBe('float:0.0');
  });

  test('no map at all does not guess a type: a field read is key_error', () => {
    expect(run("product['volume'] + 1")).toBe('error:key_error');
    expect(run("uom['relative_factor']")).toBe('error:key_error');
  });

  test('a key the map does not have is key_error, also on the prototype names', () => {
    for (const key of ['missing', '__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
      const result = evaluateFormula(`product['${key}']`, withProduct);
      expect(result.ok ? 'ok' : result.error.code).toBe('key_error');
      expect(result.ok ? '' : result.error.params['key']).toBe(key);
    }
  });

  test('a field of another type is unsupported_field_type', () => {
    const result = evaluateFormula("product['flag']", withProduct);
    expect(result.ok ? 'ok' : result.error.code).toBe('unsupported_field_type');
  });

  test('a value that is not an int or a float is non_primitive_context', () => {
    const bad = (type: string, value: unknown): FormulaContext =>
      ({ ...CONTEXT, product: { f: { type, value } } }) as unknown as FormulaContext;
    for (const context of [
      bad('float', 'text'),
      bad('integer', 1),
      bad('integer', '1'),
      bad('monetary', 1n),
    ]) {
      expect(run("product['f']", context)).toBe('error:non_primitive_context');
    }
  });

  test('only the fields the formula reads are built (a bad unread field does not matter)', () => {
    expect(run("product['volume']", withProduct)).toBe('float:100.0');
  });
});

describe('the stored formula is checked again and the normalized text is evaluated', () => {
  test('an empty or missing formula is 0.0', () => {
    for (const formula of ['', null, undefined]) {
      const result = evaluateFormula(formula, CONTEXT);
      expect(result.ok && show(result.value)).toBe('float:0.0');
    }
  });
  test('a formula that is only whitespace is empty after strip and a syntax error, as in Odoo', () => {
    expect(errorCode('   ')).toBe('invalid_formula');
  });
  test('literal forms are read as their normalized decimal text', () => {
    expect(run('1e3')).toBe('float:1000.0');
    expect(run('10_000 + 0')).toBe('int:10000');
    expect(run('.5 + 0x10')).toBe('float:16.5');
    expect(run('  base \\\n * 2 ')).toBe('float:100.0');
  });
  test('an invalid stored formula fails with the check error', () => {
    expect(errorCode('(1).real')).toBe('invalid_node');
    expect(errorCode('x + 1')).toBe('unknown_identifier');
    expect(errorCode('[1]')).toBe('invalid_node');
    expect(errorCode("'a'")).toBe('constant_type');
    expect(errorCode('1 +')).toBe('invalid_formula');
    expect(errorCode('1j')).toBe('constant_type');
    expect(errorCode("product[min('a')]")).toBe('subscript_form');
    expect(errorCode('min(1, key=2)')).toBe('kwargs_not_allowed');
    expect(errorCode('foo(1)')).toBe('unknown_function');
    expect(errorCode('2 ** 3')).toBe('invalid_node');
  });
  test('an invalid formula is an error even if the failing part would not run', () => {
    expect(errorCode('1 or 2 ** 3')).toBe('invalid_node');
  });
});
