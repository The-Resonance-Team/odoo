import { expect, test } from 'bun:test';
import { convert, roundCurrency } from '@odoo/pkg-currency';
import { pythonSum } from '@odoo/pkg-tax/python-sum';
import {
  computeSaleLineComboItemPrice as compute,
  type SaleLineComboItemPriceInput as Input,
} from '../index';

// Split to keep both focused files below the 300-line limit after formatting.
// Source: sale_order_line.py:954-1012 and res_currency.py:289-296,359-378.
function input(bases: readonly number[], patch: Partial<Input> = {}): Input {
  return Object.freeze({
    comboProductPrice: 100,
    combos: Object.freeze(
      bases.map((basePrice, i) =>
        Object.freeze({
          comboId: 9007199254740993n + BigInt(i),
          basePrice,
          currencyId: 1n,
        }),
      ),
    ),
    comboId: 9007199254740993n,
    itemExtraPrice: 0,
    noVariantPriceExtra: 0,
    itemCurrencyId: 1n,
    currencyId: 1n,
    currencyRounding: 0.01,
    rootCompanyId: 7n,
    currencyRates: Object.freeze([]),
    orderDate: '2026-03-10',
    ...patch,
  });
}
function errorOf(run: () => number): Error {
  try {
    run();
  } catch (error) {
    if (error instanceof Error) return error;
    throw error;
  }
  throw new Error('Expected primitive error');
}
function sameError(value: Input, primitive: () => number, code: string): void {
  const expected = errorOf(primitive);
  const actual = errorOf(() => compute(value));
  expect(actual.constructor).toBe(expected.constructor);
  expect(actual.message).toBe(expected.message);
  expect('code' in actual ? actual.code : undefined).toBe(code);
}

test('both Python sums retain low-order cancellation terms', () => {
  const value = input([1e16, 1, -1e16]);
  const results = value.combos.map(({ comboId }) => compute({ ...value, comboId }));
  expect(pythonSum([1e16, 1, -1e16])).toBe(1);
  expect(results).toEqual([1000000000000001700, 100, -1000000000000001700]);
  expect(pythonSum(results)).toBe(100);
  expect(results.reduce((sum, x) => sum + x, 0)).toBe(128);
});

for (const sign of [-1, 1]) {
  test('multiply before divide has exact source bits, sign ' + sign, () => {
    const price = sign * Number.MAX_VALUE;
    const value = input([1, 1, 1], { comboProductPrice: price, currencyRounding: 1 });
    expect(compute(value)).toBe(sign * 5.992310449541058e307);
    expect(roundCurrency((1 / 3) * price, 1)).toBe(sign * 5.992310449541057e307);
    // The last residual is not rounded/sanitized, even when it overflows.
    expect(compute({ ...value, comboId: 9007199254740995n })).toBe(-sign * Infinity);
  });
}

test('finite base scale overflow in a later combo cannot be skipped', () => {
  sameError(
    input([1, Number.MAX_VALUE]),
    () => roundCurrency(Number.MAX_VALUE, 0.01),
    'overflow_error',
  );
});
test('all base conversions precede even the first share allocation', () => {
  const value = input([1e300, Number.MIN_VALUE], {
    comboProductPrice: 1e308,
    currencyRounding: 1e300,
  });
  // The later base underflows before multiplication for the first share can overflow.
  sameError(value, () => roundCurrency(Number.MIN_VALUE, 1e300), 'value_error');
});
test('later share overflow is not skipped for an earlier zero share', () => {
  sameError(
    input([0, 2], { comboProductPrice: 1e308, currencyRounding: 1 }),
    () => roundCurrency(Infinity, 1),
    'overflow_error',
  );
});
test('finite tiny price underflows inside share rounding', () => {
  sameError(
    input([1, 1, 1], { comboProductPrice: 1e-300, currencyRounding: 1e300 }),
    () => roundCurrency(1e-300 / 3, 1e300),
    'value_error',
  );
});

for (const price of [0, 1]) {
  test('combined extra overflow propagates even for zero price/non-last item: ' + price, () => {
    const value = input([1, 2], {
      comboProductPrice: price,
      itemExtraPrice: Number.MAX_VALUE,
      noVariantPriceExtra: Number.MAX_VALUE,
    });
    sameError(
      value,
      () => convert(Infinity, 1n, 1n, [], 7n, value.orderDate, 0.01),
      'overflow_error',
    );
  });
}
test('combined extra normalized-scale underflow propagates unchanged', () => {
  const value = input([0, 0], {
    comboProductPrice: 0,
    currencyRounding: 1e300,
    itemExtraPrice: Number.MIN_VALUE,
  });
  sameError(value, () => roundCurrency(Number.MIN_VALUE, 1e300), 'value_error');
});

for (const price of [0, 1, -1]) {
  test('NaN total is Python-truthy, not equal-share fallback: ' + price, () => {
    const value = input([Number.MAX_VALUE, -Number.MAX_VALUE], {
      comboProductPrice: price,
      currencyRounding: 1e307,
    });
    // Finite supplied bases round to opposite infinities; their sum is NaN.
    expect(roundCurrency(Number.MAX_VALUE, 1e307)).toBe(Infinity);
    sameError(value, () => roundCurrency(NaN, 1e307), 'value_error');
  });
}

test('raw final addition can overflow independently of allocation', () => {
  const value = input([0], {
    comboProductPrice: 1e308,
    currencyRounding: 1,
    itemExtraPrice: 1e308,
  });
  expect(compute(value)).toBe(Infinity);
});
test('raw last-share infinity cancellation can return NaN', () => {
  const value = input([0], { comboProductPrice: Number.MAX_VALUE, currencyRounding: 1e307 });
  expect(Number.isNaN(compute(value))).toBe(true);
  expect(Number.isNaN(compute(value))).toBe(true);
});
