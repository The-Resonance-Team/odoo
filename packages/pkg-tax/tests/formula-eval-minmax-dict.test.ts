// `min` and `max` of one dict or str: Python iterates it (docs/DIFF.md). Expected values are those of the real
// Odoo 20 cases `formula-eval-222` to `formula-eval-248` (`tests/vectors/formula-eval.json`).
import { describe, expect, test } from 'bun:test';

import type { FormulaContext } from '../formula';
import { CONTEXT, run } from './formula-eval-helpers';

const fields = {
  volume: { type: 'float', value: 3 },
  weight: { type: 'float', value: 4 },
  color: { type: 'integer', value: null },
} as const;
const context: FormulaContext = {
  ...CONTEXT,
  product: fields,
  uom: { f: { type: 'float', value: 2 } },
};
const read = 'product.volume * 0 + product.weight * 0 + product.color * 0 + uom.f * 0';

describe('min and max of one dict or str', () => {
  test('a dict gives its smallest or largest key, as a str', () => {
    expect(run(`${read} + 1 and min(product)`, context)).toBe('str:color');
    expect(run(`${read} + 1 and max(product)`, context)).toBe('str:weight');
    expect(run('uom.f and max(uom)', context)).toBe('str:f');
  });

  test('a str gives its smallest or largest character', () => {
    expect(run('product.volume and min(min(product))', context)).toBe('str:e');
    expect(run('product.volume and max(max(product))', context)).toBe('str:v');
  });

  test('an empty dict is value_error, also before a later operand', () => {
    expect(run('min(product)')).toBe('error:value_error');
    expect(run('max(uom) or 7')).toBe('error:value_error');
    expect(run('min(product) and 5', { ...CONTEXT, product: {} })).toBe('error:value_error');
  });

  test('a key is truthy, and keys compare by code point', () => {
    expect(run('product.volume and (min(product) and 0.5)', context)).toBe('float:0.5');
    expect(run(`${read} + (min(product) < max(product))`, context)).toBe('float:1.0');
    expect(run(`${read} + (min(product) > max(product))`, context)).toBe('float:0.0');
    expect(run(`${read} + (max(product) >= min(product))`, context)).toBe('float:1.0');
    const single: FormulaContext = { ...CONTEXT, product: { volume: fields.volume } };
    expect(run('product.volume * 0 + (min(product) <= max(product))', single)).toBe('float:1.0');
    expect(run('product.volume * 0 + (min(product) < max(product))', single)).toBe('float:0.0');
  });

  test('a str with a number, arithmetic and a dict are type_error', () => {
    for (const formula of [
      'product.volume and min(product) + 1',
      'product.volume and -min(product)',
      'product.volume and min(product) < 1',
      'min(product) < product.volume',
      'product.volume * 0 + (min(min(product), 1) < 2)',
      'product.volume and min(product, 1)',
      'product.volume and uom.f and min(product, uom)',
      'product.volume and min(product, product)',
    ]) {
      expect(run(formula, context)).toBe('error:type_error');
    }
  });
});
