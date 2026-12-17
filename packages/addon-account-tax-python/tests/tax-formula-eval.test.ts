import { describe, expect, test } from 'bun:test';

import { evalTaxAmountFixedAmount, evalTaxAmountFormula } from '../index';

import type { FormulaFieldMap, PyValue } from '../index';

const floatMap = (values: Record<string, number | null>): FormulaFieldMap =>
  Object.fromEntries(
    Object.entries(values).map(([field, value]) => [field, { type: 'float', value }]),
  );

interface EvalCase {
  readonly priceUnit?: number;
  readonly quantity?: number;
  readonly base?: number;
  readonly product?: Record<string, number>;
  readonly uom?: Record<string, number>;
}

const evalValue = (formula: string, input: EvalCase = {}): PyValue => {
  const result = evalTaxAmountFormula({
    formula,
    rawBase: input.base ?? 0,
    priceUnit: input.priceUnit ?? 1,
    quantity: input.quantity ?? 1,
    product: floatMap(input.product ?? {}),
    uom: floatMap(input.uom ?? {}),
  });
  if (!result.ok) throw new Error(`formula failed: ${result.error.code}`);
  return result.value;
};

const expectFloat = (value: PyValue, expected: number): void => {
  expect(value.kind).toBe('float');
  if (value.kind === 'float') expect(value.v).toBeCloseTo(expected, 10);
};

describe('eval_tax_amount_formula (test_formula)', () => {
  test('max(quantity * price_unit * 0.21, quantity * 4.17)', () => {
    expectFloat(
      evalValue('max(quantity * price_unit * 0.21, quantity * 4.17)', { priceUnit: 130 }),
      27.3,
    );
  });

  test('product.volume * quantity * 0.35', () => {
    expectFloat(
      evalValue('product.volume * quantity * 0.35', { priceUnit: 100, product: { volume: 100 } }),
      35,
    );
  });

  test('product["volume"] > 100 and 10 or 5', () => {
    expect(evalValue('product["volume"] > 100 and 10 or 5', { product: { volume: 105 } })).toEqual({
      kind: 'int',
      v: 10n,
    });
    expect(evalValue('product["volume"] > 100 and 10 or 5', { product: { volume: 50 } })).toEqual({
      kind: 'int',
      v: 5n,
    });
  });

  test('product.volume > 100 and 5 or None', () => {
    expect(evalValue('product.volume > 100 and 5 or None', { product: { volume: 50 } })).toEqual({
      kind: 'none',
    });
  });

  test('(product.volume or 5.0) and 0.0 or 10.0', () => {
    expectFloat(
      evalValue('(product.volume or 5.0) and 0.0 or 10.0', { product: { volume: 0 } }),
      10,
    );
  });

  test('max(product.volume, 5.0) + 0.0 + -.0', () => {
    expectFloat(evalValue('max(product.volume, 5.0) + 0.0 + -.0', { product: { volume: 0 } }), 5);
  });

  test('(max(product.volume, 5.0) + base * 0.05) and None', () => {
    expect(
      evalValue('(max(product.volume, 5.0) + base * 0.05) and None', {
        base: 100,
        product: { volume: 0 },
      }),
    ).toEqual({ kind: 'none' });
  });

  test("min(max(price_unit, quantity), base) * 0.10 + (5 < product['volume'] < 10 and 1.0 or 0.0)", () => {
    expectFloat(
      evalValue(
        "min(max(price_unit, quantity), base) * 0.10 + (5 < product['volume'] < 10 and 1.0 or 0.0)",
        {
          priceUnit: 20,
          quantity: 1,
          base: 20,
          product: { volume: 7 },
        },
      ),
      3,
    );
  });

  test('uom.relative_factor', () => {
    expectFloat(evalValue('uom.relative_factor', { uom: { relative_factor: 42 } }), 42);
  });
});

describe('eval_tax_amount_formula guards', () => {
  test('ZeroDivisionError gives the float 0.0 (account_tax.py:111-114)', () => {
    const value = evalValue('price_unit / 0.0', { priceUnit: 10 });
    expect(value.kind).toBe('float');
    if (value.kind === 'float') expect(value.v).toBe(0);
  });

  test('an accessed product field missing from the dict asserts (account_tax.py:105)', () => {
    expect(() => evalValue('product.volume')).toThrow(
      'product fields used in formula must be present in the product dict',
    );
  });

  test('an accessed uom field missing from the dict asserts (account_tax.py:106)', () => {
    expect(() => evalValue('uom.relative_factor')).toThrow(
      'uom fields used in formula must be present in the product dict',
    );
  });

  test('a non-primitive context value is a TaxFormulaContextError (account_tax.py:107-110)', () => {
    const product: FormulaFieldMap = {
      volume: { type: 'float', value: new Date() as unknown as number },
    };
    expect(() =>
      evalTaxAmountFormula({
        formula: 'product.volume',
        rawBase: 0,
        priceUnit: 1,
        quantity: 1,
        product,
      }),
    ).toThrow('Only primitive types are allowed in python tax formula context.');
  });

  test('context fields preloaded for other taxes are read from the dicts', () => {
    const value = evalTaxAmountFormula({
      formula: 'product.volume',
      rawBase: 0,
      priceUnit: 1,
      quantity: 1,
      product: floatMap({ volume: 2, weight: 3 }),
      contextFields: { product: ['volume', 'weight'], uom: [] },
    });
    expect(value).toEqual({ ok: true, value: { kind: 'float', v: 2 } });
  });
});

describe('eval_tax_amount_fixed_amount', () => {
  test('a code tax evaluates the formula instead of the fixed amount', () => {
    const result = evalTaxAmountFixedAmount(
      {
        amountType: 'code',
        formula: 'price_unit * 0.10',
        rawBase: 100,
        priceUnit: 100,
        quantity: 1,
      },
      () => ({ kind: 'float', v: 0 }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) expectFloat(result.value, 10);
  });

  test('another amount type delegates to super()', () => {
    let called = false;
    const result = evalTaxAmountFixedAmount(
      { amountType: 'fixed', formula: '', rawBase: 100, priceUnit: 100, quantity: 2 },
      () => {
        called = true;
        return { kind: 'float', v: 7.5 };
      },
    );
    expect(called).toBe(true);
    expect(result).toEqual({ ok: true, value: { kind: 'float', v: 7.5 } });
  });
});
