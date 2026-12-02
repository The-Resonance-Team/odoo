// `computeAll` with `code` taxes: errors, limits and result handling that the vectors do not spell out.
import { describe, expect, test } from 'bun:test';

import { computeAll, type TaxInput } from '@odoo/pkg-tax';

import { FormulaEvaluationError } from '../formula';

const code = (formula: string | null, id = 1, extra: Partial<TaxInput> = {}): TaxInput => ({
  id,
  sequence: id,
  amount: 0,
  amountType: 'code',
  formula,
  includeBaseAmount: false,
  priceIncludeOverride: 'tax_excluded',
  ...extra,
});
const run = (taxes: TaxInput[], extra = {}) =>
  computeAll({ priceUnit: 100, quantity: 1, roundingMethod: 'round_globally', taxes, ...extra });
const codeOf = (fn: () => unknown): string => {
  try {
    fn();
  } catch (error) {
    if (error instanceof FormulaEvaluationError) return error.code;
    throw error;
  }
  return 'no error';
};

describe('computeAll with code taxes', () => {
  test('an empty formula is 0.0', () => {
    expect(run([code(null)]).taxesData[0]?.taxAmount).toBe(0);
  });

  test('an invalid stored formula throws the check error', () => {
    expect(codeOf(() => run([code('1 +')]))).toBe('invalid_formula');
    expect(codeOf(() => run([code('__import__("os")')]))).toBe('unknown_function');
  });

  test('a dict result is a type error and None + 1 as well', () => {
    expect(codeOf(() => run([code('product')]))).toBe('type_error');
    expect(codeOf(() => run([code('None + 1')]))).toBe('type_error');
  });

  test('an int too large for a double overflows', () => {
    expect(codeOf(() => run([code(`1${'0'.repeat(400)}`)]))).toBe('overflow_error');
  });

  test('a None result next to a value in the same batch is a key error, as in Odoo', () => {
    expect(codeOf(() => run([code('None', 1), code('5', 2)]))).toBe('key_error');
    expect(run([code('None', 1)]).taxesData).toEqual([]);
  });

  test('the clock limit ends the evaluation with evaluation_timeout, never a partial result', () => {
    let now = 0;
    const clock = (): number => (now += 60);
    expect(codeOf(() => run([code('1 + 1')], { formulaClock: clock }))).toBe('evaluation_timeout');
  });

  test('a field of another type than integer, float or monetary fails before any tax runs', () => {
    expect(
      codeOf(() =>
        run([code('1 / 0', 1), code("product['sale_ok'] and 1", 2)], {
          product: { sale_ok: { type: 'other' } },
        }),
      ),
    ).toBe('unsupported_field_type');
  });

  test('a field the product map lacks is a key error at the subscript', () => {
    expect(codeOf(() => run([code("product['volume']")], { product: {} }))).toBe('key_error');
  });

  test('a price-included code tax is evaluated in the fixed pass and its amount leaves the base', () => {
    const result = run([code('base * 0.1', 1, { priceIncludeOverride: 'tax_included' })]);
    expect(result.taxesData[0]).toMatchObject({
      baseAmount: 90,
      taxAmount: 10,
      priceInclude: true,
    });
  });
});
