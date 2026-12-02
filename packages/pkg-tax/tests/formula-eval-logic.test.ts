// Python value model: truthiness, `and`/`or`, comparisons, chains, `min`/`max` and names (C1 items 8-14, 16).
import { describe, expect, test } from 'bun:test';

import { evaluateFormula, type FormulaContext } from '../formula';
import { CONTEXT, run } from './formula-eval-helpers';

function table(cases: readonly (readonly [string, string])[], context?: FormulaContext): void {
  for (const [formula, expected] of cases) {
    test(formula, () => expect(run(formula, context)).toBe(expected));
  }
}

describe('and / or return operand values', () => {
  table([
    ['0 or 0.0', 'float:0.0'],
    ['0.0 or 0', 'int:0'],
    ['5 and 0.0', 'float:0.0'],
    ['5 and 6', 'int:6'],
    ['True and 3', 'int:3'],
    ['None or None', 'None'],
    ['None and 1', 'None'],
    ['None or 4', 'int:4'],
    ['-0.0 or 7', 'int:7'],
    ['False or 0', 'int:0'],
    ['1 or 1 / 0', 'int:1'],
    ['0 and None + 1', 'int:0'],
    ['1 or None + 1', 'int:1'],
    ['0 or 1 and 2', 'int:2'],
    ['1 or 0 and 5', 'int:1'],
    ['0 and 1 or 3', 'int:3'],
    ['1 and 2 and 0 and None + 1', 'int:0'],
    ['0 or 0.0 or None', 'None'],
  ]);
});

describe('truthiness', () => {
  table([
    ['1e999 - 1e999 and 5', 'int:5'],
    ['1e999 and 5', 'int:5'],
    ['-1e999 and 5', 'int:5'],
    ['100000000000000000000000 and 5', 'int:5'],
    ['0.0 and 5', 'float:0.0'],
    ['-0.0 and 5', 'float:-0.0'],
    ['5e-324 and 6', 'int:6'],
  ]);
  test('an entity without accessed fields is an empty, falsy dict', () => {
    expect(run('product or 5')).toBe('int:5');
    expect(run('uom or 5')).toBe('int:5');
    expect(run("product['volume'] + 0 and 1", { ...CONTEXT, product: {} })).toBe('error:key_error');
  });
  test('an entity with an accessed field is a truthy dict', () => {
    const context: FormulaContext = {
      ...CONTEXT,
      product: { volume: { type: 'float', value: 2 } },
    };
    expect(run("(product or 5) and product['volume'] + 0 * 1 or 0", context)).toBe('float:2.0');
    expect(run("product['volume'] and product", context)).toBe('dict:1');
  });
  test('arithmetic, ordering and min/max with a dict are type_error', () => {
    const context: FormulaContext = { ...CONTEXT, product: { v: { type: 'float', value: 1 } } };
    for (const formula of [
      "product['v'] + 0 and product + 1",
      "product['v'] and product < 1",
      "product['v'] and 1 < product",
      "product['v'] and min(product, 1)",
      "product['v'] and max(1, product)",
      "product['v'] and -product",
    ]) {
      expect(run(formula, context)).toBe('error:type_error');
    }
  });
});

describe('comparisons', () => {
  table([
    ['1 < 2', 'bool:True'],
    ['2 < 1', 'bool:False'],
    ['1 <= 1', 'bool:True'],
    ['1 >= 2', 'bool:False'],
    ['True > 0', 'bool:True'],
    ['True >= 1.0', 'bool:True'],
    ['False < True', 'bool:True'],
    ['1 < 1.5', 'bool:True'],
    ['9007199254740993 > 9007199254740992.0', 'bool:True'],
    ['9007199254740992.0 < 9007199254740993', 'bool:True'],
    ['9007199254740992 >= 9007199254740992.0', 'bool:True'],
    ['9007199254740993 <= 9007199254740992.0', 'bool:False'],
    ['9007199254740992.0 >= 9007199254740993', 'bool:False'],
    ['9007199254740991 < 9007199254740992.0', 'bool:True'],
    ['-9007199254740993 < -9007199254740992.0', 'bool:True'],
    ['100000000000000000000000 < 1e999', 'bool:True'],
    ['100000000000000000000000 > -1e999', 'bool:True'],
    ['-100000000000000000000000 > -1e999', 'bool:True'],
    ['1e999 > 100000000000000000000000', 'bool:True'],
    ['0 < 5e-324', 'bool:True'],
    ['0 > -5e-324', 'bool:True'],
    ['1 > 0.5', 'bool:True'],
    ['0 <= -0.0', 'bool:True'],
    ['0.0 >= -0.0', 'bool:True'],
    ['1e999 - 1e999 < 1', 'bool:False'],
    ['1 < 1e999 - 1e999', 'bool:False'],
    ['1e999 - 1e999 <= 1e999 - 1e999', 'bool:False'],
    ['1e999 - 1e999 >= 1', 'bool:False'],
    ['1e999 > 1e308', 'bool:True'],
    ['1 < 2 and 5', 'int:5'],
    ['(1 < 2) + (2 < 3)', 'int:2'],
    ['(3 < 2) * 5', 'int:0'],
    ['None < 1', 'error:type_error'],
    ['1 < None', 'error:type_error'],
    ['None < None', 'error:type_error'],
    ['None <= None', 'error:type_error'],
    ['None > 1', 'error:type_error'],
    ['None >= None', 'error:type_error'],
  ]);
});

describe('chained comparisons', () => {
  table([
    ['1 < 2 < 3', 'bool:True'],
    ['1 < 3 < 2', 'bool:False'],
    ['3 < 2 < 1 / 0', 'bool:False'],
    ['3 < 2 < None + 1', 'bool:False'],
    ['3 < 2 < product + 1', 'bool:False'],
    ['1 < 2 < 1 / 0', 'float:0.0'],
    ['1 / 0 < 2 < 3', 'float:0.0'],
    ['1 < 2 < None', 'error:type_error'],
    ['None < 2 < 3', 'error:type_error'],
    ['1 <= 1 <= 1 <= 1', 'bool:True'],
    ['1 < 2 > 1.5 >= 1.5', 'bool:True'],
    ['1 < 2 < 2 < 1 / 0', 'bool:False'],
    ['(1 < 2) < 2 < 3', 'bool:True'],
  ]);
  test('each operand is evaluated once, so the shared middle operand keeps its value', () => {
    // The clock is read once at the start, before each of the 8 nodes, and after each of the 2 additions
    // and 2 comparisons. Evaluating the middle operand twice (as Odoo's JS parser does) would add 3 reads.
    let ticks = 0;
    const result = evaluateFormula('base < base + 1 < base + 2', CONTEXT, {
      clock: () => (ticks++, 0),
    });
    expect(result.ok && result.value.kind).toBe('bool');
    expect(ticks).toBe(1 + 8 + 2 + 2);
  });
});

describe('min and max', () => {
  table([
    ['min(1, 2)', 'int:1'],
    ['max(1, 2)', 'int:2'],
    ['min(2, 1, 3)', 'int:1'],
    ['max(2, 3, 1)', 'int:3'],
    ['max(1, 1.0)', 'int:1'],
    ['max(1.0, 1)', 'float:1.0'],
    ['min(1, 1.0)', 'int:1'],
    ['min(1.0, 1)', 'float:1.0'],
    ['min(True, 1)', 'bool:True'],
    ['min(1, True)', 'int:1'],
    ['max(True, 1)', 'bool:True'],
    ['max(0, -0.0)', 'int:0'],
    ['max(-0.0, 0)', 'float:-0.0'],
    ['min(1e999 - 1e999, 1)', 'float:nan'],
    ['min(1, 1e999 - 1e999)', 'int:1'],
    ['max(1e999 - 1e999, 1)', 'float:nan'],
    ['max(1, 1e999 - 1e999)', 'int:1'],
    ['max(1e999 - 1e999, 1e999 - 1e999)', 'float:nan'],
    ['max(9007199254740993, 9007199254740992.0)', 'int:9007199254740993'],
    ['min(9007199254740993, 9007199254740992.0)', 'float:9007199254740992.0'],
    ['min(9007199254740992.0, 9007199254740993)', 'float:9007199254740992.0'],
    ['max(1, 2, 3, 3.0)', 'int:3'],
    ['max(min(1, 2), min(3, 4))', 'int:3'],
    ['min(1 / 0, None)', 'float:0.0'],
    ['min()', 'error:type_error'],
    ['max()', 'error:type_error'],
    ['min(5)', 'error:type_error'],
    ['max(None)', 'error:type_error'],
    ['min(None, None)', 'error:type_error'],
    ['min(1, None)', 'error:type_error'],
    ['max(None, 1)', 'error:type_error'],
    ['min(1, 2, None)', 'error:type_error'],
  ]);
});

describe('names', () => {
  test('price_unit, quantity and base are floats', () => {
    expect(run('price_unit')).toBe('float:100.0');
    expect(run('quantity + base')).toBe('float:52.0');
    expect(run('base', { priceUnit: 1, quantity: 1, base: -0 })).toBe('float:-0.0');
    expect(run('base', { priceUnit: 1, quantity: 1, base: NaN })).toBe('float:nan');
    expect(run('price_unit', { priceUnit: Infinity, quantity: 1, base: 1 })).toBe('float:Infinity');
  });
  test('a name outside the whitelist is the check error', () => {
    expect(run('x')).toBe('error:unknown_identifier');
    expect(run('min')).toBe('error:unknown_identifier');
  });
});
